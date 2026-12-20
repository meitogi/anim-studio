// anim-studio page — no framework. The token is sent once to the server and
// never kept here : not in a variable, not in storage (unlock.js may keep it
// encrypted, behind a code the person chooses).

import { markdown, parseMessage } from './messages.js'
import { copyIcon, copyOnClick } from './copy.js'
import { resultCard } from './layout.js'
import { refreshProjects, setCurrent, setSessions, setStatus } from './projects.js'
import './page-bridge.js'

/** The element of id `id`. */
const $ = (id) => document.getElementById(id)
const DAY = 86_400_000
const ISSUED_KEY = 'anim-studio.tokenIssued'

/** A new `tag` element with its class and text. */
function el(tag, cls, text) {
	const e = document.createElement(tag)
	if (cls) e.className = cls
	if (text !== undefined) e.textContent = text
	return e
}

/** A date as « 18/12/2026 ». */
const dateFr = (d) => d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' })

/** GETs `path`, or POSTs `body` as JSON ; the JSON answer, or throws. */
async function api(path, body) {
	const init =
		body === undefined
			? {}
			: { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }
	const res = await fetch(path, init)
	if (!res.ok) throw new Error(`HTTP ${res.status}`)
	return res.json()
}

// ── header : « Sites autorisés » link + refusal counter (version : version.js) ───

const ports = { page: Number(location.port) || 80 }
$('network-link').href = `${location.protocol}//${location.hostname}:${ports.page + 2}/`

/** The gateway's refusal count on « Sites autorisés » (polled every 10 s). */
async function pollNetwork() {
	try {
		const res = await fetch('/_gateway/status')
		if (!res.ok) throw new Error()
		const { refusals } = await res.json()
		const count = $('network-count')
		count.textContent = String(refusals)
		count.hidden = refusals === 0
		$('network-link').title = refusals
			? `${refusals} site(s) bloqué(s) — ouvre Sites autorisés pour décider`
			: 'Sites que Claude peut joindre'
	} catch {
		$('network-count').hidden = true
	}
}
pollNetwork()
setInterval(pollNetwork, 10_000)

// ── token ────────────────────────────────────────────────────────────────

/** The token's creation date this browser remembers, or null. */
function issuedDate() {
	let v = null
	try {
		v = localStorage.getItem(ISSUED_KEY)
	} catch {}
	return v ? new Date(`${v}T12:00:00`) : new Date()
}

/** [badge state, badge text, panel detail] */
export function validity(status, now = new Date(), issued = issuedDate()) {
	switch (status.state) {
		case 'absent':
			return ['absent', 'Pas de token', '']
		case 'checking':
			return ['checking', 'Vérification du token…', '']
		case 'refused':
			return ['refused', 'Token refusé', `Anthropic a refusé ce token (${status.reason}). Colle un autre token.`]
		case 'unknown':
			return [
				'unknown',
				'Token non vérifié',
				`La vérification n'a pas abouti (${status.reason}). Le chat peut quand même marcher.`,
			]
	}
	let expires = status.expiresAt ? new Date(status.expiresAt) : null
	const estimate = !expires
	if (estimate) expires = new Date(issued.getTime() + 365 * DAY)
	const days = Math.floor((expires - now) / DAY)
	const who = [status.account, status.plan].filter(Boolean).join(' · ')
	if (days < 0) return ['expired', 'Token expiré', who]
	const text = estimate
		? `Token valide · expire vers le ${dateFr(expires)} (estimation)`
		: `Token valide encore ${days} j`
	const detail = estimate
		? `Anthropic ne donne pas de date d'expiration : créé le ${dateFr(issued)}, il expire vers le ${dateFr(expires)} (1 an, estimation).${who ? ` ${who}.` : ''}`
		: `Expire le ${dateFr(expires)}.${who ? ` ${who}.` : ''}`
	return [days < 14 ? 'warn' : 'valid', days < 14 ? `Token : expire dans ${days} j` : text, detail]
}

