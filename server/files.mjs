// The Files API : browse, download, zip, upload and delete inside /work,
// and read / edit inside Claude's home (`root=claude` : /home/node/.claude,
// the install folder's claude/) — nothing else. In Claude's home nothing is
// uploaded, and only the memory files are deleted.
//
// Every path comes from the page as a path relative to /work. It is resolved
// twice : lexically (no `..` or absolute path out of /work), then with
// realpath (no symlink out of /work). A file that is read is checked a third
// time on its open descriptor (/proc/self/fd), so swapping a checked path
// for a symlink between the check and the read reads nothing outside.
//
// Origin checks are done by the caller (server.mjs) for every /api request.
//
// What no caller writes here, whoever it is : the files that decide what
// `claude` runs (page-guard.mjs's PROTECTED — the settings, the agents, the
// MCP servers of /work and of Claude's home). The image's managed settings
// already deny them to Claude's own Edit ; this route must not hand them back
// through the studio, since a `claude` started from them runs outside its
// sandbox, where the token is readable. The Skills tab's files
// (/work/.claude/skills/) are not in that list and keep being written.

import { createWriteStream } from 'node:fs'
import { realpath, readdir, stat, lstat, rename, unlink, mkdir, open, readlink, rm, writeFile } from 'node:fs/promises'
import { join, resolve, sep, basename, dirname, extname } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { Transform } from 'node:stream'
import { once } from 'node:events'
import { crc32 } from 'node:zlib'
import { randomBytes } from 'node:crypto'
import { runsCode, runsCodeTarget } from './page-guard.mjs'

export const MAX_UPLOAD = 4 * 1024 ** 3
/** Said after the path, when a write would change a file that decides what `claude` runs. */
export const REFUSAL = "il ne s'écrit pas depuis le studio."
/** Each tree's path in the container : the rules are written on those, not on a test's temporary folder. */
export const LABELS = { work: '/work', claude: '/home/node/.claude' }
/** In Claude's home the studio writes those and nothing else : a name a later release adds starts closed. */
const CLAUDE_HOME_WRITABLE = /^(CLAUDE\.md|memory(\/[^/]+)?)$/

/**
 * Refuses `real` (an absolute path inside `base`) when it is a file that
 * decides what `claude` runs, or — in Claude's home — anything but the
 * person's own guide and memory. Called again on the final target, just
 * before the write : the first check, in the dispatcher, judged a path the
 * route then resolves a second time.
 */
function refuseWrite(base, real, root) {
	const rel = real === base ? '' : real.slice(base.length + 1)
	const abs = rel ? `${LABELS[root]}/${rel}` : LABELS[root]
	if (root === 'claude' && !CLAUDE_HOME_WRITABLE.test(rel))
		throw new HttpError(403, 'protected', `${abs} appartient à Claude : ${REFUSAL}`)
	if (runsCode(abs))
		throw new HttpError(403, 'protected', `${abs} règle ce que Claude a le droit de faire : ${REFUSAL}`)
}
/** The one folder an upload may create : where chat drops land. */
const UPLOADS = 'uploads'

const ZIP_MAX = 0xffffffff
const ZIP_MAX_ENTRIES = 0xffff

const JSON_HEADERS = {
	'content-type': 'application/json',
	'cache-control': 'no-store',
	'x-content-type-options': 'nosniff',
}
// A file from /work is never run as a page on the page's origin : HTML, JS
// and SVG opened directly are inert (sandbox, no script).
const RAW_HEADERS = {
	'content-security-policy': "default-src 'none'; img-src 'self'; media-src 'self'; style-src 'unsafe-inline'; sandbox",
	'x-content-type-options': 'nosniff',
	'cache-control': 'no-store',
	'referrer-policy': 'no-referrer',
}
const TEXT = 'text/plain; charset=utf-8'
const TYPES = {
	'.png': 'image/png',
	'.jpg': 'image/jpeg',
	'.jpeg': 'image/jpeg',
	'.gif': 'image/gif',
	'.webp': 'image/webp',
	'.avif': 'image/avif',
	'.svg': 'image/svg+xml',
	'.mp4': 'video/mp4',
	'.m4v': 'video/mp4',
	'.webm': 'video/webm',
	'.mov': 'video/quicktime',
	'.ogv': 'video/ogg',
	'.mp3': 'audio/mpeg',
	'.wav': 'audio/wav',
	'.ogg': 'audio/ogg',
	'.m4a': 'audio/mp4',
	'.txt': TEXT,
	'.md': TEXT,
	'.json': TEXT,
	'.csv': TEXT,
	'.html': TEXT,
	'.css': TEXT,
	'.js': TEXT,
	'.mjs': TEXT,
	'.ts': TEXT,
	'.yaml': TEXT,
	'.yml': TEXT,
	'.log': TEXT,
	'.srt': TEXT,
	'.vtt': TEXT,
}

