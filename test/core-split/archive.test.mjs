// The app archive (core/tar.mjs, scripts/app-archive.mjs) and the version
// rules core and the app share (core/semver.mjs).

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { gunzipSync, gzipSync } from 'node:zlib'
import { satisfies, compareVersions, parseVersion } from '../../core/semver.mjs'
import { pack, unpack } from '../../core/tar.mjs'
import { collectApp, notesFor, APP_PARTS } from '../../scripts/app-archive.mjs'

test('semver : ^ keeps the major (the minor under 1.0), an exact range one version, anything else refused', () => {
	assert.equal(satisfies('1.0.0', '^1.0.0'), true)
	assert.equal(satisfies('1.4.2', '^1.0.0'), true)
	assert.equal(satisfies('2.0.0', '^1.0.0'), false)
	assert.equal(satisfies('0.9.9', '^1.0.0'), false)
	assert.equal(satisfies('1.0.0', '^1.2.0'), false)
	assert.equal(satisfies('0.2.5', '^0.2.0'), true)
	assert.equal(satisfies('0.3.0', '^0.2.0'), false)
	assert.equal(satisfies('1.0.0', '1.0.0'), true)
	assert.equal(satisfies('1.0.1', '1.0.0'), false)
	assert.equal(satisfies('1.0.0', '>=1.0.0'), false, 'only ^ and exact')
	assert.equal(satisfies('1.0.0', undefined), false)
	assert.equal(satisfies(null, '^1.0.0'), false)
	assert.ok(compareVersions('0.10.0', '0.9.9') > 0)
	assert.equal(parseVersion('v1.0.0'), null)
})

test('tar : what is packed comes back byte for byte ; the same files give the same bytes', () => {
	const long = `template/${'a'.repeat(90)}/${'b'.repeat(40)}.md`
	const files = [
		{ path: 'web/app.js', data: Buffer.from('console.log(1)\n') },
		{ path: 'package.json', data: Buffer.from('{"version":"0.2.1"}') },
		{ path: long, data: Buffer.alloc(1300, 7) },
		{ path: 'server/empty.mjs', data: Buffer.alloc(0) },
	]
	const gz = pack(files, { mtime: 1795392000 })
	assert.deepEqual(gz, pack([...files].reverse(), { mtime: 1795392000 }), 'order of input does not matter')
	const back = unpack(gz)
	assert.deepEqual(
		back.map((f) => f.path),
		['package.json', 'server/empty.mjs', long, 'web/app.js'],
	)
	for (const f of files) assert.deepEqual(back.find((b) => b.path === f.path).data, f.data, f.path)
})

test('tar : a link, a cut archive or a bad header is refused', () => {
	const tar = gunzipSync(pack([{ path: 'web/a.js', data: Buffer.from('x') }]))
	const link = Buffer.from(tar)
	link[156] = '2'.charCodeAt(0)
	// fix the checksum so only the type is wrong
	link.fill(' ', 148, 156)
	let sum = 0
	for (let i = 0; i < 512; i++) sum += link[i]
	link.write(`${sum.toString(8).padStart(6, '0')}\0`, 148)
	assert.throws(() => unpack(gzipSync(link)), /entry type "2" refused/)
	assert.throws(() => unpack(gzipSync(tar.subarray(0, 600))), /cut short/)
	const bad = Buffer.from(tar)
	bad[0] = 'X'.charCodeAt(0)
	assert.throws(() => unpack(gzipSync(bad)), /checksum/)
	const gz = pack([{ path: 'web/a.js', data: Buffer.from('x') }])
	assert.throws(() => unpack(gz.subarray(0, gz.length - 10)))
})

test('app-archive : the four app folders and package.json, nothing else ; notes from the CHANGELOG section', () => {
	const files = collectApp()
	const tops = {}
	for (const f of files) tops[f.path.split('/')[0]] = true
	assert.deepEqual(Object.keys(tops).sort(), [...APP_PARTS].sort())
	assert.ok(files.some((f) => f.path === 'server/server.mjs'))
	assert.ok(!files.some((f) => f.path.startsWith('core/') || f.path.startsWith('gateway/')))
	const changelog =
		'# Changelog\n\n## 0.2.1 — 2027-01-02\n\n- Une ligne.\n- Une autre.\n\n## 0.2.0 — 2026-12-20\n\n- Ancienne.\n'
	assert.equal(notesFor(changelog, '0.2.1'), '- Une ligne.\n- Une autre.')
	assert.equal(notesFor(changelog, '9.9.9'), '')
})
