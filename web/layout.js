// Layout « chat first » : the side panel (its tabs, tabs.js : one per
// animation, page or file opened, as many Galerie, Fichiers, Vidéos, Pages
// and Terminal as asked), beside the chat or « en grand » over the whole width, its splitter,
// the sessions rail, the narrow-window menu, and the cards that Claude's
// « Animation prête » / « Plan prêt » / « Page prête » lines become in the chat.
// The views themselves stay in their own modules ; this file only moves them.

import * as preview from './preview.js'
import { formatLabel, titleOf } from './gallery.js'
import * as pages from './pages.js'
import * as tabsUi from './tabs.js'

const $ = (id) => document.getElementById(id)
const app = $('app')
const panel = $('side-panel')
const splitter = $('splitter')
const WIDTH_KEY = 'anim-studio.panelWidth'
const RAIL_KEY = 'anim-studio.rail'
const MODE_KEY = 'anim-studio.panelMode'
const narrow = matchMedia('(max-width: 820px)')

function el(tag, cls, text) {
	const e = document.createElement(tag)
	if (cls) e.className = cls
	if (text !== undefined) e.textContent = text
	return e
}

const store = {
	get(key) {
		try {
			return localStorage.getItem(key)
		} catch {
			return null
		}
	},
	set(key, value) {
		try {
			localStorage.setItem(key, value)
		} catch {}
	},
}

// ── side panel ───────────────────────────────────────────────────────────

/** The kind of tab a menu entry (`data-open`) opens. */
const KIND_OF = {
	gallery: 'gallery',
	files: 'files',
	videos: 'videos',
	terminal: 'terminal',
	pages: 'pages',
	skills: 'skills',
}

/** Shows the panel on its tabs as they are. */
export function showPanel() {
	// The chat keeps its room : the rail folds to icons while the panel is open.
	if (panel.hidden) setRail(true)
	panel.hidden = false
	splitter.hidden = false
	app.dataset.menu = 'closed'
	tabsUi.show()
	changed()
}

/** A new tab of `kind` (Galerie, Fichiers, Vidéos, Terminal, Pages ; a key focuses its tab), the panel open on it. */
export function openKind(kind, options) {
	const tab = tabsUi.openTab(kind, options)
	showPanel()
	return tab
}

/** The panel on a tab of `kind` : the one used last, else a new one. */
export function showKind(kind) {
	const tab = tabsUi.latest(kind)
	if (!tab) return openKind(kind)
	tabsUi.selectTab(tab.id)
	showPanel()
	return tab
}

/**
 * Opens the panel on `view` (the header menu, a page's openView) : a new
 * Galerie, Fichiers, Vidéos, Terminal or Pages tab ; « preview » and
 * « editor », the tab of that kind used last ; « page:<nom> », that page.
 */
export function openPanel(view) {
	if (view.startsWith('page:')) return openPage(view.slice(5))
	if (KIND_OF[view]) return openKind(KIND_OF[view])
	const tab = tabsUi.latest(view === 'preview' ? 'animation' : view)
	if (tab) {
		tabsUi.selectTab(tab.id)
		return showPanel()
	}
	return openKind('gallery')
}

export function closePanel() {
	panel.hidden = true
	splitter.hidden = true
	setRail(store.get(RAIL_KEY) === 'collapsed')
	changed()
}

/** Opens `name` in its own tab (or the one it has), beside the chat. */
export function openAnimation(name) {
	return openKind('animation', { key: name, title: titleOf(name) })
}

/** Opens the page `name` (a mini-app in /work/pages/) in its own panel tab. */
export function openPage(name) {
	return openKind('page', { key: name, title: pages.titleOf(name) })
}

/** The plan a Vidéos tab was opened on (« Voir le plan › ») : router.js puts it in the URL (/videos/<sujet>). */
export const videosTopic = () => {
	const tab = tabsUi.activeTab()
	return tab?.kind === 'videos' ? tab.state.topic || null : null
}

/** Opens Vidéos (the tab used last, else a new one) ; `name` : the plan (its videos/ folder) it was opened for. */
export function openVideos(name = null) {
	const tab = showKind('videos')
	tab.state.topic = name
	changed()
}

// « En grand » : the panel takes the whole width (rail, chat and splitter
// hidden, the header stays). Remembered ; a narrow window's sheet already
// covers the chat, so there the button goes.
let wide = store.get(MODE_KEY) === 'wide'
const wideButton = $('panel-wide')

export const isWide = () => wide
/** « En grand » on or off without remembering it : a URL's ?grand (router.js). */
export function setWide(on) {
	wide = on
	changed()
}

