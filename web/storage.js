// Paramètres › Stockage : the packs Claude installed (server/packs.mjs), one
// line each — name, size, last use — with a thin « Retirer ». A pack unused
// for 30 days and over 20 MB comes first with « Libérer N Mo » (the server
// sorts and flags it). Removing a pack an animation imports asks first and
// names that animation. Details (installed at, packages, animations) on hover.
// Under them, greyed and without a button, what the studio ships and cannot
// remove (the app, Claude Code, the toolkit, ffmpeg), with the size the server
// measured at its start ; what each is and where it was measured on hover.
// Loaded each time the tab is shown.

import { confirmBox } from './confirm.js'

const DAY = 24 * 3600 * 1000

/** « 27,4 Mo » from bytes. */
export const megabytes = (bytes) => `${(bytes / 1e6).toFixed(1).replace('.', ',')} Mo`

/** « 1,03 Go » from 1 GB up, else megabytes(). */
export const sizeText = (bytes) =>
	bytes >= 1e9 ? `${(bytes / 1e9).toFixed(2).replace('.', ',')} Go` : megabytes(bytes)

/** When a pack last served, in words : « aujourd'hui », « hier », « il y a 41 j ». */
export function lastUseText(iso, now = Date.now()) {
	const t = Date.parse(iso)
	if (!t) return 'jamais servi'
	const days = Math.floor((now - t) / DAY)
	if (days < 1) return 'servi aujourd’hui'
	if (days < 2) return 'servi hier'
	return `servi il y a ${days} j`
}

/** The hover text of one line. */
function detailText(p) {
	const parts = []
	if (p.installedAt) parts.push(`Installé le ${new Date(p.installedAt).toLocaleDateString('fr-FR')}`)
	const pkgs = []
	for (const name in p.packages) pkgs.push(`${name} ${p.packages[name]}`)
	if (pkgs.length) parts.push(pkgs.join(', '))
	parts.push(p.usedBy.length ? `Importé par : ${p.usedBy.join(', ')}` : 'Aucune animation ne l’importe')
	return parts.join('\n')
}

/** A new `tag` element with its class and text. */
function el(tag, cls, text) {
	const e = document.createElement(tag)
	if (cls) e.className = cls
	if (text !== undefined) e.textContent = text
	return e
}

let list = null
let note = null
let total = null
let fixedList = null
let fixedHead = null

/** Says `text` under the list ('' hides it). */
function say(text) {
	note.textContent = text
	note.hidden = !text
}

/** Removes pack `p`, after asking when an animation imports it. */
async function remove(p) {
	if (p.usedBy.length) {
		const who = p.usedBy.length > 1 ? `${p.usedBy.join(', ')} l’importent` : `${p.usedBy[0]} l’importe`
		const ok = await confirmBox(
			`Retirer ${p.label} ?`,
			`${who} : Claude le réinstallera la prochaine fois qu’il y travaillera (quelques secondes).`,
			'Retirer',
		)
		if (!ok) return
	}
	const res = await fetch(`/api/packs/${encodeURIComponent(p.name)}`, { method: 'DELETE' }).catch(() => null)
	if (!res?.ok) return say(`${p.label} n’a pas pu être retiré.`)
	await load()
	say(`${p.label} retiré : ${megabytes(p.size)} libérés.`)
}

/** One line : name, size, last use, and its button. */
function line(p) {
	const li = el('li', p.propose ? 'pack-line propose' : 'pack-line')
	li.dataset.name = p.name
	li.title = detailText(p)
	const b = el('button', 'link pack-remove', p.propose ? `Libérer ${megabytes(p.size)}` : 'Retirer')
	b.type = 'button'
	b.addEventListener('click', () => remove(p))
	li.append(
		el('span', 'pack-name', p.label),
		el('span', 'pack-size', megabytes(p.size)),
		el('span', 'pack-used muted', lastUseText(p.lastUse || p.installedAt)),
		b,
	)
	return li
}

/** One line of what the studio ships : name, size, no button ; what it is on hover. */
function fixedLine(f) {
	const li = el('li', 'pack-line fixed')
	li.dataset.name = f.name
	li.title = `${f.what}.\nFait partie du studio : change avec une nouvelle installation ou une nouvelle app.\nMesuré au démarrage : ${f.from}`
	li.append(el('span', 'pack-name', f.label), el('span', 'pack-size', sizeText(f.size)))
	return li
}

/** « Livré avec le studio » under the packs ; nothing when none was measured. */
function drawFixed(fixed) {
	fixedList.replaceChildren(...fixed.map(fixedLine))
	let bytes = 0
	for (const f of fixed) bytes += f.size
	fixedHead.hidden = !fixed.length
	fixedHead.textContent = `Livré avec le studio, ne se retire pas · ${sizeText(bytes)}`
}

/** Reads the packs and draws the list. */
export async function load() {
	say('')
	let packs = null
	let fixed = []
	try {
		const res = await fetch('/api/packs')
		if (res.ok) ({ packs, fixed = [] } = await res.json())
	} catch {}
	drawFixed(packs ? fixed : [])
	if (!packs) {
		list.replaceChildren()
		total.textContent = ''
		return say('Impossible de lire les packs installés.')
	}
	list.replaceChildren(...packs.map(line))
	let bytes = 0
	for (const p of packs) bytes += p.size
	total.textContent = packs.length
		? `${packs.length} pack${packs.length > 1 ? 's' : ''} · ${megabytes(bytes)}`
		: 'Aucun pack installé. Claude en installe un quand une animation en a besoin.'
}

/** Finds the tab's parts ; reads the packs each time the tab shows. */
function start() {
	list = document.getElementById('storage-list')
	note = document.getElementById('storage-note')
	total = document.getElementById('storage-total')
	fixedList = document.getElementById('storage-fixed')
	fixedHead = document.getElementById('storage-fixed-head')
	const panel = list.closest('[role="tabpanel"]')
	// Shown by Paramètres' tabs (settings.js) : read again each time it appears.
	new MutationObserver(() => {
		if (!panel.hidden) load()
	}).observe(panel, { attributes: true, attributeFilter: ['hidden'] })
}

if (typeof document !== 'undefined' && document.getElementById('storage-list')) start()
