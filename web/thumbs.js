// Still thumbnails for the gallery : one frame per animation, taken in the
// browser through the runtime's seek protocol in a hidden frame (2×2 px,
// opacity 0, inside the viewport — Chrome throttles a cross-origin frame out
// of sight), one capture at a time, kept in this browser's IndexedDB keyed
// by the animation's name and date. Nothing is written in /work.

import { PREVIEW, animationUrl, frameAt } from './preview.js'

const DB = 'anim-studio-thumbs'
const STORE = 'thumbs'
const WIDTH = 480
const WAIT = 20_000

/**
 * What a stored thumbnail is valid for : the name and the date the server
 * gives (the newest file of the folder, params.json included).
 */
export const thumbKey = a => `${a.name}@${a.mtime}`

/** The time of the thumbnail's frame : the declared `poster`, else 40 % of the duration. */
export function posterTime(info) {
  const duration = Number(info.duration) || 0
  const { poster } = info
  return typeof poster === 'number' && poster >= 0 ? Math.min(poster, duration) : duration * 0.4
}

// ── IndexedDB : { name → { key, blob, width, height } } ; any failure = no cache ──

let opening = null
function db() {
  opening ||= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  return opening
}

async function stored(name) {
  try {
    const d = await db()
    return await new Promise(resolve => {
      const req = d.transaction(STORE).objectStore(STORE).get(name)
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => resolve(undefined)
    })
  } catch {
    return undefined
  }
}

async function store(name, record) {
  try {
    const d = await db()
    d.transaction(STORE, 'readwrite').objectStore(STORE).put(record, name)
  } catch {}
}

// ── capture ─────────────────────────────────────────────────────────────

/** The canvas frame shrunk to WIDTH px wide, as a WebP (alpha kept). */
function shrink(bitmap) {
  const scale = Math.min(1, WIDTH / bitmap.width)
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  return new Promise((resolve, reject) => canvas.toBlob(b => (b ? resolve(b) : reject(new Error('image vide'))), 'image/webp', 0.85))
}

/** Loads `name` in its own hidden frame, seeks to its poster time, returns { blob, width, height }. */
async function capture(name) {
  const frame = document.createElement('iframe')
  frame.className = 'thumb-frame'
  frame.title = `Miniature de ${name}`
  frame.tabIndex = -1
  frame.setAttribute('aria-hidden', 'true')
  frame.setAttribute('sandbox', 'allow-scripts allow-same-origin')
  const ready = new Promise((resolve, reject) => {
    const done = (settle, value) => {
      clearTimeout(timer)
      window.removeEventListener('message', listen)
      settle(value)
    }
    const listen = e => {
      if (e.origin === PREVIEW && e.source === frame.contentWindow && e.data?.type === 'anim:ready') done(resolve, e.data)
    }
    const timer = setTimeout(() => done(reject, new Error('l\'animation ne s\'est pas chargée')), WAIT)
    window.addEventListener('message', listen)
  })
  frame.src = animationUrl(name)
  document.body.append(frame)
  try {
    const info = await ready
    const bitmap = await frameAt(posterTime(info), frame.contentWindow)
    try {
      return { blob: await shrink(bitmap), width: info.width, height: info.height }
    } finally {
      bitmap.close()
    }
  } finally {
    frame.remove()
  }
}

// One capture at a time : each waits for the previous one, failed or not.
let line = Promise.resolve()
function queued(job) {
  const run = line.then(job)
  line = run.catch(() => {})
  return run
}

/** The object URL handed out per name, revoked when a newer one replaces it. */
const urls = {}

/**
 * The thumbnail of animation `a` ({ name, mtime }) : { url, width, height },
 * from the cache when it is still valid, else captured (queued). Rejects with
 * the reason when the animation gives no frame.
 */
export async function thumbnail(a) {
  const key = thumbKey(a)
  const { name } = a
  const have = urls[name]
  if (have?.key === key) return have
  let record = await stored(name)
  if (record?.key !== key) {
    record = { key, ...(await queued(() => capture(name))) }
    store(name, record)
  }
  const old = urls[name]
  if (old) URL.revokeObjectURL(old.url)
  return (urls[name] = { key, url: URL.createObjectURL(record.blob), width: record.width, height: record.height })
}
