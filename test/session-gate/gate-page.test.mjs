// The gate in the page (web/gate.js) : in place of the prompt box when the
// shown session is cold, long or a shipped example ; its ways out (the
// studio's recap, Claude's summary with its cost, stay) ; the draft shown
// with « Copier » and carried ; the chips open the Aide.

import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { A, B, closePages, fresh, page, show } from './page.mjs'

after(closePages)
/** `n` minutes in ms. */
const min = (n) => n * 60_000

/** What the composer shows : the gate's reason, the box, Joindre, Envoyer. */
function composer($) {
	return {
		reason: $('gate').hidden ? null : $('gate').dataset.reason,
		box: !$('prompt').hidden,
		attach: !$('chat-pick').disabled,
		send: !$('send').disabled,
	}
}
const OPEN = { reason: null, box: true, attach: true, send: true }
/** The composer gated for `reason`. */
const gated = (reason) => ({ reason, box: false, attach: false, send: false })
/** The text `b` names with `aria-describedby`, for keyboards and screen readers. */
const detail = ($, b) => $(b.getAttribute('aria-describedby'))?.textContent ?? null

test('cold : the gate replaces the box past the cache lifetime ; Joindre, drop and Envoyer off ; the 80 % band stays', () => {
	const { w, $, receive, button } = page()
	show(receive, A)
	const now = Date.now()
	receive({ type: 'cache', at: now - min(59), now, ttl: 60 })
	assert.deepEqual(composer($), OPEN, '59 min of a 1-hour cache : open')
	receive({ type: 'cache', at: now - min(72), now, ttl: 60 })
	assert.deepEqual(composer($), gated('cold'))
	assert.equal(
		$('gate').querySelector('.gate-reason').textContent,
		'Cette session dort depuis 72 min. Continuer ici fait tout relire à Claude : environ 2× plus cher.',
	)
	assert.deepEqual(
		[...$('gate').querySelectorAll('button')].map((b) => [b.textContent, b.className, b.title, detail($, b)]),
		[
			[
				'Récap du studio',
				'primary gate-go',
				'Gratuit : le studio écrit le récap lui-même, sans appel à Claude — les fichiers touchés, tes derniers messages. Une nouvelle session s’ouvre avec le récap dans la saisie, sans l’envoyer.',
				'Gratuit : le studio écrit le récap lui-même, sans appel à Claude — les fichiers touchés, tes derniers messages. Une nouvelle session s’ouvre avec le récap dans la saisie, sans l’envoyer.',
			],
			[
				'Résumé de Claude',
				'gate-summary',
				'≈ une relecture de la conversation : Claude la relit toute une fois pour écrire le résumé, puis une nouvelle session s’ouvre avec le résumé dans la saisie, sans l’envoyer.',
				'≈ une relecture de la conversation : Claude la relit toute une fois pour écrire le résumé, puis une nouvelle session s’ouvre avec le résumé dans la saisie, sans l’envoyer.',
			],
			[
				'Continuer ici',
				'gate-stay',
				'Rend la zone de saisie de cette session. Le prochain message fait tout relire à Claude : environ 2× plus cher.',
				'Rend la zone de saisie de cette session. Le prochain message fait tout relire à Claude : environ 2× plus cher.',
			],
		],
		'short labels on one line ; what each does and costs on hover and for screen readers',
	)
	assert.ok(
		[...$('gate').querySelectorAll('.gate-detail')].every((d) => d.hidden),
		'the details are read, not shown',
	)
	assert.ok($('composer').classList.contains('gated'))
	assert.equal($('composer').querySelector('label.attach').getAttribute('aria-disabled'), 'true')
	assert.equal($('gate').nextElementSibling, $('prompt'), 'in the box’s place')

	// A file dropped on the chat is stopped before files.js sees it.
	let reached = false
	w.document.querySelector('.chat').addEventListener('drop', () => (reached = true))
	const drop = new w.Event('drop', { bubbles: true, cancelable: true })
	$('messages').dispatchEvent(drop)
	assert.equal(reached, false)
	assert.equal(drop.defaultPrevented, true)

	receive({ type: 'context', used: 170_000, max: 200_000, percent: 85 })
	assert.equal($('context-warning').hidden, false, 'the red band of 80 % is still there')
	assert.equal(composer($).reason, 'cold', 'cold before long')

	// « Continuer ici » : the box back, until the next expiry.
	button('Continuer ici').click()
	assert.deepEqual(composer($), OPEN)
	assert.equal(w.document.activeElement, $('prompt'))
	receive({ type: 'cache', at: now, now, ttl: 5 })
	assert.equal(composer($).reason, 'long', 'a reply : warm again, but 85 % stays long')
	button('Continuer ici').click()
	receive({ type: 'cache', at: now - min(6), now, ttl: 5 })
	assert.equal(composer($).reason, 'cold', 'a new pause past the 5-minute cache gates again')
})

