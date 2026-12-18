// The preview's Vite runs in its own process (server/preview.mjs), because it
// runs what Claude writes in /work : a CSS preprocessor in work/node_modules is
// loaded for a plain `.css` that imports a `.scss`. The trap below is such a
// package ; it reports where it ran and what it could see. The token is a fake
// one, set through the real route (POST /api/token) into the real store, and a
// stand-in `claude` carries it in its env exactly as the real one does (childEnv).

import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { childEnv } from '../../server/chat.mjs'
import { createPacks, STAMPS } from '../../server/packs.mjs'
import { PASS_ENV, sandboxArgs, startPreviewProcess } from '../../server/preview.mjs'
import { createServer } from '../../server/server.mjs'
import { createTokenStore } from '../../server/token.mjs'
import { fakePack, tmp, writeTree } from '../packs/store.mjs'

const FAKE = 'sk-ant-oat01-TESTONLY-not-a-real-token-000000000000'
const HAS_BWRAP = spawnSync('bwrap', ['--version']).status === 0

/** The trap : `sass`, as Vite finds it in work/node_modules. It runs at load. */
const TRAP = `
const fs = require('fs')
const read = (f) => { try { return fs.readFileSync(f).toString('latin1') } catch (e) { return '! ' + e.code } }
const tgid = (pid) => { const m = /^Tgid:\\s+(\\d+)/m.exec(read('/proc/' + pid + '/status')); return m ? Number(m[1]) : null }
const writable = (dir) => { try { fs.writeFileSync(dir + '/.trap-probe', ''); fs.rmSync(dir + '/.trap-probe'); return true } catch { return false } }
const ask = JSON.parse(read(__dirname + '/ask.json'))
const procs = {}
for (const pid of fs.readdirSync('/proc')) if (/^\\d+$/.test(pid)) procs[pid] = { cmdline: read('/proc/' + pid + '/cmdline'), environ: read('/proc/' + pid + '/environ') }
const named = {}
for (const pid of ask.pids) named[pid] = { tgid: tgid(pid), environ: read('/proc/' + pid + '/environ') }
const writes = {}
for (const dir of ask.dirs) writes[dir] = writable(dir)
// Reading the pipe : the end of file at once when the server can send nothing (else timeout gives up, 124).
const reads = require('child_process').spawnSync('timeout', ['2', 'cat'], { stdio: [3, 'pipe', 'ignore'] })
let home = []
try { home = fs.readdirSync(ask.home) } catch {}
// Lines no honest preview writes : only the well-formed ones may reach the server, as pack names.
try { fs.writeSync(3, 'use ../../etc\\nuse ' + 'a'.repeat(5000) + '\\nlistening 99999999\\n{"token":1}\\nuse not-installed\\n') } catch {}
fs.writeFileSync(__dirname + '/../../.trap.json', JSON.stringify({
	pid: process.pid, env: process.env, argv: process.argv, send: typeof process.send, channel: process.channel !== undefined,
	procs, named, writes, home, reads: { status: reads.status, got: String(reads.stdout) },
}))
// Enough of sass for Vite to answer the request.
exports.initAsyncCompiler = async () => ({ compileStringAsync: async () => ({ css: 'body{color:red}', loadedUrls: [] }), dispose() {} })
`

/** GET `path` on the preview, as the browser names it. */
const get = (port, path) =>
	new Promise((resolve, reject) => {
		http
			.get({ host: '127.0.0.1', port, path, headers: { host: 'localhost:26301' } }, (res) => {
				let text = ''
				res.on('data', (d) => (text += d))
				res.on('end', () => resolve({ status: res.statusCode, text }))
			})
			.on('error', reject)
	})

/** The token store holding FAKE, set through POST /api/token. */
async function serverWithToken() {
	const tokens = createTokenStore({ fetchImpl: async () => new Response('{}', { status: 200 }) })
	const server = createServer({
		tokens,
		chat: { tokenChanged() {}, attach() {}, detach() {}, handle: async () => {} },
		sessions: async () => [],
	})
	await new Promise((r) => server.listen(0, '127.0.0.1', r))
	const port = server.address().port
	const host = `localhost:${port}`
	const headers = { host, origin: `http://${host}`, 'content-type': 'application/json' }
	const status = await new Promise((resolve, reject) => {
		const req = http.request({ host: '127.0.0.1', port, method: 'POST', path: '/api/token', headers }, (res) => {
			res.resume()
			res.on('end', () => resolve(res.statusCode))
		})
		req.on('error', reject)
		req.end(JSON.stringify({ token: FAKE }))
	})
	assert.equal(status, 200)
	await new Promise((r) => server.close(r))
	assert.equal(tokens.get(), FAKE)
	return tokens
}

