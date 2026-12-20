// Paramètres › Stockage's API (server/packs.mjs) : the list with size, last
// use, the animations that import each pack and the « Libérer » proposal ;
// removal ; the preview's last-use stamp ; a page refused the DELETE ; the
// page's origin never serving the store.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { existsSync, lstatSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { PROPOSE_AFTER, STAMPS, animationsUsing, createPacks, diskSize, fixedParts } from '../../server/packs.mjs'
import { createServer } from '../../server/server.mjs'
import { pageRefusal } from '../../server/page-guard.mjs'
import { readRecord } from '../../runtime/packs.mjs'
import { fakePack, tmp, writeTree } from './store.mjs'

const NOW = Date.parse('2026-12-18T12:00:00Z')
const daysAgo = (n) => new Date(NOW - n * 24 * 3600 * 1000).toISOString()
const CATALOGUE = { rapier: { label: 'Physique Rapier' }, dotlottie: { label: 'dotLottie' }, rive: { label: 'Rive' } }

/** A store with an old heavy pack, an old light one and a recent heavy one ; animation `des` imports rapier. */
function setup() {
	const root = tmp()
	const store = join(root, 'packs')
	const work = join(root, 'work')
	fakePack(store, 'rapier', {
		packages: { '@dimforge/rapier3d-compat': '0.21.0' },
		size: 27_100_000,
		installedAt: daysAgo(60),
		lastUse: daysAgo(41),
	})
	fakePack(store, 'rive', {
		packages: { '@rive-app/canvas': '2.61.0' },
		size: 6_700_000,
		installedAt: daysAgo(90),
		lastUse: daysAgo(90),
	})
	fakePack(store, 'dotlottie', {
		packages: { '@lottiefiles/dotlottie-web': '0.84.0' },
		size: 25_600_000,
		installedAt: daysAgo(2),
	})
	writeTree(store, { '.rive-123/package.json': '{}' })
	writeTree(work, {
		'animations/des/main.js': "import RAPIER from '@dimforge/rapier3d-compat'\n",
		'animations/des/node_modules/@rive-app/canvas/x.js': "import '@rive-app/canvas'\n",
		'animations/autre/index.html': '<script type="module">import { gsap } from "gsap"</script>',
		'animations/lottie/index.html':
			'<script type="module">import wasm from \'@lottiefiles/dotlottie-web/dotlottie-player.wasm?url\'</script>',
	})
	return { store, work, packs: createPacks({ store, work, catalogue: CATALOGUE, now: () => NOW }) }
}

test('list : a pack unused 30 days and over 20 MB comes first, flagged ; size, last use and importers carried', () => {
	const { packs } = setup()
	const list = packs.list()
	assert.deepEqual(
		list.map((p) => [p.name, p.label, p.propose, p.size, p.usedBy]),
		[
			['rapier', 'Physique Rapier', true, 27_100_000, ['des']],
			['dotlottie', 'dotLottie', false, 25_600_000, ['lottie']],
			['rive', 'Rive', false, 6_700_000, []],
		],
	)
	assert.equal(list[0].lastUse, daysAgo(41))
	assert.equal(list[0].installedAt, daysAgo(60))
	assert.deepEqual(list[0].packages, { '@dimforge/rapier3d-compat': '0.21.0' })
	assert.equal(PROPOSE_AFTER, 30 * 24 * 3600 * 1000)
})

test('animationsUsing : imports in the animation’s sources only, not its node_modules', () => {
	const { work } = setup()
	assert.deepEqual(animationsUsing(work, { rive: { packages: { '@rive-app/canvas': '2.61.0' } } }), { rive: [] })
	assert.deepEqual(animationsUsing(work, { x: { packages: { gsap: '1.0.0' } } }), { x: ['autre'] })
	assert.deepEqual(animationsUsing(join(work, 'absent'), { x: { packages: { gsap: '1' } } }), { x: [] })
})

