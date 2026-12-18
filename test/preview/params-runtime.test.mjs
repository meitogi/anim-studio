// anim-runtime 2 : the settings an animation declares (register({ params,
// build })), the saved values merged over their defaults, and the rebuild
// that keeps the time and the play state. Pure parts only, like the
// runtime's other tests : no DOM.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
	applyValues,
	describe,
	describeParams,
	handleMessage,
	mergeValues,
	serialRebuild,
} from '../../runtime/anim-runtime.js'

/**
 * A stand-in for a GSAP timeline with only the GSAP methods the runtime
 * calls : time(), paused(), seek(), pause(), play(), kill(), duration().
 */
function gsapLike(duration, log) {
	let t = 0
	let paused = false
	return {
		time: () => t,
		paused: () => paused,
		seek: (v) => {
			t = v
			log.push(['seek', v])
		},
		pause: () => {
			paused = true
			log.push(['pause'])
		},
		play: () => {
			paused = false
			log.push(['play'])
		},
		kill: () => log.push(['kill']),
		duration: () => duration,
		// test-only handle : where the timeline is, as GSAP's ticker would move it
		_at: (v) => (t = v),
	}
}

const DEFS = {
	titre: { type: 'text', label: 'Titre', value: 'Nitrites', group: 'Texte' },
	taille: { type: 'number', label: 'Taille', value: 90, min: 40, max: 160, group: 'Texte' },
	vitesse: { type: 'range', label: 'Vitesse', value: 1, min: 0.5, max: 2, step: 0.1 },
	fond: { type: 'color', label: 'Fond', value: '#1F6F5C' },
	entree: {
		type: 'select',
		label: 'Entrée',
		value: 'gauche',
		options: [{ value: 'gauche', label: 'Par la gauche' }, 'fondu', 3],
	},
	point: { type: 'boolean', label: 'Point', value: true },
}

test('params : definitions normalised — label, group, numbers, options, defaults that pass their own check', () => {
	const p = describeParams(DEFS)
	assert.deepEqual(Object.keys(p), ['titre', 'taille', 'vitesse', 'fond', 'entree', 'point'])
	assert.deepEqual(p.titre, { type: 'text', label: 'Titre', group: 'Texte', value: 'Nitrites' })
	assert.deepEqual(p.taille, { type: 'number', label: 'Taille', group: 'Texte', min: 40, max: 160, value: 90 })
	assert.deepEqual(p.vitesse, { type: 'range', label: 'Vitesse', group: '', min: 0.5, max: 2, step: 0.1, value: 1 })
	assert.equal(p.fond.value, '#1f6f5c', 'colours lower-cased')
	assert.deepEqual(p.entree.options, [
		{ value: 'gauche', label: 'Par la gauche' },
		{ value: 'fondu', label: 'fondu' },
		{ value: 3, label: '3' },
	])
	assert.equal(p.point.value, true)

	const odd = describeParams({
		sans: { type: 'text' },
		n: { type: 'number', value: 'x', min: 5 },
		r: { type: 'range' },
		c: { type: 'color', value: '#abc' },
		bad: { type: 'color', value: 'red' },
		s: { type: 'select', value: 'z', options: ['a', 'b'] },
		vide: { type: 'select', options: [] },
		b: { type: 'boolean', value: 'oui' },
		inconnu: { type: 'date', value: 1 },
		nul: null,
	})
	assert.deepEqual(
		Object.keys(odd),
		['sans', 'n', 'r', 'c', 'bad', 's', 'b'],
		'unknown types and option-less selects dropped',
	)
	assert.equal(odd.sans.label, 'sans', 'the id when no label')
	assert.equal(odd.sans.value, '')
	assert.equal(odd.n.value, 5, 'a number default outside its range is clamped')
	assert.deepEqual([odd.r.min, odd.r.max, odd.r.step, odd.r.value], [0, 100, 1, 0])
	assert.equal(odd.c.value, '#aabbcc', '#rgb widened for <input type=color>')
	assert.equal(odd.bad.value, '#000000')
	assert.equal(odd.s.value, 'a')
	assert.equal(odd.b.value, false)
	assert.deepEqual(describeParams(undefined), {})
})