let tokenStatus = { state: 'absent' }
let tokenAsked = false
// The token window is Paramètres › Token (settings.js opens it on anim:settings).
const tokenWindow = $('settings')
/** True when the server has no usable token. */
const missing = (state) => state === 'absent' || state === 'refused' || state === 'expired'

/** Draws the token badge and the window's detail from the server's state. */
function renderToken() {
	const [state, text, detail] = validity(tokenStatus)
	const badge = $('token-badge')
	badge.dataset.state = state
	badge.textContent = text
	$('token-detail').textContent = detail
	return [state, detail]
}

/** Shows `text` under the token field ('' hides it). */
function tokenError(text) {
	$('token-error').textContent = text
	$('token-error').hidden = !text
}

/** The token window, over the dimmed page. */
function askToken() {
	document.dispatchEvent(new CustomEvent('anim:settings', { detail: 'token' }))
	$('token-input').focus()
}

/** The server's token state on the badge ; asks for it on load when missing. */
async function refreshToken() {
	try {
		tokenStatus = await api('/api/token')
	} catch {}
	const [state] = renderToken()
	// Asked once on load ; after « Plus tard » only the red badge reopens it.
	if (!tokenAsked) {
		tokenAsked = true
		// unlock.js cancels it when this browser keeps an access : « Déverrouiller le studio » instead.
		if (missing(state) && document.dispatchEvent(new CustomEvent('anim:token-missing', { cancelable: true })))
			askToken()
	}
}

$('token-badge').addEventListener('click', askToken)
$('token-later').addEventListener('click', () => tokenWindow.close())
$('token-copy').addEventListener('click', async (e) => {
	const button = e.currentTarget
	try {
		await navigator.clipboard.writeText('claude setup-token')
		button.textContent = 'Copié'
	} catch {
		button.textContent = 'Sélectionne et copie'
	}
	setTimeout(() => (button.textContent = 'Copier'), 2000)
})
$('token-issued').value = issuedDate().toISOString().slice(0, 10)
$('token-issued').addEventListener('change', (e) => {
	try {
		localStorage.setItem(ISSUED_KEY, e.target.value)
	} catch {}
	renderToken()
})
$('token-form').addEventListener('submit', async (e) => {
	e.preventDefault()
	const input = $('token-input')
	const value = input.value.trim()
	input.value = ''
	if (!value) return tokenError("Colle d'abord le token dans le champ.")
	tokenError('')
	const before = tokenStatus
	const submit = e.submitter || $('token-form').querySelector('[type="submit"]')
	submit.disabled = true
	tokenStatus = { state: 'checking' }
	renderToken()
	try {
		tokenStatus = await api('/api/token', { token: value })
	} catch (err) {
		if (err.message === 'HTTP 400') {
			tokenStatus = before
			renderToken()
			submit.disabled = false
			return tokenError("Ce texte n'a pas la forme d'un token : copie toute la ligne qui commence par sk-ant-oat01-.")
		}
		tokenStatus = { state: 'unknown', reason: err.message }
	}
	submit.disabled = false
	const [state, detail] = renderToken()
	if (state === 'valid' || state === 'warn') {
		// unlock.js cancels it to offer keeping the access (the window stays open on that step).
		if (document.dispatchEvent(new CustomEvent('anim:token-accepted', { cancelable: true, detail: value })))
			tokenWindow.close()
	} else tokenError(detail || "Ce token n'est pas utilisable.")
})
// An access unlocked by unlock.js was just sent : show its state now.
document.addEventListener('anim:token-changed', refreshToken)
refreshToken()
setInterval(refreshToken, 60_000)

// ── sessions ─────────────────────────────────────────────────────────────

