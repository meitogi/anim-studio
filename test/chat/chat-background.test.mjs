// Several sessions at once : one query per session, each tab follows the
// session it shows, a status of every live session for every tab, a cap on
// the turns running together, and everything that acted on « the » session
// (project move, deletion, token change, handoff) acting on the right one.
// The Query double is no richer than the SDK's : an async iterator plus
// interrupt(), close() and getContextUsage(). Every test asserts payloads.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CAP_MESSAGE, HANDOFF_PROMPT, MAX_RUNNING, createChat } from '../../server/chat.mjs'

const A = 'aaaaaaaa-0000-4000-8000-000000000001'
const B = 'bbbbbbbb-0000-4000-8000-000000000002'
const C = 'cccccccc-0000-4000-8000-000000000003'
const D = 'dddddddd-0000-4000-8000-000000000004'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/** Waits until `ok()` ; fails fast, saying what it waited for. */
async function until(ok, what, ms = 3000) {
	const end = Date.now() + ms
	while (!ok()) {
		if (Date.now() > end) throw new Error(`timed out waiting for ${what}`)
		await sleep(2)
	}
}

const QUESTION = {
	questions: [
		{
			question: 'Quel fond ?',
			header: 'Fond',
			multiSelect: false,
			options: [
				{ label: 'Noir', description: '' },
				{ label: 'Vert', description: '' },
			],
		},
	],
}

/**
 * Each prompt plays : init, a Bash tool call `echo <tag>`, an
 * AskUserQuestion when the prompt says ASK, then `words` text deltas
 * « <tag>-w<i> » `delay` ms apart (`words` : a count, or one per prompt
 * text ; cut short by interrupt()), the whole
 * assistant message and a result. <tag> is the prompt's first word. A new
 * session takes the next id of `ids`.
 */
function slowQuery(runs, { ids, words = 30, delay = 3 }) {
	let next = 0
	return ({ prompt, options }) => {
		const run = {
			options,
			prompts: [],
			closed: false,
			interrupted: false,
			results: 0,
			id: options.resume || ids[next++],
		}
		runs.push(run)
		async function* play() {
			for await (const msg of prompt) {
				const text = msg.message.content
				run.prompts.push(text)
				run.interrupted = false
				const tag = text.split(' ')[0]
				yield { type: 'system', subtype: 'init', session_id: run.id }
				yield {
					type: 'assistant',
					parent_tool_use_id: null,
					message: {
						content: [{ type: 'tool_use', id: `toolu_${tag}`, name: 'Bash', input: { command: `echo ${tag}` } }],
					},
				}
				if (text.includes('ASK'))
					run.decision = await options.canUseTool('AskUserQuestion', QUESTION, { signal: new AbortController().signal })
				let all = ''
				const n = typeof words === 'function' ? words(text) : words
				for (let i = 0; i < n && !run.interrupted; i++) {
					await sleep(delay)
					const w = `${tag}-w${i} `
					all += w
					yield {
						type: 'stream_event',
						parent_tool_use_id: null,
						event: { type: 'content_block_delta', delta: { type: 'text_delta', text: w } },
					}
				}
				yield { type: 'assistant', parent_tool_use_id: null, message: { content: [{ type: 'text', text: all }] } }
				// Counted before the result : a query closed at its result never resumes after the yield.
				run.results++
				yield {
					type: 'result',
					subtype: run.interrupted ? 'error_during_execution' : 'success',
					is_error: run.interrupted,
				}
			}
		}
		const q = play()
		q.interrupt = async () => {
			run.interrupted = true
		}
		q.close = () => {
			run.closed = true
			q.return()
		}
		q.getContextUsage = async () => ({ totalTokens: 10, maxTokens: 100 })
		return q
	}
}

function client() {
	const got = []
	return {
		got,
		send: (text) => got.push(JSON.parse(text)),
		of: (type) => got.filter((m) => m.type === type),
		mark: () => got.length,
	}
}

