// The studio's places as URLs, and the browser's Back / Forward over the side
// panel. One place per URL :
//   /                    the chat alone        /session/<id>       the chat on that session
//   /galerie             Galerie               /animation/<nom>    Aperçu on that animation
//   /pages               the Pages list        /page/<nom>         that page's tab
//   /fichiers/<chemin…>  Fichiers at a folder (ending in /) or at a file
//   /editeur/<chemin…>   the editor on a file  (both : ?racine=claude for Claude's folder)
//   /videos              Vidéos                /videos/<sujet>     Vidéos, at that plan
//   /terminal            Terminal
// plus ?session=<id> while a session is open and ?grand when the panel is « en
// grand ». Each panel move (layout.js and files.js send anim:moved) is a
// history entry, with the panel's scroll and the gallery card opened last ;
// opening a session only rewrites the current entry. The server answers
// index.html on these paths : loading one restores its place, and a session
// in it is resumed for display (no message is sent).

import * as preview from './preview.js'
import { currentPage } from './pages.js'
import { closePanel, isWide, openAnimation, openPage, openPanel, openVideos, setWide, videosTopic } from './layout.js'
import { editInPanel, editorPlace, filesPlace, showPlace } from './files.js'
import { selectCard } from './gallery.js'
import { resumeSession } from './app.js'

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
const backButton = $('panel-history-back')
const newTab = $('panel-newtab')
const asked = parse(location)
// The open session, as the URL shows it.
let session = asked.session

/** Where the studio stands now. */
function here() {
  const view = panel.hidden ? null : document.querySelector('.tabs [aria-selected="true"]')?.dataset.tab || null
  const place = { view, name: null, root: 'work', path: '', kind: 'dir', session, wide: view !== null && isWide() }
  if (view === 'preview') place.name = preview.state().name
  else if (view === 'videos') place.name = videosTopic()
  else if (view === 'files') Object.assign(place, filesPlace())
  else if (view === 'editor') Object.assign(place, editorPlace(), { kind: 'file' })
  else if (view?.startsWith('page:')) {
    place.view = 'page'
    place.name = currentPage()
  }
  return place
}

const isHere = url => {
  const u = new URL(url, location.href)
  return u.pathname === location.pathname && u.search === location.search
}

/** The « ‹ » button (one panel step back) and « Ouvrir dans un nouvel onglet » follow the entry shown. */
function sync() {
  backButton.disabled = !(history.state?.n > 0)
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
  if (isHere(url)) return
  const left = history.state || {}
  history.replaceState({ ...left, scroll: scrolls, card: document.querySelector('#gallery-list .selected')?.dataset.name }, '')
  history.pushState({ n: (left.n || 0) + 1 }, '', url)
  scrolls = {}
  sync()
}

// One entry per move : a move fires anim:moved several times in a row.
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

/** Opens the panel (or closes it) on `place`. */
async function go(place) {
  const { view, name } = place
  if (!view) return closePanel()
  setWide(place.wide)
  if (view === 'preview' && name) openAnimation(name)
  else if (view === 'page' && name) openPage(name)
  else if (view === 'videos') openVideos(name)
  else if (view === 'files') await showPlace(place)
  else if (view === 'editor' && place.path) await editInPanel(place.path, place.root)
  else openPanel(view === 'page' ? 'pages' : view)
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

/** Shows `place` (a load, Back, Forward) ; `state` : its history entry's. */
async function settle(place, state) {
  const gen = ++generation
  restoring++
  try {
    await go(place)
    // The moves' own anim:moved pass while restoring.
    await new Promise(r => setTimeout(r))
  } finally {
    restoring--
  }
  if (gen !== generation) return
  const s = state || {}
  history.replaceState({ ...s, n: s.n || 0 }, '', format(here()))
  scrolls = { ...s.scroll }
  sync()
  await revisit(place, s, gen)
}

addEventListener('popstate', e => settle(parse(location), e.state))
backButton.addEventListener('click', () => history.state?.n > 0 && history.back())

// Alt+← / Alt+→ : one panel step back / forward (the mouse's side buttons are
// the browser's own). Not in a text field : there Alt+arrows move the caret.
// A plain listener until the shortcut registry takes them.
document.addEventListener('keydown', e => {
  if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.defaultPrevented) return
  if (e.target.closest?.('input, textarea, select, [contenteditable]')) return
  if (e.key === 'ArrowLeft' && history.state?.n > 0) {
    e.preventDefault()
    history.back()
  } else if (e.key === 'ArrowRight') {
    e.preventDefault()
    history.forward()
  }
})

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

settle(asked, history.state)
