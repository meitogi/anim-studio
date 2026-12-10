// Gallery tab : one card per work/animations/<name>/, with a still thumbnail
// (thumbs.js ; the animation plays live only while its card is hovered or
// focused, one card at a time), its format, « Ouvrir » and a delete button ;
// 48 cards first, 48 more per « Afficher plus » ; sorted by date or name ;
// « Ajouter des fichiers » sends files to work/uploads. Refreshed when a chat
// turn ends.

import * as preview from './preview.js'
import './export.js'
import { confirmBox, deletePath } from './confirm.js'
import { TRASH, dragsPath, mention, sendFile } from './files.js'
import { tagMenu } from './projects.js'
import { setTitle, tabsOf } from './tabs.js'
import { thumbnail, thumbKey } from './thumbs.js'

const FOLDER = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M12 11v4M10 13h4"/></svg>'

const $ = id => document.getElementById(id)
const list = $('gallery-list')
const cards = {}
export const PAGE = 48
const SORT_KEY = 'anim-studio.gallerySort'

/** « 16:9 », « 9:16 », « 1:1 » for those ratios, else « 1280×720 ». */
export function formatLabel(w, h) {
  if (!w || !h) return ''
  const r = w / h
  for (const [label, value] of [['16:9', 16 / 9], ['9:16', 9 / 16], ['1:1', 1], ['4:3', 4 / 3], ['3:4', 3 / 4]]) {
    if (Math.abs(r - value) < 0.01) return label
  }
  return `${w}×${h}`
}

const whenFr = ms => new Date(ms).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

function el(tag, cls, text) {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (text !== undefined) e.textContent = text
  return e
}

function details(a, format) {
  const parts = []
  if (format) parts.push(format)
  if (a.duration) parts.push(`${String(a.duration).replace('.', ',')} s`)
  if (a.fps) parts.push(`${a.fps} i/s`)
  parts.push(whenFr(a.mtime))
  return parts.join(' · ')
}

/** Its own tab (layout.js opens it). */
const openAnimation = name => document.dispatchEvent(new CustomEvent('anim:open-tab', { detail: { kind: 'animation', key: name } }))

function message(text) {
  const m = $('gallery-msg')
  m.textContent = text || ''
  m.hidden = !text
}

async function remove(name) {
  const yes = await confirmBox(`Supprimer « ${name} » ?`, `Le dossier animations/${name} et tout ce qu'il contient seront effacés de /work. Ça ne s'annule pas.`)
  if (!yes) return
  const error = await deletePath(`animations/${name}`)
  message(error ? `« ${name} » n'a pas été supprimée : ${error}` : `« ${name} » a été supprimée.`)
  refresh()
}

function card(a) {
  const li = el('li', 'anim-card')
  li.dataset.name = a.name
  li.title = 'Glisse la carte dans le chat pour citer cette animation'
  dragsPath(li, () => `animations/${a.name}/`)
  const thumb = el('div', 'thumb')
  const img = el('img')
  img.alt = ''
  img.hidden = true
  const note = el('span', 'thumb-note', 'Miniature…')
  thumb.append(img, note)
  const meta = el('div', 'meta')
  const title = el('div', 'name', a.name)
  const info = el('div', 'muted small', details(a))
  const credits = el('span', 'chip', 'Sources')
  credits.title = 'CREDITS.md présent : les sources des chiffres sont notées.'
  credits.hidden = !a.credits
  const open = el('button', '', 'Ouvrir')
  open.type = 'button'
  const pick = () => {
    selectCard(a.name)
    openAnimation(a.name)
  }
  open.addEventListener('click', pick)
  thumb.addEventListener('click', pick)
  const del = el('button', 'delete')
  del.type = 'button'
  del.title = `Supprimer ${a.name}`
  del.setAttribute('aria-label', `Supprimer ${a.name}`)
  del.innerHTML = TRASH
  del.addEventListener('click', () => remove(a.name))
  const add = el('button', '', 'Ajouter au prompt')
  add.type = 'button'
  add.title = `Cite @animations/${a.name}/ dans le message`
  add.addEventListener('click', () => mention(`animations/${a.name}/`))
  // « Ajouter au projet… » / « Retirer du projet » : projects.js's menu of projects.
  const tag = el('button', 'tag-project')
  tag.type = 'button'
  tag.title = 'Ajouter au projet… / Retirer du projet'
  tag.setAttribute('aria-label', `Projets de ${a.name}`)
  tag.setAttribute('aria-haspopup', 'menu')
  tag.setAttribute('aria-expanded', 'false')
  tag.innerHTML = FOLDER
  tag.addEventListener('click', () => tagMenu(tag, 'animations', a.name))
  const actions = el('div', 'actions')
  actions.append(open, add, tag, del)
  meta.append(title, credits, info, actions)
  li.append(thumb, meta)
  const c = { li, thumb, img, note, info, credits, mtime: a.mtime, anim: a, format: '', asked: '' }
  li.addEventListener('mouseenter', () => play(c))
  li.addEventListener('mouseleave', () => stop(c))
  li.addEventListener('focusin', () => play(c))
  li.addEventListener('focusout', e => !li.contains(e.relatedTarget) && stop(c))
  seen?.observe(li)
  return c
}

