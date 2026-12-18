// test/browser/ : the suites npm test never drives load without a browser (imports, `meta`,
// scenario function), their paths point at this checkout, and the runner names an unknown suite.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { CLAUDE_DIR, REPO, TEMPLATE, WORK, proofsOf } from '../browser/env.mjs'

const RUN = join(REPO, 'test/browser/run.mjs')

/** Runs the browser runner with `args` ; `{ status, stdout }`. */
const run = (...args) => spawnSync(process.execPath, [RUN, ...args], { encoding: 'utf8' })

test('env.mjs : the paths are those of this checkout', () => {
	assert.ok(existsSync(join(REPO, 'package.json')), REPO)
	assert.ok(existsSync(join(TEMPLATE, 'examples')), TEMPLATE)
	assert.equal(WORK, process.env.WORK || join(REPO, 'work'))
	assert.equal(CLAUDE_DIR, process.env.CLAUDE_DIR || join(REPO, 'claude'))
	assert.equal(proofsOf('tabs'), process.env.PROOFS || join(REPO, '.tmp', 'proofs', 'tabs'))
})

test('--check : every suite loads, with an address and a scenario', () => {
	const r = run('--check')
	assert.equal(r.status, 0, r.stdout)
	assert.match(r.stdout, /^\[1\/32\] activity-page : se charge$/m)
	assert.match(r.stdout, /^\[17\/32\] page-jsdom : se charge$/m)
	assert.match(r.stdout, /^32 suites · 32 ok · 0 échec · 0 non lancées$/m)
})

test('a suite that does not exist is named, with the list, before anything runs', () => {
	const r = run('tabz')
	assert.equal(r.status, 2)
	assert.match(r.stdout, /^no such suite : tabz — the suites : activity-page, .*\btabs\b.*, walk-fixes$/m)
})
