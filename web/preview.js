// Aperçu : an animation in an iframe on the preview origin (page port + 1),
// with its background, format, replay, fullscreen and current time. Each
// animation tab (tabs.js) is its own Aperçu : its own iframe, kept alive
// (paused) while another tab shows, and the bar, the export and Réglages
// re-bound to the tab on screen. It also talks the anim-runtime protocol, for
// the export and the Réglages section. « Comme la vidéo » plays it as the
// export will : stepped at the export's frame rate, with its motion blur.

import { blender, subTimes } from './blur.js'

const $ = id => document.getElementById(id)
export const PREVIEW = `${location.protocol}//${location.hostname}:${(Number(location.port) || 80) + 1}`
export const CHROMA_GREEN = '#00b140'

// The animation on screen's iframe (it carries the id preview-frame).
let frame = $('preview-frame')
const stage = $('preview-stage')
const video = $('preview-video')
const reference = $('preview-reference')
const scrub = $('preview-scrub')
const asVideoBtn = $('preview-asvideo')
const fpsSelect = $('export-fps')
const blurSelect = $('export-blur')

let current = null
let info = null
// The time a seek is on its way to (null : none) : a drag on the timeline
// asks faster than frames come back, so only the last time asked is sought next.
let seeking = null

// The Réglages values the animation on screen runs with (saved or not) : an export takes them.
let values = {}
// Its Réglages definitions, and the values params.json held when it loaded (or was last saved).
let params = {}
let saved = {}
let background = 'checker'
let aspect = '16/9'
// A tab's saved state to put back once its animation is ready (a reopened or reloaded tab).
let restore = null
// True while Réglages is re-bound to a tab whose animation already runs those values.
let muted = false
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
  setGoto()
}

export const animationUrl = (name, query = '') => `${PREVIEW}/animations/${encodeURIComponent(name)}/${query}`
export const state = () => ({ name: current, info, values, background })

const imageEl = $('preview-image')
// « Aller à » : the time and the image number are text that becomes a field
// when focused (a click, Tab, or the « Aller à une image » key) — paused then ;
// Entrée goes there, Échap or leaving gives up. The rest of each (« s / 4.00 s »,
// « / 100 ») stays plain text, so #preview-time and #preview-image still read as before.
const atEl = $('preview-at')
const unitEl = $('preview-unit')
const totalEl = $('preview-total')
const nEl = $('preview-n')
const countEl = $('preview-count')
const prevBtn = $('preview-prev')
const nextBtn = $('preview-next')

/** The export's frame rate, else the animation's. */
const fpsNow = () => Number(fpsSelect.value) || info?.fps || 30

/** `text` as the field's value ; on screen unless the person is in it. */
function fill(el, text) {
  el.dataset.value = text
  if (document.activeElement !== el) el.textContent = text
}

/** The step buttons and the two fields : off with no animation ; the fields editable while paused. */
function setGoto() {
  const on = Boolean(info)
  prevBtn.disabled = nextBtn.disabled = !on
  for (const el of [atEl, nEl]) {
    el.tabIndex = on ? 0 : -1
    el.setAttribute('contenteditable', on && paused ? 'plaintext-only' : 'false')
    el.setAttribute('aria-readonly', String(!paused))
    el.setAttribute('aria-disabled', String(!on))
  }
}

function showTime(t) {
  setGoto()
  if (!info) {
    imageEl.hidden = true
    scrub.disabled = true
    scrub.value = '0'
    fill(atEl, '')
    totalEl.textContent = ''
    return (unitEl.textContent = '–')
  }
  const d = info.duration
  if (t === undefined) t = 0
  fill(atEl, t.toFixed(2))
  unitEl.textContent = ' s'
  totalEl.textContent = ` / ${d.toFixed(2)} s`
  // The frame number an editor steps with ← → : at the export's frame rate, counted from 1.
  const fps = fpsNow()
  // The timeline : one notch per image of the export.
  scrub.disabled = false
  scrub.max = String(d)
  scrub.step = String(1 / fps)
  if (seeking === null) scrub.value = String(t)
  const count = Math.max(1, Math.round(d * fps))
  imageEl.hidden = false
  fill(nEl, String(Math.min(count, Math.floor(t * fps + 1e-6) + 1)))
  countEl.textContent = ` / ${count}`
}

