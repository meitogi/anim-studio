// Projects in the page : the sessions rail grouped by project (folding per
// project, remembered ; « Sans projet » last), « + Nouveau projet », each
// project's « + » (a new session in it), « CLAUDE.md » (Fichiers' editor, in
// the panel) and its menu (Renommer, Supprimer, with or without its
// sessions), each session's menu (« Déplacer vers… », Supprimer), the rail's
// « Sélectionner » (checkboxes, Maj+clic for a range, a box per project, the
// bar at the bottom deleting them), the band above the chat naming the open session's project, the
// « Ajouter au projet… » menu of a gallery card, and the « Uniquement du
// projet en cours » boxes of Galerie, Pages and Vidéos, and their search
// fields (beside each box ; not remembered across reloads). Each session
// row is marked « en cours » (with its seconds) or « attend ta réponse » from
// the server's status, and a row a new message moves slides to its place.
// Stored by server/projects.mjs in /work/projects/<nom>/project.json.

import { confirmBox } from './confirm.js'
import { newSession, resumeSession } from './app.js'

const $ = id => document.getElementById(id)
const FOLD_KEY = 'anim-studio.projectsFolded'
const ONLY_KEY = 'anim-studio.onlyProject.'
const NONE = '-'

function el(tag, cls, text) {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (text !== undefined) e.textContent = text
  return e
}

function button(cls, text, title) {
  const b = el('button', cls, text)
  b.type = 'button'
  if (title) {
    b.title = title
    b.setAttribute('aria-label', title)
  }
  return b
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

const whenFr = ms => new Date(ms).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

/**
 * What the rail and the filters know : the last lists fetched, the open
 * session and its project ; in selection mode, the ticked ids ({ id: true })
 * and the last one clicked (Maj+clic's start).
 */
const state = { sessions: [], projects: [], session: null, project: null, selecting: false, selected: {}, anchor: null, live: {} }

const projectNamed = nom => state.projects.find(p => p.nom === nom) || null
export const currentProject = () => projectNamed(state.project)

async function call(path, method, body) {
  const init = { method }
  if (body !== undefined) {
    init.headers = { 'content-type': 'application/json' }
    init.body = JSON.stringify(body)
  }
  const res = await fetch(path, init)
  let answer = {}
  try {
    answer = await res.json()
  } catch {}
  if (!res.ok) throw Object.assign(new Error(answer.message || `HTTP ${res.status}`), { status: res.status })
  return answer
}

const itemPath = (nom, kind, item) => `/api/projects/${encodeURIComponent(nom)}${kind ? `/${kind}/${encodeURIComponent(item)}` : ''}`

/** Fetches the projects again and redraws what shows them. */
export async function refreshProjects() {
  try {
    const res = await fetch('/api/projects')
    if (res.ok) state.projects = await res.json()
  } catch {}
  render()
}

// ── in-page dialogs and menus ──────────────────────────────────────────────

/** A title asked in a <dialog> ; resolves to the trimmed text, or null on Annuler. */
export function askTitle(heading, value = '', ok = 'Créer') {
  const dialog = el('dialog', 'confirm-dialog project-dialog')
  const form = el('form')
  const input = el('input')
  input.value = value
  input.maxLength = 120
  input.required = true
  input.placeholder = 'Nitrites (YouTube)'
  input.setAttribute('aria-label', 'Titre du projet')
  const yes = el('button', 'primary', ok)
  yes.type = 'submit'
  const no = button('', 'Annuler')
  const row = el('div', 'row')
  row.append(no, yes)
  const label = el('label', 'project-dialog-label', 'Titre')
  label.append(input)
  form.append(el('h2', '', heading), label, el('p', 'muted small', 'Un dossier projects/<nom>/ est créé, avec un CLAUDE.md à remplir.'), row)
  dialog.append(form)
  document.body.append(dialog)
  return new Promise(resolve => {
    let answer = null
    form.addEventListener('submit', e => {
      e.preventDefault()
      if (!input.value.trim()) return
      answer = input.value.trim()
      dialog.close()
    })
    no.addEventListener('click', () => dialog.close())
    dialog.addEventListener('close', () => {
      dialog.remove()
      resolve(answer)
    })
    dialog.showModal()
    input.focus()
  })
}

/** A message with one « OK » (a refusal the person must read). */
export function notice(title, detail) {
  const dialog = el('dialog', 'confirm-dialog project-notice')
  dialog.setAttribute('role', 'alertdialog')
  const ok = button('primary', 'OK')
  const row = el('div', 'row')
  row.append(ok)
  dialog.append(el('h2', '', title), el('p', '', detail), row)
  document.body.append(dialog)
  return new Promise(resolve => {
    ok.addEventListener('click', () => dialog.close())
    dialog.addEventListener('close', () => {
      dialog.remove()
      resolve()
    })
    dialog.showModal()
    ok.focus()
  })
}

let openMenu = null

function closeMenu() {
  if (!openMenu) return
  openMenu.anchor.setAttribute('aria-expanded', 'false')
  openMenu.node.remove()
  openMenu = null
}

/**
 * A small menu under `anchor` : items { label, action, checked, disabled,
 * heading }. Closes on a choice, Escape, or a click elsewhere.
 */
export function menu(anchor, items) {
  const again = openMenu?.anchor === anchor
  closeMenu()
  if (again) return null
  const node = el('div', 'proj-menu')
  node.setAttribute('role', 'menu')
  for (const item of items) {
    if (item.separator) {
      node.append(el('hr', 'proj-menu-sep'))
      continue
    }
    if (item.heading) {
      node.append(el('div', 'proj-menu-heading', item.heading))
      continue
    }
    const b = button('', item.label)
    b.setAttribute('role', item.checked === undefined ? 'menuitem' : 'menuitemcheckbox')
    if (item.checked !== undefined) b.setAttribute('aria-checked', String(item.checked))
    b.disabled = item.disabled === true
    b.addEventListener('click', () => {
      closeMenu()
      item.action?.()
    })
    node.append(b)
  }
  document.body.append(node)
  const r = anchor.getBoundingClientRect()
  const w = node.offsetWidth
  node.style.left = `${Math.max(8, Math.min(r.left, innerWidth - w - 8))}px`
  node.style.top = `${Math.min(r.bottom + 4, innerHeight - node.offsetHeight - 8)}px`
  anchor.setAttribute('aria-expanded', 'true')
  openMenu = { node, anchor }
  node.querySelector('button:not(:disabled)')?.focus()
  return node
}

document.addEventListener('pointerdown', e => {
  if (openMenu && !openMenu.node.contains(e.target) && !openMenu.anchor.contains(e.target)) closeMenu()
})
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return
  if (openMenu) {
    const anchor = openMenu.anchor
    closeMenu()
    anchor.focus()
  } else if (state.selecting && !document.querySelector('dialog[open]')) {
    setSelecting(false)
    $('rail-select').focus()
  }
})

