// The studio's places as URLs, and Back / Forward over the side panel's
// steps. One place per URL — the active tab's :
//   /                    the chat alone        /session/<id>       the chat on that session
//   /galerie             Galerie               /animation/<nom>    that animation's tab
//   /pages               the Pages list        /page/<nom>         that page's tab
//   /fichiers/<chemin…>  Fichiers at a folder (ending in /) or at a file
//   /editeur/<chemin…>   the editor on a file  (both : ?racine=claude for Claude's folder)
//   /videos              Vidéos                /videos/<sujet>     Vidéos, at that plan
//   /terminal            Terminal
// plus ?session=<id> while a session is open and ?grand when the panel is « en
// grand ». A step is what the panel shows (tabs.js keeps them) : a tab
// opened, shown or closed, a folder or a file in a Fichiers tab, en grand or
// beside, the panel opened or closed — each one a history entry (state.n,
// its step), with the panel's scroll and the gallery card opened last.
// Opening a session only rewrites the current entry. Going back to a closed
// tab reopens it ; a closed terminal's step is skipped. The ← → buttons (the
// header's, the narrow panel's), Alt+← / Alt+→, the browser's own buttons
// and the mouse's side buttons all move along these entries ; a right-click
// or a long press on ← or → lists the last 10 steps that way. The server
// answers index.html on these paths : loading one opens its place's tab, and
// a session in it is resumed for display (no message is sent).

import { currentPage } from './pages.js'
import { closePanel, isWide, openAnimation, openPage, openVideos, setWide, showKind, showPanel, videosTopic } from './layout.js'
import { editInPanel, editorPlace, filesPlace, showPlace } from './files.js'
import { selectCard } from './gallery.js'
import { resumeSession } from './app.js'
import { activeTab, goStep, save as saveTabs, tabIcon, tabs, viewOf } from './tabs.js'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const PATHS = { gallery: 'galerie', preview: 'animation', page: 'page', pages: 'pages', files: 'fichiers', editor: 'editeur', videos: 'videos', terminal: 'terminal' }
const VIEWS = {}
for (const view in PATHS) VIEWS[PATHS[view]] = view
const NAMED = { preview: true, page: true, videos: true }

/**
 * The place `url` (a URL or location) names : { view (null : the chat alone),
 * name (animation, page or plan), root, path, kind ('dir' | 'file'), session, wide }.
 */
export function parse(url) {
  const params = new URLSearchParams(url.search)
  const asked = params.get('session') || ''
  const place = { view: null, name: null, root: params.get('racine') === 'claude' ? 'claude' : 'work', path: '', kind: 'dir', session: UUID.test(asked) ? asked : null, wide: false }
  let parts
  try {
    parts = url.pathname.split('/').slice(1).map(decodeURIComponent)
  } catch {
    return place
  }
  const head = parts[0]
  const rest = parts.slice(1)
  const last = rest.length - 1
  if (head === 'session') {
    if (UUID.test(rest[0] || '')) place.session = rest[0]
    return place
  }
  const view = VIEWS[head]
  if (!view) return place
  place.view = view
  place.wide = params.has('grand')
  if (view === 'files' || view === 'editor') {
    place.path = rest.filter(Boolean).join('/')
    place.kind = view === 'editor' || (last >= 0 && rest[last] !== '') ? 'file' : 'dir'
  } else if (NAMED[view]) place.name = rest[0] || null
  return place
}

/** The URL (path and query) of `place`. */
export function format(place) {
  const { view, session } = place
  if (!view) return session ? `/session/${session}` : '/'
  let path = `/${PATHS[view]}`
  const query = []
  if (view === 'files' || view === 'editor') {
    path += `/${place.path.split('/').map(encodeURIComponent).join('/')}`
    if (place.kind === 'dir' && place.path) path += '/'
    if (place.root === 'claude') query.push('racine=claude')
  } else if (NAMED[view] && place.name) path += `/${encodeURIComponent(place.name)}`
  if (session) query.push(`session=${session}`)
  if (place.wide) query.push('grand')
  return query.length ? `${path}?${query.join('&')}` : path
}

const $ = id => document.getElementById(id)
const panel = $('side-panel')
const backButtons = document.querySelectorAll('.step-back')
const forwardButtons = document.querySelectorAll('.step-forward')
const newTab = $('panel-newtab')
const asked = parse(location)
// The open session, as the URL shows it.
let session = asked.session

/** Where the studio stands now : the active tab's place. */
function here() {
  const tab = panel.hidden ? null : activeTab()
  const place = { view: null, name: null, root: 'work', path: '', kind: 'dir', session, wide: false }
  if (!tab) return place
  place.view = tab.kind === 'page' ? 'page' : viewOf(tab)
  place.wide = isWide()
  if (tab.kind === 'animation') place.name = tab.key
  else if (tab.kind === 'videos') place.name = videosTopic()
  else if (tab.kind === 'files') Object.assign(place, filesPlace())
  else if (tab.kind === 'editor') Object.assign(place, editorPlace(), { kind: 'file' })
  else if (tab.kind === 'page') place.name = currentPage()
  return place
}

