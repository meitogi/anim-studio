// The folded sessions rail, run by the page's own app.js in jsdom : every
// session gets two letters that tell it apart from the others (« Crée … » and
// « Crée l'animation … » were both « C »), the full title in its tooltip.

import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import { markdown, parseMessage } from '../../web/messages.js'

const web = new URL('../../web/', import.meta.url)
const windows = []
after(() => {
	for (const w of windows) w.close()
})

const TITLES = [
	'Crée animations/essai-confetti/ : 3 s de confettis',
	"Crée l'animation de la séquence S01",
	'/planifier-video Planifie une vidéo',
	'Quel est le mot de contrôle',
	'Quelle phrase exacte',
	'Crée encore',
	'Crée encore une',
	'Ok',
	'',
]

test('rail : two letters per session, never the same twice, the title as tooltip', async () => {
	const dom = new JSDOM(readFileSync(new URL('index.html', web), 'utf8'), {
		url: 'http://127.0.0.1:26300/',
		runScripts: 'outside-only',
	})
	const w = dom.window
	windows.push(w)
	const sessions = TITLES.map((title, i) => ({ id: `s${i}`, title, lastModified: 1_765_000_000_000 }))
	// No project : the flat list.
	w.fetch = (path) =>
		path === '/api/sessions'
			? Promise.resolve({ ok: true, json: async () => sessions })
			: path === '/api/projects'
				? Promise.resolve({ ok: true, json: async () => [] })
				: new Promise(() => {})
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
	// projects.js draws the rail ; app.js hands it the sessions.
	Object.assign(w, w.eval(`(() => {${source('projects.js')}\nreturn { setSessions, setCurrent, refreshProjects } })()`))
	w.eval(source('copy.js'))
	// Eval code keeps its consts to itself : app.js's receive() is handed out.
	w.eval(`{\n${source('app.js')}\nwindow.receive = receive\n}`)
	await new Promise((r) => setTimeout(r, 10))
	const buttons = [...w.document.querySelectorAll('#session-list .session-open')]
	const labels = buttons.map((b) => b.querySelector('.initial').textContent)
	assert.deepEqual(labels, ['CA', 'CL', 'PV', 'QE', 'QP', 'CE', 'C2', 'OK', 'ST'])
	assert.equal(new Set(labels).size, labels.length)
	assert.equal(buttons[1].title, TITLES[1])
	assert.equal(buttons[8].title, 'Sans titre')
})

