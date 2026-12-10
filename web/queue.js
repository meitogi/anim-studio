// The exports queue : « Exporter » (export.js) adds a job and returns at once ;
// jobs run one at a time, each in its own hidden frame on the preview origin
// (the same seek protocol as Aperçu), so Aperçu stays free and another
// animation can be opened meanwhile. The header's « Exports » button counts
// the jobs still to do ; its popover lists them with their progress, their
// result and « Annuler » / « Télécharger », and holds the notifications switch.

import { encode, fileName, save, size, warning } from './export.js'
import { PREVIEW, animationUrl, frameAt } from './preview.js'
import { notify } from './notify.js'

const $ = id => document.getElementById(id)
const toggle = $('exports-toggle')
const pop = $('exports-pop')
const list = $('exports-list')
const countEl = $('exports-count')
const LABEL = { mp4: 'MP4', webm: 'WebM' }
const STATE_FR = { waiting: 'En attente', running: 'En cours', done: 'Terminé', error: 'Échoué', cancelled: 'Annulé' }

const jobs = []
let seq = 0
let running = null

const comma = n => n.toFixed(1).replace('.', ',')
const rawUrl = path => `/api/files/raw?path=${encodeURIComponent(path)}&download=1`

function hasKeys(o) {
  for (const k in o) return true
  return false
}

/** Adds a job : { name, format, fps (optional : the animation's when absent), blur (4, 8 or 32 sub-frames, 0 = none), values, fill, toDisk }. */
export function add(spec) {
  const job = { ...spec, id: ++seq, file: fileName(spec.name, spec.format, spec.blur), state: 'waiting', progress: 0, text: '', href: '', controller: new AbortController() }
  jobs.push(job)
  list.prepend(row(job))
  paint(job)
  fly(spec.name)
  next()
  return job
}

// The job « goes up » : a chip with the animation's name flies from
// « Exporter » to the header's « Exports » (450 ms, transform and opacity
// only), then the counter pulses once. Reduced motion : the pulse alone.
const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

function pulse() {
  // The job may already be done (a short animation) : then « Exports » itself pulses.
  const target = countEl.hidden ? toggle : countEl
  if (typeof target.animate === 'function') target.animate([{ transform: 'scale(1)' }, { transform: `scale(${target === countEl ? 1.4 : 1.1})` }, { transform: 'scale(1)' }], { duration: 400, easing: 'ease-out', id: 'export-pulse' })
}

function fly(name) {
  const from = $('export-start')
  if (reducedMotion() || typeof document.body.animate !== 'function' || !from?.getClientRects().length || !toggle.getClientRects().length) return pulse()
  const chip = document.createElement('div')
  chip.className = 'export-flight'
  chip.textContent = name
  chip.setAttribute('aria-hidden', 'true')
  document.body.append(chip)
  const a = from.getBoundingClientRect()
  const b = toggle.getBoundingClientRect()
  const c = chip.getBoundingClientRect()
  const at = (r, scale) => `translate(${r.left + r.width / 2 - c.width / 2}px, ${r.top + r.height / 2 - c.height / 2}px) scale(${scale})`
  const flight = chip.animate([{ transform: at(a, 1), opacity: 1 }, { transform: at(b, 0.6), opacity: 0.35 }], { duration: 450, easing: 'ease-in-out', fill: 'forwards', id: 'export-flight' })
  flight.onfinish = () => {
    chip.remove()
    pulse()
  }
  flight.oncancel = () => chip.remove()
}

/** Cancels a waiting job, or stops the one running. */
export function cancel(id) {
  const job = jobs.find(j => j.id === id)
  if (job?.state === 'waiting') {
    job.state = 'cancelled'
    paint(job)
  } else if (job?.state === 'running') job.controller.abort()
}

function remove(job) {
  if (job.href.startsWith('blob:')) URL.revokeObjectURL(job.href)
  jobs.splice(jobs.indexOf(job), 1)
  job.els.li.remove()
  counter()
}

async function next() {
  if (running) return
  const job = jobs.find(j => j.state === 'waiting')
  if (!job) return
  running = job
  job.state = 'running'
  paint(job)
  await run(job)
  running = null
  paint(job)
  next()
}

