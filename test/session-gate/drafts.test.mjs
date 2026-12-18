// Drafts (web/drafts.js) : per session id, in localStorage, back after a
// reload, cleared on send ; a session switch puts the shown session's draft
// in the box ; a new session opens empty.

import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { A, B, closePages, fresh, page, show } from './page.mjs'

after(closePages)

test('each session keeps its own draft ; a new session opens empty', () => {
	const { $, receive, type, w } = page()
	show(receive, A)
	type('Pour A')
	show(receive, B)
	assert.equal($('prompt').value, '', 'B has none')
	type('Pour B')
	show(receive, A)
	assert.equal($('prompt').value, 'Pour A')
	fresh(receive)
	assert.equal($('prompt').value, '')
	show(receive, B)
	assert.equal($('prompt').value, 'Pour B')
	assert.deepEqual(Object.keys(w.readDrafts()).sort(), [A, B])
	assert.equal(w.readDrafts()[A].text, 'Pour A')
	assert.equal(typeof w.readDrafts()[A].at, 'number')
})

test('a reload brings the shown session’s draft back', () => {
	const first = page()
	show(first.receive, A)
	first.type('Commencé avant de recharger')
	const stored = { 'anim-studio.drafts': first.w.localStorage.getItem('anim-studio.drafts') }
	const again = page({ stored })
	again.receive({ type: 'state', busy: false, sessionId: A, project: null, pending: [] })
	assert.equal(again.$('prompt').value, 'Commencé avant de recharger')
})

test('sent : the draft is gone ; a message the cap refuses stays one', () => {
	const { $, receive, type, sent, w } = page()
	show(receive, A)
	type('Envoie-moi')
	$('composer').requestSubmit()
	assert.equal(sent.at(-1).text, 'Envoie-moi')
	assert.equal(w.draftOf(A), '')
	type('Retiens-moi')
	receive({
		type: 'status',
		now: Date.now(),
		sessions: [
			{ id: B, running: true },
			{ id: 'c', running: true },
			{ id: 'd', running: true },
		],
	})
	$('composer').requestSubmit()
	assert.equal($('prompt').value, 'Retiens-moi')
	assert.equal(w.draftOf(A), 'Retiens-moi')
})

test('text typed in a new session stays when it gets its id or opens another one', () => {
	const { $, receive, type, w } = page()
	fresh(receive)
	type('Pas encore envoyé')
	receive({ type: 'state', busy: false, sessionId: A, project: null, pending: [] })
	assert.equal($('prompt').value, 'Pas encore envoyé')
	assert.equal(w.draftOf(A), 'Pas encore envoyé')
})

test('at most 50 drafts : the oldest goes', () => {
	const { w } = page()
	const all = {}
	for (let i = 0; i < 50; i++) all[`s${i}`] = { text: `t${i}`, at: 1000 + i }
	w.localStorage.setItem('anim-studio.drafts', JSON.stringify(all))
	const r = page({ stored: { 'anim-studio.drafts': JSON.stringify(all) } })
	show(r.receive, A)
	r.type('Le 51e')
	const kept = r.w.readDrafts()
	assert.equal(Object.keys(kept).length, 50)
	assert.equal(kept.s0, undefined)
	assert.equal(kept[A].text, 'Le 51e')
})

test('text typed in a new session, then a session with a draft opened : both kept, the draft first', () => {
	const { $, receive, type } = page()
	show(receive, B)
	type('Pour B')
	fresh(receive)
	type('Pas envoyé')
	show(receive, B)
	assert.equal($('prompt').value, 'Pour B\nPas envoyé')
})

test('a plan’s « Créer cette animation » (anim:prompt) leaves the session’s draft alone', () => {
	const { w, receive, type, sent } = page()
	show(receive, A)
	type('Mon brouillon')
	w.document.dispatchEvent(new w.CustomEvent('anim:prompt', { detail: { text: 'Crée la séquence 2' } }))
	assert.deepEqual(sent.slice(-2), [{ type: 'new' }, { type: 'send', text: 'Crée la séquence 2' }])
	fresh(receive)
	assert.equal(w.draftOf(A), 'Mon brouillon')
})
