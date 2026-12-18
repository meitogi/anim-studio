// Aperçu's step buttons and « Aller à » (web/preview.js in jsdom against the
// real index.html) : ‹ › move one image (Maj : one second) and pause ; the
// time and the image number are fields — 46 in « image », 1.5 or 1,5 in « s »,
// Entrée pauses there (clamped), garbage is refused, Échap gives up ; the
// « Aller à une image » key (I) focuses the image field ; each animation tab
// shows its own values.

import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import { loadTabs } from '../tabs-dom.mjs'
import { SHORTCUTS } from '../../web/shortcuts.js'

const web = new URL('../../web/', import.meta.url)
const html = readFileSync(new URL('index.html', web), 'utf8')
const source = (file) =>
	readFileSync(new URL(file, web), 'utf8')
		.replace(/^import\b[^'"]*['"][^'"]*['"]/gm, '')
		.replace(/^export /gm, '')
const PREVIEW = 'http://127.0.0.1:26301'
const windows = []
after(() => {
	for (const w of windows) w.close()
})
const settle = () => new Promise((r) => setTimeout(r, 20))

/** Aperçu alone, driven by tab events ; `withKeys` : tabs.js, shortcuts.js and settings.js too. */
function page({ withKeys = false } = {}) {
	const w = new JSDOM(html, { url: 'http://127.0.0.1:26300/', runScripts: 'outside-only' }).window
	windows.push(w)
	w.subTimes = () => []
	w.blender = () => null
	if (withKeys) {
		loadTabs(w)
		Object.assign(
			w,
			w.eval(`(() => {${source('shortcuts.js')}\nreturn { shortcuts, SHORTCUTS, SCOPES, keyOf, keyLabel } })()`),
		)
		w.eval(`{\n${source('settings.js')}\n}`)
	}
	w.eval(`{\n${source('preview.js')}\nwindow.gotoTime = gotoTime\n}`)
	const $ = (id) => w.document.getElementById(id)
	// Aperçu on screen (a hidden element takes no focus).
	$('side-panel').hidden = w.document.querySelector('[data-panel="preview"]').hidden = false
	const posts = []
	/** The frame on screen, its messages recorded ; a seek answered with a frame. */
	const stub = () => {
		const f = $('preview-frame')
		if (f.stubbed) return f
		f.stubbed = true
		const name = () => new URL(f.src).pathname.split('/')[2]
		f.contentWindow.postMessage = (msg) => {
			posts.push([name(), msg])
			if (msg.type === 'anim:seek')
				setTimeout(
					() =>
						w.dispatchEvent(
							new w.MessageEvent('message', {
								origin: PREVIEW,
								source: f.contentWindow,
								data: { type: 'anim:frame', id: msg.id, bitmap: { close() {} } },
							}),
						),
					1,
				)
		}
		return f
	}
	const fire = (type, tab) => w.document.dispatchEvent(new w.CustomEvent(type, { detail: { tab } }))
	let shown = null
	const show = (t) => {
		if (shown) fire('anim:tab-leave', shown)
		shown = t
		fire('anim:tab', t)
		return stub()
	}
	const tab = (id, key) => ({ id, kind: 'animation', key, title: key, state: {} })
	const from = (f, data) =>
		w.dispatchEvent(new w.MessageEvent('message', { origin: PREVIEW, source: f.contentWindow, data }))
	const ready = (f, duration = 4, fps = 25) =>
		from(f, { type: 'anim:ready', duration, fps, width: 1920, height: 1080, params: {}, values: {} })
	const seeks = () => posts.filter(([, m]) => m.type === 'anim:seek').map(([, m]) => Math.round(m.t * 1000) / 1000)
	/** What the bar shows. */
	const bar = () => ({
		time: $('preview-time').textContent,
		image: $('preview-image').textContent,
		paused: $('preview-play').dataset.paused,
	})
	const key = (el, k) => {
		const e = new w.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })
		el.dispatchEvent(e)
		return e.defaultPrevented
	}
	/** Focuses a field, types `text` over it, presses `k`. */
	const type = (el, text, k = 'Enter') => {
		el.focus()
		el.textContent = text
		el.dispatchEvent(new w.Event('input', { bubbles: true }))
		return key(el, k)
	}
	return { w, $, posts, stub, show, tab, from, ready, seeks, bar, key, type }
}