let currentSession = null
let currentProject = null
// Every live session (the server's status) : { id, running, since, waiting } ; and this page's clock minus the server's.
let live = []
let clockOffset = 0
/** At most this many sessions run a turn at once (server/chat.mjs MAX_RUNNING). */
const MAX_RUNNING = 3
const CAP_MESSAGE = `Claude travaille déjà dans ${MAX_RUNNING} sessions : envoie ce message quand l'une d'elles a fini (il reste dans la boîte).`

// The ids the rail lists : { id: true }.
let listed = {}

/** The rail (projects.js draws it, grouped by project). */
async function refreshSessions() {
	let list = []
	try {
		list = await api('/api/sessions')
	} catch {}
	listed = {}
	for (const s of list) listed[s.id] = true
	setSessions(list)
	// gate.js reads which ones are examples and when each last spoke.
	document.dispatchEvent(new CustomEvent('anim:sessions', { detail: list }))
}

/**
 * A session that just started is listed once Claude Code has written its
 * first message : the list is fetched again, a second apart, until every
 * running session is in it (5 tries).
 */
let listing = 0
// The running sessions at the last status, as one string.
let lastRunning = ''
/** Re-reads the rail until every running session is listed (5 tries). */
function listRunning(tries = 5) {
	clearTimeout(listing)
	let missing = false
	for (const s of live) if (s.id && s.running && !listed[s.id]) missing = true
	if (!missing || !tries) return
	listing = setTimeout(() => refreshSessions().then(() => listRunning(tries - 1)), 1000)
}
refreshSessions()

$('new-session').addEventListener('click', () => send({ type: 'new' }))

// ── chat ─────────────────────────────────────────────────────────────────

const messages = $('messages')
let bubble = null
let bubbleText = ''
let stopping = false
const cards = {}

/** Appends `node` to the chat, scrolled down when it was at the bottom. */
function add(node) {
	const atBottom = messages.scrollHeight - messages.scrollTop - messages.clientHeight < 40
	messages.append(node)
	if (working && node !== working) messages.append(working)
	if (atBottom) messages.scrollTop = messages.scrollHeight
	return node
}
/** A quiet line in the chat (`cls` : another kind, e.g. an error). */
const system = (text, cls = 'system') => add(el('div', `msg ${cls}`, text))
/** The line Claude Code writes into a session's history when a turn is stopped. */
const INTERRUPTED = /^\[Request interrupted by user[^\]]*\]$/

/** Appends Markdown inline `nodes` to `parent` (text, code, links, bold…). */
function mdInline(parent, nodes) {
	for (const n of nodes) {
		const type = n.type
		if (type === 'text') parent.append(n.text)
		else if (type === 'code') parent.append(copyOnClick(el('code', '', n.text)))
		else {
			// A link is its label, URL in the tooltip : nothing here navigates.
			const node = el(type === 'link' ? 'span' : type, type === 'link' ? 'md-link' : '')
			if (type === 'link') node.title = n.url
			parent.append(mdInline(node, n.children))
		}
	}
	return parent
}

/** A Markdown list as `ul` or `ol`. */
function mdList(list) {
	const node = el(list.ordered ? 'ol' : 'ul')
	if (list.ordered && list.start !== 1) node.start = list.start
	for (const item of list.items) {
		const li = mdInline(el('li'), item.inline)
		if (item.sub) li.append(mdList(item.sub))
		node.append(li)
	}
	return node
}

/** One table row of `cells`, as `tag` cells aligned by `align`. */
function mdRow(cells, tag, align) {
	const tr = el('tr')
	const n = cells.length
	for (let i = 0; i < n; i++) {
		const cell = mdInline(el(tag), cells[i])
		if (align[i]) cell.style.textAlign = align[i]
		tr.append(cell)
	}
	return tr
}

