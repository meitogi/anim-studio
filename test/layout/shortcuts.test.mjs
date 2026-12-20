// The shortcut registry (web/shortcuts.js) : keys read from events, the
// defaults, re-assigning with conflicts refused, « Par défaut », storage ; and
// its dispatcher, run in jsdom against the real index.html : a key runs its
// action, not while typing in a field (unless the action says so), not on a
// dialog, and Aperçu's keys only while Aperçu shows.

import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import { SHORTCUTS, createShortcuts, keyOf, keyLabel } from '../../web/shortcuts.js'
import { loadTabs } from '../tabs-dom.mjs'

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

/** A storage standing in for localStorage. */
function memory(initial = {}) {
	const data = { ...initial }
	return { data, getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => (data[k] = String(v)) }
}

test('keyOf : modifiers first, Shift only for letters and named keys, Alt reads the physical key', () => {
	assert.equal(keyOf({ key: 'n' }), 'N')
	assert.equal(keyOf({ key: 'E', shiftKey: true }), 'Shift+E')
	assert.equal(keyOf({ key: ' ' }), 'Space')
	assert.equal(keyOf({ key: '?', shiftKey: true }), '?', 'a symbol already says Shift')
	assert.equal(keyOf({ key: '/', shiftKey: true }), '/')
	assert.equal(keyOf({ key: 'ArrowLeft', shiftKey: true }), 'Shift+ArrowLeft')
	assert.equal(keyOf({ key: 'ArrowLeft', altKey: true }), 'Alt+ArrowLeft')
	assert.equal(keyOf({ key: '˜', code: 'KeyN', altKey: true }), 'Alt+N', 'Alt+N on a Mac')
	assert.equal(keyOf({ key: 'k', ctrlKey: true }), 'Ctrl+K')
	assert.equal(keyOf({ key: 'Shift', shiftKey: true }), '', 'a modifier alone is no key')
	assert.equal(keyLabel('Shift+ArrowLeft'), 'Maj + ←')
	assert.equal(keyLabel('Space'), 'Espace')
})

test('defaults : every action once, a French label, a known scope, no key twice', () => {
	const seen = {}
	for (const s of SHORTCUTS) {
		assert.ok(s.label && /^[A-ZÉ0-9]/.test(s.label), s.id)
		assert.ok(['page', 'preview', 'stage'].includes(s.scope), s.id)
		assert.equal(seen[s.key], undefined, `${s.key} : ${seen[s.key]} and ${s.id}`)
		seen[s.key] = s.id
	}
	const ids = SHORTCUTS.map((s) => s.id)
	for (const id of [
		'new-session',
		'focus-prompt',
		'gallery',
		'files',
		'videos',
		'pages',
		'panel-wide',
		'panel-close',
		'search',
		'play-pause',
		'replay',
		'frame-prev',
		'frame-next',
		'second-prev',
		'second-next',
		'export',
		'settings',
		'shortcuts',
		'help',
		'back',
		'forward',
	]) {
		assert.ok(ids.includes(id), id)
	}
	const key = (id) => SHORTCUTS.find((s) => s.id === id).key
	assert.equal(key('search'), '/')
	assert.equal(key('shortcuts'), '?')
	assert.equal(key('play-pause'), 'Space')
	assert.equal(key('frame-next'), 'ArrowRight')
	assert.equal(key('second-next'), 'Shift+ArrowRight')
	assert.ok(SHORTCUTS.find((s) => s.id === 'back').fixed)
})

test('assign : a free key is taken and stored ; a held one refused with its holder ; fixed ones never change', () => {
	const storage = memory()
	const r = createShortcuts({ storage })
	assert.deepEqual(r.assign('gallery', 'Alt+G'), { ok: true })
	assert.equal(r.keyFor('gallery'), 'Alt+G')
	assert.deepEqual(JSON.parse(storage.data['anim-studio.shortcuts']), { gallery: 'Alt+G' })
	const refused = r.assign('files', 'Alt+G')
	assert.equal(refused.ok, false)
	assert.equal(refused.conflict.id, 'gallery')
	assert.equal(refused.conflict.label, 'Galerie')
	assert.equal(r.keyFor('files'), 'F', 'unchanged')
	assert.equal(r.assign('files', 'Alt+ArrowLeft').conflict.id, 'back', 'a fixed key is held too')
	assert.equal(r.assign('back', 'B').ok, false)
	// The old key is free again.
	assert.deepEqual(r.assign('files', 'G'), { ok: true })
	// Read back by a new registry, as on the next load.
	const again = createShortcuts({ storage })
	assert.equal(again.keyFor('gallery'), 'Alt+G')
	assert.equal(again.keyFor('files'), 'G')
	assert.equal(again.rows().find((s) => s.id === 'files').custom, true)
	assert.equal(again.rows().find((s) => s.id === 'videos').custom, false)
})

