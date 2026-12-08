// Video export, in this browser : the preview's runtime renders each frame,
// WebCodecs encodes it (H.264 → MP4, or VP9 with alpha → WebM) and mediabunny
// muxes the file. Nothing is encoded on the server.

import { BufferTarget, Mp4OutputFormat, Output, QUALITY_HIGH, VideoSample, VideoSampleSource, WebMOutputFormat, canEncodeVideo } from '/vendor/mediabunny.mjs'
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
 */
export async function encode({ format, info, frame, fill, onProgress, signal }) {
  const f = FORMATS[format]
  const { width, height, fps } = info
  const count = Math.max(1, Math.round(info.duration * fps))
  const output = new Output({ format: f.container(), target: new BufferTarget() })
  const source = new VideoSampleSource({ codec: f.codec, quality: QUALITY_HIGH, alpha: f.alpha, keyFrameInterval: 2 })
  output.addVideoTrack(source, { frameRate: fps })
  await output.start()
  const canvas = new OffscreenCanvas(width, height)
  const g = canvas.getContext('2d')
  const step = 1_000_000 / fps
  try {
    for (let i = 0; i < count; i++) {
      if (signal.aborted) throw new DOMException('annulé', 'AbortError')
      const bitmap = await frame(i / fps)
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
  return new Blob([output.target.buffer], { type: f.type })
}

// ── the export bar ──────────────────────────────────────────────────────

const $ = id => document.getElementById(id)
const startBtn = $('export-start')
const cancelBtn = $('export-cancel')
const progress = $('export-progress')
const status = $('export-status')
const download = $('export-download')
const saveBtn = $('export-save')
let running = null
let result = null

const fileName = (name, ext) => `${name.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^[^A-Za-z0-9]+/, '') || 'animation'}.${ext}`
const size = bytes => (bytes < 1e6 ? `${Math.max(1, Math.round(bytes / 1e3))} ko` : `${(bytes / 1e6).toFixed(1).replace('.', ',')} Mo`)

function reset() {
  if (result) URL.revokeObjectURL(download.href)
  result = null
  download.hidden = saveBtn.hidden = true
  progress.hidden = true
  status.textContent = ''
}

startBtn.addEventListener('click', async () => {
  const { name, info, background } = preview.state()
  if (!name) return (status.textContent = 'Choisis d\'abord une animation.')
  if (!info) return (status.textContent = 'L\'animation n\'est pas encore prête (elle doit appeler register() de /anim-runtime.js).')
  const format = $('export-format').value
  reset()
  const why = await unsupported(format, info)
  if (why) return (status.textContent = why)
  running = new AbortController()
  startBtn.disabled = true
  cancelBtn.hidden = progress.hidden = false
  progress.value = 0
  status.textContent = 'Export en cours…'
  const started = performance.now()
  try {
    // MP4 has no transparency : transparent pixels go on black, or on green when that is the preview's background.
    const fill = format === 'mp4' ? (background === 'green' ? preview.CHROMA_GREEN : '#000') : null
    const blob = await encode({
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
    result = { blob, file, type: FORMATS[format].type }
    download.href = URL.createObjectURL(blob)
    download.download = file
    download.hidden = saveBtn.hidden = saveBtn.disabled = false
    status.textContent = `${file} prêt · ${info.duration.toFixed(1).replace('.', ',')} s · ${size(blob.size)} · en ${((performance.now() - started) / 1000).toFixed(1).replace('.', ',')} s`
  } catch (e) {
    progress.hidden = true
    status.textContent = e.name === 'AbortError'
      ? 'Export annulé.'
      : format === 'mp4'
        ? `L'export MP4 a échoué (${e.message}) : ce navigateur n'encode sans doute pas le H.264. Essaie WebM, ou l'export MP4 dans Chrome ou Edge.`
        : `L'export a échoué : ${e.message}`
  } finally {
    running = null
    startBtn.disabled = false
    cancelBtn.hidden = true
  }
})

cancelBtn.addEventListener('click', () => running?.abort())

saveBtn.addEventListener('click', async () => {
  if (!result) return
  saveBtn.disabled = true
  try {
    const res = await fetch(`/api/exports/${encodeURIComponent(result.file)}`, { method: 'POST', headers: { 'content-type': result.type }, body: result.blob })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const { path } = await res.json()
    status.textContent = `Enregistré dans /work/${path}`
  } catch (e) {
    status.textContent = `L'enregistrement a échoué : ${e.message}`
    saveBtn.disabled = false
  }
})

document.addEventListener('preview-open', reset)