/** Markdown blocks as DOM nodes : createElement + text only, the message never becomes HTML. */
function mdBlocks(parent, blocks) {
	for (const b of blocks) {
		const type = b.type
		if (type === 'paragraph') parent.append(mdInline(el('p'), b.inline))
		else if (type === 'heading') parent.append(mdInline(el(`h${b.level}`), b.inline))
		else if (type === 'rule') parent.append(el('hr'))
		else if (type === 'quote') parent.append(mdBlocks(el('blockquote'), b.blocks))
		else if (type === 'list') parent.append(mdList(b))
		else if (type === 'code') {
			const box = el('div', 'md-code copy-box')
			const pre = el('pre')
			pre.append(el('code', b.lang && `language-${b.lang}`, b.text))
			box.append(pre, copyIcon(b.text))
			parent.append(box)
		} else if (type === 'table') {
			const box = el('div', 'md-table')
			const table = el('table')
			const head = el('thead')
			head.append(mdRow(b.head, 'th', b.align))
			const body = el('tbody')
			for (const row of b.rows) body.append(mdRow(row, 'td', b.align))
			table.append(head, body)
			box.append(table)
			parent.append(box)
		}
	}
	return parent
}

/** Claude's text as Markdown, with « Animation prête » / « Plan prêt » lines as cards. */
function renderAssistant(node, text) {
	node.replaceChildren()
	for (const p of parseMessage(text))
		node.append(p.type === 'text' ? mdBlocks(el('div', 'md'), markdown(p.text)) : resultCard(p))
	return node
}

/** Ends the streamed bubble : the next text opens a new one. */
function endBubble() {
	bubble = null
}

/** Streams into the bubble : the whole text so far is rendered again on each delta. */
function appendText(text) {
	if (!bubble) {
		bubble = add(el('div', 'msg assistant'))
		bubbleText = ''
	}
	bubbleText += text
	renderAssistant(bubble, bubbleText)
	messages.scrollTop = messages.scrollHeight
}

/** Claude works (`busy`) or not : Stop, the working line. */
function setBusy(busy) {
	$('stop').hidden = !busy
	if (!busy) stopping = false
	showWorking(busy, live.find((s) => s.id && s.id === currentSession)?.since)
}

