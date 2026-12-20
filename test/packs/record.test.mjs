// The pack record and the stamps file are read from a Claude-writable store : a FIFO, a link, a
// folder or a huge file there is unreadable, never a block of the server nor a crash.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { execFileSync, spawn } from 'node:child_process'
import {
	existsSync,
	lstatSync,
	mkdirSync,
	readFileSync,
	rmSync,
	symlinkSync,
	truncateSync,
	writeFileSync,
} from 'node:fs'
import { join } from 'node:path'
import { MAX_JSON_BYTES, RECORD, installedPacks, readJsonNoFollow, readRecord } from '../../runtime/packs.mjs'
import { STAMPS } from '../../server/packs.mjs'
import { fakePack, tmp } from './store.mjs'

const SERVER = new URL('../../server/', import.meta.url).href
/**
 * The child process : a FIFO in the store blocks whoever opens it, so the reader runs there, where
 * the test can give up on it and kill it. `serve <store>` starts the studio's server on a free port
 * and prints it ; `used <store> <pack>` calls used(pack), then prints the names list() gives.
 */
const CHILD = `
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { createPacks } from '${SERVER}packs.mjs'
import { createServer } from '${SERVER}server.mjs'
const [mode, store, pack] = process.argv.slice(1)
const work = join(store, '..', 'work')
mkdirSync(work, { recursive: true })
const packs = createPacks({ store, work, catalogue: {}, now: () => Date.parse('2026-12-18T12:00:00Z') })
if (mode === 'serve') {
	const server = createServer({ tokens: {}, chat: {}, sessions: async () => [], work, packs })
	server.listen(0, '127.0.0.1', () => console.log(server.address().port))
} else {
	packs.used(pack)
	console.log(JSON.stringify(packs.list().map((p) => p.name)))
	process.exit(0)
}
`
/** The child's command line. */
const childCommand = (...args) => [process.execPath, ['--input-type=module', '-e', CHILD, ...args]]
/** How long a request may take : the reader never waits, so a second is plenty even under load. */
const BOUND = 4000

/** A store holding a good pack `good` ; returns its path (the work folder is its sibling). */
function store() {
	const root = tmp()
	const dir = join(root, 'packs')
	fakePack(dir, 'good')
	return dir
}

/** Runs the child in `mode` ; resolves with its stdout, rejects when it does not end within BOUND. */
function runChild(args) {
	return new Promise((resolve, reject) => {
		const child = spawn(...childCommand(...args), { stdio: ['ignore', 'pipe', 'inherit'] })
		let out = ''
		child.stdout.on('data', (d) => (out += d))
		const timer = setTimeout(() => {
			child.kill('SIGKILL')
			reject(new Error(`the reader blocked (no answer in ${BOUND} ms)`))
		}, BOUND)
		child.on('exit', () => {
			clearTimeout(timer)
			resolve(out)
		})
	})
}

/** The studio's server in a child process on this store ; `get(path)` → { status, body } within BOUND. */
async function serve(dir) {
	const child = spawn(...childCommand('serve', dir), { stdio: ['ignore', 'pipe', 'inherit'] })
	const port = await new Promise((resolve, reject) => {
		const timer = setTimeout(() => reject(new Error('the server did not start')), BOUND)
		child.stdout.once('data', (d) => {
			clearTimeout(timer)
			resolve(Number(d))
		})
	})
	const get = (method, path) =>
		new Promise((resolve, reject) => {
			const req = http.request(
				{
					host: '127.0.0.1',
					port,
					method,
					path,
					timeout: BOUND,
					headers: { host: `127.0.0.1:${port}`, origin: `http://127.0.0.1:${port}` },
				},
				(res) => {
					let text = ''
					res.on('data', (d) => (text += d))
					res.on('end', () => resolve({ status: res.statusCode, body: text.startsWith('{') ? JSON.parse(text) : text }))
				},
			)
			req.on('timeout', () => req.destroy(new Error(`${method} ${path} blocked (no answer in ${BOUND} ms)`)))
			req.on('error', reject)
			req.end()
		})
	return { get, close: () => child.kill('SIGKILL') }
}

