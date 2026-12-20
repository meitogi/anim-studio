// The screens of the vault (vault.js) : « Déverrouiller le studio » at start
// when the server has no access but this browser keeps one ; the « garder ton
// accès » step after a pasted token is accepted ; and Paramètres › Token's
// line (déverrouiller, changer le code, oublier). The screen never says
// « token » : it says « ton accès à Claude ».
//
// app.js knows nothing of the vault : it sends anim:token-missing (cancelable,
// on load), anim:token-accepted (cancelable, detail : the pasted token) and
// listens for anim:token-changed. The unlocked token goes to POST /api/token,
// as a pasted one does, then is dropped.

import { createVault, secretProblem, TRIES } from './vault.js'

/** The element of id `id`. */
const $ = (id) => document.getElementById(id)
const vault = createVault()
/** How long the digit just typed stays visible before it becomes a dot. */
const REVEAL_MS = 800

/** A new `tag` element with class `cls` and text `text`. */
function el(tag, cls, text) {
	const e = document.createElement(tag)
	if (cls) e.className = cls
	if (text !== undefined) e.textContent = text
	return e
}

/** A plain button (type button), not a submit. */
function button(text, cls = '') {
	const b = el('button', cls, text)
	b.type = 'button'
	return b
}

/**
 * The input for a secret : 6 boxes over one numeric field (`pin`), or a
 * password field (`phrase`). `reveal` : the digit just typed shows for a
 * moment before it turns into a dot (only where the code is chosen).
 */
function codeField(kind, label, reveal = false) {
	const wrap = el('label', 'code-field')
	if (label) wrap.append(el('span', 'code-label small', label))
	const input = el('input', kind === 'pin' ? 'code-input' : 'phrase-input')
	input.autocomplete = 'off'
	input.spellcheck = false
	if (kind === 'pin') {
		input.inputMode = 'numeric'
		input.maxLength = 6
		input.setAttribute('aria-label', label || 'Code à 6 chiffres')
		const boxes = el('span', 'code-boxes')
		for (let i = 0; i < 6; i++) boxes.append(el('span', 'code-box'))
		// With `reveal`, the digit just typed shows for a moment, then turns into a dot, as on a phone.
		let shown = -1
		let hide = 0
		/** Fills the boxes from the field. */
		const paint = () => {
			const value = input.value
			const n = value.length
			const list = boxes.children
			for (let i = 0; i < 6; i++) {
				list[i].textContent = i < n ? (i === shown ? value[i] : '•') : ''
				list[i].classList.toggle('on', i === n || (i === 5 && n === 6))
			}
		}
		let typed = 0
		input.addEventListener('input', () => {
			input.value = input.value.replace(/\D/g, '').slice(0, 6)
			const n = input.value.length
			shown = reveal && n > typed ? n - 1 : -1
			typed = n
			clearTimeout(hide)
			if (shown >= 0)
				hide = setTimeout(() => {
					shown = -1
					paint()
				}, REVEAL_MS)
			paint()
		})
		input.addEventListener('focus', () => boxes.classList.add('focus'))
		input.addEventListener('blur', () => boxes.classList.remove('focus'))
		const slot = el('span', 'code-slot')
		slot.append(boxes, input)
		wrap.append(slot)
		paint()
		/** Empties the field and its boxes, nothing left shown. */
		const clear = () => {
			input.value = ''
			typed = 0
			shown = -1
			clearTimeout(hide)
			paint()
		}
		return { el: wrap, input, value: () => input.value, clear }
	}
	input.type = 'password'
	input.placeholder = 'quatre mots ou plus'
	input.setAttribute('aria-label', label || 'Phrase de passe')
	wrap.append(input)
	return { el: wrap, input, value: () => input.value, clear: () => (input.value = '') }
}

/**
 * A new secret typed twice, with the « phrase de passe plutôt » switch.
 * `get()` gives { secret, kind } or throws the reason.
 */
