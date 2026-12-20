// The side panel's tabs : one per opened thing. An animation or a page has
// one tab (opening it again focuses that tab), Galerie, Fichiers, Vidéos,
// Pages and Terminal a new one each time. createTabs() is the pure state —
// the tabs, the active one, the closed ones (to reopen) and the panel's steps
// (Back / Forward, router.js) ; the rest of this file is a thin DOM layer :
// the tab row, the « ⌄ » list of every tab and the « + » picker.
//
// The views stay in their modules, which follow the tabs through events on
// document (detail.tab : { id, kind, key, title, state }) :
//   anim:tab-leave  the tab on screen steps aside (save what it shows in tab.state)
//   anim:tab        the tab to show (build or re-bind its view)
//   anim:tab-close  the tab is gone (free what it held)
//   anim:tabs-empty the last tab closed (layout.js closes the panel)
//   anim:open-tab   asked from here (picker) : { kind, key } for layout.js to open

/** Each kind : the panel section (data-panel) it shows in, its name. */
export const KINDS = {
	gallery: { view: 'gallery', label: 'Galerie' },
	animation: { view: 'preview', label: 'Animation' },
	files: { view: 'files', label: 'Fichiers' },
	editor: { view: 'editor', label: 'Fichier' },
	videos: { view: 'videos', label: 'Vidéos' },
	terminal: { view: 'terminal', label: 'Terminal' },
	pages: { view: 'pages', label: 'Pages' },
	page: { view: 'page', label: 'Page' },
	skills: { view: 'skills', label: 'Skills' },
}
/** One tab per key : opening it again focuses it. */
const KEYED = { animation: true, page: true, editor: true }

/** The panel section a tab shows : page tabs have their own (`page:<nom>`). */
export const viewOf = (tab) => (tab.kind === 'page' ? `page:${tab.key}` : KINDS[tab.kind].view)
/** A tab as the lists name it : « Fichiers · uploads », else its title. */
export const longTitle = (tab) => (tab.kind === 'files' ? `Fichiers · ${tab.title}` : tab.title)

/**
 * The tabs' state. `saved` : what saved() and journal() gave before (a
 * reload), all optional. A step is what the panel shows : { id, kind, title,
 * open, wide, sub } — sub, a Fichiers tab's place.
 */