test('used : stamps the last use at most once a minute per pack, in the store’s stamps file', () => {
	const root = tmp()
	const store = join(root, 'packs')
	fakePack(store, 'rapier', { installedAt: daysAgo(41) })
	let t = NOW
	const packs = createPacks({ store, work: root, catalogue: CATALOGUE, now: () => t })
	const stamp = () => JSON.parse(readFileSync(join(store, STAMPS), 'utf8')).rapier
	packs.used('rapier')
	assert.equal(stamp(), new Date(NOW).toISOString())
	t += 30_000
	packs.used('rapier')
	assert.equal(stamp(), new Date(NOW).toISOString())
	t += 60_000
	packs.used('rapier')
	assert.equal(stamp(), new Date(t).toISOString())
	assert.equal(packs.list()[0].lastUse, new Date(t).toISOString(), 'the list takes the newest date')
	assert.equal(readRecord(store, 'rapier').installedAt, daysAgo(41), 'the record itself is not rewritten')
	packs.used('absent')
	assert.deepEqual(readdirSync(store).sort(), [STAMPS, 'rapier'])
})

test('links Claude leaves in the store never make the server read or write elsewhere', () => {
	const root = tmp()
	const store = join(root, 'packs')
	const victim = join(root, 'victim.json')
	writeFileSync(victim, '{"name":"rapier","secret":"untouched"}')
	fakePack(store, 'rapier', { installedAt: daysAgo(41) })
	let t = NOW
	const packs = createPacks({ store, work: root, catalogue: CATALOGUE, now: () => t })
	// The temp name, then the stamps file itself, as links to another file.
	symlinkSync(victim, join(store, `${STAMPS}.tmp`))
	packs.used('rapier')
	assert.equal(readFileSync(victim, 'utf8'), '{"name":"rapier","secret":"untouched"}')
	assert.equal(lstatSync(join(store, STAMPS)).isFile(), true)
	rmSync(join(store, STAMPS))
	symlinkSync(victim, join(store, STAMPS))
	t += 120_000
	packs.used('rapier')
	assert.equal(readFileSync(victim, 'utf8'), '{"name":"rapier","secret":"untouched"}')
	assert.equal(lstatSync(join(store, STAMPS)).isSymbolicLink(), false, 'the link was replaced, not followed')
	// A record that is a link, a pack folder that is a link : not packs.
	rmSync(join(store, 'rapier', 'pack.json'))
	symlinkSync(victim, join(store, 'rapier', 'pack.json'))
	assert.equal(readRecord(store, 'rapier'), null)
	fakePack(root, 'elsewhere')
	symlinkSync(join(root, 'elsewhere'), join(store, 'elsewhere'))
	assert.equal(readRecord(store, 'elsewhere'), null)
	assert.deepEqual(packs.list(), [])
})

test('fixed parts : sizes on disk, links not followed, a part with no path left out, measured once', async () => {
	const root = tmp()
	writeTree(root, {
		'app/server/a.mjs': 'x'.repeat(100),
		'app/web/b.css': 'y'.repeat(50),
		'app/package.json': '{}',
		'node_modules/sdk/c.js': 'z'.repeat(1000),
		'toolkit/gsap/d.js': 'w'.repeat(300),
		'lib/libavcodec.so.63.1': 'v'.repeat(70),
		'lib/libother.so': 'u'.repeat(9999),
		'bin/ffmpeg': 't'.repeat(20),
	})
	writeFileSync(join(root, 'big'), 'B'.repeat(5000))
	symlinkSync(join(root, 'big'), join(root, 'toolkit', 'link-to-big'))
	symlinkSync(join(root, 'lib', 'libavcodec.so.63.1'), join(root, 'lib', 'libavcodec.so'))
	assert.equal(await diskSize(join(root, 'toolkit')), 300, 'the link is not followed')
	assert.equal(await diskSize(join(root, 'nowhere')), null)
	const parts = fixedParts({
		root: join(root, 'app'),
		version: '0.2.0',
		coreDir: join(root, 'core'),
		toolkit: join(root, 'toolkit'),
	})
	assert.deepEqual(
		parts.map((p) => [p.name, p.label]),
		[
			['app', 'anim-studio 0.2.0'],
			['claude-code', 'Claude Code'],
			['toolkit', 'Boîte à outils'],
			['ffmpeg', 'ffmpeg'],
		],
	)
	parts[3].parts = [
		{ path: join(root, 'bin'), match: /^ff(mpeg|probe)$/ },
		{ path: join(root, 'lib'), match: /^lib(av|sw|postproc)/ },
	]
	parts.push({ name: 'gone', label: 'Gone', what: '', parts: [{ path: join(root, 'nowhere') }] })
	const packs = createPacks({ store: join(root, 'packs'), work: root, catalogue: CATALOGUE, fixed: parts })
	const sizes = await packs.fixedSizes()
	assert.deepEqual(
		sizes.map((f) => [f.name, f.size]),
		[
			['app', 152],
			['claude-code', 1000],
			['toolkit', 300],
			['ffmpeg', 90],
		],
	)
	assert.equal(sizes[1].from, join(root, 'node_modules'))
	assert.equal(packs.fixedSizes(), packs.fixedSizes(), 'one measure per server')
})