class HttpError extends Error {
	constructor(status, code, message) {
		super(message || code)
		this.status = status
		this.code = code
	}
}

function json(res, status, body) {
	res.writeHead(status, JSON_HEADERS)
	res.end(JSON.stringify(body))
}

const isInside = (base, p) => p === base || p.startsWith(base + sep)

async function workRoot(work) {
	return realpath(work)
}

/** Resolves a /work-relative path to its real path, refused outside /work. */
export async function resolveInside(work, rel) {
	if (typeof rel !== 'string' || rel.includes('\0') || rel.startsWith('/') || rel.includes('\\')) {
		throw new HttpError(400, 'bad-path')
	}
	const base = await workRoot(work)
	const lexical = resolve(base, rel)
	if (!isInside(base, lexical)) throw new HttpError(403, 'outside-work')
	let real
	try {
		real = await realpath(lexical)
	} catch (e) {
		if (e.code === 'ENOENT' || e.code === 'ENOTDIR') throw new HttpError(404, 'not-found')
		throw e
	}
	if (!isInside(base, real)) throw new HttpError(403, 'outside-work')
	return { base, real, rel: real === base ? '' : real.slice(base.length + 1) }
}

/** Opens a file for reading and checks what was really opened. */
async function openInside(base, real) {
	const fh = await open(real, 'r')
	try {
		const opened = await readlink(`/proc/self/fd/${fh.fd}`)
		if (!isInside(base, opened)) throw new HttpError(403, 'outside-work')
		return fh
	} catch (e) {
		await fh.close()
		throw e
	}
}

// ── list ────────────────────────────────────────────────────────────────

async function list(work, dir, root) {
	const { base, real, rel } = await resolveInside(work, dir)
	const entries = []
	for (const d of await readdir(real, { withFileTypes: true })) {
		const abs = join(real, d.name)
		let st
		try {
			// A symlink is listed as what it points to, and only if that is in /work.
			if (d.isSymbolicLink() && !isInside(base, await realpath(abs))) continue
			st = await stat(abs)
		} catch {
			continue
		}
		const kind = st.isDirectory() ? 'dir' : st.isFile() ? 'file' : 'other'
		// What DELETE would accept (a link is removed as a link, so judged as one).
		const deletable = refusalIn(root)(rel ? `${rel}/${d.name}` : d.name, d.isDirectory()) === ''
		entries.push({ name: d.name, kind, size: kind === 'file' ? st.size : null, mtime: st.mtimeMs, deletable })
	}
	entries.sort((a, b) =>
		(a.kind === 'dir') !== (b.kind === 'dir') ? (a.kind === 'dir' ? -1 : 1) : a.name.localeCompare(b.name),
	)
	return { dir: rel, entries }
}

// ── raw (download, preview, video ranges) ───────────────────────────────

function disposition(type, name) {
	const ascii = name.replace(/[^\x20-\x7e]|["\\]/g, '_')
	return `${type}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`
}

/** [start, end] inclusive, null for no range, false for an unsatisfiable one. */
export function parseRange(header, size) {
	if (!header) return null
	const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim())
	if (!m || (m[1] === '' && m[2] === '')) return false
	let start, end
	if (m[1] === '') {
		const n = Number(m[2])
		if (n === 0) return false
		start = Math.max(0, size - n)
		end = size - 1
	} else {
		start = Number(m[1])
		end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1)
	}
	if (start > end || start >= size) return false
	return [start, end]
}