test('gotoTime : seconds with a point or a comma, image numbers from 1, clamped ; anything else refused', () => {
	const { w } = page()
	const g = (kind, text) => w.gotoTime(kind, text, 4, 25)
	assert.equal(g('image', '46'), 1.8, 'image 46 at 25 i/s')
	assert.equal(g('image', ' 1 '), 0)
	assert.equal(g('image', '0'), 0, 'below the first image : the first')
	assert.equal(g('image', '999'), 3.96, 'past the last : the last (image 100)')
	assert.equal(w.gotoTime('image', '46', 2, 30), 1.5, 'at the frame rate given')
	assert.equal(g('time', '1.5'), 1.5)
	assert.equal(g('time', '1,5'), 1.5)
	assert.equal(g('time', '2'), 2)
	assert.equal(g('time', ',25'), 0.25)
	assert.equal(g('time', '1.5 s'), 1.5, 'the unit typed along')
	assert.equal(g('time', '12'), 4, 'past the end : the end')
	for (const bad of ['', 'abc', '1.2.3', '-1', '1:30', '4e2', '46 images']) {
		assert.equal(g('time', bad), null, `time « ${bad} »`)
		assert.equal(g('image', bad), null, `image « ${bad} »`)
	}
	assert.equal(g('image', '1.5'), null, 'an image is a whole number')
})

test('step buttons : off with no animation ; ›  one image, Maj one second, ‹ back, each pauses', async () => {
	const p = page()
	const { $ } = p
	const prev = $('preview-prev')
	const next = $('preview-next')
	assert.equal(prev.disabled, true, 'no animation : nothing to step')
	assert.equal(next.disabled, true)
	assert.equal($('preview-image').hidden, true)
	assert.equal($('preview-time').textContent, '–')
	assert.match(prev.title, /\(←\).*Maj\+clic/)
	assert.match(next.title, /\(→\).*Maj\+clic/)
	const f = p.show(p.tab('t1', 'exemple'))
	assert.equal(next.disabled, true, 'not ready yet')
	p.ready(f)
	assert.equal(next.disabled, false)
	assert.equal(prev.disabled, false)
	assert.equal(p.bar().paused, 'false', 'it plays')
	for (let i = 0; i < 3; i++) {
		next.click()
		await settle()
	}
	assert.deepEqual(p.seeks(), [0.04, 0.08, 0.12])
	assert.deepEqual(p.bar(), { time: '0.12 s / 4.00 s', image: 'image 4 / 100', paused: 'true' })
	next.dispatchEvent(new p.w.MouseEvent('click', { shiftKey: true, bubbles: true }))
	await settle()
	assert.deepEqual(
		p.bar(),
		{ time: '1.12 s / 4.00 s', image: 'image 29 / 100', paused: 'true' },
		'Maj+clic : one second',
	)
	prev.click()
	await settle()
	assert.equal(p.bar().image, 'image 28 / 100')
	prev.dispatchEvent(new p.w.MouseEvent('click', { shiftKey: true, bubbles: true }))
	prev.dispatchEvent(new p.w.MouseEvent('click', { shiftKey: true, bubbles: true }))
	await settle()
	assert.deepEqual(p.bar(), { time: '0.00 s / 4.00 s', image: 'image 1 / 100', paused: 'true' }, 'never before 0')
	// At the export's frame rate.
	$('export-fps').value = '50'
	$('export-fps').dispatchEvent(new p.w.Event('change'))
	next.click()
	await settle()
	assert.equal(p.bar().image, 'image 2 / 200')
	assert.equal(p.bar().time, '0.02 s / 4.00 s')
})

