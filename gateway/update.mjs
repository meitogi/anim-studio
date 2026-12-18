// The « Mettre à jour » button's back end : fetches the app alone (server,
// web, runtime, template, package.json) from the GitHub Release, checks it,
// and writes it into the app-code volume — read-write here, read-only in the
// app container, whose launcher (core/launch.mjs) then runs it.
//
//   GET  /_gateway/update  what the latest release offers ({ enabled, core, installed, available, compatible })
//   POST /_gateway/update  fetch, verify, write ; the request carries nothing to choose
//
// Trust : `app.json` (version, core, size, sha256, notes) is signed with the
// release key (Ed25519) ; core/update.pub is baked in the images. Nothing is
// written before the signature, the size, the sha256, the core range and
// every path of the archive are checked. No key baked : the button is off.

import { createHash, createPublicKey, randomBytes, verify } from 'node:crypto'
import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { compareVersions, parseVersion, satisfies } from '../core/semver.mjs'
import { unpack } from '../core/tar.mjs'

export const RELEASE_URL = 'https://github.com/meitogi/anim-studio/releases/latest/download'
export const MAX_ARCHIVE = 64 * 1024 * 1024
/** The top-level entries an app archive may hold. */
export const APP_ENTRIES = { server: true, web: true, runtime: true, template: true, 'package.json': true }

/**
 * The archive's file name on the Release, from the signed version.
 * @param {string} version
 * @returns {string}
 */
export const archiveName = (version) => `anim-studio-app-${version}.tar.gz`

/** A refusal the page can name : `code` is one of disabled, download, signature, manifest, core, not-newer, size, sha256, archive, content, busy. */
export class UpdateError extends Error {
	/** @param {string} code @param {string} message */
	constructor(code, message) {
		super(message)
		this.code = code
	}
}

/**
 * The release's public key (PEM), or null when the file is missing or unreadable.
 * @param {string} path
 * @returns {import('node:crypto').KeyObject | null}
 */
export function loadPublicKey(path) {
	try {
		return createPublicKey(readFileSync(path))
	} catch {
		return null
	}
}

/**
 * Checks `bytes` (app.json) against `signature` (app.json.sig : base64) and
 * returns the manifest. Throws an UpdateError otherwise.
 * @param {Buffer} bytes
 * @param {Buffer | string} signature
 * @param {import('node:crypto').KeyObject} publicKey
 * @returns {{ version: string, core: string, size: number, sha256: string, notes?: string }}
 */
export function readManifest(bytes, signature, publicKey) {
	const sig = Buffer.from(String(signature).trim(), 'base64')
	let ok = false
	try {
		ok = sig.length === 64 && verify(null, bytes, publicKey, sig)
	} catch {}
	if (!ok) throw new UpdateError('signature', 'app.json is not signed by the release key')
	let m
	try {
		m = JSON.parse(bytes.toString('utf8'))
	} catch {
		throw new UpdateError('manifest', 'app.json is not JSON')
	}
	const valid =
		m &&
		parseVersion(m.version) &&
		typeof m.core === 'string' &&
		Number.isInteger(m.size) &&
		m.size > 0 &&
		m.size <= MAX_ARCHIVE &&
		/^[0-9a-f]{64}$/.test(m.sha256) &&
		(m.notes === undefined || typeof m.notes === 'string')
	if (!valid) throw new UpdateError('manifest', 'app.json lacks a field')
	return { version: m.version, core: m.core, size: m.size, sha256: m.sha256, notes: m.notes }
}

/**
 * True for a relative path under one of APP_ENTRIES, with no `.`, `..` or empty part.
 * @param {string} path
 * @returns {boolean}
 */
export function safePath(path) {
	if (typeof path !== 'string' || !path || path.length > 400 || /[\\\0]/.test(path)) return false
	const parts = path.split('/')
	for (const p of parts) if (!p || p === '.' || p === '..') return false
	if (!APP_ENTRIES[parts[0]]) return false
	return parts[0] === 'package.json' ? parts.length === 1 : parts.length > 1
}

/**
 * The version the volume points at (`current`), or null.
 * @param {string} dir
 * @returns {string | null}
 */
export function installedVersion(dir) {
	try {
		const v = readFileSync(join(dir, 'current'), 'utf8').trim()
		return parseVersion(v) ? v : null
	} catch {
		return null
	}
}

/**
 * Archive bytes → its files, once every check passed ; throws an UpdateError otherwise.
 * @param {Buffer} gz
 * @param {{ version: string, core: string, size: number, sha256: string }} m
 * @returns {{ path: string, data: Buffer }[]}
 */
export function checkArchive(gz, m) {
	if (gz.length !== m.size) throw new UpdateError('size', `archive is ${gz.length} bytes, app.json says ${m.size}`)
	if (createHash('sha256').update(gz).digest('hex') !== m.sha256) {
		throw new UpdateError('sha256', 'archive does not match app.json')
	}
	let files
	try {
		files = unpack(gz)
	} catch (e) {
		throw new UpdateError('archive', e.message)
	}
	let pkg = null
	let server = false
	for (const f of files) {
		if (!safePath(f.path)) throw new UpdateError('content', `path refused: ${f.path}`)
		if (f.path === 'package.json') pkg = f.data
		if (f.path === 'server/server.mjs') server = true
	}
	let info = null
	try {
		info = JSON.parse(pkg)
	} catch {}
	if (!server || !info || info.version !== m.version || info.core !== m.core) {
		throw new UpdateError('content', 'package.json or server/server.mjs missing, or not the signed version')
	}
	return files
}

