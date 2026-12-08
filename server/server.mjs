// anim-studio server : the page, its /api, and the chat WebSocket.
// Runs in the `app` container, reachable only through the gateway.

import http from 'node:http'
import { readFileSync, readdirSync, existsSync, copyFileSync, accessSync, constants } from 'node:fs'
import { dirname, join, extname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { WebSocketServer } from 'ws'
import { query, listSessions, getSessionMessages } from '@anthropic-ai/claude-agent-sdk'
import { hostAllowed, originAllowed } from './origin.mjs'
import { createTokenStore } from './token.mjs'
import { createChat } from './chat.mjs'
import { createFiles } from './files.mjs'
import { createTerminal } from './terminal.mjs'
import { bootstrapGallery, handleGallery, pageCsp, startPreview } from './gallery.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const WEB = join(ROOT, 'web')
const WORK = process.env.WORK_DIR || '/work'
const VERSION = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version
const PAGE_PORT = 26300
const PREVIEW_PORT = 26301

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml' }
const PAGE_HEADERS = {
	'content-security-policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' https://api.github.com; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
	'x-content-type-options': 'nosniff',
	'referrer-policy': 'no-referrer',
	'cache-control': 'no-store',
}

// The page's files, read once ; nothing else under web/ is ever served.
const FILES = {}
for (const name of readdirSync(WEB)) FILES[`/${name}`] = name
FILES['/'] = 'index.html'

// ── /work bootstrap ─────────────────────────────────────────────────────

function bootstrapWork() {
	try {
		accessSync(WORK, constants.W_OK)
	} catch {
		console.error(`${WORK} is not writable by uid ${process.getuid()} : create ./work next to compose.yaml before \`docker compose up\`.`)
		return
	}
	const target = join(WORK, 'CLAUDE.md')
	if (!existsSync(target)) copyFileSync(join(ROOT, 'template', 'CLAUDE.md'), target)
	bootstrapGallery(WORK, ROOT)
}

// ── HTTP ────────────────────────────────────────────────────────────────

function readBody(req, limit) {
	return new Promise((resolve, reject) => {
		let body = ''
		req.setEncoding('utf8')
		req.on('data', chunk => {
			body += chunk
			if (body.length > limit) {
				reject(new Error('too large'))
				req.destroy()
			}
		})
		req.on('end', () => resolve(body))
		req.on('error', reject)
	})
}

function json(res, status, body) {
	res.writeHead(status, { ...PAGE_HEADERS, 'content-type': 'application/json' })
	res.end(JSON.stringify(body))
}

export function createServer({ tokens, chat, sessions, files = createFiles({ work: WORK }), terminal = createTerminal({ getToken: tokens.get, version: VERSION, cwd: WORK }) }) {
	const server = http.createServer(async (req, res) => {
		const path = (req.url || '/').split('?')[0]
		if (handleGallery(req, res, path)) return
		if (path.startsWith('/api/')) {
			const unsafe = req.method !== 'GET' && req.method !== 'HEAD'
			if (!originAllowed(req, { unsafe })) return json(res, 403, { error: 'origin refused' })
			try {
				if (path === '/api/info' && req.method === 'GET') return json(res, 200, { version: VERSION })
				if (path === '/api/token' && req.method === 'GET') return json(res, 200, tokens.status())
				if (path === '/api/token' && req.method === 'POST') {
					if (!(req.headers['content-type'] || '').startsWith('application/json')) return json(res, 415, { error: 'json only' })
					const { token } = JSON.parse(await readBody(req, 8192))
					if (typeof token !== 'string' || !/^[\x21-\x7e]{20,4000}$/.test(token.trim())) {
						return json(res, 400, { error: 'invalid token format' })
					}
					const status = tokens.set(token.trim())
					chat.tokenChanged()
					return json(res, 200, await status)
				}
				if (path === '/api/sessions' && req.method === 'GET') return json(res, 200, await sessions())
				if (files(req, res, path)) return
			} catch (e) {
				return json(res, 400, { error: 'bad request' })
			}
			return json(res, 404, { error: 'not found' })
		}
		// Static : Host check only (DNS rebinding) ; no Origin on navigation.
		if (!hostAllowed(req)) return json(res, 403, { error: 'host refused' })
		if (terminal.serve(req, res, path)) return
		const file = FILES[path]
		if (!file || req.method !== 'GET') return json(res, 404, { error: 'not found' })
		res.writeHead(200, { ...PAGE_HEADERS, 'content-security-policy': pageCsp(PAGE_HEADERS['content-security-policy'], req.headers.host), 'content-type': TYPES[extname(file)] || 'application/octet-stream' })
		res.end(readFileSync(join(WEB, file)))
	})

	const wss = new WebSocketServer({ noServer: true, maxPayload: 1 << 20 })
	server.on('upgrade', (req, socket, head) => {
		if (terminal.upgrade(req, socket, head)) return
		if (req.url !== '/ws' || !originAllowed(req, { unsafe: true })) {
			socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n')
			return
		}
		wss.handleUpgrade(req, socket, head, ws => {
			chat.attach(ws)
			ws.on('message', data => {
				let msg
				try {
					msg = JSON.parse(String(data))
				} catch {
					return
				}
				chat.handle(ws, msg).catch(e => console.error(`chat: ${e.message}`))
			})
			ws.on('close', () => chat.detach(ws))
		})
	})
	return server
}

// ── main ────────────────────────────────────────────────────────────────

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	bootstrapWork()
	const tokens = createTokenStore()
	const chat = createChat({
		query,
		getSessionMessages,
		getToken: tokens.get,
		version: VERSION,
		cwd: WORK,
	})
	const sessions = async () => {
		const list = await listSessions({ dir: WORK }).catch(() => [])
		const out = []
		for (const s of list) out.push({ id: s.sessionId, title: s.customTitle || s.summary || '', lastModified: s.lastModified })
		out.sort((a, b) => b.lastModified - a.lastModified)
		return out
	}
	createServer({ tokens, chat, sessions }).listen(PAGE_PORT, () => console.log(`anim-studio ${VERSION} on :${PAGE_PORT}`))
	startPreview({ work: WORK, port: PREVIEW_PORT }).catch(e => console.error(`preview: ${e.message}`))
	process.on('SIGTERM', () => process.exit(0))
}
