// Claude's command (runtime/anim-pack.mjs) with a stand-in for npm : what it
// asks npm (--ignore-scripts), the folder and record it leaves, and what it
// refuses. The real npm and registry : mock-install.mjs (by hand).

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chmodSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { run } from '../../runtime/anim-pack.mjs'
import { readRecord } from '../../runtime/packs.mjs'
import { tmp } from './store.mjs'

const CATALOGUE = {
	dice: { label: 'Dés', for: 'Physics.', packages: { 'dice-a': '1.2.3', '@x/dice-b': '0.1.0' } },
	bundled: { label: 'Dans la boîte', for: 'Already there.', packages: { gsap: '3.15.1' } },
}

/** An npm stand-in : logs its arguments, installs every dependency of ./package.json as a 1 KB package. */
function fakeNpm(dir, { fail = false } = {}) {
	const file = join(dir, 'npm')
	writeFileSync(
		file,
		`#!/usr/bin/env node
const fs = require('node:fs')
fs.appendFileSync(${JSON.stringify(join(dir, 'npm.log'))}, process.argv.slice(2).join(' ') + '\\n')
fs.writeFileSync(${JSON.stringify(join(dir, 'npm.cache'))}, String(process.env.npm_config_cache))
if (${fail}) process.exit(1)
const deps = JSON.parse(fs.readFileSync('package.json', 'utf8')).dependencies
for (const name in deps) {
	fs.mkdirSync('node_modules/' + name, { recursive: true })
	fs.writeFileSync('node_modules/' + name + '/package.json', JSON.stringify({ name, version: deps[name] }))
	fs.writeFileSync('node_modules/' + name + '/index.js', 'x'.repeat(1000))
}
`,
	)
	chmodSync(file, 0o755)
	return file
}

/** Runs the command ; returns { code, out }. */
function cmd(args, o) {
	const lines = []
	const code = run(args, {
		catalogue: CATALOGUE,
		say: (l) => lines.push(l),
		now: () => new Date('2026-12-18T10:00:00Z'),
		...o,
	})
	return { code, out: lines.join('\n') }
}

test('add : npm with --ignore-scripts in a dot folder, renamed into place with its record', () => {
	const root = tmp()
	const store = join(root, 'store')
	mkdirSync(store)
	const npm = fakeNpm(root)
	const r = cmd(['add', 'dice'], { store, npm })
	assert.equal(r.code, 0, r.out)
	assert.match(r.out, /Installed dice : dice-a@1\.2\.3, @x\/dice-b@0\.1\.0 \(0\.0 MB\)/)
	assert.match(readFileSync(join(root, 'npm.log'), 'utf8'), /^install --ignore-scripts --no-audit --no-fund/)
	// The container's root is read-only : npm's cache goes to the temp folder, never ~/.npm.
	assert.equal(readFileSync(join(root, 'npm.cache'), 'utf8'), join(tmpdir(), 'anim-pack-npm-cache'))
	assert.deepEqual(readdirSync(store), ['dice'], 'no dot folder left')
	const rec = readRecord(store, 'dice')
	assert.deepEqual(rec.packages, CATALOGUE.dice.packages)
	assert.equal(rec.installedAt, '2026-12-18T10:00:00.000Z')
	assert.equal(rec.lastUse, rec.installedAt)
	assert.ok(rec.size > 2000 && rec.files === 5, JSON.stringify(rec))
	assert.deepEqual(
		JSON.parse(readFileSync(join(store, 'dice', 'package.json'), 'utf8')).dependencies,
		CATALOGUE.dice.packages,
	)
	// Again : nothing to do.
	const again = cmd(['add', 'dice'], { store, npm })
	assert.equal(again.code, 0)
	assert.match(again.out, /already installed/)
	assert.equal(readFileSync(join(root, 'npm.log'), 'utf8').split('\n').filter(Boolean).length, 1)
})

test('add : a pack the toolkit ships installs nothing ; an unknown pack and a bad verb are refused', () => {
	const root = tmp()
	const npm = fakeNpm(root)
	const bundled = cmd(['add', 'bundled'], { store: root, npm })
	assert.equal(bundled.code, 0)
	assert.match(bundled.out, /in the toolkit \(\/node_modules\) : nothing to install\. Import gsap by bare name/)
	const unknown = cmd(['add', 'nope'], { store: root, npm })
	assert.equal(unknown.code, 2)
	assert.match(unknown.out, /No pack "nope"\. Packs : dice, bundled\./)
	assert.equal(cmd(['add', '__proto__'], { store: root, npm }).code, 2)
	assert.equal(cmd(['remove', 'dice'], { store: root, npm }).code, 2)
	assert.equal(existsSync(join(root, 'npm.log')), false, 'npm never ran')
})

test('add : npm failing leaves nothing behind ; a missing store is said plainly', () => {
	const root = tmp()
	const store = join(root, 'store')
	mkdirSync(store)
	const r = cmd(['add', 'dice'], { store, npm: fakeNpm(root, { fail: true }) })
	assert.equal(r.code, 1)
	assert.match(r.out, /Could not install dice/)
	assert.deepEqual(readdirSync(store), [])
	const gone = cmd(['add', 'dice'], { store: join(root, 'absent'), npm: fakeNpm(root) })
	assert.equal(gone.code, 1)
	assert.match(gone.out, /started without its packs volume/)
})

test('list : each pack with its state', () => {
	const root = tmp()
	const store = join(root, 'store')
	mkdirSync(store)
	cmd(['add', 'dice'], { store, npm: fakeNpm(root) })
	const r = cmd(['list'], { store })
	assert.match(r.out, /^dice\s+installed, 0\.0 MB\s+Physics\.$/m)
	assert.match(r.out, /^bundled\s+in the toolkit\s+Already there\.$/m)
})
