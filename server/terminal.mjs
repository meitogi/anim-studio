// The Terminal tab : one `claude` process in a PTY per WebSocket.
//
// Only `claude` is ever spawned here (no shell), with the token in that
// process's env only (childEnv, with CLAUDE_CODE_SUBPROCESS_ENV_SCRUB=1 so
// the commands Claude runs do not inherit it). The PTY dies with its socket.
//
// Wire : the page connects to /ws/terminal?cols=&rows=[&resume=<uuid>].
// Page → server : JSON text frames { type: 'input', data } | { type: 'resize', cols, rows }.
// Server → page : the PTY's output as binary frames ; JSON text frames for
// { type: 'no-token' } and { type: 'exit', code }.
//
// A session running a turn in the chat is not resumed here : two `claude`
// writing one transcript would corrupt it. The pane says so, nothing runs.

import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { WebSocketServer } from 'ws'
import { originAllowed, hostAllowed } from './origin.mjs'
import { childEnv } from './chat.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// xterm.js, served from the app's own node_modules (no CDN).
const VENDOR = {
	'/vendor/xterm.mjs': ['@xterm/xterm/lib/xterm.mjs', 'text/javascript; charset=utf-8'],
	'/vendor/xterm.css': ['@xterm/xterm/css/xterm.css', 'text/css; charset=utf-8'],
	'/vendor/addon-fit.mjs': ['@xterm/addon-fit/lib/addon-fit.mjs', 'text/javascript; charset=utf-8'],
}

/** node-pty, loaded on the first terminal only (it is a native module). */
function ptySpawn(file, args, options) {
	return createRequire(import.meta.url)('node-pty').spawn(file, args, options)
}

/** The env of the terminal's `claude` : the chat's child env, plus a terminal type. */
export function terminalEnv(token, version, env = process.env) {
	const out = childEnv(token, version, env)
	out.TERM = 'xterm-256color'
	out.COLORTERM = 'truecolor'
	return out
}

const size = (v, fallback, max) => {
	const n = Number(v)
	return Number.isInteger(n) && n > 0 && n <= max ? n : fallback
}

/** Shown in the pane instead of `claude --resume` of a session the chat runs. */
export const BUSY_RESUME =
	'Claude travaille dans cette session dans le chat : attends la fin de sa réponse (ou arrête-la), puis rouvre le terminal sur cette session.'

export function createTerminal({
	getToken,
	version,
	cwd = '/work',
	spawn = ptySpawn,
	running = () => false,
	log = console.error,
}) {
	const wss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 })
	const vendorCache = {}

	function start(ws, url) {
		const token = getToken()
		if (!token) {
			ws.send(JSON.stringify({ type: 'no-token' }))
			return ws.close(4001, 'no-token')
		}
		const resume = url.searchParams.get('resume')
		const args = resume && UUID_RE.test(resume) ? ['--resume', resume] : []
		if (args.length && running(resume)) {
			ws.send(Buffer.from(`\r\n${BUSY_RESUME}\r\n`))
			return ws.close()
		}
		let pty
		try {
			pty = spawn('claude', args, {
				name: 'xterm-256color',
				cols: size(url.searchParams.get('cols'), 80, 1000),
				rows: size(url.searchParams.get('rows'), 24, 500),
				cwd,
				env: terminalEnv(token, version),
			})
		} catch (e) {
			log(`terminal: ${e.message}`)
			ws.send(JSON.stringify({ type: 'exit', code: -1 }))
			return ws.close()
		}
		pty.onData((data) => {
			if (ws.readyState === ws.OPEN) ws.send(Buffer.from(data))
		})
		pty.onExit(({ exitCode }) => {
			if (ws.readyState === ws.OPEN) {
				ws.send(JSON.stringify({ type: 'exit', code: exitCode }))
				ws.close()
			}
		})
		ws.on('message', (data, isBinary) => {
			if (isBinary) return
			let msg
			try {
				msg = JSON.parse(String(data))
			} catch {
				return
			}
			if (msg?.type === 'input' && typeof msg.data === 'string') pty.write(msg.data)
			else if (msg?.type === 'resize') pty.resize(size(msg.cols, 80, 1000), size(msg.rows, 24, 500))
		})
		ws.on('close', () => {
			try {
				pty.kill()
			} catch {}
		})
	}

	return {
		/** WebSocket upgrade : true when it was /ws/terminal (accepted or refused). */
		upgrade(req, socket, head) {
			const url = new URL(req.url || '/', 'http://x')
			if (url.pathname !== '/ws/terminal') return false
			if (!originAllowed(req, { unsafe: true })) {
				socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n')
				return true
			}
			wss.handleUpgrade(req, socket, head, (ws) => start(ws, url))
			return true
		},
		/** Static : xterm.js files. True when the path was one of them. */
		serve(req, res, path) {
			const entry = VENDOR[path]
			if (!entry || req.method !== 'GET' || !hostAllowed(req)) return false
			const [file, type] = entry
			vendorCache[path] ??= readFileSync(join(ROOT, 'node_modules', file))
			res.writeHead(200, { 'content-type': type, 'x-content-type-options': 'nosniff', 'cache-control': 'no-store' })
			res.end(vendorCache[path])
			return true
		},
	}
}
