import { test } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import WebSocket from 'ws'
import { originAllowed, hostAllowed } from '../../server/origin.mjs'
import { findExpiry, checkToken, createTokenStore } from '../../server/token.mjs'
import { childEnv, createChat } from '../../server/chat.mjs'
import { createServer } from '../../server/server.mjs'

const FAKE = 'sk-ant-oat01-TESTONLY-not-a-real-token-000000000000'
const listen = (server) =>
	new Promise((r) => server.listen(0, '127.0.0.1', () => r(server.address().port))).finally(() => server.unref())
const tick = () => new Promise((r) => setTimeout(r, 10))

function request(port, { method = 'GET', path = '/', headers = {}, body }) {
	return new Promise((resolve, reject) => {
		const req = http.request({ host: '127.0.0.1', port, method, path, headers }, (res) => {
			let text = ''
			res.on('data', (d) => (text += d))
			res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, text }))
		})
		req.on('error', reject)
		req.end(body)
	})
}

/** A fetch double : answers by URL, records nothing but the calls. */
function fakeFetch(routes) {
	return async (url, init) => {
		const r = routes[url]
		if (r instanceof Error) throw r
		if (!r) return new Response('{}', { status: 404 })
		return new Response(JSON.stringify(r.body ?? {}), { status: r.status ?? 200 })
	}
}

test('origin : Host must be loopback, writes need Origin === http://Host', () => {
	const req = (headers) => ({ headers })
	assert.equal(hostAllowed(req({ host: 'localhost:26300' })), true)
	assert.equal(hostAllowed(req({ host: '127.0.0.1:27000' })), true)
	assert.equal(hostAllowed(req({ host: 'evil.example:26300' })), false)
	assert.equal(
		originAllowed(req({ host: 'localhost:26300', origin: 'http://localhost:26300' }), { unsafe: true }),
		true,
	)
	assert.equal(
		originAllowed(req({ host: 'localhost:26300', origin: 'http://localhost:26301' }), { unsafe: true }),
		false,
	)
	assert.equal(originAllowed(req({ host: 'localhost:26300', origin: 'null' }), { unsafe: true }), false)
	assert.equal(originAllowed(req({ host: 'localhost:26300' }), { unsafe: true }), false)
	assert.equal(
		originAllowed(req({ host: 'localhost:26300', 'sec-fetch-site': 'same-origin' }), { unsafe: false }),
		true,
	)
	assert.equal(originAllowed(req({ host: 'localhost:26300' }), { unsafe: false }), false)
})

test('expiry is found whatever the field name or format', () => {
	assert.equal(findExpiry({ account_uuid: 'x', scopes: ['a'] }), null)
	assert.equal(findExpiry({ expires_at: '2027-12-08T00:00:00Z' }), '2027-12-08T00:00:00.000Z')
	assert.equal(findExpiry({ token: { expiresAt: 1828224000 } }), '2027-12-08T00:00:00.000Z')
	assert.equal(findExpiry({ expiry: 1828224000000 }), '2027-12-08T00:00:00.000Z')
	assert.equal(findExpiry({ expires_in: 3600 }), null, 'a duration is not a date')
})

test('checkToken : refused, valid without expiry, unreachable — never echoes the body', async () => {
	const V = 'https://api.anthropic.com/api/oauth/validate'
	const P = 'https://api.anthropic.com/api/oauth/profile'
	const refused = await checkToken(FAKE, fakeFetch({ [V]: { status: 401, body: { echo: FAKE } } }))
	assert.equal(refused.state, 'refused')
	assert.ok(!JSON.stringify(refused).includes(FAKE))
	const valid = await checkToken(
		FAKE,
		fakeFetch({
			[V]: { body: { account_uuid: 'u', scopes: ['user:inference'] } },
			[P]: {
				body: {
					account: { email: 'a@b.c' },
					organization: { organization_type: 'claude_max', rate_limit_tier: 'default_claude_max_20x' },
				},
			},
		}),
	)
	assert.equal(valid.state, 'valid')
	assert.equal(valid.expiresAt, null)
	assert.equal(valid.account, 'a@b.c')
	assert.equal(valid.plan, 'claude_max · default_claude_max_20x')
	assert.deepEqual(valid.validateFields, ['account_uuid', 'scopes'])
	const down = await checkToken(FAKE, fakeFetch({ [V]: new TypeError('fetch failed') }))
	assert.equal(down.state, 'unknown')
})

