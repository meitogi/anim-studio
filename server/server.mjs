// anim-studio server : the page, its /api, and the chat WebSocket.
// Runs in the `app` container, reachable only through the gateway.

import http from 'node:http'
import { readFileSync, readdirSync, statSync, existsSync, writeFileSync, mkdirSync, accessSync, constants } from 'node:fs'
import { cp, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { dirname, join, extname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { WebSocketServer } from 'ws'
import { query, listSessions, getSessionMessages } from '@anthropic-ai/claude-agent-sdk'
import { hostAllowed, originAllowed } from './origin.mjs'
import { createTokenStore } from './token.mjs'
import { createChat } from './chat.mjs'
import { listPlans } from './plans.mjs'
import { createFiles } from './files.mjs'
import { createProjects } from './projects.mjs'
import { createTerminal } from './terminal.mjs'
import { bootstrapGallery, handleGallery, pageCsp, startPreview } from './gallery.mjs'
import { handleParams } from './params.mjs'
import { bootstrapPages, handlePagesList } from './pages.mjs'
import { PAGE_HEADER, pageRefusal } from './page-guard.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const WEB = join(ROOT, 'web')
const WORK = process.env.WORK_DIR || '/work'
const VERSION = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version
const PAGE_PORT = 26300
const PREVIEW_PORT = 26301

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml' }
const PAGE_HEADERS = {
	'content-security-policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' https://api.github.com; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
	'x-content-type-options': 'nosniff',
	'referrer-policy': 'no-referrer',
	'cache-control': 'no-store',
}

// The page's files, read once ; nothing else under web/ is ever served.
const FILES = {}
for (const name of readdirSync(WEB)) FILES[`/${name}`] = name
FILES['/'] = 'index.html'

// ── /work bootstrap ─────────────────────────────────────────────────────

// The toolkit installed in the image (template/toolkit's package.json + lock).
const TOOLKIT = process.env.TOOLKIT_DIR || join(ROOT, 'toolkit')
// Top-level template entries not copied file by file : the toolkit (below),
// the examples (copied by hand), and the runtime + sample animation, which
// gallery.mjs copies with their own rule (runtime version, sample once), and
// pages-runtime.js, copied by version too (pages.mjs).
const NOT_COPIED = { toolkit: true, examples: true, 'anim-runtime.js': true, animations: true, 'pages-runtime.js': true }

const sha256 = buf => createHash('sha256').update(buf).digest('hex')

/**
 * Copies `src` to `dest` unless the person changed `dest` since anim-studio
 * last wrote it : `stamp[rel]` holds the hash of what was written. A file
 * whose hash is not that one is theirs and stays ; one they deleted stays
 * deleted. An empty file counts as absent : Claude Code's sandbox leaves
 * 0-byte stubs (package.json & co).
 */
function copyTracked(src, dest, rel, stamp) {
	const want = readFileSync(src)
	const wantHash = sha256(want)
	let have = null
	try {
		have = readFileSync(dest)
	} catch {
		if (stamp[rel]) return false
	}
	if (have?.length) {
		const haveHash = sha256(have)
		if (haveHash === wantHash) {
			stamp[rel] = wantHash
			return false
		}
		if (stamp[rel] !== haveHash) return false
	}
	mkdirSync(dirname(dest), { recursive: true })
	writeFileSync(dest, want)
	stamp[rel] = wantHash
	return true
}

/**
 * Fills /work from the image : template/ (CLAUDE.md, the skills) file
 * by file, /work/package.json + lockfile from the toolkit, and the toolkit's
 * node_modules. Synchronous for the small files ; returns a promise for the
 * node_modules copy, which runs once per toolkit version (marker file
 * node_modules/.anim-studio-toolkit holds the version's lockfile hash).
 */
export function bootstrapWork({ work = WORK, template = join(ROOT, 'template'), toolkit = TOOLKIT, log = console.log } = {}) {
	try {
		accessSync(work, constants.W_OK)
	} catch {
		console.error(`${work} is not writable by uid ${process.getuid()} : create ./work next to compose.yaml before \`docker compose up\`.`)
		return Promise.resolve({ files: [], toolkit: false })
	}
	const stampPath = join(work, '.anim-studio', 'stamp.json')
	let stamp = {}
	try {
		stamp = JSON.parse(readFileSync(stampPath, 'utf8')).files || {}
	} catch {}
	const files = []
	for (const rel of readdirSync(template, { recursive: true })) {
		if (NOT_COPIED[rel.split('/')[0]] || !statSync(join(template, rel)).isFile()) continue
		if (copyTracked(join(template, rel), join(work, rel), rel, stamp)) files.push(rel)
	}
	const hasToolkit = existsSync(join(toolkit, 'node_modules'))
	if (hasToolkit) {
		for (const rel of ['package.json', 'package-lock.json']) {
			if (copyTracked(join(toolkit, rel), join(work, rel), rel, stamp)) files.push(rel)
		}
	} else log(`bootstrap : no toolkit in ${toolkit} (not an image build) ; /work/node_modules left as is`)
	if (files.length) {
		mkdirSync(dirname(stampPath), { recursive: true })
		writeFileSync(stampPath, JSON.stringify({ files: stamp }, null, '\t'))
		log(`bootstrap : ${files.length} file(s) written in ${work} (${files.join(', ')})`)
	}
	bootstrapGallery(work, dirname(template))
	bootstrapPages(work, template)
	if (!hasToolkit) return Promise.resolve({ files, toolkit: false })
	return copyToolkit(work, toolkit, log).then(copied => ({ files, toolkit: copied }))
}

async function copyToolkit(work, toolkit, log) {
	const version = sha256(readFileSync(join(toolkit, 'package-lock.json'))).slice(0, 16)
	const marker = join(work, 'node_modules', '.anim-studio-toolkit')
	if ((await readFile(marker, 'utf8').catch(() => '')).trim() === version) return false
	const started = Date.now()
	log(`bootstrap : copying the toolkit ${version} into ${work}/node_modules…`)
	// Packages the person added stay ; the toolkit's own are overwritten.
	await cp(join(toolkit, 'node_modules'), join(work, 'node_modules'), { recursive: true, force: true, verbatimSymlinks: true })
	await writeFile(marker, `${version}\n`)
	log(`bootstrap : toolkit copied in ${((Date.now() - started) / 1000).toFixed(1)} s`)
	return true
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

export function createServer({ tokens, chat, sessions, work = WORK, files = createFiles({ work }), projects = createProjects({ work }), terminal = createTerminal({ getToken: tokens.get, version: VERSION, cwd: WORK }) }) {
	const server = http.createServer(async (req, res) => {
		const path = (req.url || '/').split('?')[0]
		// A page's call, relayed by the studio (web/page-bridge.js) : page-guard.mjs decides.
		if (req.headers[PAGE_HEADER] !== undefined && path.startsWith('/api/')) {
			const refusal = await pageRefusal(req, path, work).catch(() => 'Refusé.')
			if (refusal) {
				res.shouldKeepAlive = false
				return json(res, 403, { error: 'page-refused', message: refusal })
			}
		}
		if (handleGallery(req, res, path)) return
		if (handleParams(req, res, path)) return
		if (handlePagesList(req, res, path)) return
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
				if (path === '/api/plans' && req.method === 'GET') return json(res, 200, listPlans(WORK))
				if (files(req, res, path)) return
				if (projects.handle(req, res, path)) return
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

/**
 * Interactive `claude` (the Terminal tab, or `docker exec … claude` when the
 * page is broken) stops at first-run screens : the theme picker, then « do you
 * trust /work ? ». Both are answered once in its config file, keeping
 * whatever is already there (a theme picked later wins).
 */
export function prepareClaudeConfig({ dir = process.env.CLAUDE_CONFIG_DIR, work = WORK, log = console.log } = {}) {
	if (!dir) return
	const file = join(dir, '.claude.json')
	let config = {}
	if (existsSync(file)) {
		try {
			config = JSON.parse(readFileSync(file, 'utf8'))
		} catch {
			log(`bootstrap : ${file} is not JSON ; left as is`)
			return
		}
	}
	const projects = config.projects || (config.projects = {})
	const project = projects[work] || (projects[work] = {})
	if (config.hasCompletedOnboarding && config.theme && project.hasTrustDialogAccepted) return
	config.hasCompletedOnboarding = true
	if (!config.theme) config.theme = 'dark'
	project.hasTrustDialogAccepted = true
	mkdirSync(dir, { recursive: true })
	writeFileSync(file, JSON.stringify(config, null, 2))
	log(`bootstrap : first-run screens of interactive claude answered in ${file}`)
}

// ── main ────────────────────────────────────────────────────────────────

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	prepareClaudeConfig()
	bootstrapWork().catch(e => console.error(`bootstrap : the toolkit copy failed (${e.message}) ; it is retried at the next start.`))
	const tokens = createTokenStore()
	// A session moved to another project : the chat reloads its CLAUDE.md.
	const projects = createProjects({ work: WORK, onSessionMoved: (id, nom) => chat.sessionMoved(id, nom) })
	const chat = createChat({
		query,
		getSessionMessages,
		getToken: tokens.get,
		version: VERSION,
		cwd: WORK,
		projects,
	})
	const sessions = async () => {
		const list = await listSessions({ dir: WORK }).catch(() => [])
		const out = []
		for (const s of list) out.push({ id: s.sessionId, title: s.customTitle || s.summary || '', lastModified: s.lastModified })
		out.sort((a, b) => b.lastModified - a.lastModified)
		return out
	}
	createServer({ tokens, chat, sessions, projects }).listen(PAGE_PORT, () => console.log(`anim-studio ${VERSION} on :${PAGE_PORT}`))
	startPreview({ work: WORK, port: PREVIEW_PORT }).catch(e => console.error(`preview: ${e.message}`))
	process.on('SIGTERM', () => process.exit(0))
}
