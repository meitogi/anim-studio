// The panel's views, run in jsdom with the page's own app.js, tabs.js,
// pages.js and layout.js and its stylesheets (jsdom's window is 1024 px wide,
// so the wide rules apply) : « En grand » (state, remembered, hidden on a
// narrow window), each page in its own tab (one tab per page, close, no
// reload on switching), every tab's ×, and the folded rail that shows no
// session.

import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import { markdown, parseMessage } from '../../web/messages.js'
import { loadTabs } from '../tabs-dom.mjs'

const web = new URL('../../web/', import.meta.url)
const PREVIEW = 'http://127.0.0.1:26301'
const PAGES = [
	{ name: 'notes', title: 'Carnet de notes', mtime: 1_765_000_000_000 },
	{ name: 'sources', title: 'Sources', mtime: 1_765_000_000_000 },
]
const ANIMS = [
	{ name: 'echelle-nitrites', mtime: Date.now() - 3_600_000 },
	{ name: 'titre-nitrites', mtime: Date.now() - 60_000 },
	{ name: 'logo-intro', mtime: Date.now() - 7_200_000 },
]
const windows = []
after(() => {
	for (const w of windows) w.close()
})

const source = (file) =>
	readFileSync(new URL(file, web), 'utf8')
		.replace(/^import\b[^'"]*['"][^'"]*['"]/gm, '')
		.replace(/^export /gm, '')
/** A module's source as a function body returning `names` (imports dropped). */
const module = (file, names) => `(() => {${source(file)}\nreturn { ${names} } })()`

/** The studio page ; `stored` is put in localStorage before layout.js runs. */
function studio({ narrow = false, stored = {} } = {}) {
	const html = readFileSync(new URL('index.html', web), 'utf8')
	const css = ['style.css', 'layout.css', 'pages.css'].map((f) => readFileSync(new URL(f, web), 'utf8')).join('\n')
	const dom = new JSDOM(html.replace('</head>', `<style>${css}</style></head>`), {
		url: 'http://127.0.0.1:26300/',
		runScripts: 'outside-only',
	})
	const w = dom.window
	windows.push(w)
	for (const k in stored) w.localStorage.setItem(k, stored[k])
	const answers = { '/api/pages': PAGES, '/api/animations': ANIMS }
	w.fetch = (path) =>
		answers[path] ? Promise.resolve({ ok: true, json: async () => answers[path] }) : new Promise(() => {})
	w.preview = {
		PREVIEW,
		state: () => ({ name: null }),
		open() {},
		animationUrl: (name) => `${PREVIEW}/animations/${name}/`,
	}
	w.PREVIEW = PREVIEW
	w.matchMedia = () => ({ matches: narrow })
	w.formatLabel = () => ''
	w.titleOf = (name) => name
	w.WebSocket = class {
		static OPEN = 1
		readyState = 0
		addEventListener() {}
	}
	w.parseMessage = parseMessage
	w.markdown = markdown
	w.resultCard = () => w.document.createElement('div')
	for (const file of ['copy.js', 'app.js']) w.eval(source(file))
	loadTabs(w)
	w.pages = w.eval(
		module('pages.js', 'get frame() { return frame }, currentPage, openPages, openPage, pageUrl, refresh, titleOf'),
	)
	const layout = w.eval(module('layout.js', 'openPanel, closePanel, openPage, resultCard'))
	const $ = (id) => w.document.getElementById(id)
	const shown = (sel) => w.getComputedStyle(w.document.querySelector(sel)).display !== 'none'
	return { w, layout, $, shown }
}

const tick = () => new Promise((r) => setTimeout(r, 0))
/** Waits until `test()` holds (1 s at most). */
async function until(test) {
	for (let i = 0; i < 100 && !test(); i++) await new Promise((r) => setTimeout(r, 10))
	assert.ok(test(), 'timed out')
}

test('« En grand » : the panel over the whole width, rail and chat hidden, header kept ; back beside', async () => {
	const { w, layout, $, shown } = studio()
	const button = $('panel-wide')
	assert.equal(w.document.querySelector('.panel-head').contains(button), true)
	assert.equal(w.document.getElementById('app').dataset.panel, 'closed')
	layout.openPanel('gallery')
	assert.equal($('app').dataset.panel, 'beside')
	assert.equal(button.getAttribute('aria-label'), 'Afficher en grand')
	assert.equal(shown('.chat'), true)
	button.click()
	assert.equal($('app').dataset.panel, 'wide')
	assert.equal(button.getAttribute('aria-label'), 'Revenir à côté du chat')
	assert.equal(button.title, 'Revenir à côté du chat')
	for (const sel of ['.rail', '.chat', '.splitter']) assert.equal(shown(sel), false, `${sel} hidden`)
	assert.equal(shown('header.top'), true, 'the header stays : the menu still works')
	assert.equal(shown('#side-panel'), true)
	assert.equal(w.localStorage.getItem('anim-studio.panelMode'), 'wide')

	// The menu and the views keep the mode.
	for (const view of ['preview', 'files', 'videos', 'terminal', 'pages']) {
		layout.openPanel(view)
		assert.equal($('app').dataset.panel, 'wide', view)
	}
	layout.openPage('notes')
	await tick()
	assert.equal($('app').dataset.panel, 'wide', 'a page tab')
	// Escape belongs to the views : it does not leave the mode.
	w.document.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
	assert.equal($('app').dataset.panel, 'wide')

	// × closes the panel : the chat is back ; the mode stays for next time.
	$('panel-close').click()
	assert.equal($('app').dataset.panel, 'closed')
	assert.equal(shown('.chat'), true)
	layout.openPanel('gallery')
	assert.equal($('app').dataset.panel, 'wide')
	button.click()
	assert.equal($('app').dataset.panel, 'beside')
	assert.equal(w.localStorage.getItem('anim-studio.panelMode'), 'beside')
	assert.equal(shown('.chat'), true)
})

test('« En grand » remembered : a fresh load opens the panel full width', () => {
	const { layout, $, shown } = studio({ stored: { 'anim-studio.panelMode': 'wide' } })
	layout.openPanel('preview')
	assert.equal($('app').dataset.panel, 'wide')
	assert.equal(shown('.chat'), false)
})

test('« Ouvrir à côté » on a chat card leaves « En grand » : the session on the left, the view on the right', () => {
	const { w, layout, $, shown } = studio({ stored: { 'anim-studio.panelMode': 'wide' } })
	for (const part of [
		{ type: 'animation', name: 'logo', title: 'Logo' },
		{ type: 'page', name: 'notes', title: 'Notes' },
		{ type: 'plan', topic: 'intro', title: 'Intro' },
	]) {
		layout.openPanel('gallery')
		$('panel-wide').getAttribute('aria-pressed') === 'false' && $('panel-wide').click()
		assert.equal($('app').dataset.panel, 'wide', `wide before ${part.type}`)
		$('panel-close').click()
		layout.resultCard(part).querySelector('button').click()
		assert.equal($('app').dataset.panel, 'beside', part.type)
		assert.equal(shown('.chat'), true, `${part.type} : the chat shows`)
		assert.equal(w.localStorage.getItem('anim-studio.panelMode'), 'beside', `${part.type} : remembered`)
	}
})

test('« En grand » on a narrow window : no button, the sheet as before', () => {
	const { layout, $ } = studio({ narrow: true, stored: { 'anim-studio.panelMode': 'wide' } })
	layout.openPanel('gallery')
	assert.equal($('panel-wide').hidden, true)
	assert.equal($('app').dataset.panel, 'beside')
})

test('page tabs : one per page named by its title, kept alive, a reload each, closed by ×', async () => {
	const { w, layout, $ } = studio()
	await w.pages.refresh()
	layout.openPage('notes')
	layout.openPage('sources')
	layout.openPage('notes')
	const tabs = () => [...w.document.querySelectorAll('.tabs [data-tab^="page:"]')]
	assert.deepEqual(
		tabs().map((t) => t.textContent),
		['Carnet de notes', 'Sources'],
		'opened twice = one tab',
	)
	assert.equal(w.pages.currentPage(), 'notes')
	const frame = w.document.querySelector('iframe.page-frame[data-page="notes"]')
	assert.equal(frame.src, `${PREVIEW}/pages/notes/`)
	assert.equal(frame.getAttribute('sandbox'), 'allow-scripts allow-same-origin allow-forms allow-downloads')
	assert.equal(w.pages.frame, frame, 'the shown page is the frame layout.js listens to')

	// Switching tabs neither moves nor reloads a page.
	let loads = 0
	frame.addEventListener('load', () => loads++)
	const before = frame.contentWindow
	tabs()[1].click()
	assert.equal(w.pages.currentPage(), 'sources')
	assert.equal(frame.parentElement.hidden, true)
	assert.equal(w.pages.frame, w.document.querySelector('iframe.page-frame[data-page="sources"]'))
	$('menu').querySelector('[data-open="gallery"]').click()
	assert.equal(w.pages.currentPage(), null)
	assert.equal(tabs().length, 2, 'the page tabs stay beside Galerie')
	tabs()[0].click()
	assert.equal(frame.isConnected, true)
	assert.equal(frame.parentElement.hidden, false)
	assert.equal(frame.contentWindow, before)
	assert.equal(loads, 0)

	// Recharger reloads that page only.
	frame.src = 'about:blank'
	frame.parentElement.querySelector('.pages-bar button').click()
	assert.equal(frame.src, `${PREVIEW}/pages/notes/`)

	// × on the shown tab : gone with its frame, its right neighbour takes its place.
	w.document.querySelector('.tab-item[data-kind="page"] .tab-close').click()
	await tick()
	assert.deepEqual([...w.pages.openPages()], ['sources'])
	assert.equal(frame.isConnected, false)
	assert.equal(w.pages.currentPage(), 'sources')
	assert.equal(w.document.querySelector('[data-panel="page:sources"]').hidden, false)
})

test('page tabs : no cap — ten pages, ten tabs, each with its frame', () => {
	const { w, layout } = studio()
	for (let i = 1; i <= 10; i++) layout.openPage(`p${i}`)
	assert.deepEqual([...w.pages.openPages()], ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8', 'p9', 'p10'])
	assert.equal(w.document.querySelectorAll('iframe.page-frame').length, 10)
	assert.equal(w.pages.currentPage(), 'p10')
})

test('header « Pages » : a menu of the pages by title + « Toutes les pages »', async () => {
	const { w, $ } = studio()
	$('pages-toggle').click()
	assert.equal($('pages-pop').hidden, false)
	assert.equal($('pages-toggle').getAttribute('aria-expanded'), 'true')
	await tick()
	const items = [...$('pages-pop').querySelectorAll('[data-page]')]
	assert.deepEqual(
		items.map((b) => b.textContent),
		['Carnet de notes', 'Sources'],
	)
	items[1].click()
	assert.equal($('pages-pop').hidden, true)
	assert.equal($('side-panel').hidden, false)
	assert.equal(w.pages.currentPage(), 'sources')
	assert.equal($('pages-toggle').getAttribute('aria-current'), 'true')
	$('pages-toggle').click()
	$('pages-all').click()
	assert.equal(w.document.querySelector('.tabs [data-tab="pages"]').getAttribute('aria-selected'), 'true')
	assert.equal($('pages-pop').hidden, true)
	// Outside click closes it.
	$('pages-toggle').click()
	$('messages').click()
	assert.equal($('pages-pop').hidden, true)
})

test('folded rail : only « › » and « + », no session list', async () => {
	const { w, layout, $, shown } = studio()
	const list = $('session-list')
	list.innerHTML =
		'<li><button type="button"><span class="initial">CA</span><span class="title">Crée</span></button></li>'
	assert.equal(shown('#session-list'), true, 'unfolded : the list')
	$('rail-collapse').click()
	assert.equal($('app').dataset.rail, 'collapsed')
	assert.equal(shown('#session-list'), false, 'folded : no list')
	assert.equal(shown('#rail-collapse'), true)
	assert.equal(shown('#new-session'), true)
	assert.equal(w.getComputedStyle(w.document.querySelector('#new-session .label')).display, 'none')
	// Folded by the panel too, open or closed.
	$('rail-collapse').click()
	layout.openPanel('gallery')
	assert.equal($('app').dataset.rail, 'collapsed')
	assert.equal(shown('#session-list'), false)
	layout.closePanel()
	assert.equal(shown('#session-list'), true, 'back as it was before the panel')
})

test('every tab has a × (out of the Tab order : Suppr closes the focused tab) ; closing the active one shows its right neighbour, else its left ; the last closes the panel ; middle-click too', async () => {
	const { w, layout, $ } = studio()
	const items = () => [...w.document.querySelectorAll('.tabs .tab-item')]
	const kinds = () => items().map((i) => i.dataset.kind)
	const current = () => w.document.querySelector('.tabs [aria-selected="true"]')?.dataset.tab
	const closeOf = (i) => items()[i].querySelector(':scope > .tab-close')
	assert.deepEqual(kinds(), ['gallery'], 'at start : Galerie alone')
	for (const v of ['files', 'videos', 'terminal', 'pages']) layout.openPanel(v)
	layout.openPanel('terminal')
	assert.deepEqual(
		kinds(),
		['gallery', 'files', 'videos', 'terminal', 'pages', 'terminal'],
		'the menu : a new tab each time',
	)
	assert.deepEqual(
		items().map((i) => i.querySelector('.tab-label').textContent),
		['Galerie', 'work', 'Vidéos', 'Terminal', 'Pages', 'Terminal 2'],
	)
	for (const [i] of items().entries()) {
		const x = closeOf(i)
		assert.equal(x.tagName, 'BUTTON')
		assert.equal(x.tabIndex, -1, 'the row is one Tab stop : Suppr on a tab closes it')
		assert.match(x.getAttribute('aria-label'), /^Fermer l'onglet /)
	}
	assert.equal(closeOf(3).title, 'Fermer (arrête ce terminal)', 'a terminal says its × stops it')
	assert.equal(current(), 'terminal')
	// The last one (active) : its left neighbour.
	closeOf(5).click()
	await tick()
	assert.equal(current(), 'pages')
	// Videos, active, in the middle : its right neighbour.
	w.document.querySelector('.tabs [data-tab="videos"]').click()
	closeOf(2).click()
	await tick()
	assert.deepEqual(kinds(), ['gallery', 'files', 'terminal', 'pages'])
	assert.equal(current(), 'terminal')
	// An inactive one : the active stays.
	closeOf(0).click()
	await tick()
	assert.equal(current(), 'terminal')
	// Middle-click on the tab itself.
	items()[1]
		.querySelector('[role="tab"]')
		.dispatchEvent(new w.MouseEvent('auxclick', { button: 1, bubbles: true }))
	await tick()
	assert.deepEqual(kinds(), ['files', 'pages'])
	closeOf(0).click()
	await tick()
	assert.equal($('side-panel').hidden, false)
	closeOf(0).click()
	await tick()
	assert.deepEqual(kinds(), [])
	assert.equal($('side-panel').hidden, true, 'the last tab gone : the panel closes')
	// The Galerie menu opens it again.
	$('menu').querySelector('[data-open="gallery"]').click()
	assert.equal($('side-panel').hidden, false)
	assert.deepEqual(kinds(), ['gallery'])
})

test('keyboard in the tab row : one Tab stop (the tab shown), ← → Début Fin move along, Entrée shows, Suppr closes', async () => {
	const { w, layout, $ } = studio()
	for (const v of ['files', 'videos', 'terminal']) layout.openPanel(v)
	const tabsEls = () => [...w.document.querySelectorAll('.tabs [role="tab"]')]
	const labels = () => tabsEls().map((b) => b.querySelector('.tab-label').textContent)
	const stops = () =>
		tabsEls()
			.filter((b) => b.tabIndex === 0)
			.map((b) => b.querySelector('.tab-label').textContent)
	assert.deepEqual(labels(), ['Galerie', 'work', 'Vidéos', 'Terminal'])
	assert.deepEqual(stops(), ['Terminal'], 'only the tab shown is in the Tab order')
	const key = (k, target = w.document.activeElement) =>
		target.dispatchEvent(new w.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }))
	tabsEls()[3].focus()
	key('ArrowRight')
	assert.equal(
		w.document.activeElement.querySelector('.tab-label').textContent,
		'Galerie',
		'→ past the last : the first',
	)
	assert.deepEqual(stops(), ['Galerie'], 'the focused tab is the Tab stop')
	assert.equal(
		w.document.querySelector('.tabs [aria-selected="true"] .tab-label').textContent,
		'Terminal',
		'moving the focus shows nothing yet',
	)
	key('End')
	assert.equal(w.document.activeElement.querySelector('.tab-label').textContent, 'Terminal')
	key('ArrowLeft')
	key('ArrowLeft')
	assert.equal(w.document.activeElement.querySelector('.tab-label').textContent, 'work')
	w.document.activeElement.click()
	assert.equal(
		w.document.querySelector('.tabs [aria-selected="true"] .tab-label').textContent,
		'work',
		"Entrée / Espace : the browser's click shows it",
	)
	key('Home')
	assert.equal(w.document.activeElement.querySelector('.tab-label').textContent, 'Galerie')
	key('Delete')
	await tick()
	assert.deepEqual(labels(), ['work', 'Vidéos', 'Terminal'], 'Suppr closes the focused tab')
	assert.equal(w.document.activeElement.querySelector('.tab-label')?.textContent, 'work', 'the focus on the tab shown')
	assert.equal($('side-panel').hidden, false)
	// Suppr on the tab shown : its neighbour is shown and keeps the keyboard.
	key('Delete')
	await tick()
	assert.deepEqual(labels(), ['Vidéos', 'Terminal'])
	assert.equal(w.document.querySelector('.tabs [aria-selected="true"] .tab-label').textContent, 'Vidéos')
	assert.equal(
		w.document.activeElement.querySelector('.tab-label')?.textContent,
		'Vidéos',
		'the focus follows to the tab now shown',
	)
	// Alt+← stays Back's : the row leaves it alone.
	const alt = new w.KeyboardEvent('keydown', { key: 'ArrowLeft', altKey: true, bubbles: true, cancelable: true })
	w.document.activeElement.dispatchEvent(alt)
	assert.equal(alt.defaultPrevented, false)
})

test('keyboard in the tab row and a terminal : Suppr or Entrée onto a terminal keeps the focus on the row ; a mouse click gives it to the terminal', async () => {
	const { w, layout } = studio()
	// xterm.js as far as terminal.js uses it : focus() goes to its helper textarea.
	w.Terminal = class {
		cols = 80
		rows = 24
		resets = 0
		open(box) {
			w.lastTerm = this
			this.input = w.document.createElement('textarea')
			this.input.className = 'xterm-helper-textarea'
			box.append(this.input)
		}
		focus() {
			this.input.focus()
		}
		loadAddon() {}
		onData() {}
		onResize() {}
		reset() {
			this.resets++
		}
		dispose() {}
	}
	w.FitAddon = class {
		fit() {}
	}
	w.ResizeObserver = class {
		observe() {}
	}
	w.requestAnimationFrame = (cb) => setTimeout(cb, 0)
	w.eval(`{\n${source('terminal.js')}\n}`)
	layout.openPanel('terminal')
	await tick()
	const tabOf = (label) =>
		[...w.document.querySelectorAll('.tabs [role="tab"]')].find(
			(b) => b.querySelector('.tab-label').textContent === label,
		)
	const where = () =>
		w.document.activeElement.getAttribute('role') === 'tab'
			? `tab ${w.document.activeElement.querySelector('.tab-label').textContent}`
			: w.document.activeElement.className
	assert.equal(where(), 'xterm-helper-textarea', 'opened from the menu : the terminal takes the keys')
	// Galerie shown, its tab focused, Suppr : the terminal beside it is shown, the focus stays on the row.
	tabOf('Galerie').click()
	tabOf('Galerie').focus()
	tabOf('Galerie').dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Delete', bubbles: true, cancelable: true }))
	await tick()
	await tick()
	assert.equal(w.document.querySelector('.tabs [aria-selected="true"] .tab-label').textContent, 'Terminal')
	assert.equal(where(), 'tab Terminal', 'Suppr onto a terminal : still on the row')
	// Entrée on a tab (a click with no pointer, detail 0) onto a terminal : the same.
	layout.openPanel('files')
	await tick()
	tabOf('Terminal').focus()
	tabOf('Terminal').dispatchEvent(new w.MouseEvent('click', { bubbles: true, detail: 0 }))
	await tick()
	await tick()
	assert.equal(where(), 'tab Terminal', 'Entrée onto a terminal : still on the row')
	// A mouse click (detail 1) on a terminal tab : the terminal takes the keys, as before.
	tabOf('work').click()
	await tick()
	tabOf('Terminal').dispatchEvent(new w.MouseEvent('click', { bubbles: true, detail: 1 }))
	await tick()
	await tick()
	assert.equal(where(), 'xterm-helper-textarea', 'a mouse click : the terminal')
	// « Fermer le terminal » clears the screen (reset) as well as closing the process.
	const term = w.lastTerm
	const before = term.resets
	w.document.getElementById('term-stop').click()
	assert.equal(term.resets, before + 1, '« Fermer le terminal » clears the screen')
})

test('tab row cut : the cut edge says so (tabs.css fades it), none when everything shows', () => {
	const { w, layout } = studio()
	for (const v of ['files', 'videos']) layout.openPanel(v)
	const row = w.document.querySelector('.panel-head .tabs')
	const size = (scrollLeft, clientWidth, scrollWidth) => {
		Object.defineProperty(row, 'scrollLeft', { configurable: true, get: () => scrollLeft })
		Object.defineProperty(row, 'clientWidth', { configurable: true, get: () => clientWidth })
		Object.defineProperty(row, 'scrollWidth', { configurable: true, get: () => scrollWidth })
		row.dispatchEvent(new w.Event('scroll'))
		return row.dataset.cut
	}
	assert.equal(size(0, 400, 400), '', 'all in sight')
	assert.equal(size(0, 400, 900), 'end', 'more at the right')
	assert.equal(size(200, 400, 900), 'start end', 'scrolled into the middle')
	assert.equal(size(500, 400, 900), 'start', 'at the right end')
	const css = readFileSync(new URL('tabs.css', web), 'utf8')
	for (const cut of ['end', 'start', 'start end'])
		assert.match(css, new RegExp(`\\.tabs\\[data-cut="${cut}"\\] \\{ mask-image`), `a fade for « ${cut} »`)
})

test('tab row cut : what still shows of the tab cut at each edge is hidden whole, the fade after it (« lls × » past a fixed fade, then a lone « × » inside a fade as wide as it)', () => {
	const { w, layout } = studio()
	for (const v of ['files', 'videos', 'skills']) layout.openPanel(v)
	const row = w.document.querySelector('.panel-head .tabs')
	const items = [...row.querySelectorAll('.tab-item')]
	assert.ok(items.length >= 3)
	const rect = (left, width) => () => ({ left, right: left + width, width, top: 0, bottom: 28, height: 28 })
	// The row from x 100 to 400 ; tabs 110 px wide from x 40 : the first shows 50 px, the last 30 px.
	row.getBoundingClientRect = rect(100, 300)
	items.forEach((b, i) => (b.getBoundingClientRect = rect(40 + i * 120, 110)))
	const last = items.at(-1)
	last.getBoundingClientRect = rect(370, 110)
	Object.defineProperty(row, 'scrollLeft', { configurable: true, get: () => 60 })
	Object.defineProperty(row, 'clientWidth', { configurable: true, get: () => 300 })
	Object.defineProperty(row, 'scrollWidth', { configurable: true, get: () => 600 })
	row.dispatchEvent(new w.Event('scroll'))
	assert.equal(row.dataset.cut, 'start end')
	assert.equal(row.style.getPropertyValue('--cut-start'), '50px')
	assert.equal(row.style.getPropertyValue('--cut-end'), '30px')
	assert.equal(w.document.getElementById('tabs-count').textContent, '+2')
	const css = readFileSync(new URL('tabs.css', web), 'utf8')
	// Transparent up to the cut tab's end, opaque from --fade at the earliest (the tab shown
	// stays clear of it, scroll-padding) : a cut part as wide as the fade no longer shows.
	const masks = {
		start: 'linear-gradient(to right, transparent var(--cut-start), #000 max(var(--cut-start), var(--fade)))',
		end: 'linear-gradient(to left, transparent var(--cut-end), #000 max(var(--cut-end), var(--fade)))',
		'start end':
			'linear-gradient(to right, transparent var(--cut-start), #000 max(var(--cut-start), var(--fade)), #000 calc(100% - max(var(--cut-end), var(--fade))), transparent calc(100% - var(--cut-end)))',
	}
	for (const [cut, mask] of Object.entries(masks))
		assert.ok(css.includes(`.tabs[data-cut="${cut}"] { mask-image: ${mask}; }`), `the « ${cut} » mask : ${mask}`)
})

test('« + » : the search field focused ; animations recent first then pages, the open ones marked ; ↑ ↓ Enter opens ; Escape closes ; then a new tab of each view', async () => {
	const { w, layout, $ } = studio()
	layout.openPanel('gallery')
	w.tabsUi.openTab('animation', { key: 'titre-nitrites' })
	$('tabs-add').click()
	assert.equal($('tabs-picker').hidden, false)
	assert.equal($('tabs-add').getAttribute('aria-expanded'), 'true')
	assert.equal(w.document.activeElement, $('tabs-search'))
	await tick()
	await tick()
	const labels = () =>
		[...$('tabs-results').querySelectorAll('[data-pick]')].map(
			(b) => b.querySelector('.tab-label').textContent + (b.querySelector('.pick-open') ? ' (ouvert)' : ''),
		)
	assert.deepEqual(labels(), [
		'titre-nitrites (ouvert)',
		'echelle-nitrites',
		'logo-intro',
		'Carnet de notes',
		'Sources',
		'Galerie',
		'Fichiers',
		'Vidéos',
		'Nouveau terminal',
		'Pages',
	])
	$('tabs-search').value = 'NITR'
	$('tabs-search').dispatchEvent(new w.Event('input'))
	assert.deepEqual(labels().slice(0, 2), ['titre-nitrites (ouvert)', 'echelle-nitrites'], 'case and accents ignored')
	const key = (k) =>
		$('tabs-search').dispatchEvent(new w.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }))
	key('ArrowDown')
	assert.equal($('tabs-results').querySelector('[aria-selected="true"]').dataset.key, 'echelle-nitrites')
	key('Enter')
	assert.equal($('tabs-picker').hidden, true)
	assert.deepEqual([...w.tabsOf('animation').map((t) => t.key)], ['titre-nitrites', 'echelle-nitrites'])
	assert.equal(w.activeTab().key, 'echelle-nitrites')
	// Escape closes it, the focus back on « + ».
	$('tabs-add').click()
	w.document.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
	assert.equal($('tabs-picker').hidden, true)
	assert.equal(w.document.activeElement, $('tabs-add'))
	// « Nouveau terminal », twice : two tabs.
	for (let i = 0; i < 2; i++) {
		$('tabs-add').click()
		$('tabs-results').querySelector('[data-pick="terminal"]').click()
	}
	assert.deepEqual([...w.tabsOf('terminal').map((t) => t.title)], ['Terminal', 'Terminal 2'])
	// A page from the picker : its tab, named by its title.
	$('tabs-add').click()
	await tick()
	await tick()
	$('tabs-results').querySelector('[data-pick="page"][data-key="notes"]').click()
	assert.equal(w.activeTab().key, 'notes')
	await until(() => w.activeTab().title === 'Carnet de notes')
})