/**
 * Writes the app as `<dir>/<version>/`, then points `current` at it ; keeps
 * the previous version (the launcher's fallback) and removes older ones.
 * @param {string} dir
 * @param {string} version
 * @param {{ path: string, data: Buffer }[]} files
 */
export function writeApp(dir, version, files) {
	const previous = installedVersion(dir)
	const tmp = join(dir, `.incoming-${version}-${randomBytes(4).toString('hex')}`)
	try {
		for (const f of files) {
			const path = join(tmp, f.path)
			mkdirSync(dirname(path), { recursive: true })
			writeFileSync(path, f.data, { mode: 0o644 })
		}
		const target = join(dir, version)
		rmSync(target, { recursive: true, force: true })
		renameSync(tmp, target)
	} catch (e) {
		rmSync(tmp, { recursive: true, force: true })
		throw e
	}
	writeFileSync(join(dir, '.current.tmp'), `${version}\n`)
	renameSync(join(dir, '.current.tmp'), join(dir, 'current'))
	for (const name of readdirSync(dir)) {
		if (name === 'current' || name === version || name === previous) continue
		if (parseVersion(name) || name.startsWith('.incoming-')) rmSync(join(dir, name), { recursive: true, force: true })
	}
}

/**
 * The update path of one gateway.
 * @param {{ dir: string, publicKey: import('node:crypto').KeyObject | null, coreVersion: string | null,
 *   baseUrl?: string, fetch?: typeof globalThis.fetch, timeout?: number }} options
 */
export function createUpdater({
	dir,
	publicKey,
	coreVersion,
	baseUrl = RELEASE_URL,
	fetch = globalThis.fetch,
	timeout = 60_000,
}) {
	/** One file of the release, at most `limit` bytes. */
	const download = async (name, limit) => {
		let res
		try {
			res = await fetch(`${baseUrl}/${name}`, { signal: AbortSignal.timeout(timeout), redirect: 'follow' })
		} catch (e) {
			throw new UpdateError('download', `${name}: ${e.message}`)
		}
		if (!res.ok) throw new UpdateError('download', `${name}: HTTP ${res.status}`)
		if (Number(res.headers.get('content-length')) > limit) throw new UpdateError('size', `${name} is too large`)
		const bytes = Buffer.from(await res.arrayBuffer())
		if (bytes.length > limit) throw new UpdateError('size', `${name} is too large`)
		return bytes
	}
	const manifest = async () => {
		if (!publicKey) throw new UpdateError('disabled', 'no release key in this core')
		const [bytes, sig] = await Promise.all([download('app.json', 64 * 1024), download('app.json.sig', 1024)])
		return readManifest(bytes, sig, publicKey)
	}
	let running = null

	return {
		/** What the latest release offers, for the page. Never throws. */
		async status() {
			const out = { enabled: Boolean(publicKey), core: coreVersion, installed: installedVersion(dir) }
			if (!publicKey) return out
			try {
				const m = await manifest()
				return { ...out, available: m, compatible: satisfies(coreVersion, m.core) }
			} catch (e) {
				return { ...out, error: e.code || 'download' }
			}
		},
		/** Fetches, checks and writes the latest release ; one at a time. Throws an UpdateError. */
		async install() {
			if (running) throw new UpdateError('busy', 'an update is already running')
			running = (async () => {
				const m = await manifest()
				if (!satisfies(coreVersion, m.core)) throw new UpdateError('core', `app ${m.version} needs core ${m.core}`)
				const installed = installedVersion(dir)
				if (installed && compareVersions(m.version, installed) <= 0) {
					throw new UpdateError('not-newer', `${m.version} is not newer than ${installed}`)
				}
				const gz = await download(archiveName(m.version), m.size)
				writeApp(dir, m.version, checkArchive(gz, m))
				return { version: m.version }
			})()
			try {
				return await running
			} finally {
				running = null
			}
		},
	}
}

/**
 * GET / POST /_gateway/update on the page origin. The caller checked the Origin.
 * @param {import('node:http').IncomingMessage} req
 * @param {import('node:http').ServerResponse} res
 * @param {ReturnType<typeof createUpdater>} updater
 */
export async function handleUpdate(req, res, updater) {
	const send = (status, body) => {
		res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' })
		res.end(JSON.stringify(body))
	}
	req.resume()
	if (req.method === 'GET') return send(200, await updater.status())
	if (req.method !== 'POST') return send(405, { error: 'method' })
	try {
		send(200, await updater.install())
	} catch (e) {
		const code = e instanceof UpdateError ? e.code : 'write'
		console.log(JSON.stringify({ at: new Date().toISOString(), event: 'update-refused', code, reason: e.message }))
		send(code === 'busy' ? 409 : 422, { error: code })
	}
}
