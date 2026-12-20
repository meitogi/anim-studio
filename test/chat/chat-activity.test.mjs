// The chat's context gauge, compaction, « Nouvelle session » handoff and the
// Activité rows (sub-agents, background tasks), fed with messages shaped like
// the Agent SDK's own (sdk.d.ts : SDKTaskStartedMessage, SDKTaskProgressMessage,
// SDKTaskNotificationMessage, SDKCompactBoundaryMessage ; the order is the one
// a real CLI run produced against a mock API). Every test asserts the payload.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { HANDOFF_PROMPT, createChat } from '../../server/chat.mjs'

const SID = '11111111-2222-3333-4444-555555555555'
const settle = () => new Promise((r) => setTimeout(r, 10))

/**
 * A Query double no richer than the SDK's : an async iterator plus
 * interrupt(), close() and getContextUsage() (a subset of its answer). Each
 * prompt read from the streaming input plays `script(text, run)`.
 */
function scriptedQuery(runs, script) {
	return ({ prompt, options }) => {
		const run = { options, prompts: [], used: 40_000, max: 200_000, closed: false }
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
		q.getContextUsage = async () => ({ totalTokens: run.used, maxTokens: run.max })
		return q
	}
}

function client() {
	const got = []
	return { got, send: (text) => got.push(JSON.parse(text)), of: (type) => got.filter((m) => m.type === type) }
}

function chatWith(script, { stored = [] } = {}) {
	const runs = []
	const chat = createChat({
		query: scriptedQuery(runs, script),
		getSessionMessages: async () => stored,
		getToken: () => 'fake-token',
		version: 't',
		log: () => {},
	})
	const c = client()
	chat.attach(c)
	return { chat, c, runs }
}

const init = { type: 'system', subtype: 'init', session_id: SID }
const result = { type: 'result', subtype: 'success', is_error: false }
const lastRows = (c) => c.of('activity').at(-1).rows

test('activity : two sub-agents, their last steps, then done and failed', async () => {
	const { chat, c } = chatWith((text) => {
		if (text !== 'lance deux sous-agents') return [init, result]
		return [
			init,
			{
				type: 'assistant',
				parent_tool_use_id: null,
				message: {
					content: [
						{
							type: 'tool_use',
							id: 'toolu_ag_1',
							name: 'Agent',
							input: { description: 'Premier agent', prompt: 'p1', subagent_type: 'general-purpose' },
						},
						{
							type: 'tool_use',
							id: 'toolu_ag_2',
							name: 'Agent',
							input: { description: 'Second agent', prompt: 'p2', subagent_type: 'Explore' },
						},
					],
				},
			},
			{
				type: 'system',
				subtype: 'task_started',
				task_id: 'a54eb',
				tool_use_id: 'toolu_ag_1',
				description: 'Premier agent',
				subagent_type: 'general-purpose',
				is_backgrounded: true,
				task_type: 'local_agent',
				prompt: 'p1',
			},
			{
				type: 'system',
				subtype: 'task_started',
				task_id: 'a285e',
				tool_use_id: 'toolu_ag_2',
				description: 'Second agent',
				subagent_type: 'Explore',
				is_backgrounded: true,
				task_type: 'local_agent',
				prompt: 'p2',
			},
			{
				type: 'assistant',
				parent_tool_use_id: 'toolu_ag_1',
				message: {
					content: [
						{
							type: 'tool_use',
							id: 'toolu_s1',
							name: 'Bash',
							input: { command: 'sleep 2; echo sub', description: 'Sub step' },
						},
					],
				},
			},
			{
				type: 'assistant',
				parent_tool_use_id: 'toolu_ag_2',
				message: {
					content: [
						{
							type: 'text',
							text: "  Je regarde   les fichiers de scène avant de proposer quoi que ce soit, puis je résume ce que j'ai trouvé pour la suite.",
						},
					],
				},
			},
			result,
			{
				type: 'system',
				subtype: 'task_notification',
				task_id: 'a54eb',
				tool_use_id: 'toolu_ag_1',
				status: 'completed',
				output_file: '/tmp/x',
				summary: 'fini',
			},
			{
				type: 'system',
				subtype: 'task_notification',
				task_id: 'a285e',
				tool_use_id: 'toolu_ag_2',
				status: 'failed',
				output_file: '/tmp/y',
				summary: 'raté',
			},
		]
	})
	await chat.handle(c, { type: 'send', text: 'lance deux sous-agents' })
	await settle()
	const events = c.of('activity')
	// Right after the launch : both rows running, no step yet.
	const launched = events.find((e) => e.rows.length === 2)
	assert.deepEqual(
		launched.rows.map((r) => [r.id, r.kind, r.description, r.subagentType, r.state]),
		[
			['toolu_ag_1', 'agent', 'Premier agent', 'general-purpose', 'running'],
			['toolu_ag_2', 'agent', 'Second agent', 'Explore', 'running'],
		],
	)
	// Last steps while running (one tool call ; the first words of a text).
	const stepped = events.find((e) => e.rows[1]?.lastStep && e.rows[1].state === 'running')
	assert.equal(stepped.rows[0].lastStep, 'Bash · sleep 2; echo sub')
	assert.equal(
		stepped.rows[1].lastStep,
		'Je regarde les fichiers de scène avant de proposer quoi que ce soit, puis je rés',
	)
	const [one, two] = lastRows(c)
	assert.equal(one.state, 'done')
	assert.equal(two.state, 'failed')
	assert.equal(typeof one.started, 'number')
	assert.ok(one.ended >= one.started)
	// The sub-agents' own messages never reach the chat as text or tool chips.
	assert.deepEqual(c.of('delta'), [])
	assert.deepEqual(
		c.of('tool').map((t) => t.summary),
		['Agent · Premier agent', 'Agent · Second agent'],
	)
})

