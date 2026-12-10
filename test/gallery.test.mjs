import { test } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, utimesSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { bootstrapGallery, handleGallery, listAnimations, listReferences, pageCsp, previewOrigin, startPreview } from '../server/gallery.mjs'
import { createServer } from '../server/server.mjs'
import { describe, handleMessage } from '../runtime/anim-runtime.js'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const tmp = () => mkdtempSync(join(tmpdir(), 'anim-gallery-'))
const listen = (server, port = 0) => new Promise(r => server.listen(port, '127.0.0.1', () => r(server.address().port)))

function request(port, { method = 'GET', path = '/', headers = {}, body }) {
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

// ── runtime ─────────────────────────────────────────────────────────────

function fakeTimeline() {
	const calls = []
	return { calls, seek: t => calls.push(['seek', t]), pause: () => calls.push(['pause']), play: () => calls.push(['play']) }
}

test('runtime : describe fills defaults and refuses odd values', () => {
	assert.deepEqual(describe({}), { duration: 5, fps: 30, width: 1920, height: 1080, background: 'transparent' })
	assert.deepEqual(describe({ duration: 2, fps: 60, width: 1080, height: 1920, background: '#000' }), { duration: 2, fps: 60, width: 1080, height: 1920, background: '#000' })
	assert.equal(describe({ fps: 23 }).fps, 30, 'only 24, 25, 30, 60')
	assert.equal(describe({ duration: -1 }).duration, 5)
})

test('runtime : seek pauses, seeks (clamped), waits two frames, then returns the bitmap with its id', async () => {
	const timeline = fakeTimeline()
	const order = []
	const bitmap = { kind: 'bitmap' }
	const ctx = {
		timeline,
		info: describe({ duration: 2 }),
		nextFrame: async () => order.push('frame'),
		capture: async () => {
			order.push('capture')
			return bitmap
		},
	}
	const reply = await handleMessage({ type: 'anim:seek', t: 1.5, id: 7 }, ctx)
	assert.deepEqual(reply, { type: 'anim:frame', t: 1.5, id: 7, bitmap })
	assert.deepEqual(timeline.calls, [['pause'], ['seek', 1.5]])
	assert.deepEqual(order, ['frame', 'frame', 'capture'])
	const late = await handleMessage({ type: 'anim:seek', t: 9, id: 8 }, ctx)
	assert.equal(late.t, 2, 'clamped to the duration')
	assert.deepEqual(timeline.calls.at(-1), ['seek', 2])
})

test('runtime : info, play from t, pause, capture failure, unknown messages', async () => {
	const timeline = fakeTimeline()
	const ctx = { timeline, info: describe({ duration: 2, fps: 25 }), params: {}, values: {}, nextFrame: async () => {}, capture: async () => { throw new Error('tainted') } }
	assert.deepEqual(await handleMessage({ type: 'anim:info' }, ctx), { type: 'anim:info', duration: 2, fps: 25, width: 1920, height: 1080, background: 'transparent', params: {}, values: {} })
	assert.equal(await handleMessage({ type: 'anim:play', t: 0 }, ctx), null)
	assert.equal(await handleMessage({ type: 'anim:pause' }, ctx), null)
	assert.deepEqual(timeline.calls, [['seek', 0], ['play'], ['pause']])
	assert.deepEqual(await handleMessage({ type: 'anim:seek', t: 1, id: 3 }, ctx), { type: 'anim:error', t: 1, id: 3, message: 'tainted' })
	assert.equal(await handleMessage({ type: 'other' }, ctx), null)
	assert.equal(await handleMessage(null, ctx), null)
})

// ── /work bootstrap ─────────────────────────────────────────────────────

test('bootstrap : the sample is copied once ; no runtime lands in /work (the preview serves it)', () => {
	const work = tmp()
	bootstrapGallery(work, ROOT)
	assert.ok(existsSync(join(work, 'animations', 'exemple', 'index.html')))
	assert.equal(existsSync(join(work, 'anim-runtime.js')), false)
	writeFileSync(join(work, 'animations', 'exemple', 'index.html'), 'edited by Claude')
	bootstrapGallery(work, ROOT)
	assert.equal(readFileSync(join(work, 'animations', 'exemple', 'index.html'), 'utf8'), 'edited by Claude', 'sample never overwritten')
})

// ── listing ─────────────────────────────────────────────────────────────

test('listAnimations : index.html required, meta.json read, CREDITS.md seen, its <title>, newest first', () => {
	const work = tmp()
	assert.deepEqual(listAnimations(work), [], 'no animations folder yet')
	const make = (name, files, when) => {
		mkdirSync(join(work, 'animations', name), { recursive: true })
		for (const f in files) {
			writeFileSync(join(work, 'animations', name, f), files[f])
			utimesSync(join(work, 'animations', name, f), when, when)
		}
	}
	make('old', { 'index.html': '<canvas>' }, 1000)
	make('new', { 'index.html': '<title>Nitrites &amp;\n  titre</title><canvas>', 'meta.json': '{"duration":3,"fps":60}', 'CREDITS.md': 'x' }, 2000)
	make('broken-meta', { 'index.html': '<canvas>', 'meta.json': '{nope' }, 1500)
	make('no-index', { 'main.js': '' }, 3000)
	make('.hidden', { 'index.html': '' }, 3000)
	const list = listAnimations(work)
	assert.deepEqual(list.map(a => a.name), ['new', 'broken-meta', 'old'])
	assert.deepEqual(list[0], { name: 'new', title: 'Nitrites & titre', mtime: 2_000_000, credits: true, duration: 3, fps: 60 })
	assert.equal(list[2].title, '', 'no <title>')
	assert.equal(list[1].duration, undefined)
	mkdirSync(join(work, 'reference'))
	for (const f of ['b.mp4', 'a.webm', 'notes.txt', '.x.mp4']) writeFileSync(join(work, 'reference', f), '')
	assert.deepEqual(listReferences(work), ['a.webm', 'b.mp4'])
})

// ── page routes ─────────────────────────────────────────────────────────

test('page routes : Origin-checked listing, streamed exports, vendor build', async () => {
	const work = tmp()
	mkdirSync(join(work, 'animations', 'exemple'), { recursive: true })
	writeFileSync(join(work, 'animations', 'exemple', 'index.html'), '<canvas>')
	const server = http.createServer((req, res) => {
		if (!handleGallery(req, res, req.url.split('?')[0], work)) {
			res.writeHead(418)
			res.end()
		}
	})
	const port = await listen(server)
	const own = { host: 'localhost:26300', origin: 'http://localhost:26300' }
	try {
		const ok = await request(port, { path: '/api/animations', headers: { host: 'localhost:26300', 'sec-fetch-site': 'same-origin' } })
		assert.equal(ok.status, 200)
		assert.equal(JSON.parse(ok.text)[0].name, 'exemple')
		assert.equal((await request(port, { path: '/api/animations', headers: { host: 'localhost:26300', origin: 'http://localhost:26301' } })).status, 403, 'the preview origin cannot read the page API')
		assert.equal((await request(port, { path: '/api/animations', headers: { host: 'localhost:26300' } })).status, 403)

		const body = Buffer.alloc(300_000, 7)
		const saved = await request(port, { method: 'POST', path: '/api/exports/exemple.mp4', headers: { ...own, 'content-type': 'video/mp4' }, body })
		assert.equal(saved.status, 200)
		assert.deepEqual(JSON.parse(saved.text), { path: 'exports/exemple.mp4', size: 300_000 })
		assert.deepEqual(readFileSync(join(work, 'exports', 'exemple.mp4')), body)
		assert.deepEqual(readdirSync(join(work, 'exports')), ['exemple.mp4'], 'no .part left behind')
		const again = await request(port, { method: 'POST', path: '/api/exports/exemple.mp4', headers: { ...own, 'content-type': 'video/mp4' }, body: body.subarray(0, 10) })
		assert.deepEqual(JSON.parse(again.text), { path: 'exports/exemple-2.mp4', size: 10 }, 'an earlier export is never overwritten')
		assert.deepEqual(readFileSync(join(work, 'exports', 'exemple.mp4')), body)
		rmSync(join(work, 'exports', 'exemple-2.mp4'))

		const refused = [
			[{ ...own, 'content-type': 'video/mp4' }, '/api/exports/..%2Fevil.mp4', 400],
			[{ ...own, 'content-type': 'video/mp4' }, '/api/exports/x.exe', 400],
			[{ ...own, 'content-type': 'video/mp4' }, '/api/exports/.hidden.mp4', 400],
			[{ ...own, 'content-type': 'text/plain' }, '/api/exports/x.mp4', 415],
			[{ ...own, 'content-type': 'video/mp4' }, '/api/exports/x.webm', 415],
			[{ host: 'localhost:26300', origin: 'http://evil.example', 'content-type': 'video/mp4' }, '/api/exports/x.mp4', 403],
			[{ host: 'localhost:26300', 'content-type': 'video/mp4' }, '/api/exports/x.mp4', 403],
		]
		for (const [headers, path, status] of refused) {
			assert.equal((await request(port, { method: 'POST', path, headers, body: 'x' })).status, status, path)
		}
		assert.equal((await request(port, { path: '/api/exports/x.mp4', headers: own })).status, 405)

		const vendor = await request(port, { path: '/vendor/mediabunny.mjs', headers: { host: 'localhost:26300' } })
		assert.equal(vendor.status, 200)
		assert.match(vendor.headers['content-type'], /javascript/)
		assert.match(vendor.text, /VideoSampleSource/)
		assert.equal((await request(port, { path: '/vendor/mediabunny.mjs', headers: { host: 'evil.example' } })).status, 403)
		assert.equal((await request(port, { path: '/api/token', headers: own })).status, 418, 'other routes fall through')
	} finally {
		server.close()
	}
})

test('page CSP lets the preview origin in as frame and media, following the port block', async () => {
	assert.equal(previewOrigin('localhost:26300'), 'http://localhost:26301')
	assert.equal(previewOrigin('127.0.0.1:27000'), 'http://127.0.0.1:27001')
	assert.match(pageCsp("default-src 'self'", 'localhost:27000'), /frame-src http:\/\/localhost:27001; media-src 'self' http:\/\/localhost:27001$/)
	const server = createServer({ tokens: {}, chat: {}, sessions: async () => [] })
	const port = await listen(server)
	try {
		const page = await request(port, { path: '/', headers: { host: 'localhost:26300' } })
		assert.equal(page.status, 200)
		const csp = page.headers['content-security-policy']
		assert.match(csp, /frame-src http:\/\/localhost:26301/)
		assert.match(csp, /frame-ancestors 'none'/)
		assert.match(page.text, /gallery\.js/)
	} finally {
		server.close()
	}
})

// ── preview origin ──────────────────────────────────────────────────────

test('preview origin : serves /work through Vite, read-only, no /api, no way out of /work', async () => {
	const work = tmp()
	bootstrapGallery(work, ROOT)
	writeFileSync(join(work, '.env'), 'SECRET=1')
	const server = await startPreview({ work, port: 0, host: '127.0.0.1' })
	const port = server.address().port
	const h = { host: 'localhost:26301' }
	try {
		const page = await request(port, { path: '/animations/exemple/', headers: h })
		assert.equal(page.status, 200)
		assert.match(page.text, /<canvas/)
		const csp = page.headers['content-security-policy']
		assert.match(csp, /default-src 'self'/)
		assert.match(csp, /frame-ancestors http:\/\/localhost:26300/)
		assert.doesNotMatch(csp, /26300.*(script|connect)-src|\*/, 'nothing but itself as a source')
		// The runtimes come from the image, not from /work ; a module importing one gets it resolved.
		assert.equal(existsSync(join(work, 'anim-runtime.js')), false)
		const runtime = await request(port, { path: '/anim-runtime.js', headers: h })
		assert.equal(runtime.status, 200)
		assert.match(runtime.text, /anim:seek/)
		const pages = await request(port, { path: '/pages-runtime.js', headers: h })
		assert.equal(pages.status, 200)
		assert.match(pages.text, /pages-runtime/)
		mkdirSync(join(work, 'animations', 'mod'))
		writeFileSync(join(work, 'animations', 'mod', 'main.js'), "import { register } from '/anim-runtime.js'\nexport { register }\n")
		const mod = await request(port, { path: '/animations/mod/main.js', headers: h })
		assert.equal(mod.status, 200)
		assert.match(mod.text, /from "[^"]*anim-runtime\.js"/)
		const resolved = /from "([^"]*anim-runtime\.js)"/.exec(mod.text)[1]
		assert.equal((await request(port, { path: resolved, headers: h })).status, 200, `${resolved} is served`)

		for (const path of ['/../etc/passwd', '/%2e%2e/etc/passwd', '/animations/%2e%2e/%2e%2e/etc/passwd', '/api/token', '/api/animations']) {
			const r = await request(port, { path, headers: h })
			assert.ok(r.status >= 400, `${path} → ${r.status}`)
			assert.doesNotMatch(r.text, /root:/)
		}
		const fs = await request(port, { path: '/@fs/etc/passwd', headers: h })
		assert.ok(fs.status >= 400, `/@fs → ${fs.status}`)
		assert.doesNotMatch(fs.text, /root:/)
		const env = await request(port, { path: '/.env', headers: h })
		assert.doesNotMatch(env.text, /SECRET/)
		assert.equal((await request(port, { method: 'POST', path: '/animations/exemple/', headers: h, body: 'x' })).status, 405)
		assert.equal((await request(port, { path: '/animations/exemple/', headers: { host: 'evil.example:26301' } })).status, 403)
	} finally {
		await new Promise(r => server.close(r))
	}
})