export function createTabs(saved = {}) {
	const list = Array.isArray(saved.tabs) ? saved.tabs.filter((t) => t && typeof t.id === 'string' && KINDS[t.kind]) : []
	for (const t of list) if (!t.state || typeof t.state !== 'object') t.state = {}
	let active = list.some((t) => t.id === saved.active) ? saved.active : (list[0]?.id ?? null)
	let seq = Number(saved.seq) || 0
	for (const t of list) seq = Math.max(seq, Number(t.id.slice(1)) || 0)
	let used = 0
	for (const t of list) used = Math.max(used, Number(t.used) || 0)
	const closed = saved.closed && typeof saved.closed === 'object' ? saved.closed : {}
	const steps = Array.isArray(saved.steps) ? saved.steps : []
	let cur = Number.isInteger(saved.cur) && saved.cur < steps.length ? saved.cur : steps.length - 1

	/** The tab of id `id`, or null. */
	const get = (id) => list.find((t) => t.id === id) || null

	/** Makes tab `id` the active one ; the tab, or null when unknown. */
	function activate(id) {
		const tab = get(id)
		if (!tab) return null
		active = id
		tab.used = ++used
		return tab
	}

	/** « Terminal », « Terminal 2 »… : the first name no open terminal has. */
	function terminalTitle() {
		const taken = {}
		for (const t of list) if (t.kind === 'terminal') taken[t.title] = true
		for (let n = 1; ; n++) {
			const title = n === 1 ? 'Terminal' : `Terminal ${n}`
			if (!taken[title]) return title
		}
	}

	/** Opens a tab of `kind` (focuses the one already open on `key` for an animation, a page, a file) and makes it active. */
	function open(kind, { key = null, title, state } = {}) {
		if (KEYED[kind]) {
			const found = list.find((t) => t.kind === kind && t.key === key)
			if (found) return activate(found.id)
		}
		const name =
			title ||
			(kind === 'terminal'
				? terminalTitle()
				: KEYED[kind]
					? String(key)
					: kind === 'files'
						? 'work'
						: KINDS[kind].label)
		const tab = { id: `t${++seq}`, kind, key, title: name, state: state || {} }
		list.push(tab)
		return activate(tab.id)
	}

	/** Closes `id` : its right neighbour becomes active, else its left ; kept to reopen. */
	function close(id) {
		const i = list.findIndex((t) => t.id === id)
		if (i < 0) return null
		const [tab] = list.splice(i, 1)
		closed[id] = { tab, index: i }
		if (active === id) {
			active = null
			const next = list[i] || list[i - 1]
			if (next) activate(next.id)
		}
		return tab
	}

	/** A closed tab back at its former position, with its last state. */
	function reopen(id) {
		const c = closed[id]
		if (!c) return null
		delete closed[id]
		list.splice(Math.min(c.index, list.length), 0, c.tab)
		return c.tab
	}

	// ── the panel's steps ──

	/** True when two steps are the same place (tab, panel open, wide, sub-place). */
	const same = (a, b) => !!a && !!b && a.id === b.id && a.open === b.open && a.wide === b.wide && a.sub === b.sub

	/** What the panel shows : `open` and `wide` are the panel's. */
	function place(open, wide) {
		const tab = open ? get(active) : null
		if (!tab) return { id: null, kind: null, title: 'Chat', open: false, wide: false, sub: '' }
		return {
			id: tab.id,
			kind: tab.kind,
			title: longTitle(tab),
			open: true,
			wide: !!wide,
			sub: tab.kind === 'files' ? JSON.stringify(tab.state.place || null) : '',
		}
	}

	/** A step can be gone back to : the panel closed, a tab open, or closed but not a terminal (its shell is gone). */
	function alive(s) {
		if (!s) return false
		if (!s.open) return true
		return !!get(s.id) || (!!closed[s.id] && closed[s.id].tab.kind !== 'terminal')
	}

	/** Records what the panel shows ; true when it is a new step (the steps after the current one are dropped). */
	function record(open, wide) {
		const p = place(open, wide)
		if (same(p, steps[cur])) {
			steps[cur] = p
			return false
		}
		steps.length = cur + 1
		steps.push(p)
		cur = steps.length - 1
		// The closed tabs no step leads to are forgotten.
		const kept = {}
		for (const s of steps) if (s) kept[s.id] = true
		for (const id in closed) if (!kept[id]) delete closed[id]
		return true
	}

	/** Puts the current place at step `n` (a reload, an entry this state never saw). */
	function seat(n, open, wide) {
		while (steps.length < n) steps.push(null)
		steps[n] = place(open, wide)
		cur = n
	}

	/**
	 * The steps worth going to in `dir` (-1 back, 1 forward), nearest first : at
	 * most `max`. An unknown one (null : before a reload that lost the journal)
	 * counts : its URL says where it was.
	 */
	function walk(dir, max) {
		const out = []
		let last = steps[cur]
		for (let i = cur + dir; i >= 0 && i < steps.length && out.length < max; i += dir) {
			const s = steps[i]
			if (s !== null && (!alive(s) || same(s, last))) continue
			out.push(i)
			last = s
		}
		return out
	}

	/**
	 * Goes to step `n` : a closed tab is reopened, the active tab and a Fichiers
	 * place set. { step, dead } — dead : nothing to show there (a closed
	 * terminal, an unknown step) ; the step is current either way.
	 */
	function go(n) {
		const s = steps[n]
		if (n >= 0 && n < steps.length) cur = n
		if (!alive(s)) return { step: s || null, dead: true }
		if (s.open) {
			if (!get(s.id)) reopen(s.id)
			const tab = activate(s.id)
			if (s.sub) tab.state.place = JSON.parse(s.sub)
		}
		return { step: s, dead: false }
	}

	return {
		list: () => list,
		get,
		active: () => get(active),
		/** The tab of `kind` used last, or null. */
		latest: (kind) => {
			let best = null
			for (const t of list) if (t.kind === kind && (!best || (t.used || 0) > (best.used || 0))) best = t
			return best
		},
		find: (kind, key) => list.find((t) => t.kind === kind && t.key === key) || null,
		isClosed: (id) => !!closed[id],
		open,
		activate,
		close,
		reopen,
		record,
		seat,
		go,
		cur: () => cur,
		step: (n) => steps[n] || null,
		alive: (n) => alive(steps[n]),
		/** The step to go to in `dir`, or -1. */
		target: (dir) => walk(dir, 1)[0] ?? -1,
		/** The last 10 known steps in `dir`, nearest first : { n, title, kind, closed }. */
		steps: (dir, max = 10) =>
			walk(dir, max)
				.filter((n) => steps[n])
				.map((n) => ({ n, title: steps[n].title, kind: steps[n].kind, closed: steps[n].open && !get(steps[n].id) })),
		/** For localStorage : the tabs and the active one (a terminal reloads fresh). */
		saved: () => ({ tabs: list.map((t) => (t.kind === 'terminal' ? { ...t, state: {} } : t)), active, seq }),
		/** For sessionStorage : the steps and the closed tabs. */
		journal: () => ({ steps, cur, closed }),
	}
}