/** The studio's rail in jsdom, flat (no project) ; `reduced` : prefers-reduced-motion. */
async function rail(sessions, { reduced = false } = {}) {
	const dom = new JSDOM(readFileSync(new URL('index.html', web), 'utf8'), {
		url: 'http://127.0.0.1:26300/',
		runScripts: 'outside-only',
	})
	const w = dom.window
	windows.push(w)
	const fetched = []
	w.fetch = (path) => {
		fetched.push(path)
		return path === '/api/sessions'
			? Promise.resolve({ ok: true, json: async () => sessions })
			: path === '/api/projects'
				? Promise.resolve({ ok: true, json: async () => [] })
				: new Promise(() => {})
	}
	w.WebSocket = class {
		static OPEN = 1
		readyState = 0
		addEventListener() {}
	}
	w.matchMedia = (query) => ({ matches: reduced && query === '(prefers-reduced-motion: reduce)' })
	// jsdom lays nothing out : a row's top is its place in the list ; animate() is recorded.
	const played = []
	w.HTMLElement.prototype.getBoundingClientRect = function () {
		const li = this.closest('li.session')
		const all = li ? [...li.parentNode.children] : []
		return { top: li ? all.indexOf(li) * 40 : 0, left: 0, width: 200, height: 40 }
	}
	w.HTMLElement.prototype.animate = function (frames, options) {
		played.push({
			id: this.dataset.id,
			from: frames[0].transform,
			to: frames[1].transform,
			duration: options.duration,
			easing: options.easing,
		})
	}
	w.parseMessage = parseMessage
	w.markdown = markdown
	w.resultCard = () => w.document.createElement('div')
	const source = (file) =>
		readFileSync(new URL(file, web), 'utf8')
			.replace(/^import\b[^'"]*['"][^'"]*['"]/gm, '')
			.replace(/^export /gm, '')
	Object.assign(
		w,
		w.eval(`(() => {${source('projects.js')}\nreturn { setSessions, setCurrent, setStatus, refreshProjects } })()`),
	)
	w.eval(source('copy.js'))
	// Eval code keeps its consts to itself : app.js's receive() is handed out.
	w.eval(`{\n${source('app.js')}\nwindow.receive = receive\n}`)
	await new Promise((r) => setTimeout(r, 10))
	const ids = () => [...w.document.querySelectorAll('#session-list li.session')].map((li) => li.dataset.id)
	return { w, played, ids, fetched }
}

const LIST = ['a', 'b', 'c', 'd'].map((id, i) => ({
	id,
	title: `Session ${id}`,
	lastModified: 1_765_000_000_000 - i * 1000,
}))

test('rail : « en cours » with its seconds, « attend ta réponse » for a waiting one ; the marks follow the status', async () => {
	const { w } = await rail(LIST)
	const now = Date.now()
	w.receive({
		type: 'status',
		now,
		sessions: [
			{ id: 'a', running: true, since: now - 42_000, waiting: false },
			{ id: 'c', running: true, since: now - 5000, waiting: true },
			{ id: 'd', running: false, since: null, waiting: false },
			{ id: null, running: true, since: now, waiting: false },
		],
	})
	const row = (id) => w.document.querySelector(`#session-list .session-open[data-id="${id}"]`)
	assert.equal(row('a').dataset.live, 'running')
	assert.equal(row('a').querySelector('.session-live .working-verb').textContent, 'en cours')
	assert.equal(row('a').querySelector('.session-live .working-time').textContent, '42 s')
	assert.ok(row('a').querySelector('.session-live .working-mark'), "the working line's mark")
	assert.equal(row('c').dataset.live, 'waiting')
	assert.equal(row('c').querySelector('.session-wait').textContent, 'attend ta réponse')
	assert.equal(row('c').querySelector('.working-verb'), null)
	for (const id of ['b', 'd']) assert.equal(row(id).querySelector('.session-live'), null, `${id} : nothing`)
	// A redraw of the rail keeps them ; a status without them takes them off.
	w.setSessions(LIST)
	assert.equal(row('a').dataset.live, 'running')
	w.receive({ type: 'status', now, sessions: [] })
	assert.equal(w.document.querySelectorAll('#session-list .session-live').length, 0)
	assert.equal(row('a').dataset.live, undefined)
})

test('rail : a session a message moves slides to its place (FLIP, 200 ms ease-out) ; the others slide too ; same order, no motion', async () => {
	const { w, played, ids } = await rail(LIST)
	assert.deepEqual(ids(), ['a', 'b', 'c', 'd'])
	w.setSessions([LIST[0], LIST[1], LIST[2], LIST[3]])
	assert.deepEqual(played, [], 'same order : nothing moves')
	w.setSessions([LIST[2], LIST[0], LIST[1], LIST[3]])
	assert.deepEqual(ids(), ['c', 'a', 'b', 'd'])
	assert.deepEqual(played, [
		{ id: 'c', from: 'translateY(80px)', to: 'none', duration: 200, easing: 'ease-out' },
		{ id: 'a', from: 'translateY(-40px)', to: 'none', duration: 200, easing: 'ease-out' },
		{ id: 'b', from: 'translateY(-40px)', to: 'none', duration: 200, easing: 'ease-out' },
	])
})

test('rail : prefers-reduced-motion — the new order at once, no motion', async () => {
	const { w, played, ids } = await rail(LIST, { reduced: true })
	w.setSessions([LIST[3], LIST[0], LIST[1], LIST[2]])
	assert.deepEqual(ids(), ['d', 'a', 'b', 'c'])
	assert.deepEqual(played, [])
})

test('rail : a turn that starts or ends in any session fetches the list again (its place may change) ; a status with the same running sessions does not', async () => {
	const { w, fetched } = await rail(LIST)
	const lists = () => fetched.filter((p) => p === '/api/sessions').length
	const settle = () => new Promise((r) => setTimeout(r, 10))
	const at = lists()
	const now = Date.now()
	w.receive({ type: 'status', now, sessions: [{ id: 'b', running: true, since: now, waiting: false }] })
	await settle()
	assert.equal(lists(), at + 1, 'b started')
	w.receive({ type: 'status', now, sessions: [{ id: 'b', running: true, since: now, waiting: true }] })
	await settle()
	assert.equal(lists(), at + 1, 'b waits : same running sessions')
	w.receive({ type: 'status', now, sessions: [{ id: 'b', running: false, since: null, waiting: false }] })
	await settle()
	assert.equal(lists(), at + 2, 'b ended')
})
