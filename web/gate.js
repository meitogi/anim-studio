// The session gate : when continuing the shown session costs more or answers
// worse (gate-rule.js), the prompt box is replaced by a notice and two ways
// out, so nothing is typed before one click ; « Joindre », drop and « Envoyer »
// are off meanwhile. The way out carries the draft (drafts.js, `anim:carry`)
// or, for an example, its first prompt, into the new session's box, unsent.

import { gateReason, sleptFr } from './gate-rule.js'
import { draftOf } from './drafts.js'

/** The element of id `id`. */
const $ = (id) => document.getElementById(id)

/** A `tag` element with class `cls` and text `text`. */
function el(tag, cls, text) {
	const e = document.createElement(tag)
	if (cls) e.className = cls
	if (text !== undefined) e.textContent = text
	return e
}

/** The draft as one short line : its start, « … » past `max` characters. */
const excerpt = (text, max = 60) => {
	const line = text.trim().replace(/\s+/g, ' ')
	return line.length > max ? `${line.slice(0, max).trimEnd()}…` : line
}

/**
 * The notice's two lines for `reason` : [what, why].
 * @param {'example'|'cold'|'long'} reason
 * @param {{ slept?: number, percent?: number }} facts
 * @returns {[string, string]}
 */
export function gateText(reason, { slept = 0, percent = 0 } = {}) {
	if (reason === 'example')
		return [
			'C’est un exemple livré avec le studio.',
			'Pour essayer, refais-le dans une nouvelle session : le prompt sera prêt, tu pourras le modifier.',
		]
	if (reason === 'cold')
		return [
			`Cette session dort depuis ${sleptFr(slept)}.`,
			'Continuer ici fait tout relire à Claude : environ 2× plus cher.',
		]
	return [
		`Cette conversation remplit ${percent} % du contexte.`,
		'Plus elle est longue, plus Claude oublie le début. Une nouvelle session repart légère, avec un résumé.',
	]
}

/** Watches the shown session and draws the gate in place of the box. */
function startGate() {
	const box = $('gate')
	const composer = $('composer')
	const prompt = $('prompt')
	const attach = composer.querySelector('label.attach')

	// The shown session : its id, and what the rule reads.
	let id
	let busy = false
	let percent = null
	let cacheAt = null
	let ttl = null
	let firstPrompt = ''
	// The rail's list : { [id]: { example, lastModified } }.
	let rail = {}
	// « Continuer ici quand même » : { [id]: reason } ; a cold one lasts until the next reply.
	const dismissed = {}
	// A primary action sent, its new session not shown yet.
	let leaving = false

	/** What the rule reads about the shown session. */
	const facts = () => {
		const r = id ? rail[id] : null
		return {
			id,
			busy,
			example: r?.example === true,
			percent,
			cacheAt: cacheAt ?? r?.lastModified ?? null,
			ttl,
			now: Date.now(),
		}
	}

	/** The box, « Joindre » and « Envoyer » off while `on`. */
	function lock(on) {
		composer.classList.toggle('gated', on)
		prompt.hidden = on
		$('send').disabled = on
		$('chat-pick').disabled = on
		attach.classList.toggle('off', on)
		attach.setAttribute('aria-disabled', String(on))
	}

	/** A small « Copier » for `text`, « Copié » for two seconds. */
	function copyButton(text) {
		const b = el('button', 'gate-copy', 'Copier')
		b.type = 'button'
		b.addEventListener('click', async () => {
			let ok = true
			try {
				await navigator.clipboard.writeText(text)
			} catch {
				ok = false
			}
			b.textContent = ok ? 'Copié' : 'Copie refusée'
			setTimeout(() => (b.textContent = 'Copier'), 2000)
		})
		return b
	}

	/** The gate for the shown session, or the box when none holds. */
	function render() {
		const f = facts()
		let reason = gateReason(f)
		if (reason && dismissed[id] === reason) reason = null
		box.hidden = !reason
		lock(!!reason)
		if (!reason) return box.replaceChildren()
		box.dataset.reason = reason
		const [what, why] = gateText(reason, { slept: f.now - f.cacheAt, percent })
		const line = el('p', 'gate-reason')
		line.append(el('strong', '', what), ` ${why}`)
		const parts = [line]
		const draft = draftOf(id)
		if (draft) {
			const d = el('p', 'gate-draft small')
			d.append(el('span', 'muted', 'Ton brouillon : '), el('span', 'gate-draft-text', `« ${excerpt(draft)} »`))
			d.title = draft
			d.append(copyButton(draft))
			parts.push(d)
		}
		const actions = el('div', 'gate-actions')
		const primary = el('button', 'primary gate-go')
		primary.type = 'button'
		if (reason === 'example') primary.textContent = 'Refaire cet exemple'
		else if (leaving) primary.textContent = 'Claude écrit le résumé…'
		else {
			primary.append('Nouvelle session avec un résumé')
			if (draft) primary.append(el('span', 'gate-follows', ' (ton brouillon suit)'))
		}
		const stay = el('button', 'gate-stay', 'Continuer ici quand même')
		stay.type = 'button'
		primary.disabled = stay.disabled = leaving || busy
		primary.addEventListener('click', () => go(reason))
		stay.addEventListener('click', () => {
			dismissed[id] = reason
			render()
			prompt.focus()
		})
		actions.append(primary, stay)
		parts.push(actions)
		box.replaceChildren(...parts)
	}

	/** The primary action : replay the example, or hand off with the draft. */
	function go(reason) {
		/** Hands `text` to the next session's box (drafts.js). */
		const carry = (text, from) => document.dispatchEvent(new CustomEvent('anim:carry', { detail: { text, from } }))
		if (reason === 'example') {
			if (firstPrompt) carry(firstPrompt, null)
			$('new-session').click()
			return
		}
		const draft = draftOf(id)
		if (draft) carry(draft, id)
		leaving = true
		render()
		document.dispatchEvent(new Event('anim:handoff'))
	}

	document.addEventListener('anim:server', (e) => {
		const m = e.detail
		const type = m.type
		if (type === 'state') {
			const next = m.sessionId ?? null
			if (next !== id) {
				id = next
				if (!id) percent = cacheAt = ttl = null
			}
			busy = m.busy === true
		} else if (type === 'reset') {
			// A new session is shown : it has no id until its first message.
			id = null
			percent = cacheAt = ttl = null
			firstPrompt = ''
			leaving = false
		} else if (type === 'history') {
			percent = cacheAt = ttl = null
			firstPrompt = m.messages?.find((h) => h.role === 'user')?.text || ''
		} else if (type === 'context') percent = m.percent
		else if (type === 'cache') {
			// The server's clock : the reply was `now - at` ago.
			cacheAt = Date.now() - (m.now - m.at)
			ttl = m.ttl
			if (dismissed[id] === 'cold') delete dismissed[id]
		} else if (type === 'error') leaving = false
		else return
		render()
	})
	document.addEventListener('anim:sessions', (e) => {
		rail = {}
		for (const s of e.detail) rail[s.id] = { example: s.example === true, lastModified: s.lastModified }
		render()
	})
	// Files dropped on the chat while gated : nothing is attached.
	for (const type of ['dragover', 'drop'])
		document.addEventListener(
			type,
			(e) => {
				if (box.hidden || !e.target.closest?.('.chat')) return
				e.preventDefault()
				e.stopPropagation()
			},
			true,
		)
	// A cache expires while the page sits open.
	setInterval(render, 30_000)
}

if (typeof document !== 'undefined') startGate()
