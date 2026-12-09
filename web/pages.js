// Pages : Claude's mini-apps (/work/pages/<nom>/), listed from GET /api/pages.
// The « Pages » tab is the list ; each page opened gets its own panel tab,
// named by its title, with its own iframe on the preview origin, kept alive
// while the tab exists (beyond MAX_TABS, the oldest closes). The header
// « Pages » button is a small menu of the pages. layout.js opens the panel on
// these tabs and listens to the page's messages.

import { PREVIEW } from './preview.js'

const $ = id => document.getElementById(id)
const MAX_TABS = 8
const tabs = document.querySelector('.panel-head .tabs')
const panels = document.querySelector('.tab-panels')
const list = $('pages-list')
const empty = $('pages-empty')
const popList = $('pages-pop-list')
const pop = $('pages-pop')
const toggle = $('pages-toggle')

let pages = []
/** The page tabs, oldest first : { name, tab, label, section, frame }. */
let open = []
// The shown page's iframe (layout.js's message listener reads it) ; with no
// page shown, a stand-in whose window matches no message source.
const NONE = { contentWindow: undefined }
export let frame = NONE

export const pageUrl = name => `${PREVIEW}/pages/${encodeURIComponent(name)}/`
const tabId = name => `page:${name}`
const titleOf = name => pages.find(p => p.name === name)?.title || name
const selected = () => open.find(p => p.tab.getAttribute('aria-selected') === 'true') || null

/** The page shown in the panel's selected tab, or null. */
export const currentPage = () => selected()?.name ?? null
/** The page tabs' names, oldest first. */
export const openPages = () => open.map(p => p.name)

function el(tag, cls, text) {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (text !== undefined) e.textContent = text
  return e
}

const date = ms => new Date(ms).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

// A page item : layout.js opens `data-page` on click (list and header menu).
function item(p, cls, detail) {
  const li = el('li')
  const button = el('button', cls)
  button.type = 'button'
  button.dataset.page = p.name
  button.append(el('span', 'page-title', p.title))
  if (detail) button.append(el('span', 'muted small', `pages/${p.name}/ · ${date(p.mtime)}`))
  li.append(button)
  return li
}

function render() {
  list.replaceChildren(...pages.map(p => item(p, 'page-item', true)))
  popList.replaceChildren(...pages.map(p => item(p, 'pages-pop-item', false)))
  list.hidden = !pages.length
  empty.hidden = pages.length > 0
  $('pages-pop-empty').hidden = pages.length > 0
  for (const p of open) p.label.textContent = p.tab.title = titleOf(p.name)
}

export async function refresh() {
  try {
    const res = await fetch('/api/pages')
    if (res.ok) pages = await res.json()
  } catch {}
  render()
}

// The same switch as app.js's, for the tabs made here.
function select(tab) {
  const id = tab.dataset.tab
  for (const t of tabs.querySelectorAll('[data-tab]')) t.setAttribute('aria-selected', String(t === tab))
  for (const p of panels.querySelectorAll('[data-panel]')) p.hidden = p.dataset.panel !== id
}

// Any tab switch (app.js's included, run before this bubbles up) : the shown page's frame follows.
tabs.addEventListener('click', () => (frame = selected()?.frame || NONE))

function addTab(name) {
  const wrap = el('span', 'page-tab')
  const tab = el('button')
  tab.type = 'button'
  tab.setAttribute('role', 'tab')
  tab.setAttribute('aria-selected', 'false')
  tab.dataset.tab = tabId(name)
  tab.dataset.page = name
  const label = el('span', 'page-tab-label', titleOf(name))
  tab.title = label.textContent
  tab.append(label)
  tab.addEventListener('click', () => select(tab))
  const close = el('button', 'tab-close', '×')
  close.type = 'button'
  close.title = 'Fermer cette page'
  close.setAttribute('aria-label', `Fermer l'onglet ${label.textContent}`)
  close.addEventListener('click', () => closePage(name))
  wrap.append(tab, close)
  tabs.append(wrap)

  const section = el('section', 'page-view')
  section.dataset.panel = tabId(name)
  section.hidden = true
  const bar = el('div', 'pages-bar')
  const reload = el('button', '', 'Recharger')
  reload.type = 'button'
  reload.title = 'Recharge la page'
  bar.append(el('span', 'muted small', `pages/${name}/`), el('span', 'spacer'), reload)
  // A page is Claude's own app on the preview origin. allow-scripts : it is an
  // app ; allow-same-origin : it keeps that origin, so its calls to /_pages
  // carry it (an opaque origin is refused) and it can use its own storage — it
  // still cannot touch this page, another origin ; allow-forms : its forms fire
  // submit (form-action 'none' keeps them from going anywhere) ;
  // allow-downloads : it can hand a file it made to the person. No popups, no
  // top navigation, no modals.
  const f = el('iframe', 'page-frame')
  f.dataset.page = name
  f.title = `Page ${name}`
  f.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-downloads')
  f.src = pageUrl(name)
  reload.addEventListener('click', () => (f.src = pageUrl(name)))
  section.append(bar, f)
  panels.append(section)
  const entry = { name, tab, label, wrap, section, frame: f }
  open.push(entry)
  return entry
}

/** Makes sure `name` has its tab (oldest closed beyond MAX_TABS) ; returns its tab id. */
export function openPage(name) {
  if (!open.some(p => p.name === name)) {
    addTab(name)
    while (open.length > MAX_TABS) closePage(open[0].name)
    if (!pages.some(p => p.name === name)) refresh()
  }
  return tabId(name)
}

/** Closes the tab of `name` ; when it was shown, the list takes its place. */
export function closePage(name) {
  const i = open.findIndex(p => p.name === name)
  if (i < 0) return
  const [p] = open.splice(i, 1)
  const shown = p.tab.getAttribute('aria-selected') === 'true'
  p.wrap.remove()
  p.section.remove()
  if (shown) {
    const listTab = tabs.querySelector('[data-tab="pages"]')
    listTab.hidden = false
    listTab.click()
  }
  frame = selected()?.frame || NONE
  document.dispatchEvent(new Event('pages-open'))
}

// ── header « Pages » menu (same pattern as Exports) ──
function openPop(show) {
  pop.hidden = !show
  toggle.setAttribute('aria-expanded', String(show))
  if (show) refresh()
}
toggle.addEventListener('click', () => openPop(pop.hidden))
pop.addEventListener('click', e => e.target.closest('button') && openPop(false))
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || pop.hidden) return
  openPop(false)
  toggle.focus()
})
document.addEventListener('click', e => !pop.hidden && !e.target.closest('#pages-menu') && openPop(false))

$('pages-refresh').addEventListener('click', refresh)
tabs.querySelector('[data-tab="pages"]').addEventListener('click', refresh)
document.addEventListener('turn-end', refresh)
