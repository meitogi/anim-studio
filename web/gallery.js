// Gallery tab : one card per work/animations/<name>/, with a live thumbnail
// (the animation paused at its middle) and « Ouvrir ». Refreshed when a chat
// turn ends.

import * as preview from './preview.js'
import './export.js'

const $ = id => document.getElementById(id)
const list = $('gallery-list')
const cards = {}

const whenFr = ms => new Date(ms).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

function el(tag, cls, text) {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (text !== undefined) e.textContent = text
  return e
}

function details(a) {
  const parts = []
  if (a.duration) parts.push(`${String(a.duration).replace('.', ',')} s`)
  if (a.fps) parts.push(`${a.fps} i/s`)
  parts.push(`modifiée le ${whenFr(a.mtime)}`)
  return parts.join(' · ')
}

function openAnimation(name) {
  preview.open(name)
  document.querySelector('.tabs [data-tab="preview"]').click()
}

function card(a) {
  const li = el('li', 'anim-card')
  const thumb = el('div', 'thumb')
  const frame = el('iframe')
  frame.title = `Miniature de ${a.name}`
  frame.loading = 'lazy'
  frame.tabIndex = -1
  frame.setAttribute('sandbox', 'allow-scripts allow-same-origin')
  frame.src = preview.animationUrl(a.name, '?thumb')
  thumb.append(frame)
  const meta = el('div', 'meta')
  const title = el('div', 'name', a.name)
  const info = el('div', 'muted small', details(a))
  const credits = el('span', 'chip', 'Sources')
  credits.title = 'CREDITS.md présent : les sources des chiffres sont notées.'
  credits.hidden = !a.credits
  const open = el('button', 'primary', 'Ouvrir')
  open.type = 'button'
  open.addEventListener('click', () => openAnimation(a.name))
  thumb.addEventListener('click', () => openAnimation(a.name))
  meta.append(title, credits, info, open)
  li.append(thumb, meta)
  return { li, frame, info, credits, mtime: a.mtime }
}

export async function refresh() {
  let anims = []
  try {
    const res = await fetch('/api/animations')
    if (!res.ok) throw new Error()
    anims = await res.json()
  } catch {
    return
  }
  const seen = {}
  const nodes = []
  for (const a of anims) {
    seen[a.name] = true
    let c = cards[a.name]
    if (!c) c = cards[a.name] = card(a)
    else if (c.mtime !== a.mtime) {
      c.mtime = a.mtime
      c.frame.src = preview.animationUrl(a.name, '?thumb')
    }
    c.info.textContent = details(a)
    c.credits.hidden = !a.credits
    nodes.push(c.li)
  }
  for (const name in cards) if (!seen[name]) delete cards[name]
  list.replaceChildren(...nodes)
  $('gallery-empty').hidden = anims.length > 0
  $('gallery-count').textContent = anims.length ? `${anims.length} animation${anims.length > 1 ? 's' : ''}` : ''
  preview.setAnimations(anims)
  fetch('/api/references').then(r => (r.ok ? r.json() : [])).then(preview.setReferences, () => {})
}

$('gallery-refresh').addEventListener('click', refresh)
document.addEventListener('turn-end', refresh)
refresh()
