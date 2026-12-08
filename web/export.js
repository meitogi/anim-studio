// Video export, in this browser : the preview's runtime renders each frame,
// WebCodecs encodes it (H.264 → MP4, or VP9 with alpha → WebM) and mediabunny
// muxes the file. Nothing is encoded on the server.

import { BufferTarget, Mp4OutputFormat, Output, Quality, VideoSample, VideoSampleSource, WebMOutputFormat, canEncodeVideo } from '/vendor/mediabunny.mjs'
import * as preview from './preview.js'

// mediabunny's timer worker, from this origin (the page's CSP refuses blob: workers).
globalThis[Symbol.for('mediabunny:workerUrl')] = '/vendor/mediabunny.worker.js'

const FORMATS = {
  mp4: { codec: 'avc', alpha: 'discard', type: 'video/mp4', label: 'H.264', container: () => new Mp4OutputFormat({ fastStart: 'in-memory' }) },
  webm: { codec: 'vp9', alpha: 'keep', type: 'video/webm', label: 'VP9 avec transparence', container: () => new WebMOutputFormat() },
}

/** Why this browser cannot export in `format`, or '' when it can. */
export async function unsupported(format, info) {
  if (typeof VideoEncoder === 'undefined') return 'Ce navigateur n\'a pas WebCodecs : l\'export vidéo demande Chrome ou Edge à jour.'
  const f = FORMATS[format]
  const ok = await canEncodeVideo(f.codec, { width: info.width, height: info.height, frameRate: info.fps, alpha: f.alpha }).catch(() => false)
  return ok ? '' : `Ce navigateur ne sait pas encoder en ${f.label}. Essaie l'autre format, ou Chrome / Edge à jour.`
}

/**
 * Encodes the whole animation. `frame(t)` resolves to an ImageBitmap ;
 * `fill` is the colour under transparent pixels (null keeps the alpha).
 * Resolves to { blob, check } : check.still when every frame came out the
 * same, check.empty / check.firstEmpty for fully transparent frames.
 */
export async function encode({ format, info, frame, fill, onProgress, signal }) {
  const f = FORMATS[format]
  const { width, height, fps } = info
  const count = Math.max(1, Math.round(info.duration * fps))
  const output = new Output({ format: f.container(), target: new BufferTarget() })
  // An explicit bitrate (≈ 0.12 bit per pixel per frame, 7.5 Mbit/s at
  // 1080p30) : the qualitative « high » let Chrome's VP9 drop to ~160 kbit/s
  // and leave ghost outlines of moved shapes on flat backgrounds.
  const quality = new Quality({ bitrate: Math.round(width * height * fps * 0.12) })
  const source = new VideoSampleSource({ codec: f.codec, quality, alpha: f.alpha, keyFrameInterval: 2 })
  output.addVideoTrack(source, { frameRate: fps })
  await output.start()
  const canvas = new OffscreenCanvas(width, height)
  const g = canvas.getContext('2d')
  const step = 1_000_000 / fps
  const check = { still: count > 1, empty: 0, firstEmpty: null }
  let first = null
  try {
    for (let i = 0; i < count; i++) {
      if (signal.aborted) throw new DOMException('annulé', 'AbortError')
      const bitmap = await frame(i / fps)
      const sig = signature(bitmap)
      if (first === null) first = sig
      else if (sig !== first) check.still = false
      if (sig === EMPTY) {
        if (!check.empty) check.firstEmpty = i / fps
        check.empty++
      }
      if (fill) {
        g.fillStyle = fill
        g.fillRect(0, 0, width, height)
      } else g.clearRect(0, 0, width, height)
      g.drawImage(bitmap, 0, 0, width, height)
      bitmap.close()
      const sample = new VideoSample(new VideoFrame(canvas, { timestamp: Math.round(i * step), duration: Math.round(step) }))
      await source.add(sample)
      sample.close()
      onProgress((i + 1) / count)
    }
    await output.finalize()
  } catch (e) {
    await output.cancel().catch(() => {})
    throw e
  }
  return { blob: new Blob([output.target.buffer], { type: f.type }), check }
}

// A 32×18 thumbnail of each captured frame, hashed : tells a frame that never
// changes (the animation does not redraw when it is seeked) or an empty canvas
// from a real export, in the page, without opening the file.
const EMPTY = -1
let thumb = null
function signature(bitmap) {
  thumb ||= new OffscreenCanvas(32, 18).getContext('2d', { willReadFrequently: true })
  thumb.clearRect(0, 0, 32, 18)
  thumb.drawImage(bitmap, 0, 0, 32, 18)
  const d = thumb.getImageData(0, 0, 32, 18).data
  let h = 0
  let alpha = 0
  for (let i = 0; i < d.length; i += 4) {
    h = (h * 31 + d[i] + d[i + 1] * 7 + d[i + 2] * 13 + d[i + 3] * 17) >>> 0
    alpha += d[i + 3]
  }
  return alpha ? h : EMPTY
}

const seconds = t => `${t.toFixed(1).replace('.', ',')} s`

/** What the frame check found, as a sentence for the status line, or ''. */
export function warning(check, count) {
  if (check.empty === count) return 'Attention : toutes les images sont vides (transparentes) — le canvas de l\'animation n\'a rien dessiné.'
  if (check.still) return 'Attention : toutes les images sont identiques — l\'animation ne se redessine pas quand la page la place à un instant donné.'
  if (check.empty * 2 > count) return `Attention : ${check.empty} images sur ${count} sont vides (image vide à ${seconds(check.firstEmpty)}).`
  return ''
}

