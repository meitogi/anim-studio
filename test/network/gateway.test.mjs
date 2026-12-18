import { test } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import net from 'node:net'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import WebSocket, { WebSocketServer } from 'ws'
import {
	parseAllowlist,
	hostMatches,
	isPrivateAddress,
	splitTarget,
	originAllowed,
	validHost,
	createState,
	createProxy,
	createAdmin,
	createReverseProxy,
	INSTALL_LINES,
	STUCK_AFTER,
} from '../../gateway/gateway.mjs'

const listen = (server) =>
	new Promise((r) => server.listen(0, '127.0.0.1', () => r(server.address().port))).finally(() => server.unref())
const freshState = (baseHosts = ['api.anthropic.com']) =>
	createState({ baseHosts, dataFile: join(mkdtempSync(join(tmpdir(), 'gw-')), 'allowlist.json') })

const rawConnect = net.connect

/** Plain http.request : fetch may not let a test choose the Host header. */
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

/** Sends a raw CONNECT and returns the status line. */
function connect(port, target) {
	return new Promise((resolve, reject) => {
		const s = rawConnect(port, '127.0.0.1', () => s.write(`CONNECT ${target} HTTP/1.1\r\nHost: ${target}\r\n\r\n`))
		let data = ''
		s.on('data', (d) => {
			data += d
			if (data.includes('\r\n')) {
				resolve(data.split('\r\n')[0])
				s.destroy()
			}
		})
		s.on('error', reject)
	})
}

