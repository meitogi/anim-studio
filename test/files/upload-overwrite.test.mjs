// « Envoyer des fichiers » on a name the folder already holds : web/files.js asks
// through confirm.js's <dialog> (not the browser's confirm()), « Annuler » sends
// nothing, « Remplacer » sends the file with `overwrite`. web/files.js and
// web/confirm.js run in jsdom against the real index.html, as classic scripts.

import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'

const web = new URL('../../web/', import.meta.url)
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
	for (let i = 0; i < 10; i++) await tick()
}

/** The Files tab with `a.txt` already in /work ; `sent` records each XMLHttpRequest the page opens. */
async function studio() {
	const dom = new JSDOM(readFileSync(new URL('index.html', web), 'utf8'), {
		url: 'http://127.0.0.1:26300/',
		runScripts: 'outside-only',
	})
	const w = dom.window
	windows.push(w)
	// jsdom has no <dialog> methods : the shape confirm.js uses.
	w.HTMLDialogElement.prototype.showModal = function () {
		this.open = true
	}
	w.HTMLDialogElement.prototype.close = function () {
		this.open = false
		this.dispatchEvent(new w.Event('close'))
	}
	w.fetch = async () => ({
		ok: true,
		status: 200,
		json: async () => ({ dir: '', entries: [{ name: 'a.txt', kind: 'file', size: 1, mtime: 1 }] }),
	})
	const sent = []
	w.XMLHttpRequest = class {
		upload = {}
		open(method, url) {
			this.method = method
			this.url = url
		}
		send(body) {
			sent.push({ method: this.method, url: this.url, body })
			this.status = 201
			this.responseText = '{}'
			this.onload()
		}
	}
	let confirmCalls = 0
	w.confirm = () => {
		confirmCalls++
		return true
	}
	Object.assign(w, w.eval(module('confirm.js', 'confirmBox, deletePath')))
	Object.assign(w, {
		openKind() {},
		showKind() {},
		activeTab: () => null,
		closeTab() {},
		onBeforeClose() {},
		setDirty() {},
		setTitle() {},
		mentionText: (p) => p,
	})
	w.eval(`{\n${source('files.js')}\n}`)
	await settle()
	return { w, sent, confirmCalls: () => confirmCalls }
}

/** Picks `name` in « Envoyer des fichiers ». */
async function pick(w, name) {
	const input = w.document.getElementById('files-pick')
	Object.defineProperty(input, 'files', { value: [new w.File(['neuf'], name)], configurable: true })
	input.dispatchEvent(new w.Event('change'))
	await settle()
}

const dialog = (w) => w.document.querySelector('dialog.confirm-dialog')
const click = (w, text) => [...dialog(w).querySelectorAll('button')].find((b) => b.textContent === text).click()

test('an existing name opens the studio dialog, and « Annuler » sends nothing', async () => {
	const { w, sent, confirmCalls } = await studio()
	await pick(w, 'a.txt')
	const box = dialog(w)
	assert.ok(box?.open, 'a <dialog> is open')
	assert.match(box.textContent, /« a\.txt » existe déjà dans ce dossier/)
	assert.deepEqual(
		[...box.querySelectorAll('button')].map((b) => b.textContent),
		['Annuler', 'Remplacer'],
	)
	click(w, 'Annuler')
	await settle()
	assert.equal(dialog(w), null, 'the dialog is gone')
	assert.deepEqual(sent, [], 'no request')
	assert.equal(w.document.querySelectorAll('#files-uploads li').length, 0, 'no progress row left')
	assert.equal(confirmCalls(), 0, "the browser's confirm() is not used")
})

test('« Remplacer » sends the file with overwrite', async () => {
	const { w, sent } = await studio()
	await pick(w, 'a.txt')
	click(w, 'Remplacer')
	await settle()
	assert.equal(sent.length, 1)
	assert.equal(sent[0].method, 'POST')
	assert.equal(sent[0].url, '/api/files/upload?dir=&name=a.txt&overwrite=1')
	assert.equal(await sent[0].body.text(), 'neuf', 'the file itself is the body')
})

test('a new name is sent without asking, and without overwrite', async () => {
	const { w, sent } = await studio()
	await pick(w, 'b.txt')
	assert.equal(dialog(w), null)
	assert.equal(sent[0].url, '/api/files/upload?dir=&name=b.txt')
})