// ── the export bar ──────────────────────────────────────────────────────
// « Exporter » encodes then saves to /work/exports/ (a « Télécharger » link
// follows) ; its arrow opens a menu with « Exporter et télécharger ».

const $ = id => document.getElementById(id)
const startBtn = $('export-start')
const moreBtn = $('export-more')
const menu = $('export-menu')
const downloadBtn = $('export-download-now')
const cancelBtn = $('export-cancel')
const progress = $('export-progress')
const status = $('export-status')
const download = $('export-download')
let running = null

const fileName = (name, ext) => `${name.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^[^A-Za-z0-9]+/, '') || 'animation'}.${ext}`
const size = bytes => (bytes < 1e6 ? `${Math.max(1, Math.round(bytes / 1e3))} ko` : `${(bytes / 1e6).toFixed(1).replace('.', ',')} Mo`)

function reset() {
  if (download.href) URL.revokeObjectURL(download.href)
  download.removeAttribute('href')
  download.hidden = true
  progress.hidden = true
  status.textContent = ''
}

function openMenu(open) {
  menu.hidden = !open
  moreBtn.setAttribute('aria-expanded', String(open))
  if (open) downloadBtn.focus()
}

async function save(file, blob, type) {
  const res = await fetch(`/api/exports/${encodeURIComponent(file)}`, { method: 'POST', headers: { 'content-type': type }, body: blob })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return (await res.json()).path
}

/** Encodes the animation on screen, then saves it in /work/exports/, or downloads it when `toDisk`. */
async function run(toDisk) {
  openMenu(false)
  const { name, info, background } = preview.state()
  if (!name) return (status.textContent = 'Choisis d\'abord une animation.')
  if (!info) return (status.textContent = 'L\'animation n\'est pas encore prête (elle doit appeler register() de /anim-runtime.js).')
  const format = $('export-format').value
  reset()
  const why = await unsupported(format, info)
  if (why) return (status.textContent = why)
  // Where the stage was : the export leaves the animation paused on its last frame.
  const shownAt = Number.parseFloat($('preview-time').textContent) || 0
  running = new AbortController()
  startBtn.disabled = moreBtn.disabled = true
  cancelBtn.hidden = progress.hidden = false
  progress.value = 0
  status.textContent = 'Export en cours…'
  const started = performance.now()
  let step = 'encode'
  try {
    // MP4 has no transparency : transparent pixels go on black, or on green when that is the preview's background.
    const fill = format === 'mp4' ? (background === 'green' ? preview.CHROMA_GREEN : '#000') : null
    const { blob, check } = await encode({
      format,
      info,
      fill,
      frame: preview.frameAt,
      signal: running.signal,
      onProgress: p => {
        progress.value = p
        status.textContent = `Export en cours… ${Math.round(p * 100)} %`
      },
    })
    const file = fileName(name, format)
    const facts = `${info.duration.toFixed(1).replace('.', ',')} s · ${size(blob.size)} · en ${((performance.now() - started) / 1000).toFixed(1).replace('.', ',')} s`
    const warn = warning(check, Math.max(1, Math.round(info.duration * info.fps)))
    progress.hidden = true
    download.href = URL.createObjectURL(blob)
    download.download = file
    if (toDisk) {
      download.click()
      download.textContent = 'Télécharger à nouveau'
      status.textContent = `${file} téléchargé · ${facts}`
    } else {
      step = 'save'
      status.textContent = 'Enregistrement dans /work…'
      status.textContent = `Enregistré dans /work/${await save(file, blob, FORMATS[format].type)} · ${facts}`
      download.textContent = 'Télécharger'
    }
    download.hidden = false
    if (warn) status.textContent += ` — ${warn}`
  } catch (e) {
    progress.hidden = true
    // Encoded but not saved : the video is still offered.
    download.hidden = step !== 'save'
    status.textContent = e.name === 'AbortError'
      ? 'Export annulé.'
      : step === 'save'
        ? `L'enregistrement dans /work a échoué (${e.message}) : la vidéo reste téléchargeable.`
        : format === 'mp4'
          ? `L'export MP4 a échoué (${e.message}) : ce navigateur n'encode sans doute pas le H.264. Essaie WebM, ou l'export MP4 dans Chrome ou Edge.`
          : `L'export a échoué : ${e.message}`
  } finally {
    running = null
    startBtn.disabled = moreBtn.disabled = false
    cancelBtn.hidden = true
    // Give the stage back as it was : playing from where it was shown.
    preview.post({ type: 'anim:play', t: shownAt })
  }
}

// « Ajouter au prompt » : the animation on screen, as an @mention in the composer (files.js).
$('preview-mention').addEventListener('click', () => {
  const { name } = preview.state()
  if (name) document.dispatchEvent(new CustomEvent('anim:mention', { detail: { path: `animations/${name}/` } }))
})

startBtn.addEventListener('click', () => run(false))
downloadBtn.addEventListener('click', () => run(true))
moreBtn.addEventListener('click', () => openMenu(menu.hidden))
cancelBtn.addEventListener('click', () => running?.abort())
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || menu.hidden) return
  openMenu(false)
  moreBtn.focus()
})
document.addEventListener('click', e => !menu.hidden && !e.target.closest('.split') && openMenu(false))
document.addEventListener('preview-open', reset)