// ── still thumbnails ────────────────────────────────────────────────────

/** Asks thumbs.js for the card's picture once per date : a placeholder until then, a clear note on failure. */
function want(c) {
  const key = thumbKey(c.anim)
  if (c.asked === key) return
  c.asked = key
  c.thumb.dataset.state = 'wait'
  c.note.textContent = 'Miniature…'
  c.note.title = ''
  thumbnail(c.anim).then(
    t => {
      if (c.asked !== key) return
      c.thumb.dataset.state = 'done'
      c.img.src = t.url
      c.img.hidden = false
      c.format = formatLabel(t.width, t.height)
      c.info.textContent = details(c.anim, c.format)
    },
    e => {
      if (c.asked !== key) return
      c.thumb.dataset.state = 'error'
      c.img.hidden = true
      c.note.textContent = 'Pas de miniature'
      c.note.title = `L'image n'a pas pu être prise : ${e?.message || e}. Ouvre l'animation pour voir ce qui ne va pas.`
    },
  )
}

// A card asks for its picture when it comes near the screen ; without
// IntersectionObserver, when it is shown (see `shown` below).
const seen = typeof IntersectionObserver === 'function'
  ? new IntersectionObserver(entries => {
    for (const e of entries) {
      const c = cards[e.target.dataset.name]
      if (e.isIntersecting && c) want(c)
    }
  }, { rootMargin: '200px' })
  : null

// ── live playback : the hovered or focused card, one at a time ──────────

let live = null

function play(c) {
  if (live === c) return
  if (live) stop(live)
  live = c
  const frame = el('iframe', 'live')
  frame.title = `Lecture de ${c.anim.name}`
  frame.tabIndex = -1
  frame.setAttribute('sandbox', 'allow-scripts allow-same-origin')
  frame.src = preview.animationUrl(c.anim.name)
  c.thumb.append(frame)
}

// The live frame stays invisible over the still image until the animation says it is
// ready : a frame's blank page is white, which flashed on every hover in the dark theme.
window.addEventListener('message', e => {
  const frame = live?.thumb.querySelector('iframe.live')
  if (frame && e.source === frame.contentWindow && e.data?.type === 'anim:ready') frame.classList.add('ready')
})

function stop(c) {
  if (live !== c) return
  live = null
  c.thumb.querySelector('iframe.live')?.remove()
}

// ── « Afficher plus » ───────────────────────────────────────────────────

/**
 * Pages `list` : of the items the filters keep (projects.js sets `hidden`),
 * the first `PAGE` show, the next ones get the class `beyond` ; `more` shows
 * `PAGE` more per click, and when it scrolls into view. Search and project
 * box act on the whole list : the paging counts only what they keep.
 * `onPage(kept, total, shownItems)` after each pass.
 */
export function pager(list, more, onPage) {
  let limit = PAGE
  const update = () => {
    let kept = 0
    let total = 0
    const shown = []
    for (const item of list.children) {
      total++
      if (item.hidden) continue
      const beyond = kept >= limit
      if (item.classList.contains('beyond') !== beyond) item.classList.toggle('beyond', beyond)
      if (!beyond) shown.push(item)
      kept++
    }
    more.hidden = kept <= limit
    if (!more.hidden && view) {
      // Observed again : still in view after the new cards, it loads more.
      view.unobserve(more)
      view.observe(more)
    }
    onPage?.(kept, total, shown)
  }
  const showMore = () => {
    limit += PAGE
    update()
  }
  const view = typeof IntersectionObserver === 'function'
    ? new IntersectionObserver(entries => entries.some(e => e.isIntersecting) && !more.hidden && showMore())
    : null
  more.addEventListener('click', showMore)
  // The list redrawn, or an item filtered in or out : paged again.
  new MutationObserver(update).observe(list, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] })
  update()
  return { update }
}

/**
 * Marks the card of `name` as the one opened last : Back (router.js) comes
 * back to it, « Afficher plus » clicked until it shows. Its <li>, null when
 * there is no such card.
 */