test('activity : a background Bash and a task the SDK alone reports ; ambient tasks are left out', async () => {
	const { chat, c } = chatWith(() => [
		init,
		{
			type: 'assistant',
			parent_tool_use_id: null,
			message: {
				content: [
					{
						type: 'tool_use',
						id: 'toolu_bg_1',
						name: 'Bash',
						input: { command: 'sleep 20', description: 'Attente en fond', run_in_background: true },
					},
				],
			},
		},
		// A plain Bash call is not a task.
		{
			type: 'assistant',
			parent_tool_use_id: null,
			message: { content: [{ type: 'tool_use', id: 'toolu_fg', name: 'Bash', input: { command: 'ls' } }] },
		},
		{
			type: 'system',
			subtype: 'task_started',
			task_id: 'bgx6e8pba',
			tool_use_id: 'toolu_bg_1',
			description: 'Attente en fond',
			is_backgrounded: true,
			task_type: 'local_bash',
		},
		{
			type: 'system',
			subtype: 'task_started',
			task_id: 'mon1',
			description: 'Surveille le rendu',
			task_type: 'monitor',
		},
		{
			type: 'system',
			subtype: 'task_started',
			task_id: 'amb1',
			description: 'Housekeeping',
			task_type: 'local_bash',
			ambient: true,
		},
		{
			type: 'system',
			subtype: 'task_progress',
			task_id: 'mon1',
			description: 'Running',
			usage: { total_tokens: 0, tool_uses: 0, duration_ms: 5 },
			summary: '3 images rendues',
		},
		result,
		{
			type: 'system',
			subtype: 'task_notification',
			task_id: 'bgx6e8pba',
			tool_use_id: 'toolu_bg_1',
			status: 'completed',
			output_file: '/tmp/o',
			summary: 'Background command completed (exit code 0)',
			duration_ms: 20004,
		},
		{
			type: 'system',
			subtype: 'task_notification',
			task_id: 'mon1',
			status: 'stopped',
			output_file: '/tmp/m',
			summary: 'stopped',
		},
	])
	await chat.handle(c, { type: 'send', text: 'BG' })
	await settle()
	assert.deepEqual(
		lastRows(c).map((r) => [r.id, r.kind, r.description, r.state, r.lastStep]),
		[
			['toolu_bg_1', 'task', 'Attente en fond', 'done', ''],
			['mon1', 'task', 'Surveille le rendu', 'failed', '3 images rendues'],
		],
	)
})

