// Pages : Claude's own mini-apps, one folder each in /work/pages/<name>/.
//
// - Page server (26300) : GET /api/pages — name, title (from <title>), mtime.
// - Preview origin (26301) : the page itself (/pages/<name>/) is served by
//   Vite like an animation, under the preview CSP (connect-src 'self' : a
//   page cannot send what it reads out of the browser). Next to it, the
//   pages' small file API (pages-runtime.js calls it) :
//     GET/PUT/DELETE /_pages/<name>/files/<path>  inside /work/pages/<name>/ only
//     GET            /_pages/<name>/work/<path>   read-only over /work
//   A request must carry the preview origin (GET : or the browser's own
//   same-origin mark, since browsers send no Origin on a same-origin GET).
//
// Every page and every animation share the preview origin : one page can
// script another, so the folder limit keeps pages' writes inside
// /work/pages/<name>/, it does not isolate two pages from each other.

import { createWriteStream, existsSync, readFileSync, readdirSync, statSync, copyFileSync, openSync, readSync, closeSync } from 'node:fs'
import { lstat, mkdir, open, readdir, realpath, rename, rm, stat, unlink } from 'node:fs/promises'
import { randomBytes } from 'node:crypto'
import { basename, dirname, join, resolve, sep } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { originAllowed } from './origin.mjs'
import { resolveInside } from './files.mjs'

const WORK = process.env.WORK_DIR || '/work'
export const MAX_PAGE_FILE = 16 * 1024 ** 2
const ROUTE = /^\/_pages\/([^/]+)\/(files|work)(?:\/(.*))?$/

// File contents are data for the page's script, never a document : opened
// directly, they render inert.
const API_HEADERS = {
	'cache-control': 'no-store',
	'x-content-type-options': 'nosniff',
	'cross-origin-resource-policy': 'same-origin',
	'content-security-policy': "default-src 'none'; sandbox",
}

class Refused extends Error {
	constructor(status, message) {
		super(message)
		this.status = status
	}
}

function json(res, status, body) {
	res.writeHead(status, { ...API_HEADERS, 'content-type': 'application/json' })
	res.end(JSON.stringify(body))
}

// ── /work bootstrap ─────────────────────────────────────────────────────

/** The number on the runtime's first line (`// pages-runtime 1`), 0 if none. */
export function pagesRuntimeVersion(text) {
	const m = /^\/\/ pages-runtime (\d+)/.exec(text || '')
	return m ? Number(m[1]) : 0
}

/** Copies template/pages-runtime.js into /work when absent or older (a template without it copies nothing). */
export function bootstrapPages(work, template) {
	const shipped = join(template, 'pages-runtime.js')
	if (!existsSync(shipped)) return
	const target = join(work, 'pages-runtime.js')
	const current = existsSync(target) ? readFileSync(target, 'utf8') : ''
	if (pagesRuntimeVersion(readFileSync(shipped, 'utf8')) > pagesRuntimeVersion(current)) copyFileSync(shipped, target)
}

// ── page /api ───────────────────────────────────────────────────────────

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", apos: "'" }