// ── the rail ──────────────────────────────────────────────────────────────

/**
 * The folded rail's two letters for a session : the first letters of its
 * first two words (« Crée l'animation » → CL), or of its only word. A pair
 * already taken in `used` gets the first letter and a number instead.
 */
export function railLabel(title, used) {
  const words = title.split(/[^\p{L}\p{N}]+/u).filter(Boolean)
  let label = (words.length > 1 ? words[0][0] + words[1][0] : (words[0] || '?').slice(0, 2)).toUpperCase()
  for (let n = 2; used[label]; n++) label = `${label[0]}${n}`
  used[label] = true
  return label
}

function folded() {
  try {
    return JSON.parse(store.get(FOLD_KEY)) || {}
  } catch {
    return {}
  }
}

function setFolded(key, value) {
  const all = folded()
  if (value) all[key] = true
  else delete all[key]
  store.set(FOLD_KEY, JSON.stringify(all))
}

/** Opens a project's CLAUDE.md in the panel's editor (files.js, layout.js). */
export function editClaudeMd(nom) {
  document.dispatchEvent(new CustomEvent('anim:edit', { detail: { path: `projects/${nom}/CLAUDE.md` } }))
}

function sessionMenu(anchor, s, from) {
  const items = [{ heading: 'Déplacer vers…' }]
  for (const p of state.projects) items.push({ label: p.title, checked: p.nom === from, action: () => p.nom !== from && moveSession(s.id, p.nom, from) })
  items.push({ label: 'Sans projet', checked: from === null, action: () => from !== null && moveSession(s.id, null, from) })
  items.push({ separator: true }, { label: 'Supprimer…', action: () => deleteSession(s) })
  menu(anchor, items)
}

// ── deleting sessions : one, the ticked ones, a project's ─────────────────

const titleOf = s => s.title || 'Sans titre'

