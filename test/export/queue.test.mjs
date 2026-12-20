// The exports queue, run by the page's own export.js and queue.js in jsdom
// against the real index.html (each a classic script, its imports given as
// globals). export.js : « Exporter » adds a job and returns at once, its
// arrow's « Exporter et télécharger » adds one to download. queue.js : one
// job at a time in order, cancel (waiting or running), the result lines,
// « Télécharger », the header counter, the notifications. jsdom has no
// WebCodecs nor a preview origin : encodeJob() (the job's own frame +
// encode) is replaced by a promise the test settles.

import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'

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

const INFO = { duration: 2, fps: 30, width: 1920, height: 1080 }
const settle = async (n = 4) => {
	for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0))
}

function dom() {
	const d = new JSDOM(html, { url: 'http://127.0.0.1:26300/', runScripts: 'outside-only' })
	windows.push(d.window)
	return d.window
}

/** export.js alone : what « Exporter » hands to the queue. */
function bar({ unsupported = '', background = 'checker' } = {}) {
	const w = dom()
	const added = []
	w.preview = {
		state: () => ({ name: 'exemple', info: INFO, values: { title: 'Bonjour' }, background }),
		CHROMA_GREEN: '#00b140',
	}
	w.document.addEventListener('anim:export', (e) => added.push(JSON.parse(JSON.stringify(e.detail))))
	w.document.getElementById('side-panel').hidden = w.document.querySelector('[data-panel="preview"]').hidden = false
	w.eval(source('export.js'))
	w.unsupported = async () => unsupported
	return { w, $: (id) => w.document.getElementById(id), added }
}

/**
 * queue.js alone, with encodeJob() answering through `jobs[i].resolve / reject` ; with `realEncodeJob`
 * the page's own encodeJob() runs instead, in a jsdom iframe, and encode() records its arguments.
 */
function queue({ saveOk = true, focused = false, taken = {}, realEncodeJob = false } = {}) {
	const w = dom()
	w.document.hasFocus = () => focused
	const encoded = []
	const notes = []
	const downloads = []
	const fetched = []
	Object.assign(w, {
		fileName: (name, ext) => `${name}.${ext}`,
		size: () => '2 ko',
		warning: () => '',
		save: async (file, blob) => {
			fetched.push({ file, type: blob.type })
			if (!saveOk) throw new Error('HTTP 500')
			return `exports/${taken[file] || file}`
		},
		encode: () => assert.fail('encode is reached through encodeJob only'),
		PREVIEW: 'http://127.0.0.1:26301',
		animationUrl: (name) => `http://127.0.0.1:26301/animations/${name}/`,
		frameAt: () => assert.fail('no frame in jsdom'),
		notify: (title, body) => notes.push({ title, body }),
	})
	w.URL.createObjectURL = () => 'blob:http://127.0.0.1:26300/1'
	w.URL.revokeObjectURL = () => {}
	w.HTMLAnchorElement.prototype.click = function () {
		downloads.push({ file: this.download, href: this.href })
	}
	w.eval(source('queue.js'))
	if (!realEncodeJob)
		w.encodeJob = (job, onProgress) =>
			new Promise((resolve, reject) => {
				const entry = {
					job,
					onProgress,
					resolve: () => resolve({ blob: new w.Blob(['x'], { type: `video/${job.format}` }), check: {}, info: INFO }),
					reject,
				}
				job.controller.signal.addEventListener('abort', () => reject(new w.DOMException('annulé', 'AbortError')))
				encoded.push(entry)
			})
	const $ = (id) => w.document.getElementById(id)
	const rows = () =>
		[...w.document.querySelectorAll('#exports-list .export-job')].map((li) => ({
			name: li.querySelector('.export-job-name').textContent,
			state: li.dataset.state,
			label: li.querySelector('.export-job-state').textContent,
			text: li.querySelector('.export-job-text').hidden ? '' : li.querySelector('.export-job-text').textContent,
		}))
	const add = (name, format = 'webm', toDisk = false, extra = {}) =>
		w.document.dispatchEvent(
			new w.CustomEvent('anim:export', { detail: { name, format, values: {}, fill: null, toDisk, ...extra } }),
		)
	return { w, $, encoded, notes, downloads, fetched, rows, add }
}