test(
	'a FIFO as pack.json : the pack is left out, other routes still answer, used() stamps nothing',
	{ timeout: 20_000 },
	async () => {
		const dir = store()
		fakePack(dir, 'fifo')
		rmSync(join(dir, 'fifo', RECORD))
		execFileSync('mkfifo', [join(dir, 'fifo', RECORD)])
		const s = await serve(dir)
		try {
			const list = await s.get('GET', '/api/packs')
			assert.equal(list.status, 200)
			assert.deepEqual(
				list.body.packs.map((p) => p.name),
				['good'],
			)
			assert.equal(
				(await s.get('GET', '/packs/good/pack.json')).status,
				404,
				'another route answers while the FIFO sits there',
			)
			assert.deepEqual((await s.get('DELETE', '/api/packs/fifo')).body, { error: 'not-installed' })
			assert.equal(existsSync(join(dir, 'fifo')), true, 'nothing was removed')
			assert.deepEqual(JSON.parse(await runChild(['used', dir, 'fifo'])), ['good'])
			assert.equal(existsSync(join(dir, STAMPS)), false, 'no stamp written for the unreadable pack')
		} finally {
			s.close()
		}
	},
)

test(
	'a FIFO as .last-use.json : the list answers with the record’s date, used() replaces it by a regular file',
	{ timeout: 20_000 },
	async () => {
		const dir = store()
		execFileSync('mkfifo', [join(dir, STAMPS)])
		const s = await serve(dir)
		try {
			const list = await s.get('GET', '/api/packs')
			assert.equal(list.status, 200)
			assert.deepEqual(
				list.body.packs.map((p) => [p.name, p.lastUse === p.installedAt]),
				[['good', true]],
			)
			assert.deepEqual(JSON.parse(await runChild(['used', dir, 'good'])), ['good'])
			assert.equal(lstatSync(join(dir, STAMPS)).isFile(), true)
			assert.deepEqual(JSON.parse(readFileSync(join(dir, STAMPS), 'utf8')), { good: '2026-12-18T12:00:00.000Z' })
		} finally {
			s.close()
		}
	},
)

test('pack.json a link to a valid record, or a folder : the pack is unreadable', () => {
	const dir = store()
	const root = join(dir, '..')
	const record = readFileSync(join(dir, 'good', RECORD), 'utf8')
	fakePack(dir, 'link')
	fakePack(dir, 'folder')
	rmSync(join(dir, 'link', RECORD))
	rmSync(join(dir, 'folder', RECORD))
	writeFileSync(join(root, 'elsewhere.json'), record.replace('"good"', '"link"'))
	symlinkSync(join(root, 'elsewhere.json'), join(dir, 'link', RECORD))
	mkdirSync(join(dir, 'folder', RECORD))
	assert.equal(readRecord(dir, 'link'), null)
	assert.equal(readRecord(dir, 'folder'), null)
	assert.deepEqual(Object.keys(installedPacks(dir)), ['good'])
})

test('a record over the cap is unreadable, one at the cap is read', () => {
	const dir = store()
	const file = join(dir, 'good', RECORD)
	const record = JSON.parse(readFileSync(file, 'utf8'))
	const sized = (bytes) =>
		JSON.stringify({ ...record, pad: 'x'.repeat(bytes - JSON.stringify({ ...record, pad: '' }).length) })
	writeFileSync(file, sized(MAX_JSON_BYTES))
	assert.equal(readRecord(dir, 'good').name, 'good', 'exactly the cap')
	writeFileSync(file, sized(MAX_JSON_BYTES + 1))
	assert.equal(readRecord(dir, 'good'), null, 'one byte over')
	writeFileSync(file, sized(1_000_000))
	assert.equal(readRecord(dir, 'good'), null, 'a megabyte')
	truncateSync(file, 2 ** 31)
	const t = Date.now()
	assert.equal(readJsonNoFollow(file), null, 'a sparse 2 GB file')
	assert.ok(Date.now() - t < 1000, 'refused without reading it')
})
