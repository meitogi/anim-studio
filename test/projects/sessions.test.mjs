// server/sessions.mjs against the real server, the real chat (a Query double
// no richer than the SDK's) and the real projects on a temporary /work and
// Claude home : DELETE /api/sessions/<uuid> and POST /api/sessions/delete
// remove a session's files and nothing else, take it out of project.json,
// refuse a foreign Origin, a bad id, a link, the session in a turn ; the open
// idle one gives way to a new session ; a project goes with its sessions ;
// a page may delete none. Every test reads the disk back.

import { test, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import {
	mkdtempSync,
	mkdirSync,
	writeFileSync,
	readFileSync,
	existsSync,
	rmSync,
	symlinkSync,
	readdirSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer } from '../../server/server.mjs'
import { createProjects } from '../../server/projects.mjs'
import { createChat } from '../../server/chat.mjs'
import { createSessions, MAX_IDS } from '../../server/sessions.mjs'

const S = (n) =>
	`${String(n).repeat(8)}-${String(n).repeat(4)}-4${String(n).repeat(3)}-8${String(n).repeat(3)}-${String(n).repeat(12)}`
const settle = () => new Promise((r) => setTimeout(r, 20))
let root, work, claude, outside, port, server, projects, chat, token, got, release

function request(method, path, body, headers = { origin: `http://localhost:${port}` }) {
	return new Promise((resolve, reject) => {
		const h = { host: `localhost:${port}`, ...headers }
		if (body !== undefined) h['content-type'] = 'application/json'
		const req = http.request({ host: '127.0.0.1', port, method, path, agent: false, headers: h }, (res) => {
			let text = ''
			res.on('data', (d) => (text += d))
			res.on('end', () => resolve({ status: res.statusCode, body: text ? JSON.parse(text) : null }))
		})
		req.on('error', reject)
		// A string is sent as is (a body that is not JSON) ; anything else is JSON.
		req.end(body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body))
	})
}

/** Every file Claude Code keeps for session `id`, as the bundled CLI lays them out. */
const ENTRIES = (id) => [
	`projects/-work/${id}.jsonl`,
	`projects/-work/${id}/subagents/agent-a1.jsonl`,
	`projects/-work/${id}/tool-results/r1.txt`,
	`file-history/${id}/f@v1`,
	`session-env/${id}/hook-1.sh`,
	`debug/${id}.txt`,
]
function makeSession(id) {
	for (const rel of ENTRIES(id)) {
		mkdirSync(join(claude, rel, '..'), { recursive: true })
		writeFileSync(join(claude, rel), `{"sessionId":"${id}"}\n`)
	}
}
const left = (id) => ENTRIES(id).filter((rel) => existsSync(join(claude, rel)))
const sessionsOf = (nom) => JSON.parse(readFileSync(join(work, 'projects', nom, 'project.json'), 'utf8')).sessions

/** A Query double : init, then the turn stays open until `release()`. */
function query({ prompt }) {
	async function* play() {
		for await (const msg of prompt) {
			yield { type: 'system', subtype: 'init', session_id: S(9) }
			await new Promise((r) => (release = r))
			yield { type: 'result', subtype: 'success', is_error: false }
		}
	}
	const q = play()
	q.interrupt = async () => {}
	q.close = () => q.return()
	q.getContextUsage = async () => ({ totalTokens: 1, maxTokens: 100 })
	return q
}

