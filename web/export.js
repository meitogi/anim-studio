// Video export, in this browser : the preview's runtime renders each frame,
// WebCodecs encodes it (H.264 → MP4, or VP9 with alpha → WebM) and mediabunny
// muxes the file. Nothing is encoded on the server. The export bar only adds
// a job to the queue (queue.js), which runs it in its own hidden frame.

import { BufferTarget, Mp4OutputFormat, Output, Quality, VideoSample, VideoSampleSource, WebMOutputFormat, canEncodeVideo } from '/vendor/mediabunny.mjs'
import * as preview from './preview.js'
import { blender, subTimes } from './blur.js'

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
 * `blur` (4 or 8 ; 0 = none) makes each frame the average of that many
 * sub-frames over a 180° shutter (blur.js).
 * Resolves to { blob, check } : check.still when every frame came out the
 * same, check.empty / check.firstEmpty for fully transparent frames.
 */
export async function encode({ format, info, frame, fill, blur = 0, onProgress, signal }) {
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
  const mix = blur > 1 ? blender(width, height) : null
  let first = null
  try {
    for (let i = 0; i < count; i++) {
      if (signal.aborted) throw new DOMException('annulé', 'AbortError')
      const t = i / fps
      const image = mix ? await mix.frame(subTimes(t, fps, blur), frame) : await frame(t)
      const sig = signature(image)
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
      g.drawImage(image, 0, 0, width, height)
      if (!mix) image.close()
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
function signature(image) {
  thumb ||= new OffscreenCanvas(32, 18).getContext('2d', { willReadFrequently: true })
  thumb.clearRect(0, 0, 32, 18)
  thumb.drawImage(image, 0, 0, 32, 18)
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
// « Exporter » adds a job to the queue (saved to /work/exports/ when it
// ends) ; its arrow opens a menu with « Exporter et télécharger ». The job
// takes the animation, the format, the Réglages values on screen and the
// background, and runs in queue.js : Aperçu stays free meanwhile.

const $ = id => document.getElementById(id)
const moreBtn = $('export-more')
const menu = $('export-menu')
const downloadBtn = $('export-download-now')
const status = $('export-status')
const blurSelect = $('export-blur')

/** What motion blur costs, said on the bar. */
export const slower = n => `Flou de mouvement ×${n} : l'export prend environ ${n} fois plus de temps.`

/** The video's file name : the animation's, plus the blur variant (`-flou4`) ; the server adds -2, -3… when it is taken. */
export const fileName = (name, ext, blur = 0) => `${name.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^[^A-Za-z0-9]+/, '') || 'animation'}${blur ? `-flou${blur}` : ''}.${ext}`
export const size = bytes => (bytes < 1e6 ? `${Math.max(1, Math.round(bytes / 1e3))} ko` : `${(bytes / 1e6).toFixed(1).replace('.', ',')} Mo`)

function openMenu(open) {
  menu.hidden = !open
  moreBtn.setAttribute('aria-expanded', String(open))
  if (open) downloadBtn.focus()
}

/** Saves the video in /work/exports/ ; resolves to its path under /work. */
export async function save(file, blob) {
  const res = await fetch(`/api/exports/${encodeURIComponent(file)}`, { method: 'POST', headers: { 'content-type': blob.type }, body: blob })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return (await res.json()).path
}

/** Queues the animation on screen ; `toDisk` downloads it when done instead of only saving it. */
async function add(toDisk) {
  openMenu(false)
  const { name, info, values, background } = preview.state()
  if (!name) return (status.textContent = 'Choisis d\'abord une animation.')
  if (!info) return (status.textContent = 'L\'animation n\'est pas encore prête (elle doit appeler register() de /anim-runtime.js).')
  const format = $('export-format').value
  // The video's frame rate : the animation's own, or one picked here (each frame is computed at its time, not repeated).
  const fps = Number($('export-fps').value) || info.fps
  const blur = Number(blurSelect.value) || 0
  const why = await unsupported(format, { ...info, fps })
  if (why) return (status.textContent = why)
  // MP4 has no transparency : transparent pixels go on black, or on green when that is the preview's background.
  const fill = format === 'mp4' ? (background === 'green' ? preview.CHROMA_GREEN : '#000') : null
  document.dispatchEvent(new CustomEvent('anim:export', { detail: { name, format, fps, blur, values: { ...values }, fill, toDisk } }))
  status.textContent = `${fileName(name, format, blur)} ajouté aux exports : tu peux continuer pendant l'encodage.${blur ? ` ${slower(blur)}` : ''}`
  $('export-queue').hidden = false
}

// « Ajouter au prompt » : the animation on screen, as an @mention in the composer (files.js).
$('preview-mention').addEventListener('click', () => {
  const { name } = preview.state()
  if (name) document.dispatchEvent(new CustomEvent('anim:mention', { detail: { path: `animations/${name}/` } }))
})

$('export-start').addEventListener('click', () => add(false))
blurSelect.addEventListener('change', () => (status.textContent = blurSelect.value ? slower(blurSelect.value) : ''))
downloadBtn.addEventListener('click', () => add(true))
moreBtn.addEventListener('click', () => openMenu(menu.hidden))
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || menu.hidden) return
  openMenu(false)
  moreBtn.focus()
})
document.addEventListener('click', e => !menu.hidden && !e.target.closest('.split') && openMenu(false))
document.addEventListener('preview-open', () => (status.textContent = ''))
