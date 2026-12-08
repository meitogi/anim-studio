// Above the composer : the context gauge, the red « arrête-toi ici » warning
// from WARN_AT %, and the Activité strip (sub-agents and background tasks).
// app.js's receive() passes every server message on as `anim:server` ; the
// two actions go back through app.js as `anim:handoff` / `anim:compact`.

import { confirmBox } from './confirm.js'

/** From this share of the context window, the page asks to stop here. */
export const WARN_AT = 80

const $ = id => document.getElementById(id)
const STATE_FR = { running: 'en cours', done: 'terminé', failed: 'échoué' }

let busy = false
let rows = []
// Rows that ended fade once the turn is over ; the server drops them at the next turn.
let turnOver = false
let timer = null

function el(tag, cls, text) {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (text !== undefined) e.textContent = text
  return e
}

/** A system line in the chat, like app.js's own. */
function note(text) {
  const list = $('messages')
  const atBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 40
  list.append(el('div', 'msg system', text))
  if (atBottom) list.scrollTop = list.scrollHeight
}

const count = (n, one, many) => `${n} ${n > 1 ? many : one}`

function elapsed(row, now = Date.now()) {
  const s = Math.max(0, Math.round(((row.ended ?? now) - row.started) / 1000))
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')}`
}

/** « 2 agents en cours · 1 tâche », or what ended when nothing runs. */
function stripText(list) {
  let agents = 0
  let tasks = 0
  for (const r of list) {
    if (r.state !== 'running') continue
    if (r.kind === 'agent') agents++
    else tasks++
  }
  const parts = []
  if (agents) parts.push(`${count(agents, 'agent', 'agents')} en cours`)
  if (tasks) parts.push(count(tasks, 'tâche', 'tâches'))
  return parts.length ? parts.join(' · ') : `Activité : ${count(list.length, 'terminée', 'terminées')}`
}

function renderList() {
  const now = Date.now()
  const items = []
  for (const r of rows) {
    const li = el('li', 'activity-row')
    li.dataset.state = r.state
    li.classList.toggle('faded', turnOver && r.state !== 'running')
    const kind = r.kind === 'agent' ? `Agent${r.subagentType ? ` · ${r.subagentType}` : ''}` : 'Tâche de fond'
    const head = el('div', 'activity-head')
    head.append(el('span', 'activity-desc', r.description || kind), el('span', 'activity-state', STATE_FR[r.state] || r.state), el('span', 'activity-time', elapsed(r, now)))
    li.append(head, el('div', 'activity-kind', kind))
    if (r.lastStep) li.append(el('div', 'activity-step', r.lastStep))
    items.push(li)
  }
  $('activity-rows').replaceChildren(...items)
}

function render() {
  const box = $('activity')
  box.hidden = !rows.length
  if (!rows.length) openList(false)
  $('activity-strip-text').textContent = rows.length ? stripText(rows) : ''
  box.dataset.running = String(rows.some(r => r.state === 'running'))
  renderList()
  // Elapsed times tick while something runs.
  const running = box.dataset.running === 'true'
  if (running && !timer) timer = setInterval(() => $('activity-list').hidden || renderList(), 1000)
  if (!running && timer) {
    clearInterval(timer)
    timer = null
  }
}

function openList(open) {
  $('activity-list').hidden = !open
  $('activity-strip').setAttribute('aria-expanded', String(open))
}

function gauge(m) {
  const g = $('context-gauge')
  const danger = m.percent >= WARN_AT
  g.hidden = false
  g.textContent = `Contexte : ${m.percent} %`
  // Shown on hover and keyboard focus (activity.css, ::after) : what the
  // number means and what to do about it.
  const tip = `Mémoire de la conversation : ${m.used.toLocaleString('fr-FR')} tokens sur ${m.max.toLocaleString('fr-FR')}.\n`
    + 'Tout ce qui a été dit, lu et fait dans cette session y compte. Plus elle est pleine, plus Claude est lent et risque d\'oublier des détails du début.\n'
    + `À ${WARN_AT} % : passe à une nouvelle session (tes fichiers restent dans /work) ou fais résumer la conversation. Sinon Claude la résume tout seul quand elle est pleine.`
  g.dataset.tip = tip
  g.setAttribute('aria-label', `Contexte : ${m.percent} %. ${tip}`)
  g.classList.toggle('danger', danger)
  $('context-warning').hidden = !danger
}

// A click (or Enter / Space) pins the explanation with the real token counts ;
// a second click, Escape or a click elsewhere closes it.
function pinTip(open) {
  const g = $('context-gauge')
  g.classList.toggle('open', open)
  g.setAttribute('aria-expanded', String(open))
}
document.addEventListener('click', e => {
  const g = $('context-gauge')
  pinTip(g.contains(e.target) && !g.classList.contains('open'))
})
document.addEventListener('keydown', e => {
  const g = $('context-gauge')
  if (e.key === 'Escape') pinTip(false)
  else if ((e.key === 'Enter' || e.key === ' ') && e.target === g) {
    e.preventDefault()
    pinTip(!g.classList.contains('open'))
  }
})

function setBusy(value) {
  busy = value
  $('handoff').disabled = $('compact-now').disabled = busy
}

/** Every server message passes here first (app.js receive → `anim:server`). */
function activityReceive(m) {
  const type = m.type
  if (type === 'activity') {
    rows = m.rows
    render()
  } else if (type === 'context') gauge(m)
  else if (type === 'compacted') note('Conversation résumée pour continuer.')
  else if (type === 'state') setBusy(m.busy)
  else if (type === 'user') {
    turnOver = false
    render()
  } else if (type === 'result') {
    turnOver = true
    render()
  } else if (type === 'reset') {
    $('context-gauge').hidden = true
    $('context-warning').hidden = true
  }
}

document.addEventListener('anim:server', e => activityReceive(e.detail))
$('activity-strip').addEventListener('click', () => openList($('activity-list').hidden))
$('activity-close').addEventListener('click', () => openList(false))
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !$('activity-list').hidden) openList(false)
})

$('handoff').addEventListener('click', async () => {
  const ok = await confirmBox(
    'Passer à une nouvelle session ?',
    'Claude écrit un paragraphe sur ce qui est fait, les fichiers de /work et ce qu\'il reste ; une nouvelle session démarre avec ce paragraphe comme premier message.',
    'Nouvelle session',
  )
  if (!ok || busy) return
  note('Claude prépare le passage à une nouvelle session…')
  document.dispatchEvent(new Event('anim:handoff'))
})
$('compact-now').addEventListener('click', async () => {
  const ok = await confirmBox(
    'Résumer la conversation maintenant ?',
    'Claude remplace l\'historique par un résumé pour continuer dans cette session. Les détails des premiers échanges peuvent se perdre.',
    'Résumer',
  )
  if (!ok || busy) return
  note('Résumé de la conversation en cours…')
  document.dispatchEvent(new Event('anim:compact'))
})