async function raw(work, req, res, url) {
	const { base, real } = await resolveInside(work, url.searchParams.get('path') ?? '')
	const fh = await openInside(base, real)
	let st
	try {
		st = await fh.stat()
		if (!st.isFile()) throw new HttpError(400, 'not-a-file')
	} catch (e) {
		await fh.close()
		throw e
	}
	const size = st.size
	const name = basename(real)
	const download = url.searchParams.get('download') === '1'
	const headers = {
		...RAW_HEADERS,
		'content-type': download
			? 'application/octet-stream'
			: TYPES[extname(name).toLowerCase()] || 'application/octet-stream',
		'content-disposition': disposition(download ? 'attachment' : 'inline', name),
		'accept-ranges': 'bytes',
		'last-modified': st.mtime.toUTCString(),
	}
	const range = parseRange(req.headers.range, size)
	if (range === false) {
		await fh.close()
		res.writeHead(416, { ...headers, 'content-range': `bytes */${size}` })
		return res.end()
	}
	const [start, end] = range || [0, size - 1]
	headers['content-length'] = String(size === 0 ? 0 : end - start + 1)
	if (range) headers['content-range'] = `bytes ${start}-${end}/${size}`
	res.writeHead(range ? 206 : 200, headers)
	if (req.method === 'HEAD' || size === 0) {
		await fh.close()
		return res.end()
	}
	await pipeline(fh.createReadStream({ start, end }), res).catch(() => {})
}

// ── zip (streamed, stored, no temp file) ────────────────────────────────

/** Every file under `real`, symlinks followed only inside /work, each directory once. */
async function walk(base, real, prefix) {
	const files = []
	const seen = {}
	const visit = async (dir, at) => {
		if (seen[dir]) return
		seen[dir] = true
		let names
		try {
			names = await readdir(dir)
		} catch {
			return
		}
		names.sort()
		for (const name of names) {
			let target, st
			try {
				target = await realpath(join(dir, name))
				if (!isInside(base, target)) continue
				st = await stat(target)
			} catch {
				continue
			}
			const path = `${at}${name}`
			if (st.isDirectory()) await visit(target, `${path}/`)
			else if (st.isFile()) files.push({ real: target, path, size: st.size, mtime: st.mtime })
		}
	}
	await visit(real, prefix)
	return files
}

function dosTime(d) {
	const time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)
	const date =
		d.getFullYear() < 1980 ? (1 << 5) | 1 : ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()
	return { time, date }
}

// Bit 3 : sizes and CRC follow the data ; bit 11 : names are UTF-8.
const ZIP_FLAGS = 0x0808

function localHeader(name, t) {
	const b = Buffer.alloc(30)
	b.writeUInt32LE(0x04034b50, 0)
	b.writeUInt16LE(20, 4)
	b.writeUInt16LE(ZIP_FLAGS, 6)
	b.writeUInt16LE(0, 8) // stored
	b.writeUInt16LE(t.time, 10)
	b.writeUInt16LE(t.date, 12)
	// CRC and sizes are 0 here : they are in the data descriptor.
	b.writeUInt16LE(name.length, 26)
	return Buffer.concat([b, name])
}

function dataDescriptor(crc, size) {
	const b = Buffer.alloc(16)
	b.writeUInt32LE(0x08074b50, 0)
	b.writeUInt32LE(crc, 4)
	b.writeUInt32LE(size, 8)
	b.writeUInt32LE(size, 12)
	return b
}

function centralHeader(e) {
	const b = Buffer.alloc(46)
	b.writeUInt32LE(0x02014b50, 0)
	// Made by : Unix, so extractors take the names as they are (UTF-8, bit 11)
	// rather than converting them from the DOS code page.
	b.writeUInt16LE((3 << 8) | 20, 4)
	b.writeUInt16LE(20, 6)
	b.writeUInt16LE(ZIP_FLAGS, 8)
	b.writeUInt16LE(0, 10)
	b.writeUInt16LE(e.t.time, 12)
	b.writeUInt16LE(e.t.date, 14)
	b.writeUInt32LE(e.crc, 16)
	b.writeUInt32LE(e.size, 20)
	b.writeUInt32LE(e.size, 24)
	b.writeUInt16LE(e.name.length, 28)
	b.writeUInt32LE((0o100644 << 16) >>> 0, 38) // regular file, rw-r--r--
	b.writeUInt32LE(e.offset, 42)
	return Buffer.concat([b, e.name])
}

