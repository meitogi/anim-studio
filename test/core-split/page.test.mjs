// The page side (web/version.js, web/update.js) : « anim-studio 0.2.0 » on one
// line with core's number on hover, both copyable in the Aide, the update chip
// → panel → « Mettre à jour », waiting while Claude works, the refusals.

import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'

const web = new URL('../../web/', import.meta.url)
const html = readFileSync(new URL('index.html', web), 'utf8')
/** A web/ file's source, its imports and exports stripped, to eval in the page. */
const source = (file) =>
	readFileSync(new URL(file, web), 'utf8')
		.replace(/^import\b[^'"]*['"][^'"]*['"]/gm, '')
		.replace(/^export /gm, '')
const windows = []
after(() => {
	for (const w of windows) w.close()
})

const RELEASE = {
	enabled: true,
	core: '1.0.0',
	installed: null,
	available: {
		version: '0.2.1',
		core: '^1.0.0',
		size: 899013,
		sha256: 'a'.repeat(64),
		notes: '- Recherche dans les skills.\n- Export corrigé.',
	},
	compatible: true,
}

/** The page with version.js and update.js ; `answers` : path → body (GET), and POST /_gateway/update's. */
function page({ gateway = '1.0.0', update = RELEASE, post = { status: 200, body: { version: '0.2.1' } } } = {}) {
	const dom = new JSDOM(html, { url: 'http://127.0.0.1:24300/', runScripts: 'outside-only' })
	const w = dom.window
	windows.push(w)
	const asked = []
	const ok = (body) => ({ ok: true, status: 200, json: async () => body })
	w.fetch = async (path, options = {}) => {
		asked.push(`${options.method || 'GET'} ${path}`)
		if (path === '/api/info') return ok({ version: '0.2.0', core: '1.0.0', fallback: null, dir: null })
		if (path === '/_gateway/version') return ok({ version: gateway })
		if (path === '/_gateway/update' && options.method === 'POST')
			return { ok: post.status === 200, status: post.status, json: async () => post.body }
		if (path === '/_gateway/update') return ok(update)
		return new Promise(() => {})
	}
	const api = w.eval(
		`(() => {${source('update.js')}\n${source('version.js')}\nreturn { waitRestart, REFUSALS, sizeFr, releaseFrom }})()`,
	)
	const $ = (id) => w.document.getElementById(id)
	return { w, $, asked, api }
}

async function until(check, what) {
	for (let i = 0; i < 200; i++) {
		if (check()) return
		await new Promise((r) => setTimeout(r, 5))
	}
	assert.fail(`waited for ${what}`)
}

test('header : « anim-studio 0.2.0 » on one line, core on hover, nothing under it ; a click leads to Aide › Lancer', async () => {
	const p = page()
	await until(() => p.$('version').textContent === '0.2.0', 'the version')
	const brand = p.w.document.querySelector('header.top .brand')
	assert.equal(brand.textContent.trim(), 'anim-studio 0.2.0')
	assert.equal(brand.children.length, 1, 'one element beside the name : no second line')
	assert.equal(p.$('version').title, 'anim-studio core 1.0.0')
	assert.equal(p.$('version').tagName, 'BUTTON')
	assert.equal(p.$('version-note').hidden, true)
	let opened = null
	p.w.document.addEventListener('anim:help', (e) => (opened = e.detail))
	p.$('version').click()
	assert.equal(opened, 'launch')
	assert.equal(p.$('launch-versions-text').textContent, 'anim-studio 0.2.0 · anim-studio core 1.0.0')
	const copy = p.$('launch-versions-text').nextElementSibling
	assert.equal(copy.textContent, 'Copier')
	let copied = null
	Object.defineProperty(p.w.navigator, 'clipboard', { value: { writeText: async (t) => (copied = t) } })
	copy.click()
	await until(() => copied, 'the copy')
	assert.equal(copied, 'anim-studio 0.2.0 · anim-studio core 1.0.0')
})

test('header : a gateway from another core shows the note, now engine ↔ gateway', async () => {
	const p = page({ gateway: '0.1.4' })
	await until(() => !p.$('version-note').hidden, 'the note')
	assert.equal(
		p.$('version-note').textContent,
		'Le moteur et la passerelle ne viennent pas de la même version : relance l’installation.',
	)
})

test('update : the chip opens the panel — version, size, « le moteur ne change pas », what changes ; « Plus tard » closes it', async () => {
	const p = page()
	await until(() => !p.$('update-available').hidden, 'the chip')
	assert.equal(p.$('update-available').textContent, 'Mise à jour disponible (0.2.1)')
	assert.ok(
		!p.asked.includes('GET https://api.github.com/repos/meitogi/anim-studio/tags?per_page=100'),
		'the gateway answered : no GitHub call',
	)
	p.$('update-available').click()
	const panel = p.$('update-panel')
	assert.equal(panel.querySelector('h2').textContent, 'anim-studio 0.2.1 · 0,9 Mo · le moteur ne change pas')
	assert.equal(panel.querySelector('.update-notes').textContent, '· Recherche dans les skills.\n· Export corrigé.')
	const buttons = [...panel.querySelectorAll('button')].map((b) => [b.textContent, b.hidden])
	assert.deepEqual(buttons, [
		['Plus tard', false],
		['Mettre à jour', false],
	])
	panel.querySelector('button').click()
	assert.ok(!p.$('update-panel') || !p.$('update-panel').open, 'closed')
	assert.ok(!p.asked.includes('POST /_gateway/update'), 'nothing asked')
})

test('update : while Claude works the update waits for the end of its answer, then asks the gateway', async () => {
	const p = page()
	await until(() => !p.$('update-available').hidden, 'the chip')
	const sessions = (running) =>
		p.w.document.dispatchEvent(new p.w.CustomEvent('anim:sessions', { detail: [{ id: 'a', running }] }))
	sessions(true)
	p.$('update-available').click()
	const panel = p.$('update-panel')
	const [, go] = panel.querySelectorAll('button')
	go.click()
	await new Promise((r) => setTimeout(r, 20))
	assert.equal(
		panel.querySelector('.update-line').textContent,
		'Claude travaille : la mise à jour se fera à la fin de sa réponse.',
	)
	assert.ok(!p.asked.includes('POST /_gateway/update'), 'not yet')
	sessions(false)
	await until(() => p.asked.includes('POST /_gateway/update'), 'the POST')
	await until(() => panel.querySelector('.update-line').textContent.includes('Redémarrage'), 'the restart line')
	assert.equal(panel.querySelector('.update-line').textContent, 'anim-studio 0.2.1 installé. Redémarrage…')
})

test('update : a refusal says why in French, nothing else happens ; a release for another core shows no button', async () => {
	const p = page({ post: { status: 422, body: { error: 'signature' } } })
	await until(() => !p.$('update-available').hidden, 'the chip')
	p.$('update-available').click()
	p.$('update-panel').querySelectorAll('button')[1].click()
	await until(
		() => p.$('update-panel').querySelector('.update-line').textContent === p.api.REFUSALS.signature,
		'the refusal',
	)
	assert.equal(p.$('update-panel').querySelector('button').textContent, 'Fermer')

	const q = page({ update: { ...RELEASE, available: { ...RELEASE.available, core: '^2.0.0' }, compatible: false } })
	await until(() => !q.$('update-available').hidden, 'the chip')
	q.$('update-available').click()
	const panel = q.$('update-panel')
	assert.equal(panel.querySelector('h2').textContent, 'anim-studio 0.2.1 · demande le moteur ^2.0.0')
	assert.equal(panel.querySelectorAll('button')[1].hidden, true)
	assert.equal(panel.querySelector('.update-line').textContent, q.api.REFUSALS.core)
})

test('update : no newer signed release → no chip, the tags are not asked ; no key in core → GitHub tags as in 0.1', async () => {
	const p = page({ update: { ...RELEASE, available: { ...RELEASE.available, version: '0.2.0' } } })
	await until(() => p.asked.includes('GET /_gateway/update'), 'the check')
	await new Promise((r) => setTimeout(r, 20))
	assert.equal(p.$('update-available').hidden, true)
	assert.equal(p.api.releaseFrom(RELEASE, '0.2.1'), null)
	assert.equal(p.api.releaseFrom(RELEASE, '0.2.0'), RELEASE)
	const q = page({ update: { enabled: false, core: '1.0.0', installed: null } })
	await until(() => q.asked.some((a) => a.includes('api.github.com')), 'the tags')
})

test('waitRestart : polls /api/info through the restart, reloads once the new app answers', async () => {
	const p = page()
	const answers = [new Error('down'), new Error('down'), { version: '0.2.0' }, { version: '0.2.1' }]
	let asked = 0
	p.w.fetch = async () => {
		const a = answers[Math.min(asked++, answers.length - 1)]
		if (a instanceof Error) throw a
		return { ok: true, json: async () => a }
	}
	let reloaded = 0
	await p.api.waitRestart('0.2.0', () => {}, { every: 1, reload: () => reloaded++ })
	assert.equal(reloaded, 1)
	assert.equal(asked, 4)
	assert.equal(p.api.sizeFr(899013), '0,9 Mo')
	assert.equal(p.api.sizeFr(12_345_678), '12,3 Mo')
})
