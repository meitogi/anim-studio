// The gateway's update path (gateway/update.mjs) : a release signed with a
// key made here — never the real one — is installed into a volume folder ;
// anything else is refused with nothing written.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { generateKeyPairSync, createHash, sign } from 'node:crypto'
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pack } from '../../core/tar.mjs'
import { buildRelease } from '../../scripts/app-archive.mjs'
import { createUpdater, archiveName, installedVersion } from '../../gateway/update.mjs'
import { createReverseProxy, createState } from '../../gateway/gateway.mjs'

const ROOT = new URL('../../', import.meta.url).pathname
const keys = generateKeyPairSync('ed25519')
const other = generateKeyPairSync('ed25519')
const signSync = (bytes) => sign(null, bytes, keys.privateKey).toString('base64')
const temp = (name) => mkdtempSync(join(tmpdir(), `${name}-`))

/** A copy of the app's files at `version` asking `core`, signed. */
function release({ version = '0.2.1', core = '^1.0.0', key = keys.privateKey, edit } = {}) {
	const root = temp('app')
	for (const part of ['server', 'web', 'runtime', 'template'])
		cpSync(join(ROOT, part), join(root, part), { recursive: true })
	const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'))
	writeFileSync(join(root, 'package.json'), JSON.stringify({ ...pkg, version, core }))
	edit?.(root)
	const r = buildRelease({ root, privateKey: key, notes: '- Ce qui change.' })
	rmSync(root, { recursive: true, force: true })
	return r
}

/** A fetch serving `files` (name → Buffer | string) under base. */
const serve = (files) => async (url) => {
	const name = url.slice(url.lastIndexOf('/') + 1)
	if (!(name in files)) return new Response('not found', { status: 404 })
	return new Response(files[name])
}

const filesOf = (r) => ({ 'app.json': r.manifest, 'app.json.sig': r.signature, [r.name]: r.archive })

function updater(files, dir = temp('volume')) {
	return {
		dir,
		u: createUpdater({
			dir,
			publicKey: keys.publicKey,
			coreVersion: '1.0.0',
			baseUrl: 'https://x',
			fetch: serve(files),
		}),
	}
}

/** Every path under dir (the « nothing written » check). */
const tree = (dir) => readdirSync(dir, { recursive: true }).sort()

test('update : a signed release is written as <version>/ and `current` points at it — same bytes as the repo', async () => {
	const r = release()
	const { dir, u } = updater(filesOf(r))
	const status = await u.status()
	assert.equal(status.enabled, true)
	assert.equal(status.compatible, true)
	assert.equal(status.installed, null)
	assert.equal(status.available.version, '0.2.1')
	assert.equal(status.available.notes, '- Ce qui change.')
	assert.equal(status.available.size, r.archive.length)
	assert.deepEqual(await u.install(), { version: '0.2.1' })
	assert.equal(readFileSync(join(dir, 'current'), 'utf8'), '0.2.1\n')
	assert.equal(installedVersion(dir), '0.2.1')
	for (const file of ['server/server.mjs', 'web/index.html', 'template/toolkit/package.json']) {
		assert.deepEqual(readFileSync(join(dir, '0.2.1', file)), readFileSync(join(ROOT, file)), file)
	}
	assert.equal(JSON.parse(readFileSync(join(dir, '0.2.1', 'package.json'), 'utf8')).version, '0.2.1')
	assert.ok(!tree(dir).some((p) => p.startsWith('.')), 'no temporary folder left')
})

test('update : keeps the previous version for the fallback, removes older ones, refuses the same version again', async () => {
	const dir = temp('volume')
	for (const v of ['0.2.1', '0.2.2', '0.2.3']) await updater(filesOf(release({ version: v })), dir).u.install()
	assert.deepEqual(readdirSync(dir).sort(), ['0.2.2', '0.2.3', 'current'])
	await assert.rejects(updater(filesOf(release({ version: '0.2.3' })), dir).u.install(), { code: 'not-newer' })
	await assert.rejects(updater(filesOf(release({ version: '0.2.0' })), dir).u.install(), { code: 'not-newer' })
	assert.equal(installedVersion(dir), '0.2.3')
})

/** Installs and expects `code`, with the volume left as it was (empty). */
async function refused(files, code) {
	const { dir, u } = updater(files)
	await assert.rejects(u.install(), (e) => {
		assert.equal(e.code, code, e.message)
		return true
	})
	assert.deepEqual(tree(dir), [], `${code} : nothing written`)
}

test('update : a manifest signed by another key is refused, nothing written', async () => {
	await refused(filesOf(release({ key: other.privateKey })), 'signature')
	const r = release()
	// app.json changed after signing : a bigger size, say
	const forged = Buffer.from(r.manifest.toString().replace('"size": ', '"size": 1'))
	await refused({ ...filesOf(r), 'app.json': forged }, 'signature')
	await refused({ ...filesOf(r), 'app.json.sig': 'not base64 at all' }, 'signature')
	const status = await updater({ ...filesOf(r), 'app.json.sig': 'AAAA' }).u.status()
	assert.equal(status.error, 'signature')
	assert.equal(status.available, undefined, 'an unsigned offer is never shown')
})