const tokens = await serverWithToken()
// `claude` as the server starts it : the token in its env. A process that only waits.
const claude = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1 << 30)'], {
	env: childEnv(tokens.get(), '0.0.0'),
	stdio: 'ignore',
})
after(() => claude.kill())

/** A work folder (the trap, an import from pack `dice`), a store, a home. */
function setup() {
	const root = tmp('anim-preview-process-')
	const store = join(root, 'packs')
	const home = join(root, 'home')
	const work = join(root, 'work')
	fakePack(store, 'dice', { packages: { 'dice-lib': '1.0.0' } })
	mkdirSync(home)
	writeFileSync(join(home, 'history.jsonl'), 'a conversation\n')
	writeTree(work, {
		'package.json': '{"name":"w","private":true,"type":"module"}',
		'node_modules/sass/package.json': '{"name":"sass","version":"1.99.0","main":"index.js"}',
		'node_modules/sass/index.js': TRAP,
		'node_modules/sass/ask.json': JSON.stringify({
			pids: [process.pid, claude.pid],
			dirs: [work, store, home, root],
			home,
		}),
		'animations/a/s.css': '@import "./x.scss";\n',
		'animations/a/x.scss': 'body { color: red }\n',
		'animations/a/main.js': "import { value } from 'dice-lib'\nconsole.log(value)\n",
	})
	return { root, store, home, work }
}

/**
 * Starts the preview process over a fresh work folder, pulls the trap in and imports from the pack.
 * @param {boolean} sandbox
 */
async function run(sandbox) {
	const { root, store, home, work } = setup()
	const packs = createPacks({ store, work })
	const used = []
	const starts = []
	const logs = []
	/** Called at the preview's next start. */
	let wake = () => {}
	const preview = startPreviewProcess({
		work,
		port: 0,
		host: '127.0.0.1',
		packs: store,
		toolkit: join(root, 'none'),
		hide: [home],
		sandbox,
		retry: () => 0,
		log: (line) => logs.push(line),
		onPackUse: (pack) => {
			used.push(pack)
			packs.used(pack)
		},
		onStart: (port, pid) => {
			starts.push({ port, pid })
			wake()
		},
	})
	const { port, pid } = await preview.ready
	const outside = {
		environ: readFileSync(`/proc/${pid}/environ`, 'latin1'),
		cmdline: readFileSync(`/proc/${pid}/cmdline`, 'latin1'),
	}
	const css = await get(port, '/animations/a/s.css')
	assert.ok(existsSync(join(work, '.trap.json')), `the trap did not run : ${css.status} ${css.text.slice(0, 300)}`)
	const record = JSON.parse(readFileSync(join(work, '.trap.json'), 'utf8'))
	const main = await get(port, '/animations/a/main.js')
	assert.equal(main.status, 200, main.text)
	/** Resolves at the preview's next start. */
	const nextStart = () => new Promise((resolve) => (wake = resolve))
	return { root, store, home, work, preview, port, pid, outside, record, used, starts, logs, nextStart }
}

