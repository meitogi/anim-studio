#!/usr/bin/env node
// Cleans a Claude Code session transcript before it ships as an example
// (template/examples/) : keeps the conversation, drops what only the CLI on
// the machine that ran it needs.
//   node scripts/clean-transcript.mjs <in.jsonl> <out.jsonl>
//
// Kept : the `user` and `assistant` records (the prompts, Claude's replies,
// its tool calls and their results, the skill text a tool call loaded) and a
// `system` compact boundary if the session has one — what the page's history
// (the SDK's getSessionMessages) and a resumed session read.
// Dropped : everything else — `attachment` records (system reminders, the
// studio's instructions, the person's memory and CLAUDE.md, skill and agent
// listings, environment, date, prompt snapshots), `api-request*` (the raw
// requests, with their headers), `queue-operation`, `last-prompt`,
// `atis-latch`, `tools-used`, `cost-state`. A kept record whose parent was
// dropped is relinked to its nearest kept ancestor, so the chain stays whole.

import { readFileSync, writeFileSync } from 'node:fs'

const KEEP = { user: true, assistant: true }

export function clean(text) {
	const records = []
	for (const line of text.split('\n')) if (line.trim()) records.push(JSON.parse(line))
	const parentOf = {}
	for (const r of records) if (r.uuid) parentOf[r.uuid] = r.parentUuid ?? null
	const kept = {}
	const out = []
	for (const r of records) {
		const keep = KEEP[r.type] || (r.type === 'system' && r.subtype === 'compact_boundary')
		if (!keep || !r.uuid) continue
		kept[r.uuid] = true
		out.push(r)
	}
	for (const r of out) {
		let p = r.parentUuid ?? null
		while (p && !kept[p]) p = parentOf[p] ?? null
		r.parentUuid = p
	}
	return out.map((r) => JSON.stringify(r)).join('\n') + '\n'
}

if (import.meta.url === `file://${process.argv[1]}`) {
	const [, , from, to] = process.argv
	if (!from || !to) {
		console.error('usage : node scripts/clean-transcript.mjs <in.jsonl> <out.jsonl>')
		process.exit(2)
	}
	writeFileSync(to, clean(readFileSync(from, 'utf8')))
}
