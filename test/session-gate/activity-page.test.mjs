// The context gauge, the red warning and the Activité strip, run by the
// page's own activity.js and app.js in jsdom against the real index.html :
// every server message goes through app.js's receive(), the two warning
// actions go out on the WebSocket after the in-page confirmation.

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

/** The page in jsdom with activity.js, app.js and drafts.js ; the socket recorded. */
function page({ confirm = true } = {}) {
	const dom = new JSDOM(readFileSync(new URL('index.html', web), 'utf8'), {
		url: 'http://127.0.0.1:26300/',
		runScripts: 'outside-only',
	})
	const w = dom.window
	windows.push(w)
	const sent = []
	const asked = []
	w.fetch = () => new Promise(() => {})
	w.WebSocket = class {
		static OPEN = 1
		readyState = 1
		/** Records what the page sends. */
		send(text) {
			sent.push(JSON.parse(text))
		}
		/** The socket's events : none in these tests. */
		addEventListener() {}
	}
	w.parseMessage = parseMessage
	w.markdown = markdown
	w.resultCard = () => w.document.createElement('div')
	// confirm.js's dialog, answered by the test (jsdom has no showModal).
	w.confirmBox = async (title, detail, ok) => {
		asked.push({ title, ok })
		return confirm
	}
	/** A web/ file's source, its imports and exports stripped, to eval in the page. */
	const source = (file) =>
		readFileSync(new URL(file, web), 'utf8')
			.replace(/^import\b[^'"]*['"][^'"]*['"]/gm, '')
			.replace(/^export /gm, '')
	// activity.js in its own scope : its helpers share names with app.js's (two modules in the page).
	w.eval(`(() => { ${source('gate-rule.js')}\n${source('activity.js')}\n;window.WARN_AT = WARN_AT })()`)
	w.eval(source('copy.js'))
	// Eval code keeps its consts to itself : app.js's receive() is handed out.
	w.eval(`${source('app.js')}\n;window.receive = receive`)
	// drafts.js fills the new session's box (the cache's « Reprendre en nouvelle session »).
	w.eval(`(() => { ${source('drafts.js')} })()`)
	const receive = w.receive
	/** The element of id `id`. */
	const $ = (id) => w.document.getElementById(id)
	/** Lets pending timers and promises run. */
	const settle = () => new Promise((r) => setTimeout(r, 0))
	return { w, $, receive, sent, asked, settle }
}

/** An Activité row as the server sends it. */
const row = (id, kind, state, extra = {}) => ({
	id,
	kind,
	description: `Tâche ${id}`,
	subagentType: kind === 'agent' ? 'general-purpose' : null,
	state,
	started: Date.now() - 65_000,
	ended: state === 'running' ? null : Date.now() - 5_000,
	lastStep: '',
	...extra,
})

test('gauge : a discreet percentage, red with a warning that cannot be closed from 80 %', () => {
	const { w, $, receive } = page()
	const helps = []
	w.document.addEventListener('anim:help', (e) => helps.push(e.detail))
	assert.equal(w.WARN_AT, 80)
	assert.equal($('context-gauge').hidden, true, 'nothing before the first reading')
	receive({ type: 'context', used: 84_000, max: 200_000, percent: 42 })
	assert.equal($('context-gauge').hidden, false)
	// A ring and the number ; the word is in the aria-label and the bubble.
	assert.equal($('context-gauge').textContent, '42 %')
	assert.match($('context-gauge').getAttribute('aria-label'), /^Contexte : 42 %\. Mémoire de la conversation/)
	assert.equal(
		$('context-gauge').querySelector('svg .ring-arc').getAttribute('stroke-dasharray'),
		`${(2 * Math.PI * 9 * 0.42).toFixed(2)} ${(2 * Math.PI * 9).toFixed(2)}`,
	)
	$('context-gauge').click()
	assert.deepEqual(helps, ['usage#context'], 'a click opens the Aide at the context section')
	assert.equal($('context-gauge').classList.contains('open'), false, 'nothing pinned')
	assert.equal(
		$('context-gauge').dataset.tip,
		"Mémoire de la conversation : 84\u202f000 tokens sur 200\u202f000.\nÀ 60 %, le studio propose une nouvelle session ; à 80 %, il demande de s'arrêter.\nClic : l’explication complète.",
		'the hover detail : the numbers and the thresholds',
	)
	assert.equal($('context-gauge').classList.contains('danger'), false)
	assert.equal($('context-warning').hidden, true)

	receive({ type: 'context', used: 160_000, max: 200_000, percent: 80 })
	assert.equal($('context-gauge').textContent, '80 %')
	assert.equal($('context-gauge').classList.contains('danger'), true)
	const warning = $('context-warning')
	assert.equal(warning.hidden, false)
	assert.equal(warning.querySelector('p').textContent, 'Conversation trop longue : arrête-toi ici')
	assert.deepEqual(
		[...warning.querySelectorAll('button')].map((b) => [b.textContent, b.className]),
		[
			['Nouvelle session', 'primary'],
			['Résumer maintenant', ''],
		],
	)
	// Inside the composer's form : the gauge sits by the send button.
	assert.ok($('composer').contains($('context-gauge')))
	assert.equal(warning.nextElementSibling, $('composer'), 'the warning is right above the composer')

	receive({ type: 'compacted', trigger: 'manual', preTokens: 160_000, postTokens: 3_000 })
	receive({ type: 'context', used: 6_000, max: 200_000, percent: 3 })
	assert.equal(warning.hidden, true)
	assert.equal($('context-gauge').classList.contains('danger'), false)
	assert.equal($('messages').lastElementChild.textContent, 'Conversation résumée pour continuer.')

	receive({ type: 'reset' })
	assert.equal($('context-gauge').hidden, true)
})

test('warning actions : confirmed, then sent ; refused while Claude answers', async () => {
	const { $, receive, sent, asked, settle } = page()
	receive({ type: 'state', busy: false, sessionId: null, pending: [] })
	receive({ type: 'context', used: 170_000, max: 200_000, percent: 85 })
	$('handoff').click()
	await settle()
	assert.deepEqual(asked.at(-1), { title: 'Passer à une nouvelle session ?', ok: 'Nouvelle session' })
	assert.deepEqual(
		sent.filter((m) => m.type === 'handoff'),
		[{ type: 'handoff' }],
	)
	assert.equal($('messages').lastElementChild.textContent, 'Claude prépare le passage à une nouvelle session…')

	$('compact-now').click()
	await settle()
	assert.equal(asked.at(-1).ok, 'Résumer')
	assert.deepEqual(
		sent.filter((m) => m.type === 'compact'),
		[{ type: 'compact' }],
	)

	receive({ type: 'state', busy: true, sessionId: null, pending: [] })
	assert.equal($('handoff').disabled, true)
	assert.equal($('compact-now').disabled, true)
})

test('warning actions : nothing is sent when the confirmation is cancelled', async () => {
	const { $, receive, sent, settle } = page({ confirm: false })
	receive({ type: 'context', used: 170_000, max: 200_000, percent: 85 })
	$('handoff').click()
	$('compact-now').click()
	await settle()
	assert.deepEqual(
		sent.filter((m) => m.type === 'handoff' || m.type === 'compact'),
		[],
	)
})

test('Activité : a one-line count, the list on click, ended rows fade after the turn', () => {
	const { $, receive } = page()
	assert.equal($('activity').hidden, true, 'hidden when empty')
	receive({
		type: 'activity',
		rows: [
			row('a', 'agent', 'running', { description: 'Cherche les polices', lastStep: 'Grep · font-family' }),
			row('b', 'agent', 'running'),
			row('c', 'task', 'running', { description: 'Attente en fond' }),
			row('d', 'agent', 'done', { description: 'Lit la scène' }),
		],
	})
	assert.equal($('activity').hidden, false)
	assert.equal($('activity-strip-text').textContent, '2 agents en cours · 1 tâche')
	assert.equal($('activity-list').hidden, true)
	$('activity-strip').click()
	assert.equal($('activity-list').hidden, false)
	assert.equal($('activity-strip').getAttribute('aria-expanded'), 'true')
	const items = [...$('activity-rows').children]
	/** The text of a row's part `cls`. */
	const text = (li, cls) => li.querySelector(cls)?.textContent
	assert.deepEqual(
		items.map((li) => [
			text(li, '.activity-desc'),
			text(li, '.activity-state'),
			text(li, '.activity-kind'),
			text(li, '.activity-step'),
		]),
		[
			['Cherche les polices', 'en cours', 'Agent · general-purpose', 'Grep · font-family'],
			['Tâche b', 'en cours', 'Agent · general-purpose', undefined],
			['Attente en fond', 'en cours', 'Tâche de fond', undefined],
			['Lit la scène', 'terminé', 'Agent · general-purpose', undefined],
		],
	)
	assert.equal(text(items[0], '.activity-time'), '1 min 05')
	assert.equal(text(items[3], '.activity-time'), '1 min 00', 'an ended row keeps its duration')
	assert.equal(items[3].classList.contains('faded'), false, 'not before the turn ends')

	receive({ type: 'result', subtype: 'success', isError: false })
	assert.deepEqual(
		[...$('activity-rows').children].map((li) => li.classList.contains('faded')),
		[false, false, false, true],
	)

	receive({ type: 'activity', rows: [row('d', 'agent', 'done'), row('e', 'task', 'failed')] })
	assert.equal($('activity-strip-text').textContent, 'Activité : 2 terminées')
	assert.equal($('activity').dataset.running, 'false')
	assert.equal($('activity-rows').children[1].querySelector('.activity-state').textContent, 'échoué')

	// The next turn : the server sends what still runs ; nothing left, nothing shown.
	receive({ type: 'user', text: 'suite' })
	receive({ type: 'activity', rows: [] })
	assert.equal($('activity').hidden, true)
	assert.equal($('activity-list').hidden, true)
})

test('Activité : Escape and × close the list', () => {
	const { w, $, receive } = page()
	receive({ type: 'activity', rows: [row('a', 'agent', 'running')] })
	$('activity-strip').click()
	w.document.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape' }))
	assert.equal($('activity-list').hidden, true)
	$('activity-strip').click()
	$('activity-close').click()
	assert.equal($('activity-list').hidden, true)
})

// ── 5-hour / weekly limits, the cache timer, « Reprendre en nouvelle session » ──

/** A local time `days` from today at h:m, in ms. */
const at = (days, h, m = 0) => {
	const d = new Date()
	d.setDate(d.getDate() + days)
	d.setHours(h, m, 0, 0)
	return d.getTime()
}
/** A limit window as the server sends it. */
const win = (percent, resetsAt, status = 'allowed') => ({ percent, resetsAt, status })

test('limits : nothing until a window is known, then only the windows known', () => {
	const { w, $, receive } = page()
	// The page's clock stands just after midnight, so « today 23 h 59 » is always still ahead.
	const now = at(0, 0, 1)
	w.Date.now = () => now
	assert.equal($('limit-5h').hidden, true)
	assert.equal($('limit-week').hidden, true)
	receive({ type: 'limits', source: 'headers' })
	assert.equal($('limit-5h').hidden, true, 'no window : no fake 0 %')
	assert.equal($('limit-week').hidden, true)

	receive({ type: 'limits', five_hour: win(34, at(1, 15, 20)), source: 'headers' })
	assert.equal($('limit-5h').hidden, false)
	assert.equal($('limit-5h').textContent, '34 %')
	assert.ok($('limit-5h').querySelector('svg'), 'an icon before the number')
	assert.match($('limit-5h').getAttribute('aria-label'), /^5 h : 34 %\. Les limites de ton abonnement Claude/)
	assert.equal($('limit-week').hidden, true)
	const tip = $('limit-5h').dataset.tip
	assert.match(tip, /^Les limites de ton abonnement Claude, pour tout ton compte\.\n/)
	assert.match(tip, /\n5 heures glissantes : 34 % utilisés, se réinitialise demain à 15 h 20\.\n/)
	assert.match(
		tip,
		/\nCes valeurs se mettent à jour après chaque réponse de Claude\.\nClic : l’explication complète\.$/,
		'headers only : said when they update',
	)

	const monday = at(3, 9)
	const weekday = new Date(monday).toLocaleDateString('fr-FR', { weekday: 'long' })
	receive({
		type: 'limits',
		five_hour: win(34, at(0, 23, 59)),
		seven_day: win(12, monday),
		seven_day_opus: win(20, monday),
		source: 'usage',
	})
	assert.equal($('limit-week').hidden, false)
	assert.equal($('limit-week').textContent, '12 %')
	assert.match($('limit-week').getAttribute('aria-label'), /^Semaine : 12 %\./)
	const both = $('limit-week').dataset.tip
	assert.match(both, /\n5 heures glissantes : 34 % utilisés, se réinitialise à 23 h 59\.\n/)
	assert.ok(both.includes(`\n7 jours : 12 % utilisés, se réinitialise ${weekday} à 9 h.\n`), both)
	assert.ok(both.includes(`\n7 jours, Opus : 20 % utilisés, se réinitialise ${weekday} à 9 h.\n`))
	assert.doesNotMatch(both, /après chaque réponse/, 'the usage endpoint answered')

	// The account's, not the session's : a new session keeps them.
	receive({ type: 'reset' })
	assert.equal($('limit-5h').hidden, false)
	// A window whose reset time has passed is unknown again.
	receive({ type: 'limits', five_hour: win(34, now - 1000), seven_day: win(12, monday), source: 'usage' })
	assert.equal($('limit-5h').hidden, true)
	assert.equal($('limit-week').hidden, false)
})

test('limits : orange from 80 %, red when the window is rejected', () => {
	const { $, receive } = page()
	/** The chip's colour classes. */
	const cls = (id) => ['warn', 'danger'].filter((c) => $(id).classList.contains(c)).join(' ')
	receive({ type: 'limits', five_hour: win(79, at(1, 10)), seven_day: win(80, at(3, 9)), source: 'headers' })
	assert.equal(cls('limit-5h'), '')
	assert.equal(cls('limit-week'), 'warn')
	receive({
		type: 'limits',
		five_hour: win(100, at(1, 10), 'rejected'),
		seven_day: win(95, at(3, 9), 'allowed_warning'),
		source: 'headers',
	})
	assert.equal(cls('limit-5h'), 'danger')
	assert.match(
		$('limit-5h').dataset.tip,
		/5 heures glissantes : 100 % utilisés \(limite atteinte\), se réinitialise demain à 10 h\./,
	)
	assert.equal(cls('limit-week'), 'warn')
})

test('cache : hidden before the first reply, minutes since it, red past its lifetime, reset on new session', () => {
	const { $, receive } = page()
	const now = Date.now()
	assert.equal($('cache-chip').hidden, true)
	// The server's clock may differ : `now - at` is what counts.
	receive({ type: 'cache', at: 1_000_000, now: 1_000_000 + 12 * 60_000 + 5_000, ttl: 60 })
	assert.equal($('cache-chip').hidden, false)
	assert.equal($('cache-chip').textContent, '12 min')
	assert.equal(
		$('cache-chip').getAttribute('aria-label'),
		'Cache : 12 min. Dernière réponse de Claude il y a 12 min ; le cache dure 60 min.\nClic : l’explication complète.',
	)
	assert.equal($('cache-chip').classList.contains('danger'), false)
	assert.equal($('cache-resume').hidden, true, 'the resume button waits for the expiry')

	receive({ type: 'cache', at: now - 61 * 60_000, now, ttl: null })
	assert.equal($('cache-chip').textContent, '61 min')
	assert.equal($('cache-chip').classList.contains('danger'), true)
	assert.match(
		$('cache-chip').getAttribute('aria-label'),
		/^Cache : 61 min, expiré\. Cache expiré : plus de 60 min sans réponse de Claude, le prochain message relit toute la conversation\./,
	)
	assert.match($('cache-chip').dataset.tip, /\(Durée du cache non indiquée par les réponses : 60 min supposées\.\)/)
	assert.equal($('cache-resume').hidden, false)

	receive({ type: 'cache', at: now - 6 * 60_000, now, ttl: 5 })
	assert.equal($('cache-chip').classList.contains('danger'), true, 'a 5-minute cache expires after 5 min')

	receive({ type: 'reset' })
	assert.equal($('cache-chip').hidden, true)
	assert.equal($('cache-resume').hidden, true)
	receive({ type: 'cache', at: now, now, ttl: 60 })
	receive({ type: 'history', sessionId: '11111111-2222-3333-4444-555555555555', messages: [] })
	assert.equal($('cache-chip').hidden, true, 'a resumed session : unknown until its first reply')
})

/** A card as layout.js's resultCard() builds it (the test page stubs resultCard). */
function card(w, title, data) {
	const d = w.document
	const c = d.createElement('div')
	c.className = 'result-card'
	const meta = d.createElement('div')
	meta.className = 'meta'
	const t = d.createElement('div')
	t.className = 'title'
	t.textContent = title
	const b = d.createElement('button')
	Object.assign(b.dataset, data)
	meta.append(t)
	c.append(meta, b)
	d.getElementById('messages').append(c)
}

test('« Reprendre en nouvelle session » : a new session, the composer pre-filled with the last card, not sent', async () => {
	const { w, $, receive, sent } = page()
	card(w, 'Plan nitrites', { plan: 'nitrites' })
	card(w, 'Nitrites — titre', { anim: 'nitrites-s01-titre' })
	receive({ type: 'cache', at: 0, now: 70 * 60_000, ttl: 60 })
	assert.equal($('cache-resume').hidden, false, 'expired : the button shows')
	assert.equal($('cache-resume').textContent, 'Reprendre en nouvelle session')
	const before = sent.length
	$('cache-resume').click()
	assert.deepEqual(
		sent.slice(before),
		[{ type: 'new' }],
		'a new session through « + Nouvelle session », nothing asked to the old one, nothing sent',
	)
	receive({ type: 'reset' })
	await Promise.resolve()
	const prompt = $('prompt')
	assert.equal(prompt.value, 'Reprends : Nitrites — titre (animations/nitrites-s01-titre/)\n')
	assert.equal(prompt.selectionStart, prompt.value.length, 'the caret on the empty line')
	assert.equal(prompt.selectionEnd, prompt.value.length)
	assert.equal(w.document.activeElement, prompt)
})

test('« Reprendre en nouvelle session » : a plan card, else the session title', () => {
	const { w, $, receive } = page()
	card(w, 'Plan nitrites', { plan: 'nitrites' })
	receive({ type: 'cache', at: 0, now: 70 * 60_000, ttl: 60 })
	$('cache-resume').click()
	receive({ type: 'reset' })
	assert.equal($('prompt').value, 'Reprends : Plan nitrites (videos/nitrites/PLAN.md)\n')

	$('messages').replaceChildren()
	const li = w.document.createElement('li')
	li.innerHTML =
		'<button aria-current="true"><span class="initial">NI</span><span class="title">Nitrites, la vidéo</span></button>'
	$('session-list').replaceChildren(li)
	$('cache-resume').click()
	receive({ type: 'reset' })
	assert.equal($('prompt').value, 'Reprends : Nitrites, la vidéo\n')
})

test('bubbles : hung from the action row, never wider than it (no overflow at 400 px)', () => {
	const { $ } = page()
	const css = readFileSync(new URL('activity.css', web), 'utf8')
	/** The body of CSS rule `sel`. */
	const rule = (sel) => {
		const i = css.indexOf(`${sel} {`)
		assert.notEqual(i, -1, sel)
		return css.slice(i, css.indexOf('}', i))
	}
	assert.match(rule('#composer .composer-actions'), /position: relative/)
	assert.doesNotMatch(rule('.usage-chip'), /position/, "a chip is not the bubble's containing block")
	const bubble = rule('.usage-chip:hover::after, .usage-chip:focus-visible::after')
	assert.match(bubble, /right: 0;/)
	assert.match(bubble, /width: min\(20rem, 100%\);/)
	assert.match(bubble, /box-sizing: border-box/)
	for (const id of ['context-gauge', 'limit-5h', 'limit-week', 'cache-chip']) {
		assert.ok($(id).parentElement.classList.contains('composer-actions'), id)
		assert.ok($(id).classList.contains('usage-chip'), id)
	}
})
