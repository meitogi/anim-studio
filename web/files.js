// Files tab : two roots — « Mes fichiers » (/work : browse, preview,
// download, delete, zip a folder, drag-and-drop upload) and « Claude »
// (Claude's home : browse, preview, the editor, delete its memory files) —
// and a plain text editor (also the panel's « editor » view, where a
// project's CLAUDE.md opens). Also the chat's drop zone and « Joindre » : a file dropped there goes to
// /work/uploads and an @uploads/<name> reference is typed into the composer
// at the caret — nothing is attached or sent by itself.

import { confirmBox, deletePath } from './confirm.js'
import { openKind, showKind } from './layout.js'
import { activeTab, closeTab, onBeforeClose, setDirty, setTitle } from './tabs.js'
import { mentionText } from './messages.js'

const $ = id => document.getElementById(id)
const GB4 = 4 * 1024 ** 3
const IMAGE_EXT = /\.(png|jpe?g|gif|webp|avif|svg)$/i
const VIDEO_EXT = /\.(mp4|m4v|webm|mov|ogv)$/i
const TEXT_EXT = /\.(txt|md|json|csv|html|css|js|mjs|ts|ya?ml|log|srt|vtt)$/i
const TEXT_MAX = 1024 * 1024
/** What opens in the editor (server/files.mjs's TEXT_EDIT), up to TEXT_MAX. */
const EDIT_EXT = /\.(md|txt|json|csv|js|css|html|ya?ml)$/i
export const TRASH = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6"/></svg>'

function el(tag, cls, text) {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (text !== undefined) e.textContent = text
  return e
}

const join = (dir, name) => (dir ? `${dir}/${name}` : name)
/** `&root=claude` for Claude's home ; nothing for /work. */
const rootParam = root => (root === 'claude' ? '&root=claude' : '')
const rawUrl = (path, download, root) => `/api/files/raw?path=${encodeURIComponent(path)}${download ? '&download=1' : ''}${rootParam(root)}`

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
// Several Fichiers tabs share this one view : each keeps its place (root,
// folder, file shown), its open text editor and its scroll while another
// shows (anim:tab-leave), and gets them back when it shows again.

const panel = document.querySelector('[data-panel="files"]')
/** The two roots : each its crumbs, its list and its open folder. */
const ROOTS = {
  work: { name: 'work', crumbs: $('files-crumbs'), list: $('files-list'), cwd: '', names: {}, gen: 0 },
  claude: { name: 'claude', crumbs: $('claude-crumbs'), list: $('claude-list'), cwd: '', names: {}, gen: 0 },
}
const work = ROOTS.work
/** Left by Claude Code's command sandbox at the top of /work (and anim-studio's small package.json) : hidden with the dot entries. */
const STUBS = { 'package.json': true, 'package-lock.json': true, 'yarn.lock': true, 'pnpm-lock.yaml': true, 'bunfig.toml': true, node_modules: true }
const showHidden = $('files-hidden')
/** At the top of « Claude » : the two entries meant for the person, first, with what they are. */
const PINNED = { 'CLAUDE.md': 'tes consignes', memory: 'sa mémoire' }
/** « Fichiers techniques de Claude » unfolded : kept while the page lives. */
let techOpen = false

// Where Fichiers stands, for the URL (router.js) : the folder or the file the
// person opened last ; { root: 'work' | 'claude', path, kind: 'dir' | 'file' }.
let place = { root: 'work', path: '', kind: 'dir' }
export const filesPlace = () => place
/** The folder a place shows : itself, or a file's. */
const folderOf = p => (p.kind === 'file' ? p.path.slice(0, Math.max(0, p.path.lastIndexOf('/'))) : p.path)
/** A Fichiers tab's title : its folder's last segment, the root's name at the top. */
const titleOf = p => folderOf(p).split('/').pop() || p.root
/** `p` becomes the place of the Fichiers tab on screen : its state and its title follow. */
function follow(p) {
  place = p
  const tab = activeTab()
  if (tab?.kind !== 'files') return
  tab.state.place = p
  setTitle(tab.id, titleOf(p))
}
function setPlace(root, path, kind) {
  follow({ root, path, kind })
  document.dispatchEvent(new Event('anim:moved'))
}

