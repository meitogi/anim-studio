// « Reprendre avec le récap du studio » on the server (server/chat.mjs) : the
// recap built from the old session's stored messages (studioRecap, a fixture
// transcript), then a new empty session opened with it for the box, unsent —
// no turn asked of Claude in the old session nor in the new one.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { HANDOFF_PROMPT, createChat, studioRecap } from '../../server/chat.mjs'
import { LONG, RECAP, TRANSCRIPT } from './recap-transcript.mjs'

const SID = '11111111-2222-3333-4444-555555555555'
/** Lets the scripted runs play. */
const settle = () => new Promise((r) => setTimeout(r, 10))
const init = { type: 'system', subtype: 'init', session_id: SID }
const result = { type: 'result', subtype: 'success', is_error: false }

/**
 * A chat on a Query double : each `query()` is a run recording its options
 * and every prompt it reads (a prompt is what Claude would be asked).
 */
function chatWith({ stored = TRANSCRIPT, info = { summary: 'Le sel' } } = {}) {
	const runs = []
	const asked = []
	/** The SDK's `query()` double : one run per call. */
	const query = ({ prompt, options }) => {
		const run = { options, prompts: [], closed: false }
		runs.push(run)
		/** Each prompt read : the run records it and answers init + result. */
		async function* play() {
			for await (const msg of prompt) {
				run.prompts.push(msg.message.content)
				yield init
				yield result
			}
		}
		const q = play()
		q.interrupt = async () => {}
		q.close = () => {
			run.closed = true
			q.return()
		}
		q.getContextUsage = async () => ({ totalTokens: 1_000, maxTokens: 200_000 })
		return q
	}
	const chat = createChat({
		query,
		getSessionMessages: async (id, opts) => {
			asked.push(['messages', id, opts.dir])
			return stored
		},
		getSessionInfo: async (id, opts) => {
			asked.push(['info', id, opts.dir])
			return info
		},
		getToken: () => 'fake-token',
		version: 't',
		log: () => {},
	})
	const got = []
	const c = { got, send: (text) => got.push(JSON.parse(text)), of: (type) => got.filter((m) => m.type === type) }
	chat.attach(c)
	return { chat, c, runs, asked }
}

test('studioRecap : the /work files written or edited, deduped, the last 3 prompts, the title', () => {
	assert.equal(studioRecap({ messages: TRANSCRIPT, title: 'Le sel' }), RECAP)
})

test('studioRecap : at most 15 files, the last touched ; a prompt cut at 200 characters ; no title, no files', () => {
	const writes = Array.from({ length: 18 }, (_, i) => ({
		type: 'assistant',
		message: { content: [{ type: 'tool_use', name: 'Write', input: { file_path: `/work/f${i}.js` } }] },
		parent_tool_use_id: null,
	}))
	const lines = studioRecap({ messages: writes }).split('\n')
	assert.equal(lines[0], 'Récap écrit par le studio pour reprendre la session précédente.')
	assert.deepEqual(lines.slice(3), [...Array.from({ length: 15 }, (_, i) => `- /work/f${i + 3}.js`), '- … et 3 autres'])

	const one = LONG.trim().replace(/\s+/g, ' ')
	assert.ok(one.length > 200)
	assert.equal(
		studioRecap({ messages: [{ type: 'user', message: { content: LONG }, parent_tool_use_id: null }], title: 'X' }),
		[
			'Récap écrit par le studio pour reprendre la session « X ».',
			'',
			'Aucun fichier de /work écrit ni modifié.',
			'',
			'Ses derniers messages :',
			`- « ${one.slice(0, 200).trimEnd()}… »`,
		].join('\n'),
	)
})

test('recap : a new empty session gets the recap in its box, unsent ; nothing is asked of Claude', async () => {
	const { chat, c, runs, asked } = chatWith()
	await chat.handle(c, { type: 'send', text: 'avant' })
	await settle()
	await chat.handle(c, { type: 'recap' })
	await settle()
	assert.deepEqual(runs[0].prompts, ['avant'], 'no turn in the old session : no Claude call to write it')
	assert.deepEqual(asked, [
		['messages', SID, '/work'],
		['info', SID, '/work'],
	])
	assert.equal(runs[0].closed, true, 'the old session is closed')
	assert.equal(runs.length, 1, 'no run gets the recap : the new session starts when the person sends')
	const afterReset = c.got.slice(c.got.findIndex((m) => m.type === 'reset'))
	assert.deepEqual(
		afterReset.slice(0, 4).map((m) => m.type),
		['reset', 'state', 'activity', 'compose'],
	)
	assert.equal(afterReset[1].sessionId, null)
	assert.deepEqual(c.of('compose'), [{ type: 'compose', text: RECAP }])
	assert.deepEqual(
		c.of('user').map((u) => u.text),
		['avant'],
	)
	assert.ok(!runs.some((r) => r.prompts.includes(HANDOFF_PROMPT)))
})

test('recap : the custom title wins ; a new session with no id yet : nothing opens', async () => {
	const { chat, c, runs } = chatWith({ info: { customTitle: 'Mon titre', summary: 'Le sel' } })
	await chat.handle(c, { type: 'recap' })
	assert.equal(runs.length, 0, 'a new session has nothing to recap')
	await chat.handle(c, { type: 'send', text: 'avant' })
	await settle()
	await chat.handle(c, { type: 'recap' })
	await settle()
	assert.match(c.of('compose')[0].text, /^Récap écrit par le studio pour reprendre la session « Mon titre »\.\n/)
})