// ── the page ─────────────────────────────────────────────────────────────

const TABS_KEY = 'anim-studio.tabs'
const STEPS_KEY = 'anim-studio.steps'

/** The JSON object kept under `key` in `store()`, {} when absent or broken. */
function read(store, key) {
	try {
		return JSON.parse(store().getItem(key) || '{}') || {}
	} catch {
		return {}
	}
}
/** Keeps `value` as JSON under `key` in `store()` ; a refusal is ignored. */
function write(store, key, value) {
	try {
		store().setItem(key, JSON.stringify(value))
	} catch {}
}
/** This browser's localStorage (read when called). */
const local = () => localStorage
/** This tab's sessionStorage (read when called). */
const session = () => sessionStorage

// Icons Lucide (ISC) : circle-play, layout-grid, folder, file-text, clapperboard, square-terminal, list, panels-top-left, book-open.
const PATHS = {
	animation: '<circle cx="12" cy="12" r="10"/><path d="m10 8 6 4-6 4z"/>',
	gallery:
		'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
	files:
		'<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
	editor:
		'<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4M10 9H8M16 13H8M16 17H8"/>',
	videos:
		'<path d="M20.2 6 3 11l-.9-2.4c-.3-1.1.3-2.2 1.3-2.5l13.5-4c1.1-.3 2.2.3 2.5 1.3ZM6.2 5.3l3.1 3.9M12.4 3.4l3.1 4M3 11h18v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',
	terminal: '<path d="m7 11 2-2-2-2M11 13h4"/><rect x="3" y="3" width="18" height="18" rx="2"/>',
	pages: '<path d="M3 12h.01M3 18h.01M3 6h.01M8 12h13M8 18h13M8 6h13"/>',
	page: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/>',
	skills:
		'<path d="M12 5v16"/><path d="M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z"/>',
}
/** The icon of a tab `kind`, as SVG markup. */
export const tabIcon = (kind) =>
	`<svg class="tab-icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[kind] || ''}</svg>`

/** A new `tag` element with its class and text. */
function el(tag, cls, text) {
	const e = document.createElement(tag)
	if (cls) e.className = cls
	if (text !== undefined) e.textContent = text
	return e
}