// While Claude works : a line at the end of the chat — a moving mark, a verb
// that changes every few seconds, the elapsed time, and the tool in use.
const VERBS = ['Réfléchit', 'Compose', 'Anime', 'Ajuste', 'Dessine', 'Cale le rythme', 'Peaufine', 'Vérifie']
let working = null
let workTimer = 0
/** `since` : when the turn started (server ms), when known — a session opened mid-turn counts from there. */
function showWorking(on, since) {
	if (!on) {
		clearInterval(workTimer)
		working?.remove()
		working = null
		return
	}
	if (working) return
	const start = since ? since + clockOffset : Date.now()
	const mark = el('span', 'working-mark')
	mark.setAttribute('aria-hidden', 'true')
	const verb = el('span', 'working-verb', `${VERBS[0]}…`)
	const time = el('span', 'working-time', '0 s')
	const detail = el('span', 'working-detail')
	working = el('div', 'working')
	working.setAttribute('role', 'status')
	working.append(mark, verb, time, detail)
	let i = 0
	workTimer = setInterval(() => {
		const s = Math.floor((Date.now() - start) / 1000)
		time.textContent = s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`
		if (s && s % 4 === 0) verb.textContent = `${VERBS[++i % VERBS.length]}…`
	}, 1000)
	add(working)
}
/** The tool Claude is using, shown on the working line. */
function workingDetail(text) {
	if (working) working.querySelector('.working-detail').textContent = text
}

/** The card of an AskUserQuestion : its options, « Autre », Envoyer. */
function askCard(msg) {
	const card = el('div', 'ask')
	card.dataset.id = msg.id
	const answers = {}
	const questions = msg.questions || []
	const submit = el('button', 'primary', 'Répondre')
	submit.type = 'button'
	submit.disabled = true
	/** True when every question has an answer. */
	const ready = () => {
		for (const q of questions) if (!answers[q.question]) return false
		return true
	}
	/** Sends the answers and locks the card. */
	const finish = () => {
		if (!ready()) return
		send({ type: 'answer', id: msg.id, answers })
		lock(card)
	}
	const single = questions.length === 1 && !questions[0].multiSelect
	for (const q of questions) {
		const box = el('div', 'q')
		if (q.header) box.append(el('span', 'chip', q.header))
		box.append(el('div', '', q.question))
		const opts = el('div', 'options')
		const picked = []
		for (const o of q.options || []) {
			const b = el('button', 'option')
			b.type = 'button'
			b.setAttribute('aria-pressed', 'false')
			b.append(el('span', '', o.label))
			if (o.description) b.append(el('span', 'desc', o.description))
			b.addEventListener('click', () => {
				if (q.multiSelect) {
					const i = picked.indexOf(o.label)
					if (i === -1) picked.push(o.label)
					else picked.splice(i, 1)
					b.setAttribute('aria-pressed', String(i === -1))
					answers[q.question] = picked.join(', ')
				} else {
					for (const other of opts.children) other.setAttribute('aria-pressed', String(other === b))
					answers[q.question] = o.label
				}
				submit.disabled = !ready()
				if (single) finish()
			})
			opts.append(b)
		}
		const other = el('form', 'other')
		const input = el('input')
		input.placeholder = 'Autre réponse…'
		other.append(input)
		other.addEventListener('submit', (e) => {
			e.preventDefault()
			if (!input.value.trim()) return
			answers[q.question] = input.value.trim()
			for (const b of opts.children) b.setAttribute('aria-pressed', 'false')
			submit.disabled = !ready()
			if (single) finish()
		})
		input.addEventListener('input', () => {
			if (input.value.trim()) answers[q.question] = input.value.trim()
			submit.disabled = !ready()
		})
		box.append(opts, other)
		card.append(box)
	}
	if (!single) {
		submit.addEventListener('click', finish)
		card.append(submit)
	}
	return card
}

/** The card of a plan to approve or send back. */
function planCard(msg) {
	const card = el('div', 'ask plan')
	card.dataset.id = msg.id
	card.append(el('span', 'chip', 'Plan'), el('div', 'plan-text', msg.plan))
	const feedback = el('input')
	feedback.placeholder = "Ce qu'il faut changer (si tu refuses)…"
	const row = el('div', 'row')
	const ok = el('button', 'primary', 'Approuver')
	const no = el('button', '', 'Refuser')
	ok.type = no.type = 'button'
	ok.addEventListener('click', () => {
		send({ type: 'plan', id: msg.id, approve: true })
		lock(card)
	})
	no.addEventListener('click', () => {
		send({ type: 'plan', id: msg.id, approve: false, feedback: feedback.value })
		lock(card)
	})
	row.append(ok, no)
	card.append(feedback, row)
	return card
}

/** A card answered : its controls off. */
function lock(card) {
	card.classList.add('done')
	for (const c of card.querySelectorAll('button, input')) c.disabled = true
}

/** Shows card `msg` once, made by `make`. */
function showCard(msg, make) {
	if (cards[msg.id]) return
	endBubble()
	cards[msg.id] = add(make(msg))
}

let hadState = false
let reconnected = false
/** Empties the chat on screen : another session is shown. */
function clearChat() {
	showWorking(false)
	messages.replaceChildren()
	bubble = null
	stopping = false
	for (const id in cards) delete cards[id]
}
const on = {
	state(m) {
		// Back after a lost connection : the server shows this tab its last session ; this tab's own comes back.
		if (!hadState && reconnected && currentSession) {
			hadState = true
			return send({ type: 'resume', sessionId: currentSession })
		}
		// Nothing on screen yet (the working line below does not count).
		const blank = !messages.children.length
		const project = m.project ?? null
		if (m.sessionId !== currentSession || project !== currentProject) {
			currentSession = m.sessionId
			currentProject = project
			setCurrent(currentSession, currentProject)
			refreshSessions()
		}
		setBusy(m.busy)
		for (const p of m.pending) on[p.type]?.(p)
		// A reload loses the chat on screen : fetch the history back (a running
		// session's too : nothing stops) — unless router.js resumes the session
		// named in the URL instead (it cancels this event).
		if (
			!hadState &&
			blank &&
			document.dispatchEvent(new CustomEvent('anim:reload-session', { detail: m.sessionId, cancelable: true })) &&
			m.sessionId
		)
			send({ type: 'resume', sessionId: m.sessionId })
		hadState = true
	},
	/** Every live session : the rail's marks, the cap ; a turn that starts or ends anywhere reorders the rail. */
	status(m) {
		live = m.sessions
		clockOffset = Date.now() - m.now
		setStatus(live, clockOffset)
		let running = ''
		for (const s of live) if (s.running) running += `${s.id},`
		if (running === lastRunning) return listRunning()
		lastRunning = running
		refreshSessions().then(() => listRunning())
	},
	user(m) {
		endBubble()
		add(el('div', 'msg user', m.text))
	},
	delta(m) {
		appendText(m.text)
		workingDetail('')
	},
	'assistant-end'() {
		endBubble()
	},
	tool(m) {
		endBubble()
		add(el('div', 'tool', m.summary))
		workingDetail(m.summary)
	},
	ask(m) {
		showCard(m, askCard)
	},
	plan(m) {
		showCard(m, planCard)
	},
	answered(m) {
		if (cards[m.id]) lock(cards[m.id])
	},
	result(m) {
		endBubble()
		if (stopping) system('Interrompu.')
		else if (m.isError) system("Le tour s'est terminé sur une erreur.", 'msg error')
		refreshSessions()
		document.dispatchEvent(new Event('turn-end'))
	},
	/** A project.json changed (a session recorded, an animation tagged) : the rail and filters again. */
	projects() {
		refreshProjects()
	},
	reset() {
		clearChat()
	},
	history(m) {
		clearChat()
		for (const h of m.messages) {
			// Claude Code records a Stop as a user line « [Request interrupted by user…] » : the quiet line Stop shows live.
			if (h.role === 'user' && INTERRUPTED.test(h.text.trim())) {
				system('Interrompu.')
				continue
			}
			const node = add(el('div', `msg ${h.role}`, h.text))
			if (h.role === 'assistant') renderAssistant(node, h.text)
		}
		// Opened while Claude writes : no line between the question and its answer ;
		// what it wrote so far of this message, the rest follows live.
		if (!m.running) system('Session reprise : la suite de la conversation continue ici.')
		if (m.streaming) appendText(m.streaming)
	},
	error(m) {
		// A message the server refused (the cap) : back in the box when it is empty.
		if (m.text && !$('prompt').value) $('prompt').value = m.text
		if (m.message === 'no-token') {
			askToken()
			system("Colle d'abord ton token Claude Code (bouton du token, en haut à droite).", 'msg error')
		} else system(m.message, 'msg error')
	},
}

/**
 * Renders one server message as if it came from the WebSocket. Dev and the
 * browser suites, no token needed :
 *   (await import('/app.js')).receive({ type: 'delta', text: '…' })
 */
export const receive = (m) => {
	// activity.js (gauge, warning, Activité strip) reads every message too.
	document.dispatchEvent(new CustomEvent('anim:server', { detail: m }))
	return on[m.type]?.(m)
}

let ws = null
const outbox = []

/** Sends `msg` to the server now, or once the socket opens. */
function send(msg) {
	if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg))
	else outbox.push(msg)
}

/** Opens the chat's WebSocket ; it reconnects 2 s after a drop. */
function connect() {
	ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`)
	ws.addEventListener('open', () => {
		$('link-state').dataset.up = 'true'
		while (outbox.length) ws.send(JSON.stringify(outbox.shift()))
	})
	ws.addEventListener('message', (e) => {
		receive(JSON.parse(e.data))
	})
	ws.addEventListener('close', () => {
		$('link-state').dataset.up = 'false'
		hadState = false
		reconnected = true
		setTimeout(connect, 2000)
	})
}
connect()

/** True when MAX_RUNNING sessions run a turn (this one's included). */
export function capReached() {
	let n = 0
	for (const s of live) if (s.running) n++
	return n >= MAX_RUNNING
}

// The composer grows with its text up to 10 lines (style.css's max-height), then scrolls ; back to
// 2 lines once empty. Every write to the box goes through its value setter (drafts, @ mentions,
// « Demander à Claude… », an example's prompt, the send) : it refits after each.
const promptBox = $('prompt')
/** Sets the box's height to its text, the CSS min / max bounding it. */
function fitPrompt() {
	promptBox.style.height = 'auto'
	promptBox.style.height = `${promptBox.scrollHeight}px`
}
const valueOf = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')
Object.defineProperty(promptBox, 'value', {
	configurable: true,
	get() {
		return valueOf.get.call(this)
	},
	set(text) {
		valueOf.set.call(this, text)
		fitPrompt()
	},
})
promptBox.addEventListener('input', fitPrompt)
// A wider or narrower column rewraps the text (no ResizeObserver : jsdom, an old browser).
let promptWidth = 0
window.ResizeObserver &&
	new ResizeObserver(() => {
		if (promptBox.clientWidth === promptWidth) return
		promptWidth = promptBox.clientWidth
		fitPrompt()
	}).observe(promptBox)
fitPrompt()

$('composer').addEventListener('submit', (e) => {
	e.preventDefault()
	const text = $('prompt').value
	if (!text.trim()) return
	// A message into the running session is queued ; one that would start a turn waits for a free place.
	if ($('stop').hidden && capReached()) return system(CAP_MESSAGE, 'msg error')
	$('prompt').value = ''
	send({ type: 'send', text })
})
$('prompt').addEventListener('keydown', (e) => {
	if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
		e.preventDefault()
		$('composer').requestSubmit()
	}
})
$('stop').addEventListener('click', () => {
	stopping = true
	send({ type: 'stop' })
})
// A ready prompt from another tab (a video plan's « Créer cette animation ») :
// sent as the first message of a new session.
document.addEventListener('anim:prompt', (e) => {
	send({ type: 'new' })
	$('prompt').value = e.detail.text
	$('composer').requestSubmit()
})

// What page-bridge.js needs to start or resume a session for a page.
/** A new session ; in project `project` (its folder name) when given. */
export function newSession(project = null) {
	send(project ? { type: 'new', project } : { type: 'new' })
}
/** Opens session `id` : its history, then its live stream. */
export function resumeSession(id) {
	send({ type: 'resume', sessionId: id })
}

// The context warning's two actions (activity.js asks, after its confirmation) ; the gate's summary too.
document.addEventListener('anim:handoff', () => send({ type: 'handoff' }))
// The gate's free way out : the server's own recap opens the next session (gate.js).
document.addEventListener('anim:recap', () => send({ type: 'recap' }))
document.addEventListener('anim:compact', () => send({ type: 'compact' }))

// Text for the composer from another part of the page (Réglages' « Demander à
// Claude… ») : added after what is already typed, on its own line, not sent.
/** Adds `text` to the message box, after what is typed, unsent. */
export function compose(text) {
	const prompt = $('prompt')
	const before = prompt.value.replace(/\s+$/, '')
	prompt.value = before ? `${before}\n${text}` : text
	prompt.focus()
	prompt.setSelectionRange(prompt.value.length, prompt.value.length)
}
document.addEventListener('anim:compose', (e) => compose(e.detail.text))
