// Files tab : browse /work, preview, download, delete, zip a folder,
// drag-and-drop upload. Also the chat's drop zone and « Joindre » : a file dropped there goes to
// /work/uploads and an @uploads/<name> reference is typed into the composer
// at the caret — nothing is attached or sent by itself.

import { confirmBox, deletePath } from './confirm.js'

const $ = id => document.getElementById(id)
const GB4 = 4 * 1024 ** 3
const IMAGE_EXT = /\.(png|jpe?g|gif|webp|avif|svg)$/i
const VIDEO_EXT = /\.(mp4|m4v|webm|mov|ogv)$/i
const TEXT_EXT = /\.(txt|md|json|csv|html|css|js|mjs|ts|ya?ml|log|srt|vtt)$/i
const TEXT_MAX = 1024 * 1024
export const TRASH = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6"/></svg>'

function el(tag, cls, text) {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (text !== undefined) e.textContent = text
  return e
}

const join = (dir, name) => (dir ? `${dir}/${name}` : name)
const rawUrl = (path, download) => `/api/files/raw?path=${encodeURIComponent(path)}${download ? '&download=1' : ''}`

export function humanSize(n) {
  if (n < 1024) return `${n} o`
  const units = ['Ko', 'Mo', 'Go', 'To']
  let v = n
  let i = -1
  do {
    v /= 1024
    i++
  } while (v >= 1024 && i < units.length - 1)
  return `${v < 10 ? v.toFixed(1).replace('.', ',') : Math.round(v)} ${units[i]}`
}

const whenFr = ms => new Date(ms).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' })

/**
 * Streams one file to /work/<dir>/<name> ; mode '' (refuse a taken name),
 * 'overwrite' or 'unique' (name-2.ext…) ; onProgress(0..1).
 * Resolves to { status, body }.
 */
export function sendFile(file, dir, name, mode, onProgress) {
  return new Promise(resolve => {
    const xhr = new XMLHttpRequest()
    const q = `dir=${encodeURIComponent(dir)}&name=${encodeURIComponent(name)}${mode ? `&${mode}=1` : ''}`
    xhr.open('POST', `/api/files/upload?${q}`)
    xhr.upload.onprogress = e => e.lengthComputable && onProgress(e.loaded / e.total)
    xhr.onload = () => {
      let body = {}
      try {
        body = JSON.parse(xhr.responseText)
      } catch {}
      resolve({ status: xhr.status, body })
    }
    xhr.onerror = () => resolve({ status: 0, body: {} })
    xhr.send(file)
  })
}

/** Files only : a dropped folder has no bytes to send. */
function droppedFiles(dt) {
  const files = []
  let folders = 0
  const items = dt.items
  for (let i = 0; i < dt.files.length; i++) {
    const entry = items?.[i]?.webkitGetAsEntry?.()
    if (entry?.isDirectory) folders++
    else files.push(dt.files[i])
  }
  return { files, folders }
}

const hasFiles = e => e.dataTransfer?.types?.includes('Files')

/** A path of /work dragged from the page itself (a gallery card, a Fichiers row) : dropped on the chat, it becomes an @mention, nothing is sent. */
export const MENTION_TYPE = 'application/x-anim-studio-path'
const hasMention = e => e.dataTransfer?.types?.includes(MENTION_TYPE)

/** Makes `node` draggable as the /work path `path()` returns (a folder ends with /). */
export function dragsPath(node, path) {
  node.draggable = true
  node.addEventListener('dragstart', e => {
    e.dataTransfer.setData(MENTION_TYPE, path())
    e.dataTransfer.effectAllowed = 'copy'
  })
}

// A file dropped anywhere else must not replace the page.
window.addEventListener('dragover', e => hasFiles(e) && e.preventDefault())
window.addEventListener('drop', e => hasFiles(e) && e.preventDefault())

// ── Files tab ────────────────────────────────────────────────────────────

const panel = document.querySelector('[data-panel="files"]')
let cwd = ''
let names = {}

function message(text) {
  const m = $('files-msg')
  m.textContent = text || ''
  m.hidden = !text
}

function crumbs() {
  const nav = $('files-crumbs')
  nav.replaceChildren()
  const parts = cwd ? cwd.split('/') : []
  const link = (label, dir) => {
    const b = el('button', 'crumb', label)
    b.type = 'button'
    b.addEventListener('click', () => openDir(dir))
    return b
  }
  nav.append(link('work', ''))
  for (let i = 0; i < parts.length; i++) nav.append(el('span', 'sep', '/'), link(parts[i], parts.slice(0, i + 1).join('/')))
}

