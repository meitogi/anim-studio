// Test helpers : a pack store on disk without npm, as runtime/anim-pack.mjs leaves it.

import { after } from 'node:test'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const made = []
after(() => {
	for (const dir of made) rmSync(dir, { recursive: true, force: true })
})

/** A fresh temp folder, removed when the file's tests end. */
export function tmp(prefix = 'anim-packs-') {
	const dir = mkdtempSync(join(tmpdir(), prefix))
	made.push(dir)
	return dir
}

/**
 * Writes one installed pack into `store` : its packages as ES modules exporting
 * `value` (default : the package's name), and its record.
 * @param {string} store
 * @param {string} name
 * @param {{ packages?: Record<string, string>, size?: number, installedAt?: string, lastUse?: string, code?: Record<string, string> }} [o]
 */
export function fakePack(store, name, o = {}) {
	const packages = o.packages || { [`${name}-lib`]: '1.0.0' }
	for (const pkg in packages) {
		const dir = join(store, name, 'node_modules', pkg)
		mkdirSync(dir, { recursive: true })
		writeFileSync(
			join(dir, 'package.json'),
			JSON.stringify({ name: pkg, version: packages[pkg], type: 'module', main: 'index.js' }),
		)
		writeFileSync(join(dir, 'index.js'), o.code?.[pkg] ?? `export const value = ${JSON.stringify(pkg)}\n`)
	}
	const at = o.installedAt || new Date().toISOString()
	writeFileSync(
		join(store, name, 'pack.json'),
		JSON.stringify({ name, packages, installedAt: at, size: o.size ?? 1000, files: 2, lastUse: o.lastUse || at }),
	)
	return join(store, name)
}

/** Writes `files` ({ relative path: text }) under `root`. */
export function writeTree(root, files) {
	for (const rel in files) {
		const p = join(root, rel)
		mkdirSync(join(p, '..'), { recursive: true })
		writeFileSync(p, files[rel])
	}
}