test('swap : the key goes to the action asking, the one holding it takes its old key ; never a fixed one', () => {
	const storage = memory()
	const r = createShortcuts({ storage })
	assert.deepEqual(r.swap('gallery', 'F'), { ok: true })
	assert.equal(r.keyFor('gallery'), 'F')
	assert.equal(r.keyFor('files'), 'G', 'Fichiers takes the key Galerie had')
	assert.deepEqual(JSON.parse(storage.data['anim-studio.shortcuts']), { gallery: 'F', files: 'G' })
	// Back : both on their defaults, nothing stored.
	assert.deepEqual(r.swap('gallery', 'G'), { ok: true })
	assert.deepEqual(JSON.parse(storage.data['anim-studio.shortcuts']), {})
	assert.deepEqual(r.swap('gallery', 'Alt+G'), { ok: true }, 'a free key : a plain assign')
	assert.equal(r.keyFor('files'), 'F')
	const fixed = r.swap('files', 'Alt+ArrowLeft')
	assert.equal(fixed.ok, false)
	assert.equal(fixed.conflict.id, 'back', 'the history keys stay')
	assert.equal(r.keyFor('back'), 'Alt+ArrowLeft')
	assert.equal(r.keyFor('files'), 'F')
})

test('reset : one line back to its default (refused while another holds it), then all', () => {
	const storage = memory()
	const r = createShortcuts({ storage })
	r.assign('gallery', 'Alt+G')
	r.assign('files', 'G')
	assert.equal(r.reset('gallery').conflict.id, 'files', 'G is now Fichiers’')
	r.assign('files', 'Alt+F')
	assert.deepEqual(r.reset('gallery'), { ok: true })
	assert.equal(r.keyFor('gallery'), 'G')
	assert.deepEqual(JSON.parse(storage.data['anim-studio.shortcuts']), { files: 'Alt+F' }, 'a default key is not stored')
	r.resetAll()
	assert.equal(r.keyFor('files'), 'F')
	assert.equal(storage.data['anim-studio.shortcuts'], '{}')
})

test('storage : unreadable, corrupt or stale entries fall back to the defaults', () => {
	const throwing = {
		getItem() {
			throw new Error('blocked')
		},
		setItem() {
			throw new Error('blocked')
		},
	}
	const r = createShortcuts({ storage: throwing })
	assert.equal(r.keyFor('gallery'), 'G')
	assert.deepEqual(r.assign('gallery', 'Alt+G'), { ok: true }, 'works for the page, just not remembered')
	assert.equal(createShortcuts({ storage: memory({ 'anim-studio.shortcuts': '{oops' }) }).keyFor('gallery'), 'G')
	const stale = createShortcuts({ storage: memory({ 'anim-studio.shortcuts': '{"gone":"Q","back":"B","gallery":7}' }) })
	assert.equal(stale.keyFor('back'), 'Alt+ArrowLeft')
	assert.equal(stale.keyFor('gallery'), 'G')
})

/** The page with shortcuts.js running ; `opened` records what the menu, buttons and preview events receive. */
function page({ stored } = {}) {
	const dom = new JSDOM(html, { url: 'http://127.0.0.1:26300/', runScripts: 'outside-only' })
	const w = dom.window
	windows.push(w)
	if (stored) w.localStorage.setItem('anim-studio.shortcuts', JSON.stringify(stored))
	const opened = []
	for (const b of w.document.querySelectorAll('.menu [data-open]'))
		b.addEventListener('click', () => opened.push(b.dataset.open))
	for (const id of ['new-session', 'pages-all', 'panel-wide', 'panel-close'])
		w.document.getElementById(id).addEventListener('click', () => opened.push(id))
	w.document.addEventListener('anim:shortcut', (e) => opened.push(`preview:${e.detail}`))
	// The panel's tabs (tabs.js) : Galerie alone at start.
	loadTabs(w)
	const api = w.eval(`(() => {${source('shortcuts.js')}\nreturn { shortcuts } })()`)
	const press = (key, init = {}, target = w.document.body) => {
		const e = new w.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
		target.dispatchEvent(e)
		return e.defaultPrevented
	}
	const $ = (id) => w.document.getElementById(id)
	return { w, $, opened, press, ...api }
}