const page = typeof document !== 'undefined' && document.querySelector('.panel-head .tabs')

/** The page's tabs ; null outside the studio page. */
export const tabs = page ? createTabs({ ...read(local, TABS_KEY), ...read(session, STEPS_KEY) }) : null
// At start (nothing saved) : Galerie alone.
if (tabs && !tabs.list().length) tabs.open('gallery')

/** Sends event `type` with `detail` on the document. */
const fire = (type, detail) => document.dispatchEvent(new CustomEvent(type, { detail }))
const row = page || null
const panels = page && document.querySelector('.tab-panels')
const beforeClose = {}
// The tab whose view is on screen.
let shown = null

/** Keeps the tabs (localStorage) and the steps (sessionStorage). */
export function save() {
	write(local, TABS_KEY, tabs.saved())
	write(session, STEPS_KEY, tabs.journal())
}

/** The tab shown in the panel, or null. */
export const activeTab = () => tabs.active()
/** The open tabs of `kind`. */
export const tabsOf = (kind) => tabs.list().filter((t) => t.kind === kind)
/** The tab of `kind` used last, or null. */
export const latest = (kind) => tabs.latest(kind)

/** `fn(tab)` → a promise of true when the tab may close (an editor's unsaved text asks first). */
export function onBeforeClose(kind, fn) {
	beforeClose[kind] = fn
}

// The tabs with unsaved work (an editor) : id → true. Not kept : a reload loses that text anyway.
const dirty = {}

/** Marks `id` as holding unsaved work (a dot on its tab, as in a code editor), or not. */
export function setDirty(id, on) {
	if (!!dirty[id] === !!on) return
	if (on) dirty[id] = true
	else delete dirty[id]
	if (tabs.get(id)) render()
}

/** A tab's tooltip : an animation's folder, a file's path, and whether it is unsaved. */
function tipOf(tab) {
	let tip = longTitle(tab)
	if (tab.kind === 'animation' && tab.title !== tab.key) tip = `${tab.title} — animations/${tab.key}/`
	else if (tab.kind === 'editor' && tab.state.path) tip = tab.state.path
	return dirty[tab.id] ? `${tip} — non enregistré` : tip
}

/** Renames tab `id` (an editor's file, a page's title) and redraws the row. */
export function setTitle(id, title) {
	const tab = tabs.get(id)
	if (!tab || tab.title === title) return
	tab.title = title
	render()
	save()
}

/** One tab of the row : its icon, label and ×. */
function item(tab) {
	const wrap = el('span', 'tab-item')
	wrap.dataset.id = tab.id
	wrap.dataset.kind = tab.kind
	if (tab.key != null) wrap.dataset.key = tab.key
	const b = el('button')
	b.type = 'button'
	b.setAttribute('role', 'tab')
	const on = tab.id === tabs.active()?.id
	b.setAttribute('aria-selected', String(on))
	// One Tab stop for the whole row (← → Début Fin move between tabs, Suppr closes one).
	b.tabIndex = on ? 0 : -1
	b.dataset.tab = viewOf(tab)
	b.dataset.id = tab.id
	b.title = tipOf(tab)
	b.innerHTML = tabIcon(tab.kind)
	b.append(el('span', 'tab-label', tab.title))
	if (dirty[tab.id]) {
		b.append(el('span', 'tab-dirty'))
		b.setAttribute('aria-label', `${tab.title}, non enregistré`)
	}
	const x = el('button', 'tab-close', '×')
	x.type = 'button'
	x.tabIndex = -1
	x.dataset.closeId = tab.id
	x.title = tab.kind === 'terminal' ? 'Fermer (arrête ce terminal)' : 'Fermer'
	x.setAttribute('aria-label', `Fermer l'onglet ${longTitle(tab)}`)
	wrap.append(b, x)
	return wrap
}

