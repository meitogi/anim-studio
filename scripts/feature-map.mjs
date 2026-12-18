// The feature map, checked against the tree : docs/features/features.json says which feature
// owns each file of server/, web/, runtime/, gateway/, template/ and scripts/ (an entry ending
// in « / » owns a whole folder). This script finds what the map forgot, and which tests name
// each feature's files. Each feature also says where the atlas (docs/atlas/) draws it : a `zone`
// of the map's `zones`, an `icon` of docs/atlas/icons/, a French `label`.
//   node scripts/feature-map.mjs           the map, feature by feature, then the problems
//   node scripts/feature-map.mjs --check   the problems only ; exit 1 when there is one
//   node scripts/feature-map.mjs --write   rewrites docs/features/README.md from the map
//
// A test « names » a file when its text holds the file's path, or its base name in quotes next
// to its folder (the jsdom tests read web/ files by name). A file is « reached » when a test
// names it or a named file imports it, directly or through others.

import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join, posix } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const DIRS = ['server', 'web', 'runtime', 'gateway', 'template', 'scripts']
const MAP = 'docs/features/features.json'
const INDEX = 'docs/features/README.md'
const ICONS = 'docs/atlas/icons'

/** A file of the app, as text. */
const read = (path) => readFileSync(join(ROOT, path), 'utf8')

/**
 * Whether the map entry `entry` (a file, or a folder ending in « / ») owns `file`.
 */
const owns = (entry, file) => (entry.endsWith('/') ? file.startsWith(entry) : file === entry)

/**
 * The files of DIRS that git tracks or would track : new ones too, ignored ones not.
 */
function sourceFiles() {
	const out = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '--', ...DIRS], {
		cwd: ROOT,
		encoding: 'utf8',
		maxBuffer: 16 * 1024 * 1024,
	})
	return out.split('\n').filter((f) => f && existsSync(join(ROOT, f)))
}

/** The `*.test.mjs` files under `dir`, sub-folders included, from the app root. */
function testFiles(dir = 'test') {
	const found = []
	for (const entry of readdirSync(join(ROOT, dir), { withFileTypes: true })) {
		const path = `${dir}/${entry.name}`
		if (entry.isDirectory()) found.push(...testFiles(path))
		else if (entry.name.endsWith('.test.mjs')) found.push(path)
	}
	return found.sort()
}

/**
 * A test's text, with the text of the helpers it imports from test/ (`./tabs-dom.mjs`, `../tabs-dom.mjs`).
 */
function testText(path) {
	let text = read(path)
	for (const m of text.matchAll(/from '(\.{1,2}\/[\w-]+\.mjs)'/g)) {
		const helper = posix.join(posix.dirname(path), m[1])
		if (helper.startsWith('test/') && existsSync(join(ROOT, helper))) text += read(helper)
	}
	return text
}

/** `text` as a regular expression's literal. */
const literal = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * Whether a test's `text` names `path` : a file by its path, or by its base name in quotes
 * beside its folder ; a folder (ending in « / ») by its path closing a string, as a test that
 * walks it writes it.
 */
function names(text, path) {
	if (path.endsWith('/')) return new RegExp(`['"\`/]${literal(path.slice(0, -1))}/?['"\`]`).test(text)
	if (text.includes(path)) return true
	const dir = posix.dirname(path)
	return text.includes(`../${dir}/`) && new RegExp(`['"\`/]${literal(posix.basename(path))}['"\`]`).test(text)
}

