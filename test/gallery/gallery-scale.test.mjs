// The gallery with many animations, run in jsdom with the page's own
// gallery.js, projects.js and thumbs.js against the real index.html :
// « Afficher plus » (48 at a time, after the search and the project box),
// the sort, the count, one live card at a time, the still thumbnails asked
// only for the cards shown, and thumbs.js's cache key and one-at-a-time
// capture. Modules run as classic scripts ; what one imports from another is
// handed over through window.

import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'

const web = new URL('../../web/', import.meta.url)
const PREVIEW = 'http://127.0.0.1:26301'
const windows = []
after(() => {
	for (const w of windows) w.close()
})

const source = (file) =>
	readFileSync(new URL(file, web), 'utf8')
		.replace(/^import\b[^'"]*['"][^'"]*['"]/gm, '')
		.replace(/^export /gm, '')
const module = (file, names) => `(() => {${source(file)}\nreturn { ${names} } })()`
const tick = () => new Promise((r) => setTimeout(r, 0))
const settle = async () => {
	for (let i = 0; i < 5; i++) await tick()
}

/** 120 animations, newest first : a-1 … a-120 ; a-101 … a-120 are titled « Zèbre ». */
const ANIMS = () =>
	Array.from({ length: 120 }, (_, i) => ({
		name: `a-${i + 1}`,
		title: i >= 100 ? 'Zèbre qui court' : `Animation ${i + 1}`,
		mtime: 1_765_000_000_000 - i * 1000,
	}))
const IN_PROJECT = Array.from({ length: 60 }, (_, i) => `a-${2 * i + 1}`)

function page({ stored = {}, thumb } = {}) {
	const dom = new JSDOM(readFileSync(new URL('index.html', web), 'utf8'), {
		url: 'http://127.0.0.1:26300/',
		runScripts: 'outside-only',
	})
	const w = dom.window
	windows.push(w)
	for (const k in stored) w.localStorage.setItem(k, stored[k])
	let anims = ANIMS()
	w.fetch = async (path) => {
		const reply = (body) => ({ ok: true, status: 200, json: async () => body })
		if (path === '/api/animations') return reply(anims)
		if (path === '/api/references') return reply([])
		if (path === '/api/projects')
			return reply([
				{ nom: 'zoo', title: 'Zoo', sessions: ['s1'], animations: IN_PROJECT, pages: [], plans: [], claudeMdMtime: 1 },
			])
		return new Promise(() => {})
	}
	w.PREVIEW = PREVIEW
	w.preview = {
		PREVIEW,
		open() {},
		setAnimations() {},
		setReferences() {},
		animationUrl: (n) => `${PREVIEW}/animations/${n}/`,
	}
	w.confirmBox = async () => false
	w.deletePath = async () => ''
	w.newSession = w.resumeSession = () => {}
	Object.assign(w, { TRASH: '', dragsPath() {}, mention() {}, sendFile: async () => ({ status: 201, body: {} }) })
	const p = w.eval(module('projects.js', 'setCurrent, applyFilters, tagMenu'))
	Object.assign(w, p)
	w.thumbKey = (a) => `${a.name}@${a.mtime}`
	// tabs.js : no animation tab open here.
	w.tabsOf = () => []
	w.setTitle = () => {}
	const asked = []
	w.thumbnail = (a) => {
		asked.push(w.thumbKey(a))
		return thumb ? thumb(a) : new Promise(() => {})
	}
	const g = w.eval(module('gallery.js', 'refresh, pager, sorted, PAGE'))
	const $ = (id) => w.document.getElementById(id)
	return { w, $, p, g, asked, set: (list) => (anims = list) }
}

const cardsOf = (list) => [...list.children]
const shown = (list) =>
	cardsOf(list)
		.filter((li) => !li.hidden && !li.classList.contains('beyond'))
		.map((li) => li.dataset.name)

test('« Afficher plus » : 48 cards, then 48 more per click ; the count says how many', async () => {
	const { w, $, g } = page()
	await settle()
	const list = $('gallery-list')
	assert.equal(g.PAGE, 48)
	assert.equal(cardsOf(list).length, 120, 'every card is in the list (the filters read them all)')
	assert.equal(shown(list).length, 48)
	assert.deepEqual(shown(list).slice(0, 2), ['a-1', 'a-2'], 'newest first')
	assert.equal($('gallery-count').textContent, '120 animations')
	const more = $('gallery-more')
	assert.equal(more.hidden, false)
	assert.equal(more.textContent, 'Afficher plus')
	more.click()
	assert.equal(shown(list).length, 96)
	more.click()
	assert.equal(shown(list).length, 120)
	assert.equal(more.hidden, true, 'nothing left to show')
	assert.equal(w.document.querySelectorAll('#gallery-list iframe').length, 0, 'no live frame while nothing is hovered')
})

test('search and project box filter the whole list, not only the shown cards ; « 20 sur 120 »', async () => {
	const { w, $, p } = page({ stored: { 'anim-studio.onlyProject.gallery': '1' } })
	await settle()
	const list = $('gallery-list')
	const field = w.document.querySelector('.view-search[data-view="gallery"] input')
	field.value = 'zebre'
	field.dispatchEvent(new w.Event('input'))
	await settle()
	assert.deepEqual(
		shown(list),
		Array.from({ length: 20 }, (_, i) => `a-${101 + i}`),
		'cards 101-120 were beyond the first 48 : found anyway',
	)
	assert.equal($('gallery-count').textContent, '20 sur 120')
	assert.equal($('gallery-more').hidden, true)
	field.value = ''
	field.dispatchEvent(new w.Event('input'))
	await settle()
	assert.equal($('gallery-count').textContent, '120 animations')
	// The project box : 60 of 120, paged too.
	p.setCurrent('s1', 'zoo')
	await settle()
	assert.equal($('gallery-count').textContent, '60 sur 120')
	assert.equal(shown(list).length, 48)
	assert.ok(shown(list).every((n) => IN_PROJECT.includes(n)))
	assert.equal($('gallery-more').hidden, false)
	$('gallery-more').click()
	assert.equal(shown(list).length, 60)
	assert.equal($('gallery-more').hidden, true)
})

test('sort : « Récentes » or « Nom » (numbers in order), remembered', async () => {
	const { w, $, g } = page()
	await settle()
	const sort = $('gallery-sort')
	assert.deepEqual(
		[...sort.options].map((o) => o.textContent),
		['Récentes', 'Nom'],
	)
	const view = w.document.querySelector('.view-search[data-view="gallery"]')
	assert.equal(view.nextElementSibling, sort, 'right after the search field')
	sort.value = 'name'
	sort.dispatchEvent(new w.Event('change'))
	await settle()
	assert.deepEqual(shown($('gallery-list')).slice(0, 4), ['a-1', 'a-2', 'a-3', 'a-4'])
	assert.equal(cardsOf($('gallery-list'))[9].dataset.name, 'a-10', 'a-10 after a-9, not after a-1')
	assert.equal(w.localStorage.getItem('anim-studio.gallerySort'), 'name')
	assert.deepEqual(
		g.sorted([{ name: 'b' }, { name: 'A' }], 'recent').map((a) => a.name),
		['b', 'A'],
		"« Récentes » keeps the server's order",
	)

	const again = page({ stored: { 'anim-studio.gallerySort': 'name' } })
	again.set(ANIMS().reverse())
	await again.g.refresh()
	await settle()
	assert.equal(again.$('gallery-sort').value, 'name')
	assert.deepEqual(shown(again.$('gallery-list')).slice(0, 3), ['a-1', 'a-2', 'a-3'])
})

test('one live card at a time : hover or focus plays it, leaving stops it', async () => {
	const { w, $ } = page()
	await settle()
	const [a, b] = cardsOf($('gallery-list'))
	const lives = () =>
		[...w.document.querySelectorAll('#gallery-list iframe.live')].map((f) => f.closest('li').dataset.name)
	a.dispatchEvent(new w.MouseEvent('mouseenter'))
	assert.deepEqual(lives(), ['a-1'])
	assert.equal(a.querySelector('iframe.live').src, `${PREVIEW}/animations/a-1/`, 'plays from the start, not ?thumb')
	const frame = a.querySelector('iframe.live')
	assert.equal(frame.classList.contains('ready'), false, 'invisible over the still image until ready (no white flash)')
	w.dispatchEvent(new w.MessageEvent('message', { data: { type: 'anim:ready' }, source: w }))
	assert.equal(frame.classList.contains('ready'), false, "another window's anim:ready does not show it")
	w.dispatchEvent(new w.MessageEvent('message', { data: { type: 'anim:ready' }, source: frame.contentWindow }))
	assert.equal(frame.classList.contains('ready'), true)
	b.dispatchEvent(new w.MouseEvent('mouseenter'))
	assert.deepEqual(lives(), ['a-2'], 'the first one stopped')
	a.querySelector('button').dispatchEvent(new w.FocusEvent('focusin', { bubbles: true }))
	assert.deepEqual(lives(), ['a-1'])
	b.dispatchEvent(new w.MouseEvent('mouseleave'))
	assert.deepEqual(lives(), ['a-1'], 'leaving another card stops nothing')
	a.dispatchEvent(new w.FocusEvent('focusout', { bubbles: true, relatedTarget: null }))
	assert.deepEqual(lives(), [])
})

test('thumbnails : asked only for the shown cards, once per date ; the picture, the format, a clear failure', async () => {
	const { w, $, g, asked, set } = page({
		thumb: (a) =>
			a.name === 'a-2'
				? Promise.reject(new Error('pas de canvas'))
				: Promise.resolve({ url: `blob:${a.name}`, width: 1080, height: 1920 }),
	})
	await settle()
	assert.equal(asked.length, 48, 'not the 72 cards beyond « Afficher plus »')
	const [a, b] = cardsOf($('gallery-list'))
	assert.equal(a.querySelector('.thumb').dataset.state, 'done')
	assert.equal(a.querySelector('img').getAttribute('src'), 'blob:a-1')
	assert.equal(a.querySelector('img').hidden, false)
	assert.match(a.querySelector('.muted').textContent, /^9:16 · /)
	assert.equal(b.querySelector('.thumb').dataset.state, 'error')
	assert.equal(b.querySelector('.thumb-note').textContent, 'Pas de miniature')
	assert.match(b.querySelector('.thumb-note').title, /pas de canvas/)
	$('gallery-more').click()
	await settle()
	assert.equal(asked.length, 96)
	// Refreshed : nothing asked again ; a-1 changed : asked again under its new date.
	const list = ANIMS()
	list[0].mtime += 5000
	set(list)
	await g.refresh()
	await settle()
	assert.equal(asked.length, 97)
	assert.equal(asked.at(-1), `a-1@${list[0].mtime}`)
})

test('Pages list : « Afficher plus » beyond 48 pages too', async () => {
	const { w, $ } = page()
	await settle()
	const list = $('pages-list')
	for (let i = 0; i < 50; i++) {
		const li = w.document.createElement('li')
		li.append(Object.assign(w.document.createElement('button'), { textContent: `p${i}` }))
		list.append(li)
	}
	await settle()
	const more = list.parentElement.querySelector('.more-items')
	assert.equal(cardsOf(list).filter((li) => !li.classList.contains('beyond')).length, 48)
	assert.equal(more.hidden, false)
	more.click()
	assert.equal(cardsOf(list).filter((li) => li.classList.contains('beyond')).length, 0)
	assert.equal(more.hidden, true)
})

// ── thumbs.js ───────────────────────────────────────────────────────────

/** thumbs.js with a fake IndexedDB ({ name → record }), canvas and blob URLs ; frameAt recorded. */
function thumbs(db = {}) {
	const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://127.0.0.1:26300/', runScripts: 'outside-only' })
	const w = dom.window
	windows.push(w)
	const later = (fn) => setTimeout(fn, 0)
	const request = (run) => {
		const req = {}
		later(() => {
			req.result = run()
			req.onsuccess?.()
		})
		return req
	}
	const objectStore = { get: (name) => request(() => db[name]), put: (record, name) => (db[name] = record) }
	w.indexedDB = { open: () => request(() => ({ transaction: () => ({ objectStore: () => objectStore }) })) }
	w.HTMLCanvasElement.prototype.getContext = () => ({ drawImage() {} })
	w.HTMLCanvasElement.prototype.toBlob = function (cb) {
		cb(new w.Blob([`${this.width}x${this.height}`]))
	}
	let n = 0
	w.URL.createObjectURL = () => `blob:${++n}`
	w.URL.revokeObjectURL = () => {}
	w.PREVIEW = PREVIEW
	w.animationUrl = (name) => `${PREVIEW}/animations/${name}/`
	const seeks = []
	w.frameAt = (t, win) => {
		seeks.push(t)
		return Promise.resolve({ width: 1920, height: 1080, close() {} })
	}
	const t = w.eval(module('thumbs.js', 'thumbnail, thumbKey, posterTime'))
	/** The capture frames on the page ; `ready(frame, info)` answers anim:ready from one. */
	const frames = () => [...w.document.querySelectorAll('iframe.thumb-frame')]
	const ready = (frame, info) =>
		w.dispatchEvent(
			new w.MessageEvent('message', {
				origin: PREVIEW,
				source: frame.contentWindow,
				data: { type: 'anim:ready', ...info },
			}),
		)
	return { w, t, db, seeks, frames, ready }
}

test('thumbs : key = name + date ; poster time = the declared poster, else 40 %', () => {
	const { t } = thumbs()
	assert.equal(t.thumbKey({ name: 'titre', mtime: 1_765_000_000_123 }), 'titre@1765000000123')
	assert.equal(t.posterTime({ duration: 10 }), 4)
	assert.equal(t.posterTime({ duration: 10, poster: 2.5 }), 2.5)
	assert.equal(t.posterTime({ duration: 10, poster: 0 }), 0)
	assert.equal(t.posterTime({ duration: 10, poster: 30 }), 10)
	assert.equal(t.posterTime({ duration: 10, poster: -1 }), 4)
})

test('thumbs : a stored picture of the same date is used as is ; another date is captured, at the poster, and stored', async () => {
	const { t, db, seeks, frames, ready } = thumbs({ old: { key: 'old@1', blob: 'b', width: 1080, height: 1080 } })
	const hit = await t.thumbnail({ name: 'old', mtime: 1 })
	assert.deepEqual({ w: hit.width, h: hit.height }, { w: 1080, h: 1080 })
	assert.equal(frames().length, 0, 'no capture for a picture still valid')
	assert.equal(seeks.length, 0)

	const pending = t.thumbnail({ name: 'old', mtime: 2 })
	await settle()
	const [frame] = frames()
	assert.ok(frame, 'a capture frame')
	assert.equal(frame.src, `${PREVIEW}/animations/old/`)
	assert.equal(frame.getAttribute('sandbox'), 'allow-scripts allow-same-origin')
	ready(frame, { duration: 5, poster: 1.25, width: 1920, height: 1080 })
	const fresh = await pending
	assert.deepEqual(seeks, [1.25])
	assert.deepEqual({ w: fresh.width, h: fresh.height }, { w: 1920, h: 1080 })
	assert.equal(db.old.key, 'old@2', 'stored under its new date')
	assert.equal(frames().length, 0, 'the frame is gone')
})

test('thumbs : one capture at a time', async () => {
	const { t, seeks, frames, ready } = thumbs()
	const a = t.thumbnail({ name: 'a', mtime: 1 })
	const b = t.thumbnail({ name: 'b', mtime: 1 })
	await settle()
	assert.equal(frames().length, 1, 'b waits for a')
	assert.match(frames()[0].src, /\/a\/$/)
	ready(frames()[0], { duration: 10, width: 1920, height: 1080 })
	await a
	await settle()
	assert.equal(frames().length, 1)
	assert.match(frames()[0].src, /\/b\/$/)
	ready(frames()[0], { duration: 2, width: 1920, height: 1080 })
	await b
	assert.deepEqual(seeks, [4, 0.8], '40 % of each duration')
})
