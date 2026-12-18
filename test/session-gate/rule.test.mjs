// The gate's rule (web/gate-rule.js) on its edges, and the server's mark on
// the shipped examples it reads (server/sessions.mjs railSessions).

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CACHE_TTL_DEFAULT, GATE_CONTEXT_AT, gateReason, sleptFr } from '../../web/gate-rule.js'
import { railSessions } from '../../server/sessions.mjs'

const NOW = 10_000_000_000
/** `n` minutes in ms. */
const min = (n) => n * 60_000
const id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'

test('thresholds : 60 % of the context, 60 min when the cache does not say', () => {
	assert.equal(GATE_CONTEXT_AT, 60)
	assert.equal(CACHE_TTL_DEFAULT, 60)
})

test('long : 59 % passes, 60 % gates', () => {
	assert.equal(gateReason({ id, percent: 59, now: NOW }), null)
	assert.equal(gateReason({ id, percent: 60, now: NOW }), 'long')
	assert.equal(gateReason({ id, percent: 97, now: NOW }), 'long')
	assert.equal(gateReason({ id, percent: null, now: NOW }), null, 'no reading yet : not long')
})

test('cold : a 5-minute cache after 5 min, a 1-hour one after 60, an unknown one after 60', () => {
	/** The reason `m` minutes after a reply, for a cache of `ttl` minutes. */
	const at = (m, ttl) => gateReason({ id, cacheAt: NOW - min(m), ttl, now: NOW })
	assert.equal(at(4, 5), null)
	assert.equal(at(5, 5), 'cold')
	assert.equal(at(59, 60), null)
	assert.equal(at(60, 60), 'cold')
	assert.equal(at(59, null), null, 'unknown ttl : the default hour')
	assert.equal(at(60, null), 'cold')
	assert.equal(at(60, undefined), 'cold')
	assert.equal(gateReason({ id, cacheAt: null, now: NOW }), null, 'no reply known : not cold')
	assert.equal(
		gateReason({ id, cacheAt: NOW - min(90), ttl: 60, busy: true, now: NOW }),
		null,
		'a turn running is warm',
	)
})

test('order : an example first, then cold, then long ; a new session never', () => {
	const old = NOW - min(300)
	assert.equal(gateReason({ id, example: true, percent: 10, cacheAt: NOW, now: NOW }), 'example')
	assert.equal(gateReason({ id, example: true, percent: 80, cacheAt: old, now: NOW }), 'example')
	assert.equal(gateReason({ id, percent: 80, cacheAt: old, ttl: 60, now: NOW }), 'cold')
	assert.equal(gateReason({ id, percent: 80, cacheAt: NOW - min(1), ttl: 60, now: NOW }), 'long')
	assert.equal(gateReason({ id: null, example: true, percent: 99, cacheAt: old, now: NOW }), null)
	assert.equal(gateReason(null), null)
})

test('sleptFr : minutes up to 2 h, then hours, then days', () => {
	assert.equal(sleptFr(min(72)), '72 min')
	assert.equal(sleptFr(min(119)), '119 min')
	assert.equal(sleptFr(min(120)), '2 h')
	assert.equal(sleptFr(min(47 * 60 + 59)), '47 h')
	assert.equal(sleptFr(min(48 * 60)), '2 j')
	assert.equal(sleptFr(-5), '0 min')
})

test('railSessions : a shipped example (delivered) is marked `example`, the others not', async () => {
	const shipped = '70893d56-9aea-4cd5-ab43-181af731f1d4'
	const mine = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
	const rail = await railSessions({
		list: [
			{ sessionId: shipped, summary: 'Exemple', lastModified: 1000 },
			{ sessionId: mine, summary: 'À moi', lastModified: 2000 },
		],
		delivered: { [`sessions/${shipped}`]: new Date(500).toISOString(), 'animations/exemple': 'x' },
	})
	assert.deepEqual(
		rail.map((s) => [s.id, s.example, s.lastModified]),
		[
			[mine, false, 2000],
			[shipped, true, 1000],
		],
	)
})
