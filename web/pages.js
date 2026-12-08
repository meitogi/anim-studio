// Pages tab : Claude's mini-apps (/work/pages/<nom>/), listed from
// GET /api/pages and opened one at a time in an iframe on the preview origin.
// layout.js opens the panel on this tab and listens to the page's two
// messages (open an animation, put text in the composer).

import { PREVIEW } from './preview.js'

const $ = id => document.getElementById(id)
export const frame = $('pages-frame')
const list = $('pages-list')
const empty = $('pages-empty')
const title = $('pages-title')
const back = $('pages-back')
const reload = $('pages-reload')

let pages = []
let current = null

export const currentPage = () => current
export const pageUrl = name => `${PREVIEW}/pages/${encodeURIComponent(name)}/`

function el(tag, cls, text) {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (text !== undefined) e.textContent = text
  return e
}

const date = ms => new Date(ms).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

function render() {
  list.replaceChildren()
  for (const p of pages) {
    const item = el('li')
    const button = el('button', 'page-item')
    button.type = 'button'
    button.append(el('span', 'page-title', p.title), el('span', 'muted small', `pages/${p.name}/ · ${date(p.mtime)}`))
    button.addEventListener('click', () => openPage(p.name))
    item.append(button)
    list.append(item)
  }
  const open = current !== null
  list.hidden = open || !pages.length
  empty.hidden = open || pages.length > 0
}

export async function refresh() {
  try {
    const res = await fetch('/api/pages')
    if (res.ok) pages = await res.json()
  } catch {}
  render()
}

/** Shows `name` in the tab ; null goes back to the list. */
export function openPage(name) {
  current = name
  const open = name !== null
  frame.hidden = !open
  back.hidden = !open
  reload.hidden = !open
  frame.src = open ? pageUrl(name) : 'about:blank'
  const known = pages.find(p => p.name === name)
  title.textContent = open ? (known ? known.title : name) : ''
  render()
  if (open && !known) refresh()
  document.dispatchEvent(new Event('pages-open'))
}

back.addEventListener('click', () => openPage(null))
reload.addEventListener('click', () => current !== null && (frame.src = pageUrl(current)))
$('pages-refresh').addEventListener('click', refresh)
document.querySelector('.tabs [data-tab="pages"]').addEventListener('click', refresh)
document.addEventListener('turn-end', refresh)
