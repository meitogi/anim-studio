// anim-runtime 1
// The bridge between an animation and the anim-studio page. The number on the
// first line is this file's version : anim-studio replaces /work/anim-runtime.js
// when the copy in its image has a higher one. Do not edit this copy.
//
//   import { register } from '/anim-runtime.js'
//   register({ timeline, duration, fps, width, height, background })
//
// `timeline` : a GSAP timeline, or any object with seek(t) / pause() / play()
// (and time() if it has one). The page drives it with window.postMessage :
//   { type: 'anim:info' }          → { type: 'anim:info', duration, fps, width, height, background }
//   { type: 'anim:seek', t, id }   → pause, seek, two frames, then
//                                    { type: 'anim:frame', t, id, bitmap } (an ImageBitmap of the canvas)
//   { type: 'anim:play', t? }      → seek to t if given, then play
//   { type: 'anim:pause' }
// It also announces itself : { type: 'anim:ready', …info } once registered, and
// { type: 'anim:time', t } about ten times a second while it plays.
// A page URL ending in ?thumb pauses the animation at its middle.

const DEFAULTS = { duration: 5, fps: 30, width: 1920, height: 1080, background: 'transparent' }
const FPS = { 24: true, 25: true, 30: true, 60: true }

/** The animation's description, defaults filled in, values checked. */
export function describe(options) {
	const out = { duration: DEFAULTS.duration, fps: DEFAULTS.fps, width: DEFAULTS.width, height: DEFAULTS.height, background: DEFAULTS.background }
	const { duration, fps, width, height, background } = options
	if (duration > 0) out.duration = Number(duration)
	if (FPS[fps]) out.fps = Number(fps)
	if (width > 0) out.width = Math.round(width)
	if (height > 0) out.height = Math.round(height)
	if (typeof background === 'string' && background) out.background = background
	return out
}

/**
 * Answers one message from the page. Pure apart from what `ctx` does :
 * ctx.timeline, ctx.info, ctx.nextFrame() (resolves after one frame),
 * ctx.capture() (resolves to an ImageBitmap). Returns the reply, or null.
 */
export async function handleMessage(msg, ctx) {
	const { timeline, info } = ctx
	switch (msg?.type) {
		case 'anim:info':
			return { type: 'anim:info', ...info }
		case 'anim:seek': {
			const t = Math.min(Math.max(Number(msg.t) || 0, 0), info.duration)
			timeline.pause()
			timeline.seek(t)
			await ctx.nextFrame()
			await ctx.nextFrame()
			try {
				return { type: 'anim:frame', t, id: msg.id, bitmap: await ctx.capture() }
			} catch (e) {
				return { type: 'anim:error', t, id: msg.id, message: String(e?.message || e) }
			}
		}
		case 'anim:play':
			if (msg.t !== undefined) timeline.seek(Math.min(Math.max(Number(msg.t) || 0, 0), info.duration))
			timeline.play()
			return null
		case 'anim:pause':
			timeline.pause()
			return null
	}
	return null
}

// One frame, or 100 ms when the frame is not being drawn (hidden tab or iframe).
const nextFrame = () => new Promise(resolve => {
	const done = () => {
		clearTimeout(timer)
		resolve()
	}
	const timer = setTimeout(done, 100)
	requestAnimationFrame(done)
})

let registered = null

export function register(options) {
	if (registered) return
	const { timeline } = options
	const info = describe(options)
	const canvas = document.querySelector('canvas')
	if (!canvas) throw new Error('anim-runtime : the page has no <canvas>')
	if (canvas.width !== info.width) canvas.width = info.width
	if (canvas.height !== info.height) canvas.height = info.height
	// The canvas fills the frame without distortion ; what is around it stays
	// transparent, so the page's chosen background shows through.
	const root = document.documentElement
	root.style.colorScheme = 'light dark'
	root.style.background = document.body.style.background = 'transparent'
	document.body.style.margin = '0'
	document.body.style.overflow = 'hidden'
	Object.assign(canvas.style, { display: 'block', width: '100vw', height: '100vh', objectFit: 'contain' })

	const ctx = { timeline, info, nextFrame, capture: () => createImageBitmap(canvas) }
	registered = ctx

	window.addEventListener('message', async event => {
		if (event.source !== window.parent || window.parent === window) return
		const reply = await handleMessage(event.data, ctx)
		if (!reply) return
		const transfer = reply.bitmap ? [reply.bitmap] : []
		event.source.postMessage(reply, event.origin, transfer)
	})

	// Only the animation's own numbers leave the frame unsolicited.
	const announce = msg => window.parent !== window && window.parent.postMessage(msg, '*')
	if (new URLSearchParams(location.search).has('thumb')) {
		timeline.pause()
		timeline.seek(info.duration / 2)
	}
	announce({ type: 'anim:ready', ...info })
	if (typeof timeline.time === 'function') {
		let last = -1
		setInterval(() => {
			const t = timeline.time()
			if (t !== last) announce({ type: 'anim:time', t })
			last = t
		}, 100)
	}
}