before(async () => {
	root = mkdtempSync(join(tmpdir(), 'sessions-'))
	work = join(root, 'work')
	claude = join(root, 'claude')
	outside = join(root, 'outside')
	mkdirSync(work)
	mkdirSync(outside)
	let deletion
	projects = createProjects({
		work,
		onSessionMoved: (id, nom) => chat.sessionMoved(id, nom),
		deleteSessions: (ids) => deletion.remove(ids),
		log: () => {},
	})
	chat = createChat({
		query,
		getSessionMessages: async () => [],
		getToken: () => token,
		version: 't',
		cwd: work,
		projects,
		log: () => {},
	})
	got = []
	chat.attach({ send: (text) => got.push(JSON.parse(text)) })
	deletion = createSessions({ claudeDir: claude, chat, projects, log: () => {} })
	server = createServer({
		tokens: { get: () => null, status: () => ({ state: 'absent' }), set: async () => ({ state: 'checking' }) },
		chat,
		sessions: async () => [],
		deletion,
		work,
		projects,
		terminal: { upgrade: () => false, serve: () => false },
	})
	await new Promise((r) => server.listen(0, '127.0.0.1', r))
	port = server.address().port
})
after(() => {
	server.close()
	rmSync(root, { recursive: true, force: true })
})
beforeEach(async () => {
	rmSync(claude, { recursive: true, force: true })
	mkdirSync(claude)
	rmSync(join(work, 'projects'), { recursive: true, force: true })
	await projects.create('Nitrites')
	token = null
})

test('DELETE /api/sessions/<uuid> : every file of that session gone, nothing of the others ; out of project.json', async () => {
	for (const n of [1, 2]) makeSession(S(n))
	writeFileSync(join(claude, 'history.jsonl'), 'kept\n')
	await projects.add('nitrites', 'sessions', S(1))
	await projects.add('nitrites', 'sessions', S(2))
	const res = await request('DELETE', `/api/sessions/${S(1)}`)
	assert.equal(res.status, 200)
	assert.deepEqual(res.body, { deleted: [S(1)], refused: [] })
	assert.deepEqual(left(S(1)), [], 'nothing of S1 left')
	assert.deepEqual(left(S(2)), ENTRIES(S(2)), 'S2 whole')
	assert.equal(readFileSync(join(claude, 'history.jsonl'), 'utf8'), 'kept\n')
	assert.deepEqual(readdirSync(join(claude, 'projects', '-work')).sort(), [S(2), `${S(2)}.jsonl`])
	assert.deepEqual(sessionsOf('nitrites'), [S(2)])
	// Again : not found, 404.
	const again = await request('DELETE', `/api/sessions/${S(1)}`)
	assert.equal(again.status, 404)
	assert.equal(again.body.message, 'Session introuvable.')
})

test('POST /api/sessions/delete { ids } : several at once ; unknown ones refused by name, the rest deleted', async () => {
	for (const n of [1, 2, 3]) makeSession(S(n))
	const res = await request('POST', '/api/sessions/delete', { ids: [S(1), S(3), S(4)] })
	assert.equal(res.status, 200)
	assert.deepEqual(res.body.deleted, [S(1), S(3)])
	assert.deepEqual(res.body.refused, [{ id: S(4), reason: 'Session introuvable.' }])
	assert.deepEqual(left(S(1)), [])
	assert.deepEqual(left(S(3)), [])
	assert.deepEqual(left(S(2)), ENTRIES(S(2)))
})

test('Origin : a foreign or missing Origin is refused (403) and nothing is deleted', async () => {
	makeSession(S(1))
	for (const headers of [{ origin: 'http://evil.example' }, {}]) {
		assert.equal((await request('DELETE', `/api/sessions/${S(1)}`, undefined, headers)).status, 403)
		assert.equal((await request('POST', '/api/sessions/delete', { ids: [S(1)] }, headers)).status, 403)
	}
	assert.deepEqual(left(S(1)), ENTRIES(S(1)))
})

test('ids : not a uuid, a path, an empty or too long list, not JSON — 400, nothing deleted', async () => {
	makeSession(S(1))
	for (const bad of ['nope', '..%2F..%2Fhistory', `${S(1)}.jsonl`, `${S(1)}%2F..`]) {
		const res = await request('DELETE', `/api/sessions/${bad}`)
		assert.equal(res.status, 400, bad)
		assert.equal(res.body.message, 'Identifiant de session invalide.')
	}
	for (const ids of [[], ['../x'], [S(1), 'x'], [S(1), 3], 'all', Array(MAX_IDS + 1).fill(S(1))]) {
		assert.equal((await request('POST', '/api/sessions/delete', { ids })).status, 400, JSON.stringify(ids).slice(0, 40))
	}
	for (const raw of ['{', 'not json', '{"ids":[', '']) {
		const res = await request('POST', '/api/sessions/delete', raw)
		assert.equal(res.status, 400, JSON.stringify(raw))
		assert.deepEqual(res.body, { error: 'bad request' })
	}
	assert.equal((await request('GET', `/api/sessions/${S(1)}`)).status, 405)
	assert.deepEqual(left(S(1)), ENTRIES(S(1)))
})