/** Sessions `ids` are deleted : out of the rail and the selection. */
function forgetSessions(ids) {
  const gone = {}
  for (const id of ids) gone[id] = true
  state.sessions = state.sessions.filter(s => !gone[s.id])
  for (const id of ids) delete state.selected[id]
  refreshProjects()
}

/** The refusals of a deletion, one line each. */
function refusals(refused) {
  const byId = {}
  for (const s of state.sessions) byId[s.id] = s
  return refused.map(r => `« ${byId[r.id] ? titleOf(byId[r.id]) : r.id} » : ${r.reason}`).join('\n')
}

async function deleteSession(s) {
  const title = titleOf(s)
  if (!(await confirmBox(`Supprimer la session « ${title} » ?`, 'Son historique sera effacé, c\'est définitif. Les animations, pages et plans restent.'))) return
  try {
    await call(`/api/sessions/${encodeURIComponent(s.id)}`, 'DELETE')
  } catch (e) {
    return notice(`« ${title} » n'est pas supprimée`, e.message)
  }
  forgetSessions([s.id])
}

/** The ticked sessions, newest first. */
const selectedIds = () => state.sessions.filter(s => state.selected[s.id]).map(s => s.id)

async function deleteSelected() {
  const ids = selectedIds()
  const n = ids.length
  if (!n) return
  const names = []
  for (const s of state.sessions) if (state.selected[s.id] && names.length < 3) names.push(`« ${titleOf(s)} »`)
  const rest = n - names.length
  const more = rest ? ` et ${rest} autre${rest > 1 ? 's' : ''}` : ''
  const title = n > 1 ? `Supprimer ${n} sessions ?` : 'Supprimer 1 session ?'
  if (!(await confirmBox(title, `${names.join(', ')}${more}. ${n > 1 ? 'Leur' : 'Son'} historique sera effacé, c'est définitif. Les animations, pages et plans restent.`))) return
  let out
  try {
    out = await call('/api/sessions/delete', 'POST', { ids })
  } catch (e) {
    return notice('Rien n\'a été supprimé', e.message)
  }
  const lines = refusals(out.refused)
  forgetSessions(out.deleted)
  setSelecting(false)
  if (lines) notice(`${out.refused.length} session${out.refused.length > 1 ? 's' : ''} gardée${out.refused.length > 1 ? 's' : ''}`, lines)
}

/** Turns selection mode on or off ; off forgets the ticks. */
function setSelecting(on) {
  state.selecting = on
  state.selected = {}
  state.anchor = null
  renderRail()
}

/** The session rows shown (not in a folded project), in order. */
const shownIds = () => [...$('session-list').querySelectorAll('.session-open')].filter(b => !b.closest('[hidden]')).map(b => b.dataset.id)

function tick(ids, on) {
  for (const id of ids) {
    if (on) state.selected[id] = true
    else delete state.selected[id]
  }
}

/** Ticks (or unticks) `id` ; with Maj, every shown row from the last one clicked to it. */
function pick(id, on, range) {
  const ids = shownIds()
  const from = range && state.anchor ? ids.indexOf(state.anchor) : -1
  const to = ids.indexOf(id)
  tick(from !== -1 && to !== -1 ? ids.slice(Math.min(from, to), Math.max(from, to) + 1) : [id], on)
  state.anchor = id
  syncSelection()
}

/** The boxes and the bar from state.selected, in place (the focus stays where it is). */
function syncSelection() {
  const list = $('session-list')
  for (const box of list.querySelectorAll('.session-check')) box.checked = !!state.selected[box.dataset.id]
  for (const box of list.querySelectorAll('.group-check')) {
    const boxes = box.closest('.project').querySelectorAll('.session-check')
    let ticked = 0
    for (const b of boxes) if (b.checked) ticked++
    box.checked = ticked > 0 && ticked === boxes.length
    box.indeterminate = ticked > 0 && ticked < boxes.length
  }
  const n = selectedIds().length
  $('select-bar').hidden = !state.selecting
  $('select-count').textContent = `${n} sélectionnée${n > 1 ? 's' : ''}`
  $('select-delete').disabled = n === 0
  const toggle = $('rail-select')
  toggle.setAttribute('aria-pressed', String(state.selecting))
  toggle.textContent = state.selecting ? 'Terminer' : 'Sélectionner'
}