/** Redraws the tab row (and the open « ⌄ » list). */
export function render() {
	// The keyboard's place survives the redraw : the same tab, else the one shown.
	const focused = row.contains(document.activeElement) ? document.activeElement.closest('[data-id]')?.dataset.id : null
	row.replaceChildren(...tabs.list().map(item))
	if (focused)
		(
			row.querySelector(`[role="tab"][data-id="${focused}"]`) || row.querySelector('[role="tab"][tabindex="0"]')
		)?.focus()
	count()
	if (!listPop.hidden) fillList()
}

/**
 * « +N » : the tabs the row does not show whole ; and how much of the tab cut at
 * each edge still shows (--cut-start, --cut-end), which tabs.css fades out whole.
 */
function count() {
	const box = row.getBoundingClientRect()
	let hidden = 0
	let start = 0
	let end = 0
	for (const b of row.querySelectorAll('.tab-item')) {
		const r = b.getBoundingClientRect()
		if (!box.width || (r.left >= box.left - 1 && r.right <= box.right + 1)) continue
		hidden++
		if (r.left < box.left && r.right > box.left) start = r.right - box.left
		if (r.right > box.right && r.left < box.right) end = box.right - r.left
	}
	row.style.setProperty('--cut-start', `${Math.ceil(start)}px`)
	row.style.setProperty('--cut-end', `${Math.ceil(end)}px`)
	const n = $('tabs-count')
	n.textContent = hidden ? `+${hidden}` : ''
	n.hidden = !hidden
	// A cut edge fades out (tabs.css) : no half tab, no lone × against « ⌄ ».
	const cut = []
	if (row.scrollLeft > 1) cut.push('start')
	if (row.scrollLeft + row.clientWidth < row.scrollWidth - 1) cut.push('end')
	row.dataset.cut = cut.join(' ')
}

/**
 * Shows the active tab's view : the one on screen steps aside (anim:tab-leave),
 * the module of the new one builds it (anim:tab), then its section shows.
 * `force` : anim:tab even when that tab is already on screen (a step).
 * `keep` : shown from the row's keyboard — the view leaves the focus on the row (anim:tab's detail.keep).
 */
export function show(force = false, keep = false) {
	const tab = tabs.active()
	for (const b of row.querySelectorAll('[role="tab"]')) {
		const on = b.dataset.id === tab?.id
		b.setAttribute('aria-selected', String(on))
		b.tabIndex = on ? 0 : -1
	}
	if (shown !== (tab?.id ?? null)) {
		const prev = tabs.get(shown)
		if (prev) leave(prev)
	} else if (!force) return
	shown = tab?.id ?? null
	if (tab) fire('anim:tab', { tab, keep })
	const view = tab ? viewOf(tab) : null
	for (const p of panels.querySelectorAll(':scope > [data-panel]')) p.hidden = p.dataset.panel !== view
	const section = view && sectionOf(view)
	if (section && tab.scroll !== undefined) section.scrollTop = tab.scroll
	row.querySelector(`[data-id="${tab?.id}"]`)?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
	count()
	save()
}

/** The panel's section for `view`, or null. */
const sectionOf = (view) => [...panels.children].find((p) => p.dataset.panel === view) || null

/** The tab on screen steps aside : its scroll and what its module keeps. */
function leave(tab) {
	const section = sectionOf(viewOf(tab))
	if (section) tab.scroll = section.scrollTop
	fire('anim:tab-leave', { tab })
}

/** Opens a tab (see createTabs().open) and shows it. */
export function openTab(kind, options) {
	const tab = tabs.open(kind, options)
	render()
	show()
	return tab
}

/** Shows tab `id` ; `keep` : the focus stays on the row. */
export function selectTab(id, keep = false) {
	if (!tabs.activate(id)) return
	render()
	show(false, keep)
}

