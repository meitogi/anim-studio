// Fichiers' two roots : « Mes fichiers » (/work) and « Claude » (Claude's home,
// ?root=claude) — read and the editor in Claude's home, delete only its memory
// files, no upload there ; the @ search stays on /work.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createFiles, claudeDeleteRefusal } from '../../server/files.mjs'
import { createServer } from '../../server/server.mjs'

let root, work, claude, port, server

function request({ method = 'GET', path, headers = {}, body }) {
	return new Promise((resolve, reject) => {
		const req = http.request(
			{ host: '127.0.0.1', port, method, path, headers: { host: `localhost:${port}`, ...headers } },
			(res) => {
				let text = ''
				res.on('data', (d) => (text += d))
				res.on('end', () => resolve({ status: res.statusCode, text, json: () => JSON.parse(text) }))
			},
		)
		req.on('error', reject)
		req.end(body)
	})
}
const get = (path) => request({ path, headers: { 'sec-fetch-site': 'same-origin' } })
const write = (method, path, body) =>
	request({
		method,
		path,
		body,
		headers: { origin: `http://localhost:${port}`, 'content-type': 'text/plain; charset=utf-8' },
	})
const q = encodeURIComponent

before(async () => {
	root = mkdtempSync(join(tmpdir(), 'anim-roots-'))
	work = join(root, 'work')
	claude = join(root, 'claude')
	mkdirSync(join(work, 'animations', 'intro'), { recursive: true })
	mkdirSync(join(claude, 'memory'), { recursive: true })
	mkdirSync(join(claude, 'projects', '-work'), { recursive: true })
	writeFileSync(join(work, 'animations', 'intro', 'index.html'), '<canvas>')
	writeFileSync(join(claude, 'CLAUDE.md'), '# Mes consignes\n')
	writeFileSync(join(claude, 'settings.json'), '{}')
	writeFileSync(join(claude, 'memory', 'MEMORY.md'), '- [Couleurs](couleurs.md)\n')
	writeFileSync(join(claude, 'memory', 'couleurs.md'), 'vert sapin\n')
	writeFileSync(join(claude, 'projects', '-work', 's1.jsonl'), '{}\n')
	symlinkSync(join(work, 'animations'), join(claude, 'lien-vers-work'))
	const noop = { tokenChanged() {}, attach() {}, detach() {}, handle: async () => {} }
	server = createServer({
		tokens: { get: () => null, status: () => ({ state: 'absent' }) },
		chat: noop,
		sessions: async () => [],
		files: createFiles({ work, claude, log: () => {} }),
		terminal: { upgrade: () => false, serve: () => false },
	})
	await new Promise((r) => server.listen(0, '127.0.0.1', r))
	port = server.address().port
})
after(() => {
	server.close()
	rmSync(root, { recursive: true, force: true })
})

test("roots : /work by default, Claude's home with root=claude ; deletable only for its memory files ; an unknown root is refused", async () => {
	const top = (await get('/api/files?dir=')).json()
	assert.equal(top.root, 'work')
	assert.deepEqual(
		top.entries.map((e) => e.name),
		['animations'],
	)
	const home = (await get('/api/files?dir=&root=claude')).json()
	assert.equal(home.root, 'claude')
	const names = {}
	for (const e of home.entries) names[e.name] = e
	for (const n of ['CLAUDE.md', 'memory', 'projects', 'settings.json']) assert.ok(names[n], n)
	assert.equal(names['lien-vers-work'], undefined, "a link out of Claude's home is not listed")
	for (const n of ['CLAUDE.md', 'memory', 'projects', 'settings.json']) assert.equal(names[n].deletable, false, n)
	const memory = (await get('/api/files?dir=memory&root=claude')).json()
	for (const e of memory.entries) assert.equal(e.deletable, true, e.name)
	for (const r of ['constructor', '__proto__', 'home', '..'])
		assert.equal((await get(`/api/files?dir=&root=${q(r)}`)).status, 400, r)
	assert.equal((await get(`/api/files?dir=${q('../claude')}`)).status, 403, "no way from /work into Claude's home")
	assert.equal((await get(`/api/files?dir=${q('../work')}&root=claude`)).status, 403, 'nor back')
	assert.equal((await get('/api/files?dir=lien-vers-work&root=claude')).status, 403)
})

