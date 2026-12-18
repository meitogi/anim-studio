// Paramètres › Stockage : the packs Claude installed (server/packs.mjs), one
// line each — name, size, last use — with a thin « Retirer ». A pack unused
// for 30 days and over 20 MB comes first with « Libérer N Mo » (the server
// sorts and flags it). Removing a pack an animation imports asks first and
// names that animation. Details (installed at, packages, animations) on hover.
// Loaded each time the tab is shown.

import { confirmBox } from './confirm.js'

const DAY = 24 * 3600 * 1000

/** « 27,4 Mo » from bytes. */
export const megabytes = (bytes) => `${(bytes / 1e6).toFixed(1).replace('.', ',')} Mo`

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

function el(tag, cls, text) {
	const e = document.createElement(tag)
	if (cls) e.className = cls
	if (text !== undefined) e.textContent = text
	return e
}

let list = null
let note = null
let total = null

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

/** Reads the packs and draws the list. */
export async function load() {
	say('')
	let packs = null
	try {
		const res = await fetch('/api/packs')
		if (res.ok) packs = (await res.json()).packs
	} catch {}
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

function start() {
	list = document.getElementById('storage-list')
	note = document.getElementById('storage-note')
	total = document.getElementById('storage-total')
	const panel = list.closest('[role="tabpanel"]')
	// Shown by Paramètres' tabs (settings.js) : read again each time it appears.
	new MutationObserver(() => {
		if (!panel.hidden) load()
	}).observe(panel, { attributes: true, attributeFilter: ['hidden'] })
}

if (typeof document !== 'undefined' && document.getElementById('storage-list')) start()
