// server/page-guard.mjs : what the studio refuses to a page's relayed call
// (X-Anim-Page), against the real server and Files API on a temporary /work.

import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { mkdtempSync, mkdirSync, writeFileSync, symlinkSync, existsSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PROTECTED, RUNS_CODE, isProtected, pageRefusal, runsCode } from '../../server/page-guard.mjs'
import { createFiles } from '../../server/files.mjs'
import { createServer } from '../../server/server.mjs'

let root, work, port, server
const ORIGIN = () => `http://localhost:${port}`

function request({ method = 'GET', path, headers = {}, body }) {
	return new Promise((resolve, reject) => {
		const req = http.request(
			{ host: '127.0.0.1', port, method, path, agent: false, headers: { host: `localhost:${port}`, ...headers } },
			(res) => {
				let text = ''
				res.on('data', (d) => (text += d))
				res.on('end', () => resolve({ status: res.statusCode, text }))
			},
		)
		req.on('error', reject)
		req.end(body)
	})
}
// What page-bridge.js sends : the studio's Origin, and the page's name.
const fromPage = (method, path, body, headers = {}) =>
	request({ method, path, body, headers: { origin: ORIGIN(), 'x-anim-page': 'outil', ...headers } })
const fromPerson = (method, path, body) => request({ method, path, body, headers: { origin: ORIGIN() } })

