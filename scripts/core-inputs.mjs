#!/usr/bin/env node
// What anim-studio core is built from, as one sha256, recorded with core's
// version in core/inputs.json. test/core-split/core-inputs.test.mjs fails when
// an input changed and the record did not ; this script refuses a new record
// at the same core version : a changed core is a new core version.
//
//   node scripts/core-inputs.mjs                 says whether the record is current
//   node scripts/core-inputs.mjs --write         after bumping core/VERSION
//   node scripts/core-inputs.mjs --write --same-version   only for a core version never published
//
// Inputs : the Dockerfile up to the app's stages, the root dependencies
// (package.json's dependencies, package-lock.json — without the app's own
// version), the toolkit's manifest and lockfile, gateway/, seccomp.json and
// core/ (but this record).

import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(fileURLToPath(import.meta.url), '..', '..')
/** The Dockerfile line where the app's part starts : everything above is core. */
export const APP_MARK = '# The app : one thin layer over core'

/**
 * Every core input under `root`, as { path, text }, in a fixed order.
 * @param {string} [root]
 * @returns {{ path: string, text: string }[]}
 */
export function coreInputs(root = ROOT) {
	const read = (path) => readFileSync(join(root, path), 'utf8')
	const out = []
	const dockerfile = read('Dockerfile')
	const cut = dockerfile.indexOf(APP_MARK)
	if (cut === -1) throw new Error(`Dockerfile : "${APP_MARK}" not found`)
	out.push({ path: 'Dockerfile (core stages)', text: dockerfile.slice(0, cut) })
	const pkg = JSON.parse(read('package.json'))
	out.push({
		path: 'package.json (dependencies)',
		text: JSON.stringify({ dependencies: pkg.dependencies, allowScripts: pkg.allowScripts, engines: pkg.engines }),
	})
	const lock = JSON.parse(read('package-lock.json'))
	delete lock.version
	if (lock.packages?.['']) {
		lock.packages[''] = { ...lock.packages[''] }
		delete lock.packages[''].version
		delete lock.packages[''].devDependencies
	}
	for (const name in lock.packages || {}) if (lock.packages[name].dev) delete lock.packages[name]
	out.push({ path: 'package-lock.json (without the app version and dev packages)', text: JSON.stringify(lock) })
	const files = ['template/toolkit/package.json', 'template/toolkit/package-lock.json', 'seccomp.json']
	const walk = (dir) => {
		for (const name of readdirSync(join(root, dir)).sort()) {
			const path = `${dir}/${name}`
			if (statSync(join(root, path)).isDirectory()) walk(path)
			else if (path !== 'core/inputs.json') files.push(path)
		}
	}
	walk('gateway')
	walk('core')
	for (const path of files) out.push({ path, text: read(path) })
	return out
}

/**
 * One sha256 over every input's path and text.
 * @param {{ path: string, text: string }[]} inputs
 * @returns {string}
 */
export function inputsHash(inputs) {
	const h = createHash('sha256')
	for (const { path, text } of inputs) h.update(`${path}\0${text}\0`)
	return h.digest('hex')
}

/**
 * The record against the tree : { version, recorded, sha256, current }.
 * @param {string} [root]
 */
export function coreState(root = ROOT) {
	const version = readFileSync(join(root, 'core', 'VERSION'), 'utf8').trim()
	let recorded = { version: null, sha256: null }
	try {
		recorded = JSON.parse(readFileSync(join(root, 'core', 'inputs.json'), 'utf8'))
	} catch {}
	const sha256 = inputsHash(coreInputs(root))
	return { version, recorded, sha256, current: recorded.version === version && recorded.sha256 === sha256 }
}

/**
 * Writes core/inputs.json ; refuses a changed hash at an unchanged version unless `sameVersion`.
 * @param {{ root?: string, sameVersion?: boolean }} [options]
 * @returns {{ written: boolean, reason?: string }}
 */
export function writeRecord({ root = ROOT, sameVersion = false } = {}) {
	const s = coreState(root)
	if (s.current) return { written: false, reason: 'already current' }
	if (s.recorded.version === s.version && s.recorded.sha256 !== s.sha256 && !sameVersion) {
		return { written: false, reason: `core changed but core/VERSION is still ${s.version} : bump it first` }
	}
	writeFileSync(
		join(root, 'core', 'inputs.json'),
		`${JSON.stringify({ version: s.version, sha256: s.sha256 }, null, 2)}\n`,
	)
	return { written: true }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const args = process.argv.slice(2)
	if (args.includes('--write')) {
		const r = writeRecord({ sameVersion: args.includes('--same-version') })
		console.log(r.written ? 'core/inputs.json written' : `not written : ${r.reason}`)
		process.exit(r.written || r.reason === 'already current' ? 0 : 1)
	}
	const s = coreState()
	console.log(
		s.current
			? `core ${s.version} : inputs unchanged`
			: `core inputs changed since core ${s.recorded.version} : bump core/VERSION, then node scripts/core-inputs.mjs --write`,
	)
	process.exit(s.current ? 0 : 1)
}
