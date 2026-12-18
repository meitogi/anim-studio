// One feature's page, in three levels, from its Markdown and its Excalidraw schema. The content is
// docs/features/<slug>/README.fr.md as PAGE-FORMAT.md shapes it : nothing here is per feature. The
// Markdown goes through the studio's own parser (web/messages.js) ; the flow is played with the
// studio's own GSAP (window.gsap), in the order of the numbers that start the schema's arrow labels.

import { markdown } from '../../web/messages.js'

const EXPORT_PAD = 10 // the margin the diagram skill's export leaves around the scene
const PNG_SCALE = 2

/** A `tag` element with class `cls` and text `text`. */
function el(tag, cls, text) {
	const e = document.createElement(tag)
	if (cls) e.className = cls
	if (text !== undefined) e.textContent = text
	return e
}

/**
 * Inline Markdown nodes into `parent`. A link stays text : the page names files, it does not open them.
 */
function inline(parent, nodes) {
	for (const n of nodes) {
		if (n.type === 'text') parent.append(n.text)
		else if (n.type === 'code') parent.append(el('code', '', n.text))
		else if (n.type === 'strong' || n.type === 'em') inline(parent.appendChild(el(n.type)), n.children)
		else if (n.type === 'link') inline(parent.appendChild(el('span', 'ref')), n.children)
	}
	return parent
}

/** Markdown blocks into `parent`. */
function blocks(parent, list) {
	for (const b of list) {
		if (b.type === 'heading') inline(parent.appendChild(el(`h${b.level + 1}`)), b.inline)
		else if (b.type === 'paragraph') inline(parent.appendChild(el('p')), b.inline)
		else if (b.type === 'code') parent.append(el('pre', '', b.text))
		else if (b.type === 'quote') blocks(parent.appendChild(el('blockquote')), b.blocks)
		else if (b.type === 'list') parent.append(listEl(b))
		else if (b.type === 'table') {
			const t = parent.appendChild(el('div', 'table')).appendChild(el('table'))
			const tr = t.appendChild(el('thead')).appendChild(el('tr'))
			for (const h of b.head) inline(tr.appendChild(el('th')), h)
			const body = t.appendChild(el('tbody'))
			for (const row of b.rows) {
				const r = body.appendChild(el('tr'))
				for (const c of row) inline(r.appendChild(el('td')), c)
			}
		}
	}
	return parent
}

/**
 * A Markdown list block as `<ul>` / `<ol>` ; an ordered item keeps its number in `data-step`.
 */
function listEl(b) {
	const l = el(b.ordered ? 'ol' : 'ul')
	if (b.ordered && b.start !== 1) l.start = b.start
	b.items.forEach((item, k) => {
		const li = inline(l.appendChild(el('li')), item.inline)
		if (b.ordered) li.dataset.step = String(b.start + k)
		if (item.sub) li.append(listEl(item.sub))
	})
	return l
}

/**
 * The page cut at its two `##` : level 1 (title, the picture's alt, text), level 2, level 3 unfolded.
 * @param {string} md a README of docs/features/<slug>/
 */