/** Hidden in « Mes fichiers » unless « Afficher les fichiers cachés » : dot entries, and the sandbox's stubs at the top. */
export const hiddenEntry = (dir, name) => name[0] === '.' || (dir === '' && STUBS[name] === true)

function message(text) {
  const m = $('files-msg')
  m.textContent = text || ''
  m.hidden = !text
}

function crumbs(root) {
  const nav = root.crumbs
  nav.replaceChildren()
  const parts = root.cwd ? root.cwd.split('/') : []
  const link = (label, dir) => {
    const b = el('button', 'crumb', label)
    b.type = 'button'
    b.addEventListener('click', () => {
      setPlace(root.name, dir, 'dir')
      openDir(dir, root)
    })
    return b
  }
  nav.append(link(root.name, ''))
  for (let i = 0; i < parts.length; i++) nav.append(el('span', 'sep', '/'), link(parts[i], parts.slice(0, i + 1).join('/')))
}

/** Lists `dir` of `root` (« Mes fichiers » by default) ; its entries, undefined when it cannot be read. */
async function openDir(dir, root = work) {
  // Only the last listing asked for a root lands (tabs switching while one loads).
  const gen = ++root.gen
  let body
  try {
    const res = await fetch(`/api/files?dir=${encodeURIComponent(dir)}${rootParam(root.name)}`)
    body = await res.json()
    if (!res.ok) throw new Error(body.error)
  } catch (e) {
    if (gen === root.gen) message(`Impossible d'ouvrir ce dossier (${e.message || 'erreur réseau'}).`)
    return
  }
  if (gen !== root.gen) return
  message('')
  const inClaude = root.name === 'claude'
  const cwd = (root.cwd = body.dir)
  const names = (root.names = {})
  crumbs(root)
  if (!inClaude) $('files-zip').textContent = cwd ? 'Télécharger ce dossier (.zip)' : 'Tout télécharger (.zip)'
  const list = root.list
  list.replaceChildren()
  let shown = 0
  let entries = body.entries
  // At the top of « Claude » : the person's two entries, then the rest folded
  // under « Fichiers techniques de Claude » (Claude Code's own folders).
  let technical = null
  let group = null
  if (inClaude && cwd === '') {
    const byName = {}
    const rest = []
    for (const e of entries) PINNED[e.name] ? (byName[e.name] = e) : rest.push(e)
    const pinned = []
    for (const name in PINNED) if (byName[name]) pinned.push(byName[name])
    entries = pinned.concat(rest)
    if (rest.length) {
      group = el('li', 'tech-group')
      const box = el('details')
      box.open = techOpen
      box.addEventListener('toggle', () => (techOpen = box.open))
      const summary = el('summary', '', `Fichiers techniques de Claude (${rest.length})`)
      summary.append(el('span', 'small', 'son historique, ses réglages, son cache'))
      technical = el('ul', 'files-list')
      box.append(summary, technical)
      group.append(box)
    }
  }
  for (const entry of entries) {
    const { name, kind } = entry
    names[name] = true
    if (!inClaude && !showHidden.checked && hiddenEntry(cwd, name)) continue
    shown++
    const path = join(cwd, name)
    const li = el('li', `entry ${kind}`)
    if (!inClaude) dragsPath(li, () => (kind === 'dir' ? `${path}/` : path))
    const main = el('button', 'name')
    main.type = 'button'
    main.append(el('span', 'icon', kind === 'dir' ? '▸' : ''), el('span', 'label', name))
    if (inClaude && cwd === '' && PINNED[name]) main.append(el('span', 'pinned muted small', PINNED[name]))
    main.addEventListener('click', () => {
      if (kind !== 'dir') return preview(path, entry, root.name)
      setPlace(root.name, path, 'dir')
      openDir(path, root)
    })
    li.append(main, el('span', 'size', kind === 'file' ? humanSize(entry.size) : ''), el('span', 'when', whenFr(entry.mtime)))
    if (kind === 'file') {
      const dl = el('a', 'download', 'Télécharger')
      dl.href = rawUrl(path, true, root.name)
      dl.download = name
      li.append(dl)
    } else li.append(el('span'))
    // « @ » : the composer's mentions are paths of /work.
    if (!inClaude) {
      const at = el('button', 'mention', '@')
      at.type = 'button'
      at.title = 'Ajouter au prompt'
      at.setAttribute('aria-label', `Ajouter ${name} au prompt`)
      at.addEventListener('click', () => mention(kind === 'dir' ? `${path}/` : path))
      li.append(at)
    } else li.append(el('span'))
    if (entry.deletable) {
      const del = el('button', 'delete')
      del.type = 'button'
      del.title = `Supprimer ${name}`
      del.setAttribute('aria-label', `Supprimer ${name}`)
      del.innerHTML = TRASH
      del.addEventListener('click', () => remove(path, kind, root))
      li.append(del)
    } else li.append(el('span'))
    const into = technical && !PINNED[name] ? technical : list
    into.append(li)
  }
  if (group) list.append(group)
  if (!shown) list.append(el('li', 'empty', inClaude ? 'Dossier vide.' : body.entries.length ? 'Rien d\'autre que des fichiers cachés ici.' : 'Dossier vide. Glisse des fichiers ici pour les envoyer.'))
  return body.entries
}

