// Pages : Claude's mini-apps (/work/pages/<nom>/), listed from GET /api/pages.
// A « Pages » tab is the list ; each page opened gets its own panel tab
// (tabs.js), named by its title, with its own iframe on the preview origin,
// kept alive while the tab exists. The header « Pages » button is a small
// menu of the pages.

import { PREVIEW } from './preview.js'
import { activeTab, setTitle, tabsOf } from './tabs.js'

const $ = id => document.getElementById(id)
const panels = document.querySelector('.tab-panels')
const list = $('pages-list')
const empty = $('pages-empty')
const popList = $('pages-pop-list')
const pop = $('pages-pop')
const toggle = $('pages-toggle')

let pages = []
/** The pages whose view exists, oldest first : { name, section, frame }. */
let open = []
// The shown page's iframe ; with no page shown, a stand-in whose window
// matches no message source.
const NONE = { contentWindow: undefined }
export let frame = NONE

export const pageUrl = name => `${PREVIEW}/pages/${encodeURIComponent(name)}/`
/** A page's title (its name until the list says). */
export const titleOf = name => pages.find(p => p.name === name)?.title || name

/** The page shown in the panel's active tab, or null. */
export function currentPage() {
  const tab = activeTab()
  return tab?.kind === 'page' ? tab.key : null
}
/** The page tabs' names, in the row's order. */
export const openPages = () => tabsOf('page').map(t => t.key)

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
  for (const t of tabsOf('page')) setTitle(t.id, titleOf(t.key))
  for (const p of open) p.frame.title = `Page ${titleOf(p.name)}`
}

export async function refresh() {
  try {
    const res = await fetch('/api/pages')
    if (res.ok) pages = await res.json()
  } catch {}
  render()
}

/** The view of page `name` : its section and iframe, made once. */
function ensure(name) {
  const found = open.find(p => p.name === name)
  if (found) return found
  const section = el('section', 'page-view')
  section.dataset.panel = `page:${name}`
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
  f.title = `Page ${titleOf(name)}`
  f.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-downloads')
  f.src = pageUrl(name)
  reload.addEventListener('click', () => (f.src = pageUrl(name)))
  section.append(bar, f)
  panels.append(section)
  const entry = { name, section, frame: f }
  open.push(entry)
  if (!pages.some(p => p.name === name)) refresh()
  return entry
}

/** Makes sure `name` has its view ; returns its panel id (`page:<nom>`). */
export function openPage(name) {
  ensure(name)
  return `page:${name}`
}

// The tab shown : a page tab gets its view (kept while the tab lives) ; the
// shown page's frame follows. A Pages tab lists them afresh.
document.addEventListener('anim:tab', e => {
  const { tab } = e.detail
  frame = tab.kind === 'page' ? ensure(tab.key).frame : NONE
  if (tab.kind === 'pages') refresh()
})
document.addEventListener('anim:tab-close', e => {
  const { tab } = e.detail
  if (tab.kind !== 'page') return
  const i = open.findIndex(p => p.name === tab.key)
  if (i < 0) return
  const [p] = open.splice(i, 1)
  p.section.remove()
  if (frame === p.frame) frame = NONE
})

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
document.addEventListener('turn-end', refresh)
