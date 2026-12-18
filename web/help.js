// Aide : a dialog with four tabs — « Lancer / mettre à jour » (filled by
// version.js), « Bibliothèques » (the animation toolkit, as installed :
// /api/libraries reads its package.json and each package's own, so no
// version is ever written here) and « Liens utiles ». NOTES is the one
// hand-kept part : what a library is for here, and its documentation.
// « Contexte, limites, cache » (usage-help.js) : one section per composer chip.
// Every link opens in a new tab. `anim:help` with « tab#section » opens a tab
// scrolled to its section (help-<section>).

import { dialogTabs, openModal } from './settings.js'
import { shortcuts } from './shortcuts.js'
import { renderUsageHelp } from './usage-help.js'

/**
 * name → [what it is for here, documentation] ; a name ending in « / »
 * covers a family (@fontsource/…).
 */
export const NOTES = {
	three: ['La 3D : scènes, caméras, lumières, modèles glTF.', 'https://threejs.org/docs/'],
	'pixi.js': [
		"La 2D rapide (WebGL) : sprites, formes, textes, beaucoup d'objets à la fois.",
		'https://pixijs.com/8.x/guides',
	],
	'pixi-filters': ['Les effets de PixiJS : flou, lueur, glitch, ombres.', 'https://pixijs.io/filters/docs/'],
	gsap: ["Le minutage : timelines, courbes d'accélération, enchaînements.", 'https://gsap.com/docs/v3/'],
	'lottie-web': ["Joue les animations Lottie (exportées d'After Effects).", 'https://airbnb.io/lottie/#/web'],
	d3: ['Les graphiques et les cartes à partir de données.', 'https://d3js.org/'],
	'matter-js': ['La physique 2D : chutes, rebonds, collisions.', 'https://brm.io/matter-js/docs/'],
	'cannon-es': ['La physique 3D, avec Three.js.', 'https://pmndrs.github.io/cannon-es/docs/'],
	culori: ['Les couleurs : palettes, dégradés, conversions.', 'https://culorijs.org/'],
	'opentype.js': ['Lit les polices : contours des lettres, pour les animer.', 'https://opentype.js.org/'],
	'troika-three-text': ['Le texte net dans une scène 3D.', 'https://protectwise.github.io/troika/troika-three-text/'],
	postprocessing: [
		"Les effets d'image de la 3D : bloom, grain, profondeur de champ.",
		'https://pmndrs.github.io/postprocessing/public/docs/',
	],
	'simplex-noise': [
		'Le bruit organique : mouvements naturels, textures.',
		'https://github.com/jwagner/simplex-noise.js#readme',
	],
	'bezier-easing': ["Des courbes d'accélération sur mesure.", ''],
	'gl-transitions': ['Des transitions entre deux images (shaders).', 'https://gl-transitions.com/'],
	papaparse: ['Lit les fichiers CSV (données des graphiques).', 'https://www.papaparse.com/docs'],
	'topojson-client': ['Les fonds de carte, avec d3.', ''],
	'world-atlas': ['Les contours des pays du monde, pour les cartes.', ''],
	vite: ["Sert les animations et les pages pendant qu'on les regarde.", 'https://vite.dev/guide/'],
	'@fontsource/': [
		'Une police, installée ici : marche hors ligne.',
		'https://fontsource.org/docs/getting-started/introduction',
	],
	'@tabler/icons': ['Des icônes (plus de 5 000).', 'https://tabler.io/icons'],
	'lucide-static': ['Des icônes au trait.', 'https://lucide.dev/icons/'],
	'simple-icons': ['Les logos de marques.', 'https://simpleicons.org/'],
}

