// Aide (web/help.js) : « Bibliothèques » comes from the toolkit's
// package.json and each installed package's own (server/server.mjs,
// /api/libraries) — no version kept by hand — with a hand-kept French line
// and docs link for the main ones ; « Liens utiles » ; every link in a new
// tab ; « Lancer / mettre à jour » (version.js) is its first tab.

import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { JSDOM } from 'jsdom'
import { LINKS, NOTES, libraryRows } from '../../web/help.js'
import { createServer, listLibraries } from '../../server/server.mjs'

const web = new URL('../../web/', import.meta.url)
const html = readFileSync(new URL('index.html', web), 'utf8')
/** A web/ file's source, its imports and exports stripped, to eval in the page. */
const source = (file) =>
	readFileSync(new URL(file, web), 'utf8')
		.replace(/^import\b[^'"]*['"][^'"]*['"]/gm, '')
		.replace(/^export /gm, '')
const toolkit = JSON.parse(
	readFileSync(new URL('../../template/toolkit/package.json', import.meta.url), 'utf8'),
).dependencies
const windows = []
after(() => {
	for (const w of windows) w.close()
})

/** A fake /node_modules : `packages` name → package.json object. */
function modules(packages) {
	const dir = mkdtempSync(join(tmpdir(), 'libs-'))
	for (const name in packages) {
		mkdirSync(join(dir, name), { recursive: true })
		writeFileSync(join(dir, name, 'package.json'), JSON.stringify(packages[name]))
	}
	return dir
}

test('listLibraries : every toolkit dependency, with the installed version, licence and web page', () => {
	const manifest = join(mkdtempSync(join(tmpdir(), 'tk-')), 'package.json')
	writeFileSync(
		manifest,
		JSON.stringify({
			dependencies: {
				three: '0.187.0',
				gsap: '3.15.1',
				'@fontsource/inter': '5.3.1',
				culori: '4.0.2',
				'not-installed': '1.0.0',
				odd: '1.0.0',
				scp: '1.0.0',
			},
		}),
	)
	const dir = modules({
		three: { version: '0.187.0', license: 'MIT', homepage: 'https://threejs.org/' },
		gsap: {
			version: '3.15.2',
			license: "Standard 'no charge' license: https://gsap.com/standard-license.",
			repository: { url: 'git+https://github.com/greensock/GSAP.git' },
		},
		'@fontsource/inter': { version: '5.3.1', license: { type: 'OFL-1.1' }, repository: 'fontsource/font-files' },
		culori: { version: '4.0.2', license: 'MIT', repository: 'git+ssh://git@github.com/Evercoder/culori.git' },
		odd: { version: '1.0.0', homepage: 'javascript:alert(1)' },
		scp: { version: '1.0.0', license: 'MIT', repository: 'git@github.com:Evercoder/culori.git' },
	})
	const list = listLibraries({ manifest, modules: dir })
	assert.deepEqual(list, [
		{ name: 'three', version: '0.187.0', license: 'MIT', homepage: 'https://threejs.org/' },
		{
			name: 'gsap',
			version: '3.15.2',
			license: "Standard 'no charge' license: https://gsap.com/standard-license.",
			homepage: 'https://github.com/greensock/GSAP',
		},
		{ name: 'culori', version: '4.0.2', license: 'MIT', homepage: 'https://github.com/Evercoder/culori' },
		{ name: 'not-installed', version: '', license: '', homepage: '' },
		{ name: 'odd', version: '1.0.0', license: '', homepage: '' },
		{ name: 'scp', version: '1.0.0', license: 'MIT', homepage: 'https://github.com/Evercoder/culori' },
		{
			name: '@fontsource/inter',
			version: '5.3.1',
			license: 'OFL-1.1',
			homepage: 'https://github.com/fontsource/font-files',
		},
	])
})

test('listLibraries : the engines first (Three.js, GSAP, PixiJS, lottie, d3), then the rest by name, icon sets, fonts last', () => {
	const manifest = join(mkdtempSync(join(tmpdir(), 'tk-')), 'package.json')
	const names = [
		'@fontsource/inter',
		'@fontsource/bebas-neue',
		'@tabler/icons',
		'bezier-easing',
		'culori',
		'd3',
		'gsap',
		'lottie-web',
		'lucide-static',
		'pixi.js',
		'simple-icons',
		'three',
		'vite',
	]
	const deps = {}
	for (const n of names) deps[n] = '1.0.0'
	writeFileSync(manifest, JSON.stringify({ dependencies: deps }))
	const order = listLibraries({ manifest, modules: modules({}) }).map((l) => l.name)
	assert.deepEqual(order, [
		'three',
		'gsap',
		'pixi.js',
		'lottie-web',
		'd3',
		'bezier-easing',
		'culori',
		'vite',
		'@tabler/icons',
		'lucide-static',
		'simple-icons',
		'@fontsource/bebas-neue',
		'@fontsource/inter',
	])
})

test('/api/libraries : the list, read once, behind the Origin check', async () => {
	let reads = 0
	const server = createServer({
		tokens: {},
		chat: {},
		sessions: async () => [],
		libraries: () => (reads++, [{ name: 'three', version: '0.187.0', license: 'MIT', homepage: '' }]),
	})
	await new Promise((r) => server.listen(0, '127.0.0.1', r))
	const url = `http://127.0.0.1:${server.address().port}/api/libraries`
	const ok = { headers: { 'sec-fetch-site': 'same-origin' } }
	assert.deepEqual(await (await fetch(url, ok)).json(), [
		{ name: 'three', version: '0.187.0', license: 'MIT', homepage: '' },
	])
	await fetch(url, ok)
	assert.equal(reads, 1)
	assert.equal(
		(await fetch(url, { headers: { origin: 'https://evil.example', 'sec-fetch-site': 'cross-site' } })).status,
		403,
	)
	server.close()
})

test('notes : the main libraries have a line and a docs link ; every note names a toolkit package ; no version kept by hand', () => {
	for (const name of [
		'three',
		'gsap',
		'pixi.js',
		'lottie-web',
		'd3',
		'matter-js',
		'culori',
		'opentype.js',
		'troika-three-text',
		'postprocessing',
		'simplex-noise',
		'@fontsource/',
		'@tabler/icons',
		'lucide-static',
		'simple-icons',
	]) {
		const [use, docs] = NOTES[name] || []
		assert.ok(use && docs, name)
		assert.match(docs, /^https:\/\//, name)
	}
	for (const name in NOTES) {
		const known = name.endsWith('/') ? Object.keys(toolkit).some((k) => k.startsWith(name)) : name in toolkit
		assert.ok(known, `${name} is not in the toolkit any more`)
	}
	assert.doesNotMatch(readFileSync(new URL('help.js', web), 'utf8'), /['"]\d+\.\d+\.\d+['"]/)
	const rows = libraryRows([
		{ name: '@fontsource/oswald', version: '5.3.1', license: 'OFL-1.1', homepage: '' },
		{ name: 'papaparse', version: '5.7.1', license: 'MIT', homepage: '' },
		{ name: 'zzz', version: '1.0.0', license: '', homepage: '' },
	])
	assert.equal(rows[0].use, NOTES['@fontsource/'][0], 'a font gets its family line')
	assert.equal(rows[1].docs, NOTES.papaparse[1])
	assert.equal(rows[2].use, '')
	assert.equal(rows[2].version, '1.0.0', 'the version is the installed one')
})

test('liens utiles : the asked ones, https', () => {
	const hrefs = LINKS.map((l) => l[1])
	for (const host of [
		'polyhaven.com',
		'kenney.nl',
		'openverse.org',
		'github.com/KhronosGroup/glTF-Sample-Assets',
		'developer.mozilla.org/en-US/docs/Web/API/WebCodecs_API',
		'mediabunny.dev',
		'code.claude.com/docs',
	]) {
		assert.ok(
			hrefs.some((h) => h.includes(host)),
			host,
		)
	}
	for (const h of hrefs) assert.match(h, /^https:\/\//)
})

/**
 * The page with shortcuts.js, settings.js, help.js ; /api/libraries answers
 * `libraries`.
 */
async function page(libraries, { platform = 'Win32', url = 'http://127.0.0.1:24300/', info = null } = {}) {
	const dom = new JSDOM(html, { url, runScripts: 'outside-only' })
	const w = dom.window
	Object.defineProperty(w.navigator, 'platform', { configurable: true, value: platform })
	windows.push(w)
	const asked = []
	w.fetch = async (path) => {
		asked.push(path)
		if (path === '/api/info' && info) return { ok: true, json: async () => info }
		if (path === '/_gateway/version' && info) return { ok: true, json: async () => ({ version: info.version }) }
		if (path !== '/api/libraries') return new Promise(() => {})
		return libraries === 500 ? { ok: false, status: 500 } : { ok: true, json: async () => libraries }
	}
	Object.assign(
		w,
		w.eval(`(() => {${source('shortcuts.js')}\nreturn { shortcuts, SHORTCUTS, SCOPES, keyOf, keyLabel } })()`),
	)
	Object.assign(w, w.eval(`(() => {${source('settings.js')}\nreturn { dialogTabs, openModal } })()`))
	Object.assign(
		w,
		w.eval(`(() => {${source('gate-rule.js')}\n${source('usage-help.js')}\nreturn { renderUsageHelp } })()`),
	)
	w.eval(`(() => {${source('help.js')}})()`)
	w.eval(`(() => {${source('version.js')}})()`)
	/** The element of id `id`. */
	const $ = (id) => w.document.getElementById(id)
	const dialog = $('help')
	/** The Aide's selected tab. */
	const tab = () => dialog.querySelector('[role="tab"][aria-selected="true"]').dataset.tab
	return { w, $, dialog, tab, asked }
}

test('aide : the header icon opens « Lancer / mettre à jour » ; « H » too ; Bibliothèques reads /api/libraries once', async () => {
	const p = await page([
		{ name: 'three', version: '0.187.0', license: 'MIT', homepage: 'https://threejs.org/' },
		{ name: 'world-atlas', version: '2.0.2', license: 'ISC', homepage: '' },
	])
	p.w.document.querySelector('header.top > [data-open-help]').click()
	assert.equal(p.dialog.hasAttribute('open'), true)
	assert.equal(p.tab(), 'launch')
	assert.equal(p.$('help-launch').hidden, false)
	// On top, both version numbers on one line with one Copier ; then the install line :
	// copyable, and one sentence saying what it does.
	const versions = p.$('help-launch').firstElementChild
	assert.equal(versions.className, 'launch-versions', 'the two numbers come first')
	assert.equal(versions.querySelector('span').textContent, 'anim-studio ? · anim-studio core ?')
	assert.equal(versions.querySelector('button').textContent, 'Copier')
	const first = versions.nextElementSibling
	assert.equal(first.className, 'launch-install', 'then the install line')
	assert.equal(first.querySelector('h3').textContent, 'Installer ou mettre à jour')
	assert.equal(
		first.querySelector('code').textContent,
		'irm https://raw.githubusercontent.com/meitogi/anim-studio/main/install.ps1 | iex',
	)
	assert.equal(first.querySelector('button').textContent, 'Copier')
	assert.equal(
		first.querySelector('p').textContent,
		'Colle-la dans PowerShell : elle installe le studio ou le met à jour, puis ouvre la page — tes fichiers et la mémoire de Claude restent tels quels.',
	)
	assert.deepEqual(
		[...p.$('help-launch').querySelectorAll('.launch-commands .launch-label')].map((l) => l.textContent),
		[
			'Ouvrir la page',
			'Ouvrir le dossier du studio (work, claude)',
			'Arrêter',
			'Voir les journaux',
			'Claude en console, si la page ne marche plus (demande le token)',
		],
		'then the other commands',
	)
	let badge = 0
	p.$('token-badge').addEventListener('click', () => badge++)
	p.dialog.close = () => p.dialog.removeAttribute('open')
	;[...p.$('help-launch').querySelectorAll('button')]
		.find((b) => b.textContent === 'Coller ou changer le token')
		.click()
	assert.equal(p.dialog.hasAttribute('open'), false)
	assert.equal(badge, 1, 'the badge opens Paramètres › Token')
	p.w.document.querySelector('header.top > [data-open-help]').click()
	assert.ok(!p.asked.includes('/api/libraries'), 'nothing read before Bibliothèques')
	p.dialog.querySelector('[role="tab"][data-tab="libraries"]').click()
	await new Promise((r) => setTimeout(r, 0))
	const rows = [...p.$('help-libraries-rows').querySelectorAll('tr')]
	assert.equal(rows.length, 2)
	const cells = rows[0].querySelectorAll('td')
	assert.deepEqual(
		[...cells].map((c) => c.textContent),
		['three', '0.187.0', 'MIT', NOTES.three[0], 'Docs'],
	)
	assert.equal(rows[1].querySelector('.lib-name a'), null, 'no web page, no link')
	for (const a of p.dialog.querySelectorAll('a')) {
		assert.equal(a.target, '_blank', a.href)
		assert.equal(a.rel, 'noopener')
	}
	assert.equal(p.$('help-libraries-state').hidden, true)
	p.dialog.querySelector('[role="tab"][data-tab="links"]').click()
	p.dialog.querySelector('[role="tab"][data-tab="libraries"]').click()
	assert.equal(p.asked.filter((a) => a === '/api/libraries').length, 1)
	assert.equal(p.$('help-links-list').children.length, LINKS.length)
	p.dialog.removeAttribute('open')
	p.w.document.body.dispatchEvent(new p.w.KeyboardEvent('keydown', { key: 'h', bubbles: true, cancelable: true }))
	assert.equal(p.dialog.hasAttribute('open'), true)
	assert.equal(p.tab(), 'launch')
})

test('aide : on macOS / Linux, « Lancer / mettre à jour » shows install.sh and the terminal commands', async () => {
	const { UNIX_COMMANDS } = await import('../../web/version.js')
	for (const platform of ['MacIntel', 'Linux x86_64']) {
		const p = await page([], { platform })
		p.w.document.querySelector('header.top > [data-open-help]').click()
		const first = p.$('help-launch').querySelector('.launch-install')
		assert.equal(
			first.querySelector('code').textContent,
			'curl -fsSL https://raw.githubusercontent.com/meitogi/anim-studio/main/install.sh | bash',
			platform,
		)
		assert.match(first.querySelector('p').textContent, /^Colle-la dans un terminal : /)
		const rows = [...p.$('help-launch').querySelectorAll('.launch-commands li')]
		assert.deepEqual(
			rows.map((r) => r.querySelector('.launch-label').textContent),
			[
				'Ouvrir la page',
				'Ouvrir le dossier du studio (work, claude)',
				'Arrêter',
				'Voir les journaux',
				'Claude en console, si la page ne marche plus (demande le token)',
			],
		)
		assert.deepEqual(
			rows.map((r) => r.querySelector('code').textContent),
			UNIX_COMMANDS.slice(1).map((c) => c.command),
		)
		assert.equal(p.$('help-launch').querySelector('.launch-note'), null, 'default port : no note')
		assert.ok(
			[...p.$('help-launch').querySelectorAll('p.muted')].some((m) => m.textContent.includes('dans un terminal')),
		)
	}
	const moved = await page([], { platform: 'MacIntel', url: 'http://127.0.0.1:27000/' })
	moved.w.document.querySelector('header.top > [data-open-help]').click()
	assert.equal(
		moved.$('help-launch').querySelector('.launch-note').textContent,
		'Tes ports sont décalés : lance la ligne avec ANIM_STUDIO_PORTS devant bash, | ANIM_STUDIO_PORTS=27000-27002 bash, et ouvre http://127.0.0.1:27000.',
	)
	const win = await page([], { url: 'http://127.0.0.1:27000/' })
	win.w.document.querySelector('header.top > [data-open-help]').click()
	assert.match(
		win.$('help-launch').querySelector('.launch-note').textContent,
		/^Tes ports sont décalés : dans la même fenêtre PowerShell/,
	)
})

test('aide : a failed read says so and retries on the next visit ; anim:help opens a given tab', async () => {
	const p = await page(500)
	p.w.document.dispatchEvent(new p.w.CustomEvent('anim:help', { detail: 'libraries' }))
	assert.equal(p.tab(), 'libraries')
	await new Promise((r) => setTimeout(r, 0))
	assert.match(p.$('help-libraries-state').textContent, /^Liste indisponible \(HTTP 500\)/)
	p.dialog.querySelector('[role="tab"][data-tab="links"]').click()
	p.dialog.querySelector('[role="tab"][data-tab="libraries"]').click()
	assert.equal(p.asked.filter((a) => a === '/api/libraries').length, 2)
})

test("aide : the commands name the studio's real folder when /api/info knows it, the default ones otherwise", async () => {
	const { COMMANDS, UNIX_COMMANDS } = await import('../../web/version.js')
	/** The install line and the commands shown on `platform` for folder `dir`. */
	const shown = async (platform, dir) => {
		const p = await page([], { platform, info: { version: '0.1.2', dir } })
		await new Promise((r) => setTimeout(r, 10))
		p.w.document.querySelector('header.top > [data-open-help]').click()
		const box = p.$('help-launch')
		assert.equal(box.querySelectorAll('.launch-install').length, 1, 'built once more, not twice')
		assert.equal(box.querySelectorAll('#update-status').length, 1)
		return [box.querySelector('.launch-install code'), ...box.querySelectorAll('.launch-commands code')].map(
			(c) => c.textContent,
		)
	}
	assert.deepEqual(
		await shown('Win32', null),
		COMMANDS.map((c) => c.command),
	)
	assert.deepEqual(
		await shown('MacIntel', null),
		UNIX_COMMANDS.map((c) => c.command),
	)
	assert.deepEqual(await shown('Win32', 'D:\\Studio Kévin\\anim-studio'), [
		COMMANDS[0].command,
		COMMANDS[1].command,
		'explorer "D:\\Studio Kévin\\anim-studio"',
		'docker compose -f "D:\\Studio Kévin\\anim-studio\\compose.yaml" down',
		'docker compose -f "D:\\Studio Kévin\\anim-studio\\compose.yaml" logs --tail 100',
		'$env:CLAUDE_CODE_OAUTH_TOKEN = Read-Host "Token"; docker compose -f "D:\\Studio Kévin\\anim-studio\\compose.yaml" exec -e CLAUDE_CODE_OAUTH_TOKEN -w /work app claude',
	])
	assert.deepEqual(await shown('MacIntel', '/Users/kev/Documents/anim-studio'), [
		UNIX_COMMANDS[0].command,
		UNIX_COMMANDS[1].command,
		'open /Users/kev/Documents/anim-studio',
		'docker compose -f /Users/kev/Documents/anim-studio/compose.yaml down',
		'docker compose -f /Users/kev/Documents/anim-studio/compose.yaml logs --tail 100',
		"printf 'Token : '; read -rs CLAUDE_CODE_OAUTH_TOKEN; export CLAUDE_CODE_OAUTH_TOKEN; docker compose -f /Users/kev/Documents/anim-studio/compose.yaml exec -e CLAUDE_CODE_OAUTH_TOKEN -w /work app claude",
	])
	const spaced = await shown('Linux x86_64', '/home/kev/Mes animations/anim-studio')
	assert.equal(spaced[2], 'open "/home/kev/Mes animations/anim-studio"')
	assert.equal(spaced[3], 'docker compose -f "/home/kev/Mes animations/anim-studio/compose.yaml" down')
})
