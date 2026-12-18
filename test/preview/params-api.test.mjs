// PUT /api/animations/<name>/params : the Réglages tab's save, through the
// real page server. Origin-checked, JSON only, size-capped, one safe folder
// name, and it writes animations/<name>/params.json and nothing else. The
// preview origin then serves that file to the animation as it is.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import {
	mkdtempSync,
	mkdirSync,
	writeFileSync,
	readFileSync,
	readdirSync,
	symlinkSync,
	lstatSync,
	unlinkSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// WORK_DIR is read when the server modules load.
const work = mkdtempSync(join(tmpdir(), 'anim-params-'))
process.env.WORK_DIR = work
const { createServer } = await import('../../server/server.mjs')
const { startPreview } = await import('../../server/gallery.mjs')
const { MAX_PARAMS } = await import('../../server/params.mjs')

const listen = (server) => new Promise((r) => server.listen(0, '127.0.0.1', () => r(server.address().port)))

function request(port, { method = 'PUT', path, headers = {}, body }) {
	return new Promise((resolve, reject) => {
		const req = http.request({ host: '127.0.0.1', port, method, path, headers }, (res) => {
			let text = ''
			res.on('data', (d) => (text += d))
			res.on('end', () => resolve({ status: res.statusCode, text }))
		})
		req.on('error', reject)
		req.end(body)
	})
}

const own = { host: '127.0.0.1:26300', origin: 'http://127.0.0.1:26300', 'content-type': 'application/json' }
const anim = (name) => join(work, 'animations', name)
const tree = (dir) => readdirSync(dir).sort()

mkdirSync(anim('titre'), { recursive: true })
writeFileSync(join(anim('titre'), 'index.html'), '<canvas>')
mkdirSync(join(work, 'secret'))
symlinkSync(join(work, 'secret'), anim('lien'))

test('params API : saves the values as sent, in params.json only, and replaces them on the next save', async () => {
	const server = createServer({ tokens: {}, chat: {}, sessions: async () => [] })
	const port = await listen(server)
	try {
		const values = { titre: 'Sel', taille: 120, point: false, couleur: '#ff0000', zero: 0 }
		const r = await request(port, { path: '/api/animations/titre/params', headers: own, body: JSON.stringify(values) })
		assert.equal(r.status, 200, r.text)
		assert.deepEqual(JSON.parse(r.text), { path: 'animations/titre/params.json' })
		assert.deepEqual(JSON.parse(readFileSync(join(anim('titre'), 'params.json'), 'utf8')), values)
		assert.deepEqual(tree(anim('titre')), ['index.html', 'params.json'], 'no temp file left, nothing else written')

		await request(port, { path: '/api/animations/titre/params', headers: own, body: '{"titre":"Gras"}' })
		assert.deepEqual(JSON.parse(readFileSync(join(anim('titre'), 'params.json'), 'utf8')), { titre: 'Gras' })

		// A params.json that is a link is replaced, never written through.
		writeFileSync(join(work, 'CLAUDE.md'), 'guide')
		const target = join(anim('titre'), 'params.json')
		unlinkSync(target)
		symlinkSync(join(work, 'CLAUDE.md'), target)
		assert.equal(
			(await request(port, { path: '/api/animations/titre/params', headers: own, body: '{"a":1}' })).status,
			200,
		)
		assert.equal(readFileSync(join(work, 'CLAUDE.md'), 'utf8'), 'guide')
		assert.equal(lstatSync(target).isSymbolicLink(), false)
	} finally {
		server.close()
	}
})

test('params API : refuses a foreign or missing Origin, other methods, bad names, non-JSON, non-scalars, too large', async () => {
	const server = createServer({ tokens: {}, chat: {}, sessions: async () => [] })
	const port = await listen(server)
	const before = JSON.stringify(readdirSync(work, { recursive: true }).sort())
	try {
		const ok = '{"a":1}'
		const refused = [
			[
				'foreign origin',
				{ path: '/api/animations/titre/params', headers: { ...own, origin: 'http://127.0.0.1:26301' }, body: ok },
				403,
			],
			[
				'no origin',
				{
					path: '/api/animations/titre/params',
					headers: { host: own.host, 'content-type': 'application/json' },
					body: ok,
				},
				403,
			],
			[
				'rebinding host',
				{
					path: '/api/animations/titre/params',
					headers: { ...own, host: 'evil.example:26300', origin: 'http://evil.example:26300' },
					body: ok,
				},
				403,
			],
			['GET', { method: 'GET', path: '/api/animations/titre/params', headers: own }, 405],
			['POST', { method: 'POST', path: '/api/animations/titre/params', headers: own, body: ok }, 405],
			['..', { path: '/api/animations/../params', headers: own, body: ok }, 400],
			['encoded ..', { path: '/api/animations/%2e%2e/params', headers: own, body: ok }, 400],
			['encoded /', { path: '/api/animations/titre%2F..%2F..%2Fsecret/params', headers: own, body: ok }, 400],
			['encoded backslash', { path: '/api/animations/a%5Cb/params', headers: own, body: ok }, 400],
			['broken escape', { path: '/api/animations/%E0%A4%A/params', headers: own, body: ok }, 400],
			['nested path', { path: '/api/animations/titre/x/params', headers: own, body: ok }, 404],
			['missing animation', { path: '/api/animations/absente/params', headers: own, body: ok }, 404],
			['animation that is a link', { path: '/api/animations/lien/params', headers: own, body: ok }, 404],
			[
				'text body',
				{ path: '/api/animations/titre/params', headers: { ...own, 'content-type': 'text/plain' }, body: ok },
				415,
			],
			['broken JSON', { path: '/api/animations/titre/params', headers: own, body: '{"a":' }, 400],
			['array', { path: '/api/animations/titre/params', headers: own, body: '[1]' }, 400],
			['nested object', { path: '/api/animations/titre/params', headers: own, body: '{"a":{"b":1}}' }, 400],
			['null value', { path: '/api/animations/titre/params', headers: own, body: '{"a":null}' }, 400],
			[
				'too large',
				{ path: '/api/animations/titre/params', headers: own, body: JSON.stringify({ a: 'x'.repeat(MAX_PARAMS) }) },
				413,
			],
		]
		for (const [label, req, status] of refused) {
			const r = await request(port, req)
			assert.equal(r.status, status, `${label} → ${r.status} ${r.text}`)
		}
		assert.equal(JSON.stringify(readdirSync(work, { recursive: true }).sort()), before, 'nothing written anywhere')
		assert.deepEqual(readdirSync(join(work, 'secret')), [])
	} finally {
		server.close()
	}
})

test('preview origin : serves params.json to the animation as it is', async () => {
	writeFileSync(join(anim('titre'), 'params.json'), '{\n\t"titre": "Sel"\n}\n')
	const server = await startPreview({ work, port: 0, host: '127.0.0.1' })
	try {
		const r = await request(server.address().port, {
			method: 'GET',
			path: '/animations/titre/params.json',
			headers: { host: '127.0.0.1:26301' },
		})
		assert.equal(r.status, 200)
		assert.deepEqual(JSON.parse(r.text), { titre: 'Sel' })
	} finally {
		await new Promise((r) => server.close(r))
	}
})