test('cold without a reply seen : the rail’s last message time ; a new session is never gated', () => {
	const { $, receive, rail } = page()
	show(receive, A)
	rail([{ id: A, title: 'Vieille', lastModified: Date.now() - min(61 * 24), example: false }])
	assert.deepEqual(composer($), gated('cold'))
	assert.match($('gate').textContent, /dort depuis 24 h\./)
	fresh(receive)
	assert.deepEqual(composer($), OPEN)
})

test('long : 59 % open, 60 % gated, its own words', () => {
	const { $, receive } = page()
	show(receive, A)
	receive({ type: 'context', used: 118_000, max: 200_000, percent: 59 })
	assert.deepEqual(composer($), OPEN)
	receive({ type: 'context', used: 120_000, max: 200_000, percent: 60 })
	assert.deepEqual(composer($), gated('long'))
	assert.equal(
		$('gate').querySelector('.gate-reason').textContent,
		'Cette conversation remplit 60 % du contexte. Plus elle est longue, plus Claude oublie le début. Une nouvelle session repart légère, avec un résumé.',
	)
	assert.equal($('context-warning').hidden, true, 'below 80 % : no red band')
})

test('« Résumé de Claude » : the handoff, the summary then the draft in the new box unsent, Copier copies it', async () => {
	const { $, receive, sent, copied, type, button, w } = page()
	show(receive, A)
	type('Ajoute un rebond sur le titre et un léger flou de mouvement sur les lettres qui tombent')
	receive({ type: 'context', used: 130_000, max: 200_000, percent: 65 })
	assert.equal(composer($).reason, 'long')
	const draft = $('gate').querySelector('.gate-draft')
	assert.equal(
		draft.querySelector('.gate-draft-text').textContent,
		'« Ajoute un rebond sur le titre et un léger flou de mouvement… »',
	)
	assert.equal(draft.title, 'Ajoute un rebond sur le titre et un léger flou de mouvement sur les lettres qui tombent')
	assert.equal(
		button('Récap du studio').textContent,
		'Récap du studio',
		'the draft note is in the detail, not the label',
	)
	assert.match(button('Récap du studio').title, /Ton brouillon suit\.$/)
	assert.match(detail($, button('Récap du studio')), /Ton brouillon suit\.$/)
	button('Copier').click()
	await new Promise((r) => setTimeout(r, 0))
	assert.deepEqual(copied, ['Ajoute un rebond sur le titre et un léger flou de mouvement sur les lettres qui tombent'])
	assert.equal(button('Copié').textContent, 'Copié')

	const before = sent.length
	button('Résumé de Claude').click()
	assert.deepEqual(sent.slice(before), [{ type: 'handoff' }], 'the summary asked to this session, nothing else sent')
	assert.equal(button('Claude écrit').disabled, true)
	assert.equal(button('Récap du studio').disabled, true, 'one way out at a time')

	// The server : the old session writes the paragraph, then shows the new one with it for the box.
	receive({ type: 'state', busy: true, sessionId: A, project: null, pending: [] })
	receive({ type: 'result', subtype: 'success', isError: false })
	fresh(receive, 'Résumé : le titre est animé…')
	assert.deepEqual(composer($), OPEN)
	const both =
		'Résumé : le titre est animé…\n\nAjoute un rebond sur le titre et un léger flou de mouvement sur les lettres qui tombent'
	assert.equal($('prompt').value, both, 'the summary first, a blank line, the draft')
	await Promise.resolve()
	assert.equal(w.document.activeElement, $('prompt'), 'the caret in the box')
	assert.equal($('prompt').selectionStart, both.length, 'the caret at the end')
	assert.equal(sent.filter((m) => m.type === 'send').length, 0, 'nothing is sent : the person edits, then sends')
	assert.equal(w.draftOf(A), '', 'the draft moved : the old session keeps none')
	$('composer').requestSubmit()
	assert.deepEqual(sent.slice(-1), [{ type: 'send', text: both }], 'sent as the person left it')
})