/**
 * The time « Aller à » goes to for `text` typed in the `kind` field
 * ('time' : seconds, « 1.5 » or « 1,5 » ; 'image' : its number, from 1),
 * clamped to the animation of `duration` s at `fps` ; null when it is not a number.
 */
export function gotoTime(kind, text, duration, fps) {
  const s = String(text).trim()
  if (kind === 'image') {
    if (!/^\d+$/.test(s)) return null
    const count = Math.max(1, Math.round(duration * fps))
    return (Math.min(count, Math.max(1, Number(s))) - 1) / fps
  }
  const m = /^(\d+(?:[.,]\d*)?|[.,]\d+)\s*s?$/.exec(s)
  if (!m) return null
  return Math.min(duration, Number(m[1].replace(',', '.')))
}

function setAspect(ratio) {
  aspect = ratio
  const [w, h] = ratio.split('/').map(Number)
  stage.style.setProperty('--r', String(w / h))
  scrub.style.setProperty('--r', String(w / h))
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
  if (e.source !== frame.contentWindow) return heldReady(e.source, m)
  if (m.type === 'anim:ready' || m.type === 'anim:info') {
    const fresh = !info
    info = { duration: m.duration, fps: m.fps, width: m.width, height: m.height, background: m.background }
    $('export-fps-own').textContent = m.fps ? `${m.fps} i/s (animation)` : 'i/s de l\'animation'
    values = { ...m.values }
    params = m.params || {}
    if (m.type === 'anim:ready') saved = { ...m.values }
    if (fresh) setAspect(naturalAspect(info.width, info.height))
    if (m.type === 'anim:ready') showTime(0)
    if (asVideo) step(m.type === 'anim:ready' ? 0 : shown)
    document.dispatchEvent(new Event('preview-ready'))
    // The Réglages tab (params.js) : the definitions and the saved values the animation loaded with.
    if (m.type === 'anim:ready') document.dispatchEvent(new CustomEvent('preview-params', { detail: { params: m.params || {}, values: m.values || {} } }))
    if (m.type === 'anim:ready' && restore) {
      const r = restore
      restore = null
      resume(r)
    }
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
  params = {}
  saved = {}
  showTime()
  frame.src = animationUrl(name)
  $('preview-empty').hidden = true
  document.dispatchEvent(new Event('preview-open'))
}

/** Sends `msg` to the animation on screen (the Réglages tab's anim:params). */
export function post(msg) {
  if (!current || muted) return
  // What the animation runs from now on (its anim:info reply says the same).
  if (msg.type === 'anim:params') values = { ...msg.values }
  frame.contentWindow.postMessage(msg, PREVIEW)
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

$('preview-replay').addEventListener('click', () => {
  setPaused(false)
  // From the start now, not when the animation next says its time : « Comme la vidéo » right after starts at 0.
  shown = 0
  if (info) showTime(0)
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
/** « Fond vidéo » : `name` of work/reference/ played behind the animation. */
function useReference(name) {
  reference.value = name
  setBackground('video')
  video.src = `${PREVIEW}/reference/${encodeURIComponent(name)}`
  video.play().catch(() => {})
}
reference.addEventListener('change', () => (reference.value ? useReference(reference.value) : setBackground('checker')))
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

/** Pauses on the frame at `t` seconds. */
async function seekTo(t) {
  if (!current || !info) return
  t = Math.min(info.duration, Math.max(0, t))
  const busy = seeking !== null
  seeking = t
  if (busy) return
  run++
  setPaused(true)
  stage.removeAttribute('data-blurred')
  for (;;) {
    const want = seeking
    try {
      ;(await frameAt(want)).close()
    } catch {
      seeking = null
      return
    }
    shown = want
    if (seeking === want) break
  }
  seeking = null
  showTime(shown)
}

/** Pauses on the frame `seconds` away from the one shown. */
const seekBy = seconds => seekTo((seeking ?? shown) + seconds)

scrub.addEventListener('input', () => seekTo(Number(scrub.value)))

playBtn.addEventListener('click', playPause)
// The step buttons : one image (Maj : one second), paused there, as ← → do.
prevBtn.addEventListener('click', e => seekBy(e.shiftKey ? -1 : -1 / fpsNow()))
nextBtn.addEventListener('click', e => seekBy(e.shiftKey ? 1 : 1 / fpsNow()))

/** Paused where it is (« Aller à » focused while it plays). */
function pause() {
  if (!current || !info || paused) return
  setPaused(true)
  if (asVideo) run++
  else frame.contentWindow.postMessage({ type: 'anim:pause' }, PREVIEW)
}

/** The field's value back on screen, its text selected (typing replaces it). */
function selectField(el) {
  el.textContent = el.dataset.value || ''
  try {
    getSelection().selectAllChildren(el)
  } catch {}
}

/** A field refused what was typed : red and a shake, its value back. */
function refuse(el) {
  el.classList.remove('refused')
  void el.offsetWidth
  el.classList.add('refused')
  el.setAttribute('aria-invalid', 'true')
  selectField(el)
  setTimeout(() => {
    el.classList.remove('refused')
    el.removeAttribute('aria-invalid')
  }, 700)
}

for (const el of [atEl, nEl]) {
  el.addEventListener('focus', () => {
    if (!info) return
    pause()
    selectField(el)
  })
  // Leaving without Entrée gives up.
  el.addEventListener('blur', () => (el.textContent = el.dataset.value || ''))
  el.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      stage.focus()
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (!info) return
      const t = gotoTime(el === nEl ? 'image' : 'time', el.textContent, info.duration, fpsNow())
      if (t === null) return refuse(el)
      // The stage takes the focus : ← → step on from there.
      stage.focus()
      seekTo(t)
    }
  })
}
// A click on the picture lands in the animation's frame, another origin that
// keeps the keys : the focus comes back to the stage, so Space and ← → still work.
window.addEventListener('blur', () => setTimeout(() => document.activeElement === frame && stage.focus()))

document.addEventListener('anim:shortcut', e => {
  const fps = fpsNow()
  const actions = {
    'play-pause': playPause,
    replay: () => $('preview-replay').click(),
    export: () => $('export-start').click(),
    'frame-prev': () => seekBy(-1 / fps),
    'frame-next': () => seekBy(1 / fps),
    'second-prev': () => seekBy(-1),
    'second-next': () => seekBy(1),
    'goto-image': () => info && nEl.focus(),
  }
  actions[e.detail]?.()
})

// ── one Aperçu per animation tab ─────────────────────────────────────────
// A tab shown again gets its own iframe back, as it was (time, play state,
// background, format, « Comme la vidéo », unsaved Réglages) : nothing
// reloads. Its saved state (tab.state, kept by tabs.js) brings it back after
// a reload or a reopen, once the animation is ready.

/** The Aperçu of each animation tab not on screen : tab id → what hold() gave. */
const held = {}
// The tab on screen ; the page's own iframe, while no tab has used it.
let shownTab = null
let blank = frame

const hold = () => ({ frame, current, info, values, params, saved, background, reference: reference.value, aspect, asVideo, paused, shown, restore })
/** What a tab keeps across a reload or a close. */
const keep = h => ({ t: h.shown, paused: h.paused, background: h.background, reference: h.reference, aspect: h.aspect, asVideo: h.asVideo, values: h.values, saved: h.saved })

function sameValues(a, b) {
  for (const k in a) if (a[k] !== b[k]) return false
  for (const k in b) if (!(k in a)) return false
  return true
}

/** A tab left before its animation was ready : its frame's anim:ready, kept for when it shows (paused meanwhile). */
function heldReady(source, m) {
  if (m.type !== 'anim:ready') return
  for (const id in held) {
    const h = held[id]
    if (h.frame.contentWindow !== source) continue
    h.info = { duration: m.duration, fps: m.fps, width: m.width, height: m.height, background: m.background }
    h.values = { ...m.values }
    h.saved = { ...m.values }
    h.params = m.params || {}
    if (!h.restore?.aspect) h.aspect = naturalAspect(m.width, m.height)
    source.postMessage({ type: 'anim:pause' }, PREVIEW)
  }
}

/** The frame on screen steps aside : paused, its stepping stopped (its state says whether it played). */
function park() {
  run++
  if (current && !paused) frame.contentWindow.postMessage({ type: 'anim:pause' }, PREVIEW)
  stage.removeAttribute('data-blurred')
  if (overlay) overlay.getContext('2d').clearRect(0, 0, overlay.width, overlay.height)
  video.pause()
}

/** Puts `f` on screen : the others hidden, the id preview-frame on it. */
function front(f) {
  frame = f
  for (const x of stage.querySelectorAll('iframe')) {
    x.hidden = x !== f
    if (x !== f && x.id === 'preview-frame') x.removeAttribute('id')
  }
  f.id = 'preview-frame'
}

function setAsVideo(on) {
  asVideo = on
  asVideoBtn.setAttribute('aria-pressed', String(on))
}

function setLook(bg, ref) {
  if (bg === 'video' && ref) useReference(ref)
  else setBackground(bg === 'video' ? 'checker' : bg || 'checker')
}

/**
 * Réglages (params.js) on `defs` as saved in `base`, then `now`'s other
 * values put in its form as if typed — `send` : they go to the animation
 * too (a fresh frame) ; otherwise it already runs them.
 */
function replay(defs, base, now, send) {
  document.dispatchEvent(new CustomEvent('preview-params', { detail: { params: defs, values: base } }))
  muted = !send
  try {
    for (const id in now) {
      if (now[id] === base[id]) continue
      const input = document.getElementById(`param-${id}`)
      if (!input) continue
      if (input.type === 'checkbox') input.checked = Boolean(now[id])
      else input.value = String(now[id])
      input.dispatchEvent(new Event('input', { bubbles: true }))
    }
  } finally {
    muted = false
  }
}

/** A reopened or reloaded tab, once its animation is ready : its time, play state and unsaved Réglages. */
function resume(r) {
  if (r.aspect) setAspect(r.aspect)
  const t = Math.min(Math.max(0, Number(r.t) || 0), info.duration)
  if (r.values && !sameValues(r.values, saved)) replay(params, saved, r.values, true)
  if (r.paused) {
    setPaused(true)
    run++
    frameAt(t).then(b => b.close(), () => {})
  } else if (asVideo) step(t)
  else if (t) frame.contentWindow.postMessage({ type: 'anim:play', t }, PREVIEW)
  shown = t
  showTime(t)
}

function showTab(tab) {
  if (shownTab === tab.id) return
  shownTab = tab.id
  const h = held[tab.id]
  delete held[tab.id]
  if (h) {
    // Its own frame, still running what it showed : re-bind the bar and Réglages to it.
    front(h.frame)
    ;({ current, info, values, params, saved, shown, restore } = h)
    setAsVideo(h.asVideo)
    setPaused(h.paused)
    setAspect(h.aspect)
    setLook(h.background, h.reference)
    $('preview-empty').hidden = true
    showTime(info ? shown : undefined)
    document.dispatchEvent(new Event('preview-open'))
    if (info && restore) {
      const r = restore
      restore = null
      document.dispatchEvent(new CustomEvent('preview-params', { detail: { params, values: saved } }))
      resume(r)
    } else if (info) {
      replay(params, saved, values, false)
      if (!paused) {
        if (asVideo) step(shown)
        else frame.contentWindow.postMessage({ type: 'anim:play' }, PREVIEW)
      }
    }
    return
  }
  // A tab new to this page : a frame of its own, new — an iframe sent
  // elsewhere would add an entry to the browser's history (Back would move
  // the frame, not the panel). The page's own one while unused.
  let f = blank
  blank = null
  if (!f) {
    f = document.createElement('iframe')
    f.title = 'Aperçu'
    f.setAttribute('sandbox', 'allow-scripts allow-same-origin')
    stage.querySelector('#preview-empty').before(f)
  }
  front(f)
  const r = tab.state || {}
  setAsVideo(!!r.asVideo)
  setLook(r.background, r.reference)
  open(tab.key)
  restore = r.t || r.paused || r.values || r.aspect ? r : null
}

document.addEventListener('anim:tab', e => {
  const { tab } = e.detail
  if (tab.kind === 'animation') showTab(tab)
})
document.addEventListener('anim:tab-leave', e => {
  const { tab } = e.detail
  if (tab.kind !== 'animation' || shownTab !== tab.id) return
  const h = hold()
  held[tab.id] = h
  tab.state = h.restore || keep(h)
  restore = null
  park()
  shownTab = null
})
document.addEventListener('anim:tab-close', e => {
  const { tab } = e.detail
  const h = held[tab.id]
  if (!h) return
  delete held[tab.id]
  h.frame.remove()
  if (frame === h.frame) {
    current = null
    info = null
  }
})
// « Enregistrer » in Réglages : what is on screen is now what params.json holds.
$('params-save')?.addEventListener('click', () => (saved = { ...values }))
