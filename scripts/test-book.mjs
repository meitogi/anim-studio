// The test book, checked against the tests : docs/tests/ explains every test of test/<feature>/
// and every browser suite of test/browser/, in English (`.md`) and in French (`.fr.md`). This
// script lists the tests from their source and says which entry is missing, stale or empty.
//   node scripts/test-book.mjs                   the count per folder, then the problems
//   node scripts/test-book.mjs --check           the problems only ; exit 1 when there is one
//   node scripts/test-book.mjs --skeleton chat   the headings of chat's entries, to fill in
//
// An entry is a heading holding a name in backticks : `## \`test/chat/x.test.mjs\`` for a test
// file, `### \`<test name>\`` under it for each of its tests (the name as the source writes it,
// `${…}` included), and `## \`test/browser/<suite>.mjs\`` for a browser suite. Under an entry : a
// first line, why it exists, then a `<details>` block. A page `x.md` has its twin `x.fr.md`.

import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const BOOK = 'docs/tests'
const INDEX = `${BOOK}/README.md`
// In test/browser/ : the runner, the paths and the generator are not suites (as test/browser/run.mjs says).
const BROWSER_HELPERS = ['run.mjs', 'env.mjs', 'gen-animations.mjs']
const TEST_CALL = /^[ \t]*test\(\s*(['"`])((?:\\.|(?!\1)[^\\])*)\1/gm

/** A file of the app, as text. */
const read = (path) => readFileSync(join(ROOT, path), 'utf8')

/** The entries of folder `dir` of the app, sorted ; [] when it does not exist. */
const list = (dir) =>
	existsSync(join(ROOT, dir))
		? readdirSync(join(ROOT, dir), { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))
		: []

/**
 * The tests, from their source : `{ folders: { <folder>: { <file>: [names] } }, helpers }`. A folder
 * is a feature's `test/<slug>/` or `browser` (each suite a file with no names) ; `helpers` are the
 * other files of test/ : fixtures, mocks, the helpers the tests import.
 */
function tests() {
	const folders = {}
	const helpers = []
	for (const top of list('test')) {
		const path = `test/${top.name}`
		if (!top.isDirectory()) {
			helpers.push(path)
			continue
		}
		const files = {}
		for (const e of list(path)) {
			const file = `${path}/${e.name}`
			if (e.isDirectory()) helpers.push(`${file}/`)
			else if (top.name === 'browser' && e.name.endsWith('.mjs') && !BROWSER_HELPERS.includes(e.name)) files[file] = []
			else if (e.name.endsWith('.test.mjs'))
				files[file] = [...read(file).matchAll(TEST_CALL)].map((m) => m[2].replace(/\\(.)/g, '$1'))
			else helpers.push(file)
		}
		if (Object.keys(files).length > 0) folders[top.name] = files
	}
	return { folders, helpers }
}

/** The `.md` pages of the book, sub-folders included, from the app root. */
function pages(dir = BOOK) {
	const found = []
	for (const e of list(dir)) {
		const path = `${dir}/${e.name}`
		if (e.isDirectory()) found.push(...pages(path))
		else if (e.name.endsWith('.md')) found.push(path)
	}
	return found
}

/**
 * The entries of page `path` : `{ level, name, line, body }` per heading holding a code span alone,
 * outside fenced code. `body` is the text up to the next heading.
 */
function entries(path) {
	const lines = read(path).split('\n')
	const found = []
	let open = null
	let fenced = false
	lines.forEach((text, i) => {
		if (/^(```|~~~)/.test(text)) fenced = !fenced
		const h = !fenced && /^(##|###) (`+)(.+)\2\s*$/.exec(text)
		if (!fenced && /^#{1,6} /.test(text)) open = null
		if (!h) {
			if (open) open.body.push(text)
			return
		}
		const name = h[2].length > 1 ? h[3].replace(/^ | $/g, '') : h[3]
		open = { level: h[1].length, name, line: i + 1, body: [] }
		found.push(open)
	})
	return found
}

/** Whether an entry's body holds a why line, then a closed `<details>` block. */
function filled(body) {
	const first = body.find((l) => l.trim())
	return (
		first !== undefined &&
		!first.startsWith('<details') &&
		body.some((l) => l.startsWith('<details')) &&
		body.some((l) => l.includes('</details>'))
	)
}

/**
 * What is wrong with the book against the tests `found`, as sentences ; [] when it is whole.
 */
function problems({ folders, helpers }) {
	const out = []
	const all = pages()
	for (const lang of ['en', 'fr']) {
		const ofLang = all.filter((p) => p.endsWith('.fr.md') === (lang === 'fr'))
		const seen = {}
		for (const page of ofLang) {
			let file = null
			for (const e of entries(page)) {
				const where = `${page}:${e.line}`
				if (e.level === 2) {
					file = e.name
					const folder = /^test\/([^/]+)\//.exec(file)?.[1]
					const names = folders[folder]?.[file]
					if (!names) out.push(`${where} : ${file} is not a test file of test/ nor a browser suite`)
					else if (seen[file]) out.push(`${where} : ${file} has a second entry (first at ${seen[file]})`)
					else {
						seen[file] = where
						if (folder === 'browser' && !filled(e.body)) out.push(`${where} : ${file} has no why line or no <details>`)
					}
					continue
				}
				const key = `${file} › ${e.name}`
				if (!file) out.push(`${where} : the test « ${e.name} » sits under no test file`)
				else if (!folders[/^test\/([^/]+)\//.exec(file)?.[1]]?.[file]?.includes(e.name))
					out.push(`${where} : ${file} has no test « ${e.name} »`)
				else if (seen[key]) out.push(`${where} : « ${e.name} » has a second entry (first at ${seen[key]})`)
				else {
					seen[key] = where
					if (!filled(e.body)) out.push(`${where} : « ${e.name} » has no why line or no <details>`)
				}
			}
		}
		for (const folder in folders) {
			for (const file in folders[folder]) {
				if (!seen[file]) out.push(`${lang} : ${file} has no entry`)
				else
					for (const name of folders[folder][file])
						if (!seen[`${file} › ${name}`]) out.push(`${lang} : ${file} › « ${name} » has no entry`)
			}
		}
	}
	for (const page of all) {
		const twin = page.endsWith('.fr.md') ? page.replace(/\.fr\.md$/, '.md') : page.replace(/\.md$/, '.fr.md')
		if (!all.includes(twin)) out.push(`${page} has no twin ${twin}`)
	}
	for (const index of [INDEX, INDEX.replace(/\.md$/, '.fr.md')]) {
		const text = existsSync(join(ROOT, index)) ? read(index) : ''
		for (const h of helpers) if (!text.includes(`\`${h}\``)) out.push(`${index} does not name \`${h}\``)
	}
	return out
}

/** The headings of folder `folder`'s entries, as a page to fill in. */
function skeleton(files) {
	const lines = []
	for (const file in files) {
		lines.push(`## \`${file}\``, '')
		for (const name of files[file]) lines.push(name.includes('`') ? `### \`\` ${name} \`\`` : `### \`${name}\``, '')
	}
	return lines.join('\n')
}

const [mode, arg] = process.argv.slice(2)
const found = tests()
if (mode === '--skeleton') {
	if (!found.folders[arg]) {
		console.log(`no such folder : ${arg} — the folders : ${Object.keys(found.folders).join(', ')}`)
		process.exit(2)
	}
	console.log(skeleton(found.folders[arg]))
	process.exit(0)
}
const out = problems(found)
if (!mode) {
	let files = 0
	let names = 0
	for (const folder in found.folders) {
		const f = Object.keys(found.folders[folder]).length
		let n = 0
		for (const file in found.folders[folder]) n += found.folders[folder][file].length
		files += f
		names += n
		console.log(`${folder} : ${f} files, ${folder === 'browser' ? 'one entry each' : `${n} tests`}`)
	}
	console.log(`\n${files} files, ${names} tests named in the source`)
}
console.log(`missing, stale or empty entries : ${out.length}`)
for (const p of out) console.log(`  ${p}`)
if (out.length > 0) process.exitCode = 1
