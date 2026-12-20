import { test } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { readFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createState, createReverseProxy, VERSION as GATEWAY_VERSION } from '../../gateway/gateway.mjs'
import { createServer } from '../../server/server.mjs'
import { COMMANDS, parseVersion, compareVersions, newestTag, updateFrom } from '../../web/version.js'

const PACKAGE_VERSION = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')).version
const CORE_VERSION = readFileSync(new URL('../../core/VERSION', import.meta.url), 'utf8').trim()
const listen = (server) =>
	new Promise((r) => server.listen(0, '127.0.0.1', () => r(server.address().port))).finally(() => server.unref())

test('semver : numeric per part, v prefix accepted, pre-releases ignored', () => {
	assert.ok(compareVersions(parseVersion('0.10.0'), parseVersion('0.9.1')) > 0)
	assert.ok(compareVersions(parseVersion('v1.0.0'), parseVersion('0.99.99')) > 0)
	assert.equal(compareVersions(parseVersion('v0.2.0'), parseVersion('0.2.0')), 0)
	assert.equal(parseVersion('0.3.0-rc.1'), null)
	assert.equal(parseVersion('latest'), null)
	assert.equal(
		newestTag([{ name: 'v0.9.1' }, { name: 'v0.10.0' }, { name: 'v0.11.0-beta' }, { name: 'sha-abc' }]),
		'0.10.0',
	)
	assert.equal(newestTag([]), null)
	assert.equal(updateFrom([{ name: 'v0.10.0' }, { name: 'v0.9.1' }], '0.9.1'), '0.10.0')
	assert.equal(updateFrom([{ name: 'v0.9.1' }], '0.9.1'), null)
	assert.equal(updateFrom([{ name: 'v0.9.0' }], '0.9.1'), null)
	assert.equal(updateFrom([{ name: 'v1.0.0-rc.1' }], '0.9.1'), null)
})

test('commands : the published install and update commands, word for word', () => {
	// Copied from the project's Distribution decision ; a change there is a change here.
	const expected = {
		install: 'irm https://raw.githubusercontent.com/meitogi/anim-studio/main/install.ps1 | iex',
		open: 'start http://127.0.0.1:24300',
		folder: 'explorer "$HOME\\anim-studio"',
		stop: 'docker compose -f "$HOME\\anim-studio\\compose.yaml" down',
		logs: 'docker compose -f "$HOME\\anim-studio\\compose.yaml" logs --tail 100',
		console:
			'$env:CLAUDE_CODE_OAUTH_TOKEN = Read-Host "Token"; docker compose -f "$HOME\\anim-studio\\compose.yaml" exec -e CLAUDE_CODE_OAUTH_TOKEN -w /work app claude',
	}
	const actual = {}
	for (const { id, label, command } of COMMANDS) {
		assert.ok(label, `${id} has a label`)
		actual[id] = command
	}
	assert.deepEqual(actual, expected)
	assert.deepEqual(Object.keys(actual), Object.keys(expected), 'install first, in this order')
})

test("gateway : answers its baked version (core's : the gateway is part of core) on the page origin only", async () => {
	assert.equal(GATEWAY_VERSION, CORE_VERSION)
	const app = http.createServer((req, res) => res.end(`app ${req.url}`))
	const appPort = await listen(app)
	const state = createState({ baseHosts: [], dataFile: join(mkdtempSync(join(tmpdir(), 'gw-')), 'allowlist.json') })
	const page = await listen(createReverseProxy({ appHost: '127.0.0.1', appPort, state }))
	const res = await fetch(`http://127.0.0.1:${page}/_gateway/version`)
	assert.equal(res.headers.get('cache-control'), 'no-store')
	assert.deepEqual(await res.json(), { version: CORE_VERSION })
	const preview = await listen(createReverseProxy({ appHost: '127.0.0.1', appPort }))
	assert.equal(await (await fetch(`http://127.0.0.1:${preview}/_gateway/version`)).text(), 'app /_gateway/version')
	app.close()
})

test('page : CSP lets the browser reach api.github.com only ; header and panel wired', async () => {
	const server = createServer({ tokens: {}, chat: {}, sessions: async () => [] })
	const port = await listen(server)
	const get = (path) => fetch(`http://localhost:${port}${path}`)
	const page = await get('/')
	const csp = page.headers.get('content-security-policy')
	assert.match(csp, /connect-src 'self' https:\/\/api\.github\.com;/)
	assert.match(csp, /default-src 'self';/)
	const html = await page.text()
	for (const needle of [
		'src="/version.js" type="module"',
		'href="/version.css"',
		'id="version"',
		'id="version-note"',
		'id="update-available"',
		'id="help-launch"',
		'src="/help.js" type="module"',
	]) {
		assert.ok(html.includes(needle), needle)
	}
	assert.equal((await get('/version.js')).status, 200)
	assert.equal((await get('/version.css')).status, 200)
	const info = await fetch(`http://localhost:${port}/api/info`, { headers: { 'sec-fetch-site': 'same-origin' } })
	assert.deepEqual(
		await info.json(),
		{ version: PACKAGE_VERSION, core: CORE_VERSION, fallback: null, dir: null },
		'no folder from the install script : null',
	)
	server.close()
})

test('/api/info : dir, the folder the install script wrote to .env (ANIM_STUDIO_DIR), as given', async () => {
	const dir = 'C:\\Users\\Kévin\\Documents\\anim-studio'
	const server = createServer({ tokens: {}, chat: {}, sessions: async () => [], dir })
	const port = await listen(server)
	const info = await fetch(`http://localhost:${port}/api/info`, { headers: { 'sec-fetch-site': 'same-origin' } })
	assert.deepEqual(await info.json(), { version: PACKAGE_VERSION, core: CORE_VERSION, fallback: null, dir })
	server.close()
})

test('/api/info : with no dir handed in, dir comes from the ANIM_STUDIO_DIR environment variable', async () => {
	const dir = 'C:\\Users\\Kévin\\Documents\\anim-studio'
	const before = process.env.ANIM_STUDIO_DIR
	process.env.ANIM_STUDIO_DIR = dir
	try {
		const server = createServer({ tokens: {}, chat: {}, sessions: async () => [] })
		const port = await listen(server)
		const info = await fetch(`http://localhost:${port}/api/info`, { headers: { 'sec-fetch-site': 'same-origin' } })
		assert.equal((await info.json()).dir, dir)
		server.close()
	} finally {
		if (before === undefined) delete process.env.ANIM_STUDIO_DIR
		else process.env.ANIM_STUDIO_DIR = before
	}
})
