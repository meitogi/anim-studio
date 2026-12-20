// Packs : groups of libraries installed on demand into a store outside the
// image (docs/features/packs/). The catalogue (packs.json, next to this file)
// names each pack and its packages at pinned versions ; the store holds one
// folder per installed pack :
//
//   <store>/<pack>/package.json    the pack's npm manifest (its pinned packages)
//   <store>/<pack>/node_modules/   what npm installed (--ignore-scripts)
//   <store>/<pack>/pack.json       the record : installed at, size (written by the command)
//   <store>/.last-use.json         the preview's last use per pack (written by the server, server/packs.mjs)
//
// The store is Claude-writable (its command installs there), so nothing on
// the server's or the launcher's module path may resolve from it : it is
// mounted at /packs, outside /opt/anim-studio and /node_modules, and only the
// two Vite resolvers read it — the preview's (server/gallery.mjs) and the
// build check's (vite.config.mjs) — through packsResolver() below, and
// Claude's own check (check.mjs, in Claude's sandbox) through
// packsNodeResolve(). Pack code then runs in the preview's origin or in
// Claude's sandbox, like any animation's.

import { closeSync, constants, fstatSync, lstatSync, openSync, readFileSync, readSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const HERE = new URL('.', import.meta.url).pathname

/** The store : the `packs` volume in the app container. */
export const STORE = process.env.ANIM_PACKS_DIR || '/packs'
/** The catalogue shipped with the app. */
export const CATALOGUE = join(HERE, 'packs.json')
/** The toolkit manifest : a pack all of whose packages are in it is bundled. */
export const TOOLKIT_MANIFEST = join(HERE, '..', 'template', 'toolkit', 'package.json')
/** A pack's name in the catalogue and its folder in the store. */
export const PACK_NAME = /^[a-z0-9][a-z0-9-]{0,40}$/
/** The record's file name in a pack's folder. */
export const RECORD = 'pack.json'
/** The most bytes read from a record or the stamps file (a record is under 4 KB) : a bigger file is unreadable. */
export const MAX_JSON_BYTES = 64 * 1024

/**
 * The catalogue's packs, `{ <name>: { label, for, packages: { <pkg>: <version> } } }`.
 * @param {string} [file]
 */
export function loadCatalogue(file = CATALOGUE) {
	return JSON.parse(readFileSync(file, 'utf8')).packs
}

/**
 * True when every package of `pack` is a dependency of the toolkit manifest : it ships in the image.
 * @param {{ packages: Record<string, string> }} pack
 * @param {string} [manifest]
 */
export function isBundled(pack, manifest = TOOLKIT_MANIFEST) {
	let deps = {}
	try {
		deps = JSON.parse(readFileSync(manifest, 'utf8')).dependencies || {}
	} catch {}
	for (const name in pack.packages) if (!deps[name]) return false
	return true
}

/**
 * A JSON file read without following a link and without ever waiting : the
 * store is Claude-writable, so a link must not make the server read a file
 * elsewhere, and a FIFO must not block its event loop (opened non-blocking,
 * then only a regular file of at most MAX_JSON_BYTES is read). null when
 * absent, not a regular file, too big or not JSON.
 * @param {string} file
 */
export function readJsonNoFollow(file) {
	let fd = null
	try {
		fd = openSync(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
		const st = fstatSync(fd)
		if (!st.isFile() || st.size > MAX_JSON_BYTES) return null
		const buf = Buffer.alloc(st.size)
		let got = 0
		while (got < buf.length) {
			const n = readSync(fd, buf, got, buf.length - got, got)
			if (!n) break
			got += n
		}
		return JSON.parse(buf.toString('utf8', 0, got))
	} catch {
		return null
	} finally {
		if (fd !== null) closeSync(fd)
	}
}

/**
 * The record of an installed pack, null when the folder holds none (absent, a
 * link, or an install that did not finish).
 * @param {string} store
 * @param {string} name
 */
export function readRecord(store, name) {
	if (!PACK_NAME.test(name)) return null
	try {
		if (!lstatSync(join(store, name)).isDirectory()) return null
	} catch {
		return null
	}
	const record = readJsonNoFollow(join(store, name, RECORD))
	return record && typeof record === 'object' && record.name === name ? record : null
}

/**
 * Every installed pack's record, by name. Dot folders (installs in progress) are skipped.
 * @param {string} [store]
 * @returns {Record<string, object>}
 */
export function installedPacks(store = STORE) {
	const out = {}
	let names = []
	try {
		names = readdirSync(store)
	} catch {}
	for (const name of names) {
		const record = readRecord(store, name)
		if (record) out[name] = record
	}
	return out
}

/**
 * The package a bare import names : `@scope/name` or `name`, null for a path, a URL or a virtual id.
 * @param {string} id
 */
export function packageOf(id) {
	const m = /^((?:@[a-z0-9][\w.-]*\/)?[a-z0-9][\w.-]*)(?:\/|\?|$)/i.exec(id)
	return m ? m[1] : null
}

/**
 * The installed pack whose node_modules holds package `pkg`, null if none.
 * @param {string} store
 * @param {string} pkg
 */
export function packHolding(store, pkg) {
	const packs = installedPacks(store)
	for (const name in packs) {
		try {
			if (lstatSync(join(store, name, 'node_modules', pkg, 'package.json')).isFile()) return name
		} catch {}
	}
	return null
}

/**
 * Bytes and files under `dir`, links not followed.
 * @param {string} dir
 * @returns {{ size: number, files: number }}
 */
export function folderSize(dir) {
	let size = 0
	let files = 0
	const walk = (d) => {
		for (const e of readdirSync(d, { withFileTypes: true })) {
			const p = join(d, e.name)
			if (e.isDirectory()) walk(p)
			else {
				size += lstatSync(p).size
				files++
			}
		}
	}
	walk(dir)
	return { size, files }
}

/**
 * The Vite plugin that resolves a bare import from the pack store when
 * neither the animation's folder nor the toolkit has it : animation folder →
 * toolkit → pack store. `onUse(pack)` is called on each import it resolves.
 * @param {{ store?: string, onUse?: (pack: string) => void }} [options]
 */
export function packsResolver({ store = STORE, onUse = () => {} } = {}) {
	const inStore = store.replace(/\/$/, '') + '/'
	return {
		name: 'anim-studio-packs',
		enforce: 'pre',
		async resolveId(id, importer, options) {
			// Inside a pack, its own node_modules is on the normal path.
			if (!importer || importer.startsWith(inStore)) return null
			const pkg = packageOf(id)
			if (!pkg) return null
			const normal = await this.resolve(id, importer, { ...options, skipSelf: true })
			if (normal) return normal
			const pack = packHolding(store, pkg)
			if (!pack) return null
			onUse(pack)
			return this.resolve(id, join(store, pack, 'package.json'), { ...options, skipSelf: true })
		},
	}
}

/**
 * The same order for Node (module.registerHooks) : a bare import Node cannot
 * resolve from the animation's folder or the toolkit is resolved from the pack holding it.
 * @param {string} [store]
 */
export function packsNodeResolve(store = STORE) {
	return (specifier, context, nextResolve) => {
		try {
			return nextResolve(specifier, context)
		} catch (e) {
			const pkg = e?.code === 'ERR_MODULE_NOT_FOUND' ? packageOf(specifier) : null
			const pack = pkg && packHolding(store, pkg)
			if (!pack) throw e
			return nextResolve(specifier, { ...context, parentURL: pathToFileURL(join(store, pack, 'package.json')).href })
		}
	}
}
