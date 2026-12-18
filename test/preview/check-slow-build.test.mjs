// runtime/check.mjs on an async build() : the runtime gives build() 10 s before it says why the
// page waits, so this case takes 10 s — alone in its file, it runs beside the others.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { check, recipe } from './check-run.mjs'

test('check : an async build returning a GSAP timeline fails with the reason, not a silent wait', async () => {
	const r = await check('async', recipe.replace('function build(v)', 'async function build(v)'))
	assert.equal(r.code, 1)
	assert.match(r.out, /^ÉCHEC : build\(\) n'a pas rendu la main en 10 s/)
})
