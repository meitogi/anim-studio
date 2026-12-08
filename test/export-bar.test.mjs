// The export bar, run by the page's own export.js in jsdom against the real
// index.html : « Exporter » encodes then saves in /work/exports/ with a
// « Télécharger » link after, its arrow opens a menu with « Exporter et
// télécharger » (Esc closes it), the frame check's sentence
// lands on the status line, and the stage is given back after the export.
// jsdom has no WebCodecs : encode() and unsupported() are replaced after
// export.js is evaluated (classic script, its imports given as globals).

import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'

const web = new URL('../web/', import.meta.url)
const windows = []
after(() => {
	for (const w of windows) w.close()
})

const INFO = { duration: 2, fps: 30, width: 1920, height: 1080 }

function page({ check = { still: false, empty: 0, firstEmpty: null }, save = { ok: true, path: 'exports/exemple.webm' } } = {}) {
	const dom = new JSDOM(readFileSync(new URL('index.html', web), 'utf8'), { url: 'http://127.0.0.1:26300/', runScripts: 'outside-only' })
	const w = dom.window
	windows.push(w)
	const posted = []
	const downloads = []
	const fetched = []
	w.preview = { state: () => ({ name: 'exemple', info: INFO, background: 'checker' }), frameAt: async () => null, post: m => posted.push(JSON.parse(JSON.stringify(m))), CHROMA_GREEN: '#00b140' }
	w.URL.createObjectURL = () => 'blob:http://127.0.0.1:26300/1'
	w.URL.revokeObjectURL = () => {}
	w.HTMLAnchorElement.prototype.click = function () {
		downloads.push({ file: this.download, href: this.href })
	}
	w.fetch = async (url, init) => {
		fetched.push({ url, method: init.method, type: init.headers['content-type'] })
		return { ok: save.ok, status: save.ok ? 200 : 500, json: async () => ({ path: save.path }) }
	}
	w.document.getElementById('preview-time').textContent = '1.25 s / 2.00 s'
	// The Aperçu view on screen (focus does not reach a hidden subtree).
	w.document.getElementById('side-panel').hidden = w.document.querySelector('[data-panel="preview"]').hidden = false
	w.eval(readFileSync(new URL('export.js', web), 'utf8').replace(/^import .*$/gm, '').replace(/^export /gm, ''))
	w.unsupported = async () => ''
	w.encode = async ({ onProgress }) => {
		onProgress(1)
		return { blob: new w.Blob(['x'.repeat(2000)]), check }
	}
	const $ = id => w.document.getElementById(id)
	const settle = () => new Promise(r => setTimeout(r, 0))
	return { w, $, posted, downloads, fetched, settle }
}

test('export : « Exporter » encodes then saves in /work/exports/, offers « Télécharger » and gives the stage back', async () => {
	const p = page()
	p.$('export-format').value = 'webm'
	p.$('export-start').click()
	for (let i = 0; i < 4; i++) await p.settle()
	assert.deepEqual(p.fetched, [{ url: '/api/exports/exemple.webm', method: 'POST', type: 'video/webm' }])
	assert.match(p.$('export-status').textContent, /^Enregistré dans \/work\/exports\/exemple\.webm · 2,0 s · 2 ko · en \d+,\d s$/)
	assert.equal(p.downloads.length, 0, 'nothing downloaded by default')
	assert.equal(p.$('export-download').hidden, false)
	assert.equal(p.$('export-download').textContent, 'Télécharger')
	assert.equal(p.$('export-download').download, 'exemple.webm')
	assert.equal(p.$('export-progress').hidden, true)
	assert.deepEqual(p.posted, [{ type: 'anim:play', t: 1.25 }], 'the stage plays again from where it was')
})

test('export : the arrow opens « Exporter et télécharger », Esc closes it, the choice downloads at once', async () => {
	const p = page()
	const more = p.$('export-more')
	assert.equal(more.getAttribute('aria-haspopup'), 'menu')
	more.click()
	assert.equal(p.$('export-menu').hidden, false)
	assert.equal(more.getAttribute('aria-expanded'), 'true')
	const item = p.$('export-download-now')
	assert.equal(item.textContent, 'Exporter et télécharger')
	assert.equal(p.w.document.activeElement, item)
	p.w.document.dispatchEvent(new p.w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
	assert.equal(p.$('export-menu').hidden, true)
	assert.equal(more.getAttribute('aria-expanded'), 'false')
	assert.equal(p.w.document.activeElement, more)

	more.click()
	p.$('export-format').value = 'mp4'
	item.click()
	assert.equal(p.$('export-menu').hidden, true, 'the menu closes on its choice')
	for (let i = 0; i < 3; i++) await p.settle()
	assert.deepEqual(p.downloads, [{ file: 'exemple.mp4', href: 'blob:http://127.0.0.1:26300/1' }])
	assert.match(p.$('export-status').textContent, /^exemple\.mp4 téléchargé · 2,0 s · /)
	assert.equal(p.$('export-download').textContent, 'Télécharger à nouveau')
	assert.equal(p.fetched.length, 0, 'nothing sent to /work')
})

test('export : a frozen animation is named on the status line ; a refused save still offers the video', async () => {
	const p = page({ check: { still: true, empty: 0, firstEmpty: null } })
	p.$('export-more').click()
	p.$('export-download-now').click()
	for (let i = 0; i < 3; i++) await p.settle()
	assert.match(p.$('export-status').textContent, / — Attention : toutes les images sont identiques/)

	const q = page({ save: { ok: false } })
	q.$('export-start').click()
	for (let i = 0; i < 4; i++) await q.settle()
	assert.equal(q.$('export-status').textContent, 'L\'enregistrement dans /work a échoué (HTTP 500) : la vidéo reste téléchargeable.')
	assert.equal(q.$('export-download').hidden, false)
})

test('export : the frame check sentences', () => {
	const p = page()
	const { warning } = p.w
	assert.equal(warning({ still: false, empty: 0, firstEmpty: null }, 60), '')
	assert.match(warning({ still: true, empty: 0, firstEmpty: null }, 60), /toutes les images sont identiques/)
	assert.match(warning({ still: true, empty: 60, firstEmpty: 0 }, 60), /toutes les images sont vides/)
	assert.equal(warning({ still: false, empty: 40, firstEmpty: 1 }, 60), 'Attention : 40 images sur 60 sont vides (image vide à 1,0 s).')
	assert.equal(warning({ still: false, empty: 10, firstEmpty: 0 }, 60), '', 'a fade-in from nothing is normal')
})
