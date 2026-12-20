// Paramètres › Stockage : the packs installed in the store (runtime/packs.mjs),
// their size and last use, and their removal.
//
//   GET    /api/packs          { packs: [{ name, label, size, files, installedAt, lastUse, packages, usedBy, propose }],
//                                fixed: [{ name, label, size, what, from }] }
//   DELETE /api/packs/<name>   { removed, size, usedBy } ; 404 when it is not installed
//
// The server only reads the store's records and deletes a pack's folder : it
// never imports from the store (it is Claude-writable). `used(pack)` stamps a
// pack's last use when the preview resolves an import from it, at most once a
// minute per pack, in one file at the store's root (STAMPS) : written through
// a new temp file (O_EXCL, no link followed) renamed over it, so a link Claude
// left there never makes the server write elsewhere ; read without following
// a link either. A page (X-Anim-Page) cannot DELETE here : page-guard.mjs
// refuses any write route it does not list.
//
// `fixed` : what the studio ships and Stockage cannot remove (the app, Claude
// Code, the toolkit, ffmpeg) with its size on disk, measured once per server
// start (a walk of those folders, links not followed) : they change only with
// a new install or a new app.

import {
	closeSync,
	constants,
	openSync,
	readFileSync,
	readdirSync,
	renameSync,
	rmSync,
	statSync,
	writeSync,
} from 'node:fs'
import { lstat, readdir } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { STORE, PACK_NAME, installedPacks, loadCatalogue, readJsonNoFollow, readRecord } from '../runtime/packs.mjs'

/** Unused this long and bigger than PROPOSE_SIZE : put on top with « Libérer N Mo » (card pack-cleanup). */
export const PROPOSE_AFTER = 30 * 24 * 3600 * 1000
export const PROPOSE_SIZE = 20 * 1000 * 1000
/** A pack's last use is written at most this often. */
const STAMP_EVERY = 60 * 1000
/** The server's last-use stamps, `{ <pack>: <ISO date> }`, at the store's root (a dot file : never a pack). */
export const STAMPS = '.last-use.json'
/** What the scan of an animation reads, at most. */
const SCAN_FILES = 400
const SCAN_BYTES = 1024 * 1024
const SOURCE = /\.(m?js|jsx|tsx?|html|vue|svelte)$/

const JSON_HEADERS = {
	'content-type': 'application/json',
	'cache-control': 'no-store',
	'x-content-type-options': 'nosniff',
}

/** A JSON answer, never cached. */
function json(res, status, body) {
	res.writeHead(status, JSON_HEADERS)
	res.end(JSON.stringify(body))
}

/**
 * Writes `data` as JSON to `file` through `<file>.tmp`, created new (O_EXCL, O_NOFOLLOW) then renamed :
 * neither the temp name nor the target, if Claude made them links, is followed.
 * @param {string} file
 * @param {object} data
 */
function writeJsonNoFollow(file, data) {
	const tmp = `${file}.tmp`
	rmSync(tmp, { force: true })
	const fd = openSync(tmp, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW, 0o644)
	try {
		writeSync(fd, JSON.stringify(data))
	} finally {
		closeSync(fd)
	}
	renameSync(tmp, file)
}

/**
 * The stamps file, only its well-formed entries.
 * @param {string} store
 * @returns {Record<string, string>}
 */
function readStamps(store) {
	const raw = readJsonNoFollow(join(store, STAMPS)) || {}
	const out = {}
	for (const name in raw) if (PACK_NAME.test(name) && Date.parse(raw[name])) out[name] = raw[name]
	return out
}

/**
 * The source files of one animation folder (node_modules and dot folders skipped), at most SCAN_FILES.
 * @param {string} dir
 */
function sources(dir) {
	const out = []
	/** Collects the sources under `d`. */
	const walk = (d) => {
		let entries = []
		try {
			entries = readdirSync(d, { withFileTypes: true })
		} catch {
			return
		}
		for (const e of entries) {
			if (out.length >= SCAN_FILES) return
			if (e.name.startsWith('.') || e.name === 'node_modules') continue
			const p = join(d, e.name)
			if (e.isDirectory()) walk(p)
			else if (e.isFile() && SOURCE.test(e.name)) out.push(p)
		}
	}
	walk(dir)
	return out
}

