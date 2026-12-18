// The rail's order : a session's place is the time of its last user /
// assistant record (read from the end of its transcript), not the file's
// mtime — opening a session appends metadata and moves the mtime, which must
// not move it. A fresh install keeps the shipped examples' order (V1 on top).

import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import {
	appendFileSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	statSync,
	utimesSync,
	writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { lastMessageTime, railSessions } from '../../server/sessions.mjs'
import { deliverExamples } from '../../server/examples.mjs'

const TEMPLATE = fileURLToPath(new URL('../../template/', import.meta.url))
let root
before(() => (root = mkdtempSync(join(tmpdir(), 'rail-order-'))))
after(() => rmSync(root, { recursive: true, force: true }))

const line = (r) => `${JSON.stringify(r)}\n`
const msg = (type, at, text = 'x') =>
	line({ type, timestamp: new Date(at).toISOString(), message: { role: type, content: text } })
/** What the CLI appends when a session is opened without a message (bundled CLI 2.1.337). */
const opened = (id) =>
	line({ type: 'mode', mode: 'default', sessionId: id }) +
	line({ type: 'cost-state', sessionId: id, costUSD: 0 }) +
	line({ type: 'last-prompt', lastPrompt: 'un "user" dans le texte', sessionId: id })

/** The SDK's listSessions() entries, read from the files : lastModified is the mtime. */
const listed = (dir, ids) =>
	ids.map((id) => ({
		sessionId: id,
		summary: id,
		lastModified: statSync(join(dir, 'projects', '-work', `${id}.jsonl`)).mtimeMs,
	}))

test('order : by the last message, not the mtime — a session opened (metadata after its last reply, newer mtime) stays in place', async () => {
	const claude = join(root, 'a')
	const dir = join(claude, 'projects', '-work')
	mkdirSync(dir, { recursive: true })
	const t0 = Date.parse('2026-12-01T10:00:00Z')
	const X = 'x0000000-0000-4000-8000-000000000000'
	const Y = 'y0000000-0000-4000-8000-000000000000'
	const Z = 'z0000000-0000-4000-8000-000000000000'
	// X : older last message, then opened now (metadata, newest mtime), and long : the tail only is read.
	writeFileSync(
		join(dir, `${X}.jsonl`),
		msg('user', t0) + line({ type: 'attachment', pad: 'p'.repeat(100_000) }) + msg('assistant', t0 + 1000) + opened(X),
	)
	// Y : a newer last message, an older mtime.
	writeFileSync(join(dir, `${Y}.jsonl`), msg('user', t0 + 5000) + msg('assistant', t0 + 6000))
	utimesSync(join(dir, `${Y}.jsonl`), new Date(t0 + 7000), new Date(t0 + 7000))
	// Z : no message at all in the file : its mtime.
	writeFileSync(join(dir, `${Z}.jsonl`), opened(Z))
	utimesSync(join(dir, `${Z}.jsonl`), new Date(t0 + 3000), new Date(t0 + 3000))
	assert.ok(
		statSync(join(dir, `${X}.jsonl`)).mtimeMs > statSync(join(dir, `${Y}.jsonl`)).mtimeMs,
		'X has the newer mtime',
	)
	assert.ok(statSync(join(dir, `${X}.jsonl`)).size > 64 * 1024)

	assert.equal(await lastMessageTime(join(dir, `${X}.jsonl`)), t0 + 1000)
	assert.equal(await lastMessageTime(join(dir, `${Z}.jsonl`)), null)
	assert.equal(await lastMessageTime(join(dir, 'absent.jsonl')), null)
	const rail = await railSessions({ list: listed(claude, [X, Y, Z]), claudeDir: claude })
	assert.deepEqual(
		rail.map((s) => [s.id, s.lastModified]),
		[
			[Y, t0 + 6000],
			[Z, t0 + 3000],
			[X, t0 + 1000],
		],
	)
	assert.equal(rail[0].title, Y)

	// A real message moves X to the top.
	appendFileSync(join(dir, `${X}.jsonl`), msg('user', t0 + 9000, 'suite'))
	assert.deepEqual(
		(await railSessions({ list: listed(claude, [X, Y, Z]), claudeDir: claude })).map((s) => s.id),
		[X, Y, Z],
	)
})

test('order : a fresh install shows the shipped examples in their order (V1 on top) ; opening one moves nothing, a message does', async () => {
	const work = join(root, 'work')
	const claude = join(root, 'claude')
	mkdirSync(work, { recursive: true })
	mkdirSync(claude, { recursive: true })
	deliverExamples({ work, template: TEMPLATE, claude, log: () => {} })
	const shipped = JSON.parse(
		readFileSync(join(TEMPLATE, 'examples', 'projects', 'exemples', 'project.json'), 'utf8'),
	).sessions
	const delivered = JSON.parse(readFileSync(join(work, '.anim-studio', 'delivered.json'), 'utf8')).delivered
	const rail = async () =>
		(await railSessions({ list: listed(claude, shipped), claudeDir: claude, delivered })).map((s) => s.id)
	assert.deepEqual(await rail(), shipped, "the project's order, V1 first")

	// Opening the fifth : the CLI appends metadata, the mtime is now.
	const fifth = join(claude, 'projects', '-work', `${shipped[4]}.jsonl`)
	appendFileSync(fifth, opened(shipped[4]))
	assert.deepEqual(await rail(), shipped, 'opening moves nothing')
	// A message in it : on top.
	appendFileSync(fifth, msg('user', Date.now() + 1000, 'encore'))
	assert.deepEqual(await rail(), [shipped[4], ...shipped.slice(0, 4), ...shipped.slice(5)])
})
