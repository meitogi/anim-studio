// scripts/feature-map.mjs : on the real tree every file of server/, web/, runtime/, gateway/,
// template/ and scripts/ is in one feature and docs/features/README.md is the map's own page ;
// on a small made-up tree it names the file the map forgot, the file two features claim, the
// entry and the doc passage that do not exist, a feature's unknown zone, missing icon or label, and
// lists a feature's tests.

import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const SCRIPT = 'scripts/feature-map.mjs'

// A git hook exports GIT_DIR and GIT_INDEX_FILE : without them, git finds the repo of the folder it runs in.
const env = {}
for (const k in process.env) if (!k.startsWith('GIT_')) env[k] = process.env[k]

const trees = []
after(() => {
	for (const t of trees) rmSync(t, { recursive: true, force: true })
})

/** Runs the script of the tree `root` ; `{ status, stdout }`. */
const run = (root, ...args) => spawnSync(process.execPath, [SCRIPT, ...args], { cwd: root, env, encoding: 'utf8' })

/** A git repo holding the script, `files` (path → text) and the map `map`. */
function tree(files, map) {
	const root = mkdtempSync(join(tmpdir(), 'feature-map-'))
	trees.push(root)
	const all = { ...files, 'docs/features/features.json': JSON.stringify(map) }
	for (const path in all) {
		mkdirSync(dirname(join(root, path)), { recursive: true })
		writeFileSync(join(root, path), all[path])
	}
	cpSync(join(ROOT, SCRIPT), join(root, SCRIPT))
	spawnSync('git', ['init', '-q'], { cwd: root, env })
	return root
}

const FILES = {
	'server/talk.mjs': "import './relay.mjs'\n",
	'server/relay.mjs': '',
	'server/alone.mjs': '',
	'web/talk.js': '',
	'web/talk.css': '',
	'template/shipped/one/index.html': '',
	'test/dom.mjs': "const web = new URL('../web/', import.meta.url)\nread('talk.js')\n",
	'test/chat/chat.test.mjs': "import '../../server/talk.mjs'\nimport { load } from '../dom.mjs'\n",
	'test/examples.test.mjs': "const dir = new URL('../template/shipped/', import.meta.url)\n",
	'README.md': '# Studio\n\n## The chat, in short\n',
	'docs/atlas/icons/message-square.svg': '<svg></svg>',
}
const MAP = {
	features: {
		chat: {
			screen: 'Chat',
			zone: 'chat',
			icon: 'message-square',
			label: 'Chat',
			line: 'Write to Claude.',
			files: ['server/talk.mjs', 'server/relay.mjs', 'server/alone.mjs', 'web/talk.js', 'web/talk.css'],
			docs: ['README.md#the-chat-in-short'],
		},
		examples: {
			screen: 'Exemples',
			zone: 'rail',
			icon: 'message-square',
			label: 'Exemples',
			line: 'Shipped once.',
			files: ['template/shipped/'],
		},
	},
	shared: { line: 'The rest.', files: ['scripts/feature-map.mjs'] },
	zones: { chat: 'Chat', rail: 'Colonne de gauche' },
}

test('the real tree : no file outside the map, and docs/features/README.md is the page the map gives', () => {
	const r = run(ROOT, '--check')
	assert.equal(r.stdout, 'leftovers and other problems : 0\n')
	assert.equal(r.status, 0)
})

test('a complete map passes, and its page lists each feature with the tests that name its files', () => {
	const root = tree(FILES, MAP)
	assert.equal(run(root, '--write').status, 0)
	const page = readFileSync(join(root, 'docs/features/README.md'), 'utf8')
	assert.match(page, /\| \[chat\]\(#chat\) \| Chat \| Write to Claude\. \|/)
	/** The page's part under the heading `slug`. */
	const section = (slug) => page.split(`\n## ${slug}\n`)[1].split('\n## ')[0]
	assert.match(section('chat'), /Tests that name them\*\* \(1\) : \[test\/chat\/chat\.test\.mjs\]/)
	assert.match(section('chat'), /In the 0\.1 docs\*\* : \[README\.md#the-chat-in-short\]/)
	assert.match(section('examples'), /Tests that name them\*\* \(1\) : \[test\/examples\.test\.mjs\]/)
	// talk.js is named by the helper of a test in a feature folder, so it is not in the list ;
	// relay.mjs is reached through talk.mjs's import ; alone.mjs by nothing ; a stylesheet is not code.
	assert.deepEqual(section('Not tested').match(/\[[^\]]+\]/g), ['[scripts/feature-map.mjs]', '[server/alone.mjs]'])
	assert.equal(run(root, '--check').stdout, 'leftovers and other problems : 0\n')
})

test('--check fails and names a forgotten file, a file claimed twice, a dead entry, a missing passage, a stale page', () => {
	const map = structuredClone(MAP)
	map.features.examples.files.push('web/talk.js', 'web/gone.js')
	map.features.examples.docs = ['README.md#no-such-heading']
	const root = tree({ ...FILES, 'gateway/new.mjs': '' }, MAP)
	run(root, '--write')
	writeFileSync(join(root, 'docs/features/features.json'), JSON.stringify(map))
	const r = run(root, '--check')
	assert.equal(r.status, 1)
	assert.deepEqual(r.stdout.trimEnd().split('\n').sort(), [
		'  docs/features/README.md is not what the map gives : run node scripts/feature-map.mjs --write',
		'  examples : the doc passage « README.md#no-such-heading » does not exist',
		'  examples : « web/gone.js » matches no file',
		'  in 2 features (chat, examples) : web/talk.js',
		'  in no feature : gateway/new.mjs',
		'leftovers and other problems : 5',
	])
})

test('--check names the atlas fields that are off : an unknown zone, an icon with no file, no label', () => {
	const map = structuredClone(MAP)
	map.features.chat.zone = 'footer'
	map.features.examples.icon = 'sparkles'
	delete map.features.examples.label
	const root = tree(FILES, MAP)
	run(root, '--write')
	writeFileSync(join(root, 'docs/features/features.json'), JSON.stringify(map))
	const r = run(root, '--check')
	assert.equal(r.status, 1)
	assert.deepEqual(r.stdout.trimEnd().split('\n').sort(), [
		'  chat : the zone « footer » is not in zones',
		'  examples : no icon docs/atlas/icons/sparkles.svg',
		'  examples : no label',
		'leftovers and other problems : 3',
	])
})