async function run(job) {
  const started = performance.now()
  let step = 'encode'
  let blob = null
  try {
    const out = await encodeJob(job, p => {
      job.progress = p
      paint(job)
    })
    blob = out.blob
    const { info } = out
    const facts = `${comma(info.duration)} s · ${size(blob.size)} · en ${comma((performance.now() - started) / 1000)} s`
    const warn = warning(out.check, Math.max(1, Math.round(info.duration * info.fps)))
    if (job.toDisk) {
      job.href = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = job.href
      a.download = job.file
      a.click()
      job.text = `${job.file} téléchargé · ${facts}`
    } else {
      step = 'save'
      job.text = 'Enregistrement dans /work…'
      paint(job)
      const path = await save(job.file, blob)
      // The server never overwrites : a taken name came back as name-2, name-3…
      job.file = path.slice(path.lastIndexOf('/') + 1)
      job.els.download.download = job.file
      job.href = rawUrl(path)
      job.text = `Enregistré dans /work/${path} · ${facts}`
    }
    if (warn) job.text += ` — ${warn}`
    job.state = 'done'
    ended(job, `Export terminé : ${job.file}`)
  } catch (e) {
    if (e.name === 'AbortError') {
      job.state = 'cancelled'
      return
    }
    job.state = 'error'
    if (step === 'save') {
      // Encoded but not saved : the video is still offered.
      job.href = URL.createObjectURL(blob)
      job.text = `L'enregistrement dans /work a échoué (${e.message}) : la vidéo reste téléchargeable.`
    } else job.text = job.format === 'mp4' ? `L'export MP4 a échoué (${e.message}) : ce navigateur n'encode sans doute pas le H.264. Essaie WebM, ou l'export MP4 dans Chrome ou Edge.` : `L'export a échoué : ${e.message}`
    ended(job, `Export échoué : ${job.file}`)
  }
}

/**
 * Encodes one job in its own frame : loads the animation, applies the job's
 * Réglages values (when it has settings), then seeks every frame. The frame
 * is invisible but on screen (queue.css) : Chrome throttles one out of sight.
 */
async function encodeJob(job, onProgress) {
  const { signal } = job.controller
  const frame = document.createElement('iframe')
  frame.className = 'export-frame'
  frame.title = `Export de ${job.name}`
  frame.tabIndex = -1
  frame.setAttribute('aria-hidden', 'true')
  frame.setAttribute('sandbox', 'allow-scripts allow-same-origin')
  const ready = reply(frame, 'anim:ready', signal, 'l\'animation ne s\'est pas chargée')
  frame.src = animationUrl(job.name)
  document.body.append(frame)
  try {
    let m = await ready
    if (hasKeys(m.params)) {
      const applied = reply(frame, 'anim:info', signal, 'les réglages ne se sont pas appliqués')
      frame.contentWindow.postMessage({ type: 'anim:params', values: job.values }, PREVIEW)
      m = await applied
    }
    const info = { duration: m.duration, fps: job.fps || m.fps, width: m.width, height: m.height }
    const win = frame.contentWindow
    const out = await encode({ format: job.format, info, fill: job.fill, blur: job.blur, frame: t => frameAt(t, win), onProgress, signal })
    return { ...out, info }
  } finally {
    frame.remove()
  }
}

/** The next `type` message from `frame` ; its anim:error, the cancel or 20 s without it reject. */
function reply(frame, type, signal, what) {
  return new Promise((resolve, reject) => {
    const done = (settle, value) => {
      clearTimeout(timer)
      window.removeEventListener('message', listen)
      signal.removeEventListener('abort', abort)
      settle(value)
    }
    const listen = e => {
      if (e.origin !== PREVIEW || e.source !== frame.contentWindow) return
      const m = e.data || {}
      if (m.type === type) done(resolve, m)
      else if (m.type === 'anim:error' && m.id === undefined) done(reject, new Error(m.message))
    }
    const abort = () => done(reject, new DOMException('annulé', 'AbortError'))
    const timer = setTimeout(() => done(reject, new Error(`${what} en 20 s`)), 20_000)
    window.addEventListener('message', listen)
    signal.addEventListener('abort', abort)
  })
}

// ── the popover ─────────────────────────────────────────────────────────

function el(tag, cls, text) {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (text !== undefined) e.textContent = text
  return e
}