test('dispatch : a key runs its action and is consumed ; an unknown key goes through', () => {
	const p = page()
	assert.equal(p.press('g'), true)
	assert.equal(p.press('F', { shiftKey: false }), true)
	assert.equal(p.press('v'), true)
	assert.equal(p.press('p'), true)
	assert.equal(p.press('n'), true)
	assert.deepEqual(p.opened, ['gallery', 'files', 'videos', 'pages-all', 'new-session'])
	assert.equal(p.press('c'), true)
	assert.equal(p.w.document.activeElement, p.$('prompt'), 'C puts the cursor in the message box')
	assert.equal(p.press('q'), false, 'no action on Q')
	assert.equal(p.press('g', { ctrlKey: true }), false, 'Ctrl+G is not G')
})

test('dispatch : ignored while typing in a field, a textarea or a select ; Space on a button stays a click', () => {
	const p = page()
	p.$('prompt').focus()
	assert.equal(p.press('g', {}, p.$('prompt')), false)
	assert.equal(p.press('/', {}, p.$('prompt')), false)
	assert.equal(p.press('g', {}, p.$('gallery-sort')), false)
	const input = p.$('token-input')
	assert.equal(p.press('n', {}, input), false)
	assert.deepEqual(p.opened, [])
	// Space and Enter on a button, link, summary or select are the browser's click, not a shortcut.
	const r = createShortcuts({
		list: [
			{ id: 'play', label: 'Lecture', key: 'Space', scope: 'page' },
			{ id: 'go', label: 'Aller', key: 'Enter', scope: 'page' },
		],
	})
	const ran = []
	r.on('play', () => ran.push('play'))
	r.on('go', () => ran.push('go'))
	const w = new JSDOM('<button></button><a href="#">a</a><summary></summary><select></select><div></div>').window
	windows.push(w)
	/** Dispatches `key` at the first `tag` of the document ; whether the shortcut consumed it. */
	const hit = (key, tag) => {
		const e = new w.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
		Object.defineProperty(e, 'target', { value: w.document.querySelector(tag) })
		return r.dispatch(e)
	}
	for (const tag of ['button', 'a', 'summary', 'select']) {
		assert.equal(hit(' ', tag), false, `Space on <${tag}> stays a click`)
		assert.equal(hit('Enter', tag), false, `Enter on <${tag}> stays a click`)
	}
	assert.deepEqual(ran, [])
	assert.equal(hit(' ', 'div'), true, 'Space elsewhere runs the action')
	assert.equal(hit('Enter', 'div'), true)
	assert.deepEqual(ran, ['play', 'go'])
})

test('dispatch : an action marked `typing` works in a field', () => {
	const r = createShortcuts({
		list: [{ id: 'send', label: 'Envoyer', key: 'Ctrl+Enter', scope: 'page', typing: true }],
	})
	let ran = 0
	r.on('send', () => ran++)
	const w = new JSDOM('<textarea></textarea>').window
	windows.push(w)
	const box = w.document.querySelector('textarea')
	const e = new w.KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true, cancelable: true })
	Object.defineProperty(e, 'target', { value: box })
	assert.equal(r.dispatch(e), true)
	assert.equal(ran, 1)
	assert.equal(e.defaultPrevented, true)
})

test('dispatch : nothing while a dialog is open ; a re-assigned key moves the action', () => {
	const p = page({ stored: { gallery: 'Alt+G' } })
	assert.equal(p.press('g'), false, 'G is free now')
	assert.equal(p.press('©', { altKey: true, code: 'KeyG' }), true)
	assert.deepEqual(p.opened, ['gallery'])
	p.$('settings').setAttribute('open', '')
	assert.equal(p.press('v'), false)
	assert.deepEqual(p.opened, ['gallery'])
})

test('dispatch : the panel keys need the panel ; Aperçu keys need Aperçu, the arrows its stage', () => {
	const p = page()
	assert.equal(p.press('e'), false, 'no panel : « en grand » does nothing')
	assert.equal(p.press('x'), false)
	assert.equal(p.press(' '), false, 'no Aperçu : Space scrolls as usual')
	p.$('side-panel').hidden = false
	assert.equal(p.press('e'), true)
	assert.equal(p.press('x'), true)
	// An animation's tab on screen : Aperçu.
	p.w.tabsUi.openTab('animation', { key: 'exemple' })
	assert.equal(p.press(' ', {}, p.$('preview-replay')), false, 'Space on a button stays its click')
	assert.equal(p.press(' '), true)
	assert.equal(p.press('r'), true)
	assert.equal(p.press('E', { shiftKey: true }), true)
	assert.equal(p.press('ArrowRight'), false, 'the stage has not the focus')
	p.w.document.querySelector('[data-panel="preview"]').hidden = false
	const stage = p.$('preview-stage')
	stage.tabIndex = 0
	stage.focus()
	assert.equal(p.press('ArrowRight', {}, stage), true)
	assert.equal(p.press('ArrowLeft', { shiftKey: true }, stage), true)
	assert.deepEqual(p.opened, [
		'panel-wide',
		'panel-close',
		'preview:play-pause',
		'preview:replay',
		'preview:export',
		'preview:frame-next',
		'preview:second-prev',
	])
})

