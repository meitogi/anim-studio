import { test } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { readFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createState, createReverseProxy, VERSION as GATEWAY_VERSION } from '../gateway/gateway.mjs'
import { createServer } from '../server/server.mjs'
import { COMMANDS, parseVersion, compareVersions, newestTag, updateFrom } from '../web/version.js'

const PACKAGE_VERSION = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version
const listen = server => new Promise(r => server.listen(0, '127.0.0.1', () => r(server.address().port))).finally(() => server.unref())

test('semver : numeric per part, v prefix accepted, pre-releases ignored', () => {
	assert.ok(compareVersions(parseVersion('0.10.0'), parseVersion('0.9.1')) > 0)
	assert.ok(compareVersions(parseVersion('v1.0.0'), parseVersion('0.99.99')) > 0)
	assert.equal(compareVersions(parseVersion('v0.2.0'), parseVersion('0.2.0')), 0)
	assert.equal(parseVersion('0.3.0-rc.1'), null)
	assert.equal(parseVersion('latest'), null)
	assert.equal(newestTag([{ name: 'v0.9.1' }, { name: 'v0.10.0' }, { name: 'v0.11.0-beta' }, { name: 'sha-abc' }]), '0.10.0')
	assert.equal(newestTag([]), null)
	assert.equal(updateFrom([{ name: 'v0.10.0' }, { name: 'v0.9.1' }], '0.9.1'), '0.10.0')
	assert.equal(updateFrom([{ name: 'v0.9.1' }], '0.9.1'), null)
	assert.equal(updateFrom([{ name: 'v0.9.0' }], '0.9.1'), null)
	assert.equal(updateFrom([{ name: 'v1.0.0-rc.1' }], '0.9.1'), null)
})

test('commands : the published install and update commands, word for word', () => {
	// Copied from the project's Distribution decision ; a change there is a change here.
	const expected = {
		folder: 'mkdir anim-studio; cd anim-studio',
		start: 'docker compose -f oci://ghcr.io/meitogi/anim-studio-compose:latest up -d',
		open: 'start http://localhost:26300',
		update: 'docker compose -f oci://ghcr.io/meitogi/anim-studio-compose:latest pull; docker compose -f oci://ghcr.io/meitogi/anim-studio-compose:latest up -d',
		stop: 'docker compose -f oci://ghcr.io/meitogi/anim-studio-compose:latest down',
		'fallback-start': 'iwr https://raw.githubusercontent.com/meitogi/anim-studio/main/compose.yaml -OutFile compose.yaml; docker compose up -d',
		'fallback-update': 'iwr https://raw.githubusercontent.com/meitogi/anim-studio/main/compose.yaml -OutFile compose.yaml; docker compose pull; docker compose up -d',
		'fallback-stop': 'docker compose down',
	}
	const actual = {}
	for (const { id, label, command } of COMMANDS) {
		assert.ok(label, `${id} has a label`)
		actual[id] = command
	}
	assert.deepEqual(actual, expected)
})

test('gateway : answers its baked version on the page origin only', async () => {
	assert.equal(GATEWAY_VERSION, PACKAGE_VERSION)
	const app = http.createServer((req, res) => res.end(`app ${req.url}`))
	const appPort = await listen(app)
	const state = createState({ baseHosts: [], dataFile: join(mkdtempSync(join(tmpdir(), 'gw-')), 'allowlist.json') })
	const page = await listen(createReverseProxy({ appHost: '127.0.0.1', appPort, state }))
	const res = await fetch(`http://127.0.0.1:${page}/_gateway/version`)
	assert.equal(res.headers.get('cache-control'), 'no-store')
	assert.deepEqual(await res.json(), { version: PACKAGE_VERSION })
	const preview = await listen(createReverseProxy({ appHost: '127.0.0.1', appPort }))
	assert.equal(await (await fetch(`http://127.0.0.1:${preview}/_gateway/version`)).text(), 'app /_gateway/version')
	app.close()
})

test('page : CSP lets the browser reach api.github.com only ; header and panel wired', async () => {
	const server = createServer({ tokens: {}, chat: {}, sessions: async () => [] })
	const port = await listen(server)
	const get = path => fetch(`http://localhost:${port}${path}`)
	const page = await get('/')
	const csp = page.headers.get('content-security-policy')
	assert.match(csp, /connect-src 'self' https:\/\/api\.github\.com;/)
	assert.match(csp, /default-src 'self';/)
	const html = await page.text()
	for (const needle of ['src="/version.js" type="module"', 'href="/version.css"', 'id="version"', 'id="version-note"', 'id="update-available"', 'id="help-launch"', 'src="/help.js" type="module"']) {
		assert.ok(html.includes(needle), needle)
	}
	assert.equal((await get('/version.js')).status, 200)
	assert.equal((await get('/version.css')).status, 200)
	const info = await fetch(`http://localhost:${port}/api/info`, { headers: { 'sec-fetch-site': 'same-origin' } })
	assert.deepEqual(await info.json(), { version: PACKAGE_VERSION })
	server.close()
})