function setup(opts = {}, { stored = {}, token = 'fake-token' } = {}) {
	const runs = []
	const tokenBox = { value: token }
	const chat = createChat({
		query: slowQuery(runs, { ids: [A, B, C, D], ...opts }),
		getSessionMessages: async (id) => stored[id] || [],
		getToken: () => tokenBox.value,
		version: 't',
		log: () => {},
	})
	return { chat, runs, tokenBox }
}
const attach = (chat) => {
	const c = client()
	chat.attach(c)
	return c
}
const deltas = (msgs, from = 0) =>
	msgs
		.slice(from)
		.filter((m) => m.type === 'delta')
		.map((m) => m.text)
		.join('')
const runOf = (runs, id) => runs.find((r) => r.id === id)
const lastStatus = (c) => c.of('status').at(-1).sessions
const statusOf = (c, id) => lastStatus(c).find((s) => s.id === id)

test('one query per session : opening another session cuts nothing ; Stop acts on the shown one only', async () => {
	const { chat, runs } = setup({ words: 60, delay: 3 })
	const c = attach(chat)
	await chat.handle(c, { type: 'send', text: 'A go' })
	await until(() => deltas(c.got).includes('A-w3'), 'A streaming')
	const atSwitch = c.mark()
	await chat.handle(c, { type: 'new' })
	await chat.handle(c, { type: 'send', text: 'B go' })
	await until(() => deltas(c.got).includes('B-w3'), 'B streaming')
	assert.equal(runs.length, 2, 'B has its own query')
	assert.equal(runOf(runs, A).closed, false, 'A is not closed by « new »')
	assert.equal(runOf(runs, B).options.resume, undefined, 'B is a new session')
	await chat.handle(c, { type: 'stop' })
	await until(() => c.of('result').length === 1, "B's result")
	assert.equal(runOf(runs, B).interrupted, true)
	assert.equal(runOf(runs, A).interrupted, false, 'Stop from B leaves A running')
	assert.deepEqual(c.of('result').at(-1), { type: 'result', subtype: 'error_during_execution', isError: true })
	// A ends its turn on its own, then is closed : nobody shows it.
	await until(() => runOf(runs, A).results === 1, "A's result")
	await until(() => runOf(runs, A).closed, 'A closed after its turn')
	assert.equal(deltas(c.got, atSwitch).includes('A-w'), false, 'nothing of A reaches the tab on B')
	assert.equal(statusOf(c, A), undefined, 'A leaves the status once closed')
	assert.equal(statusOf(c, B).running, false)
})

test('each client follows one session : X on A, Y on B, Z on A — no word, no tool of the other', async () => {
	const { chat, runs } = setup(
		{ words: 40, delay: 3 },
		{ stored: { [A]: [{ type: 'user', message: { content: 'A go' } }] } },
	)
	const x = attach(chat)
	const y = attach(chat)
	await chat.handle(x, { type: 'send', text: 'A go' })
	await until(() => deltas(x.got).includes('A-w1'), 'A streaming')
	// Y was on the same session as X when it connected : it moves to a new one.
	const yFrom = y.mark()
	await chat.handle(y, { type: 'new' })
	await chat.handle(y, { type: 'send', text: 'B go' })
	const z = attach(chat)
	await chat.handle(z, { type: 'resume', sessionId: A })
	const xFrom = x.mark()
	await until(() => runs.every((r) => r.results === 1), 'both turns')
	const xText = JSON.stringify(x.got.slice(xFrom))
	const yText = JSON.stringify(y.got.slice(yFrom))
	assert.equal(xText.includes('B-w'), false, 'no B delta on X')
	assert.equal(xText.includes('Bash · echo B'), false, 'no B tool on X')
	assert.equal(yText.includes('A-w'), false, 'no A delta on Y')
	assert.equal(yText.includes('Bash · echo A'), false, 'no A tool on Y')
	assert.match(deltas(y.got, yFrom), /B-w39 $/, 'Y got all of B')
	assert.deepEqual(
		y
			.of('tool')
			.map((t) => t.summary)
			.filter((s) => s.endsWith('B')),
		['Bash · echo B'],
	)
	assert.match(deltas(x.got), /A-w39 $/, 'X got all of A')
	assert.match(deltas(z.got), /A-w39 $/, "Z, the second tab on A, gets A's stream too")
	assert.equal(deltas(z.got).includes('B-w'), false)
	assert.deepEqual(x.of('result').length, 1)
	assert.deepEqual(y.of('result').length, 1)
	// The token never reaches a tab ; it is in each child's env only.
	for (const r of runs) assert.equal(r.options.env.CLAUDE_CODE_OAUTH_TOKEN, 'fake-token')
	for (const c of [x, y, z]) assert.equal(JSON.stringify(c.got).includes('fake-token'), false)
})

