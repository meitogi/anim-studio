// The page's own places (web/router.js) answer the page itself, with the
// page's headers ; every other path is unchanged.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { createServer } from '../../server/server.mjs'

const listen = (server) =>
	new Promise((r) => server.listen(0, '127.0.0.1', () => r(server.address().port))).finally(() => server.unref())

function get(port, path, { method = 'GET', host = 'localhost:26300' } = {}) {
	return new Promise((resolve, reject) => {
		const req = http.request({ host: '127.0.0.1', port, method, path, headers: { host } }, (res) => {
			let text = ''
			res.on('data', (d) => (text += d))
			res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, text }))
		})
		req.on('error', reject)
		req.end()
	})
}

test('routes : each place answers index.html with the same headers as /', async () => {
	const server = createServer({ tokens: {}, chat: {}, sessions: async () => [] })
	const port = await listen(server)
	try {
		const root = await get(port, '/')
		assert.equal(root.status, 200)
		const places = [
			'/galerie',
			'/galerie/',
			'/animation/logo-anime',
			'/animation/logo%20anim%C3%A9?grand',
			'/animation',
			'/page/notes',
			'/pages',
			'/skills',
			'/fichiers',
			'/fichiers/',
			'/fichiers/animations/a-1/',
			'/fichiers/animations/a-1/index.html',
			'/fichiers/memory/?racine=claude',
			'/editeur/CLAUDE.md?racine=claude',
			'/editeur/projects/nitrites/CLAUDE.md',
			'/videos',
			'/videos/nitrites',
			'/terminal?session=11111111-1111-4111-8111-111111111111',
			'/session/11111111-1111-4111-8111-111111111111',
		]
		for (const path of places) {
			const page = await get(port, path)
			assert.equal(page.status, 200, path)
			assert.equal(page.text, root.text, `${path} : the page`)
			for (const h of [
				'content-type',
				'content-security-policy',
				'x-content-type-options',
				'referrer-policy',
				'cache-control',
			])
				assert.equal(page.headers[h], root.headers[h], `${path} : ${h}`)
		}
		// Everything else as before.
		for (const path of [
			'/galeries',
			'/animation/a/b',
			'/page',
			'/session',
			'/videos/a/b',
			'/terminal/x',
			'/nimporte-quoi',
			'/../package.json',
		]) {
			assert.equal((await get(port, path)).status, 404, path)
		}
		assert.equal((await get(port, '/galerie', { method: 'POST' })).status, 404, 'GET only')
		assert.equal((await get(port, '/galerie', { host: 'evil.example' })).status, 403, 'the Host check holds')
		assert.match((await get(port, '/app.js')).headers['content-type'], /javascript/, 'the page files still served')
	} finally {
		server.close()
	}
})