test('activity : the next turn drops what ended and keeps what runs ; a late tab gets the list', async () => {
	const { chat, c } = chatWith((text) =>
		text === 'un'
			? [
					init,
					{
						type: 'assistant',
						parent_tool_use_id: null,
						message: {
							content: [
								{ type: 'tool_use', id: 'toolu_a', name: 'Agent', input: { description: 'Long', prompt: 'x' } },
								{ type: 'tool_use', id: 'toolu_b', name: 'Task', input: { description: 'Court', prompt: 'y' } },
							],
						},
					},
					{
						type: 'system',
						subtype: 'task_started',
						task_id: 'tb',
						tool_use_id: 'toolu_b',
						description: 'Court',
						task_type: 'local_agent',
					},
					{
						type: 'system',
						subtype: 'task_notification',
						task_id: 'tb',
						tool_use_id: 'toolu_b',
						status: 'completed',
						output_file: '',
						summary: '',
					},
					result,
				]
			: [result],
	)
	await chat.handle(c, { type: 'send', text: 'un' })
	await settle()
	assert.deepEqual(
		lastRows(c).map((r) => r.state),
		['running', 'done'],
	)
	const late = client()
	chat.attach(late)
	assert.deepEqual(
		late.of('activity')[0].rows.map((r) => r.id),
		['toolu_a', 'toolu_b'],
	)
	await chat.handle(c, { type: 'send', text: 'deux' })
	assert.deepEqual(
		lastRows(c).map((r) => [r.id, r.state]),
		[['toolu_a', 'running']],
	)
	// A new session : the list empties.
	await chat.handle(c, { type: 'new' })
	assert.deepEqual(lastRows(c), [])
})

test('activity : an Agent call that fails at launch is marked failed', async () => {
	const { chat, c } = chatWith(() => [
		init,
		{
			type: 'assistant',
			parent_tool_use_id: null,
			message: {
				content: [
					{
						type: 'tool_use',
						id: 'toolu_x',
						name: 'Agent',
						input: { description: 'Mauvais type', prompt: 'x', subagent_type: 'nope' },
					},
				],
			},
		},
		{
			type: 'user',
			parent_tool_use_id: null,
			message: {
				role: 'user',
				content: [{ type: 'tool_result', tool_use_id: 'toolu_x', is_error: true, content: 'Agent type not found' }],
			},
		},
		result,
	])
	await chat.handle(c, { type: 'send', text: 'go' })
	await settle()
	assert.deepEqual(
		lastRows(c).map((r) => [r.id, r.state, r.subagentType]),
		[['toolu_x', 'failed', 'nope']],
	)
})

test('context : read after each turn, sent to a late tab, refreshed on compaction', async () => {
	const { chat, c, runs } = chatWith((text, run) => {
		if (text === '/compact') {
			run.used = 9_000
			return [
				{
					type: 'system',
					subtype: 'compact_boundary',
					compact_metadata: { trigger: 'manual', pre_tokens: 170_000, post_tokens: 2_923 },
				},
				result,
			]
		}
		run.used = 170_000
		return [init, result]
	})
	await chat.handle(c, { type: 'send', text: 'bonjour' })
	await settle()
	assert.deepEqual(c.of('context').at(-1), { type: 'context', used: 170_000, max: 200_000, percent: 85 })
	const late = client()
	chat.attach(late)
	assert.deepEqual(late.of('context'), [{ type: 'context', used: 170_000, max: 200_000, percent: 85 }])

	await chat.handle(c, { type: 'compact' })
	await settle()
	assert.equal(runs[0].prompts.at(-1), '/compact')
	assert.deepEqual(
		c.of('user').map((u) => u.text),
		['bonjour'],
		"/compact is not shown as the person's message",
	)
	assert.deepEqual(c.of('compacted'), [{ type: 'compacted', trigger: 'manual', preTokens: 170_000, postTokens: 2_923 }])
	assert.deepEqual(c.of('context').at(-1), { type: 'context', used: 9_000, max: 200_000, percent: 5 })
	assert.equal(runs.length, 1, 'the same query')
})

