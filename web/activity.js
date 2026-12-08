// Above the composer : the context gauge, the red « arrête-toi ici » warning
// from WARN_AT %, and the Activité strip (sub-agents and background tasks).
// In the composer's action row, beside the gauge : the account's 5-hour and
// weekly limits and the prompt cache's timer, each an icon and a number whose
// words are in its bubble (hover, focus, click) and its aria-label.
// app.js's receive() passes every server message on as `anim:server` ; the
// two actions go back through app.js as `anim:handoff` / `anim:compact`.

import { confirmBox } from './confirm.js'

/** From this share of the context window, the page asks to stop here. */
export const WARN_AT = 80
/** From this share of a 5-hour or weekly window, its number turns orange. */
export const LIMIT_WARN_AT = 80
/** The cache's lifetime when the replies do not say it : the CLI asks for 1 h. */
export const CACHE_TTL_DEFAULT = 60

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

// Icons : Lucide (ISC licence, lucide.dev) — hourglass for 5 hours, calendar
// for the week, clock for the cache ; the context ring is drawn here.
const ICONS = {
  hourglass: '<path d="M5 22h14"/><path d="M5 2h14"/><path d="M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22"/><path d="M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2"/>',
  calendar: '<path d="M8 2v3"/><path d="M16 2v3"/><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
}
const SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'

function svg(markup) {
  const t = document.createElement('template')
  t.innerHTML = markup
  return t.content.firstChild
}

/** The context ring : a faint full circle, and an arc as long as the share used. */
function ring(percent) {
  const c = 2 * Math.PI * 9
  const arc = (Math.min(100, Math.max(0, percent)) * c) / 100
  return svg(`${SVG}<circle class="ring-track" cx="12" cy="12" r="9"/><circle class="ring-arc" cx="12" cy="12" r="9" stroke-dasharray="${arc.toFixed(2)} ${c.toFixed(2)}" transform="rotate(-90 12 12)"/></svg>`)
}

/** A chip's content : its icon and its number ; the words go to the bubble and the aria-label. */
function chip(id, icon, number, label, tip) {
  const g = $(id)
  g.hidden = false
  g.replaceChildren(icon, el('span', 'chip-num', number))
  g.dataset.tip = tip
  g.setAttribute('aria-label', `${label}. ${tip}`)
  return g
}

function gauge(m) {
  const danger = m.percent >= WARN_AT
  // Shown on hover and keyboard focus (activity.css, ::after) : what the
  // number means and what to do about it.
  const tip = `Mémoire de la conversation : ${m.used.toLocaleString('fr-FR')} tokens sur ${m.max.toLocaleString('fr-FR')}.\n`
    + 'Tout ce qui a été dit, lu et fait dans cette session y compte. Plus elle est pleine, plus Claude est lent et risque d\'oublier des détails du début.\n'
    + `À ${WARN_AT} % : passe à une nouvelle session (tes fichiers restent dans /work) ou fais résumer la conversation. Sinon Claude la résume tout seul quand elle est pleine.\n`
    + 'C\'est la mémoire de cette conversation-ci ; les limites 5 h et semaine, elles, sont celles de ton compte.'
  const g = chip('context-gauge', ring(m.percent), `${m.percent} %`, `Contexte : ${m.percent} %`, tip)
  g.classList.toggle('danger', danger)
  $('context-warning').hidden = !danger
}

// ── 5-hour and weekly limits (server : `limits`, the account's, not the session's) ──

const LIMIT_NAMES = { five_hour: '5 heures glissantes', seven_day: '7 jours', seven_day_opus: '7 jours, Opus', seven_day_sonnet: '7 jours, Sonnet' }
let limits = null

/** « à 15 h 20 », « demain à 9 h », « lundi à 9 h » : a reset time in local French. */
export function resetFr(ms, now = Date.now()) {
  const d = new Date(ms)
  const minutes = d.getMinutes()
  const time = `${d.getHours()} h${minutes ? ` ${String(minutes).padStart(2, '0')}` : ''}`
  const day = t => {
    const x = new Date(t)
    return Date.UTC(x.getFullYear(), x.getMonth(), x.getDate())
  }
  const days = Math.round((day(ms) - day(now)) / 86_400_000)
  if (days <= 0) return `à ${time}`
  if (days === 1) return `demain à ${time}`
  return `${d.toLocaleDateString('fr-FR', { weekday: 'long' })} à ${time}`
}

/** A window still current : once its reset time has passed, its number is unknown again. */
const live = (w, now) => w && !(w.resetsAt && w.resetsAt <= now)

function limitsTip(now) {
  const lines = ['Ton abonnement Claude (Pro, Max) limite l\'usage sur 5 heures glissantes et sur 7 jours ; tout ce que Claude fait ici compte, comme dans Claude Code ou claude.ai.']
  for (const key in LIMIT_NAMES) {
    const w = limits[key]
    if (!live(w, now)) continue
    const reset = w.resetsAt ? `, se réinitialise ${resetFr(w.resetsAt, now)}` : ''
    lines.push(`${LIMIT_NAMES[key]} : ${w.percent} % utilisés${w.status === 'rejected' ? ' (limite atteinte)' : ''}${reset}.`)
  }
  lines.push('Si une limite est atteinte : attends sa réinitialisation, rien n\'est perdu ; la conversation reprend là où elle en était.')
  if (limits.source !== 'usage') lines.push('Ces valeurs se mettent à jour après chaque réponse de Claude.')
  return lines.join('\n')
}