$('rail-select').addEventListener('click', () => setSelecting(!state.selecting))
$('select-cancel').addEventListener('click', () => setSelecting(false))
$('select-delete').addEventListener('click', deleteSelected)

export async function moveSession(id, to, from) {
  try {
    if (to) await call(itemPath(to, 'sessions', id), 'PUT')
    else await call(itemPath(from, 'sessions', id), 'DELETE')
  } catch (e) {
    return notice('La session n\'a pas été déplacée', e.message)
  }
  await refreshProjects()
}

function sessionItem(s, from, used) {
  const li = el('li', 'session')
  li.dataset.id = s.id
  const b = button('session-open')
  b.dataset.id = s.id
  b.setAttribute('aria-current', String(s.id === state.session))
  const title = s.title || 'Sans titre'
  b.title = title
  b.append(el('span', 'initial', railLabel(title, used)), el('span', 'title', title), el('span', 'when', whenFr(s.lastModified)))
  b.addEventListener('click', e => {
    if (state.selecting) pick(s.id, !state.selected[s.id], e.shiftKey)
    else if (s.id !== state.session) resumeSession(s.id)
  })
  if (state.selecting) {
    const box = el('input', 'session-check')
    box.type = 'checkbox'
    box.dataset.id = s.id
    box.setAttribute('aria-label', `Sélectionner « ${title} »`)
    box.addEventListener('click', e => pick(s.id, box.checked, e.shiftKey))
    li.append(box)
  }
  const move = button('session-move', '⋯', `Déplacer ou supprimer « ${title} »`)
  move.setAttribute('aria-haspopup', 'menu')
  move.setAttribute('aria-expanded', 'false')
  move.addEventListener('click', () => sessionMenu(move, s, from))
  li.append(b, move)
  return li
}

function projectMenu(anchor, p) {
  menu(anchor, [
    { label: 'Renommer…', action: () => renameProject(p) },
    { label: 'Supprimer…', action: () => deleteProject(p) },
  ])
}

async function renameProject(p) {
  const title = await askTitle('Renommer le projet', p.title, 'Renommer')
  if (!title || title === p.title) return
  try {
    await call(itemPath(p.nom), 'PATCH', { title })
  } catch (e) {
    return notice('Le projet n\'a pas été renommé', e.message)
  }
  refreshProjects()
}

async function deleteProject(p) {
  const n = p.sessions.length
  const s = n > 1 ? 's' : ''
  const sessions = n ? ` Ses ${n} session${s} passe${n > 1 ? 'nt' : ''} dans « Sans projet », sauf si tu coches la case.` : ''
  const answer = await confirmBox(`Supprimer le projet « ${p.title} » ?`, `Le dossier projects/${p.nom}/ sera effacé, c'est définitif.${sessions} Les animations, pages et plans restent.`, 'Supprimer', n ? `Supprimer aussi ${n > 1 ? `ses ${n} sessions` : 'sa session'} (historique effacé)` : '')
  if (!answer) return
  const withSessions = answer.checked === true
  try {
    await call(`${itemPath(p.nom)}${withSessions ? '?sessions=1' : ''}`, 'DELETE')
  } catch (e) {
    await notice(`« ${p.title} » n'est pas supprimé`, e.message)
    // Some of its sessions may be gone already : the list is read again.
    if (withSessions) {
      try {
        setSessions(await call('/api/sessions', 'GET'))
      } catch {}
      return refreshProjects()
    }
  }
  if (withSessions) forgetSessions(p.sessions)
  else refreshProjects()
}

export async function createProject() {
  const title = await askTitle('Nouveau projet')
  if (!title) return
  try {
    const p = await call('/api/projects', 'POST', { title })
    setFolded(p.nom, false)
  } catch (e) {
    return notice('Le projet n\'a pas été créé', e.message)
  }
  refreshProjects()
}

