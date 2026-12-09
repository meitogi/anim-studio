// Layout « chat first » : the side panel (Aperçu | Galerie, and the Fichiers,
// Vidéos, Terminal, Pages views and the page tabs opened from the header
// menu), beside the chat or « en grand » over the whole width, its splitter,
// the sessions rail, the narrow-window menu, and the cards that Claude's
// « Animation prête » / « Plan prêt » / « Page prête » lines become in the chat.
// The views themselves stay in their own modules ; this file only moves them.

import * as preview from './preview.js'
import { formatLabel } from './gallery.js'
import * as pages from './pages.js'

const $ = id => document.getElementById(id)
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

const tab = view => [...document.querySelectorAll('.tabs [data-tab]')].find(t => t.dataset.tab === view)
const currentView = () => document.querySelector('.tabs [aria-selected="true"]')?.dataset.tab || null

/** Opens the panel on `view` : preview, gallery, files, videos, terminal, pages, editor or a page tab (`page:<nom>`). */
export function openPanel(view) {
  for (const t of document.querySelectorAll('.tabs .extra')) t.hidden = t.dataset.tab !== view
  // The chat keeps its room : the rail folds to icons while the panel is open.
  if (panel.hidden) setRail(true)
  panel.hidden = false
  splitter.hidden = false
  app.dataset.menu = 'closed'
  tab(view).click()
  changed()
}

export function closePanel() {
  panel.hidden = true
  splitter.hidden = true
  setRail(store.get(RAIL_KEY) === 'collapsed')
  changed()
}

/** Opens `name` in Aperçu, beside the chat. */
export function openAnimation(name) {
  openPanel('preview')
  if (preview.state().name !== name) preview.open(name)
}

/** Opens the page `name` (a mini-app in /work/pages/) in its own panel tab. */
export function openPage(name) {
  openPanel(pages.openPage(name))
}

// The plan a chat card's « Voir le plan › » opened Vidéos on : router.js puts
// it in the URL (/videos/<sujet>). Any tab click forgets it.
let topic = null
export const videosTopic = () => topic

