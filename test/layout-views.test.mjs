// The panel's views, run in jsdom with the page's own app.js, pages.js and
// layout.js and its stylesheets (jsdom's window is 1024 px wide, so the wide
// rules apply) : « En grand » (state, remembered, hidden on a narrow window),
// each page in its own tab (one tab per page, close, at most 8, no reload on
// switching), and the folded rail that shows no session.

import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import { markdown, parseMessage } from '../web/messages.js'

const web = new URL('../web/', import.meta.url)
const PREVIEW = 'http://127.0.0.1:26301'
const PAGES = [
	{ name: 'notes', title: 'Carnet de notes', mtime: 1_765_000_000_000 },
	{ name: 'sources', title: 'Sources', mtime: 1_765_000_000_000 },
]
const windows = []
after(() => {
	for (const w of windows) w.close()
})

const source = file => readFileSync(new URL(file, web), 'utf8').replace(/^import .*$/gm, '').replace(/^export /gm, '')
/** A module's source as a function body returning `names` (imports dropped). */
const module = (file, names) => `(() => {${source(file)}\nreturn { ${names} } })()`

/** The studio page ; `stored` is put in localStorage before layout.js runs. */
function studio({ narrow = false, stored = {} } = {}) {
	const html = readFileSync(new URL('index.html', web), 'utf8')
	const css = ['style.css', 'layout.css', 'pages.css'].map(f => readFileSync(new URL(f, web), 'utf8')).join('\n')
	const dom = new JSDOM(html.replace('</head>', `<style>${css}</style></head>`), { url: 'http://127.0.0.1:26300/', runScripts: 'outside-only' })
	const w = dom.window
	windows.push(w)
	for (const k in stored) w.localStorage.setItem(k, stored[k])
	w.fetch = path => (path === '/api/pages' ? Promise.resolve({ ok: true, json: async () => PAGES }) : new Promise(() => {}))
	w.preview = { PREVIEW, state: () => ({ name: null }), open() {}, animationUrl: name => `${PREVIEW}/animations/${name}/` }
	w.PREVIEW = PREVIEW
	w.matchMedia = () => ({ matches: narrow })
	w.formatLabel = () => ''
	w.WebSocket = class {
		static OPEN = 1
		readyState = 0
		addEventListener() {}
	}
	w.parseMessage = parseMessage
	w.markdown = markdown
	w.resultCard = () => w.document.createElement('div')
	for (const file of ['copy.js', 'app.js']) w.eval(source(file))
	w.pages = w.eval(module('pages.js', 'get frame() { return frame }, currentPage, openPages, openPage, closePage, pageUrl, refresh'))
	const layout = w.eval(module('layout.js', 'openPanel, closePanel, openPage'))
	const $ = id => w.document.getElementById(id)
	const shown = sel => w.getComputedStyle(w.document.querySelector(sel)).display !== 'none'
	return { w, layout, $, shown }
}

const tick = () => new Promise(r => setTimeout(r, 0))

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
	assert.deepEqual(tabs().map(t => t.textContent), ['Carnet de notes', 'Sources'], 'opened twice = one tab')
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

	// × on the shown tab : gone, the list takes its place.
	w.document.querySelector('.page-tab .tab-close').click()
	assert.deepEqual([...w.pages.openPages()], ['sources'])
	assert.equal(frame.isConnected, false)
	assert.equal(w.document.querySelector('.tabs [data-tab="pages"]').getAttribute('aria-selected'), 'true')
	assert.equal(w.document.querySelector('[data-panel="pages"]').hidden, false)
})

test('page tabs : beyond 8, the oldest closes', () => {
	const { w, layout } = studio()
	for (let i = 1; i <= 10; i++) layout.openPage(`p${i}`)
	assert.deepEqual([...w.pages.openPages()], ['p3', 'p4', 'p5', 'p6', 'p7', 'p8', 'p9', 'p10'])
	assert.equal(w.document.querySelectorAll('iframe.page-frame').length, 8)
	assert.equal(w.pages.currentPage(), 'p10')
})

test('header « Pages » : a menu of the pages by title + « Toutes les pages »', async () => {
	const { w, $ } = studio()
	$('pages-toggle').click()
	assert.equal($('pages-pop').hidden, false)
	assert.equal($('pages-toggle').getAttribute('aria-expanded'), 'true')
	await tick()
	const items = [...$('pages-pop').querySelectorAll('[data-page]')]
	assert.deepEqual(items.map(b => b.textContent), ['Carnet de notes', 'Sources'])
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
	list.innerHTML = '<li><button type="button"><span class="initial">CA</span><span class="title">Crée</span></button></li>'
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

test('Fichiers, Vidéos, Terminal, Pages : a × reachable by Tab closes the tab back to the view before, else Galerie ; middle-click too ; Aperçu and Galerie have none', () => {
	const { w, layout, $, shown } = studio()
	const tabOf = v => w.document.querySelector(`.tabs [data-tab="${v}"]`)
	const closeOf = v => tabOf(v).parentElement.querySelector(':scope > .tab-close')
	const current = () => w.document.querySelector('.tabs [aria-selected="true"]').dataset.tab
	for (const v of ['preview', 'gallery']) assert.equal(closeOf(v), null, `${v} has no ×`)
	for (const v of ['files', 'videos', 'terminal', 'pages']) {
		const x = closeOf(v)
		assert.ok(x, `${v} has a ×`)
		assert.equal(x.tagName, 'BUTTON')
		assert.equal(x.tabIndex, 0, 'in the Tab order')
		assert.match(x.getAttribute('aria-label'), /^Fermer l'onglet /)
		assert.equal(shown(`.tabs [data-close-tab="${v}"]`), false, 'hidden with its tab')
		// From Aperçu : the × goes back to Aperçu, and the tab goes away.
		layout.openPanel('preview')
		layout.openPanel(v)
		assert.equal(shown(`.tabs [data-close-tab="${v}"]`), true, 'shown with its tab')
		x.click()
		assert.equal(current(), 'preview', `${v} × back to Aperçu`)
		assert.equal(tabOf(v).hidden, true, `${v} tab gone`)
		assert.equal(shown(`.tabs [data-close-tab="${v}"]`), false)
	}
	assert.equal(closeOf('terminal').title, 'Fermer (le terminal continue)')
	// Opened straight from a closed panel : back to Galerie.
	layout.closePanel()
	layout.openPanel('terminal')
	layout.closePanel()
	layout.openPanel('files')
	closeOf('files').click()
	assert.equal(current(), 'terminal', 'the view shown before, even across a closed panel')
	closeOf('terminal').click()
	assert.equal(current(), 'gallery', 'nothing else before : Galerie')
	// Middle-click on the tab itself.
	layout.openPanel('videos')
	tabOf('videos').dispatchEvent(new w.MouseEvent('auxclick', { button: 1, bubbles: true }))
	assert.equal(current(), 'gallery')
	assert.equal(tabOf('videos').hidden, true)
	// A middle-click on Galerie does nothing.
	tabOf('gallery').dispatchEvent(new w.MouseEvent('auxclick', { button: 1, bubbles: true }))
	assert.equal(current(), 'gallery')
	assert.equal($('side-panel').hidden, false)
})