export function selectCard(name) {
  let li = null
  for (const item of list.children) {
    const on = item.dataset.name === name
    item.classList.toggle('selected', on)
    if (on) li = item
  }
  const more = $('gallery-more')
  while (li?.classList.contains('beyond') && !more.hidden) more.click()
  return li
}

const plural = n => `${n} animation${n > 1 ? 's' : ''}`

pager(list, $('gallery-more'), (kept, total, shown) => {
  $('gallery-count').textContent = !total ? '' : kept === total ? plural(total) : `${kept} sur ${total}`
  if (!seen) for (const li of shown) want(cards[li.dataset.name])
})

// The Pages list (pages.js) pages the same way : its button is made here,
// with the pager, so pages.js keeps no import of this module.
const pagesList = $('pages-list')
if (pagesList) {
  const more = el('button', 'more-items', 'Afficher plus')
  more.type = 'button'
  more.hidden = true
  pagesList.after(more)
  pager(pagesList, more)
}

// ── sort : « Récentes » (the server's order) or « Nom » ─────────────────

const sortBox = $('gallery-sort')
const byName = new Intl.Collator('fr', { numeric: true, sensitivity: 'base' })

try {
  if (localStorage.getItem(SORT_KEY) === 'name') sortBox.value = 'name'
} catch {}

/** The animations in the chosen order (the server's list is newest first). */
export function sorted(anims, by) {
  return by === 'name' ? [...anims].sort((a, b) => byName.compare(a.name, b.name)) : anims
}

let last = []

sortBox.addEventListener('change', () => {
  try {
    localStorage.setItem(SORT_KEY, sortBox.value)
  } catch {}
  list.replaceChildren(...sorted(last, sortBox.value).map(a => cards[a.name].li))
})

/** An animation's name as its page titles it (its <title>), else its folder's. */
export const titleOf = name => last.find(a => a.name === name)?.title || name

export async function refresh() {
  let anims = []
  try {
    const res = await fetch('/api/animations')
    if (!res.ok) throw new Error()
    anims = await res.json()
  } catch {
    return
  }
  const present = {}
  const nodes = []
  last = anims
  for (const a of sorted(anims, sortBox.value)) {
    present[a.name] = true
    let c = cards[a.name]
    if (!c) c = cards[a.name] = card(a)
    else if (c.mtime !== a.mtime) {
      // Changed since its picture : a new one is asked when it shows.
      c.mtime = a.mtime
      c.asked = ''
      if (seen) {
        seen.unobserve(c.li)
        seen.observe(c.li)
      }
    }
    c.anim = a
    // The search (projects.js) reads the folder name and the <title>.
    c.li.dataset.title = a.title || ''
    c.info.textContent = details(a, c.format)
    c.credits.hidden = !a.credits
    nodes.push(c.li)
  }
  for (const name in cards) {
    if (present[name]) continue
    const c = cards[name]
    stop(c)
    seen?.unobserve(c.li)
    delete cards[name]
  }
  list.replaceChildren(...nodes)
  $('gallery-empty').hidden = anims.length > 0
  // The animation tabs read as the animations title themselves.
  for (const t of tabsOf('animation')) setTitle(t.id, titleOf(t.key))
  fetch('/api/references').then(r => (r.ok ? r.json() : [])).then(preview.setReferences, () => {})
}

/** « Ajouter des fichiers » and drops on the gallery : into work/uploads. */
async function addFiles(files) {
  const sent = []
  const failed = []
  for (const file of files) {
    message(`Envoi de ${file.name}…`)
    const { status, body } = await sendFile(file, 'uploads', file.name, 'unique', () => {})
    if (status === 201) sent.push(body.path)
    else failed.push(file.name)
  }
  message([sent.length ? `Envoyé dans /work : ${sent.join(', ')}.` : '', failed.length ? `Pas envoyé : ${failed.join(', ')}.` : ''].filter(Boolean).join(' '))
}

$('gallery-pick').addEventListener('change', e => {
  addFiles([...e.target.files])
  e.target.value = ''
})
const section = document.querySelector('[data-panel="gallery"]')
section.addEventListener('dragover', e => {
  if (!e.dataTransfer?.types?.includes('Files')) return
  e.preventDefault()
  section.classList.add('dragging')
})
section.addEventListener('dragleave', e => {
  if (!section.contains(e.relatedTarget)) section.classList.remove('dragging')
})
section.addEventListener('drop', e => {
  if (!e.dataTransfer?.types?.includes('Files')) return
  e.preventDefault()
  e.stopPropagation()
  section.classList.remove('dragging')
  addFiles([...e.dataTransfer.files])
})

$('gallery-refresh').addEventListener('click', refresh)
document.addEventListener('turn-end', refresh)
refresh()
