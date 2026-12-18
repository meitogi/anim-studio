// The account's 5-hour and weekly windows and the cache timer, on the server.
// Two sources (sdk.d.ts) : the stream's `rate_limit_event` (SDKRateLimitEvent)
// and Query.usage_EXPERIMENTAL_MAY_CHANGE_DO_NOT_RELY_ON_THIS_API_YET()
// (SDKControlGetUsageResponse). MEASURED below is a rate_limit_event the
// bundled CLI (2.1.337) wrote against a mock API sending
// anthropic-ratelimit-unified-5h-* / -7d-* headers : it carries every window
// in `unifiedWindows`, a field the d.ts does not declare.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createChat, windowsFromEvent, windowsFromUsage } from '../../server/chat.mjs'

const settle = () => new Promise((r) => setTimeout(r, 10))
const SID = '11111111-2222-3333-4444-555555555555'

const MEASURED = {
	type: 'rate_limit_event',
	rate_limit_info: {
		status: 'allowed',
		resetsAt: 1796742907,
		rateLimitType: 'five_hour',
		isUsingOverage: false,
		unifiedWindows: {
			five_hour: { utilization: 0.37, resetsAt: 1796742907, status: 'allowed' },
			seven_day: { utilization: 0.12, resetsAt: 1797077707, status: 'allowed' },
		},
	},
	uuid: '6f8f0f2a-f97b-4d24-a04c-c262304759fa',
	session_id: '186b4133-62af-4af8-95f6-0e08e446f43a',
}

test('rate_limit_event : every window the CLI read from the headers', () => {
	assert.deepEqual(windowsFromEvent(MEASURED.rate_limit_info), {
		five_hour: { percent: 37, resetsAt: 1796742907000, status: 'allowed' },
		seven_day: { percent: 12, resetsAt: 1797077707000, status: 'allowed' },
	})
})

test('rate_limit_event : only the declared fields name one window ; overage is not a window', () => {
	assert.deepEqual(
		windowsFromEvent({ status: 'rejected', rateLimitType: 'seven_day', utilization: 1, resetsAt: 1797077707 }),
		{
			seven_day: { percent: 100, resetsAt: 1797077707000, status: 'rejected' },
		},
	)
	assert.deepEqual(windowsFromEvent({ status: 'allowed_warning', rateLimitType: 'overage', utilization: 0.9 }), {})
	assert.deepEqual(
		windowsFromEvent({ status: 'allowed', rateLimitType: 'five_hour' }),
		{},
		'no utilization : nothing to show',
	)
})

test('usage_EXPERIMENTAL : the windows when available, null without the profile scope', () => {
	assert.equal(windowsFromUsage({ subscription_type: null, rate_limits_available: false, rate_limits: null }), null)
	assert.deepEqual(
		windowsFromUsage({
			subscription_type: 'max',
			rate_limits_available: true,
			rate_limits: {
				five_hour: { utilization: 41, resets_at: '2026-12-08T15:20:00.000Z' },
				seven_day: { utilization: 100, utilization_precise: 99.8, resets_at: '2026-12-14T09:00:00.000Z' },
				seven_day_sonnet: null,
			},
		}),
		{
			five_hour: { percent: 41, resetsAt: Date.parse('2026-12-08T15:20:00.000Z'), status: 'allowed' },
			seven_day: { percent: 100, resetsAt: Date.parse('2026-12-14T09:00:00.000Z'), status: 'rejected' },
		},
	)
})

/**
 * A Query double no richer than the SDK's : an async iterator plus
 * interrupt(), close(), getContextUsage() and, when given, the usage method.
 * Each prompt plays `script(text)`.
 */
function chatWith(script, usage) {
	const query = ({ prompt }) => {
		async function* play() {
			for await (const msg of prompt) for (const m of script(msg.message.content)) yield m
		}
		const q = play()
		q.interrupt = async () => {}
		q.close = () => q.return()
		q.getContextUsage = async () => ({ totalTokens: 1000, maxTokens: 200_000 })
		if (usage) q.usage_EXPERIMENTAL_MAY_CHANGE_DO_NOT_RELY_ON_THIS_API_YET = usage
		return q
	}
	const logs = []
	const chat = createChat({
		query,
		getSessionMessages: async () => [],
		getToken: () => 'fake-token',
		version: 't',
		log: (l) => logs.push(l),
	})
	const got = []
	const c = { send: (text) => got.push(JSON.parse(text)), of: (type) => got.filter((m) => m.type === type) }
	chat.attach(c)
	return { chat, c, logs }
}

