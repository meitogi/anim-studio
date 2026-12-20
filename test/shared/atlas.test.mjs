// The atlas (scripts/atlas.mjs, docs/atlas/) : its one-file build, run in jsdom, lists exactly the
// features of features.json in their zones, with their label and icon ; hovering shows a feature's
// short text, a click opens its three levels, a feature without a page shows « à écrire ». The
// server answers the atlas, the docs, the parser and GSAP, and nothing else of the app.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { JSDOM } from 'jsdom'
import { assets, page, server } from '../../scripts/atlas.mjs'

const ROOT = new URL('../../', import.meta.url).pathname
const MAP = JSON.parse(readFileSync(join(ROOT, 'docs/features/features.json'), 'utf8'))
const SLUGS = Object.keys(MAP.features)

/**
 * The one-file atlas from `files`, opened in jsdom at `hash`, once its page is shown.
 * @returns {Promise<Window>}
 */
async function open(files, hash = '') {
	const dom = new JSDOM(page(ROOT, files), {
		url: `http://localhost/docs/atlas/${hash}`,
		runScripts: 'dangerously',
		pretendToBeVisual: true,
		beforeParse(window) {
			window.matchMedia = () => ({ matches: true }) // reduced motion : the flow is not played
			window.SVGElement.prototype.getTotalLength = () => 100
			window.Response = Response
		},
	})
	const w = dom.window
	await waitFor(() => w.document.getElementById('page').dataset.ready)
	return w
}

/** Resolves once `check()` is truthy ; fails after 5 s. */
async function waitFor(check) {
	for (let i = 0; i < 250; i++) {
		if (check()) return
		await new Promise((r) => setTimeout(r, 20))
	}
	throw new Error('the atlas never showed its page')
}

test('the map : every feature of features.json once, in its zone, with its label and icon', async () => {
	const w = await open(assets(ROOT))
	const doc = w.document
	const buttons = [...doc.querySelectorAll('.feat')]
	assert.deepEqual(buttons.map((b) => b.dataset.slug).sort(), [...SLUGS].sort())
	for (const b of buttons) {
		const f = MAP.features[b.dataset.slug]
		assert.ok(b.closest(`.zone.${f.zone}`), `${b.dataset.slug} sits in ${f.zone}`)
		assert.equal(b.textContent.trim(), f.label)
		assert.ok(b.querySelector('svg path, svg circle, svg rect'), `${b.dataset.slug} has its icon`)
	}
	assert.deepEqual(
		[...doc.querySelectorAll('.zone > .name')].map((n) => n.textContent),
		Object.values(MAP.zones),
	)
	assert.equal(
		doc.getElementById('count').textContent,
		`${SLUGS.length} fonctionnalités · ${SLUGS.length} pages · 0 à écrire`,
	)
	assert.equal(doc.querySelectorAll('.feat.todo').length, 0)
	w.close()
})