function renderLimits(now = Date.now()) {
  if (!limits) return
  const tip = limitsTip(now)
  for (const [id, key, icon, word] of [['limit-5h', 'five_hour', 'hourglass', '5 h'], ['limit-week', 'seven_day', 'calendar', 'Semaine']]) {
    const w = limits[key]
    if (!live(w, now)) {
      $(id).hidden = true
      continue
    }
    const g = chip(id, svg(`${SVG}${ICONS[icon]}</svg>`), `${w.percent} %`, `${word} : ${w.percent} %`, tip)
    const rejected = w.status === 'rejected'
    g.classList.toggle('danger', rejected)
    g.classList.toggle('warn', !rejected && w.percent >= LIMIT_WARN_AT)
  }
}

// ── the prompt cache's timer (server : `cache`, after each reply of this session) ──

let cacheAt = null
let cacheTtl = null

function renderCache(now = Date.now()) {
  const g = $('cache-chip')
  if (cacheAt === null) {
    g.hidden = true
    $('cache-resume').hidden = true
    return
  }
  const ttl = cacheTtl ?? CACHE_TTL_DEFAULT
  const minutes = Math.max(0, Math.floor((now - cacheAt) / 60_000))
  const expired = minutes >= ttl
  const tip = (expired ? `Cache expiré : plus de ${ttl} min sans réponse de Claude.\n` : `Dernière réponse de Claude il y a ${minutes} min.\n`)
    + `La conversation est gardée en cache pendant que tu travailles ; après ${ttl} min sans réponse, il expire et le prochain message relit toute la conversation : c'est plus lent et ça compte davantage dans les limites 5 h et semaine.\n`
    + (cacheTtl === null ? `(Durée du cache non indiquée par les réponses : ${CACHE_TTL_DEFAULT} min supposées.)\n` : '')
    + 'Une longue pause est un bon moment pour repartir sur une nouvelle session : « Reprendre en nouvelle session » la prépare sans relire l\'ancienne.'
  chip('cache-chip', svg(`${SVG}${ICONS.clock}</svg>`), `${minutes} min`, `Cache : ${minutes} min${expired ? ', expiré' : ''}`, tip).classList.toggle('danger', expired)
  $('cache-resume').hidden = !(expired || g.classList.contains('open'))
}

/** What the new session resumes : the last animation or plan card, else the session's title. */
function resumeWhat() {
  const cards = $('messages').querySelectorAll('.result-card')
  for (let i = cards.length - 1; i >= 0; i--) {
    const b = cards[i].querySelector('button[data-anim], button[data-plan]')
    if (!b) continue
    const title = cards[i].querySelector('.title').textContent
    const anim = b.dataset.anim
    return anim ? `${title} (animations/${anim}/)` : `${title} (videos/${b.dataset.plan}/PLAN.md)`
  }
  return document.querySelector('#session-list button[aria-current="true"] .title')?.textContent || 'la session précédente'
}

// The cheap way back after a long pause : the old session is not asked
// anything (its cache is gone, that would re-read it all). A new session, the
// composer pre-filled, not sent, the caret on the empty line below.
$('cache-resume').addEventListener('click', () => {
  const text = `Reprends : ${resumeWhat()}\n`
  $('new-session').click()
  const prompt = $('prompt')
  prompt.value = text
  prompt.focus()
  prompt.setSelectionRange(text.length, text.length)
})

// Minutes tick, and a window whose reset time passes is hidden.
setInterval(() => {
  const now = Date.now()
  renderCache(now)
  renderLimits(now)
}, 30_000)

// A click (or Enter / Space) pins a chip's explanation ; a second click,
// Escape or a click elsewhere closes it.
const CHIPS = ['context-gauge', 'limit-5h', 'limit-week', 'cache-chip']
function pinTip(target) {
  for (const id of CHIPS) {
    const g = $(id)
    const open = g === target && !g.classList.contains('open')
    g.classList.toggle('open', open)
    g.setAttribute('aria-expanded', String(open))
  }
  renderCache()
}
document.addEventListener('click', e => {
  if (e.target.closest?.('#cache-resume')) return
  pinTip(e.target.closest?.('.usage-chip'))
})
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') pinTip(null)
  else if ((e.key === 'Enter' || e.key === ' ') && e.target.classList?.contains('usage-chip')) {
    e.preventDefault()
    pinTip(e.target)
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
  else if (type === 'limits') {
    limits = m
    renderLimits()
  } else if (type === 'cache') {
    // The server's clock : the reply was `now - at` ago.
    cacheAt = Date.now() - (m.now - m.at)
    cacheTtl = m.ttl
    renderCache()
  }
  else if (type === 'compacted') note('Conversation résumée pour continuer.')
  else if (type === 'state') setBusy(m.busy)
  else if (type === 'user') {
    turnOver = false
    render()
  } else if (type === 'result') {
    turnOver = true
    render()
  } else if (type === 'reset' || type === 'history') {
    if (type === 'reset') {
      $('context-gauge').hidden = true
      $('context-warning').hidden = true
    }
    cacheAt = null
    renderCache()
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