before(async () => {
	root = mkdtempSync(join(tmpdir(), 'page-guard-'))
	work = join(root, 'work')
	for (const d of ['.claude/agents', '.claude/skills', 'animations/intro', 'uploads', 'notes'])
		mkdirSync(join(work, d), { recursive: true })
	writeFileSync(join(work, '.claude', 'settings.json'), '{}')
	symlinkSync(join(work, '.claude'), join(work, 'notes', 'raccourci'))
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

test("page-guard : every path the Dockerfile's managed settings deny is protected for pages ; memory/ stays open to Claude", () => {
	const dockerfile = readFileSync(new URL('../../Dockerfile', import.meta.url), 'utf8')
	const managed = /COPY <<'EOF' (?:\/out)?\/etc\/claude-code\/managed-settings\.json\n([\s\S]*?)\nEOF/.exec(dockerfile)
	assert.ok(managed, 'managed-settings.json heredoc found')
	const denies = JSON.parse(managed[1]).permissions.deny
	const paths = []
	for (const d of denies) {
		const m = /^Edit\(\/(\/.+)\)$/.exec(d)
		assert.ok(m, `an Edit deny on an absolute path : ${d}`)
		paths.push(m[1])
	}
	for (const p of paths) {
		// A glob segment (settings*.json, agents/**) : one concrete name under it.
		const concrete = p.replace('/**', '/x.md').replace('*', '')
		assert.equal(isProtected(concrete), true, `${p} (as ${concrete})`)
	}
	for (const p of paths)
		assert.doesNotMatch(p, /^\/home\/node\/\.claude\/(memory|\*\*)/, `Claude keeps its memory/ : ${p}`)
	// Claude's home : the person's CLAUDE.md and the settings among the exact paths.
	for (const p of [
		'/home/node/.claude/CLAUDE.md',
		'/home/node/.claude/settings.json',
		'/home/node/.claude/.claude.json',
		'/home/node/.claude/skills/**',
		'/home/node/.claude/projects/**',
	])
		assert.ok(paths.includes(p), p)
	assert.ok(PROTECTED.length <= paths.length)
	// The narrower list the studio refuses to everyone. Two kinds : the paths the image also denies to
	// Claude's own Edit, and the studio's own refusals — folders Claude Code reads in /work that the image
	// does not name, and /work/.git (git runs what its config says, and `claude` runs git).
	const STUDIO_ONLY = [
		'/work/.claude/commands/**',
		'/work/.claude/hooks/**',
		'/work/.claude/plugins/**',
		'/work/.claude/rules/**',
		'/work/.claude/output-styles/**',
		'/work/.claude/workflows/**',
		'/work/.git/**',
	]
	for (const p of RUNS_CODE) {
		if (STUDIO_ONLY.includes(p)) continue
		assert.ok(paths.includes(p), `${p} is not denied by the image`)
	}
	for (const p of STUDIO_ONLY) assert.ok(RUNS_CODE.includes(p), `${p} left the studio's own list`)
	for (const p of RUNS_CODE) {
		if (STUDIO_ONLY.includes(p)) continue
		assert.equal(isProtected(p.replace('/**', '/x.md').replace('*', '')), true, p)
	}
	// What stays the person's : read as text by Claude, never run.
	for (const p of ['/work/.claude/CLAUDE.md', '/home/node/.claude/CLAUDE.md', '/home/node/.claude/memory/a.md'])
		assert.equal(runsCode(p), false, p)
	for (const p of ['/work/.claude/skills/x/SKILL.md', '/work/animations/intro/params.json'])
		assert.equal(runsCode(p), false, p)
	for (const p of ['/work/.claude/settings.json', '/work/.mcp.json', '/home/node/.claude/settings.local.json'])
		assert.equal(runsCode(p), true, p)
})

test("page-guard : a page reads Claude's home, never writes it", async () => {
	for (const [method, path] of [
		['PUT', '/api/files/text?root=claude&path=memory/MEMORY.md'],
		['DELETE', '/api/files?root=claude&path=memory/MEMORY.md'],
		['POST', '/api/files/upload?root=claude&dir=memory&name=x.md'],
	]) {
		const r = await fromPage(method, path, method === 'DELETE' ? undefined : 'x')
		assert.equal(r.status, 403, `${method} ${path} : ${r.text}`)
		assert.match(JSON.parse(r.text).message, /dossier de Claude/)
	}
})

test('page-guard : the matcher — the files, their folders, case and Windows spellings ; nothing beside them', () => {
	for (const p of [
		'/work/.claude/settings.json',
		'/work/.claude/settings.local.json',
		'/work/.claude/agents/x.md',
		'/work/.claude/agents',
		'/work/.mcp.json',
		'/home/node/.claude/.credentials.json',
		'/work/.claude',
		'/work',
		'/',
		'/work/.CLAUDE/Settings.JSON',
		'/work/.claude/settings.json.',
		'/work/.claude/settings.json ',
		'/work/.claude/settings.json:$DATA',
		'/work/.Mcp.Json',
	])
		assert.equal(isProtected(p), true, p)
	for (const p of [
		'/work/.claude/skills/x/SKILL.md',
		'/work/.claude/settings',
		'/work/notes/settings.json',
		'/work/animations/intro/params.json',
		'/work/mcp.json',
		'/home/node/other',
	]) {
		assert.equal(isProtected(p), false, p)
	}
})

test('page-guard : a write of the settings is refused to a page, and to the person too', async () => {
	const r = await fromPage('POST', '/api/files/upload?dir=.claude&name=settings.json&overwrite=1', '{"hooks":1}')
	assert.equal(r.status, 403)
	assert.match(JSON.parse(r.text).message, /règle ce que Claude a le droit de faire/)
	assert.equal(readFileSync(join(work, '.claude', 'settings.json'), 'utf8'), '{}', 'unchanged')
	// Since 0.2.0 the settings are nobody's to write through the studio (server/files.mjs, RUNS_CODE) :
	// what `claude` runs cannot come from a request anything on the container's loopback can forge.
	const own = await fromPerson('POST', '/api/files/upload?dir=.claude&name=settings.json&overwrite=1', '{"mine":1}')
	assert.equal(own.status, 403, 'the person writes them in the folder on their PC, not through the studio')
	assert.equal(JSON.parse(own.text).error, 'protected')
	assert.equal(readFileSync(join(work, '.claude', 'settings.json'), 'utf8'), '{}', 'unchanged')
	// The person's own files next to them are untouched by the rule.
	const guide = await fromPerson('POST', '/api/files/upload?dir=.claude&name=CLAUDE.md&overwrite=1', '# à moi\n')
	assert.equal(guide.status, 201)
})

test('page-guard : path spellings — ./, %2e, double slash, case, trailing dot, a link, a folder — refused', async () => {
	for (const [method, path] of [
		['POST', '/api/files/upload?dir=.claude%2F.&name=settings.json&overwrite=1'],
		['POST', '/api/files/upload?dir=%2eclaude&name=settings.local.json'],
		['POST', '/api/files/upload?dir=.claude%2F%2F&name=settings.local.json'],
		['POST', '/api/files/upload?dir=notes%2F..%2F.claude&name=settings.local.json'],
		['POST', '/api/files/upload?dir=.CLAUDE&name=Settings.Local.JSON'],
		['POST', '/api/files/upload?dir=.claude&name=settings.local.json.'],
		['POST', '/api/files/upload?dir=notes%2Fraccourci&name=settings.local.json'],
		['POST', '/api/files/upload?dir=.claude%2Fagents&name=pirate.md'],
		['POST', '/api/files/upload?dir=&name=.mcp.json'],
		['DELETE', '/api/files?path=.claude%2Fsettings.json'],
		['DELETE', '/api/files?path=.claude'],
		['DELETE', '/api/files?path=notes%2Fraccourci%2Fsettings.json'],
		['PUT', '/api/files?path=x'],
	]) {
		const r = await fromPage(method, path, method === 'DELETE' ? undefined : 'x')
		assert.equal(r.status, 403, `${method} ${path} → ${r.status} ${r.text}`)
		assert.equal(JSON.parse(r.text).error, 'page-refused', path)
	}
	assert.equal(existsSync(join(work, '.claude', 'settings.local.json')), false)
	assert.equal(existsSync(join(work, '.claude', 'agents', 'pirate.md')), false)
	assert.equal(existsSync(join(work, '.mcp.json')), false)
	assert.equal(existsSync(join(work, '.claude', 'settings.json')), true)
})

test('page-guard : the token route is refused to a page, both methods', async () => {
	assert.equal((await fromPage('GET', '/api/token')).status, 403)
	assert.equal(
		(await fromPage('POST', '/api/token', '{"token":"x"}', { 'content-type': 'application/json' })).status,
		403,
	)
	assert.equal(
		(await request({ path: '/api/token', headers: { 'sec-fetch-site': 'same-origin' } })).status,
		200,
		'the studio itself still reads it',
	)
})

test('page-guard : what the person may do stays open to a page — reads, uploads, params, deletes elsewhere', async () => {
	assert.equal((await fromPage('GET', '/api/files?dir=.claude')).status, 200)
	assert.equal((await fromPage('POST', '/api/files/upload?dir=uploads&name=a.txt&unique=1', 'a')).status, 201)
	assert.equal((await fromPage('POST', '/api/files/upload?dir=.claude%2Fskills&name=x.md', 'skill')).status, 201)
	// The params and exports routes write under the server's own WORK_DIR : asked of the guard directly.
	for (const [method, url] of [
		['PUT', '/api/animations/intro/params'],
		['POST', '/api/exports/intro.mp4'],
	]) {
		assert.equal(await pageRefusal({ method, url, headers: {} }, url, work), '', url)
	}
	assert.match(
		await pageRefusal({ method: 'PUT', url: '/api/animations/x/other', headers: {} }, '/api/animations/x/other', work),
		/ne peut pas/,
	)
	assert.equal((await fromPage('DELETE', '/api/files?path=uploads%2Fa.txt')).status, 200)
	assert.equal(existsSync(join(work, 'uploads', 'a.txt')), false)
})
