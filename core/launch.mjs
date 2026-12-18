// anim-studio core's launcher : the app container's command.
//
// Two places can hold an app : the image (/opt/anim-studio/{server,web,…})
// and the app-code volume (/opt/anim-studio/apps/<version>/, `current` naming
// the one to run), which the gateway writes when the page's « Mettre à jour »
// is clicked and this container only reads. The launcher runs the newest
// valid one, restarts the server when `current` changes, and goes back to
// the next one (the volume's previous version, else the image's) when a new
// app dies at start.
//
// Valid : its package.json has that version and asks a core range this core
// satisfies (`core`), and its template/toolkit/package.json is core's own
// (the toolkit is installed in core : an app expecting another would break
// every animation).

import { spawn } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { compareVersions, parseVersion, satisfies } from './semver.mjs'

const CORE_DIR = dirname(fileURLToPath(import.meta.url))
const ROOT = join(CORE_DIR, '..')

/** A new app that exits sooner than this after its start « died at start ». */
export const START_GRACE = 15_000

/**
 * @param {string} path
 * @returns {string | null}
 */
const read = (path) => {
	try {
		return readFileSync(path, 'utf8')
	} catch {
		return null
	}
}

/**
 * Core's version and the toolkit manifest it installed.
 * @param {string} [root]
 * @returns {{ version: string | null, toolkit: string | null }}
 */
export function readCore(root = ROOT) {
	return {
		version: (read(join(root, 'core', 'VERSION')) || '').trim() || null,
		toolkit: read(join(root, 'toolkit', 'package.json')),
	}
}

/**
 * The apps on offer, newest first, each with why it cannot run (`refused`) or not.
 * @param {{ root?: string, apps?: string, core: { version: string | null, toolkit: string | null } }} options
 * @returns {{ version: string, dir: string, source: 'image' | 'volume', refused: string | null }[]}
 */
export function listApps({ root = ROOT, apps = join(root, 'apps'), core }) {
	const out = []
	const look = (dir, source, expected) => {
		let pkg = null
		try {
			pkg = JSON.parse(read(join(dir, 'package.json')))
		} catch {}
		const version = pkg?.version
		if (!parseVersion(version) || (expected && version !== expected)) return
		let refused = null
		if (!read(join(dir, 'server', 'server.mjs'))) refused = 'no server'
		else if (source === 'volume' && !satisfies(core.version, pkg.core)) refused = `needs core ${pkg.core}`
		else if (source === 'volume' && read(join(dir, 'template', 'toolkit', 'package.json')) !== core.toolkit) {
			refused = 'toolkit differs from core'
		}
		out.push({ version, dir, source, refused })
	}
	look(root, 'image')
	// Every version the volume keeps : `current` (the gateway's last write) and the one before, the fallback.
	let names = []
	try {
		names = readdirSync(apps)
	} catch {}
	for (const name of names) if (parseVersion(name)) look(join(apps, name), 'volume', name)
	// Newest first ; at equal versions the image's copy wins.
	out.sort((a, b) => compareVersions(b.version, a.version) || (a.source === 'image' ? -1 : 1))
	return out
}

/**
 * The app to run : the newest one not refused and not failed. The image's is
 * the last resort even when refused, so the studio always starts.
 * @param {ReturnType<typeof listApps>} list
 * @param {Record<string, true>} failed  `${source}:${version}` of apps that died at start
 */
export function pickApp(list, failed = {}) {
	for (const app of list) if (!app.refused && !failed[`${app.source}:${app.version}`]) return app
	return list.find((a) => a.source === 'image') || null
}

/**
 * Runs the newest app and keeps it running. Returns a stop function (tests).
 * @param {{ root?: string, apps?: string, node?: string, poll?: number, grace?: number,
 *   log?: (line: object) => void, exit?: (code: number) => void, env?: NodeJS.ProcessEnv }} [options]
 */
export function launch({
	root = ROOT,
	apps = join(root, 'apps'),
	node = process.execPath,
	poll = 2000,
	grace = START_GRACE,
	log = (line) => console.log(JSON.stringify({ at: new Date().toISOString(), ...line })),
	exit = (code) => process.exit(code),
	env = process.env,
} = {}) {
	const core = readCore(root)
	const failed = {}
	let fallbackFrom = ''
	let child = null
	let app = null
	let startedAt = 0
	let switching = false
	let stopped = false
	let pointer = (read(join(apps, 'current')) || '').trim()

	const choose = () => {
		const list = listApps({ root, apps, core })
		for (const a of list)
			if (a.refused) log({ event: 'app-refused', version: a.version, source: a.source, reason: a.refused })
		return pickApp(list, failed)
	}

	const start = (next) => {
		app = next
		startedAt = Date.now()
		log({ event: 'app-start', version: app.version, source: app.source, core: core.version })
		child = spawn(node, [join(app.dir, 'server', 'server.mjs')], {
			stdio: 'inherit',
			env: { ...env, ANIM_STUDIO_CORE_DIR: join(root, 'core'), ANIM_STUDIO_FALLBACK: fallbackFrom },
		})
		child.on('exit', (code, signal) => {
			child = null
			if (stopped) return
			if (switching) {
				switching = false
				return start(choose())
			}
			const early = Date.now() - startedAt < grace
			log({ event: 'app-exit', version: app.version, source: app.source, code, signal, early })
			if (early && app.source === 'volume') {
				failed[`${app.source}:${app.version}`] = true
				fallbackFrom = app.version
				return start(choose())
			}
			// The image's app, or one that ran a while : the container's restart policy takes over.
			exit(code ?? 1)
		})
	}

	start(choose())
	const timer = setInterval(() => {
		const now = (read(join(apps, 'current')) || '').trim()
		if (now === pointer || switching) return
		pointer = now
		const next = choose()
		if (!next || !child || (next.version === app.version && next.source === app.source)) return
		log({ event: 'app-switch', from: app.version, to: next.version })
		fallbackFrom = ''
		switching = true
		child.kill('SIGTERM')
	}, poll)

	const stop = () => {
		stopped = true
		clearInterval(timer)
		if (child) child.kill('SIGTERM')
	}
	return { stop, running: () => app }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const { stop } = launch()
	for (const signal of ['SIGTERM', 'SIGINT']) {
		process.on(signal, () => {
			stop()
			setTimeout(() => process.exit(0), 5000).unref()
		})
	}
}