/**
 * For each pack, the animations of `work` whose source imports one of its packages.
 * @param {string} work
 * @param {Record<string, { packages: Record<string, string> }>} packs
 * @returns {Record<string, string[]>}
 */
export function animationsUsing(work, packs) {
	const out = {}
	const tests = []
	for (const name in packs) {
		out[name] = []
		const alt = Object.keys(packs[name].packages || {})
			.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
			.join('|')
		if (alt) tests.push([name, new RegExp(`(['"\`])(?:${alt})(?:/[^'"\`]*)?\\1`)])
	}
	let animations = []
	try {
		animations = readdirSync(join(work, 'animations'), { withFileTypes: true })
	} catch {}
	for (const a of animations) {
		if (!a.isDirectory() || a.name.startsWith('.')) continue
		const left = tests.slice()
		for (const file of sources(join(work, 'animations', a.name))) {
			if (!left.length) break
			let text = ''
			try {
				if (statSync(file).size > SCAN_BYTES) continue
				text = readFileSync(file, 'utf8')
			} catch {
				continue
			}
			for (let i = left.length - 1; i >= 0; i--) {
				if (!left[i][1].test(text)) continue
				out[left[i][0]].push(a.name)
				left.splice(i, 1)
			}
		}
	}
	for (const name in out) out[name].sort()
	return out
}

/**
 * The bytes under `path` : a file's size, a folder's files summed ; links are not followed, a missing path is null.
 * @param {string} path
 * @param {RegExp} [match] only the entries of the folder `path` whose name matches (its first level)
 * @returns {Promise<number | null>}
 */
export async function diskSize(path, match) {
	let st
	try {
		st = await lstat(path)
	} catch {
		return null
	}
	if (!st.isDirectory()) return st.isFile() ? st.size : 0
	let entries = []
	try {
		entries = await readdir(path, { withFileTypes: true })
	} catch {
		return 0
	}
	let bytes = 0
	for (const e of entries) {
		if (match && !match.test(e.name)) continue
		if (e.isDirectory()) bytes += (await diskSize(join(path, e.name))) || 0
		else if (e.isFile()) bytes += (await lstat(join(path, e.name)).catch(() => ({ size: 0 }))).size
	}
	return bytes
}

/**
 * What the studio ships and Stockage cannot remove, and where each size is read.
 * @param {{ root: string, version: string, coreDir: string, toolkit: string }} where
 *   root : the running app's folder ; coreDir : core's (ANIM_STUDIO_CORE_DIR), whose parent holds Claude Code's node_modules
 * @returns {{ name: string, label: string, what: string, parts: { path: string, match?: RegExp }[] }[]}
 */
export function fixedParts({ root, version, coreDir, toolkit }) {
	return [
		{
			name: 'app',
			label: `anim-studio ${version}`,
			what: 'L’app : la page, son serveur, les modèles de work/',
			parts: ['server', 'web', 'template', 'runtime', 'package.json'].map((f) => ({ path: join(root, f) })),
		},
		{
			name: 'claude-code',
			label: 'Claude Code',
			what: 'Claude Code, le SDK qui le pilote et les modules du serveur',
			parts: [{ path: join(dirname(coreDir), 'node_modules') }],
		},
		{
			name: 'toolkit',
			label: 'Boîte à outils',
			what: 'Les bibliothèques d’animation prêtes sans téléchargement (GSAP, three.js, PixiJS…)',
			parts: [{ path: toolkit }],
		},
		{
			name: 'ffmpeg',
			label: 'ffmpeg',
			what: 'L’encodeur des vidéos',
			parts: [
				{ path: '/usr/local/bin', match: /^ff(mpeg|probe)$/ },
				{ path: '/usr/local/lib', match: /^lib(av|sw|postproc)/ },
			],
		},
	]
}

/**
 * The Storage view's API and the preview's last-use stamp.
 * @param {{ store?: string, work?: string, catalogue?: Record<string, { label: string }>, now?: () => number,
 *   fixed?: ReturnType<typeof fixedParts> }} [options]
 */
