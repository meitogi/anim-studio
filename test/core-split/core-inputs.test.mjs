// A core input changed without a new core/VERSION fails here : an app
// release must never change core (the CI also compares core's layers).

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { coreInputs, coreState, inputsHash, writeRecord, APP_MARK } from '../../scripts/core-inputs.mjs'

const ROOT = new URL('../../', import.meta.url).pathname

test('core inputs : core/inputs.json matches the tree (else : bump core/VERSION, then node scripts/core-inputs.mjs --write)', () => {
	const s = coreState()
	assert.equal(s.version, readFileSync(join(ROOT, 'core', 'VERSION'), 'utf8').trim())
	assert.deepEqual(s.recorded, { version: s.version, sha256: s.sha256 })
	const paths = coreInputs().map((i) => i.path)
	for (const p of [
		'seccomp.json',
		'template/toolkit/package.json',
		'gateway/gateway.mjs',
		'core/launch.mjs',
		'core/VERSION',
	]) {
		assert.ok(paths.includes(p), p)
	}
	assert.ok(!paths.includes('core/inputs.json'))
})

/** A copy of the files the inputs read. */
function copy() {
	const dir = mkdtempSync(join(tmpdir(), 'core-inputs-'))
	for (const p of [
		'Dockerfile',
		'package.json',
		'package-lock.json',
		'seccomp.json',
		'gateway',
		'core',
		'template/toolkit/package.json',
		'template/toolkit/package-lock.json',
	]) {
		cpSync(join(ROOT, p), join(dir, p), { recursive: true })
	}
	return dir
}

const edit = (dir, path, fn) => writeFileSync(join(dir, path), fn(readFileSync(join(dir, path), 'utf8')))

test('core inputs : each kind of core change moves the hash ; an app change does not', () => {
	const base = inputsHash(coreInputs(copy()))
	const changes = {
		'a core stage': (d) => edit(d, 'Dockerfile', (t) => t.replace('procps', 'procps less')),
		'a dependency': (d) => edit(d, 'package.json', (t) => t.replace('"ws": "8.23.1"', '"ws": "8.24.0"')),
		'the toolkit': (d) => edit(d, 'template/toolkit/package.json', (t) => t.replace('"gsap"', '"gsap-x"')),
		'the gateway': (d) => edit(d, 'gateway/allowlist.txt', (t) => `${t}example.com\n`),
		'seccomp.json': (d) => edit(d, 'seccomp.json', (t) => t.replace('"SCMP_ACT_ERRNO"', '"SCMP_ACT_LOG"')),
		'the launcher': (d) => edit(d, 'core/launch.mjs', (t) => `${t}\n`),
	}
	for (const name in changes) {
		const dir = copy()
		changes[name](dir)
		assert.notEqual(inputsHash(coreInputs(dir)), base, name)
	}
	const app = copy()
	edit(app, 'package.json', (t) => t.replace(/"version": "[^"]+"/, '"version": "9.9.9"'))
	edit(app, 'package-lock.json', (t) => t.replace(/"version": "[^"]+"/, '"version": "9.9.9"'))
	edit(app, 'Dockerfile', (t) => t.replace(APP_MARK, `${APP_MARK}\n# an app-side comment`))
	assert.equal(inputsHash(coreInputs(app)), base, "the app's version and stages are not core")
})

test('core inputs : a new record is refused at the same core version, written after the bump', () => {
	const dir = copy()
	edit(dir, 'core/launch.mjs', (t) => `${t}\n// changed\n`)
	assert.equal(coreState(dir).current, false)
	assert.match(writeRecord({ root: dir }).reason, /bump it first/)
	assert.equal(coreState(dir).current, false, 'nothing written')
	writeFileSync(join(dir, 'core', 'VERSION'), '1.0.1\n')
	assert.deepEqual(writeRecord({ root: dir }), { written: true })
	assert.equal(coreState(dir).current, true)
})