async function openDir(dir) {
  let body
  try {
    const res = await fetch(`/api/files?dir=${encodeURIComponent(dir)}`)
    body = await res.json()
    if (!res.ok) throw new Error(body.error)
  } catch (e) {
    message(`Impossible d'ouvrir ce dossier (${e.message || 'erreur réseau'}).`)
    return
  }
  message('')
  cwd = body.dir
  names = {}
  crumbs()
  $('files-zip').textContent = cwd ? 'Télécharger ce dossier (.zip)' : 'Tout télécharger (.zip)'
  const list = $('files-list')
  list.replaceChildren()
  if (!body.entries.length) list.append(el('li', 'empty', 'Dossier vide. Glisse des fichiers ici pour les envoyer.'))
  for (const entry of body.entries) {
    const { name, kind } = entry
    names[name] = true
    const path = join(cwd, name)
    const li = el('li', `entry ${kind}`)
    dragsPath(li, () => (kind === 'dir' ? `${path}/` : path))
    const main = el('button', 'name')
    main.type = 'button'
    main.append(el('span', 'icon', kind === 'dir' ? '▸' : ''), el('span', 'label', name))
    main.addEventListener('click', () => (kind === 'dir' ? openDir(path) : preview(path, entry)))
    li.append(main, el('span', 'size', kind === 'file' ? humanSize(entry.size) : ''), el('span', 'when', whenFr(entry.mtime)))
    if (kind === 'file') {
      const dl = el('a', 'download', 'Télécharger')
      dl.href = rawUrl(path, true)
      dl.download = name
      li.append(dl)
    } else li.append(el('span'))
    const at = el('button', 'mention', '@')
    at.type = 'button'
    at.title = 'Ajouter au prompt'
    at.setAttribute('aria-label', `Ajouter ${name} au prompt`)
    at.addEventListener('click', () => mention(kind === 'dir' ? `${path}/` : path))
    li.append(at)
    if (entry.deletable) {
      const del = el('button', 'delete')
      del.type = 'button'
      del.title = `Supprimer ${name}`
      del.setAttribute('aria-label', `Supprimer ${name}`)
      del.innerHTML = TRASH
      del.addEventListener('click', () => remove(path, kind))
      li.append(del)
    } else li.append(el('span'))
    list.append(li)
  }
}

async function remove(path, kind) {
  const what = kind === 'dir' ? `Le dossier ${path} et tout ce qu'il contient seront effacés de /work.` : `Le fichier ${path} sera effacé de /work.`
  if (!(await confirmBox(`Supprimer « ${path.split('/').pop()} » ?`, `${what} Ça ne s'annule pas.`))) return
  const error = await deletePath(path)
  await openDir(cwd)
  message(error ? `Pas supprimé : ${error}` : '')
}

async function preview(path, entry) {
  const box = $('files-preview')
  box.replaceChildren()
  const name = entry.name
  box.append(el('div', 'preview-title', name))
  if (IMAGE_EXT.test(name)) {
    const img = el('img')
    img.src = rawUrl(path)
    img.alt = name
    box.append(img)
  } else if (VIDEO_EXT.test(name)) {
    const video = el('video')
    video.src = rawUrl(path)
    video.controls = true
    video.preload = 'metadata'
    box.append(video)
  } else if (TEXT_EXT.test(name) && entry.size <= TEXT_MAX) {
    const pre = el('pre', 'text', 'Chargement…')
    box.append(pre)
    try {
      const res = await fetch(rawUrl(path))
      pre.textContent = res.ok ? await res.text() : 'Lecture impossible.'
    } catch {
      pre.textContent = 'Lecture impossible.'
    }
  } else {
    box.append(el('p', 'muted', 'Pas d\'aperçu pour ce fichier.'))
  }
  const dl = el('a', 'button', 'Télécharger')
  dl.href = rawUrl(path, true)
  dl.download = name
  box.append(dl)
}

$('files-zip').addEventListener('click', async () => {
  const q = `dir=${encodeURIComponent(cwd)}`
  try {
    const res = await fetch(`/api/files/zip?${q}&check=1`)
    const body = await res.json()
    if (!res.ok) return message(body.message || 'Le zip n\'a pas pu être préparé.')
  } catch {
    return message('Le zip n\'a pas pu être préparé.')
  }
  message('')
  const a = el('a')
  a.href = `/api/files/zip?${q}`
  a.download = ''
  a.click()
})

/** Uploads into the current folder, one progress row per file. */
async function uploadAll(files) {
  const dir = cwd
  const rows = $('files-uploads')
  for (const file of files) {
    const row = el('li', 'upload')
    const bar = el('progress')
    bar.max = 1
    bar.value = 0
    const state = el('span', 'state', '')
    row.append(el('span', 'label', file.name), bar, state)
    rows.append(row)
    if (file.size > GB4) {
      state.textContent = 'trop gros (4 Go au plus)'
      row.classList.add('failed')
      continue
    }
    let overwrite = false
    if (dir === cwd && names[file.name]) {
      overwrite = confirm(`« ${file.name} » existe déjà dans ce dossier. Le remplacer ?`)
      if (!overwrite) {
        row.remove()
        continue
      }
    }
    const { status, body } = await sendFile(file, dir, file.name, overwrite ? 'overwrite' : '', p => (bar.value = p))
    if (status === 201) {
      bar.value = 1
      state.textContent = 'envoyé'
      setTimeout(() => row.remove(), 4000)
    } else {
      row.classList.add('failed')
      state.textContent = status === 409 ? 'existe déjà' : body.message || `échec (${status || 'réseau'})`
    }
  }
  if (dir === cwd) openDir(cwd)
}