test('« ⌄ » : every open tab, the active one marked, each with its × ; a click shows it', async () => {
	const { w, layout, $ } = studio()
	layout.openPanel('terminal')
	layout.openPanel('files')
	$('tabs-all').click()
	const list = $('tabs-list')
	assert.equal(list.hidden, false)
	assert.equal($('tabs-list-head').textContent, 'Onglets ouverts (3)')
	const rows = () => [...list.querySelectorAll('.tabs-list-open')]
	assert.deepEqual(
		rows().map((b) => b.textContent),
		['Galerie', 'Terminal', 'Fichiers · work'],
	)
	assert.equal(rows()[2].getAttribute('aria-current'), 'true')
	list.querySelectorAll('.tab-close')[1].click()
	await tick()
	assert.deepEqual(
		rows().map((b) => b.textContent),
		['Galerie', 'Fichiers · work'],
		'closed from the list, which stays open',
	)
	rows()[0].click()
	assert.equal(list.hidden, true)
	assert.equal(w.activeTab().kind, 'gallery')
})

test("a reload : the open tabs and the active one come back (this browser's localStorage) ; nothing saved, Galerie alone", async () => {
	const first = studio()
	assert.deepEqual(first.w.tabsOf('gallery').length, 1)
	first.layout.openPanel('files')
	first.w.tabsUi.openTab('animation', { key: 'logo-intro' })
	first.layout.openPanel('terminal')
	first.w.tabsUi.selectTab(first.w.tabsOf('animation')[0].id)
	const saved = first.w.localStorage.getItem('anim-studio.tabs')
	const again = studio({ stored: { 'anim-studio.tabs': saved } })
	const items = [...again.w.document.querySelectorAll('.tabs .tab-item')]
	assert.deepEqual(
		items.map((i) => i.dataset.kind),
		['gallery', 'files', 'animation', 'terminal'],
	)
	assert.equal(again.w.activeTab().key, 'logo-intro')
	assert.equal(items[2].querySelector('[role="tab"]').getAttribute('aria-selected'), 'true')
})