test('update : an archive other than the signed one is refused (sha256), nothing written', async () => {
	const r = release()
	const swapped = Buffer.from(r.archive)
	swapped[swapped.length - 20] ^= 1
	await refused({ ...filesOf(r), [r.name]: swapped }, 'sha256')
	await refused({ ...filesOf(r), [r.name]: Buffer.concat([r.archive, Buffer.from('x')]) }, 'size')
})

test('update : an app asking another core is refused before downloading it, nothing written', async () => {
	const r = release({ core: '^2.0.0' })
	const asked = []
	const dir = temp('volume')
	const u = createUpdater({
		dir,
		publicKey: keys.publicKey,
		coreVersion: '1.0.0',
		baseUrl: 'https://x',
		fetch: (url) => (asked.push(url.slice(10)), serve(filesOf(r))(url)),
	})
	const status = await u.status()
	assert.equal(status.compatible, false)
	await assert.rejects(u.install(), { code: 'core' })
	assert.ok(!asked.includes(r.name), 'the archive is not fetched')
	assert.deepEqual(tree(dir), [])
})

test('update : a truncated archive is refused even when its size and sha256 are the signed ones, nothing written', async () => {
	const r = release()
	const cut = r.archive.subarray(0, Math.floor(r.archive.length / 2))
	const manifest = Buffer.from(
		JSON.stringify({
			version: '0.2.1',
			core: '^1.0.0',
			size: cut.length,
			sha256: createHash('sha256').update(cut).digest('hex'),
		}),
	)
	const sig = signSync(manifest)
	await refused({ 'app.json': manifest, 'app.json.sig': sig, [archiveName('0.2.1')]: cut }, 'archive')
})

test('update : a signed archive with a path outside the app, or not the signed version, is refused', async () => {
	const signed = (files, version = '0.2.1') => {
		const archive = pack(files)
		const manifest = Buffer.from(
			JSON.stringify({
				version,
				core: '^1.0.0',
				size: archive.length,
				sha256: createHash('sha256').update(archive).digest('hex'),
			}),
		)
		return { 'app.json': manifest, 'app.json.sig': signSync(manifest), [archiveName(version)]: archive }
	}
	const pkg = Buffer.from(JSON.stringify({ version: '0.2.1', core: '^1.0.0' }))
	const server = { path: 'server/server.mjs', data: Buffer.from('') }
	await refused(
		signed([{ path: 'package.json', data: pkg }, server, { path: 'web/../../etc/x', data: Buffer.from('') }]),
		'content',
	)
	await refused(
		signed([{ path: 'package.json', data: pkg }, server, { path: 'core/launch.mjs', data: Buffer.from('') }]),
		'content',
	)
	await refused(
		signed([{ path: 'package.json', data: Buffer.from('{"version":"0.2.9","core":"^1.0.0"}') }, server]),
		'content',
	)
	await refused(signed([{ path: 'package.json', data: pkg }]), 'content')
})

test('update : no key baked in core → the button is off, nothing fetched', async () => {
	let fetched = 0
	const u = createUpdater({
		dir: temp('volume'),
		publicKey: null,
		coreVersion: '1.0.0',
		fetch: async () => (fetched++, new Response('')),
	})
	assert.deepEqual(await u.status(), { enabled: false, core: '1.0.0', installed: null })
	await assert.rejects(u.install(), { code: 'disabled' })
	assert.equal(fetched, 0)
})

const listen = (server) =>
	new Promise((r) => server.listen(0, '127.0.0.1', () => r(server.address().port))).finally(() => server.unref())

test('gateway : /_gateway/update on the page origin only ; a POST from another origin is refused, nothing written', async () => {
	const r = release()
	const { dir, u } = updater(filesOf(r))
	const app = http.createServer((req, res) => res.end('app'))
	const appPort = await listen(app)
	const state = createState({ baseHosts: [], dataFile: join(temp('gw'), 'allowlist.json') })
	const port = await listen(createReverseProxy({ appHost: '127.0.0.1', appPort, state, updater: u }))
	const url = `http://localhost:${port}/_gateway/update`
	const evil = await fetch(url, { method: 'POST', headers: { origin: 'http://evil.example' } })
	assert.equal(evil.status, 403)
	const none = await fetch(url, { method: 'POST' })
	assert.equal(none.status, 403, 'a POST without Origin')
	assert.deepEqual(tree(dir), [])
	const get = await fetch(url, { headers: { 'sec-fetch-site': 'same-origin' } })
	assert.equal((await get.json()).available.version, '0.2.1')
	const post = await fetch(url, { method: 'POST', headers: { origin: `http://localhost:${port}` } })
	assert.deepEqual(await post.json(), { version: '0.2.1' })
	assert.equal(installedVersion(dir), '0.2.1')
	const again = await fetch(url, { method: 'POST', headers: { origin: `http://localhost:${port}` } })
	assert.equal(again.status, 422)
	assert.deepEqual(await again.json(), { error: 'not-newer' })
	app.close()
})