$('files-pick').addEventListener('change', e => {
  uploadAll([...e.target.files])
  e.target.value = ''
})

let depth = 0
panel.addEventListener('dragenter', e => {
  if (!hasFiles(e)) return
  depth++
  panel.classList.add('dragging')
})
panel.addEventListener('dragleave', () => {
  if (--depth <= 0) {
    depth = 0
    panel.classList.remove('dragging')
  }
})
panel.addEventListener('drop', e => {
  if (!hasFiles(e)) return
  e.preventDefault()
  depth = 0
  panel.classList.remove('dragging')
  const { files, folders } = droppedFiles(e.dataTransfer)
  if (folders) message('Les dossiers ne s\'envoient pas : glisse les fichiers qu\'ils contiennent.')
  uploadAll(files)
})

document.querySelector('.tabs [data-tab="files"]')?.addEventListener('click', () => openDir(cwd))
openDir('')

// ── chat drops : into /work/uploads, an @reference typed in the composer ──

const side = document.querySelector('.chat')
const composerText = $('prompt')
const tray = el('ul', 'attachments')
tray.hidden = true
$('composer').prepend(tray)

/** Claude Code's @-mention ends at whitespace : spaces in a dropped name become dashes. */
export const mentionName = name => name.trim().replace(/\s+/g, '-') || 'fichier'

/** Types `text` at the composer's caret, spaced from its neighbours. */
function insertAtCaret(text) {
  const value = composerText.value
  const start = composerText.selectionStart ?? value.length
  const end = composerText.selectionEnd ?? start
  const before = value.slice(0, start)
  const after = value.slice(end)
  const insert = `${before && !/\s$/.test(before) ? ' ' : ''}${text}${/^\s/.test(after) ? '' : ' '}`
  composerText.value = before + insert + after
  const caret = start + insert.length
  composerText.setSelectionRange(caret, caret)
}

async function dropInChat(file) {
  const chip = el('li', 'chip')
  const bar = el('progress')
  bar.max = 1
  bar.value = 0
  const close = el('button', 'remove', '×')
  close.type = 'button'
  close.title = 'Masquer'
  close.addEventListener('click', () => {
    chip.remove()
    tray.hidden = tray.children.length === 0
  })
  chip.append(el('span', 'label', file.name), bar, close)
  tray.append(chip)
  tray.hidden = false
  const fail = text => {
    chip.classList.add('failed')
    bar.replaceWith(el('span', 'state', text))
  }
  if (file.size > GB4) return fail('trop gros (4 Go au plus)')
  const { status, body } = await sendFile(file, 'uploads', mentionName(file.name), 'unique', p => (bar.value = p))
  if (status !== 201) return fail(body.message || `échec (${status || 'réseau'})`)
  insertAtCaret(`@${body.path}`)
  chip.remove()
  tray.hidden = tray.children.length === 0
}

// « Ajouter au prompt » (gallery cards, Fichiers rows, Aperçu) : the same @mention as a drop.
document.addEventListener('anim:mention', e => {
  insertAtCaret(`@${e.detail.path}`)
  composerText.focus()
})

/** Asks for the @mention of `path` in the composer (anim:mention). */
export const mention = path => document.dispatchEvent(new CustomEvent('anim:mention', { detail: { path } }))

$('chat-pick').addEventListener('change', e => {
  composerText.focus()
  for (const file of e.target.files) dropInChat(file)
  e.target.value = ''
})

side.addEventListener('dragover', e => {
  if (!hasFiles(e) && !hasMention(e)) return
  e.preventDefault()
  if (hasMention(e)) e.dataTransfer.dropEffect = 'copy'
  side.classList.add('dragging')
})
side.addEventListener('dragleave', e => {
  if (!side.contains(e.relatedTarget)) side.classList.remove('dragging')
})
side.addEventListener('drop', e => {
  if (hasMention(e)) {
    e.preventDefault()
    side.classList.remove('dragging')
    insertAtCaret(`@${e.dataTransfer.getData(MENTION_TYPE)}`)
    composerText.focus()
    return
  }
  if (!hasFiles(e)) return
  e.preventDefault()
  side.classList.remove('dragging')
  const { files, folders } = droppedFiles(e.dataTransfer)
  if (folders) {
    const note = el('li', 'chip failed')
    note.append(el('span', 'state', 'Les dossiers ne s\'envoient pas : glisse les fichiers.'))
    tray.append(note)
    tray.hidden = false
    setTimeout(() => {
      note.remove()
      tray.hidden = tray.children.length === 0
    }, 5000)
  }
  composerText.focus()
  for (const file of files) dropInChat(file)
})