test('status : ids and flags only, to every tab ; a running session opened mid-turn shows its history, the streaming text, its pending question', async () => {
	const stored = {
		[A]: [
			{ type: 'user', parent_tool_use_id: null, message: { content: 'A ASK' } },
			{
				type: 'assistant',
				parent_tool_use_id: null,
				message: { content: [{ type: 'text', text: 'Avant la question.' }] },
			},
		],
	}
	const { chat, runs } = setup({ words: 40, delay: 4 }, { stored })
	const x = attach(chat)
	const y = attach(chat)
	await chat.handle(y, { type: 'new' })
	const before = Date.now()
	await chat.handle(x, { type: 'send', text: 'A ASK' })
	await until(() => x.of('ask').length === 1, 'the question')
	const s = statusOf(y, A)
	assert.deepEqual(Object.keys(s).sort(), ['id', 'running', 'since', 'waiting'], 'nothing but ids and flags')
	assert.equal(s.running, true)
	assert.equal(s.waiting, true)
	assert.ok(s.since >= before && s.since <= Date.now())
	assert.equal(typeof y.of('status').at(-1).now, 'number')
	assert.equal(y.of('ask').length, 0, 'the question itself goes to the tabs on A only')

	// Y opens A while it waits : the card comes with the state, and Y can answer.
	await chat.handle(y, { type: 'resume', sessionId: A })
	const history = y.of('history').at(-1)
	assert.deepEqual(history.messages, [
		{ role: 'user', text: 'A ASK' },
		{ role: 'assistant', text: 'Avant la question.' },
	])
	assert.equal(history.running, true, 'the page leaves out « Session reprise » mid-turn')
	const pending = y.of('state').at(-1).pending
	assert.equal(pending.length, 1)
	assert.equal(pending[0].type, 'ask')
	assert.equal(pending[0].questions[0].question, 'Quel fond ?')
	await chat.handle(y, { type: 'answer', id: pending[0].id, answers: { 'Quel fond ?': 'Vert' } })
	await until(() => deltas(x.got).includes('A-w5'), 'A streaming again')
	assert.deepEqual(runOf(runs, A).decision.updatedInput.answers, { 'Quel fond ?': 'Vert' })
	assert.equal(statusOf(x, A).waiting, false)
	assert.ok(x.of('answered').length >= 1, "X's card is locked too")

	// A third tab opens A mid-message : the words streamed so far, then the rest live.
	const z = attach(chat)
	await chat.handle(z, { type: 'new' })
	await chat.handle(z, { type: 'resume', sessionId: A })
	const streaming = z.of('history').at(-1).streaming
	assert.match(streaming, /^A-w0 A-w1 /)
	await until(() => runOf(runs, A).results === 1, "A's result")
	assert.equal(
		streaming + deltas(z.got),
		deltas(x.got).slice(deltas(x.got).indexOf('A-w0')),
		'nothing lost, nothing twice',
	)
	assert.equal(statusOf(x, A).running, false)
	assert.equal(statusOf(x, A).since, null)
	assert.equal(chat.running(A), false)
})