async function remove(path, kind, root = work) {
  const where = root.name === 'claude' ? 'du dossier de Claude' : 'de /work'
  const what = kind === 'dir' ? `Le dossier ${path} et tout ce qu'il contient seront effacés ${where}.` : `Le fichier ${path} sera effacé ${where}.`
  if (!(await confirmBox(`Supprimer « ${path.split('/').pop()} » ?`, `${what} Ça ne s'annule pas.`))) return
  const error = await deletePath(path, root.name)
  await openDir(root.cwd, root)
  message(error ? `Pas supprimé : ${error}` : '')
}

async function preview(path, entry, root = 'work') {
  const box = $('files-preview')
  if (filesEditor && !(await leaveEditor(filesEditor))) return
  filesEditor = null
  setPlace(root, path, 'file')
  box.replaceChildren()
  const name = entry.name
  if (EDIT_EXT.test(name) && entry.size <= TEXT_MAX) {
    filesEditor = textEditor(path, root)
    box.append(filesEditor.node)
    return
  }
  box.append(el('div', 'preview-title', name))
  if (IMAGE_EXT.test(name)) {
    const img = el('img')
    img.src = rawUrl(path, false, root)
    img.alt = name
    box.append(img)
  } else if (VIDEO_EXT.test(name)) {
    const video = el('video')
    video.src = rawUrl(path, false, root)
    video.controls = true
    video.preload = 'metadata'
    box.append(video)
  } else if (TEXT_EXT.test(name) && entry.size <= TEXT_MAX) {
    const pre = el('pre', 'text', 'Chargement…')
    box.append(pre)
    try {
      const res = await fetch(rawUrl(path, false, root))
      pre.textContent = res.ok ? await res.text() : 'Lecture impossible.'
    } catch {
      pre.textContent = 'Lecture impossible.'
    }
  } else {
    box.append(el('p', 'muted', 'Pas d\'aperçu pour ce fichier.'))
  }
  const dl = el('a', 'button', 'Télécharger')
  dl.href = rawUrl(path, true, root)
  dl.download = name
  box.append(dl)
}

// ── text editor ──────────────────────────────────────────────────────────

/** What the editor says under a file Claude reads at the start of a session. */
export function hintFor(path, root = 'work') {
  if (root === 'claude') {
    if (path === 'CLAUDE.md') return 'Tes consignes : Claude les lit au début de chaque session, dans tous les projets.'
    if (path.startsWith('memory/')) return 'La mémoire de Claude : il la relit au début de chaque session et la tient à jour.'
    return 'Réglage de Claude : modifie-le seulement si tu sais ce qu\'il fait.'
  }
  if (path === '.claude/CLAUDE.md') return 'Le guide du studio : lu par Claude au début de chaque session.'
  if (/^projects\/[^/]+\/CLAUDE\.md$/.test(path)) return 'Pris en compte à la prochaine session du projet.'
  return ''
}

/** How the editor names a file : its /work path, or claude/<path> in Claude's home. */
const shownPath = (path, root) => (root === 'claude' ? `claude/${path}` : path)

const editors = []
let filesEditor = null

/** Asks before dropping unsaved changes ; true when the editor may go. */
async function leaveEditor(editor) {
  if (!editor.dirty()) return true
  return confirmBox(`Quitter ${editor.path.split('/').pop()} sans enregistrer ?`, 'Tes modifications non enregistrées seront perdues.', 'Quitter sans enregistrer')
}

