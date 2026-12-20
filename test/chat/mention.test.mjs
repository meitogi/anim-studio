// Citing /work paths in the composer without sending anything, run by the
// page's own scripts in jsdom against the real index.html : a gallery card or
// a Fichiers row dragged onto the chat, their « Ajouter au prompt » buttons,
// and Réglages' « Demander à Claude d'ajouter des réglages » (anim:compose).
// Modules run as classic scripts, each in its own block ; what one imports
// from another is handed over through window.

import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import { loadTabs } from '../tabs-dom.mjs'
import { markdown, parseMessage, mentionText } from '../../web/messages.js'

const web = new URL('../../web/', import.meta.url)
const windows = []
after(() => {
	for (const w of windows) w.close()
})

const TYPE = 'application/x-anim-studio-path'
const ANIMS = [{ name: 'nitrites-titre', mtime: 1, duration: 2, fps: 30 }]
const LISTING = {
	dir: '',
	entries: [
		{ name: 'animations', kind: 'dir', mtime: 1, deletable: false },
		{ name: 'notes.txt', kind: 'file', size: 10, mtime: 1, deletable: true },
	],
}
const source = (file) =>
	readFileSync(new URL(file, web), 'utf8')
		.replace(/^import\b[^'"]*['"][^'"]*['"]/gm, '')
		.replace(/^export /gm, '')

function page() {
	const dom = new JSDOM(readFileSync(new URL('index.html', web), 'utf8'), {
		url: 'http://127.0.0.1:26300/',
		runScripts: 'outside-only',
	})
	const w = dom.window
	windows.push(w)
	const sent = []
	w.fetch = async (path) => {
		const body =
			path === '/api/animations'
				? ANIMS
				: path.startsWith('/api/files?dir=')
					? LISTING
					: path === '/api/references'
						? []
						: path === '/api/sessions'
							? []
							: null
		return body ? { ok: true, json: async () => body } : new Promise(() => {})
	}
	w.WebSocket = class {
		static OPEN = 1
		readyState = 1
		addEventListener() {}
		send(m) {
			sent.push(m)
		}
	}
	w.parseMessage = parseMessage
	w.markdown = markdown
	w.mentionText = mentionText
	w.resultCard = () => w.document.createElement('div')
	w.confirmBox = async () => false
	w.deletePath = async () => ''
	w.preview = {
		animationUrl: (n) => `http://127.0.0.1:26301/animations/${n}/`,
		setAnimations() {},
		setReferences() {},
		open() {},
		PREVIEW: 'http://127.0.0.1:26301',
	}
	let shown = null
	w.state = () => ({ name: shown })
	w.post = () => {}
	// projects.js : what app.js and gallery.js call of it.
	w.setSessions = w.setCurrent = w.refreshProjects = w.tagMenu = () => {}
	w.eval(source('copy.js'))
	w.eval(`{\n${source('app.js')}\n}`)
	loadTabs(w)
	w.eval(`{\n${source('files.js')}\nObject.assign(window, { TRASH, dragsPath, mention, sendFile, openDir })\n}`)
	w.eval(`{\n${source('gallery.js')}\n}`)
	w.eval(`{\n${source('params.js')}\n}`)
	const doc = w.document
	const prompt = doc.getElementById('prompt')
	/** A drag event carrying `data` (type → string) ; jsdom has no DataTransfer. */
	const drag = (type, data = {}) => {
		const e = new w.Event(type, { bubbles: true, cancelable: true })
		const store = { ...data }
		Object.defineProperty(e, 'dataTransfer', {
			value: {
				types: Object.keys(store),
				files: [],
				items: [],
				setData: (k, v) => (store[k] = v),
				getData: (k) => store[k] ?? '',
				effectAllowed: '',
				dropEffect: '',
			},
		})
		return { e, store }
	}
	const typed = (text) => {
		prompt.value = text
		prompt.setSelectionRange(text.length, text.length)
	}
	return {
		w,
		doc,
		prompt,
		drag,
		typed,
		sent,
		show: (n) => (shown = n),
		settle: () => new Promise((r) => setTimeout(r, 0)),
	}
}

test('mention : a gallery card dragged onto the chat types @animations/<name>/ in the composer, uploads nothing', async () => {
	const p = page()
	await p.settle()
	const cardEl = p.doc.querySelector('#gallery-list .anim-card')
	assert.equal(cardEl.draggable, true)
	const start = p.drag('dragstart')
	cardEl.dispatchEvent(start.e)
	assert.deepEqual(start.store, { [TYPE]: 'animations/nitrites-titre/' })

	p.typed('Regarde')
	const over = p.drag('dragover', start.store)
	p.doc.querySelector('.chat').dispatchEvent(over.e)
	assert.equal(over.e.defaultPrevented, true, 'the chat accepts it')
	assert.equal(p.doc.querySelector('.chat').classList.contains('dragging'), true, 'drop target shown')
	const drop = p.drag('drop', start.store)
	p.prompt.dispatchEvent(drop.e)
	assert.equal(drop.e.defaultPrevented, true)
	assert.equal(p.prompt.value, 'Regarde @animations/nitrites-titre/ ')
	assert.equal(p.doc.querySelector('.chat').classList.contains('dragging'), false)
	assert.equal(p.doc.activeElement, p.prompt)
	assert.equal(p.doc.querySelector('.attachments').children.length, 0, 'no upload chip')
	assert.deepEqual(p.sent, [], 'nothing sent')

	// A real file drop is still an upload, never a mention.
	const files = p.drag('drop', { Files: '' })
	p.prompt.dispatchEvent(files.e)
	assert.equal(p.prompt.value, 'Regarde @animations/nitrites-titre/ ')
})

test('mention : « Ajouter au prompt » on a card and « @ » on a Fichiers row type the same text ; Fichiers rows drag their path, folders with /', async () => {
	const p = page()
	await p.settle()
	p.typed('')
	const add = [...p.doc.querySelectorAll('#gallery-list .anim-card .actions button')].find(
		(b) => b.textContent === 'Ajouter au prompt',
	)
	add.click()
	assert.equal(p.prompt.value, '@animations/nitrites-titre/ ')
	assert.equal(p.doc.activeElement, p.prompt)

	await p.w.openDir('')
	const row = (name) =>
		[...p.doc.querySelectorAll('#files-list .entry')].find((e) => e.querySelector('.label').textContent === name)
	const dir = p.drag('dragstart')
	row('animations').dispatchEvent(dir.e)
	assert.deepEqual(dir.store, { [TYPE]: 'animations/' })
	const file = p.drag('dragstart')
	row('notes.txt').dispatchEvent(file.e)
	assert.deepEqual(file.store, { [TYPE]: 'notes.txt' })
	assert.equal(row('notes.txt').querySelector('.mention').title, 'Ajouter au prompt')
	row('notes.txt').querySelector('.mention').click()
	assert.equal(p.prompt.value, '@animations/nitrites-titre/ @notes.txt ')
	const drop = p.drag('drop', dir.store)
	p.doc.querySelector('.messages').dispatchEvent(drop.e)
	assert.equal(p.prompt.value, '@animations/nitrites-titre/ @notes.txt @animations/ ')
	assert.deepEqual(p.sent, [])
})

test("compose : « Demander à Claude d'ajouter des réglages » puts the request after what is typed, on its own line, not sent", async () => {
	const p = page()
	p.show('nitrites-titre')
	p.doc.dispatchEvent(new p.w.Event('preview-open'))
	const ask = p.doc.getElementById('params-ask')
	assert.equal(ask.hidden, true, 'not before the animation answers')
	p.doc.dispatchEvent(new p.w.CustomEvent('preview-params', { detail: { params: {}, values: {} } }))
	assert.equal(ask.hidden, false)
	assert.equal(p.doc.getElementById('params-state').textContent, 'Aucun pour cette animation.')
	p.typed('Fais-la plus lente.  ')
	ask.click()
	const request =
		"Ajoute des réglages (le plus possible : textes, couleurs, durées, vitesse, options) à l'animation @animations/nitrites-titre/index.html, avec register({ params, build })."
	assert.equal(p.prompt.value, `Fais-la plus lente.\n${request}`)
	assert.equal(p.doc.activeElement, p.prompt)
	assert.equal(p.prompt.selectionStart, p.prompt.value.length, 'caret at the end')
	p.typed('')
	ask.click()
	assert.equal(p.prompt.value, request, 'an empty composer gets the request alone')
	assert.deepEqual(
		p.sent.filter((m) => JSON.parse(m).type === 'send'),
		[],
		'nothing sent',
	)
})

test('composer : the box grows with its text, whoever writes it (typing, « Demander à Claude… », the send), and the CSS caps it at 10 lines', async () => {
	const p = page()
	await p.settle()
	// jsdom lays nothing out : the box's scrollHeight is its line count × 20 px.
	Object.defineProperty(p.prompt, 'scrollHeight', { get: () => p.prompt.value.split('\n').length * 20 })
	p.prompt.value = 'un\ndeux\ntrois'
	assert.equal(p.prompt.style.height, '60px', 'a write by code')
	p.prompt.value += '\nquatre'
	p.prompt.dispatchEvent(new p.w.Event('input', { bubbles: true }))
	assert.equal(p.prompt.style.height, '80px', 'typing')
	p.doc.dispatchEvent(new p.w.CustomEvent('anim:compose', { detail: { text: 'cinq\nsix' } }))
	assert.equal(p.prompt.style.height, '120px', '« Demander à Claude… »')
	p.doc.getElementById('composer').requestSubmit()
	assert.equal(p.prompt.value, '')
	assert.equal(p.prompt.style.height, '20px', 'sent : back to one line of text (min-height keeps 2)')
	const css = readFileSync(new URL('style.css', web), 'utf8')
	assert.match(css, /\.composer textarea \{[^}]*max-height: calc\(10lh/, 'at most 10 lines, then it scrolls')
	assert.match(css, /\.composer textarea \{[^}]*overflow-y: auto/)
})