test('params : saved values merged over the defaults ; unknown keys and wrong types ignored', () => {
	const p = describeParams(DEFS)
	assert.deepEqual(
		mergeValues(p, {}),
		{ titre: 'Nitrites', taille: 90, vitesse: 1, fond: '#1f6f5c', entree: 'gauche', point: true },
		'missing file = defaults',
	)
	assert.deepEqual(
		mergeValues(p, { titre: 'Sel', taille: 120, vitesse: 1.5, fond: '#FFF', entree: 3, point: false, autre: 'x' }),
		{ titre: 'Sel', taille: 120, vitesse: 1.5, fond: '#ffffff', entree: 3, point: false },
	)
	assert.deepEqual(
		mergeValues(p, { titre: 12, taille: '120', vitesse: null, fond: 'blue', entree: 'haut', point: 'false' }),
		mergeValues(p, {}),
		'every wrong type falls back to its default',
	)
	assert.equal(mergeValues(p, { taille: 999 }).taille, 160, 'numbers clamped to min / max')
	assert.equal(mergeValues(p, { taille: Infinity }).taille, 90)
	assert.deepEqual(mergeValues(p, ['Sel']), mergeValues(p, {}), 'an array is not a set of values')
	assert.deepEqual(mergeValues(p, null), mergeValues(p, {}))
})

function builtCtx(options) {
	const log = []
	const builds = []
	const ctx = {
		options: {
			fps: 30,
			...options,
			build: async (values) => {
				builds.push(values)
				log.push(['build'])
				return gsapLike(options.timelineDuration ?? 4, log)
			},
		},
		params: describeParams(options.params ?? DEFS),
		timeline: null,
		info: null,
		values: {},
		playing: true,
		t: 0,
		nextFrame: async () => {},
		capture: async () => ({}),
	}
	ctx.rebuild = serialRebuild(ctx)
	return { ctx, log, builds }
}

test('rebuild : the first build starts at 0 and plays ; a change keeps the time and the play state', async () => {
	const { ctx, log, builds } = builtCtx({})
	await ctx.rebuild({ titre: 'Sel' })
	assert.equal(builds[0].titre, 'Sel')
	assert.deepEqual(log, [['build'], ['pause'], ['seek', 0], ['play']])
	assert.equal(ctx.info.duration, 4, "no duration given : the timeline's")

	// Playing, at 1.2 s : the new timeline is put back there and plays on.
	ctx.timeline._at(1.2)
	log.length = 0
	const reply = await handleMessage({ type: 'anim:params', values: { titre: 'Sucre', taille: 100 } }, ctx)
	assert.deepEqual(
		log,
		[['kill'], ['build'], ['pause'], ['seek', 1.2], ['play']],
		'old one killed before the new one is built',
	)
	assert.equal(reply.type, 'anim:info')
	assert.deepEqual(reply.values, {
		titre: 'Sucre',
		taille: 100,
		vitesse: 1,
		fond: '#1f6f5c',
		entree: 'gauche',
		point: true,
	})
	assert.equal(reply.params.taille.label, 'Taille')
	assert.equal(reply.duration, 4)

	// Paused (the page sought a frame) : stays paused at that time.
	await handleMessage({ type: 'anim:pause' }, ctx)
	ctx.timeline._at(0.7)
	log.length = 0
	await handleMessage({ type: 'anim:params', values: { titre: 'Gras' } }, ctx)
	assert.deepEqual(log, [['kill'], ['build'], ['pause'], ['seek', 0.7]])
	assert.equal(ctx.values.taille, 90, 'values sent replace the previous ones, missing ones are defaults')
})

test("rebuild : the time is clamped to a shorter new duration ; a declared duration wins over the timeline's", async () => {
	const { ctx, log } = builtCtx({ duration: 3, timelineDuration: 10 })
	await ctx.rebuild({})
	assert.equal(ctx.info.duration, 3)
	ctx.timeline._at(9)
	log.length = 0
	await ctx.rebuild({})
	assert.deepEqual(log.slice(2, 4), [['pause'], ['seek', 3]])
})

test('rebuild : one at a time, the latest values win, nothing in between is built', async () => {
	const { ctx, builds } = builtCtx({})
	const a = ctx.rebuild({ titre: 'A' })
	ctx.rebuild({ titre: 'B' })
	const c = ctx.rebuild({ titre: 'C' })
	assert.equal(a, c, 'one running promise')
	await c
	assert.deepEqual(
		builds.map((v) => v.titre),
		['A', 'C'],
	)
	assert.equal(ctx.values.titre, 'C')
})

test('rebuild : a build that throws answers anim:error', async () => {
	const { ctx } = builtCtx({})
	await ctx.rebuild({})
	ctx.options.build = () => {
		throw new Error('pas de police')
	}
	assert.deepEqual(await handleMessage({ type: 'anim:params', values: {} }, ctx), {
		type: 'anim:error',
		message: 'pas de police',
	})
})

