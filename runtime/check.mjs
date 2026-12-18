#!/usr/bin/env node
// Checks that an animation really starts, the way the studio's Aperçu needs it :
// its module runs, register() is reached, the runtime announces « anim:ready »,
// and the timeline can be placed at several times without an error. Claude runs it
// before writing « Animation prête » ; it has no browser, this is the next best
// thing : the real anim-runtime.js and the real libraries (gsap…), with a stand-in
// document and a 2D canvas that only counts what is drawn.
//
//   node /opt/anim-studio/runtime/check.mjs animations/<nom>
//
// Exit 0 : OK. Exit 1 : the animation does not start or fails at a time (the
// message says why). Exit 2 : not checkable here (WebGL, a <script src> from the
// network) — look at it in Aperçu instead.

import { readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs'
import { join, resolve, dirname } from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { registerHooks } from 'node:module'
import { packsNodeResolve } from './packs.mjs'

// A pack's import resolves here as in Aperçu : after the folder and the toolkit, from the pack store.
registerHooks({ resolve: packsNodeResolve() })

const arg = process.argv[2]
if (!arg) {
	console.log('Usage : node /opt/anim-studio/runtime/check.mjs animations/<nom>')
	process.exit(1)
}
const dir = resolve(arg)
const html = join(dir, 'index.html')
if (!existsSync(html)) {
	console.log(`ÉCHEC : ${html} n'existe pas.`)
	process.exit(1)
}
const RUNTIME = pathToFileURL(join(dirname(fileURLToPath(import.meta.url)), 'anim-runtime.js')).href
// ANIM_CHECK_READY_MS : another wait for « ready » than 15 s (the tests' own, shorter).
const READY_MS = Number(process.env.ANIM_CHECK_READY_MS) || 15_000
const source = readFileSync(html, 'utf8')

/** Prints « ÉCHEC : msg » and exits 1. */
const fail = (msg) => {
	console.log(`ÉCHEC : ${msg}`)
	process.exit(1)
}
/** Prints « NON VÉRIFIABLE ICI : msg » and exits 2. */
const notHere = (msg) => {
	console.log(`NON VÉRIFIABLE ICI : ${msg} Regarde l'animation dans Aperçu.`)
	process.exit(2)
}

// ── the module ──────────────────────────────────────────────────────────
const scripts = [...source.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
const module = scripts.find((m) => /type\s*=\s*["']module["']/i.test(m[1]))
if (!module) fail('pas de <script type="module"> dans index.html.')
let code = module[2]
const src = /\bsrc\s*=\s*["']([^"']+)["']/i.exec(module[1])
if (src) {
	if (/^https?:/i.test(src[1])) notHere(`le script vient de ${src[1]}.`)
	code = readFileSync(join(dir, src[1].replace(/^\//, '')), 'utf8')
}
// Vite's CSS imports (fonts) have no meaning here ; the runtime is the image's own.
code = code
	.replace(/^\s*import\s+['"][^'"]+\.css['"]\s*;?\s*$/gm, '')
	.replace(/(from\s+|import\s*\(\s*)(['"])\/anim-runtime\.js\2/g, `$1'${RUNTIME}'`)

const canvasTag = /<canvas\b([^>]*)>/i.exec(source)
/** The number in the <canvas> tag's attribute `name`, or 0. */
const attr = (name) => Number(new RegExp(`\\b${name}\\s*=\\s*["']?(\\d+)`, 'i').exec(canvasTag?.[1] || '')?.[1]) || 0

// ── a stand-in document ─────────────────────────────────────────────────
let drawn = 0
const DRAWS = {
	fill: 1,
	stroke: 1,
	fillRect: 1,
	strokeRect: 1,
	fillText: 1,
	strokeText: 1,
	drawImage: 1,
	putImageData: 1,
}
/** A stand-in 2D context : every call accepted, the drawing ones counted. */
function context2d(canvas) {
	const state = { canvas }
	/** A gradient that takes its colour stops and does nothing. */
	const gradient = () => ({ addColorStop() {} })
	return new Proxy(state, {
		get(t, k) {
			if (k in t) return t[k]
			if (k === 'measureText')
				return (text) => ({ width: String(text).length * 10, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 })
			if (k === 'createLinearGradient' || k === 'createRadialGradient' || k === 'createConicGradient') return gradient
			if (k === 'createPattern') return () => ({ setTransform() {} })
			if (k === 'getImageData' || k === 'createImageData')
				return (x, y, w = 1, h = 1) => ({ width: w, height: h, data: new Uint8ClampedArray(Math.max(1, w * h) * 4) })
			if (k === 'getTransform') return () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 })
			if (k === 'isPointInPath' || k === 'isPointInStroke') return () => false
			if (k === 'getLineDash') return () => []
			return (...a) => {
				if (DRAWS[k]) drawn++
			}
		},
		set(t, k, v) {
			t[k] = v
			return true
		},
	})
}
/** A stand-in element `tag` ; a canvas has a 2D context and no other. */
function element(tag) {
	const e = {
		tagName: tag.toUpperCase(),
		style: {},
		dataset: {},
		children: [],
		setAttribute() {},
		getAttribute: () => null,
		appendChild: (c) => c,
		append() {},
		remove() {},
		addEventListener() {},
		removeEventListener() {},
		getBoundingClientRect: () => ({
			left: 0,
			top: 0,
			width: e.width || 0,
			height: e.height || 0,
			right: e.width || 0,
			bottom: e.height || 0,
		}),
	}
	if (tag === 'canvas') {
		e.width = 300
		e.height = 150
		e.getContext = (type) => {
			if (type === '2d') return (e._2d ||= context2d(e))
			notHere(`l'animation utilise ${type} (WebGL ou autre), que ce test n'a pas.`)
		}
		e.toDataURL = () => 'data:,'
	}
	return e
}
const canvas = element('canvas')
canvas.width = attr('width') || 300
canvas.height = attr('height') || 150
const listeners = {}
const sent = []
const parent = { postMessage: (msg) => sent.push(msg) }
const doc = {
	documentElement: element('html'),
	body: element('body'),
	head: element('head'),
	querySelector: (s) => (/canvas/i.test(s) ? canvas : null),
	querySelectorAll: (s) => (/canvas/i.test(s) ? [canvas] : []),
	getElementById: () => null,
	createElement: (tag) => element(String(tag).toLowerCase()),
	createElementNS: (ns, tag) => element(String(tag).toLowerCase()),
	addEventListener() {},
	removeEventListener() {},
	fonts: { load: async () => [{}], ready: Promise.resolve(), check: () => true, add() {}, status: 'loaded' },
	visibilityState: 'visible',
	hidden: false,
}
Object.assign(globalThis, {
	window: globalThis,
	self: globalThis,
	parent,
	document: doc,
	location: { href: pathToFileURL(html).href, search: '', origin: 'http://check', pathname: '/' },
	addEventListener: (type, fn) => (listeners[type] ||= []).push(fn),
	removeEventListener() {},
	requestAnimationFrame: (fn) => setTimeout(() => fn(performance.now()), 16),
	cancelAnimationFrame: (id) => clearTimeout(id),
	createImageBitmap: async () => ({ close() {} }),
	devicePixelRatio: 1,
	innerWidth: canvas.width,
	innerHeight: canvas.height,
	getComputedStyle: () => ({ getPropertyValue: () => '' }),
	Image: class {
		/** Loads at once : onload runs on the next turn. */
		set src(v) {
			this._src = v
			setTimeout(() => this.onload?.(), 0)
		}
		get src() {
			return this._src
		}
		width = 100
		height = 100
		decode = async () => {}
		/** A « load » listener runs on the next turn. */
		addEventListener(type, fn) {
			if (type === 'load') setTimeout(fn, 0)
		}
	},
})
const realFetch = globalThis.fetch
globalThis.fetch = async (url, opts) => {
	const u = String(url)
	if (u.startsWith('file:')) {
		const path = fileURLToPath(u)
		if (!existsSync(path)) return { ok: false, status: 404, json: async () => ({}), text: async () => '' }
		const body = readFileSync(path)
		return {
			ok: true,
			status: 200,
			json: async () => JSON.parse(body),
			text: async () => String(body),
			arrayBuffer: async () => body.buffer,
		}
	}
	return realFetch(url, opts)
}
const problems = []
process.on('unhandledRejection', (e) => problems.push(String(e?.message || e)))
process.on('uncaughtException', (e) => problems.push(String(e?.message || e)))
/** Sends `data` to the page as its parent would. */
const post = (data) => {
	for (const fn of listeners.message || []) fn({ data, source: parent, origin: 'http://check' })
}
/** The first message of the page `test` accepts in `ms`, or null on a problem. */
const waitFor = async (test, ms) => {
	const end = Date.now() + ms
	while (Date.now() < end) {
		const hit = sent.find(test)
		if (hit) return hit
		if (problems.length) return null
		await new Promise((r) => setTimeout(r, 50))
	}
	return null
}

// ── run ─────────────────────────────────────────────────────────────────
// Next to index.html, so `import 'gsap'` resolves like in Aperçu (the folder's own
// node_modules first, then /work's, then the image's).
const tmp = join(dir, `.check-${process.pid}.mjs`)
writeFileSync(tmp, code)
// fail() and notHere() exit from inside the module too (a getContext('webgl2') at load).
process.on('exit', () => rmSync(tmp, { force: true }))
try {
	await Promise.race([
		import(pathToFileURL(tmp).href),
		new Promise((_, reject) =>
			setTimeout(
				() =>
					reject(
						new Error(
							'le script ne finit pas de se charger en 15 s (une attente qui ne se termine jamais avant register() ?)',
						),
					),
				READY_MS,
			),
		),
	])
} catch (e) {
	rmSync(tmp, { force: true })
	fail(`le script s'arrête sur une erreur : ${e?.message || e}`)
}
rmSync(tmp, { force: true })

const ready = await waitFor(
	(m) => m?.type === 'anim:ready' || (m?.type === 'anim:error' && m.id === undefined),
	READY_MS,
)
if (problems.length) fail(problems[0])
if (!ready)
	fail(
		`l'animation ne dit jamais qu'elle est prête en ${READY_MS / 1000} s : register() n'est pas appelé, ou build() ne rend pas la main (build ne doit pas être async).`,
	)
if (ready.type === 'anim:error') fail(ready.message)

const { duration, fps, width, height } = ready
const times = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(duration * f * 100) / 100)
const before = drawn
for (let i = 0; i < times.length; i++) {
	post({ type: 'anim:seek', t: times[i], id: 900 + i })
	const reply = await waitFor((m) => m?.id === 900 + i, 5000)
	if (problems.length) fail(`à ${times[i]} s : ${problems[0]}`)
	if (!reply) fail(`à ${times[i]} s, l'image ne vient pas (pas de réponse en 5 s).`)
	if (reply.type === 'anim:error') fail(`à ${times[i]} s : ${reply.message}`)
}
if (drawn === before && drawn === 0)
	fail("rien n'est dessiné dans le <canvas> (ni fill, ni texte, ni image) à aucun des temps essayés.")
const params = Object.keys(ready.params || {}).length
console.log(
	`OK : ${duration} s, ${fps} i/s, ${width}×${height}, ${params} réglage${params > 1 ? 's' : ''} ; prête, et placée sans erreur à ${times.join(' / ')} s.`,
)
process.exit(0)
