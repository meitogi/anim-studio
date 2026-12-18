// runtime/check.mjs, the check Claude runs before « Animation prête », against the
// guide's own recipe (template/.claude/CLAUDE.md, a GSAP timeline built by build())
// with the real gsap and the real runtime. The guide's recipe hung the Aperçu with
// runtime 4 (it awaited the GSAP timeline, a promise of its own end) and no test saw it.

import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const run = promisify(execFile)
const repo = new URL('..', import.meta.url).pathname
const guide = readFileSync(join(repo, 'template/.claude/CLAUDE.md'), 'utf8')
const recipe = /```html\n([\s\S]*?register\(\{ params, build[\s\S]*?)```/.exec(guide)[1]
// Inside the repo, so `import 'gsap'` resolves to the repo's node_modules like /work's in the image.
const root = mkdtempSync(join(repo, '.check-test-'))
after(() => rmSync(root, { recursive: true, force: true }))

async function check(name, html) {
	const dir = join(root, 'animations', name)
	mkdirSync(dir, { recursive: true })
	writeFileSync(join(dir, 'index.html'), html)
	try {
		const { stdout } = await run(process.execPath, [join(repo, 'runtime/check.mjs'), dir], { timeout: 60_000 })
		return { code: 0, out: stdout.trim() }
	} catch (e) {
		return { code: e.code, out: String(e.stdout).trim() }
	}
}

test("check : the guide's GSAP recipe starts, and is placed at five times", async () => {
	const r = await check('recette', recipe)
	assert.equal(r.code, 0, r.out)
	assert.match(r.out, /^OK : [\d.]+ s, 30 i\/s, 1920×1080, \d+ réglages ; prête, et placée sans erreur/)
})

test('check : an async build returning a GSAP timeline fails with the reason, not a silent wait', async () => {
	const r = await check('async', recipe.replace('function build(v)', 'async function build(v)'))
	assert.equal(r.code, 1)
	assert.match(r.out, /^ÉCHEC : build\(\) n'a pas rendu la main en 10 s/)
})

test('check : an error in the drawing at some time is reported with that time', async () => {
	const html = recipe.replace(
		'g.clearRect(0, 0, W, H)',
		"if (s.text > 0.5) throw new Error('trait cassé'); g.clearRect(0, 0, W, H)",
	)
	const r = await check('casse', html)
	assert.equal(r.code, 1)
	assert.match(r.out, /trait cassé/)
})

test('check : a missing register() is said', async () => {
	const r = await check('sans-register', recipe.replace(/register\(\{ params, build[^\n]*\n/, ''))
	assert.equal(r.code, 1)
	assert.match(r.out, /ne dit jamais qu'elle est prête/)
})

test('check : a WebGL animation whose library makes elements with createElementNS (three.js) is « not checkable », not a failure', async () => {
	const html = recipe.replace(
		'function build(v)',
		"document.createElementNS('http://www.w3.org/1999/xhtml', 'canvas').getContext('webgl2')\nfunction build(v)",
	)
	const r = await check('webgl-ns', html)
	assert.equal(r.code, 2, r.out)
	assert.match(r.out, /^NON VÉRIFIABLE ICI : l'animation utilise webgl2/)
	assert.deepEqual(
		readdirSync(join(root, 'animations', 'webgl-ns')),
		['index.html'],
		'no .check-*.mjs left in the folder',
	)
})
