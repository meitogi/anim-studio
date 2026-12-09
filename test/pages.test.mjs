// Pages : Claude's mini-apps in /work/pages/<name>/, served on the preview
// origin under its CSP, with a file API that writes in the page's own folder
// only. Every refusal is checked twice : its status, and that nothing new
// appeared anywhere in /work.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, symlinkSync, existsSync, utimesSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const work = mkdtempSync(join(tmpdir(), 'anim-pages-'))
process.env.WORK_DIR = work
const { createServer } = await import('../server/server.mjs')
const { startPreview } = await import('../server/gallery.mjs')
const { MAX_PAGE_FILE, bootstrapPages, pagesRuntimeVersion } = await import('../server/pages.mjs')

const listen = server => new Promise(r => server.listen(0, '127.0.0.1', () => r(server.address().port)))

function request(port, { method = 'GET', path, headers = {}, body }) {
	return new Promise((resolve, reject) => {
		const req = http.request({ host: '127.0.0.1', port, method, path, headers }, res => {
			let text = ''
			res.on('data', d => (text += d))
			res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, text }))
		})
		req.on('error', reject)
		req.end(body)
	})
}

const page = (...p) => join(work, 'pages', ...p)
const snapshot = () => JSON.stringify(readdirSync(work, { recursive: true }).sort())

writeFileSync(join(work, 'CLAUDE.md'), 'guide')
mkdirSync(page('notes'), { recursive: true })
writeFileSync(page('notes', 'index.html'), '<!doctype html><title>Mes &amp; notes</title><p>notes</p>')
mkdirSync(page('autre'), { recursive: true })
writeFileSync(page('autre', 'index.html'), '<p>sans titre</p>')
utimesSync(page('autre', 'index.html'), new Date(1000), new Date(1000))
mkdirSync(join(work, 'secret'))
symlinkSync(join(work, 'secret'), page('notes', 'lien'))
symlinkSync(join(work, 'CLAUDE.md'), page('notes', 'guide.md'))
symlinkSync(join(work, 'secret'), page('piege'))
const outside = mkdtempSync(join(tmpdir(), 'anim-pages-outside-'))
writeFileSync(join(outside, 'x.txt'), 'outside')
symlinkSync(outside, join(work, 'dehors'))

const preview = await startPreview({ work, port: 0, host: '127.0.0.1' })
const port = preview.address().port
const host = `127.0.0.1:${port}`
const own = { host, origin: `http://${host}` }
test.after(() => preview.close())

test('a page is served on the preview origin, under its CSP : no connection out, no form submission, framed by the page only', async () => {
	const r = await request(port, { path: '/pages/notes/', headers: { host } })
	assert.equal(r.status, 200)
	assert.match(r.text, /<p>notes<\/p>/)
	const csp = r.headers['content-security-policy']
	assert.match(csp, /connect-src 'self';/, 'fetch("https://example.com") from the page is refused by this directive')
	assert.match(csp, /default-src 'self';/)
	assert.match(csp, /form-action 'none'/)
	assert.match(csp, /frame-ancestors http:\/\/127\.0\.0\.1:\d+;/)
	assert.doesNotMatch(csp, /https?:\/\/(?!127\.0\.0\.1)/, 'no other host in the policy')
	for (const path of ['/pages/../CLAUDE.md', '/pages/%2e%2e/CLAUDE.md', '/pages/notes/%2e%2e/%2e%2e/CLAUDE.md']) {
		const t = await request(port, { path, headers: { host } })
		assert.equal(t.status, 404, path)
		assert.doesNotMatch(t.text, /guide/, path)
	}
})