function newSecret(host) {
	let kind = 'pin'
	const box = el('div', 'new-secret')
	host.append(box)
	let first
	let second
	/** Draws both fields for the current kind. */
	const draw = () => {
		box.replaceChildren()
		first = codeField(kind, kind === 'pin' ? 'Choisis un code' : 'Choisis une phrase de passe', true)
		second = codeField(kind, 'Retape-le')
		const swap = button(
			kind === 'pin' ? 'Phrase de passe plutôt qu’un code' : 'Un code à 6 chiffres plutôt',
			'link small',
		)
		swap.dataset.role = 'swap'
		swap.title =
			'Un code à 6 chiffres arrête quelqu’un devant l’écran, pas quelqu’un qui copie les données de ce navigateur. Une phrase de passe de mots au hasard, si.'
		swap.addEventListener('click', () => {
			kind = kind === 'pin' ? 'phrase' : 'pin'
			draw()
			first.input.focus()
		})
		box.append(first.el, second.el, swap)
	}
	draw()
	return {
		focus: () => first.input.focus(),
		get() {
			const secret = first.value()
			const problem = secretProblem(secret, kind)
			if (problem) throw new Error(problem)
			if (second.value() !== secret)
				throw new Error(kind === 'pin' ? 'Les deux codes diffèrent.' : 'Les deux phrases diffèrent.')
			return { secret, kind }
		},
	}
}

/** « Encore N essais. », or « Dernier essai. ». */
const triesText = (left) => (left === 1 ? 'Dernier essai.' : `Encore ${left} essais.`)
/** The line after a wrong code or phrase. */
const wrongText = (kind, left) => `${kind === 'pin' ? 'Code faux' : 'Phrase fausse'}. ${triesText(left)}`
const ERASED = `${TRIES} essais faux : ton accès a été effacé de ce navigateur. Recolle-le.`

/** Shows `text` in `node`, hidden when empty. */
function say(node, text) {
	node.textContent = text
	node.hidden = !text
}

/**
 * Paramètres › Token, the token window : opened through settings.js, with an
 * optional line in its error slot.
 */
function askToken(message = '') {
	pasteWanted = true
	document.dispatchEvent(new CustomEvent('anim:settings', { detail: 'token' }))
	showPaste(true)
	const error = $('token-error')
	if (error) say(error, message)
	$('token-input')?.focus()
}

/**
 * Sends the unlocked token to the server, as the token form does : the
 * status, or null when the server did not answer.
 */
async function post(token) {
	try {
		const res = await fetch('/api/token', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ token }),
		})
		return res.ok ? await res.json() : null
	} catch {
		return null
	} finally {
		document.dispatchEvent(new CustomEvent('anim:token-changed'))
	}
}

// ── Déverrouiller le studio ──────────────────────────────────────────────

const dialog = $('unlock')
let field = null

/** Opens « Déverrouiller le studio » for a vault of `kind`. */
async function openUnlock(kind) {
	const slot = $('unlock-code')
	field = codeField(kind)
	slot.replaceChildren(field.el)
	$('unlock-forgot').textContent =
		kind === 'pin' ? 'Code oublié ? Recolle ton accès.' : 'Phrase oubliée ? Recolle ton accès.'
	say($('unlock-error'), '')
	if (typeof dialog.showModal === 'function') dialog.showModal()
	else dialog.setAttribute('open', '')
	field.input.focus()
	if (kind === 'pin')
		field.input.addEventListener('input', () => field.value().length === 6 && $('unlock-form').requestSubmit())
}

/** Closes « Déverrouiller le studio ». */
function closeUnlock() {
	if (typeof dialog.close === 'function') dialog.close()
	else dialog.removeAttribute('open')
}