/** Closes `id` once its module agrees ; the last one gone, anim:tabs-empty. Resolves true when closed. `keep` : as show(). */
export async function closeTab(id, keep = false) {
	const tab = tabs.get(id)
	if (!tab) return false
	const ask = beforeClose[tab.kind]
	if (ask && !(await ask(tab))) return false
	if (shown === id) {
		leave(tab)
		shown = null
	}
	tabs.close(id)
	delete dirty[id]
	fire('anim:tab-close', { tab })
	render()
	if (tabs.list().length) show(false, keep)
	else {
		save()
		fire('anim:tabs-empty', {})
	}
	return true
}

/** Goes to step `n` (router.js) : { step, dead } as createTabs().go. */
export function goStep(n) {
	const r = tabs.go(n)
	if (!r.dead && r.step.open) {
		render()
		show(true)
	}
	save()
	return r
}

/** The next / previous tab (the Raccourcis), around the row. */
export function stepTab(dir) {
	const list = tabs.list()
	const i = list.findIndex((t) => t.id === tabs.active()?.id)
	if (list.length < 2) return
	selectTab(list[(i + dir + list.length) % list.length].id)
}

// ── popovers : the « ⌄ » list, the « + » picker ──

/** The element of id `id`. */
const $ = (id) => document.getElementById(id)
const listPop = page && $('tabs-list')
const picker = page && $('tabs-picker')
const search = page && $('tabs-search')
const results = page && $('tabs-results')

/** Places `pop` under `button`, its right edge on the button's, inside the window (a narrow one included). */
function place(pop, button) {
	const r = button.getBoundingClientRect()
	pop.style.top = `${Math.round(r.bottom + 4)}px`
	pop.style.right = 'auto'
	pop.style.left = `${Math.max(8, Math.round(Math.min(r.right, innerWidth - 8) - pop.offsetWidth))}px`
}

/** Opens popover `pop` under `button`, the other one closed. */
function openPop(pop, button) {
	for (const p of [listPop, picker]) if (p !== pop) closePop(p)
	pop.hidden = false
	button.setAttribute('aria-expanded', 'true')
	place(pop, button)
}
/** Closes popover `pop`. */
function closePop(pop) {
	if (pop.hidden) return
	pop.hidden = true
	$(pop === listPop ? 'tabs-all' : 'tabs-add').setAttribute('aria-expanded', 'false')
}

/** Fills « ⌄ » with every open tab, the active one marked. */
function fillList() {
	const ul = $('tabs-list-items')
	$('tabs-list-head').textContent = `Onglets ouverts (${tabs.list().length})`
	ul.replaceChildren(
		...tabs.list().map((t) => {
			const li = el('li', 'tabs-list-row')
			li.dataset.id = t.id
			const b = el('button', 'tabs-list-open')
			b.type = 'button'
			b.dataset.id = t.id
			b.setAttribute('aria-current', String(t.id === tabs.active()?.id))
			b.innerHTML = tabIcon(t.kind)
			b.append(el('span', 'tab-label', longTitle(t)))
			const x = el('button', 'tab-close', '×')
			x.type = 'button'
			x.dataset.closeId = t.id
			x.title = t.kind === 'terminal' ? 'Fermer (arrête ce terminal)' : 'Fermer'
			x.setAttribute('aria-label', `Fermer l'onglet ${longTitle(t)}`)
			li.append(b, x)
			return li
		}),
	)
}

/** « 1 h », « hier », « lun. », « 3 déc. » : how long ago `ms` was. */
export function ago(ms, now = Date.now()) {
	const h = (now - ms) / 3_600_000
	if (h < 1) return `${Math.max(1, Math.round(h * 60))} min`
	if (h < 24) return `${Math.round(h)} h`
	if (h < 48) return 'hier'
	const d = new Date(ms)
	if (h < 24 * 6) return d.toLocaleDateString('fr-FR', { weekday: 'short' })
	return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
}

