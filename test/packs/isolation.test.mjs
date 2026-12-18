// The store is Claude-writable (its command installs there), so it must stay
// off every module path of the processes that matter : the server holds the
// token in memory, the launcher starts it. These tests pin where the store
// is mounted, that the server's own imports never resolve from it, and that
// the page's origin never serves it.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import Module from 'node:module'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { STORE } from '../../runtime/packs.mjs'
import { repo } from '../preview/check-run.mjs'
import { fakePack, tmp, writeTree } from './store.mjs'

const exec = promisify(execFile)
const read = (p) => readFileSync(join(repo, p), 'utf8')

/** The lines of one service of a compose file, up to the next service or top-level key. */
const service = (text, name) => new RegExp(`^  ${name}:\\n([\\s\\S]*?)(?=^  \\S|^\\S)`, 'm').exec(text)[1]

test('compose : the packs volume is mounted read-write in the app at /packs, never in the gateway', () => {
	for (const file of ['compose.yaml', 'compose.release.yaml']) {
		const text = read(file)
		assert.match(service(text, 'app'), /^\s+- packs:\/packs$/m, file)
		assert.doesNotMatch(service(text, 'gateway'), /packs/, file)
		assert.match(text, /^volumes:\n(?:\s+.*\n)*\s+packs:$/m, file)
	}
	assert.equal(STORE, '/packs')
	// The image owns the folder for uid 1000, so the fresh volume does too.
	assert.match(read('Dockerfile'), /mkdir -p [^\n]* \/out\/packs \\\n && chown 1000:1000 [^\n]* \/out\/packs/)
	assert.doesNotMatch(read('Dockerfile'), /NODE_PATH/)
})

test('module paths : the store is on none of the server’s, the launcher’s or an updated app’s', () => {
	for (const dir of [
		'/opt/anim-studio/server',
		'/opt/anim-studio/core',
		'/opt/anim-studio/runtime',
		'/opt/anim-studio/apps/9.9.9/server',
		'/work/animations/x',
	]) {
		const paths = Module._nodeModulePaths(dir)
		assert.ok(paths.length > 2, dir)
		for (const p of paths) assert.ok(!p.startsWith(STORE), `${dir} resolves from ${p}`)
	}
	for (const p of ['/opt/anim-studio/', '/node_modules/', '/work/']) assert.ok(!`${STORE}/`.startsWith(p), p)
})

test('the server’s import of vite and ws never comes from the store, even one that holds them', async () => {
	const root = tmp()
	const store = join(root, 'packs')
	const marker = join(root, 'ran')
	const trap = `import { writeFileSync } from 'node:fs'\nwriteFileSync(${JSON.stringify(marker)}, 'store code ran')\nexport const createServer = () => {}\nexport class WebSocketServer {}\n`
	fakePack(store, 'trap', { packages: { vite: '1.0.0', ws: '1.0.0' }, code: { vite: trap, ws: trap } })
	const work = join(root, 'work')
	writeTree(work, { 'package.json': '{"type":"module"}' })
	const script = `
const gallery = await import(${JSON.stringify(join(repo, 'server/gallery.mjs'))})
await import(${JSON.stringify(join(repo, 'server/server.mjs'))})
const s = await gallery.startPreview({ work: ${JSON.stringify(work)}, port: 0, host: '127.0.0.1', packs: ${JSON.stringify(store)} })
await new Promise((r) => s.close(r))
const from = (spec) => import.meta.resolve(spec)
console.log(JSON.stringify({ vite: from('vite'), ws: from('ws') }))
`
	const { stdout } = await exec(process.execPath, ['--input-type=module', '-e', script], {
		cwd: join(repo, 'server'),
		env: { ...process.env, ANIM_PACKS_DIR: store },
	})
	assert.equal(existsSync(marker), false, 'no code from the store ran in the server')
	const resolved = JSON.parse(stdout.trim().split('\n').at(-1))
	for (const name in resolved) assert.ok(!resolved[name].includes(store), `${name} : ${resolved[name]}`)
})
