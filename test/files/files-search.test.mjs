// GET /api/files/search : what the composer's @ list offers, on a temp /work.

import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { mkdtempSync, mkdirSync, writeFileSync, symlinkSync, rmSync, utimesSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createFiles, SEARCH_VISIT_MAX } from '../../server/files.mjs'
import { createServer } from '../../server/server.mjs'

let root, work, port, server

/**
 * One connection per request (`agent: false`) : the server drops an idle
 * keep-alive socket after 5 s, and a test that builds 20 000 files under load
 * stays silent longer than that, so the next request on the pooled socket got
 * ECONNRESET.
 */
function get(path, headers = { 'sec-fetch-site': 'same-origin' }) {
	return new Promise((resolve, reject) => {
		const req = http.request(
			{ host: '127.0.0.1', port, path, agent: false, headers: { host: `localhost:${port}`, ...headers } },
			(res) => {
				let text = ''
				res.on('data', (d) => (text += d))
				res.on('end', () =>
					resolve({
						status: res.statusCode,
						text,
						body: res.headers['content-type']?.includes('json') ? JSON.parse(text) : null,
					}),
				)
			},
		)
		req.on('error', reject)
		req.end()
	})
}
const search = (q, limit) => get(`/api/files/search?q=${encodeURIComponent(q)}${limit ? `&limit=${limit}` : ''}`)
const paths = (r) => r.body.entries.map((e) => e.path)

/** Writes `rel` under work with mtime `t` (seconds). */
function file(rel, t, text = 'x') {
	writeFileSync(join(work, rel), text)
	utimesSync(join(work, rel), t, t)
}
function dir(rel, t) {
	mkdirSync(join(work, rel), { recursive: true })
	utimesSync(join(work, rel), t, t)
}

before(async () => {
	root = mkdtempSync(join(tmpdir(), 'anim-search-'))
	work = join(root, 'work')
	const outside = join(root, 'outside')
	mkdirSync(outside)
	writeFileSync(join(outside, 'nitrate-secret.txt'), 'SECRET')
	mkdirSync(join(work, 'animations'), { recursive: true })
	mkdirSync(join(work, 'pages'), { recursive: true })
	mkdirSync(join(work, 'node_modules', 'nitro'), { recursive: true })
	mkdirSync(join(work, '.claude', 'nitro'), { recursive: true })
	dir('animations/nitrites-s01-titre', 1000)
	file('animations/nitrites-s01-titre/index.html', 3000)
	file('animations/nitrites-s01-titre/meta.json', 2000)
	dir('animations/ecran-titre', 500)
	file('animations/ecran-titre/index.html', 500)
	dir('pages/réglages-nitro', 4000)
	file('pages/réglages-nitro/index.html', 4000)
	file('Énergie Nitrée.md', 100)
	file('.nitro-hidden.txt', 9999)
	symlinkSync(outside, join(work, 'evil'))
	symlinkSync(join(work, 'animations', 'ecran-titre'), join(work, 'lien-titre'))
	// Writing a file touches its folder : the folders' times last.
	dir('animations/nitrites-s01-titre', 1000)
	dir('animations/ecran-titre', 500)
	dir('pages/réglages-nitro', 4000)
	const noop = { tokenChanged() {}, attach() {}, detach() {}, handle: async () => {} }
	server = createServer({
		tokens: { get: () => null, status: () => ({ state: 'absent' }) },
		chat: noop,
		sessions: async () => [],
		files: createFiles({ work, log: () => {} }),
		terminal: { upgrade: () => false, serve: () => false },
	})
	await new Promise((r) => server.listen(0, '127.0.0.1', r))
	port = server.address().port
})
after(() => {
	server.close()
	rmSync(root, { recursive: true, force: true })
})

test('files search : refuses a foreign Origin, and a GET without the same-origin mark', async () => {
	assert.equal(
		(await get('/api/files/search?q=nitr', { 'sec-fetch-site': 'same-origin', origin: 'http://evil.example' })).status,
		403,
	)
	assert.equal((await get('/api/files/search?q=nitr', {})).status, 403)
	assert.equal((await search('nitr')).status, 200)
})

