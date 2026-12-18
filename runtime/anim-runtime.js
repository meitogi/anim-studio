// anim-runtime 5
// The bridge between an animation and the anim-studio page. The number on the
// first line is this file's version : anim-studio replaces /work/anim-runtime.js
// when the copy in its image has a higher one. Do not edit this copy.
//
//   import { register } from '/anim-runtime.js'
//   register({ params, build, duration, fps, width, height, background, poster })
//   register({ timeline, duration, fps, width, height, background })   (version 1, still works)
//
// `params` : the animation's settings, keyed by id —
//   { type: 'text' | 'number' | 'range' | 'color' | 'select' | 'boolean',
//     label, value (the default), min, max, step, options, group }
// `build(values)` : makes the timeline from the current values (it may be
// async) and returns it. The runtime calls it once with the saved values
// (./params.json next to the page ; missing = the defaults ; unknown keys and
// wrong types ignored), plays the timeline, and calls it again each time the
// page changes a value : the old timeline is killed first, the new one is
// put back at the same time and play state. `build` resets whatever the
// animation draws from (its state object, its scene) ; keep costly things
// (renderer, fonts, textures) outside it. `duration` may be left out : the
// timeline's duration() is used.
// `timeline` : a GSAP timeline, or any object with seek(t) / pause() / play()
// (and time() / paused() / kill() / duration() when it has them).
//
// The page drives it with window.postMessage :
//   { type: 'anim:info' }          → { type: 'anim:info', duration, fps, width, height, background, params, values }
//   { type: 'anim:seek', t, id }   → pause, seek, two frames, then
//                                    { type: 'anim:frame', t, id, bitmap } (an ImageBitmap of the canvas)
//   { type: 'anim:play', t? }      → seek to t if given, then play
//   { type: 'anim:pause' }
//   { type: 'anim:params', values } → rebuild with these values, then the anim:info reply
//                                    (or { type: 'anim:error', message })
// It also announces itself : { type: 'anim:ready', …info } once registered, and
// { type: 'anim:time', t } about ten times a second while it plays.
// `poster` (optional) : the time, in seconds, of the frame the gallery shows
// as the thumbnail ; 40 % of the duration when left out.
// A page URL ending in ?thumb pauses the animation at that frame.

const DEFAULTS = { duration: 5, fps: 30, width: 1920, height: 1080, background: 'transparent' }
const FPS = { 24: true, 25: true, 30: true, 60: true }
const TYPES = { text: true, number: true, range: true, color: true, select: true, boolean: true }

/** The animation's description, defaults filled in, values checked. */
export function describe(options) {
	const out = {
		duration: DEFAULTS.duration,
		fps: DEFAULTS.fps,
		width: DEFAULTS.width,
		height: DEFAULTS.height,
		background: DEFAULTS.background,
	}
	const { duration, fps, width, height, background, poster } = options
	if (duration > 0) out.duration = Number(duration)
	if (FPS[fps]) out.fps = Number(fps)
	if (width > 0) out.width = Math.round(width)
	if (height > 0) out.height = Math.round(height)
	if (typeof background === 'string' && background) out.background = background
	if (finite(poster) && poster >= 0) out.poster = Math.min(poster, out.duration)
	return out
}

const finite = (v) => typeof v === 'number' && Number.isFinite(v)
const scalar = (v) => typeof v === 'string' || finite(v)