test(`cap : at most ${MAX_RUNNING} turns at once ; a 4th is refused with the text back ; a message into a running session is queued`, async () => {
	const { chat, runs } = setup({ words: 200, delay: 3 })
	const tabs = []
	for (const tag of ['A', 'B', 'C']) {
		const t = attach(chat)
		await chat.handle(t, { type: 'new' })
		await chat.handle(t, { type: 'send', text: `${tag} go` })
		tabs.push(t)
	}
	await until(() => runs.length === 3 && runs.every((r) => r.id), 'three running')
	const d = attach(chat)
	await chat.handle(d, { type: 'new' })
	await chat.handle(d, { type: 'send', text: 'D go' })
	assert.equal(runs.length, 3, 'no 4th query')
	assert.deepEqual(d.of('error'), [{ type: 'error', message: CAP_MESSAGE, text: 'D go' }])
	assert.match(CAP_MESSAGE, /3 sessions/)
	await chat.handle(tabs[0], { type: 'send', text: 'A encore' })
	assert.equal(tabs[0].of('error').length, 0)
	assert.equal(tabs[0].of('user').at(-1).text, 'A encore', 'queued in the running session')
	assert.equal(runs.length, 3)
	// One ends : the 4th can go.
	await chat.handle(tabs[1], { type: 'stop' })
	await until(() => !chat.running(B), 'B stopped')
	await chat.handle(d, { type: 'send', text: 'D go' })
	assert.equal(runs.length, 4)
	for (const t of [...tabs, d]) await chat.handle(t, { type: 'stop' })
})

test('server restart : a fresh chat has no session running', () => {
	const { chat } = setup()
	const c = attach(chat)
	assert.deepEqual(c.of('status')[0].sessions, [{ id: null, running: false, since: null, waiting: false }])
	assert.equal(c.of('state')[0].busy, false)
	assert.equal(chat.running(A), false)
})

test("sessionMoved : the moved session's own record ; running → restarts after its turn, idle → at once", async () => {
	const { chat, runs } = setup({ words: (t) => (t === 'A go' ? 80 : 5), delay: 3 })
	const x = attach(chat)
	await chat.handle(x, { type: 'send', text: 'A go' })
	await until(() => deltas(x.got).includes('A-w1'), 'A streaming')
	const y = attach(chat)
	await chat.handle(y, { type: 'new' })
	await chat.handle(y, { type: 'send', text: 'B go' })
	await until(() => runOf(runs, B)?.results === 1, 'B idle')
	chat.sessionMoved(A, 'nitrites')
	assert.equal(runOf(runs, A).closed, false, 'A runs on')
	assert.equal(x.of('state').at(-1).project, 'nitrites')
	assert.equal(y.of('state').at(-1).project, null, 'B untouched')
	await until(() => runOf(runs, A).closed, 'A closed after its turn')
	assert.equal(runOf(runs, A).results, 1, 'its turn was not cut')
	chat.sessionMoved(B, 'autre')
	assert.equal(runOf(runs, B).closed, true, 'idle B restarts at its next message')
	await chat.handle(x, { type: 'send', text: 'A suite' })
	await until(() => runs.length === 3, 'A restarted')
	assert.equal(runs[2].options.resume, A)
	assert.deepEqual(runs[2].options.additionalDirectories, ['/work/projects/nitrites'])
	await until(() => runs[2].results === 1, "A's turn")
})

test('forget : every running session among ids refused ; an idle shown one gives way to a new empty session for its tabs only', async () => {
	const { chat, runs } = setup({ words: 200, delay: 3 })
	const tabs = {}
	for (const tag of ['A', 'B', 'C']) {
		const t = attach(chat)
		await chat.handle(t, { type: 'new' })
		await chat.handle(t, { type: 'send', text: `${tag} go` })
		tabs[tag] = t
	}
	await until(() => runs.length === 3 && runs.every((r) => r.id), 'three running')
	await chat.handle(tabs.C, { type: 'stop' })
	await until(() => !chat.running(C), 'C idle')
	const from = { A: tabs.A.mark(), C: tabs.C.mark() }
	assert.deepEqual(chat.forget([A, B, C, D]), [A, B], 'both running ones refused')
	assert.equal(runOf(runs, C).closed, true)
	assert.deepEqual(
		tabs.C.got
			.slice(from.C)
			.filter((m) => m.type === 'reset' || m.type === 'state')
			.map((m) => (m.type === 'state' ? m.sessionId : m.type)),
		['reset', null],
	)
	assert.equal(
		tabs.A.got.slice(from.A).some((m) => m.type === 'reset'),
		false,
		"A's tab untouched",
	)
	assert.equal(runOf(runs, A).closed, false)
	for (const t of [tabs.A, tabs.B]) await chat.handle(t, { type: 'stop' })
})

