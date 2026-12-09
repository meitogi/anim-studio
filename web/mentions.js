// @mentions : the composer's « @ » list (files and folders of /work, from
// /api/files/search, and two files of Claude's home : « Tes consignes »,
// « Mémoire de Claude »), and the @paths of the chat drawn as chips that open
// what they name. The inserted form is the one Claude Code attaches
// (messages.js : mentionText, splitMentions).

import { mentionText, splitMentions } from './messages.js'
import { openAnimation, openPage } from './layout.js'
import { humanSize } from './files.js'

const $ = id => document.getElementById(id)
const MAX_ROWS = 12
/** What opens in the editor (files.js's EDIT_EXT). */
const TEXT_EXT = /\.(md|txt|json|csv|js|css|html|ya?ml)$/i
const IMAGE_EXT = /\.(png|jpe?g|gif|webp|avif|svg)$/i
const VIDEO_EXT = /\.(mp4|m4v|webm|mov|ogv)$/i
/** How long a folder's listing answers for the chips. */
const LISTING_TTL = 5000

function el(tag, cls, text) {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (text !== undefined) e.textContent = text
  return e
}

// Icons : Lucide (ISC licence, lucide.dev) — folder, clapperboard, app-window,
// image, film, file-text, file.
const ICONS = {
  folder: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
  animation: '<path d="m12.296 3.464 3.02 3.956"/><path d="M20.2 6 3 11l-.9-2.4c-.3-1.1.3-2.2 1.3-2.5l13.5-4c1.1-.3 2.2.3 2.5 1.3z"/><path d="M3 11h18v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="m6.18 5.276 3.1 3.899"/>',
  page: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M14 4v4"/><path d="M18 4v4"/><path d="M2 8h20"/>',
  image: '<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
  video: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M7 3v18"/><path d="M3 7.5h4"/><path d="M3 12h18"/><path d="M3 16.5h4"/><path d="M17 3v18"/><path d="M17 7.5h4"/><path d="M17 16.5h4"/>',
  text: '<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
  file: '<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/>',
}

function icon(type) {
  const t = document.createElement('template')
  t.innerHTML = `<svg class="mention-icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[type]}</svg>`
  return t.content.firstChild
}

/** animation, page, folder, image, video, text or file, from a /work path (no trailing slash) and its kind. */
export function pathType(path, kind) {
  if (kind === 'dir') return /^animations\/[^/]+$/.test(path) ? 'animation' : /^pages\/[^/]+$/.test(path) ? 'page' : 'folder'
  return IMAGE_EXT.test(path) ? 'image' : VIDEO_EXT.test(path) ? 'video' : TEXT_EXT.test(path) ? 'text' : 'file'
}

const HINTS = { animation: 'animation', page: 'page', folder: 'dossier' }

/** Claude's home, as Claude Code sees it : its two files the « @ » list offers, by absolute path. */
const HOME = '/home/node/.claude'
export const CLAUDE_FILES = [
  { path: `${HOME}/CLAUDE.md`, rel: 'CLAUDE.md', label: 'Tes consignes' },
  { path: `${HOME}/memory/MEMORY.md`, rel: 'memory/MEMORY.md', label: 'Mémoire de Claude' },
]
/** Case- and accent-insensitive. */
const fold = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** The fixed entries a query names by their name or their claude/… path (all of them for a bare « @ »). */
export function claudeEntries(query) {
  const q = fold(query)
  const out = []
  for (const f of CLAUDE_FILES) if (!q || fold(f.label).includes(q) || fold(`claude/${f.rel}`).includes(q)) out.push({ ...f, kind: 'file', root: 'claude' })
  return out
}

// ── the composer's list ──────────────────────────────────────────────────

const prompt = $('prompt')
const composer = $('composer')
const list = el('ul', 'mention-list')
list.id = 'mention-list'
list.setAttribute('role', 'listbox')
list.setAttribute('aria-label', 'Fichiers de /work')
list.hidden = true
composer.append(list)
prompt.setAttribute('aria-autocomplete', 'list')
prompt.setAttribute('aria-controls', list.id)
prompt.setAttribute('aria-expanded', 'false')