function endRecord(count, cdSize, cdOffset) {
	const b = Buffer.alloc(22)
	b.writeUInt32LE(0x06054b50, 0)
	b.writeUInt16LE(count, 8)
	b.writeUInt16LE(count, 10)
	b.writeUInt32LE(cdSize, 12)
	b.writeUInt32LE(cdOffset, 16)
	return b
}

/** The zip's exact size for these files, to refuse what a plain zip cannot hold. */
function zipSize(files) {
	let total = 22
	for (const f of files) total += 30 + 16 + 46 + 2 * Buffer.byteLength(f.path) + f.size
	return total
}

export const TOO_BIG =
	'Ce dossier est trop gros pour un zip (plus de 4 Go ou plus de 65 535 fichiers). Télécharge les fichiers un par un, ou zippe un sous-dossier.'

async function zip(work, res, url, root) {
	const { base, real, rel } = await resolveInside(work, url.searchParams.get('dir') ?? '')
	if (!(await stat(real)).isDirectory()) throw new HttpError(400, 'not-a-dir')
	const top = rel === '' ? root : basename(real)
	const files = await walk(base, real, `${top}/`)
	if (files.length > ZIP_MAX_ENTRIES || zipSize(files) > ZIP_MAX) throw new HttpError(413, 'too-large', TOO_BIG)
	if (url.searchParams.get('check') === '1') return json(res, 200, { files: files.length, bytes: zipSize(files) })

	res.writeHead(200, {
		'content-type': 'application/zip',
		'content-disposition': disposition('attachment', `${top}.zip`),
		'cache-control': 'no-store',
		'x-content-type-options': 'nosniff',
	})
	let offset = 0
	const write = async (buf) => {
		offset += buf.length
		if (!res.write(buf)) await once(res, 'drain')
	}
	const central = []
	for (const f of files) {
		if (res.destroyed) return
		let fh
		try {
			fh = await openInside(base, f.real)
		} catch {
			continue // gone or swapped since the walk : left out
		}
		const name = Buffer.from(f.path)
		const t = dosTime(f.mtime)
		const entry = { name, t, offset, crc: 0, size: 0 }
		try {
			await write(localHeader(name, t))
			for await (const chunk of fh.createReadStream()) {
				entry.crc = crc32(chunk, entry.crc)
				entry.size += chunk.length
				await write(chunk)
			}
		} finally {
			await fh.close().catch(() => {})
		}
		await write(dataDescriptor(entry.crc, entry.size))
		central.push(entry)
	}
	const cdOffset = offset
	for (const e of central) await write(centralHeader(e))
	// A file that grew past the limit during the walk : a broken download beats a wrong zip.
	if (offset > ZIP_MAX) return res.destroy()
	res.end(endRecord(central.length, offset - cdOffset, cdOffset))
}

// ── upload (streamed to a temp name, then renamed) ──────────────────────

function validName(name) {
	return (
		typeof name === 'string' &&
		name !== '.' &&
		name !== '..' &&
		Buffer.byteLength(name) <= 255 &&
		/^[^/\\\0]+$/.test(name)
	)
}

async function exists(p) {
	try {
		await lstat(p)
		return true
	} catch {
		return false
	}
}

/** The first of name, name-2, name-3… (before the extension) not taken in dir. */
async function freeName(dir, name) {
	const ext = extname(name)
	const stem = ext && ext !== name ? name.slice(0, -ext.length) : name
	for (let i = 1; i < 10_000; i++) {
		const candidate = join(dir, i === 1 ? name : `${stem}-${i}${ext}`)
		if (!(await exists(candidate))) return candidate
	}
	throw new HttpError(409, 'exists')
}