test('checkToken : a setup-token (inference scope only) is judged by a token count, not by the 403 of /validate', async () => {
	const V = 'https://api.anthropic.com/api/oauth/validate'
	const I = 'https://api.anthropic.com/v1/messages/count_tokens'
	const scope403 = { status: 403, body: { type: 'error', error: { type: 'permission_error', echo: FAKE } } }
	const good = await checkToken(FAKE, fakeFetch({ [V]: scope403, [I]: { body: { input_tokens: 8 } } }))
	assert.equal(good.state, 'valid')
	assert.equal(good.inferenceOnly, true)
	assert.equal(good.expiresAt, null)
	const bad = await checkToken(FAKE, fakeFetch({ [V]: scope403, [I]: { status: 401, body: { echo: FAKE } } }))
	assert.equal(bad.state, 'refused')
	assert.equal(bad.reason, 'HTTP 401')
	const flaky = await checkToken(FAKE, fakeFetch({ [V]: scope403, [I]: { status: 529, body: {} } }))
	assert.equal(flaky.state, 'unknown')
	for (const r of [good, bad, flaky]) assert.ok(!JSON.stringify(r).includes(FAKE))
})

test('the token goes to the child env only, with the scrub, and nothing else leaks in', () => {
	const env = {
		PATH: '/bin',
		HOME: '/home/node',
		HTTPS_PROXY: 'http://gateway:3128',
		AWS_SECRET_ACCESS_KEY: 'nope',
		CLAUDE_CODE_OAUTH_TOKEN: 'stale',
	}
	const out = childEnv(FAKE, '0.1.0', env)
	assert.equal(out.CLAUDE_CODE_OAUTH_TOKEN, FAKE)
	assert.equal(out.CLAUDE_CODE_SUBPROCESS_ENV_SCRUB, '1')
	assert.equal(out.HTTPS_PROXY, 'http://gateway:3128')
	assert.equal(out.AWS_SECRET_ACCESS_KEY, undefined)
	assert.equal(env.CLAUDE_CODE_OAUTH_TOKEN, 'stale', 'the source env is not touched')
	assert.equal(process.env.CLAUDE_CODE_OAUTH_TOKEN, undefined)
})

/**
 * A Query double no richer than the SDK's : an async iterator plus
 * interrupt() and close(), nothing else. It reads the first prompt from the
 * streaming input, asks one AskUserQuestion through canUseTool, and reports
 * what the tool would have received.
 */