test('hover shows the short text of the page ; a click opens its three levels', async () => {
	const w = await open(assets(ROOT), '#export')
	const doc = w.document
	const tip = doc.getElementById('tip')
	doc.querySelector('[data-slug="chat"]').dispatchEvent(new w.Event('mouseenter'))
	const chat = readFileSync(join(ROOT, 'docs/features/chat/README.fr.md'), 'utf8')
	const firstWords = chat
		.split(/^!\[.*$/m)[1]
		.trim()
		.split(/\s+/)
		.slice(0, 4)
		.join(' ')
		.replace(/[*`]/g, '')
	assert.ok(tip.textContent.startsWith(`${MAP.features.chat.label} — ${firstWords}`), tip.textContent)
	doc.querySelector('[data-slug="chat"]').dispatchEvent(new w.Event('mouseleave'))
	assert.match(tip.textContent, /^Survole/)

	const pageEl = doc.getElementById('page')
	assert.equal(pageEl.dataset.ready, 'export')
	assert.equal(pageEl.querySelector('h1').textContent, 'Export')
	assert.deepEqual(
		[...pageEl.querySelectorAll('details.level > summary .tag span:nth-child(2)')].map((s) => s.textContent),
		["Comment ça s'imbrique", 'Technique'],
	)
	assert.equal(pageEl.querySelectorAll('details.level li[data-step]').length >= 6, true, 'the six flow steps')
	doc.querySelector('[data-slug="version"]').click()
	await waitFor(() => pageEl.dataset.ready === 'version')
	assert.equal(pageEl.querySelector('h1').textContent, 'Version et Aide')
	assert.ok(doc.querySelector('[data-slug="version"]').classList.contains('on'))
	w.close()
})

test('a feature without a page shows « à écrire » on the map and on its page', async () => {
	const files = assets(ROOT)
	delete files['../features/version/README.fr.md']
	const w = await open(files, '#version')
	const doc = w.document
	const b = doc.querySelector('[data-slug="version"]')
	assert.ok(b.classList.contains('todo'))
	assert.equal(
		doc.getElementById('count').textContent,
		`${SLUGS.length} fonctionnalités · ${SLUGS.length - 1} pages · 1 à écrire`,
	)
	assert.match(doc.getElementById('page').textContent, /à écrire : sa page manque/)
	b.dispatchEvent(new w.Event('mouseenter'))
	assert.match(doc.getElementById('tip').textContent, /Page à écrire\. The version shown/)
	w.close()
})

test('the server : the atlas, the docs, the parser and GSAP ; nothing else of the app', async () => {
	const s = server(ROOT)
	await new Promise((r) => s.listen(0, '127.0.0.1', r))
	const base = `http://127.0.0.1:${s.address().port}`
	try {
		/** The status the server answers for `path`, redirects not followed. */
		const status = async (path) => (await fetch(base + path, { redirect: 'manual' })).status
		assert.equal(await status('/'), 302)
		const html = await (await fetch(`${base}/docs/atlas/`)).text()
		assert.match(html, /<script type="module" src="atlas.js">/)
		for (const path of [
			'/docs/atlas/atlas.js',
			'/docs/features/features.json',
			'/web/messages.js',
			'/node_modules/gsap/dist/gsap.min.js',
		])
			assert.equal(await status(path), 200, path)
		for (const path of ['/web/app.js', '/server/server.mjs', '/docs/../server/server.mjs', '/docs/%2e%2e/package.json'])
			assert.equal(await status(path), 404, path)
	} finally {
		s.close()
	}
})

test('--build --out <dir> writes <dir>/index.html, the one-file page ; --build alone still writes docs/atlas/dist/atlas.html', () => {
	const dir = mkdtempSync(join(tmpdir(), 'atlas-'))
	const dist = join(ROOT, 'docs/atlas/dist/atlas.html')
	try {
		/** Runs the build script with `args`. */
		const run = (...args) =>
			execFileSync(process.execPath, [join(ROOT, 'scripts/atlas.mjs'), '--build', ...args], {
				cwd: ROOT,
				encoding: 'utf8',
			})
		const out = join(dir, 'site/index.html')
		run('--out', join(dir, 'site'))
		const html = readFileSync(out, 'utf8')
		assert.deepEqual(readdirSync(join(dir, 'site')), ['index.html'])
		assert.equal(html, page(ROOT, assets(ROOT)))
		assert.ok(html.includes(MAP.features[SLUGS[0]].label), 'a feature label is in the page')
		assert.ok(!html.includes('src="/'), 'no script URL left unresolved')
		assert.ok(!html.includes('src="atlas.js"'), 'the module script is inlined')
		run()
		assert.equal(readFileSync(dist, 'utf8'), html)
	} finally {
		rmSync(dir, { recursive: true, force: true })
	}
})

test('the Pages workflow builds the same folder it publishes', () => {
	const yml = readFileSync(join(ROOT, '.github/workflows/atlas.yml'), 'utf8')
	assert.match(yml, /run: node scripts\/atlas\.mjs --build --out _site\n/)
	assert.match(yml, /path: _site\n/)
	for (const a of ['configure-pages', 'upload-pages-artifact', 'deploy-pages'])
		assert.match(yml, new RegExp(`uses: actions/${a}@[0-9a-f]{40} # v\\d`))
	assert.match(yml, /pages: write\n\s+id-token: write/)
	assert.match(yml, /concurrency:\n\s+group: pages/)
	assert.match(yml, /branches: \[main\]/)
	assert.match(yml, /- 'docs\/\*\*'\n\s+- 'scripts\/atlas\.mjs'/)
	assert.match(yml, /workflow_dispatch:/)
})
