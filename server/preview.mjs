// The preview's process : Vite (gallery.mjs startPreview) runs in a child of
// the server, never in the server itself. Vite loads code from /work (a CSS
// preprocessor in work/node_modules is enough), Claude writes /work, and the
// server holds the token in its memory : the two must not share a process.
//
// A second process is not a boundary by itself : with the same uid and the
// same PID namespace, the child reads /proc/<pid>/mem of the server and
// /proc/<pid>/environ of every `claude` (which carries the token). So the
// child runs under bubblewrap, like the commands Claude Code runs : its own
// user and PID namespaces and a fresh /proc (no other process of the
// container can be named from inside), the file tree read-only, a /tmp of
// its own, Claude's home hidden. One folder is writable : /work/pages, where
// the pages' file API writes (pages.mjs). The rest of /work is not : `claude`
// reads its settings from /work/.claude and /work/.mcp.json, and what this
// process runs must not be able to write what `claude` then runs.
//
// What the child gets : an env built from PASS_ENV (no token, nothing of
// Claude's), its options as one argument, and fd 3, a pipe it only writes.
// Its own output (Vite's) comes back on two pipes and is logged line by line,
// marked `says:` : it never reaches the server's stdout raw, where it would
// read as a line of the launcher's own.
// What comes back on fd 3, one line each, anything else dropped :
//   listening <port>     the preview answers
//   use <pack>           an import resolved from the pack store
// Nothing is ever sent to the child, so nothing of the server can reach it.