let rows = []
let active = -1
/** The « @ » being completed : { start, end, query } ; null when none. */
let token = null
/** The « @ » the person closed with Escape : not reopened until another one. */
let dismissed = -1
let asked = 0

/** The « @… » the caret is in : at the start or after whitespace, `@path` or an unclosed `@"pa th`. */
export function tokenAt(value, caret) {
  let i = caret
  while (i > 0 && !/\s/.test(value[i - 1])) i--
  if (i < caret && value[i] === '@') {
    const rest = value.slice(i + 1, caret)
    if (!rest.startsWith('"')) return { start: i, end: caret, query: rest }
    if (rest.indexOf('"', 1) === -1) return { start: i, end: caret, query: rest.slice(1) }
  }
  // An open quote spans spaces : « @"a b ».
  const q = value.lastIndexOf('@"', caret - 1)
  if (q < 0 || (q > 0 && !/\s/.test(value[q - 1]))) return null
  const rest = value.slice(q + 2, caret)
  if (rest.includes('"') || rest.includes('\n')) return null
  return { start: q, end: caret, query: rest }
}

function closeList() {
  list.hidden = true
  list.replaceChildren()
  rows = []
  active = -1
  token = null
  prompt.setAttribute('aria-expanded', 'false')
  prompt.removeAttribute('aria-activedescendant')
}

function select(i) {
  active = i
  const n = rows.length
  for (let k = 0; k < n; k++) rows[k].node.setAttribute('aria-selected', String(k === i))
  if (i < 0) return prompt.removeAttribute('aria-activedescendant')
  const node = rows[i].node
  prompt.setAttribute('aria-activedescendant', node.id)
  node.scrollIntoView?.({ block: 'nearest' })
}

/** Where the caret is, in the viewport : a mirror of the textarea up to it. */
function caretBox() {
  const box = prompt.getBoundingClientRect()
  const style = getComputedStyle(prompt)
  const mirror = el('div')
  for (const p of ['font', 'letterSpacing', 'lineHeight', 'padding', 'border', 'boxSizing', 'textTransform', 'wordSpacing', 'tabSize']) mirror.style[p] = style[p]
  Object.assign(mirror.style, { position: 'fixed', visibility: 'hidden', whiteSpace: 'pre-wrap', overflowWrap: 'break-word', width: `${box.width}px`, left: '0', top: '0' })
  mirror.textContent = prompt.value.slice(0, prompt.selectionStart)
  const mark = el('span', '', '​')
  mirror.append(mark)
  document.body.append(mirror)
  const lineHeight = mark.offsetHeight || parseFloat(style.lineHeight) || 20
  const x = box.left + mark.offsetLeft
  const y = box.top + mark.offsetTop - prompt.scrollTop
  mirror.remove()
  return { x, top: y, bottom: y + lineHeight }
}

/** Under the caret ; above it when the window has no room below (the composer sits at the bottom). */
function place() {
  const { x, top, bottom } = caretBox()
  const height = list.offsetHeight
  const width = list.offsetWidth
  list.style.left = `${Math.max(8, Math.min(x, innerWidth - width - 8))}px`
  if (bottom + height + 8 <= innerHeight || top - height - 8 < 0) {
    list.style.top = `${bottom + 4}px`
    list.style.bottom = ''
    list.dataset.side = 'below'
  } else {
    list.style.top = ''
    list.style.bottom = `${innerHeight - top + 4}px`
    list.dataset.side = 'above'
  }
}