let busy = false
$('unlock-form').addEventListener('submit', async (e) => {
	e.preventDefault()
	// Set before any await : the auto-submit at 6 digits and Enter never run two checks.
	if (busy) return
	busy = true
	const submit = $('unlock-form').querySelector('[type="submit"]')
	try {
		await check(submit)
	} catch {
		say($('unlock-error'), 'Le navigateur n’a pas pu lire ton accès gardé. Réessaie, ou recolle-le.')
	} finally {
		busy = false
		submit.disabled = false
		submit.textContent = 'Déverrouiller'
	}
})

/** One unlock attempt from the dialog's field. */
async function check(submit) {
	const info = await vault.info()
	if (!info) return (closeUnlock(), askToken(ERASED))
	const secret = field.value()
	const problem = secretProblem(secret, info.kind)
	if (problem) return say($('unlock-error'), problem)
	submit.disabled = true
	submit.textContent = 'Vérification…'
	const r = await vault.unseal(secret)
	if (!r.ok && !r.triesLeft) return (closeUnlock(), askToken(ERASED))
	if (!r.ok) {
		field.clear()
		field.input.focus()
		return say($('unlock-error'), wrongText(info.kind, r.triesLeft))
	}
	const status = await post(r.token)
	if (!status) return say($('unlock-error'), 'Le studio ne répond pas. Réessaie dans un instant.')
	closeUnlock()
	if (status.state === 'refused' || status.state === 'expired') {
		await vault.forget()
		askToken('Claude n’accepte plus ton accès gardé : il a été effacé. Recolle-en un nouveau.')
	}
	renderKeep()
}
// The typed code never stays in the page once the dialog is closed.
dialog.addEventListener('close', () => field?.clear())
$('unlock-forgot').addEventListener('click', () => {
	closeUnlock()
	askToken()
})

// ── Garder ton accès (Paramètres › Token) ────────────────────────────────

const keep = $('keep')
// The token just pasted and accepted, until it is kept or let go : the only
// moment this page holds it.
let pending = null
// The paste steps asked for (« Code oublié », an erased access, « Coller un
// nouveau token ») : shown even while an access is kept, until the window closes.
let pasteWanted = false

/** Shows or folds the paste steps (« Colle ton token… ») of Paramètres › Token. */
function showPaste(on) {
	$('token-paste').hidden = !on
}

/** A row of buttons, pushed to the right. */
function keepButtons(...buttons) {
	const row = el('div', 'keep-row')
	row.append(el('span', 'spacer'), ...buttons)
	return row
}

/** The pasted token was accepted : offer to keep it. */
async function offerKeep(token) {
	pending = token
	const before = await vault.info().catch(() => null)
	keep.replaceChildren()
	keep.hidden = false
	// The token is in : the window is now about keeping it, the paste steps fold.
	showPaste(false)
	$('token-memory').hidden = true
	keep.append(
		el('b', '', 'Garder ton accès dans ce navigateur ?'),
		el(
			'p',
			'muted small',
			`Chiffré par un code : au prochain démarrage, tu tapes le code au lieu de recoller. ${TRIES} essais, puis il faudra le recoller.${before ? ' Il remplace l’accès gardé avant.' : ''}`,
		),
	)
	const secret = newSecret(keep)
	const error = el('p', 'token-error')
	error.setAttribute('role', 'alert')
	error.hidden = true
	const no = button('Pas cette fois')
	const yes = button('Garder', 'primary')
	no.dataset.role = 'no'
	yes.dataset.role = 'keep'
	keep.append(error, keepButtons(no, yes))
	no.addEventListener('click', async () => {
		pending = null
		if (before) await vault.forget()
		$('settings').close()
	})
	yes.addEventListener('click', async () => {
		let chosen
		try {
			chosen = secret.get()
		} catch (err) {
			return say(error, err.message)
		}
		yes.disabled = true
		yes.textContent = 'Chiffrement…'
		await vault.seal(pending, chosen.secret, chosen.kind)
		pending = null
		$('settings').close()
	})
	secret.focus()
}