/** `v` checked against one normalised definition : the value to use, or undefined. */
export function coerceValue(def, v) {
	switch (def.type) {
		case 'text':
			return typeof v === 'string' ? v : undefined
		case 'number':
		case 'range':
			if (!finite(v)) return undefined
			if (def.min !== undefined && v < def.min) return def.min
			if (def.max !== undefined && v > def.max) return def.max
			return v
		case 'color': {
			if (typeof v !== 'string') return undefined
			if (/^#[0-9a-f]{6}$/i.test(v)) return v.toLowerCase()
			const m = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(v)
			return m ? `#${m[1]}${m[1]}${m[2]}${m[2]}${m[3]}${m[3]}`.toLowerCase() : undefined
		}
		case 'select':
			for (const o of def.options) if (o.value === v) return v
			return undefined
		case 'boolean':
			return typeof v === 'boolean' ? v : undefined
	}
	return undefined
}

/**
 * The definitions as the page gets them : known types only, a label (the id
 * when missing), a group ('' when none), numbers where numbers are expected,
 * select options as { value, label }, and a default that passes its own check.
 */
export function describeParams(defs) {
	const out = {}
	if (!defs || typeof defs !== 'object') return out
	for (const id in defs) {
		const d = defs[id]
		if (!d || !TYPES[d.type]) continue
		const p = {
			type: d.type,
			label: typeof d.label === 'string' && d.label ? d.label : id,
			group: typeof d.group === 'string' ? d.group : '',
		}
		if (d.type === 'number' || d.type === 'range') {
			if (finite(d.min)) p.min = d.min
			if (finite(d.max)) p.max = d.max
			if (finite(d.step) && d.step > 0) p.step = d.step
			if (d.type === 'range') {
				if (p.min === undefined) p.min = 0
				if (p.max === undefined) p.max = 100
				if (p.step === undefined) p.step = (p.max - p.min) / 100
			}
		}
		if (d.type === 'select') {
			p.options = []
			for (const o of Array.isArray(d.options) ? d.options : []) {
				if (scalar(o)) p.options.push({ value: o, label: String(o) })
				else if (o && scalar(o.value))
					p.options.push({ value: o.value, label: typeof o.label === 'string' && o.label ? o.label : String(o.value) })
			}
			if (!p.options.length) continue
		}
		const value = coerceValue(p, d.value)
		p.value = value !== undefined ? value : fallback(p)
		out[id] = p
	}
	return out
}

function fallback(p) {
	switch (p.type) {
		case 'text':
			return ''
		case 'number':
			return coerceValue(p, 0)
		case 'range':
			return p.min
		case 'color':
			return '#000000'
		case 'select':
			return p.options[0].value
	}
	return false
}

/** One value per definition : the saved one when it passes the check, else the default. */
export function mergeValues(params, saved) {
	const out = {}
	const has = saved && typeof saved === 'object' && !Array.isArray(saved)
	for (const id in params) {
		const p = params[id]
		const v = has && Object.hasOwn(saved, id) ? coerceValue(p, saved[id]) : undefined
		out[id] = v !== undefined ? v : p.value
	}
	return out
}

/** What anim:info and anim:ready carry. */
const infoMessage = (type, ctx) => ({ type, ...ctx.info, params: ctx.params, values: ctx.values })

/**
 * Builds the timeline from `raw` values (merged with the defaults), in place
 * of the current one : same time, same play state ; the first build starts
 * at 0, playing. ctx.options.build makes the timeline ; ctx.t and
 * ctx.playing stand in for a timeline without time() / paused().
 */
export async function applyValues(ctx, raw) {
	const values = mergeValues(ctx.params, raw)
	const old = ctx.timeline
	let t = 0
	let playing = ctx.playing
	if (old) {
		t = typeof old.time === 'function' ? old.time() : ctx.t
		if (typeof old.paused === 'function') playing = !old.paused()
		if (typeof old.kill === 'function') old.kill()
	}
	// A GSAP timeline is a thenable that resolves at its end : awaiting it would wait
	// forever on a paused one. Only a real promise (an async build) is awaited.
	let timeline = ctx.options.build(values)
	if (timeline instanceof Promise) timeline = await timeline
	const { duration } = ctx.options
	ctx.info = describe({
		...ctx.options,
		duration: duration > 0 ? duration : typeof timeline.duration === 'function' ? timeline.duration() : undefined,
	})
	ctx.timeline = timeline
	ctx.values = values
	ctx.t = Math.min(t, ctx.info.duration)
	timeline.pause()
	timeline.seek(ctx.t, false)
	if (playing) timeline.play()
	ctx.playing = playing
}

/**
 * Answers one message from the page. Pure apart from what `ctx` does :
 * ctx.timeline, ctx.info, ctx.nextFrame() (resolves after one frame),
 * ctx.capture() (resolves to an ImageBitmap), ctx.rebuild(values) (applies
 * them). Returns the reply, or null.
 */
export async function handleMessage(msg, ctx) {
	const { timeline, info } = ctx
	if (!timeline) return null
	switch (msg?.type) {
		case 'anim:info':
			return infoMessage('anim:info', ctx)
		case 'anim:seek': {
			const t = Math.min(Math.max(Number(msg.t) || 0, 0), info.duration)
			timeline.pause()
			timeline.seek(t, false)
			ctx.playing = false
			ctx.t = t
			await ctx.nextFrame()
			await ctx.nextFrame()
			try {
				return { type: 'anim:frame', t, id: msg.id, bitmap: await ctx.capture() }
			} catch (e) {
				return { type: 'anim:error', t, id: msg.id, message: String(e?.message || e) }
			}
		}
		case 'anim:play':
			if (msg.t !== undefined) {
				ctx.t = Math.min(Math.max(Number(msg.t) || 0, 0), info.duration)
				timeline.seek(ctx.t, false)
			}
			timeline.play()
			ctx.playing = true
			return null
		case 'anim:pause':
			timeline.pause()
			ctx.playing = false
			return null
		case 'anim:params':
			if (!ctx.rebuild) return null
			try {
				await ctx.rebuild(msg.values)
				return infoMessage('anim:info', ctx)
			} catch (e) {
				return { type: 'anim:error', message: String(e?.message || e) }
			}
	}
	return null
}

/** Rebuilds one at a time ; values sent during a rebuild are merged into the next one, the latest wins. */
export function serialRebuild(ctx) {
	let latest = null
	let running = null
	return (values) => {
		latest = values
		running ||= (async () => {
			try {
				while (latest) {
					const v = latest
					latest = null
					await applyValues(ctx, v)
				}
			} finally {
				running = null
			}
		})()
		return running
	}
}

// One frame, or 100 ms when the frame is not being drawn (hidden tab or iframe).
const nextFrame = () =>
	new Promise((resolve) => {
		const done = () => {
			clearTimeout(timer)
			resolve()
		}
		const timer = setTimeout(done, 100)
		requestAnimationFrame(done)
	})

/** ./params.json next to the page, or {} when there is none. */
async function loadSaved() {
	try {
		const res = await fetch(new URL('params.json', location.href), { cache: 'no-store' })
		return res.ok ? await res.json() : {}
	} catch {
		return {}
	}
}

let registered = null

const SLOW_BUILD =
	"build() n'a pas rendu la main en 10 s : s'il est async et renvoie une timeline GSAP, il attend la fin de la timeline. Rends build() synchrone et fais les attentes (polices, images) avant register()."

export function register(options) {
	if (registered) return
	const canvas = document.querySelector('canvas')
	if (!canvas) throw new Error('anim-runtime : the page has no <canvas>')
	const size = describe(options)
	if (canvas.width !== size.width) canvas.width = size.width
	if (canvas.height !== size.height) canvas.height = size.height
	// The canvas fills the frame without distortion ; what is around it stays
	// transparent, so the page's chosen background shows through.
	const root = document.documentElement
	root.style.colorScheme = 'light dark'
	root.style.background = document.body.style.background = 'transparent'
	document.body.style.margin = '0'
	document.body.style.overflow = 'hidden'
	Object.assign(canvas.style, { display: 'block', width: '100vw', height: '100vh', objectFit: 'contain' })

	const built = typeof options.build === 'function'
	const ctx = {
		options,
		timeline: built ? null : options.timeline,
		info: built ? null : size,
		params: built ? describeParams(options.params) : {},
		values: {},
		playing: true,
		t: 0,
		nextFrame,
		capture: () => createImageBitmap(canvas),
	}
	if (built) ctx.rebuild = serialRebuild(ctx)
	registered = ctx

	window.addEventListener('message', async (event) => {
		if (event.source !== window.parent || window.parent === window) return
		const reply = await handleMessage(event.data, ctx)
		if (!reply) return
		const transfer = reply.bitmap ? [reply.bitmap] : []
		event.source.postMessage(reply, event.origin, transfer)
	})

	// Only the animation's own numbers leave the frame unsolicited.
	const announce = (msg) => window.parent !== window && window.parent.postMessage(msg, '*')
	const start = async () => {
		// An async build that returns a GSAP timeline waits for its end : say so instead of
		// leaving the page « En attente de l'animation » with nothing in the console.
		const slow = setTimeout(() => announce({ type: 'anim:error', message: SLOW_BUILD }), 10_000)
		try {
			if (built) await ctx.rebuild(await loadSaved())
		} finally {
			clearTimeout(slow)
		}
		const { timeline, info } = ctx
		if (new URLSearchParams(location.search).has('thumb')) {
			timeline.pause()
			timeline.seek(info.poster ?? info.duration * 0.4, false)
			ctx.playing = false
		}
		announce(infoMessage('anim:ready', ctx))
		let last = -1
		setInterval(() => {
			const tl = ctx.timeline
			if (typeof tl.time !== 'function') return
			const t = tl.time()
			if (t !== last) announce({ type: 'anim:time', t })
			last = t
		}, 100)
	}
	start().catch((e) => {
		console.error(`anim-runtime : ${e?.message || e}`)
		announce({ type: 'anim:error', message: String(e?.message || e) })
	})
}