function group(key, title, sessions, used, p) {
  const isFolded = folded()[key] === true
  const li = el('li', `project${p ? '' : ' no-project'}`)
  li.dataset.nom = key
  li.dataset.folded = String(isFolded)
  const row = el('div', 'project-row')
  const fold = button('project-fold')
  fold.setAttribute('aria-expanded', String(!isFolded))
  fold.title = title
  fold.append(el('span', 'caret', isFolded ? '▸' : '▾'), el('span', 'project-title', title))
  fold.addEventListener('click', () => {
    setFolded(key, !isFolded)
    render()
  })
  if (state.selecting && sessions.length) {
    const box = el('input', 'group-check')
    box.type = 'checkbox'
    box.setAttribute('aria-label', `Sélectionner toutes les sessions de « ${title} »`)
    box.addEventListener('click', () => {
      tick(sessions.map(s => s.id), box.checked)
      syncSelection()
    })
    row.append(box)
  }
  row.append(fold)
  if (p) {
    const claude = button('project-claude', 'CLAUDE.md', `Ouvrir le CLAUDE.md de « ${p.title} »`)
    claude.addEventListener('click', () => editClaudeMd(p.nom))
    const plus = button('project-new', '+', `Nouvelle session dans « ${p.title} »`)
    plus.addEventListener('click', () => newSession(p.nom))
    const more = button('project-more', '⋯', `Renommer ou supprimer « ${p.title} »`)
    more.setAttribute('aria-haspopup', 'menu')
    more.setAttribute('aria-expanded', 'false')
    more.addEventListener('click', () => projectMenu(more, p))
    // Shown over the end of the row on hover or focus only : the name keeps the whole width otherwise.
    const actions = el('span', 'project-actions')
    actions.append(claude, plus, more)
    row.append(actions)
  }
  li.append(row)
  const ul = el('ul', 'project-sessions')
  ul.hidden = isFolded
  for (const s of sessions) ul.append(sessionItem(s, p ? p.nom : null, used))
  if (!sessions.length) ul.append(el('li', 'empty', p ? 'Aucune session. « + » en ouvre une ici.' : 'Aucune session.'))
  li.append(ul)
  return li
}

/** Draws #session-list : one group per project, then « Sans projet » ; a flat list while there is no project. */
function renderRail() {
  const ul = $('session-list')
  const before = {}
  for (const li of ul.querySelectorAll('li.session')) before[li.dataset.id] = li.getBoundingClientRect().top
  drawRail()
  slide(ul, before)
  markLive()
  syncSelection()
}

const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** FLIP : each row that changed place starts where it was and slides to where it is (none with reduced motion). */
function slide(ul, before) {
  if (reducedMotion()) return
  for (const li of ul.querySelectorAll('li.session')) {
    const was = before[li.dataset.id]
    if (was === undefined) continue
    const dy = was - li.getBoundingClientRect().top
    if (dy) li.animate?.([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 200, easing: 'ease-out' })
  }
}

// ── running sessions : « en cours » and « attend ta réponse » ────────────

