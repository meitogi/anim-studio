#!/usr/bin/env node
// When does Claude Code see a skill edited under /work/.claude/skills/ ?
// Measured, not a test (it runs the Claude Code binary of node_modules, ~1 min) :
//   node test/skills/measure-reload.mjs
// The binary talks to the scripted mock API (test/mock-api/mock.mjs, started
// here on :8080), never to Anthropic : no token, no subscription used. One
// running session (one CLI process, streamed input, as server/chat.mjs runs
// it) gets a message, the skill is rewritten, and the next message goes after
// a wait. The mock logs the MARK-… words of each request : the skill's
// description is in the skill list Claude Code sends, its body only when the
// skill is invoked (/mark-skill).
// Measured on Claude Code 2.1.337 (2026-12-18) : after 3 s the next message
// still carries the old description ; after 4 s it carries both (the old one
// stays in the history, the new one is added), a skill added meanwhile too ;
// a skill invoked again gets its new body.

import { spawn } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { query } from '@anthropic-ai/claude-agent-sdk'

const MOCK = new URL('../mock-api/mock.mjs', import.meta.url).pathname

/**
 * One running session : `steps` sent one by one ; after the first answer the skill is rewritten, then `wait` ms.
 */
async function run(steps, wait) {
	const root = mkdtempSync(join(tmpdir(), 'reload-'))
	const work = join(root, 'work')
	const home = join(root, 'home')
	const dir = join(work, '.claude/skills/mark-skill')
	mkdirSync(dir, { recursive: true })
	mkdirSync(home)
	/**
	 * The skill at version `v` : MARK-DESC-`v` in its description, MARK-BODY-`v` in its body.
	 */
	const skill = (v) =>
		writeFileSync(
			join(dir, 'SKILL.md'),
			`---\nname: mark-skill\ndescription: Use for MARK-DESC-${v}.\n---\nBody MARK-BODY-${v}\n`,
		)
	skill('A')
	const items = []
	let wake = null
	const input = {
		async *[Symbol.asyncIterator]() {
			for (;;) {
				while (items.length) yield items.shift()
				await new Promise((r) => (wake = r))
			}
		},
	}
	/** Sends `text` to the running session. */
	const push = (text) => {
		items.push({ type: 'user', message: { role: 'user', content: text }, parent_tool_use_id: null })
		wake?.()
	}
	const env = {
		PATH: process.env.PATH,
		HOME: home,
		CLAUDE_CONFIG_DIR: home,
		ANTHROPIC_BASE_URL: 'http://127.0.0.1:8080',
		ANTHROPIC_API_KEY: 'sk-ant-mock-0000000000000000',
		NO_PROXY: '127.0.0.1,localhost',
		CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1',
	}
	const q = query({
		prompt: input,
		options: {
			cwd: work,
			env,
			permissionMode: 'bypassPermissions',
			allowDangerouslySkipPermissions: true,
			settingSources: ['user', 'project', 'local'],
		},
	})
	let i = 0
	push(steps[0])
	try {
		for await (const m of q) {
			if (m.type !== 'result') continue
			if (++i === 1) {
				skill('B')
				mkdirSync(join(work, '.claude/skills/added-skill'))
				writeFileSync(
					join(work, '.claude/skills/added-skill/SKILL.md'),
					'---\nname: added-skill\ndescription: Use for MARK-ADDED.\n---\nx\n',
				)
			}
			if (i >= steps.length) break
			await new Promise((r) => setTimeout(r, wait))
			push(steps[i])
		}
	} finally {
		q.close?.()
		rmSync(root, { recursive: true, force: true })
	}
}

const mock = spawn(process.execPath, [MOCK], { stdio: ['ignore', 'pipe', 'inherit'] })
const marks = []
let buffer = ''
mock.stdout.on('data', (chunk) => {
	buffer += chunk
	let nl
	while ((nl = buffer.indexOf('\n')) >= 0) {
		const line = buffer.slice(0, nl)
		buffer = buffer.slice(nl + 1)
		if (line.includes('"event":"marks"')) marks.push(JSON.parse(line).marks)
	}
})
await new Promise((r) => setTimeout(r, 500))
try {
	const cases = [
		['next message, 1 s after the edit', ['hello', 'hello'], 1000],
		['next message, 3 s after the edit', ['hello', 'hello'], 3000],
		['next message, 4 s after the edit', ['hello', 'hello'], 4000],
		['skill invoked again, 5 s after the edit', ['/mark-skill', '/mark-skill'], 5000],
	]
	for (const [label, steps, wait] of cases) {
		marks.length = 0
		await run(steps, wait)
		console.log(`${label.padEnd(42)} ${(marks.at(-1) || []).join(' ')}`)
	}
} finally {
	mock.kill()
}
