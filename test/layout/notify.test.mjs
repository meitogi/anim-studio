// Desktop notifications, run by the page's own notify.js in jsdom against the
// real index.html, with a stand-in Notification API. On by default : the
// browser is asked at the first « Exporter » or message sent ; the switch
// turns them off (remembered), « bloquées par le navigateur » when refused. The end of a turn : only when the tab is not
// focused and no Activité row still runs, titled from the turn's card.

import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import { parseMessage } from '../../web/messages.js'

const web = new URL('../../web/', import.meta.url)
const html = readFileSync(new URL('index.html', web), 'utf8')
const source = readFileSync(new URL('notify.js', web), 'utf8')
	.replace(/^import\b[^'"]*['"][^'"]*['"]/gm, '')
	.replace(/^export /gm, '')
const windows = []
after(() => {
	for (const w of windows) w.close()
})

/** The page with `permission` as the browser's answer so far ; `answer` is what requestPermission gives. */
function page({
	permission = 'default',
	answer = 'granted',
	stored = null,
	api = true,
	storage = true,
	focused = false,
} = {}) {
	const dom = new JSDOM(html, { url: 'http://127.0.0.1:26300/', runScripts: 'outside-only' })
	const w = dom.window
	windows.push(w)
	const sent = []
	const asked = []
	if (api) {
		w.Notification = class {
			static permission = permission
			static async requestPermission() {
				asked.push(true)
				w.Notification.permission = answer
				return answer
			}
			constructor(title, options) {
				sent.push(options.tag ? { title, body: options.body, tag: options.tag } : { title, body: options.body })
			}
		}
	}
	if (stored) w.localStorage.setItem('anim-studio.notify', stored)
	if (!storage) {
		Object.defineProperty(w, 'localStorage', {
			get() {
				throw new w.DOMException('blocked', 'SecurityError')
			},
		})
	}
	w.document.hasFocus = () => focused
	w.parseMessage = parseMessage
	w.eval(source)
	const $ = (id) => w.document.getElementById(id)
	const server = (m) => w.document.dispatchEvent(new w.CustomEvent('anim:server', { detail: m }))
	const flip = async () => {
		$('notify-switch').click()
		await new Promise((r) => setTimeout(r, 0))
	}
	const setFocus = (v) => (w.document.hasFocus = () => v)
	return { w, $, sent, asked, server, flip, setFocus }
}

test('on by default : the browser is asked at the first « Exporter » or message sent, once ; the switch turns them off, remembered', async () => {
	const p = page()
	const box = p.$('notify-switch')
	assert.equal(box.getAttribute('role'), 'switch')
	assert.equal(box.checked, true, 'on by default')
	assert.equal(p.$('notify-state').hidden, true)
	assert.equal(p.asked.length, 0, 'nothing asked at load')
	p.w.notify('rien')
	assert.equal(p.sent.length, 0, 'not allowed yet : nothing sent')
	p.$('composer').dispatchEvent(new p.w.Event('submit', { cancelable: true }))
	await new Promise((r) => setTimeout(r, 0))
	assert.equal(p.asked.length, 1, 'asked at the first message sent')
	p.$('export-start').click()
	await new Promise((r) => setTimeout(r, 0))
	assert.equal(p.asked.length, 1, 'answered : not asked again')
	p.w.notify('Export terminé : exemple.webm', 'Enregistré dans /work/exports/exemple.webm')
	assert.deepEqual(p.sent, [
		{ title: 'Export terminé : exemple.webm', body: 'Enregistré dans /work/exports/exemple.webm' },
	])
	await p.flip()
	assert.equal(box.checked, false)
	assert.equal(p.w.localStorage.getItem('anim-studio.notify'), 'off')
	p.w.notify('plus rien')
	assert.equal(p.sent.length, 1)

	const e = page()
	e.$('export-start').click()
	await new Promise((r) => setTimeout(r, 0))
	assert.equal(e.asked.length, 1, 'asked at the first « Exporter »')

	const off = page({ stored: 'off' })
	assert.equal(off.$('notify-switch').checked, false, '« off » remembered across reloads')
	off.$('export-start').click()
	await new Promise((r) => setTimeout(r, 0))
	assert.equal(off.asked.length, 0, 'turned off : never asked')
	await off.flip()
	assert.equal(off.asked.length, 1, 'switching on asks')
	assert.equal(off.$('notify-switch').checked, true)
})

test('switch : a refusal shows « bloquées par le navigateur » and nothing is sent', async () => {
	const p = page({ answer: 'denied' })
	p.$('export-start').click()
	await new Promise((r) => setTimeout(r, 0))
	assert.equal(p.asked.length, 1)
	assert.equal(p.$('notify-switch').checked, false)
	assert.equal(p.$('notify-state').hidden, false)
	assert.equal(p.$('notify-state').textContent, 'bloquées par le navigateur')
	p.w.notify('x')
	assert.equal(p.sent.length, 0)
	await p.flip()
	assert.equal(p.asked.length, 1, 'refused : the browser does not ask again')
	assert.equal(p.$('notify-switch').checked, false)
	assert.equal(p.w.localStorage.getItem('anim-studio.notify'), 'off')

	const blocked = page({ permission: 'denied', stored: 'on' })
	assert.equal(blocked.$('notify-switch').checked, false, 'remembered « on » but refused since : off')
	assert.equal(blocked.$('notify-state').textContent, 'bloquées par le navigateur')
})

test('switch : no Notification API, or no localStorage', async () => {
	const p = page({ api: false })
	assert.equal(p.$('notify-switch').disabled, true)
	assert.equal(p.$('notify-state').textContent, 'non prises en charge par ce navigateur')
	p.w.notify('x')

	const q = page({ storage: false, permission: 'granted' })
	assert.equal(q.$('notify-switch').checked, true, 'on by default without storage too')
	await q.flip()
	assert.equal(q.$('notify-switch').checked, false, 'off for this page, only not remembered')
	q.w.notify('x')
	assert.equal(q.sent.length, 0)
	await q.flip()
	q.w.notify('x')
	assert.equal(q.sent.length, 1)
})

const card = 'Voilà.\n\nAnimation prête : [Titre des nitrites](/animations/nitrites-s01-titre/)'

test('end of turn : not focused and nothing running → one notification titled from the card', () => {
	const p = page({ permission: 'granted', stored: 'on' })
	p.server({ type: 'user', text: 'fais le titre' })
	p.server({ type: 'delta', text: 'Je commence.' })
	p.server({ type: 'assistant-end' })
	p.server({ type: 'ask', id: 'q1', questions: [] })
	p.server({ type: 'tool', summary: 'Write' })
	p.server({ type: 'activity', rows: [{ id: 'a', kind: 'agent', state: 'running' }] })
	p.server({ type: 'activity', rows: [{ id: 'a', kind: 'agent', state: 'done' }] })
	assert.equal(p.sent.length, 0, 'no intermediate notification')
	p.server({ type: 'delta', text: card })
	p.server({ type: 'assistant-end' })
	p.server({ type: 'result', subtype: 'success', isError: false })
	assert.deepEqual(p.sent, [{ title: 'Animation prête : Titre des nitrites', body: '' }])
})

test('end of turn : focused, or a row still running → nothing ; no card → « Claude a fini » ; a plan', () => {
	const p = page({ permission: 'granted', stored: 'on', focused: true })
	p.server({ type: 'user', text: 'x' })
	p.server({ type: 'delta', text: card })
	p.server({ type: 'result' })
	assert.equal(p.sent.length, 0, 'the tab is in front')

	p.setFocus(false)
	p.server({ type: 'user', text: 'x' })
	p.server({ type: 'activity', rows: [{ id: 'b', kind: 'task', state: 'running' }] })
	p.server({ type: 'delta', text: card })
	p.server({ type: 'result' })
	assert.equal(p.sent.length, 0, 'a background task still runs : Claude has not finished')

	p.server({ type: 'activity', rows: [{ id: 'b', kind: 'task', state: 'done' }] })
	p.server({ type: 'user', text: 'x' })
	p.server({ type: 'delta', text: 'Corrigé.' })
	p.server({ type: 'result' })
	p.server({ type: 'user', text: 'y' })
	p.server({ type: 'delta', text: 'Plan prêt : [Les nitrites](/videos/nitrites/PLAN.md)' })
	p.server({ type: 'result' })
	assert.deepEqual(
		p.sent.map((s) => s.title),
		['Claude a fini', 'Plan prêt : Les nitrites'],
	)

	const off = page({ permission: 'granted', stored: 'off' })
	off.server({ type: 'delta', text: card })
	off.server({ type: 'result' })
	assert.equal(off.sent.length, 0, 'switch off : nothing')
})

test('another session ends its turn : « Claude a fini » named by its rail title, tagged once per session ; not the session shown, not when focused', () => {
	const p = page({ permission: 'granted', stored: 'on' })
	const list = p.$('session-list')
	for (const [id, title] of [
		['A', 'Titre des nitrites'],
		['B', 'Logo animé'],
	]) {
		const b = p.w.document.createElement('button')
		b.className = 'session-open'
		b.dataset.id = id
		b.title = title
		list.append(b)
	}
	const status = (...sessions) => p.server({ type: 'status', now: 0, sessions })
	p.server({ type: 'state', busy: true, sessionId: 'A', pending: [] })
	status(
		{ id: 'A', running: true, since: 1, waiting: false },
		{ id: 'B', running: true, since: 1, waiting: false },
		{ id: 'C', running: true, since: 1, waiting: false },
	)
	status(
		{ id: 'A', running: false, since: null, waiting: false },
		{ id: 'B', running: false, since: null, waiting: false },
		{ id: 'C', running: true, since: 1, waiting: false },
	)
	assert.deepEqual(
		p.sent,
		[{ title: 'Claude a fini', body: 'Logo animé', tag: 'turn-B' }],
		'B only : A is the session shown, its result says it',
	)
	p.setFocus(true)
	status({ id: 'C', running: false, since: null, waiting: false })
	assert.equal(p.sent.length, 1, 'the tab is in front')
	// The shown session's own end : named and tagged the same way.
	p.setFocus(false)
	p.server({ type: 'user', text: 'x' })
	p.server({ type: 'delta', text: 'Fait.' })
	p.server({ type: 'result' })
	assert.deepEqual(p.sent.at(-1), { title: 'Claude a fini', body: 'Titre des nitrites', tag: 'turn-A' })
})

test('turnTitle : the last card of the turn wins ; a card inside a code block is code', () => {
	const { turnTitle } = page().w
	const rows = []
	assert.equal(
		turnTitle({ text: `${card}\nPlan prêt : [Suite](/videos/suite/PLAN.md)`, rows, focused: false }),
		'Plan prêt : Suite',
	)
	assert.equal(
		turnTitle({ text: '```\nAnimation prête : [X](/animations/x/)\n```', rows, focused: false }),
		'Claude a fini',
	)
	assert.equal(
		turnTitle({ text: card, rows: [{ state: 'failed' }], focused: false }),
		'Animation prête : Titre des nitrites',
		'an ended row does not hold it back',
	)
})