test("applyValues : a timeline without time() / paused() uses the runtime's own time and play state", async () => {
	const log = []
	const bare = () => ({
		seek: (t) => log.push(['seek', t]),
		pause: () => log.push(['pause']),
		play: () => log.push(['play']),
	})
	const ctx = {
		options: { duration: 2, build: bare },
		params: describeParams(DEFS),
		timeline: null,
		playing: true,
		t: 0,
		nextFrame: async () => {},
		capture: async () => ({}),
	}
	await applyValues(ctx, {})
	await handleMessage({ type: 'anim:seek', t: 1.5, id: 1 }, ctx)
	log.length = 0
	await applyValues(ctx, { titre: 'x' })
	assert.deepEqual(log, [['pause'], ['seek', 1.5]], 'paused at 1.5 s by the seek, still there')
})

test('runtime 1 : register({ timeline }) answers as before ; anim:params is ignored', async () => {
	const calls = []
	const timeline = {
		seek: (t) => calls.push(['seek', t]),
		pause: () => calls.push(['pause']),
		play: () => calls.push(['play']),
	}
	const ctx = {
		timeline,
		info: describe({ duration: 2 }),
		params: {},
		values: {},
		nextFrame: async () => {},
		capture: async () => ({}),
	}
	assert.deepEqual(await handleMessage({ type: 'anim:info' }, ctx), {
		type: 'anim:info',
		duration: 2,
		fps: 30,
		width: 1920,
		height: 1080,
		background: 'transparent',
		params: {},
		values: {},
	})
	assert.equal(await handleMessage({ type: 'anim:params', values: { titre: 'x' } }, ctx), null)
	assert.deepEqual(calls, [])
	assert.equal(await handleMessage({ type: 'anim:play', t: 1 }, ctx), null)
	assert.deepEqual(calls, [['seek', 1], ['play']])
})

test('messages before the first build are not answered', async () => {
	const { ctx } = builtCtx({})
	assert.equal(await handleMessage({ type: 'anim:info' }, ctx), null)
})

test('seek lets a GSAP timeline run its onUpdate (GSAP suppresses events unless the 2nd argument is false)', async () => {
	let drawnAt = null
	// No richer than GSAP : seek(t, suppressEvents = true) runs onUpdate only when suppressEvents is false.
	const timeline = {
		t: 0,
		pause() {},
		play() {},
		seek(t, suppressEvents = true) {
			this.t = t
			if (suppressEvents === false) drawnAt = t
		},
	}
	const ctx = { timeline, info: { duration: 8 }, nextFrame: async () => {}, capture: async () => 'bitmap' }
	const reply = await handleMessage({ type: 'anim:seek', t: 4, id: 1 }, ctx)
	assert.equal(reply.type, 'anim:frame')
	assert.equal(drawnAt, 4, 'the frame at 4 s was drawn before capture')
	drawnAt = null
	await handleMessage({ type: 'anim:play', t: 2 }, ctx)
	assert.equal(drawnAt, 2)
})

test("poster : the thumbnail's second, kept when declared, clamped to the duration, absent otherwise", async () => {
	assert.equal(describe({ duration: 4, poster: 1.5 }).poster, 1.5)
	assert.equal(describe({ duration: 4, poster: 0 }).poster, 0)
	assert.equal(describe({ duration: 4, poster: 9 }).poster, 4, 'never past the end')
	for (const poster of [undefined, -1, '2', Number.NaN])
		assert.equal('poster' in describe({ duration: 4, poster }), false, `${poster} is no poster`)
	// Through a build : anim:info carries it.
	const ctx = { options: { build: () => gsapLike(3, []), poster: 2 }, params: {}, playing: true, t: 0 }
	await applyValues(ctx, {})
	assert.equal(ctx.info.poster, 2)
	assert.equal((await handleMessage({ type: 'anim:info' }, ctx)).poster, 2)
})

test('applyValues : a GSAP-like timeline (a thenable that resolves only at its end) is used as it is, not awaited', async () => {
	// GSAP timelines have then() : `await tl` waits for the end of a paused timeline, i.e. forever.
	const log = []
	const tl = {
		then() {},
		duration: () => 2,
		time: () => 0,
		paused: () => false,
		seek: (t) => log.push(['seek', t]),
		pause: () => log.push(['pause']),
		play: () => log.push(['play']),
		kill() {},
	}
	const ctx = { options: { build: () => tl }, params: describeParams(DEFS), timeline: null, playing: true, t: 0 }
	const done = await Promise.race([
		applyValues(ctx, {}).then(() => 'built'),
		new Promise((r) => setTimeout(() => r('still waiting after 1 s'), 1000)),
	])
	assert.equal(done, 'built')
	assert.equal(ctx.timeline, tl)
	assert.equal(ctx.info.duration, 2)
	assert.deepEqual(log, [['pause'], ['seek', 0], ['play']])
	// An async build still works (it is awaited), as long as it returns a plain value.
	const plain = { seek() {}, pause() {}, play() {}, duration: () => 3 }
	ctx.options.build = async () => plain
	await applyValues(ctx, {})
	assert.equal(ctx.timeline, plain)
})