function changed() {
	const open = !panel.hidden
	const tab = open ? tabsUi.activeTab() : null
	app.dataset.panel = !open ? 'closed' : wide && !narrow.matches ? 'wide' : 'beside'
	wideButton.hidden = narrow.matches
	const label = wide ? 'Revenir à côté du chat' : 'Afficher en grand'
	wideButton.title = label
	wideButton.setAttribute('aria-label', label)
	wideButton.setAttribute('aria-pressed', String(wide))
	const kind = tab?.kind
	for (const b of document.querySelectorAll('.menu [data-open]'))
		b.setAttribute('aria-current', String(KIND_OF[b.dataset.open] === kind))
	$('pages-toggle').setAttribute('aria-current', String(kind === 'pages' || kind === 'page'))
	const shownAnim = kind === 'animation' ? tab.key : null
	const page = kind === 'page' ? tab.key : null
	for (const button of document.querySelectorAll('.result-card button[data-anim]')) {
		const on = button.dataset.anim === shownAnim
		button.dataset.state = on ? 'open' : 'closed'
		button.textContent = on ? 'Ouvert à côté' : 'Ouvrir à côté ›'
	}
	for (const button of document.querySelectorAll('.result-card button[data-page]')) {
		const on = button.dataset.page === page
		button.dataset.state = on ? 'open' : 'closed'
		button.textContent = on ? 'Ouvert à côté' : 'Ouvrir à côté ›'
	}
	for (const button of document.querySelectorAll('.result-card button[data-plan]')) {
		const on = kind === 'videos'
		button.dataset.state = on ? 'open' : 'closed'
		button.textContent = on ? 'Ouvert à côté' : 'Voir le plan ›'
	}
	// router.js : each move is a step in the browser's history.
	document.dispatchEvent(new Event('anim:moved'))
}

document.addEventListener('anim:tab', changed)
document.addEventListener('preview-open', changed)
// The last tab closed : the panel goes ; the Galerie menu opens it again.
document.addEventListener('anim:tabs-empty', closePanel)
// A tab asked for by the « + » picker.
document.addEventListener('anim:open-tab', (e) => {
	const { kind, key } = e.detail
	if (kind === 'animation') openAnimation(key)
	else if (kind === 'page') openPage(key)
	else openKind(kind)
})
$('panel-close').addEventListener('click', closePanel)
wideButton.addEventListener('click', () => {
	wide = !wide
	store.set(MODE_KEY, wide ? 'wide' : 'beside')
	changed()
})

/**
 * A chat card's « Ouvrir à côté » : the session on the left, the view on the
 * right — « En grand » is left (and forgotten) before `open` runs.
 */
function besideChat(open) {
	if (wide) {
		wide = false
		store.set(MODE_KEY, 'beside')
	}
	open()
}
narrow.addEventListener?.('change', changed)
// Text put in the composer from the panel : on a narrow window the sheet goes, so it is seen.
for (const type of ['anim:compose', 'anim:mention'])
	document.addEventListener(type, () => narrow.matches && !panel.hidden && closePanel())
$('panel-back').addEventListener('click', closePanel)
// The header menu : a new tab each time ; the panel closed on a tab of that
// kind, the menu shows that one first.
for (const b of document.querySelectorAll('.menu [data-open]')) {
	b.addEventListener('click', () => {
		const kind = KIND_OF[b.dataset.open]
		if (panel.hidden && tabsUi.activeTab()?.kind === kind) showPanel()
		else openKind(kind)
	})
}
// A page from the Pages list or the header's Pages menu.
document.addEventListener('click', (e) => {
	const b = e.target.closest('#pages-list [data-page], #pages-pop [data-page]')
	if (b) openPage(b.dataset.page)
})
$('pages-all').addEventListener('click', () => openKind('pages'))

// Width : a share of the row, remembered in this browser.
function setWidth(percent) {
	const w = Math.min(75, Math.max(25, percent))
	app.style.setProperty('--panel-w', `${w}%`)
	return w
}
let width = setWidth(Number(store.get(WIDTH_KEY)) || 45)

splitter.addEventListener('pointerdown', (e) => {
	e.preventDefault()
	splitter.setPointerCapture(e.pointerId)
	splitter.classList.add('dragging')
	app.classList.add('resizing')
	const box = splitter.parentElement.getBoundingClientRect()
	const move = (ev) => (width = setWidth(((box.right - ev.clientX) / box.width) * 100))
	const up = () => {
		splitter.removeEventListener('pointermove', move)
		splitter.classList.remove('dragging')
		app.classList.remove('resizing')
		store.set(WIDTH_KEY, String(Math.round(width)))
	}
	splitter.addEventListener('pointermove', move)
	splitter.addEventListener('pointerup', up, { once: true })
	splitter.addEventListener('pointercancel', up, { once: true })
})
splitter.addEventListener('keydown', (e) => {
	const step = e.key === 'ArrowLeft' ? 2 : e.key === 'ArrowRight' ? -2 : 0
	if (!step) return
	e.preventDefault()
	width = setWidth(width + step)
	store.set(WIDTH_KEY, String(Math.round(width)))
})

