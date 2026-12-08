// Preview tab : one animation in an iframe on the preview origin (page port
// + 1), with its background, format, replay, fullscreen and current time.
// It also talks the anim-runtime protocol, for the export and the Réglages tab.

const $ = id => document.getElementById(id)
export const PREVIEW = `${location.protocol}//${location.hostname}:${(Number(location.port) || 80) + 1}`
export const CHROMA_GREEN = '#00b140'

const frame = $('preview-frame')
const stage = $('preview-stage')
const video = $('preview-video')
const select = $('preview-select')
const reference = $('preview-reference')
const timeEl = $('preview-time')

let current = null
let info = null
// The Réglages values the animation on screen runs with (saved or not) : an export takes them.
let values = {}
let background = 'checker'
let seq = 0
const waiting = {}

export const animationUrl = (name, query = '') => `${PREVIEW}/animations/${encodeURIComponent(name)}/${query}`
export const state = () => ({ name: current, info, values, background })

function showTime(t) {
  if (!info) return (timeEl.textContent = '–')
  const d = info.duration
  if (t === undefined) t = 0
  timeEl.textContent = `${t.toFixed(2)} s / ${d.toFixed(2)} s`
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
    document.dispatchEvent(new Event('preview-ready'))
    // The Réglages tab (params.js) : the definitions and the saved values the animation loaded with.
    if (m.type === 'anim:ready') document.dispatchEvent(new CustomEvent('preview-params', { detail: { params: m.params || {}, values: m.values || {} } }))
  } else if (m.type === 'anim:time') {
    showTime(m.t)
  } else if (m.type === 'anim:error') {
    document.dispatchEvent(new CustomEvent('preview-params-error', { detail: m.message }))
  }
})

export function open(name) {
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

select.addEventListener('change', () => select.value && open(select.value))
$('preview-replay').addEventListener('click', () => {
  if (current) frame.contentWindow.postMessage({ type: 'anim:play', t: 0 }, PREVIEW)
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