/** The studio's server with this store ; `call(method, path, headers)` → { status, body }. */
async function studio() {
	const { store, work, packs } = setup()
	const server = createServer({ tokens: {}, chat: {}, sessions: async () => [], work, packs })
	await new Promise((r) => server.listen(0, '127.0.0.1', r))
	const port = server.address().port
	const call = (method, path, headers = {}) =>
		new Promise((resolve, reject) => {
			const req = http.request(
				{
					host: '127.0.0.1',
					port,
					method,
					path,
					headers: { host: `127.0.0.1:${port}`, origin: `http://127.0.0.1:${port}`, ...headers },
				},
				(res) => {
					let text = ''
					res.on('data', (d) => (text += d))
					res.on('end', () => resolve({ status: res.statusCode, body: text.startsWith('{') ? JSON.parse(text) : text }))
				},
			)
			req.on('error', reject)
			req.end()
		})
	return { store, call, close: () => new Promise((r) => server.close(r)) }
}

test('GET and DELETE /api/packs : removing frees the folder and names the animations that import it', async () => {
	const s = await studio()
	try {
		const list = await s.call('GET', '/api/packs')
		assert.equal(list.status, 200)
		assert.deepEqual(list.body.fixed, [], 'no fixed part given : none measured')
		assert.deepEqual(
			list.body.packs.map((p) => p.name),
			['rapier', 'dotlottie', 'rive'],
		)
		const gone = await s.call('DELETE', '/api/packs/rapier')
		assert.equal(gone.status, 200)
		assert.deepEqual(gone.body, { removed: 'rapier', size: 27_100_000, usedBy: ['des'] })
		assert.equal(existsSync(join(s.store, 'rapier')), false)
		assert.equal((await s.call('DELETE', '/api/packs/rapier')).status, 404)
		assert.equal((await s.call('DELETE', '/api/packs/..')).status, 404)
		assert.equal((await s.call('DELETE', '/api/packs/.rive-123')).status, 404, 'an install in progress is not a pack')
		assert.equal(existsSync(join(s.store, '.rive-123')), true)
		// Another origin is refused a write.
		assert.equal((await s.call('DELETE', '/api/packs/rive', { origin: 'http://evil.test' })).status, 403)
		assert.equal(existsSync(join(s.store, 'rive')), true)
	} finally {
		await s.close()
	}
})

test('a page (X-Anim-Page) reads the list but cannot remove a pack', async () => {
	const req = (method, url) => ({ method, url, headers: { 'x-anim-page': 'p' } })
	assert.equal(await pageRefusal(req('GET', '/api/packs'), '/api/packs', '/work'), '')
	assert.notEqual(await pageRefusal(req('DELETE', '/api/packs/rapier'), '/api/packs/rapier', '/work'), '')
})

test('the page’s origin never serves the store', async () => {
	const s = await studio()
	try {
		for (const path of [`/@fs${s.store}/rapier/pack.json`, '/packs/rapier/pack.json', '/node_modules/.vite/deps/x.js'])
			assert.equal((await s.call('GET', path)).status, 404, path)
	} finally {
		await s.close()
	}
})