/** `s` lower-cased without accents, for the picker's search. */
const fold = (s) =>
	String(s)
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()

let anims = []
let pagesList = []
/** Reads the animations and pages for « + », recent first, then fills it. */
async function load() {
	/** The JSON list at `url`, [] when it fails. */
	const get = async (url) => {
		try {
			const res = await fetch(url)
			return res.ok ? await res.json() : []
		} catch {
			return []
		}
	}
	;[anims, pagesList] = await Promise.all([get('/api/animations'), get('/api/pages')])
	anims = [...anims].sort((a, b) => (b.mtime || 0) - (a.mtime || 0))
	fillPicker()
}

const NEW = [
	['gallery', 'Galerie'],
	['files', 'Fichiers'],
	['videos', 'Vidéos'],
	['terminal', 'Nouveau terminal'],
	['pages', 'Pages'],
]

/** A row of « + » : open `kind` / `key`, its label, detail and « ouvert » mark. */
function pick(kind, key, label, detail, open) {
	const b = el('button', 'pick-row')
	b.type = 'button'
	b.dataset.pick = kind
	if (key !== null) b.dataset.key = key
	b.innerHTML = tabIcon(kind)
	b.append(el('span', 'tab-label', label))
	if (open) b.append(el('span', 'pick-open', 'ouvert'))
	else if (detail) b.append(el('span', 'pick-when', detail))
	return b
}

let picked = 0
/** Fills « + » from its search : animations, pages, then the new views. */
function fillPicker() {
	const q = fold(search.value.trim())
	/** True when no search, or one of `texts` holds it. */
	const match = (...texts) => !q || texts.some((t) => fold(t || '').includes(q))
	const groups = []
	const a = anims.filter((x) => match(x.name, x.title)).slice(0, 40)
	if (a.length)
		groups.push([
			"Animations, récentes d'abord",
			a.map((x) => pick('animation', x.name, x.name, x.mtime ? ago(x.mtime) : '', !!tabs.find('animation', x.name))),
		])
	const p = pagesList.filter((x) => match(x.name, x.title))
	if (p.length)
		groups.push(['Pages', p.map((x) => pick('page', x.name, x.title || x.name, '', !!tabs.find('page', x.name)))])
	if (q && !a.length && !p.length)
		groups.push(['', [el('p', 'muted small pick-none', 'Aucune animation ni page à ce nom.')]])
	const nodes = []
	for (const [title, rows] of groups) {
		const g = el('div', 'pick-group')
		if (title) g.append(el('div', 'pick-head', title))
		g.append(...rows)
		nodes.push(g)
	}
	results.replaceChildren(...nodes)
	const fresh = el('div', 'pick-group pick-new')
	fresh.append(el('div', 'pick-head', 'Ouvrir un nouvel onglet'))
	const grid = el('div', 'pick-grid')
	for (const [kind, label] of NEW) grid.append(pick(kind, null, label))
	fresh.append(grid)
	results.append(fresh)
	picked = 0
	mark()
}

/** The picker's rows. */
const rows = () => [...results.querySelectorAll('[data-pick]')]
/** Marks the row picked with the arrows. */
function mark() {
	const all = rows()
	all.forEach((b, i) => b.setAttribute('aria-selected', String(i === picked)))
	all[picked]?.scrollIntoView?.({ block: 'nearest' })
}

/** Opens what row `b` names, and closes « + ». */
function choose(b) {
	closePop(picker)
	const kind = b.dataset.pick
	fire('anim:open-tab', { kind, key: b.dataset.key ?? null })
}

