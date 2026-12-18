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
// container can be named from inside), the file tree read-only except /work,
// a /tmp of its own, Claude's home hidden.
//
// What the child gets : an env built from PASS_ENV (no token, nothing of
// Claude's), its options as one argument, and fd 3, a pipe it only writes.
// What comes back on that pipe, one line each, anything else dropped :
//   listening <port>     the preview answers
//   use <pack>           an import resolved from the pack store
// Nothing is ever sent to the child, so nothing of the server can reach it.

import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { STORE } from '../runtime/packs.mjs'

const CHILD = fileURLToPath(new URL('preview-child.mjs', import.meta.url))
/** Variables the preview's process may inherit from the server ; nothing else. */
export const PASS_ENV = ['PATH', 'LANG', 'LC_ALL', 'TZ', 'NODE_ENV']
/** The child's own /tmp (Vite's cache), in memory. */
const TMP_BYTES = 512 * 1024 * 1024
/** A line the child may write is short : what it sends without an end of line is kept up to this, then dropped. */
const MAX_LINE = 256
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

// The order matters : everything read-only, a private /tmp over it, then the folders the preview reads (in a test
// they sit under /tmp), the hidden ones shown empty, and /work last, writable (the pages' file API writes there).
/**
 * bubblewrap's arguments for the preview's process : own user and PID namespaces,
 * a fresh /proc, read-only but `work`, `hide` folders shown empty.
 * @param {{ work: string, read?: string[], hide?: string[] }} options
 */
export function sandboxArgs({ work, read = [], hide = [] }) {
	const args = ['--unshare-user', '--unshare-pid', '--disable-userns', '--die-with-parent', '--new-session']
	args.push('--ro-bind', '/', '/', '--dev', '/dev', '--proc', '/proc', '--size', String(TMP_BYTES), '--tmpfs', '/tmp')
	for (const dir of read) if (existsSync(dir)) args.push('--ro-bind', dir, dir)
	for (const dir of hide) if (existsSync(dir)) args.push('--tmpfs', dir, '--remount-ro', dir)
	args.push('--bind', work, work)
	return args
}

// A child that dies is started again after `retry(n)` ms (n deaths in a row ; a child that answered resets n),
// each death logged. A sandbox that cannot start (no bwrap) is logged once and never replaced by an unsandboxed
// child. `sandbox: false` is for tests on a machine without bubblewrap : never in the server.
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
	const options = JSON.stringify({ work, port, host, runtime, toolkit, packs })
	const node = [process.execPath, CHILD, options]
	const read = [runtime, toolkit, packs].filter(Boolean)
	const [command, ...args] = sandbox ? ['bwrap', ...sandboxArgs({ work, read, hide }), ...node] : node
	let child = null
	let deaths = 0
	let stopped = false
	let timer = null
	const ready = Promise.withResolvers()
	// A preview that never starts is logged, not thrown : the server runs without it.
	ready.promise.catch(() => {})

	/** One line the child wrote : anything but the two known shapes is dropped. */
	const line = (text) => {
		const listening = LISTENING.exec(text)
		if (listening) {
			deaths = 0
			const started = { port: Number(listening[1]), pid: child.pid }
			onStart(started.port, started.pid)
			return ready.resolve(started)
		}
		const use = USE.exec(text)
		if (use) onPackUse(use[1])
	}
	/** Spawns the child and reads its pipe. */
	const start = () => {
		let pending = ''
		child = spawn(command, args, { env: previewEnv(env), stdio: ['ignore', 'inherit', 'inherit', 'pipe'] })
		// Node's pipe is a socket pair : closing this end's writing side leaves the child nothing to read, ever.
		child.stdio[3].end()
		child.stdio[3].setEncoding('utf8').on('data', (chunk) => {
			const lines = (pending + chunk).split('\n')
			pending = lines.pop()
			if (pending.length > MAX_LINE) pending = ''
			for (const text of lines) line(text)
		})
		child.on('error', (e) => {
			stopped = true
			log(`${command} did not start (${e.code || e.message}) ; no preview`)
			ready.reject(e)
		})
		child.on('exit', (code, signal) => {
			child = null
			if (stopped) return
			const wait = retry(deaths++)
			log(`stopped (${signal || `code ${code}`}) ; starting again in ${wait} ms`)
			timer = setTimeout(start, wait)
		})
	}
	start()
	return {
		ready: ready.promise,
		/** Ends the preview for good ; resolves once its process is gone. */
		stop() {
			stopped = true
			clearTimeout(timer)
			if (!child) return Promise.resolve()
			const gone = once(child, 'exit')
			child.kill('SIGTERM')
			return gone
		},
	}
}