test('« Récap du studio » : one `recap` message, no handoff ; the recap then the draft in the new box unsent', async () => {
	const { $, receive, sent, type, button, w } = page()
	show(receive, A)
	type('Ajoute un fondu de fin')
	receive({ type: 'context', used: 130_000, max: 200_000, percent: 65 })
	const before = sent.length
	button('Récap du studio').click()
	assert.deepEqual(
		sent.slice(before),
		[{ type: 'recap' }],
		'the studio builds the recap : nothing asked of Claude here',
	)
	assert.deepEqual(
		[...$('gate').querySelectorAll('.gate-actions button')].map((b) => [b.textContent, b.disabled]),
		[
			['Récap du studio', true],
			['Résumé de Claude', true],
			['Continuer ici', true],
		],
	)
	// The server opens the new session with the recap for its box.
	fresh(receive, 'Récap écrit par le studio pour reprendre la session « Logo ».')
	const both = 'Récap écrit par le studio pour reprendre la session « Logo ».\n\nAjoute un fondu de fin'
	assert.equal($('prompt').value, both)
	await Promise.resolve()
	assert.equal(w.document.activeElement, $('prompt'))
	assert.equal($('prompt').selectionStart, both.length)
	assert.equal(w.draftOf(A), '')
	assert.equal(sent.filter((m) => m.type === 'send' || m.type === 'handoff').length, 0)
})

test('the recap with no draft : the recap alone in the box, no blank line', () => {
	const { $, receive, button, w } = page()
	show(receive, A)
	receive({ type: 'context', used: 130_000, max: 200_000, percent: 65 })
	button('Récap du studio').click()
	fresh(receive, 'Récap écrit par le studio.')
	assert.equal($('prompt').value, 'Récap écrit par le studio.')
	assert.equal(w.document.activeElement, $('prompt'), 'focused with nothing carried too')
	assert.equal($('prompt').selectionStart, 'Récap écrit par le studio.'.length)
})

test('the summary’s cost : « surtout lue depuis le cache » on a long session the server says is warm, one wording otherwise', () => {
	const { $, receive, button } = page()
	show(receive, A)
	receive({ type: 'context', used: 130_000, max: 200_000, percent: 65 })
	assert.equal(button('Résumé de Claude').textContent, 'Résumé de Claude', 'the cost is never in the label')
	assert.equal(
		button('Résumé de Claude').title,
		'≈ une relecture de la conversation : Claude la relit toute une fois pour écrire le résumé, puis une nouvelle session s’ouvre avec le résumé dans la saisie, sans l’envoyer.',
		'no cache reading yet : the plain wording',
	)
	const now = Date.now()
	receive({ type: 'cache', at: now - min(2), now, ttl: 5 })
	assert.match(
		button('Résumé de Claude').title,
		/^≈ une relecture de la conversation, surtout lue depuis le cache : .*le cache est encore chaud/,
	)
	assert.equal(detail($, button('Résumé de Claude')), button('Résumé de Claude').title)
	assert.match(
		[...$('gate').querySelectorAll('button')].find((b) => b.textContent === 'Continuer ici').title,
		/Claude en oublie plus le début/,
		'long : staying says what it costs in answers',
	)
	receive({ type: 'cache', at: now - min(2), now, ttl: null })
	assert.equal(
		button('Résumé de Claude').title,
		'≈ une relecture de la conversation : Claude la relit toute une fois pour écrire le résumé, puis une nouvelle session s’ouvre avec le résumé dans la saisie, sans l’envoyer.',
		'a lifetime the server does not know : the plain wording',
	)
})