/**
 * A plain <textarea> editor on the file `path` of /work (or of Claude's
 * home, `root` 'claude') : « Enregistrer » or Ctrl/Cmd+S, an unsaved mark,
 * and a conflict bar when the file changed elsewhere since it was opened
 * (Recharger / Écraser).
 * { node, path, root, dirty(), save(force), load() } ; `onDirty(on)` hears it turn unsaved or saved.
 */
export function textEditor(path, root = 'work', onDirty = null) {
  const node = el('div', 'editor')
  const head = el('div', 'editor-head')
  const mark = el('span', 'editor-dirty', 'Non enregistré')
  mark.hidden = true
  head.append(el('span', 'editor-path', shownPath(path, root)), mark)
  const conflict = el('div', 'editor-conflict')
  conflict.setAttribute('role', 'alert')
  conflict.hidden = true
  const reload = el('button', '', 'Recharger')
  const overwrite = el('button', 'danger', 'Écraser')
  reload.type = overwrite.type = 'button'
  conflict.append(el('span', '', 'Modifié ailleurs depuis l\'ouverture — recharger (tes modifications sont perdues) ou écraser (la version d\'ailleurs est perdue) ?'), reload, overwrite)
  const area = el('textarea', 'editor-text')
  area.spellcheck = false
  area.setAttribute('aria-label', `Contenu de ${shownPath(path, root)}`)
  area.disabled = true
  const foot = el('div', 'editor-foot')
  const status = el('span', 'editor-state muted small', 'Chargement…')
  const save = el('button', 'primary', 'Enregistrer')
  save.type = 'button'
  foot.append(el('span', 'muted small', hintFor(path, root)), el('span', 'spacer'), status, save)
  node.append(head, conflict, area, foot)

  let saved = ''
  let mtime = null
  const dirty = () => !area.disabled && area.value !== saved
  let was = false
  const refresh = () => {
    const d = dirty()
    mark.hidden = !d
    save.disabled = area.disabled || !d
    if (d !== was) onDirty?.((was = d))
  }

  async function load() {
    conflict.hidden = true
    area.disabled = true
    status.textContent = 'Chargement…'
    try {
      const res = await fetch(`/api/files/text?path=${encodeURIComponent(path)}${rootParam(root)}`)
      const body = await res.json()
      if (!res.ok) throw new Error(body.message || body.error)
      saved = area.value = body.text
      mtime = body.mtime
      area.disabled = false
      status.textContent = ''
    } catch (e) {
      status.textContent = `Lecture impossible (${e.message || 'erreur réseau'}).`
    }
    refresh()
  }

  /** Saves ; resolves true when the file on disk now holds the text. */
  async function write(force) {
    if (area.disabled) return false
    const text = area.value
    save.disabled = true
    status.textContent = 'Enregistrement…'
    const q = `path=${encodeURIComponent(path)}${mtime === null ? '' : `&mtime=${mtime}`}${force ? '&force=1' : ''}${rootParam(root)}`
    try {
      const res = await fetch(`/api/files/text?${q}`, { method: 'PUT', headers: { 'content-type': 'text/plain; charset=utf-8' }, body: text })
      const body = await res.json().catch(() => ({}))
      if (res.status === 409) {
        conflict.hidden = false
        status.textContent = ''
        refresh()
        return false
      }
      if (!res.ok) throw new Error(body.message || body.error || `HTTP ${res.status}`)
      saved = text
      mtime = body.mtime
      conflict.hidden = true
      status.textContent = `Enregistré à ${new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`
      refresh()
      return true
    } catch (e) {
      status.textContent = `Pas enregistré : ${e.message || 'erreur réseau'}.`
    }
    refresh()
    return false
  }

  area.addEventListener('input', refresh)
  node.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 's') {
      e.preventDefault()
      write(false)
    }
  })
  save.addEventListener('click', () => write(false))
  reload.addEventListener('click', load)
  overwrite.addEventListener('click', () => write(true))
  const editor = { node, path, root, dirty, save: write, load }
  for (let i = editors.length - 1; i >= 0; i--) if (!live(editors[i])) editors.splice(i, 1)
  editors.push(editor)
  load()
  return editor
}

