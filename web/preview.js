// Preview tab : one animation in an iframe on the preview origin (page port
// + 1), with its background, format, replay, fullscreen and current time.
// It also talks the anim-runtime protocol, for the export and the Réglages tab.
// « Comme la vidéo » plays it as the export will : stepped at the export's
// frame rate, with its motion blur.

import { blender, subTimes } from './blur.js'

const $ = id => document.getElementById(id)
export const PREVIEW = `${location.protocol}//${location.hostname}:${(Number(location.port) || 80) + 1}`
export const CHROMA_GREEN = '#00b140'

const frame = $('preview-frame')
const stage = $('preview-stage')
const video = $('preview-video')
const select = $('preview-select')
const reference = $('preview-reference')
const timeEl = $('preview-time')
const asVideoBtn = $('preview-asvideo')
const fpsSelect = $('export-fps')
const blurSelect = $('export-blur')

let current = null
let info = null
// The Réglages values the animation on screen runs with (saved or not) : an export takes them.
let values = {}
let background = 'checker'
let seq = 0
const waiting = {}
// « Comme la vidéo » : on or off, the run of the stepping loop (a new run stops
// the previous one), the time last shown, the canvas showing blurred frames.
let asVideo = false
let run = 0
let shown = 0
let overlay = null
// Paused by the play button, the Space shortcut or a frame step ; a new animation or « Rejouer » plays.
let paused = false
const playBtn = $('preview-play')
function setPaused(on) {
  paused = on
  playBtn.dataset.paused = String(on)
  playBtn.setAttribute('aria-label', on ? 'Lecture' : 'Pause')
  playBtn.title = `${on ? 'Lecture' : 'Pause'} (Espace)`
}

export const animationUrl = (name, query = '') => `${PREVIEW}/animations/${encodeURIComponent(name)}/${query}`
export const state = () => ({ name: current, info, values, background })

const imageEl = $('preview-image')

function showTime(t) {
  if (!info) {
    imageEl.textContent = ''
    return (timeEl.textContent = '–')
  }
  const d = info.duration
  if (t === undefined) t = 0
  timeEl.textContent = `${t.toFixed(2)} s / ${d.toFixed(2)} s`
  // The frame number an editor steps with ← → : at the export's frame rate, counted from 1.
  const fps = Number(fpsSelect.value) || info.fps
  const count = Math.max(1, Math.round(d * fps))
  imageEl.textContent = `image ${Math.min(count, Math.floor(t * fps + 1e-6) + 1)} / ${count}`
}

function setAspect(ratio) {
  const [w, h] = ratio.split('/').map(Number)
  stage.style.setProperty('--r', String(w / h))
  for (const b of document.querySelectorAll('[data-aspect]')) b.setAttribute('aria-pressed', String(b.dataset.aspect === ratio))
}

function setBackground(bg) {
  background = bg
  stage.dataset.bg = bg
  for (const b of document.querySelectorAll('[data-bg]')) b.setAttribute('aria-pressed', String(b.dataset.bg === bg))
  video.hidden = bg !== 'video'
  if (bg !== 'video') {
    reference.value = ''
    video.pause()
  }
}

/** The format closest to the animation's own size. */
function naturalAspect(w, h) {
  const r = w / h
  if (r > 1.3) return '16/9'
  if (r < 0.77) return '9/16'
  return '1/1'
}

window.addEventListener('message', e => {
  if (e.origin !== PREVIEW) return
  const m = e.data || {}
  // A frame asked by frameAt() : from Aperçu or from an export's own frame (queue.js).
  if ((m.type === 'anim:frame' || m.type === 'anim:error') && m.id !== undefined) {
    const w = waiting[m.id]
    delete waiting[m.id]
    if (!w) return m.bitmap?.close()
    if (m.type === 'anim:frame') w.resolve(m.bitmap)
    else w.reject(new Error(m.message))
    return
  }
  if (e.source !== frame.contentWindow) return
  if (m.type === 'anim:ready' || m.type === 'anim:info') {
    const fresh = !info
    info = { duration: m.duration, fps: m.fps, width: m.width, height: m.height, background: m.background }
    values = { ...m.values }
    if (fresh) setAspect(naturalAspect(info.width, info.height))
    if (m.type === 'anim:ready') showTime(0)
    if (asVideo) step(m.type === 'anim:ready' ? 0 : shown)
    document.dispatchEvent(new Event('preview-ready'))
    // The Réglages tab (params.js) : the definitions and the saved values the animation loaded with.
    if (m.type === 'anim:ready') document.dispatchEvent(new CustomEvent('preview-params', { detail: { params: m.params || {}, values: m.values || {} } }))
  } else if (m.type === 'anim:time') {
    shown = m.t
    showTime(m.t)
  } else if (m.type === 'anim:error') {
    document.dispatchEvent(new CustomEvent('preview-params-error', { detail: m.message }))
  }
})

