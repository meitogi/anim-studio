// The browser suites, one after the other, against the running studio (STUDIO_URL, default
// http://localhost:26300 ; env.mjs) : a suite exporting `meta` is driven in the agent browser
// by the visual-loop's e2e.mjs, page-jsdom.mjs runs the page in jsdom against the same stack.
// `npm test` never runs them : they need the stack, the agent browser, and change work/.
//
//   npm run test:browser                  every suite
//   npm run test:browser -- tabs goto     the suites named
//   npm run test:browser -- --check       loads every suite without a browser : imports, meta
//   STUDIO_URL=http://localhost:25003 CDP_INSTANCE=a npm run test:browser    on the browser pool
//
// Before a suite runs, the agent browser must open the suite's address : its origin is in the
// `origins` line of `agent-browser -i <CDP_INSTANCE> status` (instance b by default). When it is
// not, the suite is « not run », with the reason ; this script never widens that list.
// A suite written for the mock API (its header names test/compose.mock.yaml) posts a fake token
// and sends prompts : without MOCK_API=1 (the stack started with that override) it is « not
// run », or its prompts would reach Anthropic with the fake token.
// Exit 0 all ran and passed, 1 a suite failed, 3 none could run.

import { execFileSync, spawnSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { REPO, STUDIO } from './env.mjs'

const DIR = join(REPO, 'test', 'browser')
const E2E = '/opt/devcontainer/base/skills/visual-loop/scripts/e2e.mjs'
const INSTANCE = process.env.CDP_INSTANCE || 'b'
// Not suites : this runner, the paths, and the generator gallery-scale.mjs asks to run first.
const HELPERS = ['run.mjs', 'env.mjs', 'gen-animations.mjs']

const args = process.argv.slice(2)
const checkOnly = args.includes('--check')
const named = args.filter((a) => !a.startsWith('--')).map((a) => a.replace(/\.mjs$/, ''))
const all = readdirSync(DIR)
	.filter((f) => f.endsWith('.mjs') && !HELPERS.includes(f))
	.map((f) => f.slice(0, -4))
	.sort()
const unknown = named.filter((n) => !all.includes(n))
if (unknown.length) {
	console.log(`no such suite : ${unknown.join(', ')} — the suites : ${all.join(', ')}`)
	process.exit(2)
}
const suites = named.length ? named : all

/**
 * Whether `name` is driven in the browser (it exports `meta`), else run by node alone.
 */
const inBrowser = (name) => /^export const meta\b/m.test(readFileSync(join(DIR, `${name}.mjs`), 'utf8'))

/**
 * Whether `name` needs the stack started with the mock API (its source names the override).
 */
const needsMock = (name) => readFileSync(join(DIR, `${name}.mjs`), 'utf8').includes('test/compose.mock.yaml')

/**
 * The origins the agent browser opens, from its status line ; null when it does not answer.
 * @returns {string[] | null}
 */
function browserOrigins() {
	try {
		const out = execFileSync('agent-browser', ['-i', INSTANCE, 'status'], { encoding: 'utf8', timeout: 30_000 })
		const line = /^origins\s*:\s*(.*)$/m.exec(out)
		return line ? line[1].trim().split(/\s+/) : null
	} catch {
		return null
	}
}

/**
 * Loads a browser suite without running it : its `meta.url` and its scenario function.
 * @param {string} name
 * @returns {Promise<string>} '' when it loads, else what is wrong
 */
async function load(name) {
	try {
		const suite = await import(pathToFileURL(join(DIR, `${name}.mjs`)).href)
		if (typeof suite.meta?.url !== 'string') return 'no meta.url'
		if (typeof suite.default !== 'function') return 'no default scenario function'
		return ''
	} catch (e) {
		return e.message
	}
}

const results = { passed: [], failed: [], notRun: [] }
const origins = checkOnly ? [] : browserOrigins()
let i = 0
for (const name of suites) {
	i++
	const head = `[${i}/${suites.length}] ${name}`
	const file = join(DIR, `${name}.mjs`)
	const browser = inBrowser(name)
	if (checkOnly) {
		const why = browser ? await load(name) : spawnSync(process.execPath, ['--check', file]).status ? 'syntax' : ''
		console.log(`${head} : ${why ? `ÉCHEC, ${why}` : 'se charge'}`)
		;(why ? results.failed : results.passed).push(name)
		continue
	}
	if (needsMock(name) && process.env.MOCK_API !== '1') {
		const why = 'needs the stack with test/compose.mock.yaml (MOCK_API=1)'
		console.log(`${head} : non lancée, ${why}`)
		results.notRun.push(`${name} (${why})`)
		continue
	}
	let run
	if (browser) {
		const { meta } = await import(pathToFileURL(file).href)
		const origin = new URL(meta.url).origin
		if (!origins?.includes(origin)) {
			const why = origins
				? `the agent browser (instance ${INSTANCE}) does not open ${origin} — card browser-origin`
				: `the agent browser (instance ${INSTANCE}) does not answer`
			console.log(`${head} : non lancée, ${why}`)
			results.notRun.push(`${name} (${why})`)
			continue
		}
		console.log(`${head} : dans le navigateur ${INSTANCE}, ${meta.url}`)
		const proofs = join(REPO, '.tmp', 'proofs', name)
		run = spawnSync(process.execPath, [E2E, '--suite', file, '--proofs', proofs], {
			stdio: 'inherit',
			env: { ...process.env, CDP_INSTANCE: INSTANCE },
		})
	} else {
		const url = STUDIO
		if (!(await fetch(url, { signal: AbortSignal.timeout(3000) }).catch(() => null))) {
			const why = `${url} does not answer from here`
			console.log(`${head} : non lancée, ${why}`)
			results.notRun.push(`${name} (${why})`)
			continue
		}
		console.log(`${head} : node, sans navigateur`)
		run = spawnSync(process.execPath, [file], { stdio: 'inherit' })
	}
	;(run.status === 0 ? results.passed : results.failed).push(name)
	console.log(`${head} : ${run.status === 0 ? 'ok' : `ÉCHEC (code ${run.status})`}`)
}

console.log(
	`\n${suites.length} suites · ${results.passed.length} ok · ${results.failed.length} échec · ${results.notRun.length} non lancées`,
)
if (results.failed.length) console.log(`échec : ${results.failed.join(', ')}`)
if (results.notRun.length) console.log(`non lancées :\n  ${results.notRun.join('\n  ')}`)
if (results.failed.length) process.exit(1)
if (results.passed.length === 0) process.exit(3)
