// Paramètres (web/settings.js), run in jsdom against the real index.html with
// the page's own shortcuts.js and app.js : the token window is its Token tab
// (opened on load without a token, and by the badge), Raccourcis re-assigns a
// key, refuses one already held naming the other action, puts a line or all
// back to the defaults ; Notifications holds the switch the Exports popover
// points to ; « , » and « ? » open it.

import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import { markdown, parseMessage } from '../../web/messages.js'
import { SHORTCUTS } from '../../web/shortcuts.js'

const web = new URL('../../web/', import.meta.url)
const html = readFileSync(new URL('index.html', web), 'utf8')
const source = (file) =>
	readFileSync(new URL(file, web), 'utf8')
		.replace(/^import\b[^'"]*['"][^'"]*['"]/gm, '')
		.replace(/^export /gm, '')
const windows = []
after(() => {
	for (const w of windows) w.close()
})
const tick = () => new Promise((r) => setTimeout(r, 10))

/** The page : shortcuts.js, settings.js, and app.js with `token` as /api/token's answer. */
async function page({ token = { state: 'absent' }, withApp = true } = {}) {
	const dom = new JSDOM(html, { url: 'http://127.0.0.1:26300/', runScripts: 'outside-only' })
	const w = dom.window
	windows.push(w)
	// jsdom has no showModal / close : the attribute, and the close event.
	w.HTMLDialogElement.prototype.close = function () {
		if (!this.hasAttribute('open')) return
		this.removeAttribute('open')
		this.dispatchEvent(new w.Event('close'))
	}
	w.fetch = (path) =>
		path === '/api/token' ? Promise.resolve({ ok: true, json: async () => token }) : new Promise(() => {})
	w.WebSocket = class {
		static OPEN = 1
		readyState = 0
		addEventListener() {}
	}
	Object.assign(
		w,
		w.eval(`(() => {${source('shortcuts.js')}\nreturn { shortcuts, SHORTCUTS, SCOPES, keyOf, keyLabel } })()`),
	)
	Object.assign(w, w.eval(`(() => {${source('settings.js')}\nreturn { openSettings } })()`))
	if (withApp) {
		w.parseMessage = parseMessage
		w.markdown = markdown
		w.resultCard = () => w.document.createElement('div')
		Object.assign(w, { setSessions() {}, setCurrent() {}, refreshProjects() {} })
		for (const file of ['copy.js', 'app.js']) w.eval(source(file))
	}
	await tick()
	const $ = (id) => w.document.getElementById(id)
	const dialog = $('settings')
	const tab = () => dialog.querySelector('[role="tab"][aria-selected="true"]').dataset.tab
	const shownPanel = () =>
		[...dialog.querySelectorAll('[role="tabpanel"]')].filter((p) => !p.hidden).map((p) => p.dataset.tab)
	const row = (id) => dialog.querySelector(`#shortcut-rows tr[data-id="${id}"]`)
	const keyButton = (id) => row(id).querySelector('.shortcut-key')
	const press = (target, key, init = {}) => {
		const e = new w.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
		target.dispatchEvent(e)
		return e.defaultPrevented
	}
	return { w, $, dialog, tab, shownPanel, row, keyButton, press }
}

test('token : no token on load opens Paramètres › Token ; « Plus tard » closes ; the badge reopens it on Token', async () => {
	const p = await page()
	assert.equal(p.dialog.open, true)
	assert.equal(p.tab(), 'token')
	assert.deepEqual(p.shownPanel(), ['token'])
	assert.equal(p.$('settings-title').textContent, 'Paramètres')
	assert.equal(p.$('token-badge').textContent, 'Pas de token', 'the badge stays in the header')
	p.$('token-later').click()
	assert.equal(p.dialog.open, false)
	p.dialog.querySelector('[data-tab="shortcuts"][role="tab"]').click()
	p.$('token-badge').click()
	assert.equal(p.dialog.open, true)
	assert.equal(p.tab(), 'token', 'the badge always shows the token')
	assert.equal(p.w.document.activeElement, p.$('token-input'))
})

test('token : a valid token does not open it on load', async () => {
	const p = await page({ token: { state: 'valid', createdAt: new Date().toISOString() } })
	assert.equal(p.dialog.open, false)
})

test('header : Aide and Paramètres as icons with their name ; both in the narrow menu ; no « Lancer / mettre à jour » in the menu', async () => {
	const p = await page({ withApp: false })
	const d = p.w.document
	assert.equal(d.getElementById('launch-open'), null)
	assert.ok(![...d.querySelectorAll('#menu > *')].some((b) => b.textContent.includes('Lancer')))
	const wide = [...d.querySelectorAll('header.top > .wide-only')]
	assert.deepEqual(
		wide.map((b) => b.getAttribute('aria-label')),
		['Aide', 'Paramètres'],
	)
	for (const b of wide) {
		assert.equal(b.title, b.getAttribute('aria-label'), 'tooltip')
		assert.ok(b.querySelector('svg'), 'an icon')
		assert.equal(b.textContent.trim(), '', 'no visible word')
	}
	// Beside Exports, before the token badge.
	const order = [...d.querySelector('header.top').children].map((c) => c.id || c.getAttribute('aria-label'))
	assert.ok(
		order.indexOf('exports') < order.indexOf('Aide') && order.indexOf('Paramètres') < order.indexOf('token-badge'),
		order.join(' '),
	)
	const narrow = [...d.querySelectorAll('#menu > .only-narrow')].map((b) => b.textContent.trim())
	assert.deepEqual(narrow, ['Aide', 'Paramètres'])
	d.querySelector('#menu [data-open-settings]').click()
	assert.equal(p.dialog.open, true)
	assert.equal(p.tab(), 'token')
})

test('notifications : the switch lives in Paramètres › Notifications ; the Exports popover links to it', async () => {
	const p = await page({ withApp: false })
	assert.equal(p.$('notify-switch').closest('[role="tabpanel"]').dataset.tab, 'notify')
	assert.equal(p.$('exports-pop').querySelector('#notify-switch'), null)
	p.$('exports-pop').hidden = false
	p.$('exports-close').addEventListener('click', () => (p.$('exports-pop').hidden = true))
	p.$('exports-notify').click()
	assert.equal(p.$('exports-pop').hidden, true)
	assert.equal(p.dialog.open, true)
	assert.equal(p.tab(), 'notify')
	assert.deepEqual(p.shownPanel(), ['notify'])
})

test('raccourcis : every action listed with its key and scope ; history keys read-only', async () => {
	const p = await page({ withApp: false })
	const rows = [...p.dialog.querySelectorAll('#shortcut-rows tr')]
	assert.deepEqual(
		rows.map((r) => r.dataset.id),
		SHORTCUTS.map((s) => s.id),
	)
	assert.equal(p.keyButton('search').textContent, '/')
	assert.equal(p.keyButton('second-next').textContent, 'Maj + →')
	assert.equal(p.row('play-pause').children[2].textContent, 'Aperçu ouvert')
	assert.equal(p.row('back').querySelector('button'), null, 'Précédent cannot be changed here')
	assert.equal(p.row('back').textContent.includes('Alt + ←'), true)
	assert.equal(p.row('gallery').querySelector('.shortcut-default').disabled, true, 'already the default')
})

test('raccourcis : click, press the new key : taken, stored, shown ; « Par défaut » puts it back', async () => {
	const p = await page({ withApp: false })
	p.w.openSettings('shortcuts')
	p.keyButton('gallery').click()
	assert.equal(p.keyButton('gallery').getAttribute('aria-pressed'), 'true')
	assert.match(p.keyButton('gallery').textContent, /Appuie sur une touche/)
	assert.equal(p.press(p.keyButton('gallery'), 'Shift', { shiftKey: true }), true, 'a modifier alone waits on')
	assert.equal(p.keyButton('gallery').getAttribute('aria-pressed'), 'true')
	p.press(p.keyButton('gallery'), '©', { altKey: true, code: 'KeyG' })
	assert.equal(p.keyButton('gallery').textContent, 'Alt + G')
	assert.equal(p.keyButton('gallery').getAttribute('aria-pressed'), 'false')
	assert.deepEqual(JSON.parse(p.w.localStorage.getItem('anim-studio.shortcuts')), { gallery: 'Alt+G' })
	assert.equal(p.w.shortcuts.keyFor('gallery'), 'Alt+G', 'the dispatcher uses it at once')
	const reset = p.row('gallery').querySelector('.shortcut-default')
	assert.equal(reset.disabled, false)
	reset.click()
	assert.equal(p.keyButton('gallery').textContent, 'G')
	assert.equal(p.w.localStorage.getItem('anim-studio.shortcuts'), '{}')
})

test('raccourcis : a key already held is refused, naming the action that holds it ; « Échanger » swaps the two', async () => {
	const p = await page({ withApp: false })
	p.w.openSettings('shortcuts')
	p.keyButton('files').click()
	p.press(p.keyButton('files'), 'g')
	assert.equal(p.$('shortcut-msg').hidden, false)
	assert.equal(
		p.$('shortcut-msg').textContent,
		'G est déjà pris par « Galerie ». Choisis une autre touche, ou échange : « Galerie » prendra F. Échanger',
	)
	assert.equal(p.$('shortcut-msg').getAttribute('role'), 'alert')
	assert.equal(p.keyButton('files').textContent, 'F', 'unchanged')
	p.$('shortcut-msg').querySelector('button.shortcut-swap').click()
	assert.equal(p.keyButton('files').textContent, 'G', 'Échanger : Fichiers on G')
	assert.equal(p.keyButton('gallery').textContent, 'F', 'and Galerie on F')
	assert.equal(p.$('shortcut-msg').hidden, true)
	assert.equal(p.w.document.activeElement, p.keyButton('files'))
	p.w.document.getElementById('shortcut-reset-all').click()
	// The history's fixed keys are held too.
	p.keyButton('files').click()
	assert.equal(p.$('shortcut-msg').hidden, true, 'a new try clears the message')
	p.press(p.keyButton('files'), 'ArrowLeft', { altKey: true })
	assert.equal(
		p.$('shortcut-msg').textContent,
		'Alt + ← est réservé à « Précédent » (la navigation du navigateur) : choisis une autre touche.',
		'a history key : no swap, and nothing to change first',
	)
	assert.equal(p.$('shortcut-msg').querySelector('button'), null)
})

test('raccourcis : Échap cancels the wait, the dialog stays ; « Tout remettre par défaut »', async () => {
	const p = await page({ withApp: false })
	p.w.openSettings('shortcuts')
	p.keyButton('videos').click()
	p.press(p.keyButton('videos'), 'Escape')
	assert.equal(p.keyButton('videos').getAttribute('aria-pressed'), 'false')
	assert.equal(p.keyButton('videos').textContent, 'V')
	assert.equal(p.dialog.open, true)
	for (const [id, key] of [
		['videos', 'B'],
		['pages', 'J'],
	]) {
		p.keyButton(id).click()
		p.press(p.keyButton(id), key.toLowerCase())
	}
	assert.equal(p.keyButton('pages').textContent, 'J')
	p.$('shortcut-reset-all').click()
	assert.equal(p.keyButton('videos').textContent, 'V')
	assert.equal(p.keyButton('pages').textContent, 'P')
	assert.equal(p.w.localStorage.getItem('anim-studio.shortcuts'), '{}')
})

test('keys : « , » opens Paramètres, « ? » its Raccourcis ; ← → move between tabs', async () => {
	const p = await page({ withApp: false })
	const body = p.w.document.body
	assert.equal(p.press(body, ','), true)
	assert.equal(p.dialog.open, true)
	assert.equal(p.tab(), 'token')
	p.dialog.close()
	assert.equal(p.press(body, '?', { shiftKey: true }), true)
	assert.equal(p.tab(), 'shortcuts')
	const list = p.dialog.querySelector('[role="tablist"]')
	p.press(list, 'ArrowRight')
	assert.equal(p.tab(), 'notify')
	p.press(list, 'ArrowRight')
	assert.equal(p.tab(), 'storage')
	p.press(list, 'ArrowRight')
	assert.equal(p.tab(), 'token')
	p.press(list, 'ArrowLeft')
	assert.equal(p.tab(), 'storage')
})