export function open(name) {
  run++
  shown = 0
  setPaused(false)
  current = name
  info = null
  values = {}
  showTime()
  select.value = name
  frame.src = animationUrl(name)
  $('preview-empty').hidden = true
  document.dispatchEvent(new Event('preview-open'))
}

/** Sends `msg` to the animation on screen (the Réglages tab's anim:params). */
export function post(msg) {
  if (current) frame.contentWindow.postMessage(msg, PREVIEW)
}

/** The canvas at time t, as an ImageBitmap (the runtime pauses the animation) ; Aperçu's unless `win` is given. */
export function frameAt(t, win = frame.contentWindow) {
  return new Promise((resolve, reject) => {
    const id = ++seq
    waiting[id] = { resolve, reject }
    win.postMessage({ type: 'anim:seek', t, id }, PREVIEW)
    setTimeout(() => {
      if (!waiting[id]) return
      delete waiting[id]
      reject(new Error(`l'animation n'a pas renvoyé l'image à ${t.toFixed(2)} s`))
    }, 10_000)
  })
}

export function setAnimations(list) {
  const keep = select.value
  select.replaceChildren()
  for (const a of list) select.append(new Option(a.name, a.name))
  if (!list.length) select.append(new Option('Aucune animation', ''))
  select.value = current || keep
}

export function setReferences(names) {
  reference.replaceChildren(new Option('Fond vidéo…', ''))
  for (const n of names) reference.append(new Option(n, n))
  if (!names.length) {
    const none = new Option('Aucune vidéo — dépose-la dans reference/', '')
    none.disabled = true
    reference.append(none)
  }
}

// ── « Comme la vidéo » ──────────────────────────────────────────────────
// The stage shows the frames the video will have : each one seeked at
// i / fps (the export bar's frame rate), held until the next. Without blur
// the clock is the screen's : a frame not ready in time is skipped. With
// blur each frame is the average of its sub-frames (blur.js), drawn on a
// canvas over the animation ; none is skipped, so it plays slower than the
// video. It stops on the last frame, like a video.

const sleep = ms => new Promise(r => setTimeout(r, ms))

function draw(canvas) {
  if (!overlay) {
    overlay = document.createElement('canvas')
    overlay.className = 'stage-blur'
    stage.append(overlay)
  }
  if (overlay.width !== canvas.width) overlay.width = canvas.width
  if (overlay.height !== canvas.height) overlay.height = canvas.height
  const g = overlay.getContext('2d')
  g.clearRect(0, 0, canvas.width, canvas.height)
  g.drawImage(canvas, 0, 0)
}

/** Steps the animation from `from` seconds until the end, another run or « Comme la vidéo » off. */
async function step(from) {
  const id = ++run
  const { duration, width, height } = info
  const fps = Number(fpsSelect.value) || info.fps
  const blur = Number(blurSelect.value) || 0
  const count = Math.max(1, Math.round(duration * fps))
  const mix = blur > 1 ? blender(width, height) : null
  stage.toggleAttribute('data-blurred', Boolean(mix))
  if (overlay && !mix) overlay.getContext('2d').clearRect(0, 0, overlay.width, overlay.height)
  let i = Math.min(count - 1, Math.floor(from * fps))
  let start = performance.now() - (i / fps) * 1000
  while (id === run) {
    const t = i / fps
    try {
      if (mix) {
        const image = await mix.frame(subTimes(t, fps, blur), frameAt)
        if (id === run) draw(image)
      } else (await frameAt(t)).close()
    } catch {
      return
    }
    if (id !== run) return
    shown = t
    showTime(t)
    let next = i + 1
    const now = performance.now()
    if (mix) start = Math.max(start, now - (next / fps) * 1000)
    else next = Math.max(next, Math.floor(((now - start) * fps) / 1000))
    if (next >= count) return
    await sleep(start + (next / fps) * 1000 - now)
    i = next
  }
}

