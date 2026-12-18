// server/projects.mjs against the real server on a temporary /work : the
// files it writes (project.json, CLAUDE.md), moves, tags, the de-duplication
// of a session in two projects, the delete refusal, and what a turn's
// « … prête » lines record. Every test reads the files back.

import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { CLAUDE_TEMPLATE, createProjects, resultsIn, slugify } from '../../server/projects.mjs'
import { createServer } from '../../server/server.mjs'

const S1 = '11111111-1111-4111-8111-111111111111'
const S2 = '22222222-2222-4222-8222-222222222222'
let root, work, port, server, projects
const moved = []
const ORIGIN = () => `http://localhost:${port}`

function request(method, path, body, headers = { origin: ORIGIN() }) {
	return new Promise((resolve, reject) => {
		const req = http.request(
			{ host: '127.0.0.1', port, method, path, agent: false, headers: { host: `localhost:${port}`, ...headers } },
			(res) => {
				let text = ''
				res.on('data', (d) => (text += d))
				res.on('end', () => resolve({ status: res.statusCode, body: text ? JSON.parse(text) : null }))
			},
		)
		req.on('error', reject)
		req.end(body === undefined ? undefined : JSON.stringify(body))
	})
}
const file = (...p) => JSON.parse(readFileSync(join(work, 'projects', ...p), 'utf8'))