test('a failed summary : the gate comes back, the draft stays where it was', () => {
	const { $, receive, type, button, w } = page()
	show(receive, A)
	type('Change la couleur')
	receive({ type: 'context', used: 130_000, max: 200_000, percent: 65 })
	button('Résumé de Claude').click()
	receive({ type: 'error', message: "Le résumé pour la nouvelle session n'a pas pu être écrit." })
	assert.equal(button('Résumé de Claude').disabled, false)
	fresh(receive)
	assert.equal($('prompt').value, '', 'no carry left over for a later new session')
	assert.equal(w.draftOf(A), 'Change la couleur')
})

test('example : « Refaire cet exemple » opens a new session with its first prompt as is, unsent ; the example untouched', async () => {
	const { $, receive, rail, sent, button, w } = page()
	show(receive, A, [
		{ role: 'user', text: 'Fais une ouverture typographique pour « Le sel », 9:16.' },
		{ role: 'assistant', text: 'Animation prête : ouverture-typo' },
		{ role: 'user', text: 'Plus lent.' },
	])
	rail([{ id: A, title: 'Ouverture typo', lastModified: Date.now(), example: true }])
	assert.deepEqual(composer($), gated('example'))
	assert.equal(
		$('gate').querySelector('.gate-reason').textContent,
		'C’est un exemple livré avec le studio. Pour essayer, refais-le dans une nouvelle session : le prompt sera prêt, tu pourras le modifier.',
	)
	assert.deepEqual(
		[...$('gate').querySelectorAll('button')].map((b) => b.textContent),
		['Refaire cet exemple', 'Continuer ici'],
	)
	const before = sent.length
	button('Refaire cet exemple').click()
	assert.deepEqual(sent.slice(before), [{ type: 'new' }], 'a new session ; nothing asked of the example')
	// The server's `reset` and `state` come as two messages : the caret is placed in between.
	receive({ type: 'reset' })
	assert.deepEqual(composer($), OPEN, 'the new session is not the example')
	await Promise.resolve()
	assert.equal(w.document.activeElement, $('prompt'))
	receive({ type: 'state', busy: false, sessionId: null, project: null, pending: [] })
	assert.equal($('prompt').value, 'Fais une ouverture typographique pour « Le sel », 9:16.')
	assert.equal(sent.filter((m) => m.type === 'send').length, 0)
	assert.equal(w.draftOf(A), '')

	// Back to the example : still gated ; « Continuer ici » opens its box.
	show(receive, A, [{ role: 'user', text: 'Fais une ouverture typographique pour « Le sel », 9:16.' }])
	assert.deepEqual(composer($), gated('example'))
	button('Continuer ici').click()
	assert.deepEqual(composer($), OPEN)
})

test('chips : hover is a short detail, a click opens the Aide at the chip’s section', () => {
	const { $, receive, helps } = page()
	receive({ type: 'context', used: 1_000, max: 200_000, percent: 1 })
	receive({
		type: 'limits',
		five_hour: { percent: 10, resetsAt: Date.now() + min(60), status: 'allowed' },
		source: 'headers',
	})
	receive({ type: 'cache', at: 0, now: min(3), ttl: 60 })
	$('context-gauge').click()
	$('limit-5h').click()
	$('cache-chip').click()
	assert.deepEqual(helps, ['usage#context', 'usage#limits', 'usage#cache'])
	for (const id of ['context-gauge', 'limit-5h', 'cache-chip']) {
		assert.ok($(id).dataset.tip.split('\n').length <= 4, `${id} : a few lines`)
		assert.match($(id).dataset.tip, /\nClic : l’explication complète\.$/)
		assert.equal($(id).getAttribute('aria-haspopup'), 'dialog')
	}
})