test('search : « / » goes to the search field of the view on screen', () => {
	const p = page()
	assert.equal(p.press('/'), false, 'no panel, nothing to search')
	p.$('side-panel').hidden = false
	const gallery = p.w.document.querySelector('[data-panel="gallery"]')
	const field = p.w.document.createElement('input')
	field.type = 'search'
	gallery.querySelector('.gallery-head').append(field)
	assert.equal(p.press('/'), true)
	assert.equal(p.w.document.activeElement, field)
})

test('Aperçu (preview.js) : Space pauses then plays, ← → seek one frame, Shift one second, R replays, Shift+E exports', async () => {
	const PREVIEW = 'http://127.0.0.1:26301'
	const w = new JSDOM(html, { url: 'http://127.0.0.1:26300/', runScripts: 'outside-only' }).window
	windows.push(w)
	w.subTimes = () => []
	w.blender = () => null
	w.eval(source('preview.js'))
	const $ = (id) => w.document.getElementById(id)
	const posts = []
	w.eval('open("exemple")')
	const target = $('preview-frame').contentWindow
	target.postMessage = (msg) => {
		posts.push(msg)
		if (msg.type === 'anim:seek')
			setTimeout(
				() =>
					w.dispatchEvent(
						new w.MessageEvent('message', {
							origin: PREVIEW,
							source: target,
							data: { type: 'anim:frame', t: msg.t, id: msg.id, bitmap: { close() {} } },
						}),
					),
				1,
			)
	}
	w.dispatchEvent(
		new w.MessageEvent('message', {
			origin: PREVIEW,
			source: target,
			data: { type: 'anim:ready', duration: 4, fps: 25, width: 64, height: 36, params: {}, values: {} },
		}),
	)
	const send = (id) => w.document.dispatchEvent(new w.CustomEvent('anim:shortcut', { detail: id }))
	const settle = () => new Promise((r) => setTimeout(r, 20))
	assert.equal($('preview-stage').tabIndex, 0, 'the stage can take the focus')
	const play = $('preview-play')
	assert.equal(play.dataset.paused, 'false')
	send('play-pause')
	assert.equal(play.dataset.paused, 'true', 'the play button shows the state Space set')
	assert.equal(play.getAttribute('aria-label'), 'Lecture')
	send('play-pause')
	assert.equal(play.dataset.paused, 'false')
	play.click()
	assert.equal(play.dataset.paused, 'true', 'the button pauses too')
	play.click()
	assert.deepEqual(
		posts.map((m) => m.type),
		['anim:pause', 'anim:play', 'anim:pause', 'anim:play'],
	)
	// The picture clicked : the focus lands in the animation's frame, then comes back to the stage.
	$('side-panel').hidden = w.document.querySelector('[data-panel="preview"]').hidden = false
	$('preview-frame').focus()
	w.dispatchEvent(new w.Event('blur'))
	await settle()
	assert.equal(w.document.activeElement, $('preview-stage'), 'Space and ← → keep working after a click on the picture')
	send('second-next')
	await settle()
	send('frame-next')
	await settle()
	send('frame-prev')
	await settle()
	send('second-prev')
	await settle()
	send('second-prev')
	await settle()
	const seeks = posts.filter((m) => m.type === 'anim:seek').map((m) => Math.round(m.t * 1000) / 1000)
	assert.deepEqual(seeks, [1, 1.04, 1, 0, 0], 'one frame = 1/25 s ; never before 0')
	assert.equal($('preview-time').textContent, '0.00 s / 4.00 s')
	assert.equal($('preview-image').textContent, 'image 1 / 100', 'the frame number, at 25 i/s')
	let exported = 0
	$('export-start').addEventListener('click', () => exported++)
	send('export')
	assert.equal(exported, 1)
	posts.length = 0
	send('replay')
	assert.equal(JSON.stringify(posts), '[{"type":"anim:play","t":0}]')
	send('play-pause')
	assert.equal(posts.at(-1).type, 'anim:pause', 'after « Rejouer » it plays : Space pauses')
})