/** A job's row, built once ; paint() updates it. */
function row(job) {
  const li = el('li', 'export-job')
  const head = el('div', 'export-job-head')
  const state = el('span', 'export-job-state small')
  head.append(el('span', 'export-job-name', job.name), el('span', 'export-job-format small', LABEL[job.format] + (job.fps ? ` · ${job.fps} i/s` : '') + (job.blur ? ` · flou ×${job.blur}` : '') + (job.toDisk ? ' · à télécharger' : '')), state)
  const progress = el('progress')
  progress.max = 1
  const text = el('div', 'export-job-text small')
  const actions = el('div', 'export-job-actions')
  const cancelBtn = el('button', '', 'Annuler')
  cancelBtn.type = 'button'
  cancelBtn.addEventListener('click', () => cancel(job.id))
  const download = el('a', 'button', 'Télécharger')
  download.download = job.file
  const removeBtn = el('button', 'link small', 'Retirer de la liste')
  removeBtn.type = 'button'
  removeBtn.addEventListener('click', () => remove(job))
  actions.append(cancelBtn, download, removeBtn)
  li.append(head, progress, text, actions)
  job.els = { li, state, progress, text, cancelBtn, download, removeBtn }
  return li
}

function paint(job) {
  const { li, state, progress, text, cancelBtn, download, removeBtn } = job.els
  const s = job.state
  const active = s === 'waiting' || s === 'running'
  li.dataset.state = s
  state.textContent = s === 'running' ? `${Math.round(job.progress * 100)} %` : STATE_FR[s]
  progress.hidden = s !== 'running'
  progress.value = job.progress
  text.textContent = s === 'cancelled' ? '' : job.text
  text.hidden = !text.textContent
  cancelBtn.hidden = !active
  download.hidden = !job.href
  if (job.href) download.href = job.href
  removeBtn.hidden = active
  counter()
}

// ── the end of a job : a toast in the page, a desktop notification when the tab is not in front ──

const toasts = el('div', 'toasts')
toasts.setAttribute('role', 'status')
toasts.setAttribute('aria-live', 'polite')
document.body.append(toasts)
const TOAST_MS = 6000

function ended(job, title) {
  if (!document.hasFocus()) notify(title, job.text)
  toast(job, title)
}

/** Shows for 6 s (held while hovered or focused) ; « Voir dans Exports » opens the popover, × closes it. */
function toast(job, title) {
  const t = el('div', `toast${job.state === 'error' ? ' failed' : ''}`)
  const see = el('button', 'link', 'Voir dans Exports')
  see.type = 'button'
  const close = el('button', 'icon-only toast-close', '×')
  close.type = 'button'
  close.setAttribute('aria-label', 'Fermer')
  t.append(el('span', 'toast-text', title), see, close)
  toasts.append(t)
  let timer = 0
  const gone = () => {
    clearTimeout(timer)
    t.remove()
  }
  const arm = () => {
    clearTimeout(timer)
    timer = setTimeout(gone, TOAST_MS)
  }
  t.addEventListener('mouseenter', () => clearTimeout(timer))
  t.addEventListener('focusin', () => clearTimeout(timer))
  t.addEventListener('mouseleave', arm)
  t.addEventListener('focusout', e => !t.contains(e.relatedTarget) && arm())
  see.addEventListener('click', e => {
    e.stopPropagation() // the document's click-outside would close the popover again
    openPop(true)
    gone()
  })
  close.addEventListener('click', gone)
  arm()
}

/** The header button : how many jobs are still to do. */
function counter() {
  let active = 0
  for (const j of jobs) if (j.state === 'waiting' || j.state === 'running') active++
  countEl.hidden = !active
  countEl.textContent = String(active)
  toggle.dataset.running = String(Boolean(running))
  toggle.setAttribute('aria-label', active ? `Exports : ${active} en cours ou en attente` : 'Exports')
  $('exports-empty').hidden = jobs.length > 0
}

function openPop(open) {
  pop.hidden = !open
  toggle.setAttribute('aria-expanded', String(open))
}

toggle.addEventListener('click', () => openPop(pop.hidden))
// Aperçu's « Voir les exports » : the header is under the panel in a narrow window.
$('export-queue').addEventListener('click', () => openPop(true))
$('exports-close').addEventListener('click', () => openPop(false))
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || pop.hidden) return
  openPop(false)
  toggle.focus()
})
document.addEventListener('click', e => !pop.hidden && !e.target.closest('#exports, #export-queue') && openPop(false))
document.addEventListener('anim:export', e => add(e.detail))
// Reloading or leaving the page drops the videos still to encode : the browser's own warning.
window.addEventListener('beforeunload', e => {
  if (!jobs.some(j => j.state === 'waiting' || j.state === 'running')) return
  e.preventDefault()
  e.returnValue = ''
})
counter()
