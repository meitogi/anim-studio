// Motion blur, as a film camera makes it : each video frame is the average of
// N sub-frames spread over the time its shutter is open. The shutter is 180°
// (open half the frame interval, the film convention). The average is taken
// in linear light, alpha-weighted (premultiplied), so a moving edge fades
// like real light and a transparent sub-frame adds no colour, only less
// opacity (WebM keeps it).

export const SHUTTER = 0.5

/** The n sub-frame times of the video frame at t : t + (k + 0.5) / n × shutter / fps. */
export function subTimes(t, fps, n, shutter = SHUTTER) {
  const out = []
  for (let k = 0; k < n; k++) out.push(t + (((k + 0.5) / n) * shutter) / fps)
  return out
}

// sRGB byte → linear light, and linear light (16 384 steps) → sRGB byte.
const STEPS = 16384
const TO_LINEAR = new Float32Array(256)
for (let i = 0; i < 256; i++) {
  const c = i / 255
  TO_LINEAR[i] = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}
const TO_SRGB = new Uint8ClampedArray(STEPS + 1)
for (let i = 0; i <= STEPS; i++) {
  const l = i / STEPS
  TO_SRGB[i] = Math.round((l <= 0.0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - 0.055) * 255)
}

/** Adds one RGBA sub-frame (straight alpha, as getImageData gives it) to `sum` (Float32Array, same length). */
export function accumulate(sum, rgba) {
  const n = rgba.length
  for (let i = 0; i < n; i += 4) {
    const a = rgba[i + 3] / 255
    if (!a) continue
    sum[i] += TO_LINEAR[rgba[i]] * a
    sum[i + 1] += TO_LINEAR[rgba[i + 1]] * a
    sum[i + 2] += TO_LINEAR[rgba[i + 2]] * a
    sum[i + 3] += a
  }
}

/** The average of `count` accumulated sub-frames, written to `out` as straight-alpha RGBA bytes. */
export function average(sum, count, out) {
  const n = sum.length
  for (let i = 0; i < n; i += 4) {
    const a = sum[i + 3]
    if (!a) {
      out[i] = out[i + 1] = out[i + 2] = out[i + 3] = 0
      continue
    }
    const k = STEPS / a
    out[i] = TO_SRGB[Math.min(STEPS, Math.round(sum[i] * k))]
    out[i + 1] = TO_SRGB[Math.min(STEPS, Math.round(sum[i + 1] * k))]
    out[i + 2] = TO_SRGB[Math.min(STEPS, Math.round(sum[i + 2] * k))]
    out[i + 3] = Math.round((a / count) * 255)
  }
}

/**
 * A blender for width × height frames : frame(times, grab) grabs each time
 * (grab(t) resolves to an ImageBitmap, closed here) and resolves to an
 * OffscreenCanvas holding their average — the same canvas each call.
 */
export function blender(width, height) {
  const canvas = new OffscreenCanvas(width, height)
  const g = canvas.getContext('2d', { willReadFrequently: true })
  const sum = new Float32Array(width * height * 4)
  const image = g.createImageData(width, height)
  return {
    async frame(times, grab) {
      sum.fill(0)
      for (const t of times) {
        const bitmap = await grab(t)
        g.clearRect(0, 0, width, height)
        g.drawImage(bitmap, 0, 0, width, height)
        bitmap.close()
        accumulate(sum, g.getImageData(0, 0, width, height).data)
      }
      average(sum, times.length, image.data)
      g.putImageData(image, 0, 0)
      return canvas
    },
  }
}
