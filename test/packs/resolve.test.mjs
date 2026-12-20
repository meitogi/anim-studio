// Resolution order, animation folder → toolkit → pack store, in the three
// places that resolve an animation's imports : the preview's Vite
// (server/gallery.mjs, which stamps the pack's last use), the build check
// (runtime/vite.config.mjs, as Claude runs it) and check.mjs (Node hooks).

import { test } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { execFile } from 'node:child_process'
import { createRequire } from 'node:module'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { startPreview } from '../../server/gallery.mjs'
import { check, recipe, repo } from '../preview/check-run.mjs'
import { fakePack, tmp, writeTree } from './store.mjs'

const run = promisify(execFile)
// Vite's own script, found by Node resolution from the app root (a fresh worktree has no node_modules of
// its own : resolution walks up to the main checkout's), run with this Node.
const vitePkg = createRequire(join(repo, 'package.json')).resolve('vite/package.json')
const VITE = join(vitePkg, '..', JSON.parse(readFileSync(vitePkg, 'utf8')).bin.vite)
/** Runs `vite <args>` as a child of this Node. */
const vite = (args, opts) => run(process.execPath, [VITE, ...args], opts)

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

/** A work folder with animation `a` importing `dice-lib` (from the pack) and `own-lib` (its own and the pack's). */
function setup() {
	const root = tmp()
	const store = join(root, 'packs')
	fakePack(store, 'dice', {
		packages: { 'dice-lib': '1.0.0', 'own-lib': '1.0.0' },
		code: { 'dice-lib': 'export const value = "FROM-PACK"\n', 'own-lib': 'export const own = "OWN-FROM-PACK"\n' },
	})
	const work = join(root, 'work')
	writeTree(work, {
		'package.json': '{"name":"w","private":true,"type":"module"}',
		'animations/a/index.html': '<script type="module" src="./main.js"></script>',
		'animations/a/main.js':
			"import { value } from 'dice-lib'\nimport { own } from 'own-lib'\nconsole.log(value, own)\n",
		'animations/a/node_modules/own-lib/package.json': '{"name":"own-lib","type":"module","main":"index.js"}',
		'animations/a/node_modules/own-lib/index.js': 'export const own = "OWN-FROM-ANIMATION"\n',
	})
	return { root, store, work }
}

test('build check : the config Claude runs resolves a pack import, the animation folder first', async () => {
	const { root, store, work } = setup()
	const out = join(root, 'out')
	await vite(
		[
			'build',
			'animations/a',
			'--outDir',
			out,
			'--config',
			join(repo, 'runtime/vite.config.mjs'),
			'--configLoader',
			'native',
			'--minify',
			'false',
			'--logLevel',
			'warn',
		],
		{ cwd: work, env: { ...process.env, ANIM_PACKS_DIR: store } },
	)
	const js = readdirSync(join(out, 'assets'))
		.map((f) => readFileSync(join(out, 'assets', f), 'utf8'))
		.join('\n')
	assert.match(js, /FROM-PACK/)
	assert.match(js, /OWN-FROM-ANIMATION/)
	assert.doesNotMatch(js, /OWN-FROM-PACK/, "the animation's own copy wins")
	// An import nobody has still fails, as before.
	writeTree(work, {
		'animations/b/index.html': '<script type="module">import { nope } from "not-anywhere"; console.log(nope)</script>',
	})
	await assert.rejects(
		vite(
			[
				'build',
				'animations/b',
				'--outDir',
				join(root, 'out-b'),
				'--config',
				join(repo, 'runtime/vite.config.mjs'),
				'--configLoader',
				'native',
				'--logLevel',
				'silent',
			],
			{
				cwd: work,
				env: { ...process.env, ANIM_PACKS_DIR: store },
			},
		),
	)
})

test('preview : a pack import is served on the preview origin and stamps the pack’s use', async () => {
	const { store, work } = setup()
	const used = []
	const server = await startPreview({ work, port: 0, host: '127.0.0.1', packs: store, onPackUse: (p) => used.push(p) })
	const port = server.address().port
	try {
		const main = await get(port, '/animations/a/main.js')
		assert.equal(main.status, 200)
		const urls = [...main.text.matchAll(/from\s+["']([^"']+)["']/g)].map((m) => m[1])
		assert.equal(urls.length, 2, main.text)
		const [dice, own] = await Promise.all(urls.map((u) => get(port, u)))
		assert.equal(dice.status, 200)
		assert.match(dice.text, /FROM-PACK/)
		assert.match(own.text, /OWN-FROM-ANIMATION/)
		assert.ok(used.includes('dice'), JSON.stringify(used))
	} finally {
		await new Promise((r) => server.close(r))
	}
})

test('check.mjs : a pack import resolves after the folder and the toolkit', async () => {
	const { store } = setup()
	const html = recipe.replace(
		"import { gsap } from 'gsap'\n",
		"import { gsap } from 'gsap'\nimport { value } from 'dice-lib'\nif (value !== 'FROM-PACK') throw new Error('pack not resolved')\n",
	)
	assert.notEqual(html, recipe)
	const ok = await check('with-pack', html, { ANIM_PACKS_DIR: store })
	assert.equal(ok.code, 0, ok.out)
	assert.match(ok.out, /^OK/)
	const missing = await check('without-pack', html, { ANIM_PACKS_DIR: join(store, 'absent') })
	assert.equal(missing.code, 1)
	assert.match(missing.out, /dice-lib/)
})
