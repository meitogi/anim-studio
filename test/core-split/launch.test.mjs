// core/launch.mjs : the app container's command. Fake apps (a server.mjs
// that writes a line and waits, or exits at once) stand in for real ones.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { launch, listApps, pickApp, readCore } from '../../core/launch.mjs'

const TOOLKIT = '{"name":"toolkit","dependencies":{"gsap":"3.15.1"}}'

/** A core folder like the image's : core/VERSION, toolkit/package.json, the image's app at `image`. */
function fakeCore({ core = '1.0.0', image = '0.2.0' } = {}) {
	const root = mkdtempSync(join(tmpdir(), 'core-'))
	mkdirSync(join(root, 'core'))
	writeFileSync(join(root, 'core', 'VERSION'), `${core}\n`)
	mkdirSync(join(root, 'toolkit'))
	writeFileSync(join(root, 'toolkit', 'package.json'), TOOLKIT)
	mkdirSync(join(root, 'apps'))
	app(root, image)
	return root
}

/**
 * An app at `dir` : its server appends « <version> <fallback> » to root/started, then
 * waits — or exits with 1 when `dies`.
 */
function app(dir, version, { core = '^1.0.0', toolkit = TOOLKIT, dies = false, root = dir } = {}) {
	mkdirSync(join(dir, 'server'), { recursive: true })
	mkdirSync(join(dir, 'template', 'toolkit'), { recursive: true })
	writeFileSync(join(dir, 'package.json'), JSON.stringify({ version, core }))
	writeFileSync(join(dir, 'template', 'toolkit', 'package.json'), toolkit)
	writeFileSync(
		join(dir, 'server', 'server.mjs'),
		`import { appendFileSync } from 'node:fs'\n` +
			`appendFileSync(${JSON.stringify(join(root, 'started'))}, '${version} ' + (process.env.ANIM_STUDIO_FALLBACK || '-') + ' ' + process.env.ANIM_STUDIO_CORE_DIR + '\\n')\n` +
			(dies ? 'process.exit(1)\n' : 'setInterval(() => {}, 1000)\n'),
	)
}

/** An app written into the volume, `current` pointing at it. */
function volumeApp(root, version, options) {
	app(join(root, 'apps', version), version, { ...options, root })
	writeFileSync(join(root, 'apps', 'current'), `${version}\n`)
}

const started = (root) =>
	existsSync(join(root, 'started')) ? readFileSync(join(root, 'started'), 'utf8').trim().split('\n') : []

async function until(check, what, ms = 8000) {
	const end = Date.now() + ms
	while (Date.now() < end) {
		if (check()) return
		await new Promise((r) => setTimeout(r, 50))
	}
	assert.fail(`waited ${ms} ms for ${what}`)
}

test('listApps / pickApp : the newest valid app ; an app asking another core or another toolkit is refused ; the image is the last resort', () => {
	const root = fakeCore()
	const core = readCore(root)
	assert.deepEqual(core, { version: '1.0.0', toolkit: TOOLKIT })
	assert.equal(pickApp(listApps({ root, core })).source, 'image', 'empty volume : the image')
	volumeApp(root, '0.2.1')
	let list = listApps({ root, core })
	assert.deepEqual(
		list.map((a) => [a.version, a.source, a.refused]),
		[
			['0.2.1', 'volume', null],
			['0.2.0', 'image', null],
		],
	)
	assert.equal(pickApp(list).version, '0.2.1')
	assert.equal(pickApp(list, { 'volume:0.2.1': true }).version, '0.2.0', 'a failed app is skipped')
	volumeApp(root, '0.2.2', { core: '^2.0.0' })
	volumeApp(root, '0.2.3', { toolkit: '{"other":true}' })
	list = listApps({ root, core })
	assert.deepEqual(
		list.map((a) => [a.version, a.refused]),
		[
			['0.2.3', 'toolkit differs from core'],
			['0.2.2', 'needs core ^2.0.0'],
			['0.2.1', null],
			['0.2.0', null],
		],
	)
	assert.equal(pickApp(list).version, '0.2.1', 'the newest valid one')
	assert.equal(pickApp(list, { 'volume:0.2.1': true }).source, 'image')
	// A folder holding another version than its name : ignored.
	writeFileSync(join(root, 'apps', '0.2.1', 'package.json'), JSON.stringify({ version: '0.2.7', core: '^1.0.0' }))
	assert.equal(pickApp(listApps({ root, core })).source, 'image')
	// The image newer than the volume (the install command was run again) : the image wins.
	const fresh = fakeCore({ image: '0.2.5' })
	volumeApp(fresh, '0.2.4')
	assert.equal(pickApp(listApps({ root: fresh, core })).source, 'image')
})

test('launch : runs the volume app, switches when `current` changes, falls back when the new one dies at start', async () => {
	const root = fakeCore()
	volumeApp(root, '0.2.1')
	const logs = []
	const exits = []
	const l = launch({ root, poll: 100, grace: 3000, log: (line) => logs.push(line), exit: (c) => exits.push(c) })
	try {
		await until(() => started(root).length === 1, 'the first start')
		assert.deepEqual(started(root), [`0.2.1 - ${join(root, 'core')}`], 'the volume app, told where core is')
		// The gateway writes 0.2.2, which dies at start.
		volumeApp(root, '0.2.2', { dies: true })
		await until(() => started(root).length === 3, 'the switch and the fallback')
		assert.deepEqual(
			started(root).map((l) => l.split(' ').slice(0, 2).join(' ')),
			['0.2.1 -', '0.2.2 -', '0.2.1 0.2.2'],
			'0.2.2 died : back to the previous version the volume keeps, told why',
		)
		assert.ok(logs.some((l) => l.event === 'app-exit' && l.version === '0.2.2' && l.early))
		assert.deepEqual(exits, [], 'the launcher itself stays up')
		assert.equal(l.running().version, '0.2.1')
	} finally {
		l.stop()
	}
})

test('launch : the image app exiting ends the launcher (the container restarts)', async () => {
	const root = fakeCore()
	app(root, '0.2.0', { dies: true })
	const exits = []
	const l = launch({ root, poll: 100, grace: 3000, log: () => {}, exit: (c) => exits.push(c) })
	await until(() => exits.length === 1, 'the exit')
	assert.deepEqual(exits, [1])
	l.stop()
})