/** An editor still open : on screen, or kept by a tab another one hides. */
function live(ed) {
  if (ed.node.isConnected) return true
  for (const id in tabEditors) if (tabEditors[id] === ed) return true
  for (const id in held) if (held[id].editor === ed) return true
  return false
}

// Leaving the studio with unsaved text (in any tab) : the browser's own warning.
window.addEventListener('beforeunload', e => {
  for (const ed of editors) {
    if (!live(ed) || !ed.dirty()) continue
    e.preventDefault()
    e.returnValue = ''
    return
  }
})

const editorSection = document.querySelector('[data-panel="editor"]')
const editorEmpty = $('editor-empty')
/** Each editor tab's editor : tab id → textEditor(). */
const tabEditors = {}

/** An editor tab on `path` (a project's « CLAUDE.md », the chat band's link, « Tes consignes », a chip) ; the file's tab when it has one. */
export function editInPanel(path, root = 'work') {
  openKind('editor', { key: `${root}:${path}`, title: path.split('/').pop(), state: { path, root } })
}
document.addEventListener('anim:edit', e => editInPanel(e.detail.path, e.detail.root))

/** « Fermer sans enregistrer ? » : resolves 'save', 'discard' or null (Annuler, Escape). */
export function closeBox(name) {
  const dialog = el('dialog', 'confirm-dialog')
  const save = el('button', 'primary', 'Enregistrer')
  const discard = el('button', 'danger', 'Fermer sans enregistrer')
  const cancel = el('button', '', 'Annuler')
  save.type = discard.type = cancel.type = 'button'
  const row = el('div', 'row')
  row.append(cancel, discard, save)
  dialog.append(el('h2', '', 'Fermer sans enregistrer ?'), el('p', 'muted', `Tes modifications de ${name} ne sont pas enregistrées.`), row)
  document.body.append(dialog)
  return new Promise(resolve => {
    let answer = null
    const pick = value => () => {
      answer = value
      dialog.close()
    }
    save.addEventListener('click', pick('save'))
    discard.addEventListener('click', pick('discard'))
    cancel.addEventListener('click', pick(null))
    dialog.addEventListener('close', () => {
      dialog.remove()
      resolve(answer)
    })
    dialog.showModal()
    save.focus()
  })
}

/** The editor tab on screen closes : asks first when unsaved (tabs.js runs the question below). */
export async function closeEditor() {
  const tab = activeTab()
  return tab?.kind === 'editor' ? closeTab(tab.id) : false
}

// An editor tab's × with unsaved text : « Fermer sans enregistrer ? ».
onBeforeClose('editor', async tab => {
  const ed = tabEditors[tab.id]
  if (!ed?.dirty()) return true
  const choice = await closeBox(ed.path.split('/').pop())
  if (!choice) return false
  return choice === 'save' ? ed.save(false) : true
})

$('files-zip').addEventListener('click', async () => {
  const q = `dir=${encodeURIComponent(work.cwd)}`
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
  const dir = work.cwd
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
    if (dir === work.cwd && work.names[file.name]) {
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
  if (dir === work.cwd) openDir(work.cwd)
}

// « Joindre », « + Ajouter des fichiers », « Envoyer des fichiers » : labels
// around a hidden file input. Reachable with Tab, opened with Enter or Space,
// like the buttons they look like.
for (const input of document.querySelectorAll('label.button > input[type="file"]')) {
  const label = input.parentElement
  label.tabIndex = 0
  label.setAttribute('role', 'button')
  label.addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return
    e.preventDefault()
    input.click()
  })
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

showHidden.addEventListener('change', () => openDir(work.cwd))
// « Claude » is folded : listed the first time it opens.
$('root-claude').addEventListener('toggle', e => e.target.open && openDir(ROOTS.claude.cwd, ROOTS.claude))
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
  insertAtCaret(mentionText(e.detail.path))
  composerText.focus()
})

// A chip of the chat (mentions.js) on a file or folder with no view of its own : a Fichiers tab at that place.
document.addEventListener('anim:files', e => {
  const { path, kind } = e.detail
  const p = { root: 'work', path: path.replace(/\/+$/, ''), kind: kind === 'dir' ? 'dir' : 'file' }
  openKind('files', { title: titleOf(p), state: { place: p } })
})