/** « 42 s », « 3 min 05 s » : the working line's clock. */
const seconds = ms => {
  const s = Math.max(0, Math.floor(ms / 1000))
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`
}

/** Puts each row's mark in place from state.live ; the rest of the row is untouched. */
function markLive() {
  const now = Date.now()
  for (const b of $('session-list').querySelectorAll('.session-open')) {
    const live = state.live[b.dataset.id]
    const kind = live?.waiting ? 'waiting' : live?.running ? 'running' : ''
    let mark = b.querySelector('.session-live')
    if (!kind) {
      mark?.remove()
      delete b.dataset.live
      continue
    }
    if (!mark || b.dataset.live !== kind) {
      mark?.remove()
      mark = el('span', 'session-live')
      if (kind === 'waiting') mark.append(el('span', 'session-wait', 'attend ta réponse'))
      else {
        const spin = el('span', 'working-mark')
        spin.setAttribute('aria-hidden', 'true')
        mark.append(spin, el('span', 'working-verb', 'en cours'), el('span', 'working-time'))
      }
      b.append(mark)
      b.dataset.live = kind
    }
    const time = mark.querySelector('.working-time')
    if (time) time.textContent = seconds(now - live.since)
  }
}

let liveTimer = 0
/**
 * app.js : the server's status — every live session's id, running, since
 * (server ms) and waiting. `offset` : this page's clock minus the server's.
 */
export function setStatus(list, offset = 0) {
  const live = {}
  let running = false
  for (const s of list) {
    if (!s.id || !(s.running || s.waiting)) continue
    live[s.id] = { running: s.running, waiting: s.waiting, since: (s.since ?? Date.now() - offset) + offset }
    if (s.running) running = true
  }
  state.live = live
  markLive()
  clearInterval(liveTimer)
  if (running) liveTimer = setInterval(markLive, 1000)
}

function drawRail() {
  const ul = $('session-list')
  const used = {}
  const owner = {}
  for (const p of state.projects) for (const id of p.sessions) owner[id] ??= p.nom
  if (!state.projects.length) {
    ul.replaceChildren()
    if (!state.sessions.length) ul.append(el('li', 'empty', 'Aucune session pour l\'instant.'))
    for (const s of state.sessions) ul.append(sessionItem(s, null, used))
    return
  }
  const by = {}
  const loose = []
  for (const s of state.sessions) {
    const nom = owner[s.id]
    if (nom) (by[nom] ||= []).push(s)
    else loose.push(s)
  }
  const groups = []
  for (const p of state.projects) groups.push(group(p.nom, p.title, by[p.nom] || [], used, p))
  groups.push(group(NONE, 'Sans projet', loose, used, null))
  ul.replaceChildren(...groups)
}

/** app.js : the sessions list fetched again. */
export function setSessions(list) {
  state.sessions = list
  const kept = {}
  for (const s of list) if (state.selected[s.id]) kept[s.id] = true
  state.selected = kept
  render()
}

/** app.js : the open session and its project (from the server's state). */
export function setCurrent(sessionId, project) {
  const changed = state.project !== project
  state.session = sessionId
  state.project = project
  if (changed && project && !projectNamed(project)) return refreshProjects()
  render()
}

// ── the band above the chat ──────────────────────────────────────────────

function renderBand() {
  const p = currentProject()
  const band = $('project-band')
  band.hidden = !p
  if (!p) return
  const text = $('project-band-text')
  const strong = el('strong', '', p.title)
  text.replaceChildren('Projet ', strong, ` — Claude lit aussi projects/${p.nom}/CLAUDE.md`)
  band.title = `Les sessions de ce projet lisent aussi projects/${p.nom}/CLAUDE.md`
}

$('project-band-edit').addEventListener('click', () => state.project && editClaudeMd(state.project))
$('new-project').addEventListener('click', createProject)

// ── « Uniquement du projet en cours » and the search : Galerie, Pages, Vidéos ──

const text = node => node?.textContent || ''

/**
 * Per view : where its items are, the project.json array they belong to,
 * what the search reads of an item, and what an empty search result says.
 */
const VIEWS = {
  gallery: {
    list: () => $('gallery-list'),
    items: list => list.querySelectorAll(':scope > li[data-name]'),
    name: li => li.dataset.name,
    words: li => `${li.dataset.name} ${li.dataset.title || ''}`,
    kind: 'animations',
    none: 'Aucune animation ne correspond',
  },
  pages: {
    list: () => $('pages-list'),
    items: list => list.querySelectorAll(':scope > li'),
    name: li => li.querySelector('[data-page]')?.dataset.page,
    words: li => `${li.querySelector('[data-page]')?.dataset.page || ''} ${text(li.querySelector('.page-title'))}`,
    kind: 'pages',
    none: 'Aucune page ne correspond',
  },
  videos: {
    list: () => document.querySelector('[data-panel="videos"] .plans-list'),
    items: list => list.querySelectorAll(':scope > [data-topic]'),
    name: node => node.dataset.topic,
    words: node => [node.dataset.topic, text(node.querySelector('h3')), ...[...node.querySelectorAll('.plan-seq-title')].map(text)].join(' '),
    kind: 'plans',
    none: 'Aucun plan ne correspond',
  },
}

export const onlyProject = view => store.get(ONLY_KEY + view) === '1'

/** Lower case, accents dropped : « Échelle » and « echelle » are the same word. */
export const fold = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** What is typed in each view's search field (memory only). */
const searches = { gallery: '', pages: '', videos: '' }

/** True when every word of `query` is in `words` (both folded). */
export function matches(words, query) {
  const hay = fold(words)
  for (const term of fold(query).split(/\s+/)) if (term && !hay.includes(term)) return false
  return true
}

const MAGNIFIER = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>'

/** The search field put beside a view's project box (built here, once per box). */
function searchField(view) {
  const wrap = el('span', 'view-search')
  wrap.dataset.view = view
  const icon = el('span', 'view-search-icon')
  icon.innerHTML = MAGNIFIER
  const input = el('input')
  input.type = 'search'
  input.placeholder = 'Rechercher…'
  input.setAttribute('aria-label', { gallery: 'Rechercher une animation', pages: 'Rechercher une page', videos: 'Rechercher un plan ou une séquence' }[view])
  input.addEventListener('input', () => {
    searches[view] = input.value
    applyFilters()
  })
  input.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || !input.value) return
    e.preventDefault()
    e.stopPropagation()
    input.value = searches[view] = ''
    applyFilters()
  })
  wrap.append(icon, input)
  return wrap
}

/** The sentence under a list that shows nothing, with « Effacer » when the search is the cause. */
function emptyNote(list, view, sentence, withClear) {
  let note = list.nextElementSibling?.classList.contains('only-empty') ? list.nextElementSibling : null
  if (!sentence) return note?.remove()
  if (note?.dataset.sentence === sentence) return
  const next = el('p', 'only-empty muted', sentence)
  next.dataset.sentence = sentence
  if (withClear) {
    const clear = button('link', 'Effacer', 'Effacer la recherche')
    clear.addEventListener('click', () => {
      searches[view] = ''
      applyFilters()
      document.querySelector(`.view-search[data-view="${view}"] input`)?.focus()
    })
    next.append(' ', clear)
  }
  if (note) note.replaceWith(next)
  else list.after(next)
}

/**
 * Shows the project boxes when the open session is in a project ; hides the
 * items not in it where a box is ticked, and those the search does not find.
 */
export function applyFilters() {
  const p = currentProject()
  for (const box of document.querySelectorAll('.only-project[data-view]')) {
    const view = box.dataset.view
    box.hidden = !p
    box.querySelector('input').checked = onlyProject(view)
    let field = box.nextElementSibling?.classList.contains('view-search') ? box.nextElementSibling : null
    if (!field) {
      field = searchField(view)
      box.after(field)
    }
    const input = field.querySelector('input')
    if (input.value !== searches[view]) input.value = searches[view]
  }
  for (const view in VIEWS) {
    const v = VIEWS[view]
    const list = v.list()
    if (!list) continue
    const on = !!p && onlyProject(view)
    const names = on ? p[v.kind] : null
    const query = searches[view].trim()
    let shown = 0
    let total = 0
    for (const item of v.items(list)) {
      total++
      const mine = !on || names.includes(v.name(item))
      const keep = mine && (!query || matches(v.words(item), query))
      if (item.hidden === keep) item.hidden = !keep
      if (keep) shown++
    }
    if (shown || !total) emptyNote(list, view, '')
    else if (query) emptyNote(list, view, on ? `${v.none} dans « ${p.title} »` : v.none, true)
    else emptyNote(list, view, `Rien de « ${p.title} » ici pour l'instant : décoche « Uniquement du projet en cours » pour tout voir.`, false)
  }
}