import { spawn } from 'node:child_process'
import { closeSync, constants, existsSync, mkdirSync, openSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { STORE } from '../runtime/packs.mjs'

const CHILD = fileURLToPath(new URL('preview-child.mjs', import.meta.url))
/** Variables the preview's process may inherit from the server ; nothing else. */
export const PASS_ENV = ['PATH', 'LANG', 'LC_ALL', 'TZ', 'NODE_ENV']
/** The child's own /tmp (Vite's cache), in memory. */
const TMP_BYTES = 512 * 1024 * 1024
/** The child's own /dev/shm, in memory : nothing it runs needs more, and the container's is not shared with it. */
const SHM_BYTES = 64 * 1024 * 1024
/** A line the child may write is short : what it sends without an end of line is kept up to this, then dropped. */
const MAX_LINE = 256
/** A line of the child's own output, as the server logs it : cut here, so flooding costs it the same as the server. */
const MAX_OUT = 1000
const LISTENING = /^listening (\d{1,5})$/
const USE = /^use ([a-z0-9][a-z0-9-]{0,40})$/

/**
 * The preview process's env : the PASS_ENV variables of `env` that are set.
 * @param {NodeJS.ProcessEnv} [env]
 */
export function previewEnv(env = process.env) {
	const out = {}
	for (const key of PASS_ENV) if (env[key] !== undefined) out[key] = env[key]
	return out
}

/**
 * `work`/pages opened as a folder, created when absent ; null when it is not a real folder.
 * No link is followed : Claude could make it one, and the folder behind it would become writable.
 * @param {string} work
 */
function openPages(work) {
	const dir = join(work, 'pages')
	try {
		mkdirSync(dir)
	} catch {}
	try {
		return openSync(dir, constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW)
	} catch {
		return null
	}
}

// The order matters : everything read-only, a private /tmp over it, then the folders the preview reads (in a test
// they sit under /tmp), the hidden ones shown empty, and last the one writable folder, bound from an open
// descriptor so that what was checked is what is bound.
/**
 * bubblewrap's arguments for the preview's process : own user and PID namespaces, a fresh /proc,
 * everything read-only but `work`/pages (descriptor `pages`, null : nothing writable), `hide` shown empty.
 * @param {{ work: string, pages?: number | null, read?: string[], hide?: string[] }} options
 */
export function sandboxArgs({ work, pages = null, read = [], hide = [] }) {
	const args = ['--unshare-user', '--unshare-pid', '--disable-userns', '--die-with-parent', '--new-session']
	args.push('--ro-bind', '/', '/', '--dev', '/dev', '--proc', '/proc', '--size', String(TMP_BYTES), '--tmpfs', '/tmp')
	// --size holds for the next --tmpfs only : /dev/shm, which --dev leaves at half the machine's memory, gets its own.
	args.push('--size', String(SHM_BYTES), '--tmpfs', '/dev/shm')
	for (const dir of [work, ...read]) if (existsSync(dir)) args.push('--ro-bind', dir, dir)
	for (const dir of hide) if (existsSync(dir)) args.push('--tmpfs', dir, '--remount-ro', dir)
	if (pages !== null) args.push('--bind-fd', String(pages), join(work, 'pages'))
	return args
}

// A child that dies, or does not start, is started again after `retry(n)` ms (n deaths in a row ; a child that
// answered resets n), each death logged. Without bubblewrap there is no preview : never an unsandboxed child.
// `sandbox: false` is for tests on a machine without bubblewrap : never in the server.
/**
 * Starts the preview in its own sandboxed process and keeps it running ; `onStart(port, pid)` at every start.
 * Returns `{ ready, stop() }` : `ready` resolves to `{ port, pid }` once it answers, `stop()` once it is gone.
 * @param {{ work: string, port: number, host?: string, runtime?: string, toolkit?: string, packs?: string,
 *   onPackUse?: (pack: string) => void, onStart?: (port: number, pid: number) => void, sandbox?: boolean,
 *   hide?: string[], retry?: (n: number) => number, log?: (line: string) => void, env?: NodeJS.ProcessEnv }} options
 */
export function startPreviewProcess({
	work,
	port,
	host,
	runtime,
	toolkit = process.env.TOOLKIT_DIR || '/node_modules',
	packs = STORE,
	onPackUse = () => {},
	onStart = () => {},
	sandbox = true,
	hide = [],
	retry = (n) => Math.min(30_000, 1000 * 2 ** n),
	log = (line) => console.error(`preview: ${line}`),
	env = process.env,
}) {
	const node = [process.execPath, CHILD, JSON.stringify({ work, port, host, runtime, toolkit, packs })]
	const read = [runtime, toolkit, packs].filter(Boolean)
	let child = null
	let deaths = 0
	let stopped = false
	let timer = null
	const ready = Promise.withResolvers()

	/** Spawns the child and reads its pipe. */
	const start = () => {
		// Descriptor 4 of bwrap : the pages folder, opened here.
		const pages = sandbox ? openPages(work) : null
		if (sandbox && pages === null) log(`${join(work, 'pages')} is not a folder ; pages cannot write their files`)
		const argv = sandbox
			? ['bwrap', ...sandboxArgs({ work, pages: pages === null ? null : 4, read, hide }), ...node]
			: node
		// Its output goes through `log`, never straight to the server's stdout : it is Claude's code, and the
		// launcher's log is read as lines of its own shape — a line of the child's is marked as the child's.
		const stdio = ['ignore', 'pipe', 'pipe', 'pipe']
		if (pages !== null) stdio.push(pages)
		const proc = spawn(argv[0], argv.slice(1), { env: previewEnv(env), stdio })
		if (pages !== null) closeSync(pages)
		child = proc
		let pending = ''
		let dead = false
		let said = false
		const pipe = proc.stdio[3]
		for (const stream of [proc.stdout, proc.stderr]) {
			let rest = ''
			stream.setEncoding('utf8').on('error', () => {})
			stream.on('data', (chunk) => {
				const written = (rest + chunk).split('\n')
				rest = written.pop().slice(0, MAX_OUT)
				for (const text of written) if (text.trim()) log(`says: ${text.slice(0, MAX_OUT)}`)
			})
		}
		// Node's pipe is a socket pair : closing this end's writing side leaves the child nothing to read, ever.
		pipe.end()
		pipe.on('error', () => {})
		// One line the child wrote : anything but the two known shapes is dropped.
		pipe.setEncoding('utf8').on('data', (chunk) => {
			const lines = (pending + chunk).split('\n')
			pending = lines.pop()
			if (pending.length > MAX_LINE) pending = ''
			for (const text of lines) {
				const listening = LISTENING.exec(text)
				const use = listening ? null : USE.exec(text)
				if (use) onPackUse(use[1])
				if (!listening) continue
				// A port outside the range, or a second one, is not a start : the child says it answers once.
				const got = Number(listening[1])
				if (said || got < 1 || got > 65535) continue
				said = true
				deaths = 0
				const started = { port: got, pid: proc.pid }
				onStart(started.port, started.pid)
				ready.resolve(started)
			}
		})
		/** This child is gone (`why`) : another one after a while, unless the preview was stopped. */
		const died = (why) => {
			if (dead) return
			dead = true
			if (child === proc) child = null
			if (stopped) return
			const wait = retry(deaths++)
			log(`${why} ; starting again in ${wait} ms`)
			timer = setTimeout(start, wait)
		}
		proc.on('error', (e) => died(`${argv[0]} did not start (${e.code || e.message})`))
		proc.on('exit', (code, signal) => died(`stopped (${signal || `code ${code}`})`))
	}
	start()
	return {
		ready: ready.promise,
		/** Ends the preview for good ; resolves once its process is gone. */
		stop() {
			stopped = true
			clearTimeout(timer)
			const proc = child
			if (!proc) return Promise.resolve()
			const gone = new Promise((resolve) => proc.once('close', resolve))
			proc.kill('SIGTERM')
			return gone
		},
	}
}