/** Shows place `to` in the Fichiers view : that folder, or that file beside its folder. */
async function navigate(to) {
  const root = ROOTS[to.root] || work
  const path = to.path || ''
  const file = to.kind === 'file'
  const slash = path.lastIndexOf('/')
  const dir = file ? (slash < 0 ? '' : path.slice(0, slash)) : path
  follow({ root: root.name, path, kind: file ? 'file' : 'dir' })
  root.cwd = dir
  if (root === ROOTS.claude) $('root-claude').open = true
  const entries = await openDir(dir, root)
  const name = path.slice(slash + 1)
  const entry = file && entries?.find(e => e.name === name)
  if (entry) await preview(path, entry, root.name)
  // Gone since : its folder is the place.
  else if (file && entries) follow({ root: root.name, path: dir, kind: 'dir' })
}

/** Fichiers at `to` (router.js : Back, a reload, a link) : the Fichiers tab used last (else a new one) goes there. */
export async function showPlace(to) {
  showKind('files')
  await navigate(to)
}

/** The file open in the editor tab on screen, for the URL (router.js) ; null when none. */
export function editorPlace() {
  const tab = activeTab()
  return tab?.kind === 'editor' ? { root: tab.state.root, path: tab.state.path } : null
}

// ── each Fichiers tab its own place ──

const previewBox = $('files-preview')
const hint = [...previewBox.childNodes]
/** Each Fichiers tab not on screen : what its view held — tab id → { nodes, editor, scroll }. */
const held = {}
// The Fichiers tab on screen.
let filesTab = null

document.addEventListener('anim:tab-leave', e => {
  const { tab } = e.detail
  if (tab.kind !== 'files' || filesTab !== tab.id) return
  held[tab.id] = { nodes: [...previewBox.childNodes], editor: filesEditor, scroll: { roots: panel.querySelector('.files-roots').scrollTop, preview: previewBox.scrollTop } }
  tab.state.cwd = { work: work.cwd, claude: ROOTS.claude.cwd }
  tab.state.claudeOpen = $('root-claude').open
  filesTab = null
})

document.addEventListener('anim:tab', async e => {
  const { tab } = e.detail
  if (tab.kind === 'editor') {
    tabEditors[tab.id] ||= textEditor(tab.state.path, tab.state.root, on => setDirty(tab.id, on))
    editorSection.replaceChildren(tabEditors[tab.id].node)
    return
  }
  if (tab.kind !== 'files') return
  const to = tab.state.place || { root: 'work', path: '', kind: 'dir' }
  const h = held[tab.id]
  delete held[tab.id]
  // Already on screen (a step back within this tab) or new : go to its place.
  if (filesTab === tab.id || !h || JSON.stringify(to) !== JSON.stringify(place)) {
    if (filesTab !== tab.id) {
      filesEditor = null
      previewBox.replaceChildren(...hint)
    }
    filesTab = tab.id
    return navigate(to)
  }
  // Back as it was left : its place, its file, its editor's text, its scroll.
  filesTab = tab.id
  place = to
  filesEditor = h.editor
  previewBox.replaceChildren(...h.nodes)
  const cwd = tab.state.cwd || {}
  work.cwd = cwd.work ?? ''
  ROOTS.claude.cwd = cwd.claude ?? ''
  $('root-claude').open = !!tab.state.claudeOpen
  await Promise.all([openDir(work.cwd), $('root-claude').open && openDir(ROOTS.claude.cwd, ROOTS.claude)])
  panel.querySelector('.files-roots').scrollTop = h.scroll.roots
  previewBox.scrollTop = h.scroll.preview
})

document.addEventListener('anim:tab-close', e => {
  const { tab } = e.detail
  delete held[tab.id]
  if (tabEditors[tab.id]?.node.isConnected) editorSection.replaceChildren(editorEmpty)
  delete tabEditors[tab.id]
  if (filesTab === tab.id) filesTab = null
})

// A Fichiers tab's × with a file being edited, unsaved : asked first.
onBeforeClose('files', async tab => {
  const ed = filesTab === tab.id ? filesEditor : held[tab.id]?.editor
  return ed ? leaveEditor(ed) : true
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
    insertAtCaret(mentionText(e.dataTransfer.getData(MENTION_TYPE)))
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
