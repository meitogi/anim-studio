// Each animation tab is its own Aperçu (web/preview.js with params.js, in
// jsdom against the real index.html, driven by tabs.js's events) : its own
// iframe, kept and paused while another tab shows, and shown again as it
// was — time, play state, background, format, unsaved Réglages — with no
// reload ; a closed tab's frame goes ; a tab with a saved state (a reload,
// a reopen) gets it back once its animation is ready.

import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import { describeParams } from '../../runtime/anim-runtime.js'

const web = new URL('../../web/', import.meta.url)
const html = readFileSync(new URL('index.html', web), 'utf8')
const source = (file) =>
	readFileSync(new URL(file, web), 'utf8')
		.replace(/^import\b[^'"]*['"][^'"]*['"]/gm, '')
		.replace(/^export /gm, '')
const PREVIEW = 'http://127.0.0.1:26301'
const PARAMS = describeParams({ titre: { type: 'text', label: 'Titre', value: 'Nitrites' } })
const windows = []
after(() => {
	for (const w of windows) w.close()
})

function page() {
	const w = new JSDOM(html, { url: 'http://127.0.0.1:26300/', runScripts: 'outside-only' }).window
	windows.push(w)
	w.subTimes = () => []
	w.blender = () => null
	w.eval(`{\n${source('preview.js')}\nwindow.post = post; window.state = state\n}`)
	w.eval(`{\n${source('params.js')}\n}`)
	const $ = (id) => w.document.getElementById(id)
	// What each animation's frame is sent : [animation, message].
	const posts = []
	const fire = (type, tab) => w.document.dispatchEvent(new w.CustomEvent(type, { detail: { tab } }))
	const tab = (id, key, state = {}) => ({ id, kind: 'animation', key, title: key, state })
	/** Shows `t` the way tabs.js does : the tab on screen leaves first. */
	let shown = null
	const show = (t) => {
		if (shown) fire('anim:tab-leave', shown)
		shown = t
		fire('anim:tab', t)
		const f = $('preview-frame')
		if (!f.stubbed) {
			f.stubbed = true
			f.contentWindow.postMessage = (msg) => {
				posts.push([t.key, msg])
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
		}
		return f
	}
	const from = (f, data) =>
		w.dispatchEvent(new w.MessageEvent('message', { origin: PREVIEW, source: f.contentWindow, data }))
	const ready = (f, values = { titre: 'Sel' }) =>
		from(f, {
			type: 'anim:ready',
			duration: 4,
			fps: 25,
			width: 1080,
			height: 1920,
			background: 'transparent',
			params: PARAMS,
			values,
		})
	return { w, $, posts, fire, tab, show, from, ready }
}

test('switching animation tabs : each its frame, kept and paused ; back as it was, nothing reloaded', async () => {
	const p = page()
	const { $ } = p
	const a = p.tab('t1', 'exemple')
	const fa = p.show(a)
	assert.equal(fa.src, `${PREVIEW}/animations/exemple/`)
	p.ready(fa)
	assert.equal($('preview-stage').style.getPropertyValue('--r'), String(9 / 16), 'its own format')
	// Its look : Noir, 1:1, unsaved Réglages, paused at 1.25 s.
	p.w.document.querySelector('[data-bg="black"]').click()
	p.w.document.querySelector('[data-aspect="1/1"]').click()
	const titre = $('param-titre')
	titre.value = 'Gras'
	titre.dispatchEvent(new p.w.Event('input', { bubbles: true }))
	p.from(fa, { type: 'anim:time', t: 1.25 })
	$('preview-play').click()
	assert.deepEqual(
		p.posts.map(([n, m]) => `${n}:${m.type}`),
		['exemple:anim:params', 'exemple:anim:pause'],
	)

	// Another animation : a frame of its own, the bar as new.
	const b = p.tab('t2', 'long')
	const fb = p.show(b)
	assert.notEqual(fb, fa)
	assert.equal(fa.hidden, true, 'the first one hidden, still there')
	assert.equal(fa.isConnected, true)
	assert.equal(fa.id, '', 'only the frame on screen is #preview-frame')
	assert.equal(fb.src, `${PREVIEW}/animations/long/`)
	assert.equal($('preview-stage').dataset.bg, 'checker')
	assert.equal($('preview-play').dataset.paused, 'false')
	assert.deepEqual(
		{ ...a.state, values: { ...a.state.values }, saved: { ...a.state.saved } },
		{
			t: 1.25,
			paused: true,
			background: 'black',
			reference: '',
			aspect: '1/1',
			asVideo: false,
			values: { titre: 'Gras' },
			saved: { titre: 'Sel' },
		},
		'what tabs.js keeps for a reload',
	)
	p.ready(fb)
	assert.equal(p.w.state().name, 'long')
	p.posts.length = 0

	// Back to the first : the same frame, not reloaded, as it was.
	const src = fa.src
	const win = fa.contentWindow
	assert.equal(p.show(a), fa)
	assert.equal(fa.src, src)
	assert.equal(fa.contentWindow, win)
	assert.equal(fb.hidden, true)
	assert.equal($('preview-stage').dataset.bg, 'black')
	assert.equal(p.w.document.querySelector('[data-aspect="1/1"]').getAttribute('aria-pressed'), 'true')
	assert.equal($('preview-play').dataset.paused, 'true', 'still paused')
	assert.equal($('preview-time').textContent, '1.25 s / 4.00 s')
	assert.equal($('param-titre').value, 'Gras', 'its unsaved Réglages')
	assert.match($('params-state').textContent, /^Non enregistré/)
	assert.equal(p.w.state().name, 'exemple')
	assert.deepEqual(
		p.posts.map(([n, m]) => `${n}:${m.type}`),
		['long:anim:pause'],
		'the one left is paused ; the one shown gets nothing (it already runs those values, it was paused)',
	)

	// Its × : its frame goes.
	p.fire('anim:tab-close', b)
	assert.equal(fb.isConnected, false)
	assert.equal(fa.isConnected, true)
	// The page's own first frame too : removed, never sent elsewhere (that would be a browser history entry).
	const was = fa.getAttribute('src')
	p.fire('anim:tab-leave', a)
	p.fire('anim:tab-close', a)
	assert.equal(fa.isConnected, false)
	assert.equal(fa.getAttribute('src'), was)
})

test('a tab with a saved state (a reload, a reopen) : once ready, its time, play state, look and unsaved Réglages', async () => {
	const p = page()
	const t = p.tab('t5', 'exemple', {
		t: 2,
		paused: true,
		background: 'green',
		reference: '',
		aspect: '16/9',
		asVideo: false,
		values: { titre: 'Gras' },
		saved: { titre: 'Sel' },
	})
	const f = p.show(t)
	assert.equal(p.$('preview-stage').dataset.bg, 'green')
	p.ready(f)
	await new Promise((r) => setTimeout(r, 10))
	const sent = p.posts.map(([, m]) => m)
	assert.deepEqual(
		{ ...sent[0], values: { ...sent[0].values } },
		{ type: 'anim:params', values: { titre: 'Gras' } },
		'the unsaved values sent to the fresh frame',
	)
	assert.ok(
		sent.some((m) => m.type === 'anim:seek' && m.t === 2),
		'paused at its time',
	)
	assert.equal(p.$('preview-play').dataset.paused, 'true')
	assert.equal(p.$('param-titre').value, 'Gras')
	assert.match(p.$('params-state').textContent, /^Non enregistré/)
	assert.equal(p.$('preview-stage').style.getPropertyValue('--r'), String(16 / 9), 'its format, not the natural one')
})

test('timeline : under the stage, one notch per image ; a drag pauses on that image and the time says it ; playing moves it', async () => {
	const p = page()
	const { $ } = p
	const scrub = $('preview-scrub')
	assert.equal(scrub.disabled, true, 'no animation : nothing to scrub')
	const f = p.show(p.tab('t1', 'exemple'))
	p.ready(f)
	assert.equal(scrub.disabled, false)
	assert.equal(scrub.max, '4', "the animation's duration")
	assert.equal(Number(scrub.step), 1 / 25, 'one image at its frame rate')
	p.from(f, { type: 'anim:time', t: 1 })
	assert.equal(scrub.value, '1', 'playing moves it')
	p.posts.length = 0
	scrub.value = '2.4'
	scrub.dispatchEvent(new p.w.Event('input', { bubbles: true }))
	// A drag asks faster than frames come back : only the last one is sought after the one on its way.
	scrub.value = '2.8'
	scrub.dispatchEvent(new p.w.Event('input', { bubbles: true }))
	scrub.value = '3'
	scrub.dispatchEvent(new p.w.Event('input', { bubbles: true }))
	await new Promise((r) => setTimeout(r, 30))
	const sought = p.posts.filter(([, m]) => m.type === 'anim:seek').map(([, m]) => m.t)
	assert.deepEqual(sought, [2.4, 3], 'the first time, then the last one asked meanwhile')
	assert.equal($('preview-play').dataset.paused, 'true', 'paused on that image')
	assert.equal($('preview-time').textContent, '3.00 s / 4.00 s')
	assert.equal($('preview-image').textContent, 'image 76 / 100')
	assert.equal(scrub.value, '3')
})

test('« Rejouer » then « Comme la vidéo » at once : the stepping starts from 0, not from where the animation was', async () => {
	const p = page()
	const { $ } = p
	const f = p.show(p.tab('t1', 'exemple'))
	p.ready(f)
	// At its end, as an animation that has finished.
	p.from(f, { type: 'anim:time', t: 4 })
	p.posts.length = 0
	$('preview-replay').click()
	assert.equal($('preview-time').textContent, '0.00 s / 4.00 s', 'the time says it at once')
	// « Comme la vidéo » before the animation's next anim:time.
	$('preview-asvideo').click()
	await new Promise((r) => setTimeout(r, 200))
	const sought = p.posts.filter(([, m]) => m.type === 'anim:seek').map(([, m]) => m.t)
	assert.ok(sought.length >= 3, `stepping on : ${JSON.stringify(sought)}`)
	assert.equal(sought[0], 0, 'from the start')
	$('preview-asvideo').click()
})
