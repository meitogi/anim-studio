// Paramètres › Stockage : the packs installed in the store (runtime/packs.mjs),
// their size and last use, and their removal.
//
//   GET    /api/packs          { packs: [{ name, label, size, files, installedAt, lastUse, packages, usedBy, propose }] }
//   DELETE /api/packs/<name>   { removed, size, usedBy } ; 404 when it is not installed
//
// The server only reads the store's records and deletes a pack's folder : it
// never imports from the store (it is Claude-writable). `used(pack)` stamps a
// pack's last use when the preview resolves an import from it, at most once a
// minute per pack. A page (X-Anim-Page) cannot DELETE here : page-guard.mjs
// refuses any write route it does not list.

import { readFileSync, readdirSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { STORE, PACK_NAME, installedPacks, loadCatalogue, readRecord, writeRecord } from '../runtime/packs.mjs'

/** Unused this long and bigger than PROPOSE_SIZE : put on top with « Libérer N Mo » (card pack-cleanup). */
export const PROPOSE_AFTER = 30 * 24 * 3600 * 1000
export const PROPOSE_SIZE = 20 * 1000 * 1000
/** A pack's last use is written at most this often. */
const STAMP_EVERY = 60 * 1000
/** What the scan of an animation reads, at most. */
const SCAN_FILES = 400
const SCAN_BYTES = 1024 * 1024
const SOURCE = /\.(m?js|jsx|tsx?|html|vue|svelte)$/

const JSON_HEADERS = {
	'content-type': 'application/json',
	'cache-control': 'no-store',
	'x-content-type-options': 'nosniff',
}

function json(res, status, body) {
	res.writeHead(status, JSON_HEADERS)
	res.end(JSON.stringify(body))
}

/**
 * The source files of one animation folder (node_modules and dot folders skipped), at most SCAN_FILES.
 * @param {string} dir
 */
function sources(dir) {
	const out = []
	const walk = (d) => {
		let entries = []
		try {
			entries = readdirSync(d, { withFileTypes: true })
		} catch {
			return
		}
		for (const e of entries) {
			if (out.length >= SCAN_FILES) return
			if (e.name.startsWith('.') || e.name === 'node_modules') continue
			const p = join(d, e.name)
			if (e.isDirectory()) walk(p)
			else if (e.isFile() && SOURCE.test(e.name)) out.push(p)
		}
	}
	walk(dir)
	return out
}

/**
 * For each pack, the animations of `work` whose source imports one of its packages.
 * @param {string} work
 * @param {Record<string, { packages: Record<string, string> }>} packs
 * @returns {Record<string, string[]>}
 */
export function animationsUsing(work, packs) {
	const out = {}
	const tests = []
	for (const name in packs) {
		out[name] = []
		const alt = Object.keys(packs[name].packages || {})
			.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
			.join('|')
		if (alt) tests.push([name, new RegExp(`(['"\`])(?:${alt})(?:/[^'"\`]*)?\\1`)])
	}
	let animations = []
	try {
		animations = readdirSync(join(work, 'animations'), { withFileTypes: true })
	} catch {}
	for (const a of animations) {
		if (!a.isDirectory() || a.name.startsWith('.')) continue
		const left = tests.slice()
		for (const file of sources(join(work, 'animations', a.name))) {
			if (!left.length) break
			let text = ''
			try {
				if (statSync(file).size > SCAN_BYTES) continue
				text = readFileSync(file, 'utf8')
			} catch {
				continue
			}
			for (let i = left.length - 1; i >= 0; i--) {
				if (!left[i][1].test(text)) continue
				out[left[i][0]].push(a.name)
				left.splice(i, 1)
			}
		}
	}
	for (const name in out) out[name].sort()
	return out
}

/**
 * The Storage view's API and the preview's last-use stamp.
 * @param {{ store?: string, work?: string, catalogue?: Record<string, { label: string }>, now?: () => number }} [options]
 */
export function createPacks({
	store = STORE,
	work = process.env.WORK_DIR || '/work',
	catalogue = loadCatalogue(),
	now = Date.now,
} = {}) {
	const stamped = {}

	/** The installed packs, the ones to propose first (biggest first), then by name. */
	const list = () => {
		const packs = installedPacks(store)
		const usedBy = animationsUsing(work, packs)
		const t = now()
		const out = []
		for (const name in packs) {
			const r = packs[name]
			const last = Date.parse(r.lastUse || r.installedAt) || 0
			const size = Number(r.size) || 0
			out.push({
				name,
				label: catalogue[name]?.label || name,
				size,
				files: Number(r.files) || 0,
				installedAt: r.installedAt || null,
				lastUse: r.lastUse || null,
				packages: r.packages || {},
				usedBy: usedBy[name],
				propose: t - last > PROPOSE_AFTER && size > PROPOSE_SIZE,
			})
		}
		return out.sort((a, b) => b.propose - a.propose || (a.propose ? b.size - a.size : a.name < b.name ? -1 : 1))
	}

	/**
	 * Notes that the preview resolved an import from `pack`.
	 * @param {string} pack
	 */
	const used = (pack) => {
		const t = now()
		if (t - (stamped[pack] || 0) < STAMP_EVERY) return
		stamped[pack] = t
		const record = readRecord(store, pack)
		if (!record) return
		try {
			writeRecord(store, { ...record, lastUse: new Date(t).toISOString() })
		} catch {}
	}

	/** Routes /api/packs ; true when it answered. */
	const handle = (req, res, path) => {
		if (path === '/api/packs' && req.method === 'GET') {
			json(res, 200, { packs: list() })
			return true
		}
		const m = /^\/api\/packs\/([^/]+)$/.exec(path)
		if (!m || req.method !== 'DELETE') return false
		const name = decodeURIComponent(m[1])
		const record = PACK_NAME.test(name) ? readRecord(store, name) : null
		if (!record) {
			json(res, 404, { error: 'not-installed' })
			return true
		}
		const usedBy = animationsUsing(work, { [name]: record })[name]
		rmSync(join(store, name), { recursive: true, force: true })
		delete stamped[name]
		json(res, 200, { removed: name, size: Number(record.size) || 0, usedBy })
		return true
	}

	return { handle, list, used }
}