test('file API : writes, reads, lists and deletes inside the page folder, temp file then rename', async () => {
	const body = JSON.stringify({ notes: ['a', 'b'] })
	let r = await request(port, { method: 'PUT', path: '/_pages/notes/files/data/notes.json', headers: own, body })
	assert.equal(r.status, 200, r.text)
	assert.deepEqual(JSON.parse(r.text), { path: 'data/notes.json', size: body.length })
	assert.equal(readFileSync(page('notes', 'data', 'notes.json'), 'utf8'), body)
	assert.deepEqual(readdirSync(page('notes', 'data')), ['notes.json'], 'no temp file left')

	// A same-origin GET : browsers send no Origin, but mark it same-origin.
	r = await request(port, { path: '/_pages/notes/files/data/notes.json', headers: { host, 'sec-fetch-site': 'same-origin' } })
	assert.equal(r.status, 200)
	assert.equal(r.text, body)
	assert.equal(r.headers['content-type'], 'application/octet-stream')
	assert.match(r.headers['content-security-policy'], /sandbox/)

	r = await request(port, { path: '/_pages/notes/files/', headers: own })
	const listing = JSON.parse(r.text)
	assert.equal(listing.dir, '')
	assert.deepEqual(listing.entries.map(e => `${e.kind}:${e.name}`), ['dir:data', 'file:index.html'], 'links are left out')

	r = await request(port, { method: 'PUT', path: '/_pages/notes/files/data/notes.json', headers: own, body: '[]' })
	assert.equal(readFileSync(page('notes', 'data', 'notes.json'), 'utf8'), '[]', 'replaced')

	r = await request(port, { method: 'DELETE', path: '/_pages/notes/files/data', headers: own })
	assert.equal(r.status, 200)
	assert.equal(existsSync(page('notes', 'data')), false)
})

test('file API : refuses climbing, absolute paths, links, another page, cross-origin and too large — and writes nothing', async () => {
	const before = snapshot()
	const secret = () => readdirSync(join(work, 'secret'))
	const cases = [
		['../ out of the folder', 'PUT', '/_pages/notes/files/../escape.txt', own, 400],
		['encoded ../', 'PUT', '/_pages/notes/files/%2e%2e%2fescape.txt', own, 400],
		['into another page via ..', 'PUT', '/_pages/notes/files/..%2Fautre%2Fx.txt', own, 400],
		['into another page via ../..', 'PUT', '/_pages/notes/files/../../pages/autre/x.txt', own, 400],
		['absolute', 'PUT', '/_pages/notes/files/%2Fetc%2Fx.txt', own, 400],
		['absolute (double slash)', 'PUT', '/_pages/notes/files//tmp/x.txt', own, 400],
		['backslash', 'PUT', '/_pages/notes/files/..%5Cx.txt', own, 400],
		['page name ..', 'PUT', '/_pages/%2e%2e/files/x.txt', own, 400],
		['page name hidden', 'PUT', '/_pages/.anim-studio/files/x.txt', own, 400],
		['through a folder link', 'PUT', '/_pages/notes/files/lien/x.txt', own, 403],
		['onto a file link', 'PUT', '/_pages/notes/files/guide.md', own, 403],
		['delete a link', 'DELETE', '/_pages/notes/files/guide.md', own, 403],
		['read through a link', 'GET', '/_pages/notes/files/guide.md', own, 403],
		['a page folder that is a link', 'PUT', '/_pages/piege/files/x.txt', own, 404],
		['a page that does not exist', 'PUT', '/_pages/nouvelle/files/x.txt', own, 404],
		['the folder itself', 'DELETE', '/_pages/notes/files/', own, 400],
		['cross-origin (the studio page)', 'PUT', '/_pages/notes/files/x.txt', { host, origin: `http://127.0.0.1:${port - 1}` }, 403],
		['cross-origin (a site)', 'PUT', '/_pages/notes/files/x.txt', { host, origin: 'https://example.com' }, 403],
		['no Origin', 'PUT', '/_pages/notes/files/x.txt', { host }, 403],
		['GET without Origin nor same-origin mark', 'GET', '/_pages/notes/files/index.html', { host }, 403],
		['GET cross-site', 'GET', '/_pages/notes/files/index.html', { host, 'sec-fetch-site': 'cross-site' }, 403],
		['rebinding host', 'PUT', '/_pages/notes/files/x.txt', { host: `evil.example:${port}`, origin: `http://evil.example:${port}` }, 403],
		['too large', 'PUT', '/_pages/notes/files/x.txt', { ...own, 'content-length': String(MAX_PAGE_FILE + 1) }, 413],
		['writing /work', 'PUT', '/_pages/notes/work/x.txt', own, 405],
		['work : ../', 'GET', '/_pages/notes/work/../etc/passwd', own, 400],
		['work : a link out of /work', 'GET', '/_pages/notes/work/dehors/x.txt', own, 403],
		['POST', 'POST', '/_pages/notes/files/x.txt', own, 405],
	]
	for (const [label, method, path, headers, status] of cases) {
		const r = await request(port, { method, path, headers, body: method === 'PUT' || method === 'POST' ? 'x' : undefined }).catch(e => ({ status: e.code, text: label }))
		assert.equal(r.status, status, `${label} : ${r.text}`)
		assert.doesNotMatch(r.text, /guide|outside/, `${label} : nothing read`)
	}
	assert.equal(snapshot(), before, 'nothing appeared or vanished in /work')
	assert.deepEqual(secret(), [])
	assert.deepEqual(readdirSync(outside), ['x.txt'])
	assert.equal(readFileSync(join(work, 'CLAUDE.md'), 'utf8'), 'guide')
})