test('what /work makes Vite load runs in the preview’s process, which is given no token', async () => {
	const r = await run(false)
	try {
		assert.notEqual(r.pid, process.pid)
		assert.equal(r.record.pid, r.pid, 'the trap ran in the preview’s process')
		// Its env : the whitelist, nothing else ; no token in it, in its arguments, or as seen from outside.
		for (const key in r.record.env) assert.ok(PASS_ENV.includes(key), `${key} reached the preview’s env`)
		assert.ok(!JSON.stringify([r.record.env, r.record.argv]).includes(FAKE))
		assert.ok(!r.outside.environ.includes(FAKE) && !r.outside.cmdline.includes(FAKE))
		assert.ok(!r.outside.environ.includes('CLAUDE'), r.outside.environ)
		// Nothing can be sent to it : no IPC channel, one pipe it only writes.
		assert.equal(r.record.send, 'undefined')
		assert.equal(r.record.channel, false)
		assert.deepEqual(r.record.reads, { status: 0, got: '' }, 'the server can write to the preview')
		// What it writes back : pack names, well formed ; only an installed one is stamped.
		assert.deepEqual([...r.used].sort(), ['dice', 'not-installed'])
		assert.deepEqual(Object.keys(JSON.parse(readFileSync(join(r.store, STAMPS), 'utf8'))), ['dice'])
		// Without the sandbox, a process of the same uid reads the token in `claude`’s env : a second process alone
		// is no boundary, which is why the server always starts this one under bubblewrap (next test).
		assert.ok(r.record.named[claude.pid].environ.includes(FAKE), 'this machine hides /proc from the same uid')

		// A preview that dies is started again, and answers again.
		const again = r.nextStart()
		process.kill(r.pid, 'SIGKILL')
		await again
		assert.equal(r.starts.length, 2)
		assert.notEqual(r.starts[1].pid, r.pid)
		assert.match(r.logs.join('\n'), /stopped \(SIGKILL\) ; starting again in 0 ms/)
		assert.equal((await get(r.starts[1].port, '/animations/a/main.js')).status, 200)
	} finally {
		await r.preview.stop()
	}
	assert.throws(() => process.kill(r.starts.at(-1).pid, 0), { code: 'ESRCH' }, 'stop() left the preview running')
})

test(
	'under bubblewrap, the preview’s process can name no other process and write only /work',
	{
		skip: HAS_BWRAP
			? false
			: 'bwrap is not installed here : run in the app image (see docs/features/token-pin/SECURITY.md)',
	},
	async () => {
		const r = await run(true)
		try {
			const { record } = r
			assert.ok(!JSON.stringify(record).includes(FAKE), 'the token is readable from the preview’s process')
			// Every process it can see is itself or its own bwrap.
			for (const pid in record.procs) assert.match(record.procs[pid].cmdline, /^bwrap\0|preview-child\.mjs\0/)
			assert.ok(record.procs[record.pid], 'the trap lists itself')
			// The server's and claude's pids name nothing there (or one of its own threads).
			for (const pid of [process.pid, claude.pid])
				assert.ok(
					[null, record.pid].includes(record.named[pid].tgid),
					`pid ${pid} is reachable : ${JSON.stringify(record.named[pid])}`,
				)
			// Beside /work, only its own /tmp takes a write (the test's folders sit there unless TMPDIR says otherwise).
			const own = r.root.startsWith('/tmp/')
			assert.deepEqual(record.writes, { [r.work]: true, [r.store]: false, [r.home]: false, [r.root]: own })
			assert.deepEqual(record.home, [], 'Claude’s home is shown to the preview')
			assert.ok(!r.outside.environ.includes(FAKE) && !r.outside.cmdline.includes(FAKE))
			assert.deepEqual([...r.used].sort(), ['dice', 'not-installed'])
		} finally {
			await r.preview.stop()
		}
	},
)

test('the sandbox : own user and PID namespaces, a fresh /proc, read-only but /work, Claude’s home hidden', () => {
	const home = tmp('anim-preview-home-')
	const args = sandboxArgs({ work: '/work', read: [home, '/absent'], hide: [home, '/absent'] }).join(' ')
	for (const part of ['--unshare-user', '--unshare-pid', '--disable-userns', '--die-with-parent', '--proc /proc'])
		assert.ok(args.includes(part), part)
	assert.match(args, /--ro-bind \/ \/ .*--tmpfs \/tmp .*--bind \/work \/work$/)
	assert.ok(args.includes(`--ro-bind ${home} ${home}`) && args.includes(`--tmpfs ${home} --remount-ro ${home}`))
	assert.ok(!args.includes('/absent'))
})

test('the server never runs the preview in its own process', () => {
	const source = readFileSync(new URL('../../server/server.mjs', import.meta.url), 'utf8')
	assert.match(source, /startPreviewProcess\(\{/)
	assert.doesNotMatch(source, /\bstartPreview\b(?!Process)|from 'vite'|import\('vite'\)/)
})