export const LINKS = [
	['Poly Haven', 'https://polyhaven.com/', 'Textures, ciels HDRI et modèles 3D, libres (CC0).'],
	['Kenney', 'https://kenney.nl/assets', 'Images, icônes, sons et modèles 2D / 3D, libres (CC0).'],
	['Openverse', 'https://openverse.org/', 'Images et sons sous licence libre, avec leur licence.'],
	[
		'Modèles glTF de Khronos',
		'https://github.com/KhronosGroup/glTF-Sample-Assets',
		'Des modèles 3D de test, au format que lit Three.js.',
	],
	[
		'WebCodecs (MDN)',
		'https://developer.mozilla.org/en-US/docs/Web/API/WebCodecs_API',
		"L'encodeur vidéo du navigateur, qui fait les exports.",
	],
	['Mediabunny', 'https://mediabunny.dev/', 'Range les images encodées dans le fichier MP4 ou WebM.'],
	[
		'Documentation de Claude Code',
		'https://code.claude.com/docs/en/overview',
		'Ce que Claude sait faire, ses commandes.',
	],
]

/** The note for `name` : its own, or its family's. */
function noteFor(name) {
	if (NOTES[name]) return NOTES[name]
	for (const key in NOTES) if (key.endsWith('/') && name.startsWith(key)) return NOTES[key]
	return null
}

/**
 * /api/libraries rows with the hand-kept line and docs :
 * { name, version, license, homepage, use, docs }.
 */
export function libraryRows(list) {
	return list.map((l) => {
		const note = noteFor(l.name)
		return { ...l, use: note ? note[0] : '', docs: note ? note[1] : '' }
	})
}

// ── page ─────────────────────────────────────────────────────────────────

/** The element of id `id`. */
const $ = (id) => document.getElementById(id)

/** A `tag` element with class `cls` and text `text`. */
function el(tag, cls, text) {
	const e = document.createElement(tag)
	if (cls) e.className = cls
	if (text !== undefined) e.textContent = text
	return e
}

/** A link that opens in a new tab. */
function link(text, href) {
	const a = el('a', '', text)
	a.href = href
	a.target = '_blank'
	a.rel = 'noopener'
	return a
}

let loaded = false

/** Fills Bibliothèques from /api/libraries ; a failure retries next visit. */
async function loadLibraries() {
	if (loaded) return
	loaded = true
	const body = $('help-libraries-rows')
	const state = $('help-libraries-state')
	state.textContent = 'Lecture des bibliothèques installées…'
	state.hidden = false
	try {
		const res = await fetch('/api/libraries')
		if (!res.ok) throw new Error(`HTTP ${res.status}`)
		const rows = libraryRows(await res.json())
		body.replaceChildren()
		for (const r of rows) {
			const tr = el('tr')
			const name = el('td', 'lib-name')
			name.append(r.homepage ? link(r.name, r.homepage) : r.name)
			const docs = el('td')
			if (r.docs) docs.append(link('Docs', r.docs))
			tr.append(
				name,
				el('td', 'lib-version', r.version || '?'),
				el('td', 'lib-license', r.license || '?'),
				el('td', 'lib-use', r.use),
				docs,
			)
			body.append(tr)
		}
		state.hidden = true
	} catch (e) {
		loaded = false
		state.textContent = `Liste indisponible (${e.message}) : rouvre cet onglet pour réessayer.`
	}
}

/** Fills Liens utiles. */
function renderLinks() {
	const list = $('help-links-list')
	for (const [name, href, what] of LINKS) {
		const li = el('li')
		li.append(link(name, href), el('span', 'muted', ` — ${what}`))
		list.append(li)
	}
}

/** Wires the Aide : its tabs, `anim:help`, its buttons and shortcut. */
function start() {
	const dialog = $('help')
	const show = dialogTabs(dialog, (tab) => tab === 'libraries' && loadLibraries())
	/** Opens the Aide on `target` : « tab » or « tab#section ». */
	const open = (target = 'launch') => {
		const [tab, section] = String(target).split('#')
		show(tab)
		openModal(dialog)
		if (section) $(`help-${section}`)?.scrollIntoView?.({ block: 'start' })
	}
	renderLinks()
	renderUsageHelp($('help-usage'))
	document.addEventListener('anim:help', (e) => open(e.detail))
	for (const b of document.querySelectorAll('[data-open-help]'))
		b.addEventListener('click', () => open(b.dataset.openHelp || 'launch'))
	shortcuts.on('help', () => open())
}

if (typeof document !== 'undefined') start()