test('file API : reads all of /work, read-only (a file, a folder listing)', async () => {
	let r = await request(port, { path: '/_pages/notes/work/CLAUDE.md', headers: own })
	assert.equal(r.status, 200)
	assert.equal(r.text, 'guide')
	r = await request(port, { path: '/_pages/notes/work/', headers: own })
	const names = JSON.parse(r.text).entries.map(e => e.name)
	assert.ok(names.includes('CLAUDE.md') && names.includes('pages'), names.join())
	assert.ok(!names.includes('dehors'), 'links left out')
})

test('GET /api/pages : name, title from <title>, date ; newest first ; Origin-checked', async () => {
	const server = createServer({ tokens: {}, chat: {}, sessions: async () => [] })
	const p = await listen(server)
	try {
		const studio = { host: '127.0.0.1:26300', origin: 'http://127.0.0.1:26300' }
		const r = await request(p, { path: '/api/pages', headers: studio })
		assert.equal(r.status, 200)
		const list = JSON.parse(r.text)
		assert.deepEqual(list.map(x => [x.name, x.title]), [['notes', 'Mes & notes'], ['autre', 'autre']])
		assert.ok(list[0].mtime > list[1].mtime)
		assert.equal((await request(p, { path: '/api/pages', headers: { ...studio, origin: 'http://127.0.0.1:26301' } })).status, 403)
		assert.equal((await request(p, { method: 'POST', path: '/api/pages', headers: studio })).status, 405)
	} finally {
		server.close()
	}
})

test('pages-runtime.js : copied into /work when absent or older, never downgraded', () => {
	const w = mkdtempSync(join(tmpdir(), 'anim-pages-boot-'))
	const t = mkdtempSync(join(tmpdir(), 'anim-pages-tpl-'))
	writeFileSync(join(t, 'pages-runtime.js'), '// pages-runtime 2\nnew')
	bootstrapPages(w, t)
	assert.equal(readFileSync(join(w, 'pages-runtime.js'), 'utf8'), '// pages-runtime 2\nnew')
	writeFileSync(join(w, 'pages-runtime.js'), '// pages-runtime 3\nnewer')
	bootstrapPages(w, t)
	assert.equal(pagesRuntimeVersion(readFileSync(join(w, 'pages-runtime.js'), 'utf8')), 3)
	writeFileSync(join(w, 'pages-runtime.js'), '// pages-runtime 1\nold')
	bootstrapPages(w, t)
	assert.equal(pagesRuntimeVersion(readFileSync(join(w, 'pages-runtime.js'), 'utf8')), 2)
	assert.equal(pagesRuntimeVersion(readFileSync(new URL('../template/pages-runtime.js', import.meta.url), 'utf8')) > 0, true, 'the shipped runtime has a version line')
})

