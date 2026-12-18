// What template/examples/ ships to every install (the showcase : animations, their
// conversations, the project « Exemples ») holds nothing of the machine or the person
// that made it : no token, no name, no e-mail, no host, no path outside the studio's
// own (/work, Claude's home in the container, the image's /node_modules, /opt/anim-studio, /tmp).
//
// Claude's memory folder (/home/node/.claude/memory) is the same in every install :
// naming it is fine (Claude looks there at the start of a session) ; the CONTENT of a
// memory file is the person's. One exception, Kev's choice (2026-12-10) : V1 and V2
// were made in his studio with his memory loaded and are shipped as they are — Claude
// reads his memory file there (« vert sauge »). Only those two may hold one.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const ROOT = new URL('../../template/examples/', import.meta.url).pathname
const MEMORY_KEPT = {
	'sessions/70893d56-9aea-4cd5-ab43-181af731f1d4.jsonl': true,
	'sessions/7e50b8aa-d69f-4e7c-a2f7-55d9c2d0e5c0.jsonl': true,
}

const RULES = [
	['a token', /sk-ant-/],
	["Kev's name", /K[ée]vin|\bKev\b|ʘ‿ʘ/],
	['an e-mail address', /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+\.[A-Za-z]{2,}/],
	[
		'a host of the machine that made it',
		/kevledev|mac-studio|macbook|suuuper|omnomnom|\.local\b|host\.docker\.internal|dind\b/i,
	],
	[
		'a path outside the studio',
		/(?<![\w.~-])\/(?:workspace|Users|root|mnt|Volumes|private|var\/folders)\b|(?<![\w.~-])\/home\/(?!node\/\.claude\b)|\b[A-Z]:\\\\/,
	],
]

function files(dir) {
	const out = []
	for (const name of readdirSync(dir)) {
		const path = join(dir, name)
		if (statSync(path).isDirectory()) out.push(...files(path))
		else out.push(path)
	}
	return out
}

test("every shipped example file is free of the maker's token, name, e-mail, hosts and paths", () => {
	const all = files(ROOT)
	assert.ok(
		all.some((f) => f.endsWith('.jsonl')),
		'the conversations are there',
	)
	const hits = []
	for (const file of all) {
		const rel = relative(ROOT, file)
		const text = readFileSync(file, 'utf8')
		for (const [what, re] of RULES) {
			const m = re.exec(text)
			if (m)
				hits.push(`${rel} : ${what} (« ${text.slice(Math.max(0, m.index - 30), m.index + 40).replace(/\s+/g, ' ')} »)`)
		}
		if (!MEMORY_KEPT[rel] && /node_type: memory|originSessionId:/.test(text))
			hits.push(`${rel} : a memory file of the person`)
	}
	assert.deepEqual(hits, [])
})

test('no file of the machine that made them : no check leftovers, no .claude folder, no export', () => {
	const odd = files(ROOT)
		.map((f) => relative(ROOT, f))
		.filter((rel) => /(^|\/)\.check-|(^|\/)\.claude\/|\.(webm|mp4)$/.test(rel))
	assert.deepEqual(odd, [])
})

test("the conversations keep only user and assistant records, each one's parent in the file", () => {
	const dir = join(ROOT, 'sessions')
	for (const name of readdirSync(dir)) {
		const records = readFileSync(join(dir, name), 'utf8')
			.trim()
			.split('\n')
			.map((l) => JSON.parse(l))
		const uuids = {}
		for (const r of records) uuids[r.uuid] = true
		for (const r of records) {
			assert.ok(
				r.type === 'user' || r.type === 'assistant' || (r.type === 'system' && r.subtype === 'compact_boundary'),
				`${name} : a ${r.type} record`,
			)
			assert.ok(r.parentUuid === null || uuids[r.parentUuid], `${name} : ${r.uuid} has a missing parent`)
			assert.equal(r.sessionId, name.slice(0, -'.jsonl'.length), `${name} : sessionId`)
		}
	}
})

test('the project lists every shipped conversation and animation', () => {
	const p = JSON.parse(readFileSync(join(ROOT, 'projects', 'exemples', 'project.json'), 'utf8'))
	const sessions = readdirSync(join(ROOT, 'sessions'))
		.map((n) => n.slice(0, -'.jsonl'.length))
		.sort()
	assert.deepEqual([...p.sessions].sort(), sessions)
	assert.deepEqual([...p.animations].sort(), readdirSync(join(ROOT, 'animations')).sort())
})
