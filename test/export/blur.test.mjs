// Motion blur's pure part (web/blur.js) : the sub-frame times over a 180°
// shutter, and the average of RGBA sub-frames in linear light, alpha-weighted.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { SHUTTER, accumulate, average, subTimes } from '../../web/blur.js'

const close = (a, b) => Math.abs(a - b) < 1e-12

test('sub-frame times : t + (k + 0.5) / n × shutter / fps, inside the first half of the frame interval', () => {
	assert.equal(SHUTTER, 0.5)
	const at30 = subTimes(1, 30, 4)
	const want = [1 + 0.5 / 4 / 60, 1 + 1.5 / 4 / 60, 1 + 2.5 / 4 / 60, 1 + 3.5 / 4 / 60]
	assert.equal(at30.length, 4)
	for (let k = 0; k < 4; k++) assert.ok(close(at30[k], want[k]), `k=${k} : ${at30[k]} ≠ ${want[k]}`)
	const at60 = subTimes(0, 60, 8)
	assert.equal(at60.length, 8)
	assert.ok(close(at60[0], 0.5 / 8 / 120))
	assert.ok(close(at60[7], 7.5 / 8 / 120))
	assert.ok(at60[7] < 0.5 / 60, 'the shutter closes at half the interval')
	for (let k = 1; k < 8; k++) assert.ok(close(at60[k] - at60[k - 1], 1 / 8 / 120), 'evenly spaced')
	assert.deepEqual(subTimes(2, 24, 1), [2 + 0.25 / 24], 'one sub-frame = the middle of the open shutter')
})

/** The average of RGBA pixel lists, through accumulate() then average(). */
function mean(...frames) {
	const sum = new Float32Array(frames[0].length)
	for (const f of frames) accumulate(sum, Uint8ClampedArray.from(f))
	const out = new Uint8ClampedArray(frames[0].length)
	average(sum, frames.length, out)
	return [...out]
}

test('average : opaque pixels mix in linear light, not in sRGB numbers', () => {
	// Black and white : half the light is sRGB 188, not 128.
	assert.deepEqual(mean([0, 0, 0, 255], [255, 255, 255, 255]), [188, 188, 188, 255])
	// The same pixel N times comes back unchanged (every byte, through the tables).
	for (let v = 0; v < 256; v++)
		assert.deepEqual(
			mean([v, 255 - v, v, 255], [v, 255 - v, v, 255], [v, 255 - v, v, 255], [v, 255 - v, v, 255]),
			[v, 255 - v, v, 255],
			`byte ${v}`,
		)
	// Red over two pixels and four sub-frames : each channel on its own.
	assert.deepEqual(
		mean(
			[255, 0, 0, 255, 0, 0, 255, 255],
			[255, 0, 0, 255, 0, 0, 255, 255],
			[0, 0, 0, 255, 0, 0, 255, 255],
			[0, 0, 0, 255, 0, 0, 255, 255],
		),
		[188, 0, 0, 255, 0, 0, 255, 255],
	)
})

test('average : alpha-weighted — a transparent sub-frame lowers the opacity, never darkens the colour', () => {
	// A red shape present in 1 sub-frame out of 4 (moving away) : red at 25 % opacity, not dark red.
	assert.deepEqual(mean([255, 0, 0, 255], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]), [255, 0, 0, 64])
	// Transparent pixels' colour bytes are ignored (canvas gives garbage there).
	assert.deepEqual(mean([0, 255, 0, 255], [12, 34, 56, 0]), [0, 255, 0, 128])
	// Nothing anywhere : fully transparent, zero colour.
	assert.deepEqual(mean([9, 9, 9, 0], [200, 1, 1, 0]), [0, 0, 0, 0])
	// Two half-transparent colours : the colour is their linear mix, the opacity their mean.
	assert.deepEqual(mean([255, 0, 0, 128], [0, 0, 255, 128]), [188, 0, 188, 128])
	// Unequal opacities weight the colour : white at 255 + black at 85 → three parts white, one black.
	const [r, , , a] = mean([255, 255, 255, 255], [0, 0, 0, 85])
	assert.equal(a, 170)
	assert.equal(r, 225, 'linear 0.75 → sRGB 225')
})
