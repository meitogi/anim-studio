// The « Mettre à jour » panel : the header's chip opens it (version.js) when
// the gateway offers a newer app (GET /_gateway/update). It says what changes,
// the size and that the engine stays, then « Plus tard » or « Mettre à jour ».
// While Claude works, the update waits for the end of its answer. After
// POST /_gateway/update, the app container restarts on the new app
// (core/launch.mjs) : the page waits for /api/info to answer, then reloads —
// the access to Claude is asked again, the sessions stay.

/** The French line for a refusal code of gateway/update.mjs. */
export const REFUSALS = {
	signature: 'Cette mise à jour n’est pas signée par anim-studio : refusée, rien n’a changé.',
	manifest: 'La description de la mise à jour est illisible : rien n’a changé. Réessaie plus tard.',
	size: 'Le fichier téléchargé est incomplet : rien n’a changé. Réessaie plus tard.',
	sha256: 'Le fichier téléchargé est abîmé : rien n’a changé. Réessaie plus tard.',
	archive: 'Le fichier téléchargé est abîmé : rien n’a changé. Réessaie plus tard.',
	content: 'Le fichier téléchargé ne contient pas l’app attendue : rien n’a changé.',
	core: 'Cette version demande un nouveau moteur : passe par la commande d’installation (Aide › Lancer / mettre à jour).',
	'not-newer': 'Cette version est déjà installée.',
	download: 'Téléchargement impossible (hors ligne ?) : rien n’a changé.',
	busy: 'Une mise à jour est déjà en cours.',
	disabled:
		'La mise à jour par la page n’est pas encore active dans cette version : passe par la commande d’installation.',
}

/**
 * Bytes → « 0,9 Mo ».
 * @param {number} bytes
 * @returns {string}
 */
export function sizeFr(bytes) {
	const mb = Math.max(0.1, bytes / 1e6)
	return `${mb.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Mo`
}

// Whether a session is running a turn, from app.js's `anim:sessions`.
let working = false
const waiters = []
if (typeof document !== 'undefined') {
	document.addEventListener('anim:sessions', (e) => {
		working = false
		for (const s of e.detail || []) if (s.running) working = true
		if (!working) while (waiters.length) waiters.shift()()
	})
}
/** Resolves once no session runs a turn. */
const idle = () => (working ? new Promise((resolve) => waiters.push(resolve)) : Promise.resolve())

function el(tag, cls, text) {
	const node = document.createElement(tag)
	if (cls) node.className = cls
	if (text !== undefined) node.textContent = text
	return node
}

/**
 * Polls /api/info until the server answers with another version than
 * `running` (or the same with a fallback note), then reloads the page.
 * @param {string} running
 * @param {(text: string) => void} say
 * @param {{ every?: number, limit?: number, reload?: () => void }} [options]
 */
export async function waitRestart(
	running,
	say,
	{ every = 1500, limit = 120_000, reload = () => location.reload() } = {},
) {
	const until = Date.now() + limit
	let seenDown = false
	while (Date.now() < until) {
		await new Promise((r) => setTimeout(r, every))
		try {
			const res = await fetch('/api/info', { cache: 'no-store' })
			if (!res.ok) throw new Error(String(res.status))
			const info = await res.json()
			if (info.version !== running || (seenDown && info.fallback)) return reload()
		} catch {
			seenDown = true
		}
	}
	say('Le studio ne répond pas encore. Recharge la page dans un moment.')
}

/**
 * Opens the panel for `release` (GET /_gateway/update's answer) over the running app `running`.
 * @param {{ available: { version: string, size: number, notes?: string, core: string }, compatible: boolean }} release
 * @param {string} running
 * @returns {HTMLDialogElement}
 */
export function openUpdatePanel(release, running) {
	document.getElementById('update-panel')?.remove()
	const { available, compatible } = release
	const dialog = el('dialog', 'confirm-dialog update-dialog')
	dialog.id = 'update-panel'
	const title = el('h2', '', `anim-studio ${available.version}`)
	title.append(
		el(
			'span',
			'muted update-meta',
			compatible ? ` · ${sizeFr(available.size)} · le moteur ne change pas` : ` · demande le moteur ${available.core}`,
		),
	)
	dialog.append(title)
	if (available.notes) dialog.append(el('p', 'update-notes', available.notes.replace(/^- /gm, '· ')))
	const line = el('p', 'muted update-line')
	line.setAttribute('role', 'status')
	line.textContent = compatible
		? 'Le studio redémarre (quelques secondes) : tes sessions restent, ton accès à Claude est redemandé.'
		: REFUSALS.core
	const later = el('button', '', 'Plus tard')
	const go = el('button', 'primary', 'Mettre à jour')
	later.type = go.type = 'button'
	go.hidden = !compatible
	const row = el('div', 'row')
	row.append(later, go)
	dialog.append(line, row)
	// `close` then removes it ; a DOM without dialogs (the tests) removes it at once.
	later.addEventListener('click', () => (typeof dialog.close === 'function' ? dialog.close() : dialog.remove()))
	dialog.addEventListener('close', () => dialog.remove())
	go.addEventListener('click', async () => {
		go.disabled = true
		if (working) {
			line.textContent = 'Claude travaille : la mise à jour se fera à la fin de sa réponse.'
			await idle()
		}
		later.disabled = true
		line.textContent = 'Téléchargement et vérification…'
		let body = {}
		try {
			const res = await fetch('/_gateway/update', { method: 'POST' })
			body = await res.json().catch(() => ({}))
			if (!res.ok) throw new Error(body.error || 'download')
		} catch (e) {
			line.textContent = REFUSALS[e.message] || 'La mise à jour a échoué : rien n’a changé.'
			later.disabled = false
			later.textContent = 'Fermer'
			return
		}
		line.textContent = `anim-studio ${body.version || available.version} installé. Redémarrage…`
		await waitRestart(running, (text) => (line.textContent = text))
	})
	document.body.append(dialog)
	if (typeof dialog.showModal === 'function') dialog.showModal()
	else dialog.setAttribute('open', '')
	return dialog
}