test('compact and handoff wait for the end of the running answer', async () => {
	const { chat, c, runs } = chatWith(() => [init])
	await chat.handle(c, { type: 'send', text: 'long' })
	await settle()
	await chat.handle(c, { type: 'compact' })
	await chat.handle(c, { type: 'handoff' })
	assert.deepEqual(runs[0].prompts, ['long'])
	assert.deepEqual(
		c.of('error').map((e) => e.message),
		['Attends la fin de la réponse en cours.', 'Attends la fin de la réponse en cours.'],
	)
})

test('handoff : the session writes its paragraph, a new empty session gets it in its box, unsent', async () => {
	const PARAGRAPH = 'On a fait le logo animé dans /work/anims/logo ; il reste le fondu de fin.'
	const { chat, c, runs } = chatWith((text) => {
		if (text === HANDOFF_PROMPT) {
			return [
				{
					type: 'assistant',
					parent_tool_use_id: null,
					message: { content: [{ type: 'text', text: `  ${PARAGRAPH}\n` }] },
				},
				result,
			]
		}
		return [init, result]
	})
	await chat.handle(c, { type: 'send', text: 'avant' })
	await settle()
	await chat.handle(c, { type: 'handoff' })
	await settle()
	assert.deepEqual(runs[0].prompts, ['avant', HANDOFF_PROMPT])
	assert.equal(runs[0].closed, true, 'the old session is closed')
	assert.equal(runs.length, 1, 'no run gets the paragraph : nothing is asked of Claude in the new session')
	const afterReset = c.got.slice(c.got.findIndex((m) => m.type === 'reset'))
	assert.deepEqual(
		afterReset.slice(0, 4).map((m) => m.type),
		['reset', 'state', 'activity', 'compose'],
	)
	assert.equal(afterReset[1].sessionId, null, 'a new session, no id yet')
	assert.deepEqual(afterReset[3], { type: 'compose', text: PARAGRAPH }, 'the paragraph, trimmed, for the box')
	assert.deepEqual(
		c.of('user').map((u) => u.text),
		['avant'],
		'neither the handoff prompt nor the paragraph is a message',
	)
	await chat.handle(c, { type: 'send', text: `${PARAGRAPH}\n\nla suite` })
	await settle()
	assert.equal(runs.length, 2, 'sent by the person : the new session starts then')
	assert.equal(runs[1].options.resume, undefined, 'a new session, not a resume')
	assert.deepEqual(runs[1].prompts, [`${PARAGRAPH}\n\nla suite`])
})

test('handoff : an empty reply keeps the session and says so', async () => {
	const { chat, c, runs } = chatWith((text) =>
		text === HANDOFF_PROMPT ? [{ ...result, is_error: true }] : [init, result],
	)
	await chat.handle(c, { type: 'send', text: 'avant' })
	await settle()
	await chat.handle(c, { type: 'handoff' })
	await settle()
	assert.equal(runs.length, 1)
	assert.equal(c.of('reset').length, 0)
	assert.equal(c.of('error').at(-1).message, "Le résumé pour la nouvelle session n'a pas pu être écrit.")
})

test('resume : the gauge is read from the resumed session before any turn', async () => {
	const { chat, c, runs } = chatWith(() => [result])
	await chat.handle(c, { type: 'resume', sessionId: SID })
	await settle()
	assert.equal(runs[0].options.resume, SID)
	assert.deepEqual(runs[0].prompts, [], 'no message sent to Claude')
	assert.deepEqual(c.of('context'), [{ type: 'context', used: 40_000, max: 200_000, percent: 20 }])
})