export function levels(md) {
	const parts = md.split(/^## .*$/m)
	const heads = [...md.matchAll(/^## (.*)$/gm)].map((m) => m[1].trim())
	const top = parts[0].split('\n').filter((l) => !l.startsWith('> '))
	const title = (top.find((l) => l.startsWith('# ')) || '# ?').slice(2).replace(/\s*\(`[^`]+`\)\s*$/, '')
	const alt = (/!\[([^\]]*)\]\(schema\.png\)/.exec(parts[0]) || [])[1] || ''
	const intro = top
		.filter((l) => !l.startsWith('# ') && !l.startsWith('!['))
		.join('\n')
		.trim()
	/** Level 3's text without its `<details>` and `<summary>` lines. */
	const unfold = (s = '') => s.replace(/^<\/?details>\s*$/gm, '').replace(/^<summary>.*<\/summary>\s*$/m, '')
	return { title, alt, intro, heads, two: parts[1] || '', three: unfold(parts[2]) }
}

/** Reading time of `text` at 200 words a minute, said short. */
export function minutes(text) {
	const words = text.split(/\s+/).filter(Boolean).length
	return words < 120 ? `${Math.max(5, Math.round(((words / 200) * 60) / 5) * 5)} s` : `${Math.round(words / 200)} min`
}

/** Markdown text as a fragment of elements. */
const render = (md) => blocks(document.createDocumentFragment(), markdown(md))

/** The scene's top-left corner, as Excalidraw measures it for an export. */
function bounds(scene) {
	let x0 = Infinity
	let y0 = Infinity
	for (const e of scene.elements) {
		if (e.isDeleted) continue
		const xs = e.points ? e.points.map((p) => e.x + p[0]) : [e.x]
		const ys = e.points ? e.points.map((p) => e.y + p[1]) : [e.y]
		x0 = Math.min(x0, ...xs)
		y0 = Math.min(y0, ...ys)
	}
	return { x0, y0 }
}

/**
 * The schema : its PNG, with an SVG layer on top in the scene's own coordinates, where the flow is
 * played. `onStep(n)` hears each step as it starts.
 * @returns {{ node: HTMLElement, steps: object[], play: (n?: number) => void }}
 */
function schema(png, scene, alt, onStep) {
	const box = el('div', 'schema')
	const img = box.appendChild(el('img'))
	img.src = window.assetUrl?.(png) ?? png // the one-file build inlines the picture
	img.alt = alt
	const NS = 'http://www.w3.org/2000/svg'
	const svg = document.createElementNS(NS, 'svg')
	box.append(svg)
	const byId = {}
	for (const e of scene.elements) byId[e.id] = e
	const { x0, y0 } = bounds(scene)
	const dx = EXPORT_PAD - x0
	const dy = EXPORT_PAD - y0
	const steps = []
	for (const a of scene.elements) {
		if (a.type !== 'arrow') continue
		const label = (a.boundElements || []).map((b) => byId[b.id]).find((t) => t?.type === 'text')
		const m = label && /^(\d+)\s+([\s\S]*)$/.exec(label.text)
		if (!m) continue
		const d = a.points.map((p, i) => `${i ? 'L' : 'M'}${a.x + p[0] + dx} ${a.y + p[1] + dy}`).join(' ')
		steps.push({ n: Number(m[1]), d, from: byId[a.startBinding?.elementId], to: byId[a.endBinding?.elementId] })
	}
	steps.sort((p, q) => p.n - q.n)
	img.addEventListener('load', () => {
		svg.setAttribute('viewBox', `0 0 ${img.naturalWidth / PNG_SCALE} ${img.naturalHeight / PNG_SCALE}`)
	})
	/** A glowing outline around the box `e`, hidden until a step lights it. */
	const ring = (e) => {
		const r = document.createElementNS(NS, 'rect')
		r.setAttribute('x', e.x + dx - 6)
		r.setAttribute('y', e.y + dy - 6)
		r.setAttribute('width', e.width + 12)
		r.setAttribute('height', e.height + 12)
		r.setAttribute('rx', 18)
		r.setAttribute('class', 'ring')
		return svg.appendChild(r)
	}
	const tl = window.gsap.timeline({ paused: true, repeat: -1, repeatDelay: 1.2 })
	for (const s of steps) {
		const path = document.createElementNS(NS, 'path')
		path.setAttribute('d', s.d)
		path.setAttribute('class', 'trail')
		svg.append(path)
		const len = path.getTotalLength()
		path.style.strokeDasharray = `${len}`
		path.style.strokeDashoffset = `${len}`
		const dot = document.createElementNS(NS, 'circle')
		dot.setAttribute('r', 9)
		dot.setAttribute('class', 'dot')
		svg.append(dot)
		const from = s.from && ring(s.from)
		const to = s.to && ring(s.to)
		const at = `step${s.n}`
		const move = { p: 0 }
		/** Puts the dot where the step has got to along its arrow. */
		const follow = () => {
			const pt = path.getPointAtLength(move.p * len)
			dot.setAttribute('cx', pt.x)
			dot.setAttribute('cy', pt.y)
		}
		tl.addLabel(at)
		tl.call(() => onStep?.(s.n), null, at)
		if (from) tl.fromTo(from, { opacity: 0 }, { opacity: 1, duration: 0.25 }, at)
		tl.fromTo(dot, { opacity: 0 }, { opacity: 1, duration: 0.1 }, at)
		tl.to(path, { strokeDashoffset: 0, duration: 0.9, ease: 'power1.inOut' }, at)
		tl.to(move, { p: 1, duration: 0.9, ease: 'power1.inOut', onUpdate: follow }, at)
		if (from) tl.to(from, { opacity: 0, duration: 0.3 }, `${at}+=0.9`)
		if (to) tl.fromTo(to, { opacity: 0 }, { opacity: 1, duration: 0.2 }, `${at}+=0.75`)
		tl.to(dot, { opacity: 0, duration: 0.15 }, `${at}+=0.9`)
		if (to) tl.to(to, { opacity: 0, duration: 0.3 }, `${at}+=1.5`)
		tl.to({}, { duration: 0.3 })
	}
	tl.call(() => onStep?.(0))
	tl.to(svg.querySelectorAll('.trail'), { opacity: 0, duration: 0.6 })
	tl.set(svg.querySelectorAll('.trail'), { opacity: 1, strokeDashoffset: (i, t) => t.getTotalLength() })
	const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
	return {
		node: box,
		steps,
		play(n) {
			if (reduced || steps.length === 0) return
			n ? tl.play(`step${n}`) : tl.restart()
		},
	}
}

/**
 * A feature's three levels into `root`, from `base` (its docs folder URL, ending in « / »). Level 1
 * open, levels 2 and 3 unfold on click ; the flow's numbered steps light with the schema's arrows.
 * @returns {Promise<boolean>} false when the feature has no page yet
 */
export async function feature(root, base) {
	const res = await fetch(`${base}README.fr.md`)
	if (!res.ok) return false
	const L = levels(await res.text())
	const scene = await fetch(`${base}schema.excalidraw`).then((r) => r.json())
	const data = await fetch(`${base}DATA.md`).then((r) => (r.ok ? r.text() : ''))

	const one = root.appendChild(el('section', 'level one'))
	/** A level's tag : its number, its name, its reading time. */
	const tag = (n, label, text) => {
		const t = el('div', 'tag')
		t.append(el('b', '', String(n)), el('span', '', label), el('span', 'time', minutes(text)))
		return t
	}
	one.append(tag(1, 'En bref', L.intro))
	one.append(el('h1', '', L.title))
	let flowList = null
	/** Marks the flow's step `n` in level 2's list ; 0 marks none. */
	const light = (n) => {
		for (const li of flowList?.querySelectorAll('li[data-step]') ?? [])
			li.classList.toggle('on', Number(li.dataset.step) === n)
	}
	const pic = schema(`${base}schema.png`, scene, L.alt, light)
	one.append(pic.node)
	one.append(render(L.intro))
	if (pic.steps.length > 0) {
		const replay = one.appendChild(el('button', 'link', 'Rejouer le parcours'))
		replay.type = 'button'
		replay.addEventListener('click', () => pic.play())
	}

	/** Level `n`, folded, from `md` ; `extra` (DATA.md) after it. */
	const fold = (n, label, md, extra) => {
		const d = root.appendChild(el('details', `level l${n}`))
		d.appendChild(el('summary')).append(tag(n, label, md + extra))
		const body = d.appendChild(el('div', 'body'))
		body.append(render(md))
		if (extra) {
			body.append(el('h3', 'sub', 'Les données en détail (DATA.md)'))
			body.append(render(extra.replace(/^# .*$/m, '')))
		}
		return d
	}
	const two = fold(2, L.heads[0] || 'Comment ça s’imbrique', L.two, '')
	flowList = two.querySelector('ol')
	for (const li of flowList?.querySelectorAll('li[data-step]') ?? []) {
		li.title = 'Rejouer cette étape sur le schéma'
		li.addEventListener('click', () => pic.play(Number(li.dataset.step)))
	}
	fold(3, L.heads[1] || 'Technique', L.three, data)
	requestAnimationFrame(() => pic.play())
	return true
}