async function upload(work, req, res, url, root) {
	if (root === 'claude') throw new HttpError(403, 'read-only', 'Le dossier de Claude ne reçoit pas de fichiers.')
	const params = url.searchParams
	const name = params.get('name')
	const dir = params.get('dir') ?? ''
	if (!validName(name)) throw new HttpError(400, 'bad-name')
	const length = req.headers['content-length']
	if (length !== undefined && Number(length) > MAX_UPLOAD)
		throw new HttpError(413, 'too-large', 'Un fichier envoyé fait au plus 4 Go.')
	if (dir === UPLOADS) {
		const base = await workRoot(work)
		await mkdir(join(base, UPLOADS)).catch((e) => {
			if (e.code !== 'EEXIST') throw e
		})
	}
	const { real } = await resolveInside(work, dir)
	if (!(await stat(real)).isDirectory()) throw new HttpError(400, 'not-a-dir')
	const overwrite = params.get('overwrite') === '1'
	// unique=1 (chat drops) : a taken name becomes name-2.ext, name-3.ext…
	const unique = params.get('unique') === '1'
	let target = unique ? await freeName(real, name) : join(real, name)
	if (await exists(target)) {
		if (!overwrite) throw new HttpError(409, 'exists')
		if ((await lstat(target)).isDirectory()) throw new HttpError(409, 'is-a-dir')
	}
	const tmp = join(real, `.upload-${randomBytes(8).toString('hex')}.part`)
	let size = 0
	const counter = new Transform({
		transform(chunk, _, done) {
			size += chunk.length
			if (size > MAX_UPLOAD) return done(new HttpError(413, 'too-large', 'Un fichier envoyé fait au plus 4 Go.'))
			done(null, chunk)
		},
	})
	try {
		await pipeline(req, counter, createWriteStream(tmp, { flags: 'wx' }))
		if (!overwrite && (await exists(target))) {
			if (!unique) throw new HttpError(409, 'exists')
			target = await freeName(real, name)
		}
		// The folder may have become a link while the body was streaming.
		refuseWrite(await workRoot(work), join(await realpath(dirname(target)), basename(target)), root)
		await rename(tmp, target)
	} catch (e) {
		await unlink(tmp).catch(() => {})
		if (req.destroyed && !(e instanceof HttpError)) return res.destroy()
		throw e
	}
	json(res, 201, { path: target.slice((await workRoot(work)).length + 1), size })
}

// ── delete ──────────────────────────────────────────────────────────────

/** Folders whose sub-folders the page may delete (an animation, an export…). */
const DELETABLE_DIRS = { animations: true, uploads: true, exports: true, reference: true, videos: true }
/** What Claude's environment needs : never deleted from the page. */
const KEPT_ANYWHERE = { '.claude': true, node_modules: true, 'CLAUDE.md': true }
const KEPT_AT_TOP = /^(package.*\.json|anim-runtime\.js)$/

/** Why `rel` (a /work-relative path, '' = /work) may not be deleted, or ''. */
export function deleteRefusal(rel, isDir) {
	if (rel === '') return 'Le dossier work lui-même ne se supprime pas.'
	const parts = rel.split('/')
	for (const part of parts) if (KEPT_ANYWHERE[part]) return `« ${part} » sert à Claude : il ne se supprime pas d'ici.`
	if (parts.length === 1 && KEPT_AT_TOP.test(rel)) return `« ${rel} » sert à Claude : il ne se supprime pas d'ici.`
	if (isDir && !(parts.length >= 2 && DELETABLE_DIRS[parts[0]])) {
		return 'Seuls les dossiers rangés dans animations, uploads, exports, reference ou videos se suppriment.'
	}
	return ''
}

/** In Claude's home, only a memory file goes (memory/<…>, not the folder itself). */
export function claudeDeleteRefusal(rel, isDir) {
	if (!isDir && rel.startsWith('memory/')) return ''
	return 'Dans le dossier de Claude, seuls les fichiers de sa mémoire (memory/) se suppriment.'
}

const refusalIn = (root) => (root === 'claude' ? claudeDeleteRefusal : deleteRefusal)

const GONE = 'Déjà supprimé.'

/**
 * Deletes one entry. The entry itself is what is deleted : a symlink is
 * removed as a link, never followed ; its parent must really be in /work.
 * A missing entry (or parent) answers 404 with the French message « Déjà
 * supprimé. », the other files routes keep the bare 404.
 * @param {string} work the /work folder
 * @param {object} req the request
 * @param {object} res the response
 * @param {URL} url the request URL (`path` = the entry, /work-relative)
 * @param {'work'|'claude'} root which tree the path is in
 */
