// Aperçu's « Comme la vidéo » (web/preview.js in jsdom against the real
// index.html) : on, the stage is stepped at the export bar's frame rate
// through the anim-runtime seek protocol, with the motion blur's sub-frames
// when blur is chosen ; off, the live stage plays on. The animation's frame
// is played by a stand-in answering each anim:seek ; blender() (blur.js) is
// replaced by one with the same single method that grabs each sub-frame
// (jsdom has no OffscreenCanvas — the averaging is tested in blur.test.mjs).

import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import { subTimes } from '../../web/blur.js'

const web = new URL('../../web/', import.meta.url)
const html = readFileSync(new URL('index.html', web), 'utf8')
const source = (file) =>
	readFileSync(new URL(file, web), 'utf8')
		.replace(/^import\b[^'"]*['"][^'"]*['"]/gm, '')
		.replace(/^export /gm, '')
const windows = []
after(() => {
	for (const w of windows) w.close()
})

const PREVIEW = 'http://127.0.0.1:26301'

function page() {
	const d = new JSDOM(html, { url: 'http://127.0.0.1:26300/', runScripts: 'outside-only', pretendToBeVisual: true })
	const w = d.window
	windows.push(w)
	const blends = []
	w.subTimes = subTimes
	w.blender = (width, height) => ({
		async frame(times, grab) {
			blends.push({ width, height, times })
			for (const t of times) (await grab(t)).close()
			return { width, height }
		},
	})
	const drawn = []
	w.HTMLCanvasElement.prototype.getContext = () => ({ clearRect() {}, drawImage: (c) => drawn.push(c) })
	// The stepping loop skips the frames its clock says are late, and a loaded machine is always late :
	// the page's clock and timers are therefore the test's own. A timer fires when the test turns the
	// clock to it, never when the machine gets round to it, so what the loop asks never depends on speed.
	let clock = 0
	let timers = []
	w.setTimeout = (fn, ms = 0) => {
		timers.push({ at: clock + Math.max(0, ms), fn, giveUp: ms >= 10_000 })
		timers.sort((a, b) => a.at - b.at)
	}
	Object.defineProperty(w, 'performance', { value: { now: () => clock } })
	w.eval(source('preview.js'))
	// One turn : the promises settle, then the next timer fires (frameAt()'s 10 s give-up never does : the stand-in answers).
	const turn = async () => {
		await new Promise((r) => setImmediate(r))
		const next = timers.find((t) => !t.giveUp)
		if (!next) return false
		timers = timers.filter((t) => t !== next)
		clock = Math.max(clock, next.at)
		next.fn()
		return true
	}
	const $ = (id) => w.document.getElementById(id)
	const posts = []
	// The animation's frame (a new window each time a page loads in it) : answers each seek with a frame.
	let target = null
	const open = (name) => {
		w.eval(`open(${JSON.stringify(name)})`)
		target = $('preview-frame').contentWindow
		target.postMessage = (msg) => {
			posts.push(msg)
			if (msg.type === 'anim:seek')
				queueMicrotask(() =>
					w.dispatchEvent(
						new w.MessageEvent('message', {
							origin: PREVIEW,
							source: target,
							data: { type: 'anim:frame', t: msg.t, id: msg.id, bitmap: { close() {} } },
						}),
					),
				)
		}
	}
	const ready = (info) =>
		w.dispatchEvent(
			new w.MessageEvent('message', {
				origin: PREVIEW,
				source: target,
				data: { type: 'anim:ready', ...info, background: 'transparent', params: {}, values: {} },
			}),
		)
	const seeks = () => posts.filter((m) => m.type === 'anim:seek').map((m) => m.t)
	// Waits for what the page does, a turn at a time (turns, not milliseconds : the machine's speed is no part of it).
	const until = async (what, ok, turns = 2000) => {
		for (let n = 0; !ok(); n++) {
			if (n > turns) throw new Error(`${what} : not after ${turns} turns (seeks ${JSON.stringify(seeks())})`)
			await turn()
		}
	}
	// The stepping is at rest : every wait it had has run out and nothing more is asked.
	const settled = async () => {
		for (let n = 0; n < 5000; n++) if (!(await turn())) return
		throw new Error(`the stepping never rests (seeks ${JSON.stringify(seeks())})`)
	}
	return { w, $, posts, seeks, ready, blends, drawn, until, open, settled }
}

const INFO = { duration: 0.08, fps: 30, width: 64, height: 36 }

test('« Comme la vidéo » off : the stage plays live, nothing is seeked', async () => {
	const p = page()
	const btn = p.$('preview-asvideo')
	assert.equal(btn.getAttribute('aria-pressed'), 'false')
	assert.match(btn.title, /plus lente/, 'the tooltip says blur plays slower')
	p.open('exemple')
	p.ready(INFO)
	await p.settled()
	assert.deepEqual(p.seeks(), [])
})

test("« Comme la vidéo » on : every frame of the video at the export's frame rate, then stops on the last ; off plays on from there", async () => {
	const p = page()
	p.open('exemple')
	p.$('export-fps').value = '25'
	p.$('preview-asvideo').click()
	assert.equal(p.$('preview-asvideo').getAttribute('aria-pressed'), 'true')
	p.ready(INFO)
	await p.until('the 2 frames of 0.08 s at 25 i/s', () => p.seeks().length >= 2)
	await p.settled()
	assert.deepEqual(p.seeks(), [0, 0.04], 'frame i at i / fps, none past the end')
	assert.equal(p.$('preview-time').textContent, '0.04 s / 0.08 s')
	assert.equal(
		p.$('preview-stage').hasAttribute('data-blurred'),
		false,
		'no blur : the animation itself shows the frame',
	)

	p.$('preview-asvideo').click()
	assert.deepEqual({ ...p.posts.at(-1) }, { type: 'anim:play', t: 0.04 }, 'off : live again from the frame shown')

	// Rejouer while on : stepped again from 0, at the animation's own rate when the bar says so.
	p.$('export-fps').value = ''
	p.$('preview-asvideo').click()
	p.posts.length = 0
	p.$('preview-replay').click()
	await p.until('2 frames at 30 i/s', () => p.seeks().length >= 2)
	await p.settled()
	const want = [0, 1 / 30]
	assert.deepEqual(p.seeks(), want)
	assert.ok(!p.posts.some((m) => m.type === 'anim:play'), 'Rejouer does not start the live stage')
})

test('« Comme la vidéo » with blur : each frame is the blend of its sub-frames, drawn over the animation', async () => {
	const p = page()
	p.open('exemple')
	p.$('export-fps').value = '25'
	p.$('export-blur').value = '4'
	p.$('preview-asvideo').click()
	p.ready(INFO)
	await p.until('2 frames × 4 sub-frames', () => p.blends.length >= 2 && p.seeks().length >= 8)
	await p.settled()
	assert.deepEqual(
		p.blends.map((b) => b.times),
		[subTimes(0, 25, 4), subTimes(0.04, 25, 4)],
	)
	assert.deepEqual(p.seeks(), [...subTimes(0, 25, 4), ...subTimes(0.04, 25, 4)])
	assert.equal(p.blends[0].width, 64, "blended at the animation's size")
	assert.equal(p.$('preview-stage').hasAttribute('data-blurred'), true)
	const overlay = p.w.document.querySelector('#preview-stage canvas.stage-blur')
	assert.ok(overlay, 'a canvas over the animation')
	assert.equal(overlay.width, 64)
	assert.equal(p.drawn.length, 2)

	// The blur select changed while on : the stage follows (no blur → the animation itself again).
	p.$('export-blur').value = ''
	p.$('export-blur').dispatchEvent(new p.w.Event('change'))
	assert.equal(p.$('preview-stage').hasAttribute('data-blurred'), false)
})

test('« Comme la vidéo » : another animation opened stops the stepping ; its anim:ready starts it again from 0', async () => {
	const p = page()
	p.open('long')
	p.$('export-fps').value = '25'
	p.$('preview-asvideo').click()
	p.ready({ ...INFO, duration: 10 })
	await p.until('stepping', () => p.seeks().length >= 2)
	p.open('exemple')
	const n = p.seeks().length
	await p.settled()
	assert.ok(p.seeks().length <= n + 1, 'the old run stops (at most the seek already sent)')
	p.posts.length = 0
	p.ready(INFO)
	await p.until('2 frames', () => p.seeks().length >= 2)
	assert.deepEqual(p.seeks().slice(0, 2), [0, 0.04])
})