/** Opens Vidéos ; `name` : the plan (its videos/ folder) it was opened for. */
export function openVideos(name = null) {
  openPanel('videos')
  topic = name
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

// The view shown before the current one : where a tab's × goes back.
let shownView = null
let previousView = null

/** The × of Fichiers, Vidéos, Terminal or Pages : back to the view shown before, else Galerie (a running terminal keeps running). */
export function closeTab(view) {
  openPanel(previousView && previousView !== view && tab(previousView) ? previousView : 'gallery')
  // The closed tab is no place to come back to.
  previousView = null
}

function changed() {
  const open = !panel.hidden
  const view = open ? currentView() : null
  if (view !== shownView) {
    if (shownView) previousView = shownView
    shownView = view
  }
  app.dataset.panel = !open ? 'closed' : wide && !narrow.matches ? 'wide' : 'beside'
  wideButton.hidden = narrow.matches
  const label = wide ? 'Revenir à côté du chat' : 'Afficher en grand'
  wideButton.title = label
  wideButton.setAttribute('aria-label', label)
  wideButton.setAttribute('aria-pressed', String(wide))
  const page = open ? pages.currentPage() : null
  for (const b of document.querySelectorAll('.menu [data-open]')) b.setAttribute('aria-current', String(b.dataset.open === view))
  $('pages-toggle').setAttribute('aria-current', String(view === 'pages' || page !== null))
  const shown = open && view === 'preview' ? preview.state().name : null
  for (const button of document.querySelectorAll('.result-card button[data-anim]')) {
    const on = button.dataset.anim === shown
    button.dataset.state = on ? 'open' : 'closed'
    button.textContent = on ? 'Ouvert à côté' : 'Ouvrir à côté ›'
  }
  for (const button of document.querySelectorAll('.result-card button[data-page]')) {
    const on = button.dataset.page === page
    button.dataset.state = on ? 'open' : 'closed'
    button.textContent = on ? 'Ouvert à côté' : 'Ouvrir à côté ›'
  }
  for (const button of document.querySelectorAll('.result-card button[data-plan]')) {
    const on = open && view === 'videos'
    button.dataset.state = on ? 'open' : 'closed'
    button.textContent = on ? 'Ouvert à côté' : 'Voir le plan ›'
  }
  // router.js : each move is a place in the browser's history.
  document.dispatchEvent(new Event('anim:moved'))
}

// Delegated : page tabs come and go.
document.querySelector('.tabs').addEventListener('click', e => {
  if (!e.target.closest('[data-tab]')) return
  topic = null
  queueMicrotask(changed)
})
document.addEventListener('preview-open', changed)
document.addEventListener('pages-open', changed)
$('panel-close').addEventListener('click', closePanel)
for (const b of document.querySelectorAll('.tabs [data-close-tab]')) b.addEventListener('click', () => closeTab(b.dataset.closeTab))
// Middle-click on a tab that has a × closes it (and never starts the autoscroll).
const closeOf = e => (e.button === 1 ? e.target.closest('.tabs [role="tab"]')?.parentElement.querySelector(':scope > .tab-close') : null)
document.querySelector('.tabs').addEventListener('mousedown', e => closeOf(e) && e.preventDefault())
document.querySelector('.tabs').addEventListener('auxclick', e => {
  const x = closeOf(e)
  if (!x) return
  e.preventDefault()
  x.click()
})
wideButton.addEventListener('click', () => {
  wide = !wide
  store.set(MODE_KEY, wide ? 'wide' : 'beside')
  changed()
})
narrow.addEventListener?.('change', changed)
// Text put in the composer from the panel : on a narrow window the sheet goes, so it is seen.
for (const type of ['anim:compose', 'anim:mention']) document.addEventListener(type, () => narrow.matches && !panel.hidden && closePanel())
$('panel-back').addEventListener('click', closePanel)
for (const b of document.querySelectorAll('.menu [data-open]')) {
  b.addEventListener('click', () => {
    const view = b.dataset.open
    if (!panel.hidden && currentView() === view && !narrow.matches) closePanel()
    else openPanel(view)
  })
}
// A page from the Pages list or the header's Pages menu.
document.addEventListener('click', e => {
  const b = e.target.closest('#pages-list [data-page], #pages-pop [data-page]')
  if (b) openPage(b.dataset.page)
})
$('pages-all').addEventListener('click', () => openPanel('pages'))

// Width : a share of the row, remembered in this browser.
function setWidth(percent) {
  const w = Math.min(75, Math.max(25, percent))
  app.style.setProperty('--panel-w', `${w}%`)
  return w
}
let width = setWidth(Number(store.get(WIDTH_KEY)) || 45)

splitter.addEventListener('pointerdown', e => {
  e.preventDefault()
  splitter.setPointerCapture(e.pointerId)
  splitter.classList.add('dragging')
  app.classList.add('resizing')
  const box = splitter.parentElement.getBoundingClientRect()
  const move = ev => (width = setWidth(((box.right - ev.clientX) / box.width) * 100))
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
splitter.addEventListener('keydown', e => {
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
$('rail').addEventListener('click', e => {
  if (narrow.matches && e.target.closest('#session-list .session-open, #session-list .project-new, #session-list .project-claude, #new-session')) app.dataset.railDrawer = 'closed'
})
$('menu').addEventListener('click', e => {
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
    thumbs = thumbs.filter(t => t.frame.isConnected)
    thumbs.push({ frame, info })
    info.textContent = part.name
    button.dataset.anim = part.name
    button.addEventListener('click', () => openAnimation(part.name))
    card.append(thumb)
  } else if (part.type === 'page') {
    // No live thumbnail : a page is an app, its script may write in its folder.
    card.append(el('div', 'thumb plan-icon', 'PAGE'))
    info.textContent = `pages/${part.name}/`
    button.dataset.page = part.name
    button.addEventListener('click', () => openPage(part.name))
  } else {
    card.append(el('div', 'thumb plan-icon', 'PLAN'))
    info.textContent = `videos/${part.topic}/PLAN.md`
    button.dataset.plan = part.topic
    button.addEventListener('click', () => openVideos(part.topic))
  }
  meta.append(el('div', 'title', part.title), info)
  card.append(meta, button)
  queueMicrotask(changed)
  return card
}

// A card's thumbnail announces its size and duration : « 16:9 · 8 s ».
window.addEventListener('message', e => {
  if (e.origin !== preview.PREVIEW || e.data?.type !== 'anim:ready') return
  for (const t of thumbs) {
    if (t.frame.contentWindow !== e.source) continue
    const { width: w, height: h, duration } = e.data
    t.info.textContent = [formatLabel(w, h), duration ? `${String(duration).replace('.', ',')} s` : ''].filter(Boolean).join(' · ')
  }
})

changed()