function render(entries, query) {
  list.replaceChildren()
  rows = []
  entries = entries.concat(claudeEntries(query))
  if (!entries.length) {
    const empty = el('li', 'mention-empty', query ? `Rien dans /work ne correspond à « ${query} ».` : 'Ce dossier est vide.')
    empty.setAttribute('role', 'presentation')
    list.append(empty)
  }
  let n = 0
  for (const e of entries) {
    const type = e.root === 'claude' ? 'text' : pathType(e.path, e.kind)
    const row = el('li', 'mention-row')
    row.id = `mention-row-${n++}`
    row.setAttribute('role', 'option')
    row.dataset.type = type
    if (e.root === 'claude') row.append(icon(type), el('span', 'mention-path', e.label), el('span', 'mention-hint', `claude/${e.rel}`))
    else row.append(icon(type), el('span', 'mention-path', e.kind === 'dir' ? `${e.path}/` : e.path), el('span', 'mention-hint', HINTS[type] || humanSize(e.size)))
    const entry = { ...e, node: row }
    // mousedown would take the focus from the textarea.
    row.addEventListener('mousedown', ev => ev.preventDefault())
    row.addEventListener('click', () => insert(entry))
    rows.push(entry)
    list.append(row)
  }
  list.hidden = false
  prompt.setAttribute('aria-expanded', 'true')
  select(rows.length ? 0 : -1)
  place()
}

/** Looks the caret's « @… » up, or closes the list. */
async function update() {
  const t = tokenAt(prompt.value, prompt.selectionStart)
  if (!t || t.start === dismissed || prompt.selectionStart !== prompt.selectionEnd) return closeList()
  dismissed = -1
  token = t
  const id = ++asked
  let body
  try {
    const res = await fetch(`/api/files/search?q=${encodeURIComponent(t.query)}&limit=${MAX_ROWS}`)
    body = res.ok ? await res.json() : { entries: [] }
  } catch {
    body = { entries: [] }
  }
  // A later keystroke asked again : this answer is stale.
  if (id !== asked || !token) return
  render(body.entries, t.query)
}

/** Replaces the caret's « @… » with the mention of `entry` ; a folder keeps the list open on its content. */
function insert(entry) {
  if (!token) return
  const value = prompt.value
  const dir = entry.kind === 'dir'
  let end = token.end
  // The rest of the word under the caret goes too.
  while (end < value.length && !/\s/.test(value[end])) end++
  let text
  if (!dir) text = `${mentionText(entry.path)} `
  else if (/\s/.test(entry.path)) text = `@"${entry.path}/` // left open : the drill goes on inside the quote
  else text = `@${entry.path}/`
  const after = value.slice(end)
  prompt.value = value.slice(0, token.start) + text + (dir || !after.startsWith(' ') ? after : after.slice(1))
  const caret = token.start + text.length
  prompt.setSelectionRange(caret, caret)
  prompt.focus()
  if (dir) update()
  else closeList()
}

prompt.addEventListener('input', update)
prompt.addEventListener('click', update)
prompt.addEventListener('blur', closeList)

// Capture on the form : before app.js's Enter (send) on the textarea.
composer.addEventListener(
  'keydown',
  e => {
    if (e.target !== prompt || list.hidden || e.isComposing) return
    const key = e.key
    const n = rows.length
    if (key === 'ArrowDown' && n) select((active + 1) % n)
    else if (key === 'ArrowUp' && n) select((active - 1 + n) % n)
    else if ((key === 'Enter' || key === 'Tab') && active >= 0 && !e.shiftKey) insert(rows[active])
    else if (key === 'Escape') {
      dismissed = token?.start ?? -1
      closeList()
    } else return
    e.preventDefault()
    e.stopPropagation()
  },
  true,
)
prompt.addEventListener('keyup', e => {
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'Home' || e.key === 'End') update()
})

// ── chips in the chat ────────────────────────────────────────────────────

/** dir → { at, promise of { name → entry } } : one listing per folder for every chip in it. */
const listings = {}

function listing(dir) {
  const now = Date.now()
  const cached = listings[dir]
  if (cached && now - cached.at < LISTING_TTL) return cached.promise
  const promise = fetch(`/api/files?dir=${encodeURIComponent(dir)}`)
    .then(res => (res.ok ? res.json() : { entries: [] }))
    .then(body => {
      const names = {}
      for (const e of body.entries) names[e.name] = e
      return names
    })
    .catch(() => ({}))
  listings[dir] = { at: now, promise }
  return promise
}

