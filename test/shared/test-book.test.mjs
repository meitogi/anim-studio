// scripts/test-book.mjs : on the real tree every test of test/<feature>/ and every browser suite
// has its entry in docs/tests/, in English and in French ; on a small made-up tree it names the
// test with no entry, the entry of a test that is gone, the empty entry, the page with no twin
// and the test data the index does not name.

import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const SCRIPT = 'scripts/test-book.mjs'

const trees = []
after(() => {
	for (const t of trees) rmSync(t, { recursive: true, force: true })
})

/** Runs the script of the tree `root` ; `{ status, stdout }`. */
const run = (root, ...args) => spawnSync(process.execPath, [SCRIPT, ...args], { cwd: root, encoding: 'utf8' })

/** A tree holding the script and `files` (path → text). */
function tree(files) {
	const root = mkdtempSync(join(tmpdir(), 'test-book-'))
	trees.push(root)
	for (const path in files) {
		mkdirSync(dirname(join(root, path)), { recursive: true })
		writeFileSync(join(root, path), files[path])
	}
	cpSync(join(ROOT, SCRIPT), join(root, SCRIPT))
	return root
}

/** An entry's body : the why line and the folded block. */
const BODY = 'Why it exists.\n\n<details><summary>Checks, data, limits</summary>\n\n- **Checks** — x\n</details>\n'

const TESTS = {
	'test/chat/talk.test.mjs': "test('sends', () => {})\n\ttest(\"a `quoted` one's\", () => {})\n",
	'test/browser/tabs.mjs': '',
	'test/browser/run.mjs': '',
	'test/fixtures/sample.md': '',
}
const EN = `> Français : [chat.fr.md](chat.fr.md)\n\n## \`test/chat/talk.test.mjs\`\n\n### \`sends\`\n\n${BODY}\n### \`\` a \`quoted\` one's \`\`\n\n${BODY}`
const BROWSER = `## \`test/browser/tabs.mjs\`\n\n${BODY}`
const INDEX = 'Data : `test/browser/run.mjs`, `test/fixtures/sample.md`.\n\n```\n### `an example, not an entry`\n```\n'
const BOOK = {
	'docs/tests/README.md': INDEX,
	'docs/tests/README.fr.md': INDEX,
	'docs/tests/chat.md': EN,
	'docs/tests/chat.fr.md': EN,
	'docs/tests/browser.md': BROWSER,
	'docs/tests/browser.fr.md': BROWSER,
}

test('the real book : every test and every browser suite has its entry, in both languages', () => {
	const r = run(ROOT, '--check')
	assert.equal(r.status, 0, r.stdout)
	assert.equal(r.stdout, 'missing, stale or empty entries : 0\n')
})

test('a whole made-up book has no problem ; the count names each folder', () => {
	const r = run(tree({ ...TESTS, ...BOOK }))
	assert.equal(r.status, 0, r.stdout)
	assert.match(r.stdout, /^browser : 1 files, one entry each$/m)
	assert.match(r.stdout, /^chat : 1 files, 2 tests$/m)
	assert.match(r.stdout, /^missing, stale or empty entries : 0$/m)
})

test('a missing, stale or empty entry, a page with no twin and unnamed data are each named', () => {
	const root = tree({
		...TESTS,
		...BOOK,
		'test/chat/talk.test.mjs': "test('sends', () => {})\ntest('receives', () => {})\n",
		'docs/tests/chat.fr.md': `## \`test/chat/talk.test.mjs\`\n\n### \`sends\`\n\nWhy, and nothing folded.\n`,
		'docs/tests/browser.md': `## \`test/browser/tabz.mjs\`\n\n${BODY}`,
		'docs/tests/extra.md': '',
		'docs/tests/README.fr.md': '',
	})
	const r = run(root, '--check')
	assert.equal(r.status, 1)
	assert.deepEqual(r.stdout.trim().split('\n').slice(1), [
		'  docs/tests/browser.md:1 : test/browser/tabz.mjs is not a test file of test/ nor a browser suite',
		"  docs/tests/chat.md:14 : test/chat/talk.test.mjs has no test « a `quoted` one's »",
		'  en : test/browser/tabs.mjs has no entry',
		'  en : test/chat/talk.test.mjs › « receives » has no entry',
		'  docs/tests/chat.fr.md:3 : « sends » has no why line or no <details>',
		'  fr : test/chat/talk.test.mjs › « receives » has no entry',
		'  docs/tests/extra.md has no twin docs/tests/extra.fr.md',
		'  docs/tests/README.fr.md does not name `test/browser/run.mjs`',
		'  docs/tests/README.fr.md does not name `test/fixtures/sample.md`',
	])
})

test('--skeleton prints the headings of a folder, and names an unknown one', () => {
	const root = tree(TESTS)
	assert.equal(
		run(root, '--skeleton', 'chat').stdout,
		"## `test/chat/talk.test.mjs`\n\n### `sends`\n\n### `` a `quoted` one's ``\n\n",
	)
	const r = run(root, '--skeleton', 'chatt')
	assert.equal(r.status, 2)
	assert.equal(r.stdout, 'no such folder : chatt — the folders : browser, chat\n')
})
