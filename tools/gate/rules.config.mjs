// The gate's settings for this app : where the source is, and the budgets.
// The app owns this file — change a value here, never in the gate.
//
// gate-ignore-file ts/comment-ratio — a settings file : each comment is the doc of the value below it

import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const APP = join(dirname(fileURLToPath(import.meta.url)), '..', '..')

/**
 * The test files that build the page in jsdom, themselves or through a helper of test/ they import.
 * @param {string} dir a folder of the app
 * @returns {string[]} their paths from the app's root
 */
function pageTests(dir = 'test') {
	const found = []
	for (const entry of readdirSync(join(APP, dir), { withFileTypes: true })) {
		const path = join(dir, entry.name)
		if (entry.isDirectory()) found.push(...pageTests(path))
		if (!entry.name.endsWith('.test.mjs')) continue
		let text = readFileSync(join(APP, path), 'utf8')
		for (const m of text.matchAll(/from '(\.{1,2}\/[\w-]+\.mjs)'/g)) {
			const helper = join(dirname(path), m[1])
			if (!relative('test', helper).startsWith('..') && existsSync(join(APP, helper)))
				text += readFileSync(join(APP, helper), 'utf8')
		}
		if (text.includes('jsdom')) found.push(path)
	}
	return found
}

export default {
	// Folders holding source. `.` is the whole app ; node_modules, dist, build,
	// coverage and dot-folders are always left out.
	roots: ['.'],

	// Path prefixes no rule looks at : generated code, vendored files, fixtures.
	ignore: [],

	// Folders whose `.md` pages carry the page budget.
	docs: ['docs'],
	pageBudget: { lines: 200, exempt: ['STACK.md', 'STACK.fr.md'] },

	// The lessons file : rule, *Why* and *How to apply*, one line each.
	lessons: { file: 'LESSONS.md', columns: 80 },

	// Body comment lines over code lines ; under `floor` code lines, not judged.
	commentRatio: { max: 0.2, floor: 10 },

	jsdoc: { proseLines: 3, oneLine: 80 },

	// What a component (`.svelte`) gets : Prettier's Svelte plugin, and each rule
	// on its `<script>`. `false` turns one off for components, listed at every run.
	components: {
		format: true,
		'ts/comment-ratio': true,
		'ts/jsdoc-form': true,
		'comments/colour-glyph': true,
		'docs/see-anchor': true,
	},

	// Rule ids counted and printed at every run, never failing : how a rule the
	// tree already breaks ships before its cleanup. Empty in a new app.
	measured: ['ts/jsdoc-form'],

	tests: {
		// A test file sits in the first layer whose folder holds it ; every other
		// one is L1. A layer with no file prints as absent, never as green.
		// Tests live by feature (test/<feature>/), so the screens layer is the tests that build the
		// page in jsdom, wherever they are ; test/browser/ holds the suites npm test never runs.
		layers: { L3: pageTests(), L4: ['test/browser'] },

		// Links the import graph cannot see : a change under the key runs every
		// test under its folders. Example : { 'src/store': ['tests/store'] }.
		// Here : the page's scripts the jsdom tests read as text, the scripts the tests spawn, and the
		// browser suites, which test/shared/browser-suites.test.mjs loads.
		map: {
			'test/browser': ['test/shared'],
			'docs/atlas': ['test/shared'],
			'runtime/check.mjs': ['test/preview'],
			'server/preview-child.mjs': ['test/preview'],
			'scripts/feature-map.mjs': ['test/shared'],
			'scripts/test-book.mjs': ['test/shared'],
			'web/activity.js': ['test/session-gate'],
			'web/app.js': ['test/chat', 'test/layout', 'test/pages', 'test/projects', 'test/session-gate'],
			'web/confirm.js': ['test/projects'],
			'web/copy.js': ['test/chat', 'test/layout', 'test/pages', 'test/projects', 'test/session-gate'],
			'web/drafts.js': ['test/session-gate'],
			'web/export.js': ['test/export'],
			'web/files.js': ['test/chat', 'test/layout', 'test/projects'],
			'web/gallery.js': ['test/chat', 'test/gallery', 'test/layout'],
			'web/gate.js': ['test/session-gate'],
			'web/layout.js': ['test/layout', 'test/pages', 'test/projects'],
			'web/mentions.js': ['test/chat'],
			'web/notify.js': ['test/layout'],
			'web/page-bridge.js': ['test/pages'],
			'web/pages.js': ['test/layout', 'test/pages'],
			'web/params.js': ['test/chat', 'test/preview'],
			'web/plans.js': ['test/chat'],
			'web/preview.js': ['test/export', 'test/layout', 'test/preview'],
			'web/projects.js': ['test/gallery', 'test/projects'],
			'web/queue.js': ['test/export'],
			'web/router.js': ['test/layout', 'test/shared'],
			'web/skills.js': ['test/skills'],
			'web/storage.js': ['test/packs'],
			'web/terminal.js': ['test/layout'],
			'web/thumbs.js': ['test/gallery'],
		},

		// Paths whose change makes a release run the whole suite : the shared
		// model, the stored format, the build config, the dependencies, the gate.
		wide: ['package.json', 'package-lock.json', '.prettierrc', 'tools/gate'],

		// Optional. In a monorepo, only the tags of this app count for « first
		// release » : a prefix such as 'app-'. Absent, any tag reachable from
		// HEAD counts. Example : tagPrefix: 'app-'.
		// tagPrefix: 'app-',
	},

	// The pages whose `path:NN` references and relative links are checked : the
	// app's top-level `.md` files when `top` is true, and every `.md` under
	// `folders`. `skip` holds frozen pages, never checked again.
	docRefs: { top: true, folders: ['docs'], skip: [] },
}
