// The chat in a project, with the real server/projects.mjs on a temporary
// /work and a Query double no richer than the SDK's : a session started in a
// project runs with the project's folder in additionalDirectories and the
// env that makes Claude Code load its CLAUDE.md ; its id lands in
// project.json at init ; its « … prête » lines tag the project ; resume
// finds the project ; a session outside any project gets neither ; moving
// the open session restarts `claude` with the new project.

import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PROJECT_CLAUDE_MD_ENV, createChat } from '../server/chat.mjs'
import { createProjects } from '../server/projects.mjs'

const SID = '33333333-3333-4333-8333-333333333333'
const OTHER = '44444444-4444-4444-8444-444444444444'
const settle = () => new Promise((r) => setTimeout(r, 20))
let root, work, projects, chat

function scriptedQuery(runs, script) {
	return ({ prompt, options }) => {
		const run = { options, prompts: [], closed: false }
		runs.push(run)
		async function* play() {
			for await (const msg of prompt) {
				run.prompts.push(msg.message.content)
				for (const m of script(msg.message.content, run)) yield m
			}
		}
		const q = play()
		q.interrupt = async () => {}
		q.close = () => {
			run.closed = true
			q.return()
		}
		q.getContextUsage = async () => ({ totalTokens: 1, maxTokens: 100 })
		return q
	}
}

function client() {
	const got = []
	return { got, send: (text) => got.push(JSON.parse(text)), of: (type) => got.filter((m) => m.type === type) }
}

const file = (nom) => JSON.parse(readFileSync(join(work, 'projects', nom, 'project.json'), 'utf8'))

before(async () => {
	root = mkdtempSync(join(tmpdir(), 'chat-projects-'))
	work = join(root, 'work')
	mkdirSync(work)
	projects = createProjects({ work, onSessionMoved: (id, nom) => chat?.sessionMoved(id, nom), log: () => {} })
	await projects.create('Nitrites')
	await projects.create('Autre')
})
after(() => rmSync(root, { recursive: true, force: true }))

function chatIn(script) {
	const runs = []
	chat = createChat({
		query: scriptedQuery(runs, script),
		getSessionMessages: async () => [],
		getToken: () => 'fake-token',
		version: 't',
		cwd: work,
		projects,
		log: () => {},
	})
	const c = client()
	chat.attach(c)
	return { c, runs }
}

const reply = (sid, text) => [
	{ type: 'system', subtype: 'init', session_id: sid },
	{ type: 'assistant', parent_tool_use_id: null, message: { content: [{ type: 'text', text }] } },
	{ type: 'result', subtype: 'success', is_error: false },
]

test('chat : a session started in a project loads its CLAUDE.md, is recorded at init, tags what it made', async () => {
	const { c, runs } = chatIn(() =>
		reply(
			SID,
			'Fait.\nAnimation prête : [Titre](/animations/nitrites-titre/)\nPlan prêt : [Plan](/videos/nitrites/PLAN.md)',
		),
	)
	await chat.handle(c, { type: 'new', project: 'nitrites' })
	assert.equal(c.of('state').at(-1).project, 'nitrites')
	await chat.handle(c, { type: 'send', text: 'crée le titre' })
	await settle()
	const { options } = runs[0]
	assert.deepEqual(options.additionalDirectories, [join(work, 'projects', 'nitrites')])
	assert.equal(options.env[PROJECT_CLAUDE_MD_ENV], '1')
	assert.equal(options.env.CLAUDE_CODE_OAUTH_TOKEN, 'fake-token')
	assert.deepEqual(options.settingSources, ['user', 'project', 'local'])
	assert.equal(options.cwd, work, 'still runs in /work')
	assert.deepEqual(file('nitrites').sessions, [SID])
	assert.deepEqual(file('nitrites').animations, ['nitrites-titre'])
	assert.deepEqual(file('nitrites').plans, ['nitrites'])
	assert.deepEqual(file('autre').animations, [])
	assert.ok(c.of('projects').length >= 1, 'the tabs are told to fetch the projects again')
	assert.equal(c.of('state').at(-1).sessionId, SID)
	assert.equal(c.of('state').at(-1).project, 'nitrites')
})

test("chat : resume finds the session's project and starts the same way ; a session in no project gets neither", async () => {
	const { c, runs } = chatIn(() => reply(SID, 'ok'))
	await chat.handle(c, { type: 'resume', sessionId: SID })
	assert.equal(runs[0].options.resume, SID)
	assert.deepEqual(runs[0].options.additionalDirectories, [join(work, 'projects', 'nitrites')])
	assert.equal(c.of('state').at(-1).project, 'nitrites')
	await chat.handle(c, { type: 'resume', sessionId: OTHER })
	assert.equal(runs[1].options.resume, OTHER)
	assert.equal(runs[1].options.additionalDirectories, undefined)
	assert.equal(runs[1].options.env[PROJECT_CLAUDE_MD_ENV], undefined)
	assert.equal(c.of('state').at(-1).project, null)
	await chat.handle(c, { type: 'new' })
	await chat.handle(c, { type: 'send', text: 'hors projet' })
	await settle()
	assert.equal(runs.at(-1).options.additionalDirectories, undefined)
	assert.equal(c.of('state').at(-1).project, null)
	await chat.handle(c, { type: 'new', project: '../etc' })
	assert.equal(c.of('state').at(-1).project, null, 'a bad name starts outside any project')
})

test("chat : moving the open session to another project restarts claude with that project's CLAUDE.md", async () => {
	const { c, runs } = chatIn(() => reply(SID, 'ok'))
	await chat.handle(c, { type: 'resume', sessionId: SID })
	assert.equal(runs.length, 1)
	await projects.add('autre', 'sessions', SID)
	assert.equal(runs[0].closed, true, 'the old claude is closed')
	assert.equal(c.of('state').at(-1).project, 'autre')
	await chat.handle(c, { type: 'send', text: 'suite' })
	await settle()
	assert.equal(runs[1].options.resume, SID)
	assert.deepEqual(runs[1].options.additionalDirectories, [join(work, 'projects', 'autre')])
	assert.deepEqual(file('nitrites').sessions, [])
	assert.deepEqual(file('autre').sessions, [SID])
})