/** The text of the first <title> in the first 64 KB of `file`, '' if none. */
function titleOf(file) {
	const buf = Buffer.alloc(64 * 1024)
	const fd = openSync(file, 'r')
	let n = 0
	try {
		n = readSync(fd, buf, 0, buf.length, 0)
	} finally {
		closeSync(fd)
	}
	const m = /<title[^>]*>([^<]*)<\/title>/i.exec(buf.toString('utf8', 0, n))
	return m ? m[1].replace(/&(amp|lt|gt|quot|#39|apos);/g, (_, e) => ENTITIES[e]).replace(/\s+/g, ' ').trim() : ''
}

/** work/pages/<name>/index.html, newest first. */
export function listPages(work = WORK) {
	const dir = join(work, 'pages')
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
		const index = join(base, 'index.html')
		if (!existsSync(index)) continue
		let mtime = 0
		for (const f of readdirSync(base, { withFileTypes: true })) {
			if (f.isFile()) mtime = Math.max(mtime, statSync(join(base, f.name)).mtimeMs)
		}
		let title = ''
		try {
			title = titleOf(index)
		} catch {}
		out.push({ name: e.name, title: title || e.name, mtime })
	}
	out.sort((a, b) => b.mtime - a.mtime)
	return out
}

/** The page server's handler for /api/pages : true when handled. Checks Origin itself. */
export function handlePagesList(req, res, path, work = WORK) {
	if (path !== '/api/pages') return false
	if (!originAllowed(req, { unsafe: req.method !== 'GET' })) json(res, 403, { error: 'origin refused' })
	else if (req.method !== 'GET') json(res, 405, { error: 'GET only' })
	else json(res, 200, listPages(work))
	return true
}

// ── preview origin : /_pages/<name>/… ────────────────────────────────────

const isInside = (base, p) => p === base || p.startsWith(base + sep)

/** One path segment, decoded ; null when it could leave its folder. */
function pageName(raw) {
	let name
	try {
		name = decodeURIComponent(raw)
	} catch {
		return null
	}
	if (name === '.' || name === '..' || name.startsWith('.') || Buffer.byteLength(name) > 255 || !/^[^/\\\0]+$/.test(name)) return null
	return name
}

/** A relative path from the URL : '' for the folder itself ; refused when absolute or climbing. */
function relPath(raw = '') {
	let rel
	try {
		rel = decodeURIComponent(raw)
	} catch {
		throw new Refused(400, 'bad path')
	}
	if (rel.includes('\0') || rel.includes('\\') || rel.startsWith('/')) throw new Refused(400, 'bad path')
	rel = rel.replace(/\/+$/, '')
	for (const s of rel.split('/')) if (rel && (s === '' || s === '.' || s === '..')) throw new Refused(400, 'bad path')
	return rel
}

/** The page's folder : it must exist and be a real folder, not a link. */
async function pageRoot(work, name) {
	const lexical = join(await realpath(work), 'pages', name)
	let real
	try {
		real = await realpath(lexical)
	} catch {
		throw new Refused(404, 'no such page')
	}
	if (real !== lexical || !(await stat(real)).isDirectory()) throw new Refused(404, 'no such page')
	return real
}

/**
 * `rel` inside the page's folder, with no symbolic link anywhere on the way :
 * the deepest part that exists must resolve to itself.
 */
async function ownPath(root, rel) {
	const target = resolve(root, rel)
	if (!isInside(root, target)) throw new Refused(403, 'outside the page folder')
	let p = target
	for (;;) {
		try {
			if ((await realpath(p)) !== p) throw new Refused(403, 'symbolic link refused')
			break
		} catch (e) {
			if (e instanceof Refused) throw e
			if (e.code !== 'ENOENT' && e.code !== 'ENOTDIR') throw e
			p = dirname(p)
		}
	}
	return target
}

/**
 * True when the open file `fh` is the one at `path`, and `path` still has no
 * link on the way : a path swapped for a link after the check is caught here.
 * (Not /proc/self/fd : on a Docker Desktop bind mount it names the host's path.)
 */
async function isOpened(fh, path) {
	const [opened, at] = await Promise.all([fh.stat(), lstat(path)])
	return opened.dev === at.dev && opened.ino === at.ino && (await realpath(path)) === path
}

/** Opens `real` read-only, refused when what was opened is not that path. */
async function openChecked(real) {
	const fh = await open(real, 'r')
	try {
		if (!(await isOpened(fh, real))) throw new Refused(403, 'symbolic link refused')
		return fh
	} catch (e) {
		await fh.close()
		throw e
	}
}

/** A folder as JSON ; links are left out (pages never follow them). */
async function listing(res, real, rel) {
	const entries = []
	for (const d of await readdir(real, { withFileTypes: true })) {
		if (!d.isFile() && !d.isDirectory()) continue
		let st
		try {
			st = await lstat(join(real, d.name))
		} catch {
			continue
		}
		const dir = st.isDirectory()
		entries.push({ name: d.name, kind: dir ? 'dir' : 'file', size: dir ? null : st.size, mtime: st.mtimeMs })
	}
	entries.sort((a, b) => (a.kind === b.kind ? a.name.localeCompare(b.name) : a.kind === 'dir' ? -1 : 1))
	json(res, 200, { dir: rel, entries })
}

async function sendFile(res, real) {
	const fh = await openChecked(real)
	const st = await fh.stat()
	if (!st.isFile()) {
		await fh.close()
		throw new Refused(404, 'not a file')
	}
	res.writeHead(200, { ...API_HEADERS, 'content-type': 'application/octet-stream', 'content-length': st.size })
	await pipeline(fh.createReadStream(), res)
}

async function readOwn(res, root, rel) {
	const target = await ownPath(root, rel)
	let st
	try {
		st = await stat(target)
	} catch {
		throw new Refused(404, 'not found')
	}
	if (st.isDirectory()) return listing(res, target, rel)
	return sendFile(res, target)
}

async function writeOwn(req, res, root, rel) {
	if (!rel) throw new Refused(400, 'a file path is needed')
	if (Number(req.headers['content-length']) > MAX_PAGE_FILE) throw new Refused(413, 'too large (16 MB at most)')
	const target = await ownPath(root, rel)
	const parent = dirname(target)
	await mkdir(parent, { recursive: true })
	const st = await lstat(target).catch(() => null)
	if (st?.isDirectory()) throw new Refused(409, 'a folder has that name')
	// Written aside, then renamed over the target : a link there is replaced, never followed.
	const tmp = join(parent, `.${basename(target)}.${randomBytes(6).toString('hex')}.part`)
	const fh = await open(tmp, 'wx')
	try {
		if (!(await isOpened(fh, tmp))) throw new Refused(403, 'symbolic link refused')
		let size = 0
		req.on('data', chunk => {
			size += chunk.length
			if (size > MAX_PAGE_FILE) req.destroy(new Refused(413, 'too large (16 MB at most)'))
		})
		await pipeline(req, fh.createWriteStream())
		await rename(tmp, target)
		json(res, 200, { path: rel, size })
	} catch (e) {
		await fh.close().catch(() => {})
		await unlink(tmp).catch(() => {})
		throw e.status ? e : new Refused(400, 'upload failed')
	}
}

async function deleteOwn(res, root, rel) {
	if (!rel) throw new Refused(400, 'the page folder itself is not deleted here')
	const target = await ownPath(root, rel)
	const st = await lstat(target).catch(() => null)
	if (!st) throw new Refused(404, 'not found')
	await rm(target, { recursive: st.isDirectory() })
	json(res, 200, { deleted: rel })
}

async function readWork(res, work, rel) {
	let found
	try {
		found = await resolveInside(work, rel)
	} catch (e) {
		throw new Refused(e.status || 404, 'not found')
	}
	if ((await stat(found.real)).isDirectory()) return listing(res, found.real, found.rel)
	return sendFile(res, found.real)
}

async function serve(req, res, work, m) {
	const name = pageName(m[1])
	if (!name) throw new Refused(400, 'invalid page name')
	const rel = relPath(m[3])
	const method = req.method
	if (m[2] === 'work') {
		if (method !== 'GET') throw new Refused(405, 'read-only')
		await pageRoot(work, name)
		return readWork(res, work, rel)
	}
	const root = await pageRoot(work, name)
	if (method === 'GET') return readOwn(res, root, rel)
	if (method === 'PUT') return writeOwn(req, res, root, rel)
	if (method === 'DELETE') return deleteOwn(res, root, rel)
	throw new Refused(405, 'GET, PUT or DELETE')
}

/** The preview server's handler for /_pages/ : true when handled. */
export function handlePagesApi(req, res, work = WORK) {
	const url = (req.url || '/').split('?')[0]
	if (!url.startsWith('/_pages/')) return false
	const m = ROUTE.exec(url)
	// A refusal leaves the body unread : the connection closes after the answer.
	const refuse = (status, error) => {
		if (!req.complete) res.shouldKeepAlive = false
		json(res, status, { error })
	}
	if (!originAllowed(req, { unsafe: req.method !== 'GET' })) refuse(403, 'origin refused')
	else if (!m) refuse(404, 'not found')
	else
		serve(req, res, work, m).catch(e => {
			if (res.headersSent) return res.destroy()
			if (e instanceof Refused) return refuse(e.status, e.message)
			if (e.code === 'ENOENT' || e.code === 'ENOTDIR') return refuse(404, 'not found')
			if (e.code === 'EEXIST') return refuse(409, 'a file has that name')
			console.error(`pages: ${e.message}`)
			refuse(500, 'failed')
		})
	return true
}