/** The files of `files` that `file` imports by a relative path. */
function imports(file, files) {
	if (!/\.m?js$/.test(file)) return []
	const found = []
	for (const m of read(file).matchAll(/(?:from|import)\s*\(?\s*['"](\.{1,2}\/[^'"]+)['"]/g)) {
		const target = posix.join(posix.dirname(file), m[1])
		if (files.includes(target)) found.push(target)
	}
	return found
}

/**
 * A heading as GitHub anchors it : « The studio, in short » → `the-studio-in-short`.
 */
const anchor = (heading) =>
	heading
		.toLowerCase()
		.replace(/[^\p{L}\p{N} -]/gu, '')
		.replaceAll(' ', '-')

/** Whether the doc passage `ref` (`page.md` or `page.md#anchor`) exists. */
function passageExists(ref) {
	const [page, hash] = ref.split('#')
	if (!existsSync(join(ROOT, page))) return false
	if (!hash) return true
	return [...read(page).matchAll(/^#{1,6} (.+)$/gm)].some((m) => anchor(m[1]) === hash)
}

/**
 * Reads the map against the tree.
 * @returns {{ groups: object, problems: string[], unreached: string[] }} `groups` is slug →
 *   { screen, line, files, docs, tests } with « shared » last ; `unreached` the code files no test reaches.
 */
function survey() {
	const map = JSON.parse(read(MAP))
	const groups = { ...map.features, shared: map.shared }
	const files = sourceFiles()
	const problems = []

	for (const slug in map.features) {
		const { zone, icon, label } = map.features[slug]
		if (!Object.hasOwn(map.zones ?? {}, zone)) problems.push(`${slug} : the zone « ${zone} » is not in zones`)
		if (!icon || !existsSync(join(ROOT, ICONS, `${icon}.svg`))) problems.push(`${slug} : no icon ${ICONS}/${icon}.svg`)
		if (!label) problems.push(`${slug} : no label`)
	}

	const owners = {}
	for (const slug in groups) {
		for (const entry of groups[slug].files) {
			const owned = files.filter((f) => owns(entry, f))
			if (owned.length === 0) problems.push(`${slug} : « ${entry} » matches no file`)
			for (const f of owned) (owners[f] ??= []).push(slug)
		}
		for (const ref of groups[slug].docs ?? []) {
			if (!passageExists(ref)) problems.push(`${slug} : the doc passage « ${ref} » does not exist`)
		}
	}
	for (const f of files) {
		const mine = owners[f]
		if (!mine) problems.push(`in no feature : ${f}`)
		else if (mine.length > 1) problems.push(`in ${mine.length} features (${mine.join(', ')}) : ${f}`)
	}

	const tests = testFiles().map((path) => ({ path, text: testText(path) }))
	const reached = {}
	for (const slug in groups) {
		const group = groups[slug]
		const mine = files.filter((f) => owners[f]?.includes(slug))
		const folders = group.files.filter((entry) => entry.endsWith('/'))
		group.tests = []
		for (const t of tests) {
			const text = t.text
			const walked = folders.filter((entry) => names(text, entry))
			const named = mine.filter((f) => names(text, f) || walked.some((entry) => owns(entry, f)))
			if (named.length > 0) group.tests.push(t.path)
			for (const f of named) reached[f] = true
		}
	}
	const queue = []
	for (const f in reached) queue.push(f)
	while (queue.length > 0) {
		for (const target of imports(queue.pop(), files)) {
			if (reached[target]) continue
			reached[target] = true
			queue.push(target)
		}
	}
	return { groups, problems, unreached: files.filter((f) => /\.m?js$/.test(f) && !reached[f]) }
}

/** `path` as a Markdown link from docs/features/. */
const link = (path) => `[${path}](../../${path})`

/**
 * docs/features/README.md : the features table, then each feature's files, tests and 0.1 passages.
 */
function indexPage({ groups, unreached }) {
	const lines = [
		'# Features',
		'',
		'<!-- Written by `node scripts/feature-map.mjs --write` from features.json : edit the map, not this page. -->',
		'',
		'anim-studio by feature, as its user sees it. Each file of `server/`, `web/`, `runtime/`,',
		'`gateway/`, `template/` and `scripts/` belongs to one feature or to « shared » :',
		'[features.json](features.json) is the map, `node scripts/feature-map.mjs --check` fails when a',
		'file is in none. A feature keeps its page, schema and data model in `docs/features/<feature>/`,',
		'and its tests in `test/<feature>/` ; the shape of a page : [PAGE-FORMAT.md](PAGE-FORMAT.md). Words of the',
		"screens : [GLOSSARY.md](GLOSSARY.md). The same pages drawn on the studio's screen, three levels each :",
		"the atlas, `wtf docs atlas` (or `node scripts/atlas.mjs`) from the app's folder.",
		'',
		'| Feature | On screen | What it is |',
		'|---|---|---|',
	]
	for (const slug in groups) {
		if (slug !== 'shared') lines.push(`| [${slug}](#${slug}) | ${groups[slug].screen} | ${groups[slug].line} |`)
	}
	for (const slug in groups) {
		const group = groups[slug]
		const docs = group.docs ?? []
		lines.push('', `## ${slug}`, '', group.line, '')
		lines.push(`- **Files** : ${group.files.map(link).join(' · ')}`)
		lines.push(`- **Tests that name them** (${group.tests.length}) : ${group.tests.map(link).join(' · ') || 'none'}`)
		if (docs.length > 0)
			lines.push(`- **In the 0.1 docs** : ${docs.map((ref) => `[${ref}](../../${ref})`).join(' · ')}`)
	}
	lines.push('', '## Not tested', '', 'Code files (`.js`, `.mjs`) no test names, and no named file imports :', '')
	for (const f of unreached) lines.push(`- ${link(f)}`)
	return `${lines.join('\n')}\n`
}

const mode = process.argv[2]
const found = survey()
const page = indexPage(found)
if (mode === '--write') writeFileSync(join(ROOT, INDEX), page)
else if (!existsSync(join(ROOT, INDEX)) || read(INDEX) !== page) {
	found.problems.push(`${INDEX} is not what the map gives : run node scripts/feature-map.mjs --write`)
}
if (!mode) {
	for (const slug in found.groups) {
		const group = found.groups[slug]
		console.log(`${slug} — ${group.line}`)
		console.log(`  files : ${group.files.join(' ')}`)
		console.log(`  tests : ${group.tests.join(' ') || 'none'}`)
	}
	console.log(`\nno test reaches (${found.unreached.length}) : ${found.unreached.join(' ') || 'none'}`)
}
console.log(`leftovers and other problems : ${found.problems.length}`)
for (const p of found.problems) console.log(`  ${p}`)
if (found.problems.length > 0) process.exitCode = 1
