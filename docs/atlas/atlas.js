// The atlas : the studio's screen drawn as zones, every feature of docs/features/features.json
// where it lives (its `zone`, `icon`, `label`). Hovering a feature shows its short text (level 1 of
// its page) ; a click opens its page in three levels (render.js). A feature without a page shows
// « à écrire ». Nothing here is per feature : a new entry of features.json is a new button.

import { feature, levels } from './render.js'

const FEATURES = '../features/'

/** A `tag` element with class `cls` and text `text`. */
function el(tag, cls, text) {
	const e = document.createElement(tag)
	if (cls) e.className = cls
	if (text !== undefined) e.textContent = text
	return e
}

/**
 * Markdown text as one plain line : no emphasis marks, no backticks, links kept as their text.
 */
const plain = (md) =>
	md
		.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
		.replace(/[*`]/g, '')
		.replace(/\s+/g, ' ')
		.trim()

/**
 * The theme : the one picked here before, else the system's ; the button offers the other one.
 */
function theme() {
	const button = document.getElementById('theme')
	let saved = null
	try {
		saved = localStorage.getItem('atlas-theme')
	} catch {}
	/** Applies the light (`true`) or dark theme, and names the other one on the button. */
	const set = (light) => {
		document.documentElement.classList.toggle('light', light)
		button.textContent = light ? 'Thème sombre' : 'Thème clair'
	}
	set(saved ? saved === 'light' : matchMedia('(prefers-color-scheme: light)').matches)
	button.addEventListener('click', () => {
		const light = !document.documentElement.classList.contains('light')
		set(light)
		try {
			localStorage.setItem('atlas-theme', light ? 'light' : 'dark')
		} catch {}
	})
}

const map = await fetch(`${FEATURES}features.json`).then((r) => r.json())
const { features, zones } = map
const screen = document.getElementById('screen')
const tip = document.getElementById('tip')
const page = document.getElementById('page')
theme()

const zoneBox = {}
for (const z in zones) {
	const d = screen.appendChild(el('div', `zone ${z}`))
	d.style.gridArea = z
	d.append(el('div', 'name', zones[z]))
	zoneBox[z] = d
}

const hint = 'Survole une fonctionnalité pour son résumé ; clique pour sa page en trois niveaux.'
tip.textContent = hint
const buttons = {}
const summary = {}
const slugs = Object.keys(features)
const pages = await Promise.all(
	slugs.map((slug) => fetch(`${FEATURES}${slug}/README.fr.md`).then((r) => (r.ok ? r.text() : null))),
)
const icons = await Promise.all(
	slugs.map((slug) => fetch(`icons/${features[slug].icon}.svg`).then((r) => (r.ok ? r.text() : ''))),
)
let written = 0
slugs.forEach((slug, i) => {
	const f = features[slug]
	const b = el('button', 'feat')
	b.type = 'button'
	b.dataset.slug = slug
	b.innerHTML = icons[i].replace(/<!--[\s\S]*?-->/g, '')
	b.append(f.label)
	if (pages[i]) {
		written++
		summary[slug] = plain(levels(pages[i]).intro)
	} else {
		b.classList.add('todo')
		summary[slug] = `Page à écrire. ${f.line}`
	}
	/** Shows this feature's label and short text under the map. */
	const say = () => {
		tip.replaceChildren(el('b', '', f.label), ` — ${summary[slug]}`)
	}
	b.addEventListener('mouseenter', say)
	b.addEventListener('focus', say)
	b.addEventListener('mouseleave', () => (tip.textContent = hint))
	b.addEventListener('blur', () => (tip.textContent = hint))
	b.addEventListener('click', () => show(slug))
	;(zoneBox[f.zone] || zoneBox.back).append(b)
	buttons[slug] = b
})
const todo = slugs.length - written
document.getElementById('count').textContent =
	`${slugs.length} fonctionnalités · ${written} page${written > 1 ? 's' : ''} · ${todo} à écrire`

/** Opens the page of `slug` on the right, and marks its button. */
async function show(slug) {
	for (const s in buttons) buttons[s].classList.toggle('on', s === slug)
	page.replaceChildren()
	delete page.dataset.ready
	try {
		history.replaceState(null, '', `#${slug}`) // a link to this feature ; some file:// pages refuse it
	} catch {}
	if (!(await feature(page, `${FEATURES}${slug}/`))) {
		page.append(el('h1', '', features[slug].label))
		page.append(el('p', '', features[slug].line))
		page.append(el('p', 'missing', 'à écrire : sa page manque, et le test des pages échoue tant qu’elle manque.'))
	}
	page.dataset.ready = slug
}

const first = decodeURIComponent(location.hash.slice(1))
show(features[first] ? first : slugs[0])