test('the shipped allowlist parses to hosts only, every line justified', () => {
	const text = readFileSync(new URL('../../gateway/allowlist.txt', import.meta.url), 'utf8')
	const hosts = parseAllowlist(text)
	assert.ok(hosts.includes('api.anthropic.com'))
	assert.ok(hosts.includes('registry.npmjs.org'))
	for (const h of hosts) assert.ok(validHost(h), h)
	for (const line of text.split('\n')) {
		if (line.trim() && !line.startsWith('#')) assert.match(line, /#\s*\S/, `no reason on: ${line}`)
	}
})

test('host matching : exact, wildcard, no suffix tricks', () => {
	const list = ['api.anthropic.com', '*.example.org']
	assert.equal(hostMatches('api.anthropic.com', list), true)
	assert.equal(hostMatches('evilapi.anthropic.com', list), false)
	assert.equal(hostMatches('api.anthropic.com.evil.net', list), false)
	assert.equal(hostMatches('cdn.example.org', list), true)
	assert.equal(hostMatches('example.org', list), false)
	assert.equal(hostMatches('badexample.org', list), false)
})

test('private addresses', () => {
	for (const ip of [
		'10.1.2.3',
		'127.0.0.1',
		'172.16.0.1',
		'172.31.255.255',
		'192.168.1.1',
		'169.254.169.254',
		'100.64.0.1',
		'0.0.0.0',
		'::1',
		'fe80::1',
		'fd00::1',
		'::ffff:10.0.0.1',
		'224.0.0.1',
	]) {
		assert.equal(isPrivateAddress(ip), true, ip)
	}
	for (const ip of ['1.1.1.1', '160.79.104.10', '172.32.0.1', '2606:4700::1111', '::ffff:8.8.8.8']) {
		assert.equal(isPrivateAddress(ip), false, ip)
	}
	assert.equal(isPrivateAddress('not-an-ip'), true)
})

test('CONNECT targets', () => {
	assert.deepEqual(splitTarget('Example.COM:443'), { host: 'example.com', port: 443 })
	assert.deepEqual(splitTarget('[::1]:443'), { host: '::1', port: 443 })
	assert.equal(splitTarget('nonsense'), null)
})

test('Origin rule : loopback Host, Origin equal to Host for writes', () => {
	const req = (headers) => ({ headers })
	assert.equal(
		originAllowed(req({ host: 'localhost:26302', origin: 'http://localhost:26302' }), { unsafe: true }),
		true,
	)
	assert.equal(
		originAllowed(req({ host: 'localhost:26302', origin: 'http://localhost:26300' }), { unsafe: true }),
		false,
	)
	assert.equal(originAllowed(req({ host: 'localhost:26302' }), { unsafe: true }), false)
	assert.equal(
		originAllowed(req({ host: 'evil.example:26302', origin: 'http://evil.example:26302' }), { unsafe: true }),
		false,
	)
	assert.equal(
		originAllowed(req({ host: 'localhost:26302', 'sec-fetch-site': 'same-origin' }), { unsafe: false }),
		true,
	)
	assert.equal(
		originAllowed(req({ host: 'localhost:26302', 'sec-fetch-site': 'cross-site' }), { unsafe: false }),
		false,
	)
})

test('state : session and permanent additions, base removal, persistence', () => {
	const dir = mkdtempSync(join(tmpdir(), 'gw-'))
	const dataFile = join(dir, 'allowlist.json')
	const s = createState({ baseHosts: ['api.anthropic.com'], dataFile })
	s.refuse('example.com', 'not-allowed')
	assert.equal(s.pendingRefusals().length, 1)
	s.allow('example.com', 'session')
	assert.equal(s.allowed('example.com'), true)
	assert.equal(s.pendingRefusals().length, 0)
	s.allow('example.net', 'always')
	s.remove('api.anthropic.com')
	assert.equal(s.allowed('api.anthropic.com'), false)
	const reloaded = createState({ baseHosts: ['api.anthropic.com'], dataFile })
	assert.equal(reloaded.allowed('example.net'), true, 'always survives a restart')
	assert.equal(reloaded.allowed('example.com'), false, 'session does not')
	assert.equal(reloaded.allowed('api.anthropic.com'), false, 'removal of a base host survives')
	reloaded.allow('api.anthropic.com', 'always')
	assert.equal(reloaded.allowed('api.anthropic.com'), true)
})

test('CONNECT proxy refuses : unknown host, other port, private IP, name resolving to private', async () => {
	const state = freshState(['api.anthropic.com', 'rebind.test'])
	const lookup = async () => [{ address: '10.0.0.5', family: 4 }]
	const port = await listen(createProxy(state, { lookup }))
	assert.match(await connect(port, 'example.com:443'), / 403 /)
	assert.match(await connect(port, 'api.anthropic.com:80'), / 403 /)
	assert.match(await connect(port, '10.0.0.1:443'), / 403 /)
	assert.match(await connect(port, '[::1]:443'), / 403 /)
	assert.match(await connect(port, 'rebind.test:443'), / 403 /)
	const { refusals } = state.snapshot()
	const reasons = {}
	for (const r of refusals) reasons[r.host] = r.reason
	assert.deepEqual(reasons, {
		'example.com': 'not-allowed',
		'api.anthropic.com:80': 'port',
		'10.0.0.1': 'private-address',
		'::1': 'private-address',
		'rebind.test': 'private-address',
	})
	assert.equal(state.pendingRefusals().length, 1, 'only the allowable one counts')
})

test('CONNECT proxy tunnels an allowed host to the address it checked', async () => {
	const echo = net.createServer((s) => s.pipe(s))
	const echoPort = await listen(echo)
	const state = freshState(['echo.test'])
	// The double answers with a public address ; the test then reroutes the
	// socket to the local echo server by intercepting net.connect's target.
	let dialed = null
	const lookup = async () => [{ address: '93.184.216.34', family: 4 }]
	net.connect = (p, h, cb) => {
		dialed = `${h}:${p}`
		return rawConnect(echoPort, '127.0.0.1', cb)
	}
	try {
		const port = await listen(createProxy(state, { lookup }))
		const line = await connect(port, 'echo.test:443')
		assert.match(line, / 200 /)
		assert.equal(dialed, '93.184.216.34:443')
	} finally {
		net.connect = rawConnect
	}
})

test('admin API : own Origin only, never framed, Host must be loopback', async () => {
	const state = freshState()
	state.refuse('example.com', 'not-allowed')
	const port = await listen(createAdmin(state))
	const post = (origin, body, host = `localhost:${port}`) =>
		request(port, {
			method: 'POST',
			path: '/api/allow',
			headers: { host, origin, 'content-type': 'application/json' },
			body: JSON.stringify(body),
		})
	assert.equal((await post('http://localhost:26300', { host: 'example.com' })).status, 403)
	assert.equal((await post('http://evil.example', { host: 'example.com' })).status, 403)
	assert.equal((await post(`http://evil.example:${port}`, { host: 'example.com' }, `evil.example:${port}`)).status, 403)
	assert.equal(state.allowed('example.com'), false)
	const ok = await post(`http://localhost:${port}`, { host: 'example.com', scope: 'session' })
	assert.equal(ok.status, 200)
	assert.equal(state.allowed('example.com'), true)
	assert.equal((await post(`http://localhost:${port}`, { host: 'bad host!' })).status, 400)
	const page = await request(port, { headers: { host: `localhost:${port}` } })
	assert.equal(page.status, 200)
	assert.match(page.headers['content-security-policy'], /frame-ancestors 'none'/)
	assert.equal(page.headers['x-frame-options'], 'DENY')
})

test('reverse proxy : HTTP and WebSocket reach the app untouched, status counts refusals', async () => {
	const app = http.createServer((req, res) => res.end(`${req.headers.host} ${req.headers.origin || '-'} ${req.url}`))
	const wss = new WebSocketServer({ server: app })
	wss.on('connection', (ws, req) => ws.send(`hello ${req.headers.origin}`))
	const appPort = await listen(app)
	const state = freshState()
	state.refuse('example.com', 'not-allowed')
	const port = await listen(createReverseProxy({ appHost: '127.0.0.1', appPort, state }))
	const res = await fetch(`http://127.0.0.1:${port}/x?y=1`, { headers: { origin: 'http://localhost:26300' } })
	assert.equal(await res.text(), `127.0.0.1:${port} http://localhost:26300 /x?y=1`)
	const status = await (await fetch(`http://127.0.0.1:${port}/_gateway/status`)).json()
	assert.deepEqual(status, { refusals: 1 })
	const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`, { origin: 'http://localhost:26300' })
	const first = await new Promise((resolve, reject) => {
		ws.on('message', (d) => resolve(String(d)))
		ws.on('error', reject)
	})
	assert.equal(first, 'hello http://localhost:26300')
	ws.close()
	app.close()
})

test('reverse proxy : app down → « démarre » ; down for more than 30 s → the likely cause (folder moved), its folder and both install lines ; up again → the app', async () => {
	const { COMMANDS, UNIX_COMMANDS } = await import('../../web/version.js')
	assert.deepEqual(
		INSTALL_LINES.map((l) => l[1]),
		[COMMANDS[0].command, UNIX_COMMANDS[0].command],
		"the panel's install lines",
	)
	assert.equal(STUCK_AFTER, 30_000)
	let clock = 1_000_000
	const dir = '/Users/kev/Mes <animations>/anim-studio'
	const make = (appPort, d) => listen(createReverseProxy({ appHost: '127.0.0.1', appPort, dir: d, now: () => clock }))
	// a port nobody listens on : close the server we got the port from
	const closed = http.createServer()
	const deadPort = await listen(closed)
	closed.close()
	const port = await make(deadPort, dir)
	const first = await request(port, {})
	assert.equal(first.status, 502)
	assert.match(first.text, /anim-studio démarre…/)
	assert.match(first.text, /http-equiv="refresh" content="2"/)
	clock += STUCK_AFTER
	assert.match((await request(port, {})).text, /démarre…/, '30 s : still starting')
	clock += 1
	const stuck = await request(port, {})
	assert.equal(stuck.status, 502)
	assert.ok(stuck.text.includes('<h1 style="font-size:1.3rem">Le studio ne démarre pas.</h1>'))
	assert.ok(
		stuck.text.includes(
			'Le plus souvent, son dossier a été déplacé, renommé ou supprimé : <code>/Users/kev/Mes &#60;animations&#62;/anim-studio</code>.',
		),
		'the folder, escaped',
	)
	assert.ok(
		stuck.text.includes(
			"Remets-le à cette place, ou relance la ligne d'installation : elle le retrouve et te demande son nouveau chemin.",
		),
	)
	assert.ok(stuck.text.includes(`<pre>${COMMANDS[0].command}</pre>`))
	assert.ok(stuck.text.includes(`<pre>${UNIX_COMMANDS[0].command.replace(/&/g, '&#38;')}</pre>`))
	assert.match(stuck.text, /http-equiv="refresh" content="15"/, 'still refreshes itself, slowly enough to copy a line')
	// no folder known (dev) : the cause without a path
	const devPort = await make(deadPort, null)
	await request(devPort, {})
	clock += STUCK_AFTER + 1
	assert.ok((await request(devPort, {})).text.includes('déplacé, renommé ou supprimé.</p>'))
	// the app answers again : back to it, and the clock starts over on the next failure
	const app = http.createServer((req, res) => res.end('app'))
	const appPort = await listen(app)
	const flaky = await make(appPort, dir)
	app.close()
	await request(flaky, {})
	clock += STUCK_AFTER + 1
	assert.match((await request(flaky, {})).text, /ne démarre pas/)
	const again = http.createServer((req, res) => res.end('app'))
	await new Promise((r) => again.listen(appPort, '127.0.0.1', r))
	assert.equal((await request(flaky, {})).text, 'app')
	again.close()
	await new Promise((r) => setTimeout(r, 20))
	assert.match((await request(flaky, {})).text, /démarre…/, 'a new failure starts the 30 s again')
})
