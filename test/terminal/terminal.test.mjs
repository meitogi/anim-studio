import { test } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { mkdtempSync, writeFileSync, chmodSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import WebSocket from 'ws'
import { BUSY_RESUME, createTerminal, terminalEnv } from '../../server/terminal.mjs'
import { createServer } from '../../server/server.mjs'

const FAKE = 'sk-ant-oat01-TESTONLY-not-a-real-token-000000000000'
const SID = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

/** node-pty's IPty, reduced to what terminal.mjs may use — nothing richer. */
function fakePty(calls) {
	return (file, args, options) => {
		const pty = { file, args, options, written: '', resized: null, killed: false, data: null, exit: null }
		calls.push(pty)
		return {
			onData: (cb) => (pty.data = cb),
			onExit: (cb) => (pty.exit = cb),
			write: (d) => (pty.written += d),
			resize: (cols, rows) => (pty.resized = [cols, rows]),
			kill: () => (pty.killed = true),
		}
	}
}

async function stack(getToken, spawn, running) {
	const noop = { tokenChanged() {}, attach() {}, detach() {}, handle: async () => {} }
	const terminal = createTerminal({ getToken, version: 't', cwd: '/work', spawn, running, log: () => {} })
	const server = createServer({
		tokens: { get: getToken, status: () => ({ state: 'absent' }) },
		chat: noop,
		sessions: async () => [],
		files: () => false,
		terminal,
	})
	await new Promise((r) => server.listen(0, '127.0.0.1', r))
	return { server, port: server.address().port }
}

function connect(port, query = '', origin = `http://localhost:${port}`) {
	const ws = new WebSocket(`ws://localhost:${port}/ws/terminal${query}`, {
		origin,
		headers: { host: `localhost:${port}` },
	})
	const got = []
	ws.on('message', (d, binary) => got.push(binary ? { out: String(d) } : JSON.parse(String(d))))
	return { ws, got }
}

test('terminal env : the token, the scrub, a terminal type — and nothing else of the server', () => {
	const env = terminalEnv(FAKE, 't', {
		PATH: '/usr/bin',
		HOME: '/home/node',
		SECRET_OF_SERVER: 'x',
		ANTHROPIC_API_KEY: 'y',
	})
	assert.equal(env.CLAUDE_CODE_OAUTH_TOKEN, FAKE)
	assert.equal(env.CLAUDE_CODE_SUBPROCESS_ENV_SCRUB, '1')
	assert.equal(env.TERM, 'xterm-256color')
	assert.equal(env.PATH, '/usr/bin')
	assert.equal(env.SECRET_OF_SERVER, undefined)
	assert.equal(env.ANTHROPIC_API_KEY, undefined)
})

test('terminal : /ws/terminal refuses a foreign Origin, a missing Origin and a foreign Host', async () => {
	const calls = []
	const { server, port } = await stack(() => FAKE, fakePty(calls))
	try {
		for (const [origin, host] of [
			['http://evil.example', `localhost:${port}`],
			[undefined, `localhost:${port}`],
			[`http://evil.example:${port}`, `evil.example:${port}`],
		]) {
			const ws = new WebSocket(`ws://127.0.0.1:${port}/ws/terminal`, { origin, headers: { host } })
			const status = await new Promise((r) => {
				ws.on('unexpected-response', (req, res) => r(res.statusCode))
				ws.on('open', () => r('open'))
				ws.on('error', () => {})
			})
			assert.equal(status, 403, `${origin} / ${host}`)
		}
		assert.equal(calls.length, 0, 'nothing spawned')
	} finally {
		server.close()
	}
})

test('terminal : no token, no process — the page is told', async () => {
	const calls = []
	const { server, port } = await stack(() => null, fakePty(calls))
	try {
		const { ws, got } = connect(port)
		const [code] = await new Promise((r) => ws.on('close', (...a) => r(a)))
		assert.deepEqual(got, [{ type: 'no-token' }])
		assert.equal(code, 4001)
		assert.equal(calls.length, 0)
	} finally {
		server.close()
	}
})

test('terminal : spawns only claude, token in its env only, resume by uuid, killed with its socket', async () => {
	const calls = []
	const { server, port } = await stack(() => FAKE, fakePty(calls))
	try {
		const a = connect(port, '?cols=120&rows=40')
		await new Promise((r) => a.ws.on('open', r))
		await wait(20)
		assert.equal(calls.length, 1)
		const [pty] = calls
		assert.equal(pty.file, 'claude')
		assert.deepEqual(pty.args, [])
		assert.equal(pty.options.cwd, '/work')
		assert.equal(pty.options.cols, 120)
		assert.equal(pty.options.rows, 40)
		assert.equal(pty.options.env.CLAUDE_CODE_OAUTH_TOKEN, FAKE)
		assert.equal(pty.options.env.CLAUDE_CODE_SUBPROCESS_ENV_SCRUB, '1')
		assert.equal(process.env.CLAUDE_CODE_OAUTH_TOKEN, undefined, 'the server keeps it out of its own env')

		a.ws.send(JSON.stringify({ type: 'input', data: 'bonjour\r' }))
		a.ws.send(JSON.stringify({ type: 'resize', cols: 90, rows: 30 }))
		a.ws.send(JSON.stringify({ type: 'resize', cols: -1, rows: 1e9 }))
		a.ws.send('not json')
		await wait(20)
		assert.equal(pty.written, 'bonjour\r')
		assert.deepEqual(pty.resized, [80, 24], 'nonsense sizes fall back')
		pty.data('\x1b[1mWelcome\x1b[0m')
		await wait(20)
		assert.deepEqual(a.got, [{ out: '\x1b[1mWelcome\x1b[0m' }])
		a.ws.close()
		await wait(30)
		assert.equal(pty.killed, true, 'closing the socket kills the PTY')

		const b = connect(port, `?resume=${SID}`)
		await new Promise((r) => b.ws.on('open', r))
		const c = connect(port, '?resume=--dangerously-skip-permissions')
		await new Promise((r) => c.ws.on('open', r))
		await wait(20)
		assert.deepEqual(calls[1].args, ['--resume', SID])
		assert.deepEqual(calls[2].args, [], 'anything but a uuid is not passed')
		calls[1].exit({ exitCode: 3 })
		const [code] = await new Promise((r) => b.ws.on('close', (...x) => r(x)))
		assert.deepEqual(b.got.at(-1), { type: 'exit', code: 3 })
		assert.equal(code, 1005)
		c.ws.close()
		for (const p of calls) assert.equal(p.file, 'claude')
	} finally {
		server.close()
	}
})

test('terminal : a session running a turn in the chat is not resumed — the pane says why, nothing spawned ; another one is', async () => {
	const calls = []
	const OTHER = 'bbbbbbbb-bbbb-cccc-dddd-eeeeeeeeeeee'
	const { server, port } = await stack(
		() => FAKE,
		fakePty(calls),
		(id) => id === SID,
	)
	try {
		const a = connect(port, `?resume=${SID}`)
		await new Promise((r) => a.ws.on('close', r))
		assert.equal(calls.length, 0, 'no claude for the running session')
		assert.deepEqual(a.got, [{ out: `\r\n${BUSY_RESUME}\r\n` }])
		assert.match(BUSY_RESUME, /^Claude travaille dans cette session dans le chat/)
		const b = connect(port, `?resume=${OTHER}`)
		await new Promise((r) => b.ws.on('open', r))
		await wait(20)
		assert.deepEqual(
			calls.map((c) => c.args),
			[['--resume', OTHER]],
		)
		b.ws.close()
	} finally {
		server.close()
	}
})

test('terminal : real node-pty runs `claude` from PATH with the token, nothing else spawned', async () => {
	// A stand-in `claude` that reports what it received, then exits.
	const dir = mkdtempSync(join(tmpdir(), 'anim-term-'))
	const bin = join(dir, 'claude')
	writeFileSync(
		bin,
		'#!/bin/sh\necho "args=[$*] token=${CLAUDE_CODE_OAUTH_TOKEN:+set} scrub=$CLAUDE_CODE_SUBPROCESS_ENV_SCRUB tty=$(test -t 0 && echo yes)"\n',
	)
	chmodSync(bin, 0o755)
	const path = process.env.PATH
	process.env.PATH = `${dir}:${path}`
	const terminal = createTerminal({ getToken: () => FAKE, version: 't', cwd: dir, log: () => {} })
	const server = http.createServer()
	server.on('upgrade', (req, socket, head) => terminal.upgrade(req, socket, head) || socket.destroy())
	await new Promise((r) => server.listen(0, '127.0.0.1', r))
	const port = server.address().port
	try {
		const { ws, got } = connect(port, `?resume=${SID}`)
		await new Promise((r) => ws.on('close', r))
		const out = got
			.filter((m) => m.out)
			.map((m) => m.out)
			.join('')
		assert.match(out, new RegExp(`args=\\[--resume ${SID}\\] token=set scrub=1 tty=yes`))
		assert.ok(!out.includes(FAKE))
		assert.deepEqual(got.at(-1), { type: 'exit', code: 0 })
	} finally {
		process.env.PATH = path
		server.close()
		rmSync(dir, { recursive: true, force: true })
	}
})