test('export bar : « Exporter » hands the job to the queue at once, with the values and background on screen', async () => {
	const p = bar()
	p.$('export-format').value = 'webm'
	p.$('export-start').click()
	await settle()
	assert.deepEqual(
		p.added,
		[
			{
				name: 'exemple',
				format: 'webm',
				fps: INFO.fps,
				blur: 0,
				values: { title: 'Bonjour' },
				fill: null,
				toDisk: false,
			},
		],
		"the animation's own frame rate, no blur by default",
	)
	assert.equal(p.$('export-blur').value, '', 'motion blur is off by default')
	assert.equal(
		p.$('export-status').textContent,
		"exemple.webm ajouté aux exports : tu peux continuer pendant l'encodage.",
	)
	assert.equal(p.$('export-queue').hidden, false, '« Voir les exports » beside it')

	const g = bar({ background: 'green' })
	g.$('export-format').value = 'mp4'
	g.$('export-start').click()
	await settle()
	assert.equal(g.added[0].fill, '#00b140', 'MP4 over the green background flattens on green')

	const f = bar()
	f.$('export-fps').value = '60'
	f.$('export-start').click()
	await settle()
	assert.equal(f.added[0].fps, 60, 'a frame rate picked on the bar goes with the job')
})

test('export bar : « Flou de mouvement » says what it costs and goes with the job', async () => {
	const p = bar()
	const blur = p.$('export-blur')
	assert.deepEqual(
		[...blur.options].map((o) => [o.value, o.textContent]),
		[
			['', 'Sans flou'],
			['4', 'Flou léger ×4'],
			['8', 'Flou fort ×8'],
			['32', 'Flou film ×32 (lent)'],
		],
	)
	assert.match(blur.title, /180°/, 'the tooltip names the shutter')
	blur.value = '8'
	blur.dispatchEvent(new p.w.Event('change'))
	assert.equal(p.$('export-status').textContent, "Flou de mouvement ×8 : l'export prend environ 8 fois plus de temps.")
	blur.value = '4'
	blur.dispatchEvent(new p.w.Event('change'))
	p.$('export-start').click()
	await settle()
	assert.equal(p.added[0].blur, 4)
	assert.equal(
		p.$('export-status').textContent,
		"exemple-flou4.mp4 ajouté aux exports : tu peux continuer pendant l'encodage. Flou de mouvement ×4 : l'export prend environ 4 fois plus de temps.",
	)
	blur.value = ''
	blur.dispatchEvent(new p.w.Event('change'))
	assert.equal(p.$('export-status').textContent, '', 'back to no blur : nothing to say')
})