async function remove(work, req, res, url, root) {
	const rel = url.searchParams.get('path') ?? ''
	if (typeof rel !== 'string' || rel.includes('\0') || rel.startsWith('/') || rel.includes('\\'))
		throw new HttpError(400, 'bad-path')
	const base = await workRoot(work)
	const lexical = resolve(base, rel)
	if (!isInside(base, lexical)) throw new HttpError(403, 'outside-work')
	try {
		let target = base
		if (lexical !== base) {
			const { real: parent } = await resolveInside(work, dirname(lexical).slice(base.length + 1))
			target = join(parent, basename(lexical))
		}
		const st = await lstat(target)
		refuseWrite(base, target, root)
		const relReal = target === base ? '' : target.slice(base.length + 1)
		const refusal = refusalIn(root)(relReal, st.isDirectory())
		if (refusal) throw new HttpError(403, 'protected', refusal)
		if (st.isDirectory()) await rm(target, { recursive: true })
		else await unlink(target)
		json(res, 200, { deleted: relReal })
	} catch (e) {
		// A missing parent, a missing entry, or one removed under our feet : all « already gone ».
		if ((e instanceof HttpError && e.status === 404) || e.code === 'ENOENT') throw new HttpError(404, 'not-found', GONE)
		throw e
	}
}

// ── text editor (read with its mtime, write with a conflict check) ─────

/** The files the page's editor opens, and their size limit. */
export const TEXT_EDIT = /\.(md|txt|json|csv|js|css|html|ya?ml)$/i
export const TEXT_EDIT_MAX = 1024 * 1024

async function readText(work, res, url) {
	const { base, real, rel } = await resolveInside(work, url.searchParams.get('path') ?? '')
	if (!TEXT_EDIT.test(real)) throw new HttpError(415, 'not-text', "Ce fichier ne s'ouvre pas dans l'éditeur.")
	const fh = await openInside(base, real)
	try {
		const st = await fh.stat()
		if (!st.isFile()) throw new HttpError(400, 'not-a-file')
		if (st.size > TEXT_EDIT_MAX) throw new HttpError(413, 'too-large', "Plus de 1 Mo : trop gros pour l'éditeur.")
		json(res, 200, { path: rel, text: await fh.readFile('utf8'), mtime: st.mtimeMs })
	} finally {
		await fh.close()
	}
}

/**
 * Writes the body (UTF-8 text) to `path`, through a temp file renamed over
 * it. `mtime` is the file's mtime when the editor opened it : a file changed
 * since is a 409 carrying its current mtime, unless `force=1`. A file that
 * does not exist yet is created when no `mtime` is given, in an existing folder.
 */
async function writeText(work, req, res, url, root = 'work') {
	const params = url.searchParams
	const rel = params.get('path') ?? ''
	if (typeof rel !== 'string' || rel.includes('\0') || rel.startsWith('/') || rel.includes('\\'))
		throw new HttpError(400, 'bad-path')
	if (!TEXT_EDIT.test(rel)) throw new HttpError(415, 'not-text', "Ce fichier ne s'enregistre pas depuis l'éditeur.")
	const length = Number(req.headers['content-length'] || 0)
	if (length > TEXT_EDIT_MAX) throw new HttpError(413, 'too-large', "Plus de 1 Mo : trop gros pour l'éditeur.")
	const base = await workRoot(work)
	const lexical = resolve(base, rel)
	if (!isInside(base, lexical) || lexical === base) throw new HttpError(403, 'outside-work')
	const { real: dir } = await resolveInside(work, dirname(lexical).slice(base.length + 1))
	let target = join(dir, basename(lexical))
	let current = null
	try {
		target = await realpath(target)
		if (!isInside(base, target)) throw new HttpError(403, 'outside-work')
		const st = await stat(target)
		if (!st.isFile()) throw new HttpError(400, 'not-a-file')
		current = st.mtimeMs
	} catch (e) {
		if (e instanceof HttpError) throw e
		if (e.code !== 'ENOENT') throw e
	}
	const expected = params.get('mtime')
	const force = params.get('force') === '1'
	if (!force && current !== null && (expected === null || Number(expected) !== current)) {
		throw Object.assign(new HttpError(409, 'conflict', "Modifié ailleurs depuis l'ouverture."), { mtime: current })
	}
	if (!force && current === null && expected !== null) {
		throw Object.assign(new HttpError(409, 'conflict', "Supprimé ailleurs depuis l'ouverture."), { mtime: null })
	}
	let body = ''
	req.setEncoding('utf8')
	for await (const chunk of req) {
		body += chunk
		if (Buffer.byteLength(body) > TEXT_EDIT_MAX)
			throw new HttpError(413, 'too-large', "Plus de 1 Mo : trop gros pour l'éditeur.")
	}
	// Again, on what is really about to be written : the folder may have become a link since the check.
	refuseWrite(base, await realpath(dirname(target)).then((d) => join(d, basename(target))), root)
	const tmp = join(dirname(target), `.edit-${randomBytes(8).toString('hex')}.part`)
	try {
		await writeFile(tmp, body, { flag: 'wx' })
		await rename(tmp, target)
	} catch (e) {
		await unlink(tmp).catch(() => {})
		throw e
	}
	const st = await stat(target)
	json(res, 200, { path: target.slice(base.length + 1), mtime: st.mtimeMs, size: st.size })
}