/**
 * Paramètres › Token's line : what this browser keeps, and what to do with it.
 * A kept access comes first ; the paste steps then fold behind « Coller un nouveau token ».
 */
async function renderKeep() {
	if (pending) return
	const info = await vault.info().catch(() => null)
	keep.replaceChildren()
	keep.hidden = !info
	$('token-memory').hidden = !!info
	showPaste(!info || pasteWanted)
	if (!info) return
	const what = info.kind === 'pin' ? 'un code à 6 chiffres' : 'une phrase de passe'
	const line = el('p', 'small', `Ton accès est gardé dans ce navigateur, protégé par ${what}.`)
	// « Déverrouiller » only while the server has no access (app.js's badge says so).
	const locked = { absent: true, refused: true, expired: true }[$('token-badge').dataset.state]
	const open = button('Déverrouiller')
	open.hidden = !locked
	const change = button(info.kind === 'pin' ? 'Changer le code' : 'Changer la phrase')
	const forget = button('Oublier')
	open.dataset.role = 'unlock'
	change.dataset.role = 'change'
	forget.dataset.role = 'forget'
	const row = keepButtons(open, change, forget)
	if (!pasteWanted) {
		const paste = button('Coller un nouveau token', 'link small')
		paste.dataset.role = 'paste'
		row.prepend(paste)
		paste.addEventListener('click', () => {
			pasteWanted = true
			paste.remove()
			showPaste(true)
			$('token-input').focus()
		})
	}
	keep.append(line, row)
	open.addEventListener('click', () => {
		$('settings').close()
		openUnlock(info.kind)
	})
	forget.addEventListener('click', async () => {
		await vault.forget()
		await renderKeep()
		$('token-memory').hidden = false
		$('token-memory').textContent = 'Oublié. Au prochain redémarrage, il faudra recoller ton accès.'
	})
	change.addEventListener('click', () => changeSecret(info))
}

/**
 * « Changer le code » : the current one (it spends a try when wrong), then
 * the new one twice.
 */
function changeSecret(info) {
	keep.replaceChildren()
	const current = codeField(info.kind, info.kind === 'pin' ? 'Code actuel' : 'Phrase actuelle')
	keep.append(current.el)
	const secret = newSecret(keep)
	const error = el('p', 'token-error')
	error.setAttribute('role', 'alert')
	error.hidden = true
	const cancel = button('Annuler')
	const save = button('Enregistrer', 'primary')
	save.dataset.role = 'save'
	keep.append(error, keepButtons(cancel, save))
	cancel.addEventListener('click', renderKeep)
	save.addEventListener('click', async () => {
		let chosen
		try {
			chosen = secret.get()
		} catch (err) {
			return say(error, err.message)
		}
		const wrong = secretProblem(current.value(), info.kind)
		if (wrong) return say(error, wrong)
		save.disabled = true
		const r = await vault.unseal(current.value())
		save.disabled = false
		if (!r.ok && !r.triesLeft) {
			await renderKeep()
			return say($('token-error'), ERASED)
		}
		if (!r.ok) {
			current.clear()
			return say(error, wrongText(info.kind, r.triesLeft))
		}
		await vault.seal(r.token, chosen.secret, chosen.kind)
		await renderKeep()
		keep.prepend(el('p', 'small keep-done', 'Nouveau code enregistré.'))
	})
	current.input.focus()
}

// ── app.js's events ──────────────────────────────────────────────────────

document.addEventListener('anim:token-missing', async (e) => {
	e.preventDefault()
	const info = await vault.info().catch(() => null)
	if (info) openUnlock(info.kind)
	else askToken()
})
document.addEventListener('anim:token-accepted', (e) => {
	e.preventDefault()
	offerKeep(e.detail)
})
// Paramètres opens : the kept line as the vault is now (an erase may have happened since).
document.addEventListener('anim:settings', () => renderKeep())
$('settings').addEventListener('close', () => {
	pending = null
	pasteWanted = false
	renderKeep()
})
renderKeep()