test('« Aller à » : 46 in image, 1.5 or 1,5 in s, Entrée pauses there ; clamped ; garbage refused ; Échap gives up', async () => {
	const p = page()
	const { $ } = p
	const at = $('preview-at')
	const n = $('preview-n')
	const stage = $('preview-stage')
	assert.equal(at.getAttribute('contenteditable'), 'false', 'no animation : not editable')
	assert.equal(at.tabIndex, -1)
	const f = p.show(p.tab('t1', 'exemple'))
	p.ready(f)
	// Playing : the running values, read-only until focused.
	p.from(f, { type: 'anim:time', t: 0.5 })
	assert.deepEqual(p.bar(), { time: '0.50 s / 4.00 s', image: 'image 13 / 100', paused: 'false' })
	assert.equal(at.textContent, '0.50')
	assert.equal(n.textContent, '13')
	assert.equal(n.getAttribute('contenteditable'), 'false', 'read-only while it plays')
	assert.equal(n.tabIndex, 0, 'but it takes the focus')
	n.focus()
	assert.equal(p.bar().paused, 'true', 'focusing pauses')
	assert.deepEqual(
		p.posts.map(([, m]) => m.type),
		['anim:pause'],
	)
	assert.equal(n.getAttribute('contenteditable'), 'plaintext-only')
	assert.equal(at.getAttribute('contenteditable'), 'plaintext-only')
	// While in the field, a late anim:time does not write over what is typed.
	n.textContent = '4'
	p.from(f, { type: 'anim:time', t: 0.52 })
	assert.equal(n.textContent, '4')

	assert.equal(p.type(n, '46'), true, 'Entrée is taken')
	await settle()
	assert.deepEqual(p.seeks(), [1.8])
	assert.deepEqual(p.bar(), { time: '1.80 s / 4.00 s', image: 'image 46 / 100', paused: 'true' })
	assert.equal(p.w.document.activeElement, stage, 'the stage has the focus : ← → step on from there')

	p.type(at, '1,5')
	await settle()
	assert.deepEqual(p.bar(), { time: '1.50 s / 4.00 s', image: 'image 38 / 100', paused: 'true' })
	p.type(at, '1.5')
	await settle()
	assert.equal(p.bar().time, '1.50 s / 4.00 s')
	p.type(at, '12')
	await settle()
	assert.deepEqual(
		p.bar(),
		{ time: '4.00 s / 4.00 s', image: 'image 100 / 100', paused: 'true' },
		'past the end : the end',
	)
	p.type(n, '0')
	await settle()
	assert.equal(p.bar().image, 'image 1 / 100', 'before the first image : the first')
	p.type(n, '500')
	await settle()
	assert.equal(p.bar().image, 'image 100 / 100')
	assert.deepEqual(p.seeks(), [1.8, 1.5, 1.5, 4, 0, 3.96])

	// Garbage : refused, red, the value back, the focus kept, nothing sought.
	for (const [el, bad, was] of [
		[at, 'abc', '3.96'],
		[n, '1.5', '100'],
		[at, '-1', '3.96'],
		[n, '', '100'],
	]) {
		p.type(el, bad)
		assert.equal(el.classList.contains('refused'), true, `« ${bad} » refused`)
		assert.equal(el.getAttribute('aria-invalid'), 'true')
		assert.equal(el.textContent, was, 'its value back')
		assert.equal(p.w.document.activeElement, el, 'still in the field')
	}
	await settle()
	assert.equal(p.seeks().length, 6, 'nothing sought')
	await new Promise((r) => setTimeout(r, 750))
	assert.equal(at.classList.contains('refused'), false, 'the red goes')

	// Échap : what was there, the stage focused, nothing sought.
	assert.equal(p.type(n, '77', 'Escape'), true)
	assert.equal(n.textContent, '100')
	assert.equal(p.w.document.activeElement, stage)
	// Leaving without Entrée gives up too.
	p.type(at, '2', 'a')
	stage.focus()
	assert.equal(at.textContent, '3.96')
	await settle()
	assert.equal(p.seeks().length, 6)
	assert.deepEqual(p.bar(), { time: '3.96 s / 4.00 s', image: 'image 100 / 100', paused: 'true' })

	// At the export's frame rate : image 46 at 30 i/s is 1.5 s.
	p.$('export-fps').value = '30'
	p.$('export-fps').dispatchEvent(new p.w.Event('change'))
	p.type(n, '46')
	await settle()
	assert.deepEqual(p.bar(), { time: '1.50 s / 4.00 s', image: 'image 46 / 120', paused: 'true' })
})

