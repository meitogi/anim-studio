// The editor's routes in server/files.mjs : GET /api/files/text (text +
// mtime), PUT /api/files/text (temp + rename, mtime conflict, force, create),
// against the real server on a temporary /work ; and page-guard's mapping
// of that route and of the projects routes.

import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import {
	mkdtempSync,
	mkdirSync,
	writeFileSync,
	readFileSync,
	readdirSync,
	rmSync,
	symlinkSync,
	utimesSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createFiles } from '../../server/files.mjs'
import { createServer } from '../../server/server.mjs'

let root, work, port, server
const ORIGIN = () => `http://localhost:${port}`

function request(method, path, body, headers = {}) {
	return new Promise((resolve, reject) => {
		const req = http.request(
			{
				host: '127.0.0.1',
				port,
				method,
				path,
				agent: false,
				headers: { host: `localhost:${port}`, origin: ORIGIN(), ...headers },
			},
			(res) => {
				let text = ''
				res.on('data', (d) => (text += d))
				res.on('end', () => resolve({ status: res.statusCode, body: text ? JSON.parse(text) : null }))
			},
		)
		req.on('error', reject)
		req.end(body)
	})
}
const read = (rel) => readFileSync(join(work, rel), 'utf8')
const q = (path, extra = '') => `/api/files/text?path=${encodeURIComponent(path)}${extra}`

before(async () => {
	root = mkdtempSync(join(tmpdir(), 'files-text-'))
	work = join(root, 'work')
	mkdirSync(join(work, 'projects', 'nitrites'), { recursive: true })
	mkdirSync(join(work, '.claude'))
	writeFileSync(join(work, 'CLAUDE.md'), '# Guide\n')
	writeFileSync(join(work, 'projects', 'nitrites', 'CLAUDE.md'), '# Nitrites\n')
	writeFileSync(join(work, '.claude', 'settings.json'), '{}')
	writeFileSync(join(work, 'image.png'), 'x')
	writeFileSync(join(root, 'dehors.md'), 'secret')
	symlinkSync(join(root, 'dehors.md'), join(work, 'lien.md'))
	server = createServer({
		tokens: { get: () => null, status: () => ({ state: 'absent' }), set: async () => ({ state: 'checking' }) },
		chat: { tokenChanged() {}, attach() {}, detach() {}, handle: async () => {} },
		sessions: async () => [],
		work,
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

test('text : GET gives the text and the mtime ; not a text file, too big, outside /work refused', async () => {
	const r = await request('GET', q('projects/nitrites/CLAUDE.md'))
	assert.equal(r.status, 200)
	assert.equal(r.body.text, '# Nitrites\n')
	assert.equal(r.body.path, 'projects/nitrites/CLAUDE.md')
	assert.equal(typeof r.body.mtime, 'number')
	assert.equal((await request('GET', q('image.png'))).status, 415)
	assert.equal((await request('GET', q('lien.md'))).status, 403)
	assert.equal((await request('GET', q('../dehors.md'))).status, 403)
	writeFileSync(join(work, 'gros.txt'), 'x'.repeat(1024 * 1024 + 1))
	assert.equal((await request('GET', q('gros.txt'))).status, 413)
})

test('text : PUT with the opening mtime saves (temp + rename) ; a file changed since is a 409 with its mtime ; force overwrites', async () => {
	const open = (await request('GET', q('CLAUDE.md'))).body
	let r = await request('PUT', q('CLAUDE.md', `&mtime=${open.mtime}`), '# Guide\nligne ajoutée\n')
	assert.equal(r.status, 200)
	assert.equal(read('CLAUDE.md'), '# Guide\nligne ajoutée\n')
	assert.equal(r.body.size, Buffer.byteLength('# Guide\nligne ajoutée\n'))
	const saved = r.body.mtime
	assert.ok(!readdirSync(work).some((n) => n.startsWith('.edit-')), 'no temp file left')
	// Someone else writes it : the old mtime no longer matches.
	writeFileSync(join(work, 'CLAUDE.md'), 'écrit par Claude\n')
	utimesSync(join(work, 'CLAUDE.md'), new Date(), new Date(Date.now() + 5000))
	r = await request('PUT', q('CLAUDE.md', `&mtime=${saved}`), 'mon texte\n')
	assert.equal(r.status, 409)
	assert.equal(r.body.error, 'conflict')
	assert.equal(r.body.message, "Modifié ailleurs depuis l'ouverture.")
	assert.notEqual(r.body.mtime, saved)
	assert.equal(read('CLAUDE.md'), 'écrit par Claude\n', 'nothing written on a conflict')
	assert.equal((await request('PUT', q('CLAUDE.md'), 'sans mtime\n')).status, 409, 'an existing file needs its mtime')
	r = await request('PUT', q('CLAUDE.md', `&mtime=${saved}&force=1`), 'mon texte\n')
	assert.equal(r.status, 200)
	assert.equal(read('CLAUDE.md'), 'mon texte\n')
})

test('text : PUT creates a new file in an existing folder ; refuses other types, folders out of /work and a person without Origin', async () => {
	let r = await request('PUT', q('projects/nitrites/notes.md'), 'nouveau\n')
	assert.equal(r.status, 200)
	assert.equal(read('projects/nitrites/notes.md'), 'nouveau\n')
	assert.equal((await request('PUT', q('absent/notes.md'), 'x')).status, 404)
	assert.equal((await request('PUT', q('image.png', '&force=1'), 'x')).status, 415)
	assert.equal((await request('PUT', q('../dehors.md', '&force=1'), 'x')).status, 403)
	assert.equal((await request('PUT', q('lien.md', '&force=1'), 'x')).status, 403)
	assert.equal(readFileSync(join(root, 'dehors.md'), 'utf8'), 'secret')
	assert.equal((await request('PUT', q('a.md'), 'x', { origin: 'http://evil.example' })).status, 403)
	r = await request('PUT', q('projects/nitrites/notes.md', '&mtime=1'), 'x')
	assert.equal(r.status, 409, 'a stale mtime on an existing file')
})

test("page-guard : a page may use the text route and the projects routes, never on Claude's protected files", async () => {
	const page = { 'x-anim-page': 'outil' }
	let r = await request('PUT', q('.claude/settings.json', '&force=1'), '{"hooks":{}}', page)
	assert.equal(r.status, 403)
	assert.equal(r.body.error, 'page-refused')
	assert.equal(read('.claude/settings.json'), '{}')
	r = await request('PUT', q('projects/nitrites/CLAUDE.md', '&force=1'), '# par une page\n', page)
	assert.equal(r.status, 200)
	assert.equal(read('projects/nitrites/CLAUDE.md'), '# par une page\n')
	for (const [method, path, body] of [
		['POST', '/api/projects', JSON.stringify({ title: 'Par une page' })],
		['PATCH', '/api/projects/par-une-page', JSON.stringify({ title: 'Renommé' })],
		['PUT', '/api/projects/par-une-page/sessions/11111111-1111-4111-8111-111111111111'],
		['PUT', '/api/projects/par-une-page/animations/intro'],
		['DELETE', '/api/projects/par-une-page/animations/intro'],
	]) {
		r = await request(method, path, body, page)
		assert.ok(r.status < 300, `${method} ${path} : ${r.status}`)
	}
	assert.equal(
		(await request('POST', '/api/projects/par-une-page', '{}', page)).body.error,
		'page-refused',
		'an unmapped write stays closed',
	)
	assert.equal(
		(await request('DELETE', '/api/projects/par-une-page', undefined, page)).status,
		200,
		'a delete reaches the server (the bridge asked the person first)',
	)
})