document.addEventListener('change', e => {
  const box = e.target.closest?.('.only-project[data-view]')
  if (!box) return
  store.set(ONLY_KEY + box.dataset.view, e.target.checked ? '1' : '0')
  applyFilters()
})

// The lists are redrawn by their own modules : filtered again each time.
const OURS = { 'only-empty': true, 'view-search': true }
const watcher = new MutationObserver(records => {
  for (const r of records) {
    // Our own note and search field coming and going are not a redraw.
    let ours = true
    for (const list of [r.addedNodes, r.removedNodes]) for (const n of list) if (!(n.classList && (OURS[n.classList[0]] || n.closest?.('.view-search')))) ours = false
    if (ours) continue
    return applyFilters()
  }
})
for (const target of [$('gallery-list'), $('pages-list'), document.querySelector('[data-panel="videos"]')]) {
  if (target) watcher.observe(target, { childList: true, subtree: target.dataset.panel === 'videos' })
}

// ── a gallery card's « Ajouter au projet… » ──────────────────────────────

/** The menu of projects for item `name` of `kind` (animations, pages, plans) : ticked = in it. */
export function tagMenu(anchor, kind, name) {
  if (!state.projects.length) return menu(anchor, [{ heading: 'Aucun projet' }, { label: '+ Nouveau projet…', action: createProject }])
  const items = [{ heading: 'Projets de cette animation' }]
  for (const p of state.projects) {
    const tagged = p[kind].includes(name)
    items.push({
      label: tagged ? `Retirer de « ${p.title} »` : `Ajouter à « ${p.title} »`,
      checked: tagged,
      action: async () => {
        try {
          await call(itemPath(p.nom, kind, name), tagged ? 'DELETE' : 'PUT')
        } catch (e) {
          return notice('Pas modifié', e.message)
        }
        refreshProjects()
      },
    })
  }
  return menu(anchor, items)
}

function render() {
  renderRail()
  renderBand()
  applyFilters()
}

refreshProjects()