/** The entry `path` names in /work : { path, kind, size, type }, or null ; one of CLAUDE_FILES : { …, root: 'claude', rel, label }. */
export async function resolveMention(path) {
  for (const f of CLAUDE_FILES) if (f.path === path) return { ...f, kind: 'file', type: 'text', root: 'claude' }
  const clean = path.replace(/\/+$/, '')
  if (!clean || clean.startsWith('/') || clean.includes('\\') || /(^|\/)\.\.?(\/|$)/.test(clean)) return null
  const slash = clean.lastIndexOf('/')
  const entry = (await listing(slash < 0 ? '' : clean.slice(0, slash)))[clean.slice(slash + 1)]
  if (!entry || (entry.kind !== 'dir' && entry.kind !== 'file')) return null
  if (path.endsWith('/') && entry.kind !== 'dir') return null
  return { path: clean, kind: entry.kind, size: entry.size, type: pathType(clean, entry.kind) }
}

/** Opens what a chip names : Aperçu, its page tab, the editor, or Fichiers at that place. */
export function openMention(target) {
  const type = target.type
  const name = target.path.split('/').pop()
  if (type === 'animation') openAnimation(name)
  else if (type === 'page') openPage(name)
  else if (target.root === 'claude') document.dispatchEvent(new CustomEvent('anim:edit', { detail: { path: target.rel, root: 'claude' } }))
  else if (type === 'text') document.dispatchEvent(new CustomEvent('anim:edit', { detail: { path: target.path } }))
  else document.dispatchEvent(new CustomEvent('anim:files', { detail: { path: target.path, kind: target.kind, size: target.size } }))
}

const OPENS = { animation: 'Ouvrir dans Aperçu', page: 'Ouvrir la page', text: 'Ouvrir dans l\'éditeur' }

function chip(target) {
  const b = el('button', 'mention-chip')
  b.type = 'button'
  b.dataset.type = target.type
  b.dataset.path = target.path
  b.title = `${OPENS[target.type] || 'Montrer dans Fichiers'} : ${target.root === 'claude' ? `claude/${target.rel}` : target.path}`
  b.append(icon(target.type), el('span', '', target.label || (target.kind === 'dir' ? `${target.path}/` : target.path)))
  b.addEventListener('click', () => openMention(target))
  return b
}

/** The text nodes of `root` that may hold a mention : not in code, not already a chip. */
function textNodes(root) {
  const out = []
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: n => (n.parentElement.closest('code, pre, .mention-chip') ? NodeFilter.FILTER_REJECT : n.nodeValue.includes('@') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP),
  })
  for (let n = walker.nextNode(); n; n = walker.nextNode()) out.push(n)
  return out
}

/** Draws the @paths of `node` that exist as chips ; the others stay text. */
async function decorate(node) {
  for (const text of textNodes(node)) {
    const value = text.nodeValue
    const parts = splitMentions(value)
    let any = false
    for (const p of parts) if (p.type === 'mention') any = true
    if (!any) continue
    const targets = await Promise.all(parts.map(p => (p.type === 'mention' ? resolveMention(p.path) : null)))
    // Re-rendered meanwhile (a streamed reply) : the new text gets its own pass.
    if (!text.isConnected || text.nodeValue !== value) continue
    let found = false
    for (const t of targets) if (t) found = true
    if (!found) continue
    const frag = document.createDocumentFragment()
    let plain = ''
    const n = parts.length
    for (let i = 0; i < n; i++) {
      if (!targets[i]) {
        plain += parts[i].text
        continue
      }
      if (plain) frag.append(plain)
      plain = ''
      frag.append(chip(targets[i]))
    }
    if (plain) frag.append(plain)
    text.replaceWith(frag)
  }
}

const messages = $('messages')
let pending = false
const scan = () => {
  pending = false
  for (const m of messages.querySelectorAll('.msg.user, .msg.assistant')) decorate(m)
}
new MutationObserver(() => {
  if (pending) return
  pending = true
  setTimeout(scan, 0)
}).observe(messages, { childList: true, subtree: true, characterData: true })

/** For the tests and the browser suites : resolves once the chips present now are drawn. */
export const mentionsSettled = () => new Promise(r => setTimeout(r, 0)).then(() => Promise.all([...messages.querySelectorAll('.msg.user, .msg.assistant')].map(decorate)))