test("Claude's home : read, the editor writes (with its conflict check), raw download", async () => {
	const text = (await get('/api/files/text?path=CLAUDE.md&root=claude')).json()
	assert.equal(text.text, '# Mes consignes\n')
	const saved = await write(
		'PUT',
		`/api/files/text?path=CLAUDE.md&root=claude&mtime=${text.mtime}`,
		'# Mes consignes\n- Toujours en français.\n',
	)
	assert.equal(saved.status, 200, saved.text)
	assert.equal(readFileSync(join(claude, 'CLAUDE.md'), 'utf8'), '# Mes consignes\n- Toujours en français.\n')
	assert.equal(existsSync(join(work, 'CLAUDE.md')), false, 'nothing written in /work')
	assert.equal(
		(await write('PUT', `/api/files/text?path=CLAUDE.md&root=claude&mtime=${text.mtime}`, 'stale')).status,
		409,
	)
	const raw = await get('/api/files/raw?path=memory%2Fcouleurs.md&root=claude')
	assert.equal(raw.status, 200)
	assert.equal(raw.text, 'vert sapin\n')
})

test("Claude's home : a memory file is deleted ; anything else, and any upload, is refused", async () => {
	for (const p of ['CLAUDE.md', 'settings.json', 'memory', 'projects/-work/s1.jsonl', 'projects']) {
		const r = await write('DELETE', `/api/files?path=${q(p)}&root=claude`)
		assert.equal(r.status, 403, p)
		// Of Claude's home the studio writes only the person's guide and Claude's memory : the rest is
		// refused before the route, with its own words ; those two get the route's « memory/ » answer.
		const own = p === 'CLAUDE.md' || p === 'memory'
		assert.match(r.json().message, own ? /memory/ : /ne s'écrit pas depuis le studio/, p)
		assert.ok(existsSync(join(claude, p)), `${p} stays`)
	}
	const ok = await write('DELETE', '/api/files?path=memory%2Fcouleurs.md&root=claude')
	assert.equal(ok.status, 200, ok.text)
	assert.equal(existsSync(join(claude, 'memory', 'couleurs.md')), false)
	const up = await request({
		method: 'POST',
		path: '/api/files/upload?dir=memory&name=x.md&root=claude',
		body: 'x',
		headers: { origin: `http://localhost:${port}` },
	})
	assert.equal(up.status, 403)
	assert.equal(existsSync(join(claude, 'memory', 'x.md')), false)
	assert.equal(claudeDeleteRefusal('memory/a.md', false), '')
	assert.notEqual(claudeDeleteRefusal('memory', true), '')
	assert.notEqual(claudeDeleteRefusal('memory/sub', true), '')
})

test('the @ search stays on /work, whatever the root asked', async () => {
	const r = (await get('/api/files/search?q=CLAUDE&root=claude')).json()
	assert.deepEqual(r.entries, [])
	const a = (await get('/api/files/search?q=intro&root=claude')).json()
	assert.deepEqual(
		a.entries.map((e) => e.path),
		['animations/intro', 'animations/intro/index.html'],
	)
})

test("the @ search leaves out the sandbox's stubs at the top of /work, not the same names deeper", async () => {
	for (const n of ['package.json', 'package-lock.json', 'yarn.lock', 'pnpm-lock.yaml', 'bunfig.toml'])
		writeFileSync(join(work, n), '')
	writeFileSync(join(work, 'animations', 'intro', 'package.json'), '{}')
	const top = (await get('/api/files/search?q=')).json()
	assert.deepEqual(
		top.entries.map((e) => e.path),
		['animations'],
	)
	const found = (await get('/api/files/search?q=package')).json()
	assert.deepEqual(
		found.entries.map((e) => e.path),
		['animations/intro/package.json'],
	)
})