const isHere = url => {
  const u = new URL(url, location.href)
  return u.pathname === location.pathname && u.search === location.search
}

/** ← and → follow the steps : the destination in their tooltip, disabled at each end ; « Ouvrir dans un nouvel onglet » this place. */
function sync() {
  for (const [buttons, dir, word, key] of [
    [backButtons, -1, 'Retour', 'Alt+←'],
    [forwardButtons, 1, 'Avance', 'Alt+→'],
  ]) {
    const n = tabs.target(dir)
    const to = tabs.step(n)
    const label = n < 0 ? `${word} : rien ${dir < 0 ? 'avant' : 'après'}` : to ? `${word} : ${to.title} (${key})` : `${word} (${key})`
    // Its own tooltip (tabs.css) : under the header's edge, where a title would hide nothing.
    for (const b of buttons) {
      b.disabled = n < 0
      b.dataset.tip = label
      b.setAttribute('aria-label', label)
    }
  }
  newTab.href = location.href
}

// ── recording ────────────────────────────────────────────────────────────

// Scroll offsets of the shown view while this entry is current : 'panel' for
// the view itself, '.<class>' for a box inside it (Fichiers' two columns).
let scrolls = {}
// > 0 while a place is being restored : its moves are not new entries.
let restoring = 0
let scheduled = false

function record() {
  scheduled = false
  if (restoring) return
  const url = format(here())
  const fresh = tabs.record(!panel.hidden, isWide())
  saveTabs()
  if (fresh) {
    const left = history.state || {}
    history.replaceState({ ...left, scroll: scrolls, card: document.querySelector('#gallery-list .selected')?.dataset.name }, '')
    history.pushState({ n: tabs.cur() }, '', url)
    scrolls = {}
  } else if (!isHere(url)) history.replaceState(history.state, '', url)
  sync()
}

// One step per move : a move fires anim:moved several times in a row.
document.addEventListener('anim:moved', () => {
  if (scheduled) return
  scheduled = true
  queueMicrotask(record)
})

panel.addEventListener(
  'scroll',
  e => {
    const box = e.target
    if (box.nodeType !== 1 || !box.closest('.tab-panels')) return
    const key = box.dataset.panel ? 'panel' : box.classList[0] && `.${box.classList[0]}`
    if (key) scrolls[key] = box.scrollTop
  },
  { capture: true, passive: true },
)

// ── restoring ────────────────────────────────────────────────────────────

let generation = 0

/** Opens the panel on `place`'s tab (a URL : the one it names, focused if open, else opened), or closes it. */
async function go(place) {
  const { view, name } = place
  if (!view) return closePanel()
  setWide(place.wide)
  if (view === 'preview' && name) openAnimation(name)
  else if (view === 'page' && name) openPage(name)
  else if (view === 'videos') openVideos(name)
  else if (view === 'files') await showPlace(place)
  else if (view === 'editor' && place.path) editInPanel(place.path, place.root)
  else if (view === 'preview') showKind('animation')
  else showKind(view === 'page' || view === 'editor' ? 'pages' : view)
}

/** Shows step `step` (tabs.js has made its tab active, reopened if closed). */
function stepTo(step) {
  if (!step.open) return closePanel()
  setWide(step.wide)
  showPanel()
}

/** `test()` until it gives something (3 s at most, while `gen` is the latest restore) ; that, or null. */
async function until(test, gen) {
  for (let i = 0; i < 30 && gen === generation; i++) {
    const found = test()
    if (found) return found
    await new Promise(r => setTimeout(r, 100))
  }
  return null
}

/** Back to the panel's scroll and the card of `state` ; the plan of /videos/<sujet>. */
async function revisit(place, state, gen) {
  const box = panel.hidden ? null : document.querySelector('.tab-panels > [data-panel]:not([hidden])')
  if (!box) return
  const scroll = state.scroll || {}
  let target = null
  if (place.view === 'gallery' && state.card) target = await until(() => selectCard(state.card), gen)
  else if (place.view === 'videos' && place.name) target = await until(() => [...box.querySelectorAll('[data-topic]')].find(c => c.dataset.topic === place.name), gen)
  if (target && scroll.panel === undefined) target.scrollIntoView?.({ block: 'nearest' })
  // The list may still be loading : set until it holds.
  for (const key in scroll) {
    const el = key === 'panel' ? box : box.querySelector(key)
    const top = scroll[key]
    if (el) await until(() => ((el.scrollTop = top), Math.abs(el.scrollTop - top) < 2), gen)
  }
}

/**
 * Shows the entry the browser is on (a load, Back, Forward) : its step when
 * tabs.js knows it, else the place its URL names. `state` : its history
 * entry's ; `from` : the step shown before (Back / Forward), else null.
 */
