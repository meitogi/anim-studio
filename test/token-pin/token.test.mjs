// The token's checks, without the network : its expiry found in any answer shape, checkToken
// on a refused, valid, unreachable or inference-only token (the token never in what it returns),
// and the token given to Claude Code's environment only, with the scrub.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { findExpiry, checkToken } from '../../server/token.mjs'
import { childEnv } from '../../server/chat.mjs'

const FAKE = 'sk-ant-oat01-TESTONLY-not-a-real-token-000000000000'

/** A fetch double : answers by URL, records nothing but the calls. */
function fakeFetch(routes) {
	return async (url, init) => {
		const r = routes[url]
		if (r instanceof Error) throw r
		if (!r) return new Response('{}', { status: 404 })
		return new Response(JSON.stringify(r.body ?? {}), { status: r.status ?? 200 })
	}
}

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
