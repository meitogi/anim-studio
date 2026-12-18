// The app archive's format : a gzipped ustar holding regular files only.
// Written by scripts/app-archive.mjs, read by the gateway (gateway/update.mjs),
// which has no dependency : this is the whole reader. Every entry gets one
// date, owner 0 and its path in sorted order, so the same files give the same
// bytes.

import { gzipSync, gunzipSync } from 'node:zlib'

const BLOCK = 512

/** @param {Buffer} buf @param {number} at @param {number} len @param {string} text */
function writeText(buf, at, len, text) {
	buf.write(text, at, Math.min(len, Buffer.byteLength(text)), 'utf8')
}

/** @param {Buffer} buf @param {number} at @param {number} len @param {number} n */
function writeOctal(buf, at, len, n) {
	writeText(buf, at, len - 1, n.toString(8).padStart(len - 1, '0'))
}

/**
 * One ustar header for a regular file.
 * @param {string} path @param {number} size @param {number} mode @param {number} mtime
 * @returns {Buffer}
 */
function header(path, size, mode, mtime) {
	const h = Buffer.alloc(BLOCK)
	let name = path
	let prefix = ''
	if (Buffer.byteLength(path) > 100) {
		const cut = path.lastIndexOf('/', 155)
		prefix = path.slice(0, cut)
		name = path.slice(cut + 1)
		if (cut < 0 || Buffer.byteLength(name) > 100 || Buffer.byteLength(prefix) > 155) {
			throw new Error(`path too long for the archive: ${path}`)
		}
	}
	writeText(h, 0, 100, name)
	writeOctal(h, 100, 8, mode)
	writeOctal(h, 108, 8, 0)
	writeOctal(h, 116, 8, 0)
	writeOctal(h, 124, 12, size)
	writeOctal(h, 136, 12, mtime)
	h.fill(' ', 148, 156)
	h[156] = '0'.charCodeAt(0)
	writeText(h, 257, 6, 'ustar')
	writeText(h, 263, 2, '00')
	writeText(h, 345, 155, prefix)
	let sum = 0
	for (const byte of h) sum += byte
	writeText(h, 148, 7, `${sum.toString(8).padStart(6, '0')}\0`)
	return h
}

/**
 * Files → a gzipped tar. Paths are sorted ; `mtime` (seconds) is the same for all.
 * @param {{ path: string, data: Buffer, mode?: number }[]} files
 * @param {{ mtime?: number }} [options]
 * @returns {Buffer}
 */
export function pack(files, { mtime = 0 } = {}) {
	const parts = []
	const sorted = [...files].sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))
	for (const f of sorted) {
		parts.push(header(f.path, f.data.length, f.mode ?? 0o644, mtime), f.data)
		const pad = (BLOCK - (f.data.length % BLOCK)) % BLOCK
		if (pad) parts.push(Buffer.alloc(pad))
	}
	parts.push(Buffer.alloc(BLOCK * 2))
	return gzipSync(Buffer.concat(parts), { level: 9 })
}

/** @param {Buffer} buf @param {number} at @param {number} len @returns {string} */
function readText(buf, at, len) {
	const raw = buf.subarray(at, at + len)
	const end = raw.indexOf(0)
	return raw.subarray(0, end === -1 ? len : end).toString('utf8')
}

/** @param {Buffer} buf @param {number} at @param {number} len @returns {number} */
function readOctal(buf, at, len) {
	const text = readText(buf, at, len).trim()
	if (!/^[0-7]+$/.test(text)) throw new Error('archive: bad number in a header')
	return parseInt(text, 8)
}

/**
 * A gzipped tar → its files. Throws on anything but regular files and
 * folders (links, long-name extensions…), a bad checksum, or an archive cut
 * short (gzip's own check, a file past the end, no end marker).
 * @param {Buffer} gz
 * @returns {{ path: string, data: Buffer, mode: number }[]}
 */
export function unpack(gz) {
	const tar = gunzipSync(gz)
	const files = []
	let at = 0
	while (true) {
		if (at + BLOCK > tar.length) throw new Error('archive: cut short')
		const h = tar.subarray(at, at + BLOCK)
		if (h.every((b) => b === 0)) break
		let sum = 0
		for (let i = 0; i < BLOCK; i++) sum += i >= 148 && i < 156 ? 32 : h[i]
		if (sum !== readOctal(h, 148, 8)) throw new Error('archive: bad header checksum')
		const type = String.fromCharCode(h[156] || 48)
		const name = readText(h, 0, 100)
		const prefix = readText(h, 345, 155)
		const path = prefix ? `${prefix}/${name}` : name
		const size = readOctal(h, 124, 12)
		at += BLOCK
		if (type === '5') continue
		if (type !== '0') throw new Error(`archive: entry type ${JSON.stringify(type)} refused (${path})`)
		if (at + size > tar.length) throw new Error('archive: cut short')
		files.push({ path, data: Buffer.from(tar.subarray(at, at + size)), mode: readOctal(h, 100, 8) })
		at += Math.ceil(size / BLOCK) * BLOCK
	}
	return files
}