function fakeQuery(record) {
	return ({ prompt, options }) => {
		record.options = options
		let interrupted = false
		async function* run() {
			const it = prompt[Symbol.asyncIterator]()
			const first = await it.next()
			record.prompt = first.value.message.content
			yield { type: 'system', subtype: 'init', session_id: '11111111-2222-3333-4444-555555555555' }
			yield {
				type: 'stream_event',
				parent_tool_use_id: null,
				event: { type: 'content_block_delta', delta: { type: 'text_delta', text: 'Je ' } },
			}
			const input = {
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
			const decision = await options.canUseTool('AskUserQuestion', input, { signal: new AbortController().signal })
			record.decision = decision
			if (interrupted) return yield { type: 'result', subtype: 'error_during_execution', is_error: true }
			yield { type: 'assistant', parent_tool_use_id: null, message: { content: [{ type: 'text', text: 'Je ' }] } }
			yield { type: 'result', subtype: 'success', is_error: false }
		}
		const gen = run()
		gen.interrupt = async () => {
			interrupted = true
		}
		gen.close = () => gen.return()
		return gen
	}
}

function client() {
	const got = []
	return { got, send: (text) => got.push(JSON.parse(text)), of: (type) => got.filter((m) => m.type === type) }
}

test('chat : no token, no Claude', async () => {
	const record = {}
	const chat = createChat({
		query: fakeQuery(record),
		getSessionMessages: async () => [],
		getToken: () => null,
		version: 't',
		log: () => {},
	})
	const c = client()
	chat.attach(c)
	await chat.handle(c, { type: 'send', text: 'bonjour' })
	assert.deepEqual(c.of('error'), [{ type: 'error', message: 'no-token' }])
	assert.equal(record.options, undefined)
})

test('chat : streams, relays AskUserQuestion, and the answer reaches the tool input', async () => {
	const record = {}
	const chat = createChat({
		query: fakeQuery(record),
		getSessionMessages: async () => [],
		getToken: () => FAKE,
		version: 't',
		log: () => {},
	})
	const c = client()
	chat.attach(c)
	await chat.handle(c, { type: 'send', text: 'une animation' })
	await tick()
	assert.equal(record.prompt, 'une animation')
	assert.equal(record.options.permissionMode, 'bypassPermissions')
	assert.equal(record.options.cwd, '/work')
	assert.equal(record.options.env.CLAUDE_CODE_OAUTH_TOKEN, FAKE)
	assert.deepEqual(c.of('delta'), [{ type: 'delta', text: 'Je ' }])
	const [ask] = c.of('ask')
	assert.equal(ask.questions[0].question, 'Quel fond ?')
	// A tab opened now sees the pending question.
	const late = client()
	chat.attach(late)
	assert.equal(late.of('state')[0].pending[0].id, ask.id)
	await chat.handle(c, { type: 'answer', id: ask.id, answers: { 'Quel fond ?': 'Vert' } })
	await tick()
	assert.equal(record.decision.behavior, 'allow')
	assert.deepEqual(record.decision.updatedInput.answers, { 'Quel fond ?': 'Vert' })
	assert.equal(record.decision.updatedInput.questions[0].header, 'Fond', 'the questions are kept')
	assert.equal(c.of('result').length, 1)
	assert.equal(c.of('state').at(-1).busy, false)
	assert.equal(c.of('state').at(-1).sessionId, '11111111-2222-3333-4444-555555555555')
	assert.ok(!JSON.stringify(c.got).includes(FAKE), 'the token never reaches the page')
})

test('chat : resume restarts on the chosen session and replays its text', async () => {
	const record = {}
	const sid = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee'
	const stored = [
		{ type: 'user', parent_tool_use_id: null, message: { content: 'avant' } },
		{
			type: 'assistant',
			parent_tool_use_id: null,
			message: { content: [{ type: 'text', text: 'réponse' }, { type: 'tool_use' }] },
		},
	]
	const chat = createChat({
		query: fakeQuery(record),
		getSessionMessages: async () => stored,
		getToken: () => FAKE,
		version: 't',
		log: () => {},
	})
	const c = client()
	chat.attach(c)
	await chat.handle(c, { type: 'resume', sessionId: 'not-a-uuid' })
	assert.equal(c.of('history').length, 0)
	await chat.handle(c, { type: 'resume', sessionId: sid })
	assert.deepEqual(c.of('history')[0].messages, [
		{ role: 'user', text: 'avant' },
		{ role: 'assistant', text: 'réponse' },
	])
	await chat.handle(c, { type: 'send', text: 'suite' })
	assert.equal(record.options.resume, sid)
})

test('HTTP : foreign Origin refused, token kept out of responses, only web/ files served', async () => {
	const tokens = createTokenStore({ fetchImpl: fakeFetch({}) })
	let changed = 0
	const server = createServer({
		tokens,
		chat: { tokenChanged: () => changed++, attach() {}, detach() {}, handle: async () => {} },
		sessions: async () => [],
	})
	const port = await listen(server)
	const host = `localhost:${port}`
	const post = (origin) =>
		request(port, {
			method: 'POST',
			path: '/api/token',
			headers: { host, origin, 'content-type': 'application/json' },
			body: JSON.stringify({ token: FAKE }),
		})
	assert.equal((await post('http://evil.example')).status, 403)
	assert.equal(tokens.get(), null)
	const ok = await post(`http://${host}`)
	assert.equal(ok.status, 200)
	assert.equal(tokens.get(), FAKE)
	assert.equal(changed, 1)
	assert.ok(!ok.text.includes(FAKE))
	const status = await request(port, { path: '/api/token', headers: { host, 'sec-fetch-site': 'same-origin' } })
	assert.ok(!status.text.includes(FAKE))
	assert.equal(
		(await request(port, { path: '/api/token', headers: { host, 'sec-fetch-site': 'cross-site' } })).status,
		403,
	)
	const page = await request(port, { path: '/', headers: { host } })
	assert.equal(page.status, 200)
	assert.match(page.headers['content-security-policy'], /frame-ancestors 'none'/)
	assert.equal((await request(port, { path: '/../package.json', headers: { host } })).status, 404)
	assert.equal((await request(port, { path: '/', headers: { host: 'evil.example' } })).status, 403)
})

test('WebSocket : refused from a foreign Origin', async () => {
	const tokens = createTokenStore({ fetchImpl: fakeFetch({}) })
	const server = createServer({
		tokens,
		chat: { tokenChanged() {}, attach: (c) => c.send('{"type":"state"}'), detach() {}, handle: async () => {} },
		sessions: async () => [],
	})
	const port = await listen(server)
	const open = (origin) =>
		new Promise((resolve) => {
			const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`, { origin, headers: { host: `localhost:${port}` } })
			ws.on('message', () => {
				ws.close()
				resolve('open')
			})
			ws.on('unexpected-response', (req, res) => resolve(res.statusCode))
			ws.on('error', () => resolve('error'))
		})
	assert.equal(await open('http://evil.example'), 403)
	assert.equal(await open(`http://localhost:${port}`), 'open')
})