test("per tab : switching shows the other animation's time and image, and back", async () => {
	const p = page()
	const a = p.tab('t1', 'exemple')
	const fa = p.show(a)
	p.ready(fa)
	p.type(p.$('preview-n'), '32')
	await settle()
	assert.deepEqual(p.bar(), { time: '1.24 s / 4.00 s', image: 'image 32 / 100', paused: 'true' })
	const fb = p.show(p.tab('t2', 'long'))
	assert.equal(p.$('preview-next').disabled, true, 'the new one not ready yet')
	assert.equal(p.bar().time, '–')
	p.ready(fb, 2, 30)
	assert.deepEqual(p.bar(), { time: '0.00 s / 2.00 s', image: 'image 1 / 60', paused: 'false' })
	assert.equal(p.$('preview-n').getAttribute('contenteditable'), 'false', 'this one plays')
	p.type(p.$('preview-at'), '1,5')
	await settle()
	assert.deepEqual(p.bar(), { time: '1.50 s / 2.00 s', image: 'image 46 / 60', paused: 'true' })
	assert.deepEqual(
		p.posts.filter(([, m]) => m.type === 'anim:seek').map(([name, m]) => `${name}@${m.t}`),
		['exemple@1.24', 'long@1.5'],
	)
	p.show(p.tab('t1', 'exemple'))
	// The first tab's object : the same id brings its held frame back.
	assert.deepEqual(p.bar(), { time: '1.24 s / 4.00 s', image: 'image 32 / 100', paused: 'true' })
	assert.equal(p.$('preview-n').getAttribute('contenteditable'), 'plaintext-only')
})

test('« Aller à une image » : I by default, scope Aperçu, in Raccourcis ; it focuses the image field, paused', async () => {
	const s = SHORTCUTS.find((x) => x.id === 'goto-image')
	assert.deepEqual({ ...s }, { id: 'goto-image', label: 'Aller à une image', key: 'I', scope: 'preview' })
	const p = page({ withKeys: true })
	const { w, $ } = p
	const row = $('shortcut-rows').querySelector('tr[data-id="goto-image"]')
	assert.ok(row, 'a line in Raccourcis')
	assert.equal(row.querySelector('.shortcut-label').textContent, 'Aller à une image')
	assert.equal(row.querySelector('.shortcut-key kbd').textContent, 'I')
	assert.equal(row.cells[2].textContent, 'Aperçu ouvert')
	assert.equal(w.shortcuts.assign('goto-image', 'Shift+I').ok, true, 're-assignable')
	w.shortcuts.reset('goto-image')

	$('side-panel').hidden = false
	w.tabsUi.openTab('animation', { key: 'exemple' })
	w.document.querySelector('[data-panel="preview"]').hidden = false
	const f = p.stub()
	p.ready(f)
	assert.equal(p.bar().paused, 'false')
	const press = (k) => {
		const e = new w.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })
		w.document.body.dispatchEvent(e)
		return e.defaultPrevented
	}
	assert.equal(press('i'), true, 'taken : no « i » typed in the field')
	assert.equal(w.document.activeElement, $('preview-n'))
	assert.equal(p.bar().paused, 'true', 'paused')
	p.type($('preview-n'), '10')
	await settle()
	assert.equal(p.bar().image, 'image 10 / 100')
})