test('files search : « nitr » : names holding it first, then paths holding it, each most recent first', async () => {
	const r = await search('nitr')
	assert.equal(r.status, 200)
	const got = paths(r)
	// Names holding « nitr », most recent first (accents folded : « Nitrée »).
	assert.deepEqual(got.slice(0, 3), ['pages/réglages-nitro', 'animations/nitrites-s01-titre', 'Énergie Nitrée.md'])
	// Then the paths that hold it only in a parent folder, most recent first.
	assert.deepEqual(got.slice(3), [
		'pages/réglages-nitro/index.html',
		'animations/nitrites-s01-titre/index.html',
		'animations/nitrites-s01-titre/meta.json',
	])
	const anim = r.body.entries[1]
	assert.equal(anim.kind, 'dir')
	assert.equal(anim.size, null)
	assert.equal(anim.mtime, 1_000_000)
	assert.equal(r.body.entries[2].kind, 'file')
	assert.equal(r.body.entries[2].size, 1)
	assert.equal(r.body.truncated, false)
})

test('files search : case- and accent-insensitive, segments in order', async () => {
	assert.deepEqual(paths(await search('ENERGIE')), ['Énergie Nitrée.md'])
	assert.deepEqual(paths(await search('reglages')), ['pages/réglages-nitro', 'pages/réglages-nitro/index.html'])
	assert.deepEqual(paths(await search('anim/nitr/meta')), ['animations/nitrites-s01-titre/meta.json'])
	assert.deepEqual(paths(await search('meta/anim')), [])
})

test('files search : dot entries, node_modules and symlinks out of /work are never offered ; a link inside is', async () => {
	const all = paths(await search('nitr', 50)).join('\n')
	assert.doesNotMatch(all, /node_modules|\.claude|\.nitro|evil|secret/)
	assert.deepEqual(paths(await search('lien')), ['lien-titre', 'lien-titre/index.html'])
})

test('files search : « dir/ » lists that folder, most recent first ; « » lists /work', async () => {
	assert.deepEqual(paths(await search('animations/')), ['animations/nitrites-s01-titre', 'animations/ecran-titre'])
	assert.deepEqual(paths(await search('animations/nitrites-s01-titre/')), [
		'animations/nitrites-s01-titre/index.html',
		'animations/nitrites-s01-titre/meta.json',
	])
	const top = paths(await search(''))
	assert.ok(top.includes('animations') && top.includes('pages') && top.includes('Énergie Nitrée.md'))
	assert.ok(!top.includes('node_modules') && !top.includes('.claude') && !top.includes('evil'))
	assert.equal((await search('../')).status, 403)
	assert.equal((await search('evil/')).status, 403)
	assert.equal((await search('nope/')).status, 404)
	assert.equal((await search('Énergie Nitrée.md/')).status, 400)
})

test('files search : limit : 12 by default, 50 at most', async () => {
	mkdirSync(join(work, 'many'))
	for (let i = 0; i < 60; i++) writeFileSync(join(work, 'many', `clip-${i}.txt`), '')
	assert.equal((await search('clip')).body.entries.length, 12)
	assert.equal((await search('clip', 3)).body.entries.length, 3)
	assert.equal((await search('clip', 500)).body.entries.length, 50)
	rmSync(join(work, 'many'), { recursive: true })
})

test('files search : stops after SEARCH_VISIT_MAX entries and says so', async () => {
	mkdirSync(join(work, 'bulk'))
	try {
		for (let i = 0; i <= SEARCH_VISIT_MAX; i++) writeFileSync(join(work, 'bulk', `f${i}`), '')
		const r = await search('nothing-matches-this')
		assert.equal(r.status, 200)
		assert.equal(r.body.truncated, true)
		assert.deepEqual(r.body.entries, [])
	} finally {
		rmSync(join(work, 'bulk'), { recursive: true, force: true })
	}
	assert.equal((await search('nothing-matches-this')).body.truncated, false)
})

test('files search : a folder ranks before a newer file sharing its name (an animation before its export)', async () => {
	dir('exports', 2_000_000_000)
	file('exports/nitrites-s01-titre.webm', 2_000_000_000)
	try {
		const got = paths(await search('nitrites-s01'))
		assert.ok(
			got.indexOf('animations/nitrites-s01-titre') < got.indexOf('exports/nitrites-s01-titre.webm'),
			got.join(' | '),
		)
	} finally {
		rmSync(join(work, 'exports'), { recursive: true, force: true })
	}
})
