// Gallery, preview origin and exports.
//
// - Page side (26300) : GET /api/animations, GET /api/references,
//   POST /api/exports/<name>.<mp4|webm> (streamed into work/exports/), and
//   mediabunny's browser build under /vendor/.
// - Preview origin (26301) : /work served read-only by Vite, so Claude's
//   JavaScript runs on another origin than the page and cannot call its /api.
//   startPreview() runs in the preview's own process (preview.mjs), never in
//   the server : Vite loads code from /work, and the server holds the token.

import http from 'node:http'
import { createRequire } from 'node:module'
import {
	createWriteStream,
	existsSync,
	mkdirSync,
	readFileSync,
	readdirSync,
	renameSync,
	rmSync,
	statSync,
	openSync,
	readSync,
	closeSync,
} from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { pipeline } from 'node:stream/promises'
import { hostAllowed, originAllowed } from './origin.mjs'
import { handlePagesApi } from './pages.mjs'
import { runtimes } from '../runtime/vite.config.mjs'
import { STORE, packsResolver } from '../runtime/packs.mjs'

const WORK = process.env.WORK_DIR || '/work'
const RUNTIME = join(dirname(fileURLToPath(import.meta.url)), '..', 'runtime')
const EXPORT_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,120}\.(mp4|webm)$/
const EXPORT_TYPES = { mp4: 'video/mp4', webm: 'video/webm' }
const EXPORT_LIMIT = 8 * 1024 ** 3
const VIDEO_EXT = /\.(mp4|webm|mov|m4v)$/i

// ── preview origin ──────────────────────────────────────────────────────

/** `http://localhost:26300` → `http://localhost:26301` : the preview is the page's port + 1. */
export function previewOrigin(host) {
	const m = /^(.*):(\d+)$/.exec(host || '')
	return m ? `http://${m[1]}:${Number(m[2]) + 1}` : 'http://localhost:26301'
}

/** The page's CSP plus the preview origin as frame and media source. */
export function pageCsp(csp, host) {
	const preview = previewOrigin(host)
	return `${csp}; frame-src ${preview}; media-src 'self' ${preview}`
}

/** The preview origin's headers : its CSP, framed by the page only. */
function previewHeaders(host) {
	const m = /^(.*):(\d+)$/.exec(host || '')
	const page = m ? `http://${m[1]}:${Number(m[2]) - 1}` : 'http://localhost:26300'
	return {
		'content-security-policy':
			"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; " +
			"img-src 'self' data: blob:; font-src 'self' data:; media-src 'self' blob:; worker-src 'self' blob:; " +
			`connect-src 'self'; frame-ancestors ${page}; base-uri 'none'; form-action 'none'`,
		'x-content-type-options': 'nosniff',
		'referrer-policy': 'no-referrer',
	}
}

/** A plain-text answer. */
function plain(res, status, text) {
	res.writeHead(status, { 'content-type': 'text/plain; charset=utf-8' })
	res.end(text)
}

/**
 * Serves `work` read-only on `port` through Vite (dev server : bare imports
 * resolved up the folders — an animation's own node_modules, then the
 * toolkit in /node_modules, then the pack store `packs` — reload when Claude
 * edits a file), plus /anim-runtime.js and /pages-runtime.js from `runtime`.
 * `onPackUse(pack)` is called when an import resolves from the store.
 * Resolves to the http.Server once listening.
 */
export async function startPreview({
	work = WORK,
	port,
	host,
	runtime = RUNTIME,
	toolkit = process.env.TOOLKIT_DIR || '/node_modules',
	packs = STORE,
	onPackUse = () => {},
} = {}) {
	const { createServer } = await import('vite')
	const server = http.createServer()
	const vite = await createServer({
		configFile: false,
		root: work,
		cacheDir: '/tmp/anim-studio-vite',
		// Inline, so Vite never looks for a postcss.config.* in /work : Claude writes there.
		css: { postcss: {} },
		appType: 'mpa',
		logLevel: 'warn',
		clearScreen: false,
		server: {
			middlewareMode: true,
			hmr: { server },
			fs: { strict: true, allow: [work, runtime, toolkit, packs] },
			allowedHosts: ['localhost', '127.0.0.1'],
			watch: { ignored: ['**/exports/**'] },
		},
		plugins: [runtimes(runtime), packsResolver({ store: packs, onUse: onPackUse })],
	})
	server.on('request', (req, res) => {
		if (!hostAllowed(req)) return plain(res, 403, 'host refused\n')
		// Pages' file API (pages.mjs) : the one place on this origin that writes.
		if (handlePagesApi(req, res, work)) return
		if (req.method !== 'GET' && req.method !== 'HEAD') return plain(res, 405, 'read-only\n')
		let path
		try {
			path = decodeURIComponent((req.url || '/').split('?')[0])
		} catch {
			return plain(res, 400, 'bad path\n')
		}
		if (path.split('/').includes('..') || path.startsWith('/api/') || path === '/api')
			return plain(res, 404, 'not found\n')
		const headers = previewHeaders(req.headers.host)
		for (const name in headers) res.setHeader(name, headers[name])
		vite.middlewares(req, res, () => plain(res, 404, 'not found\n'))
	})
	server.on('close', () => vite.close())
	await new Promise((resolve) => server.listen(port, host, resolve))
	return server
}

// ── page /api ───────────────────────────────────────────────────────────

