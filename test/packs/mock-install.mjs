#!/usr/bin/env node
// Claude installs a pack on its own, end to end, with no real Claude call :
// the Claude Code binary of node_modules talks to the scripted mock API
// (test/mock-api/mock.mjs, « PACK <name> » → a Bash tool call running
// anim-pack.mjs add <name>), the command reaches the real npm registry, then
// the build check Claude runs builds an animation importing the pack.
// Measured, not a test (network, ~30 s) :
//   node test/packs/mock-install.mjs [pack]      (default : rapier)
// Not covered : Claude Code's command sandbox (bubblewrap) and the gateway,
// which only the app container has.

import { spawn, execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { query } from '@anthropic-ai/claude-agent-sdk'

const repo = new URL('../..', import.meta.url).pathname
const pack = process.argv[2] || 'rapier'
const root = mkdtempSync(join(tmpdir(), 'mock-install-'))
const store = join(root, 'packs')
const work = join(root, 'work')
const home = join(root, 'home')
for (const d of [store, work, home]) mkdirSync(d)
const t0 = Date.now()
const step = (n, text) => console.log(`[${n}/4 ${((Date.now() - t0) / 1000).toFixed(1)} s] ${text}`)

const mock = spawn(process.execPath, [join(repo, 'test/mock-api/mock.mjs')], {
	stdio: ['ignore', 'pipe', 'inherit'],
	env: { ...process.env, MOCK_PORT: '0', MOCK_PACK_CMD: `node ${join(repo, 'runtime/anim-pack.mjs')}` },
})
const log = []
const port = await new Promise((resolve) => {
	let buf = ''
	mock.stdout.on('data', (c) => {
		buf += c
		let nl
		while ((nl = buf.indexOf('\n')) >= 0) {
			const line = buf.slice(0, nl)
			buf = buf.slice(nl + 1)
			log.push(line)
			const m = /mock API on :(\d+)/.exec(line)
			if (m) resolve(Number(m[1]))
		}
	})
})
try {
	step(1, `mock API on :${port} ; Claude Code gets « PACK ${pack} »`)
	const q = query({
		prompt: `PACK ${pack}`,
		options: {
			cwd: work,
			env: {
				PATH: process.env.PATH,
				HOME: home,
				CLAUDE_CONFIG_DIR: home,
				ANTHROPIC_BASE_URL: `http://127.0.0.1:${port}`,
				ANTHROPIC_API_KEY: 'sk-ant-mock-0000000000000000',
				NO_PROXY: '127.0.0.1,localhost',
				CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1',
				ANIM_PACKS_DIR: store,
				npm_config_cache: join(root, 'npm-cache'),
			},
			permissionMode: 'bypassPermissions',
			allowDangerouslySkipPermissions: true,
		},
	})
	let reply = ''
	for await (const m of q) if (m.type === 'result') reply = m.result || ''
	const toolResult = log.map((l) => (l.startsWith('{') ? JSON.parse(l) : {})).find((e) => e.event === 'tool_result')
	step(2, `Claude's command printed : ${(toolResult?.content || '(nothing)').trim().split('\n').join(' | ')}`)
	console.log(`      Claude's reply : ${reply}`)
	const record = JSON.parse(readFileSync(join(store, pack, 'pack.json'), 'utf8'))
	step(3, `record : ${JSON.stringify(record)} ; store holds ${readdirSync(store).join(', ')}`)
	const pkgs = Object.keys(record.packages)
	mkdirSync(join(work, 'animations/uses-pack'), { recursive: true })
	writeFileSync(join(work, 'package.json'), '{"name":"work","private":true,"type":"module"}')
	writeFileSync(
		join(work, 'animations/uses-pack/index.html'),
		`<script type="module">import * as m from '${pkgs[0]}'; console.log(Object.keys(m).length)</script>`,
	)
	const out = execFileSync(
		join(repo, 'node_modules/.bin/vite'),
		[
			'build',
			'animations/uses-pack',
			'--outDir',
			join(root, 'out'),
			'--config',
			join(repo, 'runtime/vite.config.mjs'),
			'--configLoader',
			'native',
			'--logLevel',
			'warn',
		],
		{ cwd: work, env: { ...process.env, ANIM_PACKS_DIR: store }, encoding: 'utf8' },
	)
	const built = readdirSync(join(root, 'out/assets'))
	step(4, `build check of an animation importing ${pkgs[0]} : ok, ${built.length} asset(s) ${out.trim()}`)
} finally {
	mock.kill()
	rmSync(root, { recursive: true, force: true })
}
