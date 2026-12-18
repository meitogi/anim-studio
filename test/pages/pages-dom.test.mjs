// The studio side of pages, run in jsdom with the page's own layout.js and
// pages.js : the « Page prête » card opens the page beside the chat. The
// page's messages to the studio : test/page-bridge.test.mjs.

import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import { loadTabs } from '../tabs-dom.mjs'
import { markdown, parseMessage } from '../../web/messages.js'

const web = new URL('../../web/', import.meta.url)
const PREVIEW = 'http://127.0.0.1:26301'
const windows = []
after(() => {
	for (const w of windows) w.close()
})

/** A module's source as a function body returning `names` (imports dropped). */
const module = (file, names) =>
	`(() => {${readFileSync(new URL(file, web), 'utf8')
		.replace(/^import\b[^'"]*['"][^'"]*['"]/gm, '')
		.replace(/^export /gm, '')}\nreturn { ${names} } })()`

function studio() {
	const dom = new JSDOM(readFileSync(new URL('index.html', web), 'utf8'), {
		url: 'http://127.0.0.1:26300/',
		runScripts: 'outside-only',
	})
	const w = dom.window
	windows.push(w)
	w.fetch = (path) =>
		path === '/api/pages'
			? Promise.resolve({ ok: true, json: async () => [{ name: 'notes', title: 'Carnet', mtime: 1_765_000_000_000 }] })
			: new Promise(() => {})
	// preview.js's members that layout.js uses, nothing more.
	w.preview = {
		PREVIEW,
		state: () => ({ name: null }),
		open: () => {},
		animationUrl: (name) => `${PREVIEW}/animations/${name}/`,
	}
	w.PREVIEW = PREVIEW
	w.matchMedia = () => ({ matches: false })
	w.formatLabel = () => ''
	w.titleOf = (name) => name
	// app.js switches the panel's tabs ; its socket stays closed here.
	w.WebSocket = class {
		static OPEN = 1
		readyState = 0
		addEventListener() {}
	}
	w.parseMessage = parseMessage
	w.markdown = markdown
	w.resultCard = () => w.document.createElement('div')
	const source = (file) =>
		readFileSync(new URL(file, web), 'utf8')
			.replace(/^import\b[^'"]*['"][^'"]*['"]/gm, '')
			.replace(/^export /gm, '')
	for (const file of ['copy.js', 'app.js']) w.eval(source(file))
	// `frame` is a live binding in the browser : the getter keeps it live here.
	loadTabs(w)
	w.pages = w.eval(module('pages.js', 'get frame() { return frame }, currentPage, openPage, pageUrl, refresh, titleOf'))
	const layout = w.eval(module('layout.js', 'resultCard, openPage'))
	return { w, layout }
}

test('« Page prête » card : no live thumbnail, opens the page in its own tab of the side panel', async () => {
	const { w, layout } = studio()
	const card = layout.resultCard({ type: 'page', title: 'Carnet', name: 'notes' })
	w.document.getElementById('messages').append(card)
	assert.equal(card.querySelector('iframe'), null, 'a page never runs as a thumbnail')
	assert.equal(card.querySelector('.thumb').textContent, 'PAGE')
	assert.equal(card.querySelector('.info').textContent, 'pages/notes/')
	const button = card.querySelector('button[data-page="notes"]')
	await new Promise((r) => setTimeout(r, 0))
	assert.equal(button.textContent, 'Ouvrir à côté ›')
	button.click()
	const frame = w.document.querySelector('iframe.page-frame[data-page="notes"]')
	assert.equal(w.document.getElementById('side-panel').hidden, false)
	assert.equal(w.document.querySelector('.tabs [data-tab="page:notes"]').getAttribute('aria-selected'), 'true')
	assert.equal(frame.parentElement.hidden, false)
	assert.equal(frame.src, `${PREVIEW}/pages/notes/`)
	assert.equal(frame.getAttribute('sandbox'), 'allow-scripts allow-same-origin allow-forms allow-downloads')
	assert.equal(button.textContent, 'Ouvert à côté')
	w.document.querySelector('.tab-item[data-kind="page"] .tab-close').click()
	await new Promise((r) => setTimeout(r, 0))
	assert.equal(frame.isConnected, false)
	assert.equal(button.textContent, 'Ouvrir à côté ›')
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