// ── search (the composer's @ list) ──────────────────────────────────────

/** Entries looked at per search, at most : a huge /work answers partly, never slowly. */
export const SEARCH_VISIT_MAX = 20_000
const SEARCH_LIMIT_MAX = 50
/** Left at the top of /work by Claude Code's command sandbox (and anim-studio's small package.json) : not offered. */
const STUBS = {
	'package.json': true,
	'package-lock.json': true,
	'yarn.lock': true,
	'pnpm-lock.yaml': true,
	'bunfig.toml': true,
}
/** Not offered : dot folders and files, node_modules, the stubs at the top. */
const searchHidden = (name, at) => name[0] === '.' || name === 'node_modules' || (at === '' && STUBS[name] === true)
/** Case- and accent-insensitive. */
const fold = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/**
 * One entry of `dir` (real path) as { path, kind, real, size, mtime }, null
 * when hidden or outside /work. `times` false : size and mtime only for a
 * symlink (stat is what makes a walk slow).
 */
async function searchEntry(base, dir, at, d, times) {
	if (searchHidden(d.name, at)) return null
	const path = at + d.name
	const abs = join(dir, d.name)
	try {
		if (!d.isSymbolicLink() && !times) {
			const kind = d.isDirectory() ? 'dir' : d.isFile() ? 'file' : null
			return kind && { path, kind, real: abs }
		}
		const real = d.isSymbolicLink() ? await realpath(abs) : abs
		if (!isInside(base, real)) return null
		const st = await stat(real)
		const kind = st.isDirectory() ? 'dir' : st.isFile() ? 'file' : null
		return kind && { path, kind, real, size: kind === 'file' ? st.size : null, mtime: st.mtimeMs }
	} catch {
		return null
	}
}

/** `e` with its size and mtime ; null when it went away. */
async function withTimes(e) {
	if (e.mtime !== undefined) return e
	try {
		const st = await stat(e.real)
		e.size = e.kind === 'file' ? st.size : null
		e.mtime = st.mtimeMs
		return e
	} catch {
		return null
	}
}

/**
 * `q` ending with « / » (or empty) : that folder's content. Otherwise every
 * path under /work holding the segments of `q` in order (« nitr » finds
 * animations/nitrites-s01-titre), the ones whose name holds the last segment
 * first ; then the most recent first.
 */
