// Paramètres › Stockage (web/storage.js) in jsdom on the page's index.html,
// the API faked : the lines and their order, « Libérer N Mo » on a proposed
// pack, the hover details, one-click removal, the question when an animation
// imports the pack, and the words for sizes and last use.

import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'

const web = new URL('../../web/', import.meta.url)
const windows = []
after(() => {
	for (const w of windows) w.close()
})

/** A module's source with its imports dropped and its exports made plain. */
const source = (file) =>
	readFileSync(new URL(file, web), 'utf8')
		.replace(/^import\b[^'"]*['"][^'"]*['"]/gm, '')
		.replace(/^export /gm, '')

const NOW = Date.now()
const ago = (days) => new Date(NOW - days * 24 * 3600 * 1000 - 3600 * 1000).toISOString()
const PACKS = [
	{
		name: 'rapier',
		label: 'Physique Rapier',
		size: 27_100_000,
		installedAt: ago(60),
		lastUse: ago(41),
		packages: { '@dimforge/rapier3d-compat': '0.21.0', '@dimforge/rapier2d-compat': '0.21.0' },
		usedBy: ['des'],
		propose: true,
	},
	{
		name: 'dotlottie',
		label: 'dotLottie',
		size: 5_600_000,
		installedAt: ago(0),
		lastUse: ago(0),
		packages: {},
		usedBy: [],
		propose: false,
	},
]

const FIXED = [
	{
		name: 'app',
		label: 'anim-studio 0.2.0',
		size: 2_600_000,
		what: 'L’app : la page, son serveur, les modèles de work/',
		from: '/opt/anim-studio/server, /opt/anim-studio/web',
	},
	{
		name: 'toolkit',
		label: 'Boîte à outils',
		size: 360_400_000,
		what: 'Les bibliothèques d’animation',
		from: '/node_modules',
	},
	{
		name: 'claude-code',
		label: 'Claude Code',
		size: 711_300_000,
		what: 'Claude Code',
		from: '/opt/anim-studio/node_modules',
	},
]

/**
 * The page with storage.js running ; `asked` collects the confirmations, `calls` the requests ;
 * `fixed` : the server's « Livré avec le studio » (absent from the answer when undefined).
 */
function studio({ confirm = true, fixed } = {}) {
	const dom = new JSDOM(readFileSync(new URL('index.html', web), 'utf8'), {
		url: 'http://127.0.0.1:26300/',
		runScripts: 'outside-only',
	})
	const w = dom.window
	windows.push(w)
	let packs = structuredClone(PACKS)
	const calls = []
	const asked = []
	w.fetch = async (url, init = {}) => {
		calls.push(`${init.method || 'GET'} ${url}`)
		if (init.method === 'DELETE') {
			const name = decodeURIComponent(url.split('/').pop())
			packs = packs.filter((p) => p.name !== name)
			return { ok: true, status: 200, json: async () => ({ removed: name }) }
		}
		return { ok: true, status: 200, json: async () => (fixed ? { packs, fixed } : { packs }) }
	}
	w.confirmBox = async (title, detail, ok) => {
		asked.push([title, detail, ok])
		return confirm
	}
	const view = w.eval(`(() => {${source('storage.js')}\nreturn { megabytes, sizeText, lastUseText } })()`)
	const panel = w.document.getElementById('storage-list').closest('[role="tabpanel"]')
	return { w, view, calls, asked, show: () => (panel.hidden = false) }
}

const settle = async () => {
	for (let i = 0; i < 4; i++) await new Promise((r) => setTimeout(r, 0))
}
const lines = (w) =>
	[...w.document.querySelectorAll('.pack-line')].map((li) => [...li.children].map((c) => c.textContent))

test('stockage : the tab, a line per pack, the proposed one first with « Libérer N Mo »', async () => {
	const { w, show, calls } = studio()
	assert.equal(w.document.querySelector('[role="tab"][data-tab="storage"]').textContent, 'Stockage')
	assert.deepEqual(calls, [], 'nothing read before the tab shows')
	show()
	await settle()
	assert.deepEqual(lines(w), [
		['Physique Rapier', '27,1 Mo', 'servi il y a 41 j', 'Libérer 27,1 Mo'],
		['dotLottie', '5,6 Mo', 'servi aujourd’hui', 'Retirer'],
	])
	const first = w.document.querySelector('.pack-line')
	assert.ok(first.classList.contains('propose'))
	assert.match(
		first.title,
		/^Installé le .+\n@dimforge\/rapier3d-compat 0\.21\.0, @dimforge\/rapier2d-compat 0\.21\.0\nImporté par : des$/,
	)
	assert.match(w.document.querySelectorAll('.pack-line')[1].title, /Aucune animation ne l’importe/)
	assert.equal(w.document.getElementById('storage-total').textContent, '2 packs · 32,7 Mo')
	for (const b of w.document.querySelectorAll('.pack-remove'))
		assert.ok(b.classList.contains('link'), 'a thin link button')
})

test('stockage : an unused pack goes in one click ; one an animation imports asks first, naming it', async () => {
	const { w, show, calls, asked } = studio()
	show()
	await settle()
	w.document.querySelectorAll('.pack-remove')[1].click()
	await settle()
	assert.deepEqual(asked, [], 'no question for dotLottie')
	assert.ok(calls.includes('DELETE /api/packs/dotlottie'))
	assert.equal(w.document.getElementById('storage-note').textContent, 'dotLottie retiré : 5,6 Mo libérés.')
	w.document.querySelector('.pack-remove').click()
	await settle()
	assert.deepEqual(asked, [
		[
			'Retirer Physique Rapier ?',
			'des l’importe : Claude le réinstallera la prochaine fois qu’il y travaillera (quelques secondes).',
			'Retirer',
		],
	])
	assert.ok(calls.includes('DELETE /api/packs/rapier'))
	assert.equal(
		w.document.getElementById('storage-total').textContent,
		'Aucun pack installé. Claude en installe un quand une animation en a besoin.',
	)
})

test('stockage : Annuler keeps the pack', async () => {
	const { w, show, calls } = studio({ confirm: false })
	show()
	await settle()
	w.document.querySelector('.pack-remove').click()
	await settle()
	assert.ok(!calls.some((c) => c.startsWith('DELETE')))
	assert.equal(lines(w).length, 2)
})

test('stockage : what the studio ships, under the packs : greyed lines, no button, its total, what and where on hover', async () => {
	const { w, show } = studio({ fixed: FIXED })
	show()
	await settle()
	const fixed = [...w.document.querySelectorAll('#storage-fixed .pack-line')]
	assert.deepEqual(
		fixed.map((li) => [...li.children].map((c) => c.textContent)),
		[
			['anim-studio 0.2.0', '2,6 Mo'],
			['Boîte à outils', '360,4 Mo'],
			['Claude Code', '711,3 Mo'],
		],
	)
	assert.ok(fixed.every((li) => li.classList.contains('fixed') && !li.querySelector('button')))
	assert.equal(
		fixed[0].title,
		'L’app : la page, son serveur, les modèles de work/.\nFait partie du studio : change avec une nouvelle installation ou une nouvelle app.\nMesuré au démarrage : /opt/anim-studio/server, /opt/anim-studio/web',
	)
	const head = w.document.getElementById('storage-fixed-head')
	assert.equal(head.hidden, false)
	assert.equal(head.textContent, 'Livré avec le studio, ne se retire pas · 1,07 Go')
	assert.equal(w.document.querySelectorAll('#storage-list .pack-line').length, 2, 'the packs untouched')
	assert.equal(w.document.getElementById('storage-total').textContent, '2 packs · 32,7 Mo')
})

test('stockage : the packs and « Livré avec le studio » are two lists of the same columns, none sized by its content (their sizes end in one column)', async () => {
	const { w, show } = studio({ fixed: FIXED })
	show()
	await settle()
	for (const id of ['storage-list', 'storage-fixed'])
		assert.ok(w.document.getElementById(id).classList.contains('storage-list'), `#${id} takes .storage-list's columns`)
	// jsdom lays nothing out : the rule itself. An « auto » button column made the
	// fixed list (no button) wider in its name column, its sizes 46 px to the right.
	const css = readFileSync(new URL('storage.css', web), 'utf8')
	const wide = css.match(/^\.storage-list \{[^}]*grid-template-columns: ([^;]+);/m)?.[1]
	assert.equal(wide, 'minmax(0, 1fr) 5.5rem 8.5rem 8rem')
	assert.doesNotMatch(wide, /\b(auto|max-content|min-content|fit-content)\b/)
	// Narrow : the size is the last column, right-aligned in both lists.
	const narrow = css.slice(css.indexOf('@media (max-width: 640px)'))
	assert.match(narrow, /\.storage-list \{\s*grid-template-columns: minmax\(0, 1fr\) auto;/)
	assert.match(css, /\.pack-size \{\s*text-align: right;/)
})

test('stockage : a server that measures nothing (or an older one) shows no « Livré avec le studio »', async () => {
	const { w, show } = studio()
	show()
	await settle()
	assert.equal(w.document.getElementById('storage-fixed-head').hidden, true)
	assert.equal(w.document.querySelectorAll('#storage-fixed li').length, 0)
})

test('stockage : sizes and last use in words', () => {
	const { view } = studio()
	assert.equal(view.megabytes(27_149_000), '27,1 Mo')
	assert.equal(view.sizeText(27_149_000), '27,1 Mo')
	assert.equal(view.sizeText(1_074_300_000), '1,07 Go')
	const now = Date.parse('2026-12-18T12:00:00Z')
	assert.equal(view.lastUseText('2026-12-18T08:00:00Z', now), 'servi aujourd’hui')
	assert.equal(view.lastUseText('2026-12-17T08:00:00Z', now), 'servi hier')
	assert.equal(view.lastUseText('2026-11-07T08:00:00Z', now), 'servi il y a 41 j')
	assert.equal(view.lastUseText(null, now), 'jamais servi')
})