// ── sessions rail, narrow menu ───────────────────────────────────────────

function setRail(collapsed) {
	app.dataset.rail = collapsed ? 'collapsed' : 'open'
	const b = $('rail-collapse')
	b.textContent = collapsed ? '›' : '‹'
	b.title = collapsed ? 'Déplier' : 'Replier'
	b.setAttribute('aria-label', collapsed ? 'Déplier les sessions' : 'Replier les sessions')
}
setRail(store.get(RAIL_KEY) === 'collapsed')

$('rail-collapse').addEventListener('click', () => {
	if (narrow.matches) return (app.dataset.railDrawer = 'closed')
	const collapsed = app.dataset.rail !== 'collapsed'
	setRail(collapsed)
	store.set(RAIL_KEY, collapsed ? 'collapsed' : 'open')
})
$('rail-open').addEventListener('click', () => {
	app.dataset.railDrawer = app.dataset.railDrawer === 'open' ? 'closed' : 'open'
	app.dataset.menu = 'closed'
})
$('menu-toggle').addEventListener('click', () => {
	const open = app.dataset.menu !== 'open'
	app.dataset.menu = open ? 'open' : 'closed'
	$('menu-toggle').setAttribute('aria-expanded', String(open))
	app.dataset.railDrawer = 'closed'
})
// The drawer closes once a session is picked ; the menu once an item is.
$('rail').addEventListener('click', (e) => {
	if (
		narrow.matches &&
		e.target.closest(
			'#session-list .session-open, #session-list .project-new, #session-list .project-claude, #new-session',
		)
	)
		app.dataset.railDrawer = 'closed'
})
$('menu').addEventListener('click', (e) => {
	if (e.target.closest('button, a') && !e.target.closest('#pages-toggle')) {
		app.dataset.menu = 'closed'
		$('menu-toggle').setAttribute('aria-expanded', 'false')
	}
})

// ── cards in Claude's messages ───────────────────────────────────────────

let thumbs = []

/** The card for a parsed { type: 'animation' | 'plan' | 'page' } part (messages.js). */
export function resultCard(part) {
	const card = el('div', 'result-card')
	const meta = el('div', 'meta')
	const info = el('div', 'info')
	const button = el('button', 'primary')
	button.type = 'button'
	if (part.type === 'animation') {
		const thumb = el('div', 'thumb')
		const frame = el('iframe')
		frame.title = `Miniature de ${part.title}`
		frame.loading = 'lazy'
		frame.tabIndex = -1
		frame.setAttribute('sandbox', 'allow-scripts allow-same-origin')
		frame.src = preview.animationUrl(part.name, '?thumb')
		thumb.append(frame)
		thumbs = thumbs.filter((t) => t.frame.isConnected)
		thumbs.push({ frame, info })
		info.textContent = part.name
		button.dataset.anim = part.name
		button.addEventListener('click', () => besideChat(() => openAnimation(part.name)))
		card.append(thumb)
	} else if (part.type === 'page') {
		// No live thumbnail : a page is an app, its script may write in its folder.
		card.append(el('div', 'thumb plan-icon', 'PAGE'))
		info.textContent = `pages/${part.name}/`
		button.dataset.page = part.name
		button.addEventListener('click', () => besideChat(() => openPage(part.name)))
	} else {
		card.append(el('div', 'thumb plan-icon', 'PLAN'))
		info.textContent = `videos/${part.topic}/PLAN.md`
		button.dataset.plan = part.topic
		button.addEventListener('click', () => besideChat(() => openVideos(part.topic)))
	}
	meta.append(el('div', 'title', part.title), info)
	card.append(meta, button)
	queueMicrotask(changed)
	return card
}

// A card's thumbnail announces its size and duration : « 16:9 · 8 s ».
window.addEventListener('message', (e) => {
	if (e.origin !== preview.PREVIEW || e.data?.type !== 'anim:ready') return
	for (const t of thumbs) {
		if (t.frame.contentWindow !== e.source) continue
		const { width: w, height: h, duration } = e.data
		t.info.textContent = [formatLabel(w, h), duration ? `${String(duration).replace('.', ',')} s` : '']
			.filter(Boolean)
			.join(' · ')
	}
})

changed()