test('tokenChanged : idle sessions closed at once ; running ones finish their turn, then restart with the new token', async () => {
	const { chat, runs, tokenBox } = setup({ words: (t) => (t === 'B go' ? 80 : 5), delay: 3 })
	const x = attach(chat)
	await chat.handle(x, { type: 'send', text: 'A go' })
	await until(() => runOf(runs, A)?.results === 1, 'A idle')
	const y = attach(chat)
	await chat.handle(y, { type: 'new' })
	await chat.handle(y, { type: 'send', text: 'B go' })
	await until(() => deltas(y.got).includes('B-w1'), 'B streaming')
	tokenBox.value = 'new-token'
	chat.tokenChanged()
	assert.equal(runOf(runs, A).closed, true, 'idle A closed')
	assert.equal(runOf(runs, B).closed, false, 'running B not cut')
	await until(() => runOf(runs, B).closed, 'B closed after its turn')
	assert.equal(runOf(runs, B).results, 1)
	assert.equal(runOf(runs, B).interrupted, false)
	await chat.handle(y, { type: 'send', text: 'B suite' })
	await until(() => runs.length === 3, 'B restarted')
	assert.equal(runs[2].options.resume, B)
	assert.equal(runs[2].options.env.CLAUDE_CODE_OAUTH_TOKEN, 'new-token')
	await until(() => runs[2].results === 1, "B's turn")
})

test('handoff : the new session opens for the tabs that showed the old one ; a tab on another session is untouched', async () => {
	const PARAGRAPH = 'Le logo est fait ; il reste le fondu.'
	const runs = []
	const ids = [A, B, C]
	let next = 0
	const query = ({ prompt, options }) => {
		const run = { options, prompts: [], closed: false, id: options.resume || ids[next++] }
		runs.push(run)
		async function* play() {
			for await (const msg of prompt) {
				run.prompts.push(msg.message.content)
				yield { type: 'system', subtype: 'init', session_id: run.id }
				const text = msg.message.content === HANDOFF_PROMPT ? PARAGRAPH : `ok ${run.id}`
				yield { type: 'assistant', parent_tool_use_id: null, message: { content: [{ type: 'text', text }] } }
				yield { type: 'result', subtype: 'success', is_error: false }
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
	const chat = createChat({
		query,
		getSessionMessages: async () => [],
		getToken: () => 't',
		version: 't',
		log: () => {},
	})
	const x = attach(chat)
	const x2 = attach(chat)
	await chat.handle(x, { type: 'send', text: 'avant' })
	await until(() => x.of('result').length === 1, "A's turn")
	const y = attach(chat)
	await chat.handle(y, { type: 'new' })
	await chat.handle(y, { type: 'send', text: 'ailleurs' })
	await until(() => y.of('result').length === 1, "B's turn")
	const yFrom = y.mark()
	await chat.handle(x, { type: 'handoff' })
	await until(() => x.of('compose').length === 1, 'the handoff written, the new session shown')
	for (const t of [x, x2]) {
		assert.equal(t.of('reset').length, 1, 'both tabs on A move')
		assert.equal(t.of('state').at(-1).sessionId, null, 'a new session, no id until it is sent')
		assert.deepEqual(t.of('compose'), [{ type: 'compose', text: PARAGRAPH }], 'both tabs get the paragraph for the box')
		assert.deepEqual(
			t.of('user').map((u) => u.text),
			['avant'],
		)
	}
	assert.equal(runs.length, 2, 'no run gets the paragraph')
	assert.equal(
		y.got.slice(yFrom).some((m) => ['reset', 'user', 'delta', 'compose'].includes(m.type)),
		false,
		'Y untouched',
	)
	assert.equal(runs.find((r) => r.id === A).closed, true, 'A, shown by nobody now, is closed')
})