async function settle(state, from = null) {
  const gen = ++generation
  const s = state || {}
  const n = Number.isInteger(s.n) ? s.n : 0
  restoring++
  try {
    const known = from !== null && tabs.step(n)
    if (known) {
      const { step, dead } = goStep(n)
      if (dead) {
        // A closed terminal : on the same way, to the next step worth it.
        const next = tabs.target(n < from ? -1 : 1)
        if (next >= 0) return history.go(next - n)
      } else stepTo(step)
    } else {
      await go(parse(location))
      tabs.seat(n, !panel.hidden, isWide())
      saveTabs()
    }
    // The moves' own anim:moved pass while restoring.
    await new Promise(r => setTimeout(r))
  } finally {
    restoring--
  }
  if (gen !== generation) return
  history.replaceState({ ...s, n }, '', format(here()))
  scrolls = { ...s.scroll }
  sync()
  await revisit(parse(location), s, gen)
}

addEventListener('popstate', e => settle(e.state, tabs.cur()))

/** One step back (-1) or forward (1), a closed terminal's skipped. */
function move(dir) {
  const n = tabs.target(dir)
  if (n < 0) return false
  history.go(n - tabs.cur())
  return true
}

// Alt+← / Alt+→ : one panel step back / forward. Not in a text field : there
// Alt+arrows move the caret. A plain listener until the shortcut registry takes them.
document.addEventListener('keydown', e => {
  if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.defaultPrevented) return
  if (e.target.closest?.('input, textarea, select, [contenteditable]')) return
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
  if (move(e.key === 'ArrowLeft' ? -1 : 1)) e.preventDefault()
})

// ── the steps list : right-click or a long press on ← / → ──

const stepsPop = $('steps-pop')
let pressed = null

function el(tag, cls, text) {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (text !== undefined) e.textContent = text
  return e
}

function showSteps(button, dir) {
  const list = tabs.steps(dir)
  if (!list.length) return
  $('steps-head').textContent = dir < 0 ? 'Étapes précédentes' : 'Étapes suivantes'
  $('steps-items').replaceChildren(
    ...list.map(s => {
      const li = el('li', 'tabs-list-row')
      const b = el('button', 'tabs-list-open')
      b.type = 'button'
      b.dataset.n = String(s.n)
      b.innerHTML = s.kind ? tabIcon(s.kind) : ''
      b.append(el('span', 'tab-label', s.closed ? `${s.title} — fermé, le rouvrir` : s.title))
      if (s.closed) b.classList.add('closed')
      li.append(b)
      return li
    }),
  )
  stepsPop.hidden = false
  const r = button.getBoundingClientRect()
  stepsPop.style.top = `${Math.round(r.bottom + 4)}px`
  stepsPop.style.left = `${Math.max(8, Math.min(Math.round(r.left), innerWidth - 8 - stepsPop.offsetWidth))}px`
  stepsPop.style.right = 'auto'
  stepsPop.querySelector('button')?.focus()
}
const closeSteps = () => (stepsPop.hidden = true)

stepsPop.addEventListener('click', e => {
  const b = e.target.closest('[data-n]')
  if (!b) return
  closeSteps()
  history.go(Number(b.dataset.n) - tabs.cur())
})
document.addEventListener('click', e => !stepsPop.hidden && !e.target.closest('#steps-pop') && closeSteps())
document.addEventListener('keydown', e => e.key === 'Escape' && !stepsPop.hidden && closeSteps())

for (const [buttons, dir] of [
  [backButtons, -1],
  [forwardButtons, 1],
]) {
  for (const b of buttons) {
    b.addEventListener('click', () => {
      if (pressed?.long) return (pressed = null)
      move(dir)
    })
    b.addEventListener('contextmenu', e => {
      e.preventDefault()
      showSteps(b, dir)
    })
    // A long press (500 ms) : the list, and the click that follows is not a step.
    b.addEventListener('pointerdown', e => {
      if (e.button !== 0) return
      const p = { long: false }
      pressed = p
      p.timer = setTimeout(() => {
        p.long = true
        showSteps(b, dir)
      }, 500)
    })
    for (const type of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(type, () => clearTimeout(pressed?.timer))
  }
}

// ── the session ──────────────────────────────────────────────────────────

// The URL's session, asked of the server once at load ; its state is awaited.
let pending = null
let firstState = true
let offered = false

document.addEventListener('anim:server', e => {
  const m = e.detail
  if (m.type !== 'state') return
  const id = m.sessionId ?? null
  if (firstState) {
    firstState = false
    // app.js asks next (anim:reload-session) : the URL keeps its session meanwhile.
    if (asked.session && asked.session !== id && !m.busy) return
  }
  if (pending) {
    if (id !== pending) return
    pending = null
  }
  if (id === session) return
  session = id
  history.replaceState(history.state, '', format(here()))
  sync()
})

// The page loaded with nothing on screen : the session of the URL rather than
// the server's (app.js would resume that one). Once per load.
document.addEventListener('anim:reload-session', e => {
  if (offered) return
  offered = true
  if (!asked.session || asked.session === e.detail) return
  e.preventDefault()
  pending = asked.session
  resumeSession(pending)
})

settle(history.state)