/** « Comme la vidéo » off : the live stage again, playing on from the frame shown. */
function stopStepping() {
  run++
  stage.removeAttribute('data-blurred')
  if (current) frame.contentWindow.postMessage({ type: 'anim:play', t: shown }, PREVIEW)
}

asVideoBtn.addEventListener('click', () => {
  asVideo = !asVideo
  asVideoBtn.setAttribute('aria-pressed', String(asVideo))
  if (!info) return
  if (asVideo) step(shown)
  else stopStepping()
})
// The export's frame rate or blur changed : the stage follows it.
for (const s of [fpsSelect, blurSelect]) s.addEventListener('change', () => asVideo && info && step(shown))
fpsSelect.addEventListener('change', () => info && showTime(shown))

select.addEventListener('change', () => select.value && open(select.value))
$('preview-replay').addEventListener('click', () => {
  setPaused(false)
  if (current && asVideo && info) step(0)
  else if (current) frame.contentWindow.postMessage({ type: 'anim:play', t: 0 }, PREVIEW)
  if (background === 'video') {
    video.currentTime = 0
    video.play().catch(() => {})
  }
})
$('preview-full').addEventListener('click', () => {
  if (document.fullscreenElement) document.exitFullscreen()
  else stage.requestFullscreen().catch(() => {})
})
for (const b of document.querySelectorAll('[data-bg]')) b.addEventListener('click', () => setBackground(b.dataset.bg))
for (const b of document.querySelectorAll('[data-aspect]')) b.addEventListener('click', () => setAspect(b.dataset.aspect))
reference.addEventListener('change', () => {
  if (!reference.value) return setBackground('checker')
  setBackground('video')
  video.src = `${PREVIEW}/reference/${encodeURIComponent(reference.value)}`
  video.play().catch(() => {})
})
setAspect('16/9')

// ── shortcuts (shortcuts.js sends anim:shortcut with the action) ────────
// Space plays or pauses ; ← → move one frame (at the export's frame rate),
// with Shift one second, while the stage has the focus — Space gives it.

stage.tabIndex = 0
stage.setAttribute('aria-label', 'Aperçu : Espace pour lire ou mettre en pause, ← → pour avancer image par image')

function playPause() {
  if (!current || !info) return
  setPaused(!paused)
  if (asVideo) {
    if (paused) run++
    else step(shown)
  } else frame.contentWindow.postMessage(paused ? { type: 'anim:pause' } : { type: 'anim:play' }, PREVIEW)
  stage.focus()
}

/** Pauses on the frame `seconds` away from the one shown. */
async function seekBy(seconds) {
  if (!current || !info) return
  run++
  setPaused(true)
  stage.removeAttribute('data-blurred')
  const t = Math.min(info.duration, Math.max(0, shown + seconds))
  try {
    ;(await frameAt(t)).close()
  } catch {
    return
  }
  shown = t
  showTime(t)
}

playBtn.addEventListener('click', playPause)
// A click on the picture lands in the animation's frame, another origin that
// keeps the keys : the focus comes back to the stage, so Space and ← → still work.
window.addEventListener('blur', () => setTimeout(() => document.activeElement === frame && stage.focus()))

document.addEventListener('anim:shortcut', e => {
  const fps = Number(fpsSelect.value) || info?.fps || 30
  const actions = {
    'play-pause': playPause,
    replay: () => $('preview-replay').click(),
    export: () => $('export-start').click(),
    'frame-prev': () => seekBy(-1 / fps),
    'frame-next': () => seekBy(1 / fps),
    'second-prev': () => seekBy(-1),
    'second-next': () => seekBy(1),
  }
  actions[e.detail]?.()
})