test('export bar : the arrow opens « Exporter et télécharger », Esc closes it, the choice queues a download', async () => {
	const p = bar()
	const more = p.$('export-more')
	more.click()
	assert.equal(p.$('export-menu').hidden, false)
	assert.equal(more.getAttribute('aria-expanded'), 'true')
	const item = p.$('export-download-now')
	assert.equal(p.w.document.activeElement, item)
	p.w.document.dispatchEvent(new p.w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
	assert.equal(p.$('export-menu').hidden, true)
	assert.equal(p.w.document.activeElement, more)
	more.click()
	p.$('export-format').value = 'mp4'
	item.click()
	assert.equal(p.$('export-menu').hidden, true, 'the menu closes on its choice')
	await settle()
	assert.deepEqual(
		p.added.map((a) => [a.format, a.toDisk, a.fill]),
		[['mp4', true, '#000']],
	)
})

test('export bar : a format the browser cannot encode is said on the bar, nothing is queued', async () => {
	const p = bar({
		unsupported: "Ce navigateur ne sait pas encoder en H.264. Essaie l'autre format, ou Chrome / Edge à jour.",
	})
	p.$('export-format').value = 'mp4'
	p.$('export-start').click()
	await settle()
	assert.equal(p.added.length, 0)
	assert.match(p.$('export-status').textContent, /ne sait pas encoder en H\.264/)
})

test('queue : jobs run one at a time in order ; each ends saved with its line, « Télécharger » and a notification', async () => {
	const q = queue()
	q.add('exemple')
	q.add('nitrites')
	await settle()
	assert.equal(q.encoded.length, 1, 'the second waits for the first')
	assert.equal(q.encoded[0].job.name, 'exemple')
	assert.equal(q.$('exports-count').hidden, false)
	assert.equal(q.$('exports-count').textContent, '2')
	assert.equal(q.$('exports-empty').hidden, true)
	q.encoded[0].onProgress(0.42)
	// Newest on top.
	assert.deepEqual(q.rows(), [
		{ name: 'nitrites', state: 'waiting', label: 'En attente', text: '' },
		{ name: 'exemple', state: 'running', label: '42 %', text: '' },
	])
	q.encoded[0].resolve()
	await settle()
	assert.equal(q.encoded.length, 2, 'the second starts when the first ends')
	assert.equal(q.encoded[1].job.name, 'nitrites')
	assert.deepEqual(q.fetched, [{ file: 'exemple.webm', type: 'video/webm' }])
	const first = q.rows()[1]
	assert.equal(first.state, 'done')
	assert.equal(first.label, 'Terminé')
	assert.match(first.text, /^Enregistré dans \/work\/exports\/exemple\.webm · 2,0 s · 2 ko · en \d+,\d s$/)
	const link = q.w.document.querySelectorAll('#exports-list .export-job')[1].querySelector('a')
	assert.equal(link.hidden, false)
	assert.equal(link.getAttribute('href'), '/api/files/raw?path=exports%2Fexemple.webm&download=1')
	assert.equal(link.download, 'exemple.webm')
	assert.equal(q.$('exports-count').textContent, '1')
	assert.deepEqual(
		q.notes.map((n) => n.title),
		['Export terminé : exemple.webm'],
	)
	assert.equal(q.downloads.length, 0, 'nothing downloaded by default')
	q.encoded[1].resolve()
	await settle()
	assert.equal(q.$('exports-count').hidden, true, 'no counter once everything is done')
	assert.deepEqual(
		q.notes.map((n) => n.title),
		['Export terminé : exemple.webm', 'Export terminé : nitrites.webm'],
	)
})

test('queue : the end of a job shows a toast ; the desktop notification only when the tab is not in front', async () => {
	const q = queue({ focused: true })
	q.add('exemple')
	await settle()
	q.encoded[0].resolve()
	await settle()
	assert.equal(q.notes.length, 0, 'tab in front : the toast only')
	const toasts = () => [...q.w.document.querySelectorAll('.toasts .toast')]
	assert.equal(toasts().length, 1)
	const t = toasts()[0]
	assert.equal(t.querySelector('.toast-text').textContent, 'Export terminé : exemple.webm')
	assert.equal(t.classList.contains('failed'), false)
	assert.equal(t.parentElement.getAttribute('role'), 'status')
	assert.equal(q.$('exports-pop').hidden, true)
	t.querySelector('.link').click()
	assert.equal(q.$('exports-pop').hidden, false, '« Voir dans Exports » opens the popover')
	assert.equal(toasts().length, 0, 'and the toast goes')

	q.add('casse')
	await settle()
	q.encoded[1].reject(new Error('boom'))
	await settle()
	const failed = toasts()[0]
	assert.equal(failed.querySelector('.toast-text').textContent, 'Export échoué : casse.webm')
	assert.equal(failed.classList.contains('failed'), true)
	failed.querySelector('.toast-close').click()
	assert.equal(toasts().length, 0, '× closes it')
})

test('queue : a taken name comes back from the server as name-2 : the row, the link and the toast say so', async () => {
	const q = queue({ taken: { 'exemple-flou4.mp4': 'exemple-flou4-2.mp4' } })
	q.w.fileName = (name, ext, blur) => `${name}${blur ? `-flou${blur}` : ''}.${ext}`
	q.add('exemple', 'mp4', false, { blur: 4 })
	await settle()
	q.encoded[0].resolve()
	await settle()
	assert.deepEqual(q.fetched, [{ file: 'exemple-flou4.mp4', type: 'video/mp4' }])
	assert.match(q.rows()[0].text, /^Enregistré dans \/work\/exports\/exemple-flou4-2\.mp4 · /)
	assert.equal(q.w.document.querySelector('#exports-list .export-job a').download, 'exemple-flou4-2.mp4')
	assert.equal(q.w.document.querySelector('.toasts .toast-text').textContent, 'Export terminé : exemple-flou4-2.mp4')
})

test('queue : « Annuler » drops a waiting job, stops the running one ; the next starts, no notification', async () => {
	const q = queue()
	q.add('a')
	q.add('b')
	q.add('c')
	await settle()
	const cancel = (name) =>
		[...q.w.document.querySelectorAll('#exports-list .export-job')]
			.find((li) => li.querySelector('.export-job-name').textContent === name)
			.querySelector('button')
			.click()
	cancel('b')
	assert.equal(q.rows().find((r) => r.name === 'b').label, 'Annulé')
	cancel('a')
	await settle()
	assert.equal(q.encoded[0].job.controller.signal.aborted, true)
	assert.deepEqual(
		q.rows().map((r) => [r.name, r.state]),
		[
			['c', 'running'],
			['b', 'cancelled'],
			['a', 'cancelled'],
		],
	)
	assert.deepEqual(
		q.encoded.map((e) => e.job.name),
		['a', 'c'],
		'the cancelled waiting job is never encoded',
	)
	assert.equal(q.notes.length, 0)
	// A finished job leaves the list on « Retirer de la liste ».
	const a = [...q.w.document.querySelectorAll('#exports-list .export-job')].find(
		(li) => li.querySelector('.export-job-name').textContent === 'a',
	)
	a.querySelector('.link').click()
	assert.deepEqual(
		q.rows().map((r) => r.name),
		['c', 'b'],
	)
})

test('queue : « Exporter et télécharger » downloads when done ; a failure says it and notifies', async () => {
	const q = queue()
	q.add('exemple', 'mp4', true)
	await settle()
	q.encoded[0].resolve()
	await settle()
	assert.deepEqual(q.downloads, [{ file: 'exemple.mp4', href: 'blob:http://127.0.0.1:26300/1' }])
	assert.equal(q.fetched.length, 0, 'nothing sent to /work')
	assert.match(q.rows()[0].text, /^exemple\.mp4 téléchargé · 2,0 s · /)

	q.add('casse')
	await settle()
	q.encoded[1].reject(new Error('boom'))
	await settle()
	assert.deepEqual(q.rows()[0], { name: 'casse', state: 'error', label: 'Échoué', text: "L'export a échoué : boom" })
	assert.deepEqual(q.notes.at(-1), { title: 'Export échoué : casse.webm', body: "L'export a échoué : boom" })

	const r = queue({ saveOk: false })
	r.add('exemple')
	await settle()
	r.encoded[0].resolve()
	await settle()
	assert.equal(r.rows()[0].text, "L'enregistrement dans /work a échoué (HTTP 500) : la vidéo reste téléchargeable.")
	assert.equal(r.w.document.querySelector('#exports-list a').hidden, false)
})

test('queue : a blurred job says « flou ×N » on its line and hands its blur to the encoder', async () => {
	const q = queue()
	q.add('nitrites', 'webm', false, { fps: 30, blur: 4 })
	q.add('exemple', 'mp4', true, { fps: 60 })
	await settle()
	const formats = [...q.w.document.querySelectorAll('#exports-list .export-job-format')].map((e) => e.textContent)
	assert.deepEqual(formats, ['MP4 · 60 i/s · à télécharger', 'WebM · 30 i/s · flou ×4'])
	assert.equal(q.encoded[0].job.blur, 4)
})

test("queue : the page's own encodeJob() hands the job's blur, fill and frame rate to encode()", async () => {
	const q = queue({ realEncodeJob: true })
	const calls = []
	q.w.encode = async (args) => {
		calls.push(args)
		return { blob: new q.w.Blob(['x'], { type: 'video/webm' }), check: {} }
	}
	q.add('nitrites', 'webm', false, { fps: 30, blur: 4, fill: '#00b140' })
	await settle()
	// The animation's frame answers « ready » from the preview origin, as the real one does.
	const frame = q.w.document.querySelector('iframe.export-frame')
	assert.ok(frame, 'encodeJob made its frame')
	assert.equal(frame.src, 'http://127.0.0.1:26301/animations/nitrites/')
	q.w.dispatchEvent(
		new q.w.MessageEvent('message', {
			origin: 'http://127.0.0.1:26301',
			source: frame.contentWindow,
			data: { type: 'anim:ready', params: {}, duration: 2, fps: 60, width: 1920, height: 1080 },
		}),
	)
	await settle()
	assert.equal(calls.length, 1)
	const { format, info, fill, blur } = calls[0]
	assert.deepEqual(JSON.parse(JSON.stringify({ format, info, fill, blur })), {
		format: 'webm',
		info: { duration: 2, fps: 30, width: 1920, height: 1080 },
		fill: '#00b140',
		blur: 4,
	})
	assert.equal(typeof calls[0].frame, 'function')
})

test('queue : the header popover opens and closes (button, Esc, a click outside)', () => {
	const q = queue()
	const toggle = q.$('exports-toggle')
	toggle.click()
	assert.equal(q.$('exports-pop').hidden, false)
	assert.equal(toggle.getAttribute('aria-expanded'), 'true')
	q.w.document.dispatchEvent(new q.w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
	assert.equal(q.$('exports-pop').hidden, true)
	toggle.click()
	q.$('messages').click()
	assert.equal(q.$('exports-pop').hidden, true)
	// Aperçu's « Voir les exports » opens it (the header is under the panel when narrow).
	q.$('export-queue').click()
	assert.equal(q.$('exports-pop').hidden, false)
	assert.ok(!q.$('menu').contains(toggle), '« Exports » is not inside the menu')
})

test('export : the frame check sentences', () => {
	const p = bar()
	const { warning } = p.w
	assert.equal(warning({ still: false, empty: 0, firstEmpty: null }, 60), '')
	assert.match(warning({ still: true, empty: 0, firstEmpty: null }, 60), /toutes les images sont identiques/)
	assert.match(warning({ still: true, empty: 60, firstEmpty: 0 }, 60), /toutes les images sont vides/)
	assert.equal(
		warning({ still: false, empty: 40, firstEmpty: 1 }, 60),
		'Attention : 40 images sur 60 sont vides (image vide à 1,0 s).',
	)
	assert.equal(warning({ still: false, empty: 10, firstEmpty: 0 }, 60), '', 'a fade-in from nothing is normal')
})

test('« Exporter » : the job is queued whatever the motion setting ; the chip flies only without reduced motion, the counter pulses', async () => {
	for (const reduce of [false, true]) {
		const p = queue()
		const ids = []
		p.w.matchMedia = (q) => ({ matches: reduce && q === '(prefers-reduced-motion: reduce)' })
		p.w.Element.prototype.animate = function (frames, o) {
			ids.push(o.id)
			const a = { onfinish: null, oncancel: null }
			if (o.id === 'export-flight') queueMicrotask(() => a.onfinish?.())
			return a
		}
		// jsdom lays nothing out : « Exporter » and « Exports » are given a box.
		for (const id of ['export-start', 'exports-toggle']) p.$(id).getClientRects = () => [{}]
		p.add('exemple')
		await settle()
		assert.deepEqual(
			p.rows().map((r) => r.name),
			['exemple'],
			`queued (reduced motion : ${reduce})`,
		)
		assert.equal(p.encoded.length, 1, 'and started')
		assert.deepEqual(ids, reduce ? ['export-pulse'] : ['export-flight', 'export-pulse'])
		assert.equal(p.w.document.querySelector('.export-flight'), null, 'the chip is gone once landed')
	}
})

test("queue : leaving the page while a video encodes gets the browser's warning, not once it is done", async () => {
	const q = queue()
	const leave = () => {
		const e = new q.w.Event('beforeunload', { cancelable: true })
		q.w.dispatchEvent(e)
		return e.defaultPrevented
	}
	assert.equal(leave(), false, 'no export : the page leaves freely')
	q.add('exemple')
	await settle()
	assert.equal(q.rows()[0].state, 'running')
	assert.equal(leave(), true, 'an export running : the browser asks first')
	q.encoded[0].resolve()
	await settle(8)
	assert.equal(q.rows()[0].state, 'done')
	assert.equal(leave(), false, 'done : nothing to lose')
})