test("links : a transcript or a session folder that is a link, or a link in place of a folder of Claude's home — refused, nothing followed", async () => {
	// The transcript is a link to a file outside.
	mkdirSync(join(claude, 'projects', '-work'), { recursive: true })
	writeFileSync(join(outside, 'precious.jsonl'), 'precious\n')
	symlinkSync(join(outside, 'precious.jsonl'), join(claude, 'projects', '-work', `${S(1)}.jsonl`))
	let res = await request('DELETE', `/api/sessions/${S(1)}`)
	assert.equal(res.status, 409)
	assert.match(res.body.message, /est un lien/)
	assert.equal(readFileSync(join(outside, 'precious.jsonl'), 'utf8'), 'precious\n')
	assert.ok(existsSync(join(claude, 'projects', '-work', `${S(1)}.jsonl`)))
	// The session's folder is a link to a folder outside.
	makeSession(S(2))
	rmSync(join(claude, 'file-history', S(2)), { recursive: true })
	mkdirSync(join(outside, 'kept'))
	writeFileSync(join(outside, 'kept', 'a'), 'a')
	symlinkSync(join(outside, 'kept'), join(claude, 'file-history', S(2)))
	res = await request('DELETE', `/api/sessions/${S(2)}`)
	assert.equal(res.status, 409)
	assert.ok(existsSync(join(outside, 'kept', 'a')))
	assert.ok(existsSync(join(claude, 'projects', '-work', `${S(2)}.jsonl`)), 'refused whole : the transcript stays too')
	// session-env/ itself is a link : refused.
	makeSession(S(3))
	mkdirSync(join(outside, 'env', S(3)), { recursive: true })
	writeFileSync(join(outside, 'env', S(3), 'x'), 'x')
	rmSync(join(claude, 'session-env'), { recursive: true })
	symlinkSync(join(outside, 'env'), join(claude, 'session-env'))
	res = await request('DELETE', `/api/sessions/${S(3)}`)
	assert.equal(res.status, 409)
	assert.match(res.body.message, /session-env\/ est un lien/)
	assert.ok(existsSync(join(outside, 'env', S(3), 'x')))
})

test('the session running a turn : 409 with the reason, kept ; in a batch the others go', async () => {
	makeSession(S(9))
	makeSession(S(2))
	token = 'fake-token'
	await chat.handle(null, { type: 'send', text: 'bonjour' })
	await settle()
	assert.equal(got.filter((m) => m.type === 'state').at(-1).sessionId, S(9))
	let res = await request('DELETE', `/api/sessions/${S(9)}`)
	assert.equal(res.status, 409)
	assert.match(res.body.message, /^Claude répond dans cette session/)
	assert.deepEqual(left(S(9)), ENTRIES(S(9)))
	res = await request('POST', '/api/sessions/delete', { ids: [S(9), S(2)] })
	assert.deepEqual(res.body.deleted, [S(2)])
	assert.equal(res.body.refused[0].id, S(9))
	assert.deepEqual(left(S(9)), ENTRIES(S(9)))
	release()
	await settle()
	// The turn ended : the open session, now idle, can go — the chat starts a new one.
	got.length = 0
	res = await request('DELETE', `/api/sessions/${S(9)}`)
	assert.equal(res.status, 200)
	assert.deepEqual(left(S(9)), [])
	assert.ok(
		got.some((m) => m.type === 'reset'),
		'the chat is emptied',
	)
	const state = got.filter((m) => m.type === 'state').at(-1)
	assert.equal(state.sessionId, null)
	assert.equal(state.busy, false)
})

