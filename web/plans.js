// « Vidéos » tab : the plans written by the planifier-video skill
// (work/videos/<topic>/PLAN.md, parsed by GET /api/plans). « Créer cette
// animation » hands a sequence's prompt to the chat through an
// `anim:prompt` event, which app.js turns into a new session. A sequence
// already created opens its animation beside the chat.

import { openAnimation } from './layout.js'
import { copyIcon } from './copy.js'

const panel = document.querySelector('[data-panel="videos"]')
const tab = document.querySelector('.tabs [data-tab="videos"]')

function el(tag, cls, text) {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (text !== undefined) e.textContent = text
  return e
}

function sequenceItem(seq) {
  const li = el('li', 'plan-seq')
  if (seq.done) li.classList.add('done')
  const head = el('div', 'plan-seq-head')
  head.append(el('span', 'plan-id', seq.id), el('span', 'plan-time', seq.timecode), el('span', 'plan-seq-title', seq.title))
  if (seq.done) head.append(el('span', 'plan-done', 'créée'))
  const prompt = el('details', 'plan-prompt')
  const box = el('div', 'copy-box')
  box.append(el('pre', null, seq.prompt), copyIcon(seq.prompt))
  prompt.append(el('summary', null, 'Voir le prompt'), box)
  const create = el('button', seq.done ? null : 'primary', 'Créer cette animation')
  create.type = 'button'
  create.addEventListener('click', () => {
    // The chat's Stop button is visible while Claude answers : a new session
    // now would cut that answer short.
    if (!document.getElementById('stop').hidden) {
      note.textContent = 'Claude est en train de répondre : attends la fin du tour (ou clique Stop), puis recommence.'
      return
    }
    note.textContent = ''
    document.dispatchEvent(new CustomEvent('anim:prompt', { detail: { text: seq.prompt } }))
  })
  const note = el('p', 'plan-note small')
  const actions = el('div', 'plan-actions')
  const name = seq.done && seq.folder && seq.folder.replace(/^animations\//, '')
  if (name) {
    const open = el('button', 'primary', 'Voir l\'animation ›')
    open.type = 'button'
    open.addEventListener('click', () => openAnimation(name))
    actions.append(open)
  }
  actions.append(create)
  li.append(head, actions, note, prompt)
  return li
}

function planCard(plan) {
  const card = el('article', 'plan card')
  card.dataset.topic = plan.topic
  const head = el('div', 'plan-head')
  head.append(el('h3', null, plan.title), el('code', 'muted small', `videos/${plan.topic}/PLAN.md`))
  card.append(head)
  if (plan.error) {
    card.classList.add('broken')
    card.append(el('p', 'plan-error', `Ce plan ne peut pas être lu : ${plan.error}`), el('p', 'muted small', 'Demande à Claude de le corriger (« corrige le format du plan … »).'))
    return card
  }
  const done = plan.sequences.filter(s => s.done).length
  card.append(el('p', 'muted small', `${plan.sequences.length} séquence${plan.sequences.length > 1 ? 's' : ''} · ${done} créée${done > 1 ? 's' : ''}`))
  const ul = el('ul', 'plan-seqs')
  for (const seq of plan.sequences) ul.append(sequenceItem(seq))
  card.append(ul)
  return card
}

let shown = null

/** Fetches the plans ; redraws only when they changed (keeps opened prompts open). */
async function refresh() {
  const bar = el('div', 'plans-bar')
  const again = el('button', null, 'Rafraîchir')
  again.type = 'button'
  again.addEventListener('click', () => {
    shown = null
    refresh()
  })
  // projects.js shows it when the open session is in a project, and filters.
  const only = el('label', 'only-project')
  only.dataset.view = 'videos'
  only.hidden = true
  const box = el('input')
  box.type = 'checkbox'
  only.append(box, ' Uniquement du projet en cours')
  bar.append(el('h2', null, 'Plans de vidéo'), only, again)
  let plans
  try {
    const res = await fetch('/api/plans')
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    plans = await res.json()
  } catch (e) {
    shown = null
    panel.replaceChildren(bar, el('p', 'plan-error', `Les plans n'ont pas pu être chargés (${e.message}).`))
    return
  }
  const text = JSON.stringify(plans)
  if (text === shown) return
  shown = text
  if (!plans.length) {
    panel.replaceChildren(bar, el('p', 'muted plans-empty', 'Aucun plan pour l\'instant. Écris dans le chat, par exemple : « Planifie une vidéo de 6 min sur les nitrites dans la charcuterie ». Claude te posera quelques questions à cliquer, puis le plan apparaîtra ici.'))
    return
  }
  const list = el('div', 'plans-list')
  for (const plan of plans) list.append(planCard(plan))
  panel.replaceChildren(bar, list)
}

tab.addEventListener('click', refresh)
// A plan written during a turn shows up when the tab is opened again ; while
// it is open, check every 10 s.
setInterval(() => {
  if (!panel.hidden && !document.hidden) refresh()
}, 10_000)
