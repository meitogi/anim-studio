// Drafts : the prompt a session started and did not send, kept per session id
// in this browser (localStorage, survives a reload), cleared on send. Opening
// a session puts its draft back in the box ; a new session opens empty, unless
// something hands it a text first (`anim:carry` : the gate's two ways out, the
// cache's « Reprendre en nouvelle session », a page's startSession). The server's `compose` (the
// studio's recap, Claude's summary) goes in the new session's box before that
// draft, a blank line between, unsent.
// Reads every server message through app.js's `anim:server`.

/** The localStorage key : { [sessionId]: { text, at } }, see DATA.md. */
export const DRAFTS_KEY = 'anim-studio.drafts'
/** At most this many drafts are kept ; the oldest goes first. */
export const DRAFTS_MAX = 50

/**
 * The drafts as stored, `{}` when absent or unreadable.
 * @returns {Record<string, { text: string, at: number }>}
 */
export function readDrafts() {
	try {
		const all = JSON.parse(localStorage.getItem(DRAFTS_KEY) || '{}')
		return all && typeof all === 'object' ? all : {}
	} catch {
		return {}
	}
}

/**
 * Keeps `text` as session `id`'s draft ; an empty text drops it.
 * @param {string} id
 * @param {string} text
 * @param {number} [now]
 */
export function saveDraft(id, text, now = Date.now()) {
	const all = readDrafts()
	if (text.trim()) all[id] = { text, at: now }
	else delete all[id]
	const ids = []
	for (const k in all) ids.push(k)
	ids.sort((a, b) => all[a].at - all[b].at)
	for (let i = 0; i < ids.length - DRAFTS_MAX; i++) delete all[ids[i]]
	try {
		localStorage.setItem(DRAFTS_KEY, JSON.stringify(all))
	} catch {}
}

/**
 * Session `id`'s draft text, '' when none.
 * @param {string|null} id
 * @returns {string}
 */
export const draftOf = (id) => (id && readDrafts()[id]?.text) || ''

// ── page ─────────────────────────────────────────────────────────────────

/** Ties the box to the session shown : saves on input, restores on switch. */
function startDrafts() {
	const prompt = document.getElementById('prompt')
	// The session the box belongs to : undefined before the first state, null for a new one.
	let current
	// The text the next session opens with : { text, from, append? } (`from` : the session it leaves, its
	// draft moves ; `append` : after the text typed in a new session, instead of it).
	let carried = null

	/** Saves the box as the current session's draft. */
	const keep = () => current && saveDraft(current, prompt.value)

	/** The box follows the session shown : its draft, a carried text, or empty. */
	function switchTo(next) {
		const prev = current
		if (prev === next && !(carried && next === null)) return
		current = next
		if (carried) {
			// Text typed in a new session, unsent, stays first (a page's « Lancer » from there).
			const typed = carried.append && prev === null ? prompt.value.replace(/\s+$/, '') : ''
			prompt.value = typed ? `${typed}\n${carried.text}` : carried.text
			if (carried.from) saveDraft(carried.from, '')
			carried = null
			// Once every listener of this message ran : gate.js shows the box again first.
			queueMicrotask(() => {
				prompt.focus()
				prompt.setSelectionRange(prompt.value.length, prompt.value.length)
			})
		} else if (next && draftOf(next))
			// Text typed in a new session, unsent, is not lost : it follows the session's own draft.
			prompt.value = prev === null && prompt.value.trim() ? `${draftOf(next)}\n${prompt.value}` : draftOf(next)
		// From a session with an id, its text stays its draft ; from a new one (or a
		// new one getting its id), the text typed so far stays in the box.
		else if (prev) prompt.value = ''
		keep()
	}

	/**
	 * `text` at the start of the box, before what it holds (the carried draft).
	 * Focused, caret at the end.
	 */
	function composeFirst(text) {
		const rest = prompt.value.trim() ? `\n\n${prompt.value}` : ''
		prompt.value = text + rest
		prompt.focus()
		prompt.setSelectionRange(prompt.value.length, prompt.value.length)
	}

	document.addEventListener('anim:server', (e) => {
		const m = e.detail
		if (m.type === 'reset') switchTo(null)
		else if (m.type === 'state') switchTo(m.sessionId ?? null)
		else if (m.type === 'compose') composeFirst(m.text)
		else if (m.type === 'error') carried = null
	})
	document.addEventListener('anim:carry', (e) => {
		carried = e.detail
	})
	prompt.addEventListener('input', keep)
	// The text sent : read before app.js's listener empties the box.
	let sending = ''
	document.addEventListener('submit', () => (sending = prompt.value), true)
	// Sent and emptied : the draft goes — unless the box held another text than the draft
	// (a plan's « Créer cette animation » sends its own prompt).
	document.getElementById('composer').addEventListener('submit', () => {
		if (current && !prompt.value && draftOf(current) === sending) saveDraft(current, '')
	})
	addEventListener('pagehide', keep)
}

if (typeof document !== 'undefined') startDrafts()