async function search(work, url) {
	const params = url.searchParams
	const q = params.get('q') ?? ''
	const limit = Math.min(Math.max(Number(params.get('limit')) || 12, 1), SEARCH_LIMIT_MAX)
	const slash = q.lastIndexOf('/')
	const found = []
	let truncated = false
	if (slash === q.length - 1) {
		const { base, real, rel } = await resolveInside(work, q.slice(0, -1))
		if (!(await stat(real)).isDirectory()) throw new HttpError(400, 'not-a-dir')
		const at = rel ? `${rel}/` : ''
		for (const d of await readdir(real, { withFileTypes: true })) {
			const e = await searchEntry(base, real, at, d, true)
			if (e) found.push(e)
		}
		found.sort((a, b) => b.mtime - a.mtime || a.path.localeCompare(b.path))
	} else {
		const segments = []
		for (const s of fold(q).split('/')) if (s) segments.push(s)
		const last = segments[segments.length - 1]
		const base = await workRoot(work)
		const seen = { [base]: true }
		const queue = [{ real: base, at: '' }]
		let visited = 0
		for (let i = 0; i < queue.length && !truncated; i++) {
			const { real, at } = queue[i]
			let dirents
			try {
				dirents = await readdir(real, { withFileTypes: true })
			} catch {
				continue
			}
			for (const d of dirents) {
				if (++visited > SEARCH_VISIT_MAX) {
					truncated = true
					break
				}
				const e = await searchEntry(base, real, at, d, false)
				if (!e) continue
				if (e.kind === 'dir' && !seen[e.real]) {
					seen[e.real] = true
					queue.push({ real: e.real, at: `${e.path}/` })
				}
				const path = fold(e.path)
				let from = 0
				for (const s of segments) {
					const k = path.indexOf(s, from)
					from = k === -1 ? -1 : k + s.length
					if (from === -1) break
				}
				if (from === -1) continue
				if (!(await withTimes(e))) continue
				// Name matches first ; among them the folders (an animation, a page, a plan) before files that share the name (its exports).
				e.rank = (fold(d.name).includes(last) ? 0 : 2) + (e.kind === 'dir' ? 0 : 1)
				found.push(e)
			}
		}
		found.sort((a, b) => a.rank - b.rank || b.mtime - a.mtime || a.path.localeCompare(b.path))
	}
	const entries = []
	const n = Math.min(found.length, limit)
	for (let i = 0; i < n; i++) {
		const { path, kind, size, mtime } = found[i]
		entries.push({ path, kind, size, mtime })
	}
	return { entries, truncated }
}

// ── dispatch ────────────────────────────────────────────────────────────

const ROUTES = {
	'GET /api/files': (work, req, res, url, root) =>
		list(work, url.searchParams.get('dir') ?? '', root).then((body) => json(res, 200, { root, ...body })),
	'GET /api/files/raw': raw,
	'HEAD /api/files/raw': raw,
	'GET /api/files/zip': (work, req, res, url, root) => zip(work, res, url, root),
	'GET /api/files/search': (work, req, res, url) => search(work, url).then((body) => json(res, 200, body)),
	'POST /api/files/upload': upload,
	'DELETE /api/files': remove,
	'GET /api/files/text': (work, req, res, url) => readText(work, res, url),
	'PUT /api/files/text': writeText,
}

/**
 * The request handler : true when the request was a Files API route.
 * `?root=claude` points it at Claude's home ; the @ search stays on /work.
 */
export function createFiles({
	work = process.env.WORK_DIR || '/work',
	claude = process.env.CLAUDE_CONFIG_DIR || '/home/node/.claude',
	log = console.error,
} = {}) {
	const ROOTS = { work, claude }
	return (req, res, path) => {
		const route = ROUTES[`${req.method} ${path}`]
		if (!route) return false
		const url = new URL(req.url, 'http://x')
		const root = url.searchParams.get('root') || 'work'
		if (root !== 'work' && root !== 'claude') {
			json(res, 400, { error: 'bad-root' })
			return true
		}
		const onWork = route === ROUTES['GET /api/files/search']
		const base = onWork ? work : ROOTS[root]
		const run = async () => {
			const hit = await runsCodeTarget(req, path, base, LABELS[root])
			if (hit === null) throw new HttpError(400, 'bad-path')
			if (hit) throw new HttpError(403, 'protected', `${hit} règle ce que Claude a le droit de faire : ${REFUSAL}`)
			return route(base, req, res, url, onWork ? 'work' : root)
		}
		run().catch((e) => {
			if (res.headersSent) return res.destroy()
			if (e instanceof HttpError)
				return json(res, e.status, {
					error: e.code,
					message: e.message,
					...(e.mtime !== undefined && { mtime: e.mtime }),
				})
			if (e.code === 'ENOENT') return json(res, 404, { error: 'not-found' })
			log(`files: ${e.message}`)
			json(res, 500, { error: 'failed' })
		})
		return true
	}
}