before(async () => {
	root = mkdtempSync(join(tmpdir(), 'projects-'))
	work = join(root, 'work')
	mkdirSync(work)
	projects = createProjects({ work, onSessionMoved: (id, nom) => moved.push([id, nom]), log: () => {} })
	server = createServer({
		tokens: { get: () => null, status: () => ({ state: 'absent' }), set: async () => ({ state: 'checking' }) },
		chat: { tokenChanged() {}, attach() {}, detach() {}, handle: async () => {} },
		sessions: async () => [],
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

test('slugify : lower case, accents dropped, dashes, 60 characters, « projet » when empty', () => {
	assert.equal(slugify('Nitrites (YouTube)'), 'nitrites-youtube')
	assert.equal(slugify('  Ultra-transformés : épisode 2 '), 'ultra-transformes-episode-2')
	assert.equal(slugify('???'), 'projet')
	assert.equal(slugify('a'.repeat(80)).length, 60)
	assert.equal(slugify(`${'a'.repeat(59)} b`), 'a'.repeat(59))
})

test('projects : create writes project.json and the CLAUDE.md template ; a taken name gets -2', async () => {
	const r = await request('POST', '/api/projects', { title: '  Nitrites   (YouTube) ' })
	assert.equal(r.status, 201)
	assert.equal(r.body.nom, 'nitrites-youtube')
	assert.equal(r.body.title, 'Nitrites (YouTube)')
	assert.deepEqual(file('nitrites-youtube', 'project.json'), {
		title: 'Nitrites (YouTube)',
		sessions: [],
		animations: [],
		pages: [],
		plans: [],
	})
	assert.equal(readFileSync(join(work, 'projects', 'nitrites-youtube', 'CLAUDE.md'), 'utf8'), CLAUDE_TEMPLATE)
	assert.equal(typeof r.body.claudeMdMtime, 'number')
	const again = await request('POST', '/api/projects', { title: 'Nitrites YouTube' })
	assert.equal(again.body.nom, 'nitrites-youtube-2')
	assert.deepEqual(
		readdirSync(join(work, 'projects', 'nitrites-youtube')).sort(),
		['CLAUDE.md', 'project.json'],
		'no temp file left',
	)
	assert.equal((await request('POST', '/api/projects', { title: '   ' })).status, 400)
	assert.equal((await request('POST', '/api/projects', { title: 'x' }, {})).status, 403, 'Origin checked like the rest')
	assert.equal((await request('POST', '/api/projects', { title: 'x' }, { origin: 'http://evil.example' })).status, 403)
})

test('projects : rename changes the title only ; a bad name is refused', async () => {
	await request('POST', '/api/projects', { title: 'Shrinkflation' })
	const r = await request('PATCH', '/api/projects/shrinkflation', { title: 'Shrinkflation 2026' })
	assert.equal(r.status, 200)
	assert.equal(file('shrinkflation', 'project.json').title, 'Shrinkflation 2026')
	assert.ok(existsSync(join(work, 'projects', 'shrinkflation')))
	assert.equal((await request('PATCH', '/api/projects/absent', { title: 'x' })).status, 404)
	assert.equal((await request('PATCH', '/api/projects/..%2Fx', { title: 'x' })).status, 400)
	assert.equal((await request('PATCH', '/api/projects/Maj', { title: 'x' })).status, 400)
})

test('projects : a session moved into a project leaves its former one ; DELETE puts it back « Sans projet »', async () => {
	moved.length = 0
	await request('POST', '/api/projects', { title: 'Alpha' })
	await request('POST', '/api/projects', { title: 'Beta' })
	assert.equal((await request('PUT', `/api/projects/alpha/sessions/${S1}`)).status, 200)
	assert.deepEqual(file('alpha', 'project.json').sessions, [S1])
	await request('PUT', `/api/projects/alpha/sessions/${S1}`)
	assert.deepEqual(file('alpha', 'project.json').sessions, [S1], 'no duplicate')
	await request('PUT', `/api/projects/beta/sessions/${S1}`)
	assert.deepEqual(file('alpha', 'project.json').sessions, [])
	assert.deepEqual(file('beta', 'project.json').sessions, [S1])
	assert.equal(await projects.projectOf(S1), 'beta')
	await request('DELETE', `/api/projects/beta/sessions/${S1}`)
	assert.deepEqual(file('beta', 'project.json').sessions, [])
	assert.equal(await projects.projectOf(S1), null)
	assert.deepEqual(moved, [
		[S1, 'alpha'],
		[S1, 'beta'],
		[S1, null],
	])
	assert.equal((await request('PUT', '/api/projects/alpha/sessions/pas-un-id')).status, 400)
	assert.equal((await request('PUT', '/api/projects/alpha/autre/x')).status, 400)
})

test('projects : a session in two project.json belongs to the first by name ; the next write fixes the other file', async () => {
	mkdirSync(join(work, 'projects', 'zz-b'))
	mkdirSync(join(work, 'projects', 'zz-a'))
	writeFileSync(join(work, 'projects', 'zz-a', 'project.json'), JSON.stringify({ title: 'A', sessions: [S2] }))
	writeFileSync(join(work, 'projects', 'zz-b', 'project.json'), JSON.stringify({ title: 'B', sessions: [S2, S1] }))
	const list = (await request('GET', '/api/projects')).body
	const a = list.find((p) => p.nom === 'zz-a')
	const b = list.find((p) => p.nom === 'zz-b')
	assert.deepEqual(a.sessions, [S2])
	assert.deepEqual(b.sessions, [S1])
	assert.deepEqual(a.animations, [], 'missing arrays read as empty')
	assert.equal(a.claudeMdMtime, null)
	assert.equal(await projects.projectOf(S2), 'zz-a')
	// Any write : zz-b's file loses the id it does not own.
	await request('PATCH', '/api/projects/zz-a', { title: 'A bis' })
	assert.deepEqual(file('zz-b', 'project.json').sessions, [S1])
	assert.deepEqual(file('zz-a', 'project.json'), {
		title: 'A bis',
		sessions: [S2],
		animations: [],
		pages: [],
		plans: [],
	})
})

test('projects : tags — animations, pages and plans, no duplicate, an item in several projects', async () => {
	await request('POST', '/api/projects', { title: 'Tags' })
	await request('POST', '/api/projects', { title: 'Tags 2' })
	assert.equal((await request('PUT', '/api/projects/tags/animations/nitrites-titre')).status, 200)
	await request('PUT', '/api/projects/tags/animations/nitrites-titre')
	await request('PUT', '/api/projects/tags-2/animations/nitrites-titre')
	await request('PUT', '/api/projects/tags/pages/outil')
	await request('PUT', '/api/projects/tags/plans/nitrites')
	assert.deepEqual(file('tags', 'project.json'), {
		title: 'Tags',
		sessions: [],
		animations: ['nitrites-titre'],
		pages: ['outil'],
		plans: ['nitrites'],
	})
	assert.deepEqual(file('tags-2', 'project.json').animations, ['nitrites-titre'])
	await request('DELETE', '/api/projects/tags/animations/nitrites-titre')
	assert.deepEqual(file('tags', 'project.json').animations, [])
	assert.deepEqual(file('tags-2', 'project.json').animations, ['nitrites-titre'])
	assert.equal((await request('PUT', '/api/projects/tags/animations/..')).status, 400)
})

test("projects : a turn's « Animation prête » / « Page prête » / « Plan prêt » lines are recorded in the project", async () => {
	await request('POST', '/api/projects', { title: 'Record' })
	const text = [
		'Voilà.',
		'Animation prête : [Titre](/animations/nitrites-titre/)',
		'**Page prête** : [Outil](/pages/outil/)',
		'Plan prêt : [Nitrites](/videos/nitrites/PLAN.md)',
		'```',
		'Animation prête : [Code](/animations/dans-du-code/)',
		'```',
	].join('\n')
	assert.deepEqual(resultsIn(text), { animations: ['nitrites-titre'], pages: ['outil'], plans: ['nitrites'] })
	await projects.record('record', text)
	await projects.record(
		'record',
		'Animation prête : [Titre](/animations/nitrites-titre/)\nAnimation prête : [B](/animations/b/)',
	)
	assert.deepEqual(file('record', 'project.json'), {
		title: 'Record',
		sessions: [],
		animations: ['nitrites-titre', 'b'],
		pages: ['outil'],
		plans: ['nitrites'],
	})
	await projects.record('absent', text)
	assert.equal(existsSync(join(work, 'projects', 'absent')), false)
})

test('projects : delete refused (409, in French, saying what is inside) unless only project.json + an unwritten CLAUDE.md', async () => {
	moved.length = 0
	await request('POST', '/api/projects', { title: 'Gamma' })
	await request('PUT', `/api/projects/gamma/sessions/${S2}`)
	writeFileSync(join(work, 'projects', 'gamma', 'CLAUDE.md'), '# Gamma\n- fond vert\n')
	mkdirSync(join(work, 'projects', 'gamma', 'sources'))
	let r = await request('DELETE', '/api/projects/gamma')
	assert.equal(r.status, 409)
	assert.equal(
		r.body.message,
		"Le dossier projects/gamma/ contient un CLAUDE.md écrit, le dossier sources/. Vide-le d'abord (dans Fichiers, ou demande à Claude), ou garde le projet : rien n'est effacé sans toi.",
	)
	assert.ok(existsSync(join(work, 'projects', 'gamma', 'CLAUDE.md')))
	rmSync(join(work, 'projects', 'gamma', 'sources'), { recursive: true })
	writeFileSync(join(work, 'projects', 'gamma', 'CLAUDE.md'), '  \n')
	r = await request('DELETE', '/api/projects/gamma')
	assert.equal(r.status, 200)
	assert.equal(existsSync(join(work, 'projects', 'gamma')), false)
	assert.deepEqual(moved.at(-1), [S2, null], 'its sessions go back « Sans projet »')
	await request('POST', '/api/projects', { title: 'Delta' })
	assert.equal((await request('DELETE', '/api/projects/delta')).status, 200, 'the untouched template counts as empty')
	assert.equal((await request('DELETE', '/api/projects/delta')).status, 404)
})