const init = { type: 'system', subtype: 'init', session_id: SID }
const result = (cache_creation = { ephemeral_1h_input_tokens: 0, ephemeral_5m_input_tokens: 0 }) => ({
	type: 'result',
	subtype: 'success',
	is_error: false,
	usage: {
		input_tokens: 10,
		output_tokens: 7,
		cache_read_input_tokens: 100,
		cache_creation_input_tokens: 500,
		cache_creation,
	},
})

test('limits : sent from the stream, kept across sessions, sent to a tab that opens late', async () => {
	const calls = []
	const { chat, c } = chatWith(
		() => [init, MEASURED, result()],
		async (opts) => {
			calls.push(opts)
			return { subscription_type: null, rate_limits_available: false, rate_limits: null }
		},
	)
	await chat.handle(c, { type: 'send', text: 'bonjour' })
	await settle()
	assert.deepEqual(c.of('limits'), [
		{
			type: 'limits',
			five_hour: { percent: 37, resetsAt: 1796742907000, status: 'allowed' },
			seven_day: { percent: 12, resetsAt: 1797077707000, status: 'allowed' },
			source: 'headers',
		},
	])
	assert.deepEqual(
		calls,
		[{ skipBehaviors: true }, { skipBehaviors: true }],
		'asked at the start of the query and after the result',
	)

	await chat.handle(c, { type: 'new' })
	const late = {
		got: [],
		send(text) {
			this.got.push(JSON.parse(text))
		},
	}
	chat.attach(late)
	const limits = late.got.find((m) => m.type === 'limits')
	assert.equal(limits.five_hour.percent, 37, "the account's numbers survive a new session")
	assert.equal(
		late.got.some((m) => m.type === 'cache'),
		false,
		'the cache timer does not',
	)
})

test('limits : the usage endpoint when it answers ; its failure never breaks the chat', async () => {
	let n = 0
	const ok = chatWith(
		() => [init, result()],
		async () => ({
			subscription_type: 'max',
			rate_limits_available: true,
			rate_limits: {
				five_hour: { utilization: 41, resets_at: '2026-12-08T15:20:00.000Z' },
				seven_day: { utilization: 17 + n++, resets_at: null },
			},
		}),
	)
	await ok.chat.handle(ok.c, { type: 'send', text: 'bonjour' })
	await settle()
	const last = ok.c.of('limits').at(-1)
	assert.equal(last.source, 'usage')
	assert.deepEqual(last.five_hour, { percent: 41, resetsAt: Date.parse('2026-12-08T15:20:00.000Z'), status: 'allowed' })
	assert.deepEqual(last.seven_day, { percent: 18, resetsAt: null, status: 'allowed' }, 'the answer after the result')

	const broken = chatWith(
		() => [init, MEASURED, result()],
		async () => {
			throw new Error('missing profile scope')
		},
	)
	await broken.chat.handle(broken.c, { type: 'send', text: 'bonjour' })
	await settle()
	assert.deepEqual(broken.c.of('result'), [{ type: 'result', subtype: 'success', isError: false }])
	assert.equal(broken.c.of('limits').at(-1).five_hour.percent, 37)
	assert.equal(broken.c.of('error').length, 0)
	assert.ok(broken.logs.includes('usage: missing profile scope'))
})

test('cache : after each reply, its lifetime from the usage, kept when a reply does not say it', async () => {
	const lifetimes = [
		{ ephemeral_1h_input_tokens: 500, ephemeral_5m_input_tokens: 0 },
		undefined,
		{ ephemeral_1h_input_tokens: 0, ephemeral_5m_input_tokens: 300 },
	]
	let i = 0
	const { chat, c } = chatWith(() => [init, result(lifetimes[i++])])
	const t0 = Date.now()
	await chat.handle(c, { type: 'send', text: 'un' })
	await settle()
	await chat.handle(c, { type: 'send', text: 'deux' })
	await settle()
	const caches = c.of('cache')
	assert.deepEqual(
		caches.map((m) => m.ttl),
		[60, 60],
	)
	assert.ok(caches[0].at >= t0 && caches[0].now >= caches[0].at)

	await chat.handle(c, { type: 'new' })
	await chat.handle(c, { type: 'send', text: 'trois' })
	await settle()
	assert.equal(c.of('cache').at(-1).ttl, 5)

	await chat.handle(c, { type: 'new' })
	lifetimes[3] = { ephemeral_1h_input_tokens: 0, ephemeral_5m_input_tokens: 0 }
	await chat.handle(c, { type: 'send', text: 'quatre' })
	await settle()
	assert.equal(c.of('cache').at(-1).ttl, null, 'a new session : unknown until a reply says it')
})