/** A JSON answer, never cached. */
function json(res, status, body) {
	res.writeHead(status, {
		'content-type': 'application/json',
		'cache-control': 'no-store',
		'x-content-type-options': 'nosniff',
	})
	res.end(JSON.stringify(body))
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", apos: "'" }

/** The text of the first <title> in the first 16 KB of `file` (Galerie's search), '' if none. */
function titleOf(file) {
	const buf = Buffer.alloc(16 * 1024)
	let n = 0
	try {
		const fd = openSync(file, 'r')
		try {
			n = readSync(fd, buf, 0, buf.length, 0)
		} finally {
			closeSync(fd)
		}
	} catch {
		return ''
	}
	const m = /<title[^>]*>([^<]*)<\/title>/i.exec(buf.toString('utf8', 0, n))
	return m
		? m[1]
				.replace(/&(amp|lt|gt|quot|#39|apos);/g, (_, e) => ENTITIES[e])
				.replace(/\s+/g, ' ')
				.trim()
		: ''
}

/** work/animations/<name>/index.html, newest first. */
export function listAnimations(work = WORK) {
	const dir = join(work, 'animations')
	let entries = []
	try {
		entries = readdirSync(dir, { withFileTypes: true })
	} catch {
		return []
	}
	const out = []
	for (const e of entries) {
		if (!e.isDirectory() || e.name.startsWith('.')) continue
		const base = join(dir, e.name)
		if (!existsSync(join(base, 'index.html'))) continue
		// Claude may edit any file of the animation : its date is the newest one's.
		let mtime = 0
		for (const f of readdirSync(base, { withFileTypes: true })) {
			if (f.isFile()) mtime = Math.max(mtime, statSync(join(base, f.name)).mtimeMs)
		}
		const item = {
			name: e.name,
			title: titleOf(join(base, 'index.html')),
			mtime,
			credits: existsSync(join(base, 'CREDITS.md')),
		}
		try {
			const meta = JSON.parse(readFileSync(join(base, 'meta.json'), 'utf8'))
			if (meta.duration > 0) item.duration = Number(meta.duration)
			if (meta.fps > 0) item.fps = Number(meta.fps)
		} catch {}
		out.push(item)
	}
	out.sort((a, b) => b.mtime - a.mtime)
	return out
}

/** Videos in work/reference/, to play behind the preview. */
export function listReferences(work = WORK) {
	try {
		return readdirSync(join(work, 'reference'))
			.filter((n) => VIDEO_EXT.test(n) && !n.startsWith('.'))
			.sort()
	} catch {
		return []
	}
}

/** Streams an uploaded video into work/exports/ under a free name. */
async function saveExport(req, res, name, work) {
	const type = (req.headers['content-type'] || '').split(';')[0].trim()
	const ext = name.slice(name.lastIndexOf('.') + 1)
	if (type !== EXPORT_TYPES[ext]) return json(res, 415, { error: `${EXPORT_TYPES[ext]} only` })
	if (Number(req.headers['content-length']) > EXPORT_LIMIT) return json(res, 413, { error: 'too large' })
	const dir = join(work, 'exports')
	mkdirSync(dir, { recursive: true })
	// Never overwrites an earlier export : a taken name becomes name-2.ext, name-3.ext…
	const dot = name.lastIndexOf('.')
	for (let i = 2; existsSync(join(dir, name)); i++) name = `${name.slice(0, dot)}-${i}${name.slice(dot)}`
	const part = join(dir, `.${name}.part`)
	let size = 0
	req.on('data', (chunk) => {
		size += chunk.length
		if (size > EXPORT_LIMIT) req.destroy(new Error('too large'))
	})
	try {
		await pipeline(req, createWriteStream(part))
		renameSync(part, join(dir, name))
	} catch {
		rmSync(part, { force: true })
		if (!res.headersSent) json(res, 400, { error: 'upload failed' })
		return
	}
	json(res, 200, { path: `exports/${name}`, size })
}

const VENDOR = {}
const require = createRequire(import.meta.url)
try {
	const bundles = dirname(require.resolve('mediabunny')) // its node build sits next to the browser ones
	VENDOR['/vendor/mediabunny.mjs'] = join(bundles, 'mediabunny.min.mjs')
	VENDOR['/vendor/mediabunny.worker.js'] = join(bundles, 'mediabunny.worker.js')
} catch {}

/**
 * The page server's handler for the gallery's routes : true when handled.
 * /api routes check Origin themselves (same rule as the rest of /api).
 */
export function handleGallery(req, res, path, work = WORK) {
	if (VENDOR[path]) {
		if (!hostAllowed(req)) {
			json(res, 403, { error: 'host refused' })
			return true
		}
		res.writeHead(200, {
			'content-type': 'text/javascript; charset=utf-8',
			'cache-control': 'no-cache',
			'x-content-type-options': 'nosniff',
		})
		res.end(readFileSync(VENDOR[path]))
		return true
	}
	const get = req.method === 'GET'
	if (path === '/api/animations' || path === '/api/references') {
		if (!originAllowed(req, { unsafe: !get })) json(res, 403, { error: 'origin refused' })
		else if (!get) json(res, 405, { error: 'GET only' })
		else json(res, 200, path === '/api/animations' ? listAnimations(work) : listReferences(work))
		return true
	}
	if (path.startsWith('/api/exports/')) {
		const name = path.slice('/api/exports/'.length)
		if (!originAllowed(req, { unsafe: true })) json(res, 403, { error: 'origin refused' })
		else if (req.method !== 'POST') json(res, 405, { error: 'POST only' })
		else if (!EXPORT_NAME.test(name)) json(res, 400, { error: 'invalid name' })
		else saveExport(req, res, name, work).catch(() => {})
		return true
	}
	return false
}