if (page) {
	render()
	// The row : a click shows a tab, its × closes it, so does a middle-click (never the autoscroll).
	row.addEventListener('click', (e) => {
		const x = e.target.closest('[data-close-id]')
		if (x) return closeTab(x.dataset.closeId)
		const b = e.target.closest('[role="tab"]')
		// A click with no pointer (detail 0) is Entrée / Espace on the tab : the focus stays on the row.
		if (b) selectTab(b.dataset.id, e.detail === 0)
	})
	// The keyboard in the row : ← → Début Fin move the focus along the tabs, Entrée / Espace show one (the browser's click), Suppr (a Mac's ⌫) closes it.
	row.addEventListener('keydown', (e) => {
		const b = e.target.closest('[role="tab"]')
		if (!b || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
		const all = [...row.querySelectorAll('[role="tab"]')]
		const i = all.indexOf(b)
		const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: all.length - 1 }[e.key]
		if (to !== undefined) {
			e.preventDefault()
			const next = all[(to + all.length) % all.length]
			for (const t of all) t.tabIndex = t === next ? 0 : -1
			next.focus()
			next.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
		} else if (e.key === 'Delete' || e.key === 'Backspace') {
			e.preventDefault()
			closeTab(b.dataset.id, true)
		}
	})
	row.addEventListener('mousedown', (e) => e.button === 1 && e.target.closest('.tab-item') && e.preventDefault())
	row.addEventListener('auxclick', (e) => {
		const wrap = e.button === 1 && e.target.closest('.tab-item')
		if (!wrap) return
		e.preventDefault()
		closeTab(wrap.dataset.id)
	})
	// The wheel scrolls the row sideways.
	row.addEventListener(
		'wheel',
		(e) => {
			if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return
			row.scrollLeft += e.deltaY
			e.preventDefault()
		},
		{ passive: false },
	)
	row.addEventListener('scroll', count, { passive: true })
	// A narrower row (the window, the splitter) : the active tab kept in sight.
	/** Keeps the active tab in sight after the row narrows, and recounts. */
	const fit = () => {
		row.querySelector(`[data-id="${tabs.active()?.id}"]`)?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
		count()
	}
	if (typeof ResizeObserver !== 'undefined') new ResizeObserver(fit).observe(row)

	$('tabs-all').addEventListener('click', (e) => {
		if (!listPop.hidden) return closePop(listPop)
		fillList()
		openPop(listPop, e.currentTarget)
	})
	listPop.addEventListener('click', (e) => {
		const x = e.target.closest('[data-close-id]')
		if (x) return closeTab(x.dataset.closeId)
		const b = e.target.closest('.tabs-list-open')
		if (!b) return
		closePop(listPop)
		selectTab(b.dataset.id)
	})
	$('tabs-add').addEventListener('click', (e) => {
		if (!picker.hidden) return closePop(picker)
		search.value = ''
		fillPicker()
		openPop(picker, e.currentTarget)
		search.focus()
		load()
	})
	search.addEventListener('input', fillPicker)
	search.addEventListener('keydown', (e) => {
		const n = rows().length
		if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
			e.preventDefault()
			picked = (picked + (e.key === 'ArrowDown' ? 1 : -1) + n) % n
			mark()
		} else if (e.key === 'Enter') {
			e.preventDefault()
			const b = rows()[picked]
			if (b) choose(b)
		}
	})
	results.addEventListener('click', (e) => {
		const b = e.target.closest('[data-pick]')
		if (b) choose(b)
	})
	document.addEventListener('keydown', (e) => {
		if (e.key !== 'Escape') return
		for (const [pop, button] of [
			[listPop, 'tabs-all'],
			[picker, 'tabs-add'],
		]) {
			if (pop.hidden) continue
			closePop(pop)
			$(button).focus()
		}
	})
	document.addEventListener('click', (e) => {
		if (!e.target.closest('#tabs-list, #tabs-all')) closePop(listPop)
		if (!e.target.closest('#tabs-picker, #tabs-add')) closePop(picker)
	})
	// Leaving the page : the tab on screen keeps what it shows.
	addEventListener('pagehide', () => {
		const tab = tabs.get(shown)
		if (tab) fire('anim:tab-leave', { tab })
		save()
	})
}
