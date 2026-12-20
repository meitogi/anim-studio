// runtime/check.mjs, the check Claude runs before « Animation prête », against the
// guide's own recipe (template/.claude/CLAUDE.md, a GSAP timeline built by build())
// with the real gsap and the real runtime. The guide's recipe hung the Aperçu with
// runtime 4 (it awaited the GSAP timeline, a promise of its own end) and no test saw it.
// The async build() case waits the runtime's 10 s : it is in check-slow-build.test.mjs.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { check, recipe, root } from './check-run.mjs'

test("check : the guide's GSAP recipe starts, and is placed at five times", async () => {
	const r = await check('recette', recipe)
	assert.equal(r.code, 0, r.out)
	assert.match(r.out, /^OK : [\d.]+ s, 30 i\/s, 1920×1080, \d+ réglages ; prête, et placée sans erreur/)
})

test('check : an error in the drawing at some time is reported with that time', async () => {
	const html = recipe.replace(
		'g.clearRect(0, 0, W, H)',
		"if (s.text > 0.5) throw new Error('trait cassé'); g.clearRect(0, 0, W, H)",
	)
	const r = await check('casse', html)
	assert.equal(r.code, 1)
	assert.equal(r.out, 'ÉCHEC : à 0.7 s : trait cassé', 'the first time at which the drawing throws, 0.7 s')
})

test('check : a missing register() is said', async () => {
	const r = await check('sans-register', recipe.replace(/register\(\{ params, build[^\n]*\n/, ''), {
		ANIM_CHECK_READY_MS: '1500',
	})
	assert.equal(r.code, 1)
	assert.match(r.out, /ne dit jamais qu'elle est prête en 1\.5 s/)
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