export function createPacks({
	store = STORE,
	work = process.env.WORK_DIR || '/work',
	catalogue = loadCatalogue(),
	now = Date.now,
	fixed = [],
} = {}) {
	const stamped = {}
	let measured = null
	/**
	 * The fixed parts with their size, measured once (a part none of whose paths exists is left out).
	 * @returns {Promise<{ name: string, label: string, size: number, what: string, from: string }[]>}
	 */
	const fixedSizes = () =>
		(measured ||= (async () => {
			const out = []
			for (const f of fixed) {
				let size = null
				for (const part of f.parts) {
					const bytes = part.match ? await matchedSize(part) : await diskSize(part.path)
					if (bytes !== null) size = (size || 0) + bytes
				}
				if (size !== null)
					out.push({ name: f.name, label: f.label, size, what: f.what, from: f.parts.map((p) => p.path).join(', ') })
			}
			return out
		})().catch(() => []))
	/** A folder's matching entries, or null when it holds none. */
	const matchedSize = async ({ path, match }) => {
		const names = await readdir(path).catch(() => [])
		return names.some((n) => match.test(n)) ? diskSize(path, match) : null
	}
	/** The packages to look for in the animations : the catalogue's, the record's only for a pack it does not name. */
	const withPackages = (packs) => {
		const out = {}
		for (const name in packs) out[name] = { packages: catalogue[name]?.packages || packs[name].packages || {} }
		return out
	}

	/** The installed packs, the ones to propose first (biggest first), then by name. */
	const list = () => {
		const packs = installedPacks(store)
		const usedBy = animationsUsing(work, withPackages(packs))
		const stamps = readStamps(store)
		const t = now()
		const out = []
		for (const name in packs) {
			const r = packs[name]
			const lastUse =
				[stamps[name], r.lastUse, r.installedAt]
					.filter((d) => Date.parse(d))
					.sort()
					.at(-1) || null
			const last = Date.parse(lastUse) || 0
			const size = Number(r.size) || 0
			out.push({
				name,
				label: catalogue[name]?.label || name,
				size,
				files: Number(r.files) || 0,
				installedAt: r.installedAt || null,
				lastUse,
				packages: r.packages || {},
				usedBy: usedBy[name],
				propose: t - last > PROPOSE_AFTER && size > PROPOSE_SIZE,
			})
		}
		return out.sort((a, b) => b.propose - a.propose || (a.propose ? b.size - a.size : a.name < b.name ? -1 : 1))
	}

	/**
	 * Notes that the preview resolved an import from `pack`.
	 * @param {string} pack
	 */
	const used = (pack) => {
		const t = now()
		// The name comes from the preview's process, which runs Claude's code : only an installed pack is remembered.
		if (t - (stamped[pack] || 0) < STAMP_EVERY || !readRecord(store, pack)) return
		stamped[pack] = t
		try {
			writeJsonNoFollow(join(store, STAMPS), { ...readStamps(store), [pack]: new Date(t).toISOString() })
		} catch {}
	}

	/** Routes /api/packs ; true when it answered. */
	const handle = (req, res, path) => {
		if (path === '/api/packs' && req.method === 'GET') {
			const packs = list()
			fixedSizes().then((sizes) => json(res, 200, { packs, fixed: sizes }))
			return true
		}
		const m = /^\/api\/packs\/([^/]+)$/.exec(path)
		if (!m || req.method !== 'DELETE') return false
		const name = decodeURIComponent(m[1])
		const record = PACK_NAME.test(name) ? readRecord(store, name) : null
		if (!record) {
			json(res, 404, { error: 'not-installed' })
			return true
		}
		const usedBy = animationsUsing(work, withPackages({ [name]: record }))[name]
		rmSync(join(store, name), { recursive: true, force: true })
		delete stamped[name]
		const stamps = readStamps(store)
		if (stamps[name]) {
			delete stamps[name]
			try {
				writeJsonNoFollow(join(store, STAMPS), stamps)
			} catch {}
		}
		json(res, 200, { removed: name, size: Number(record.size) || 0, usedBy })
		return true
	}

	return { handle, list, used, fixedSizes }
}