test('pages-runtime.js against the real preview server : own folder read/write/list/delete, /work read, the two studio messages, the studio calls', async () => {
	// What the browser gives a page at /pages/notes/ : its location, fetch with
	// its Origin on writes and the same-origin mark on reads, and its parent.
	const base = `http://${host}`
	const posted = []
	globalThis.location = new URL(`${base}/pages/notes/`)
	globalThis.parent = { postMessage: (data, target) => posted.push([data, target]) }
	const realFetch = globalThis.fetch
	globalThis.fetch = (url, init = {}) => {
		const method = init.method || 'GET'
		const headers = method === 'GET' ? { 'sec-fetch-site': 'same-origin' } : { origin: base }
		return realFetch(new URL(url, base), { ...init, headers })
	}
	try {
		const rt = await import('../template/pages-runtime.js')
		assert.equal(rt.pageName, 'notes')
		await rt.writeFile('sous dossier/état.json', { a: [1, 2] })
		assert.deepEqual(JSON.parse(readFileSync(page('notes', 'sous dossier', 'état.json'), 'utf8')), { a: [1, 2] })
		assert.deepEqual(await rt.readFile('sous dossier/état.json', 'json'), { a: [1, 2] })
		await rt.writeFile('brut.txt', 'texte')
		assert.equal(await rt.readFile('brut.txt'), 'texte')
		assert.deepEqual((await rt.listFiles('sous dossier')).entries.map(e => e.name), ['état.json'])
		await rt.deleteFile('sous dossier')
		await rt.deleteFile('brut.txt')
		assert.equal(existsSync(page('notes', 'sous dossier')), false)
		assert.equal(await rt.readWork('CLAUDE.md'), 'guide')
		assert.ok((await rt.listWork()).entries.some(e => e.name === 'pages'))
		// fetch resolves the ../ itself : the URL leaves /files/ and matches no route.
		await assert.rejects(rt.writeFile('../autre/x.txt', 'x'), /40\d/)
		assert.equal(existsSync(page('autre', 'x.txt')), false)
		await assert.rejects(rt.readWork('../etc/passwd'), /40\d/)
		rt.openAnimation('nitrites')
		rt.insertInPrompt('Bonjour')
		const studio = `http://127.0.0.1:${port - 1}`
		assert.deepEqual(posted, [
			[{ type: 'pages:open-animation', name: 'nitrites' }, studio],
			[{ type: 'pages:insert', text: 'Bonjour' }, studio],
		])

		// pages-runtime 2 : calls answered by the studio page (web/page-bridge.js).
		posted.length = 0
		const listening = []
		globalThis.addEventListener = (type, fn) => listening.push([type, fn])
		const list = rt.listAnimations()
		const save = rt.writeWork('notes/a.json', { a: 1 }, { overwrite: true })
		assert.deepEqual(listening.map(l => l[0]), ['message'], 'one listener, added on the first call')
		const onMessage = listening[0][1]
		assert.deepEqual(posted, [
			[{ type: 'pages:call', id: 1, fn: 'listAnimations', args: [] }, studio],
			[{ type: 'pages:call', id: 2, fn: 'writeWork', args: ['notes/a.json', '{\n\t"a": 1\n}', { overwrite: true }] }, studio],
		])
		// Only the studio, on its origin, settles a call.
		onMessage({ source: {}, origin: studio, data: { type: 'pages:result', id: 1, ok: true, value: ['faux'] } })
		onMessage({ source: globalThis.parent, origin: base, data: { type: 'pages:result', id: 1, ok: true, value: ['faux'] } })
		onMessage({ source: globalThis.parent, origin: studio, data: { type: 'pages:result', id: 2, ok: false, error: 'La personne a annulé.' } })
		onMessage({ source: globalThis.parent, origin: studio, data: { type: 'pages:result', id: 1, ok: true, value: [{ name: 'intro' }] } })
		assert.deepEqual(await list, [{ name: 'intro' }])
		await assert.rejects(save, /La personne a annulé/)
		rt.startSession('Crée la séquence 2')
		assert.deepEqual(posted.at(-1), [{ type: 'pages:call', id: 3, fn: 'startSession', args: ['Crée la séquence 2', {}] }, studio])
		// Opened alone (not in the studio), a call fails at once instead of waiting forever.
		globalThis.parent = globalThis
		await assert.rejects(rt.listPages(), /pas ouverte dans anim-studio/)
	} finally {
		globalThis.fetch = realFetch
		delete globalThis.location
		delete globalThis.parent
		delete globalThis.addEventListener
	}
})