test('the open idle session (resumed, no token) : deleted, the chat starts a new empty session', async () => {
	makeSession(S(1))
	await chat.handle(null, { type: 'resume', sessionId: S(1) })
	got.length = 0
	const res = await request('POST', '/api/sessions/delete', { ids: [S(1)] })
	assert.deepEqual(res.body, { deleted: [S(1)], refused: [] })
	assert.equal(got.filter((m) => m.type === 'state').at(-1).sessionId, null)
	// Another session deleted : the chat is not touched.
	makeSession(S(2))
	await chat.handle(null, { type: 'resume', sessionId: S(2) })
	makeSession(S(3))
	got.length = 0
	await request('DELETE', `/api/sessions/${S(3)}`)
	assert.equal(got.length, 0)
})

test('DELETE /api/projects/<nom>?sessions=1 : its sessions deleted, then the folder ; without, the sessions stay', async () => {
	for (const n of [1, 2, 3]) makeSession(S(n))
	await projects.add('nitrites', 'sessions', S(1))
	await projects.add('nitrites', 'sessions', S(2))
	await projects.create('Autre')
	await projects.add('autre', 'sessions', S(3))
	let res = await request('DELETE', '/api/projects/nitrites?sessions=1')
	assert.equal(res.status, 200)
	assert.equal(existsSync(join(work, 'projects', 'nitrites')), false)
	assert.deepEqual(left(S(1)), [])
	assert.deepEqual(left(S(2)), [])
	res = await request('DELETE', '/api/projects/autre')
	assert.equal(res.status, 200)
	assert.deepEqual(left(S(3)), ENTRIES(S(3)), 'without ?sessions=1 the session stays')
})

test('a project with a written CLAUDE.md : refused before any session is deleted', async () => {
	makeSession(S(1))
	await projects.add('nitrites', 'sessions', S(1))
	writeFileSync(join(work, 'projects', 'nitrites', 'CLAUDE.md'), '# Mes règles\n')
	const res = await request('DELETE', '/api/projects/nitrites?sessions=1')
	assert.equal(res.status, 409)
	assert.deepEqual(left(S(1)), ENTRIES(S(1)))
	assert.deepEqual(sessionsOf('nitrites'), [S(1)])
})

test('a project whose session runs a turn : 409, the project kept', async () => {
	makeSession(S(9))
	token = 'fake-token'
	await chat.handle(null, { type: 'new', project: 'nitrites' })
	await chat.handle(null, { type: 'send', text: 'bonjour' })
	await settle()
	assert.deepEqual(sessionsOf('nitrites'), [S(9)])
	const res = await request('DELETE', '/api/projects/nitrites?sessions=1')
	assert.equal(res.status, 409)
	assert.match(res.body.message, /Le projet est gardé/)
	assert.ok(existsSync(join(work, 'projects', 'nitrites', 'project.json')))
	assert.deepEqual(left(S(9)), ENTRIES(S(9)))
	release()
	await settle()
	await chat.handle(null, { type: 'new' })
})

test('a page (X-Anim-Page) deletes no session — alone, in a batch, or with a project', async () => {
	makeSession(S(1))
	await projects.add('nitrites', 'sessions', S(1))
	const page = { origin: `http://localhost:${port}`, 'x-anim-page': 'outil' }
	for (const [method, path, body] of [
		['DELETE', `/api/sessions/${S(1)}`],
		['POST', '/api/sessions/delete', { ids: [S(1)] }],
		['DELETE', '/api/projects/nitrites?sessions=1'],
		['DELETE', '/api/projects/nitrites?sessions=0'],
	]) {
		const res = await request(method, path, body, page)
		assert.equal(res.status, 403, `${method} ${path}`)
		assert.equal(res.body.message, 'Une page ne supprime pas de sessions.')
	}
	assert.deepEqual(left(S(1)), ENTRIES(S(1)))
	assert.ok(existsSync(join(work, 'projects', 'nitrites')))
})
