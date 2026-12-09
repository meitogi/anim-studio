// The studio side of pages, run in jsdom with the page's own layout.js and
// pages.js : the « Page prête » card opens the page beside the chat, and the
// page's two messages (open an animation, put text in the composer) are
// accepted from that frame only, on the preview origin.

import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import { markdown, parseMessage } from '../web/messages.js'

const web = new URL('../web/', import.meta.url)
const PREVIEW = 'http://127.0.0.1:26301'
const windows = []
after(() => {
	for (const w of windows) w.close()
})

/** A module's source as a function body returning `names` (imports dropped). */
const module = (file, names) => `(() => {${readFileSync(new URL(file, web), 'utf8').replace(/^import .*$/gm, '').replace(/^export /gm, '')}\nreturn { ${names} } })()`

function studio() {
	const dom = new JSDOM(readFileSync(new URL('index.html', web), 'utf8'), { url: 'http://127.0.0.1:26300/', runScripts: 'outside-only' })
	const w = dom.window
	windows.push(w)
	w.fetch = path => (path === '/api/pages' ? Promise.resolve({ ok: true, json: async () => [{ name: 'notes', title: 'Carnet', mtime: 1_765_000_000_000 }] }) : new Promise(() => {}))
	const opened = []
	// preview.js's members that layout.js uses, nothing more.
	w.preview = { PREVIEW, state: () => ({ name: null }), open: name => opened.push(name), animationUrl: name => `${PREVIEW}/animations/${name}/` }
	w.PREVIEW = PREVIEW
	w.matchMedia = () => ({ matches: false })
	w.formatLabel = () => ''
	// app.js switches the panel's tabs ; its socket stays closed here.
	w.WebSocket = class {
		static OPEN = 1
		readyState = 0
		addEventListener() {}
	}
	w.parseMessage = parseMessage
	w.markdown = markdown
	w.resultCard = () => w.document.createElement('div')
	const source = file => readFileSync(new URL(file, web), 'utf8').replace(/^import .*$/gm, '').replace(/^export /gm, '')
	for (const file of ['copy.js', 'app.js']) w.eval(source(file))
	// `frame` is a live binding in the browser : the getter keeps it live here.
	w.pages = w.eval(module('pages.js', 'get frame() { return frame }, currentPage, openPage, pageUrl, refresh'))
	const layout = w.eval(module('layout.js', 'resultCard, openPage'))
	const composed = []
	w.document.addEventListener('anim:compose', e => composed.push(e.detail.text))
	return { w, layout, opened, composed }
}

const post = (w, data, origin, source) => w.dispatchEvent(new w.MessageEvent('message', { data, origin, source }))

test('« Page prête » card : no live thumbnail, opens the page in its own tab of the side panel', async () => {
	const { w, layout } = studio()
	const card = layout.resultCard({ type: 'page', title: 'Carnet', name: 'notes' })
	w.document.getElementById('messages').append(card)
	assert.equal(card.querySelector('iframe'), null, 'a page never runs as a thumbnail')
	assert.equal(card.querySelector('.thumb').textContent, 'PAGE')
	assert.equal(card.querySelector('.info').textContent, 'pages/notes/')
	const button = card.querySelector('button[data-page="notes"]')
	await new Promise(r => setTimeout(r, 0))
	assert.equal(button.textContent, 'Ouvrir à côté ›')
	button.click()
	const frame = w.document.querySelector('iframe.page-frame[data-page="notes"]')
	assert.equal(w.document.getElementById('side-panel').hidden, false)
	assert.equal(w.document.querySelector('.tabs [data-tab="page:notes"]').getAttribute('aria-selected'), 'true')
	assert.equal(frame.parentElement.hidden, false)
	assert.equal(frame.src, `${PREVIEW}/pages/notes/`)
	assert.equal(frame.getAttribute('sandbox'), 'allow-scripts allow-same-origin allow-forms allow-downloads')
	assert.equal(button.textContent, 'Ouvert à côté')
	w.document.querySelector('.page-tab .tab-close').click()
	assert.equal(frame.isConnected, false)
	assert.equal(button.textContent, 'Ouvrir à côté ›')
})

test('page messages : accepted from the page frame on the preview origin only, checked, never sent', () => {
	const { w, layout, opened, composed } = studio()
	layout.openPage('notes')
	const frame = w.document.querySelector('iframe.page-frame[data-page="notes"]').contentWindow
	post(w, { type: 'pages:insert', text: 'Refais la séquence 3' }, PREVIEW, frame)
	post(w, { type: 'pages:open-animation', name: 'nitrites-titre' }, PREVIEW, frame)
	assert.deepEqual(composed, ['Refais la séquence 3'])
	assert.deepEqual(opened, ['nitrites-titre'])

	const other = w.document.getElementById('preview-frame').contentWindow
	for (const [label, data, origin, source] of [
		['the studio origin', { type: 'pages:insert', text: 'a' }, 'http://127.0.0.1:26300', frame],
		['a site', { type: 'pages:insert', text: 'b' }, 'https://example.com', frame],
		['another frame (an animation)', { type: 'pages:insert', text: 'c' }, PREVIEW, other],
		['no source', { type: 'pages:open-animation', name: 'x' }, PREVIEW, null],
		['a name leaving its folder', { type: 'pages:open-animation', name: '../CLAUDE.md' }, PREVIEW, frame],
		['the name ..', { type: 'pages:open-animation', name: '..' }, PREVIEW, frame],
		['too long a text', { type: 'pages:insert', text: 'x'.repeat(20001) }, PREVIEW, frame],
		['not a string', { type: 'pages:insert', text: { a: 1 } }, PREVIEW, frame],
	]) {
		post(w, data, origin, source)
		assert.deepEqual(composed, ['Refais la séquence 3'], label)
		assert.deepEqual(opened, ['nitrites-titre'], label)
	}
	assert.equal(w.document.getElementById('prompt').value, 'Refais la séquence 3', 'in the message box (app.js compose)')
	assert.equal(w.document.getElementById('messages').children.length, 0, 'not sent : the person sends it')
})

test('Pages tab : the list from /api/pages, a click opens the page', async () => {
	const { w } = studio()
	await w.pages.refresh()
	const items = [...w.document.querySelectorAll('#pages-list .page-item')]
	assert.equal(items.length, 1)
	assert.match(items[0].textContent, /Carnet/)
	assert.match(items[0].textContent, /pages\/notes\//)
	items[0].click()
	assert.equal(w.pages.currentPage(), 'notes')
	assert.equal(w.document.querySelector('.tabs [data-tab="page:notes"]').textContent, 'Carnet')
	assert.equal(w.document.getElementById('pages-list').hidden, false, 'the list stays : the page has its own tab')
})
