// Réglages, the foldable section of Aperçu, run by the page's own params.js
// in jsdom against the real index.html : the form built from the definitions an animation sends
// (anim:ready, relayed by preview.js as `preview-params`), live changes
// posted to the animation, « Enregistrer » and the defaults button. jsdom
// has no module scripts : params.js is evaluated as a classic script, its
// two imports from preview.js given as globals that record what they get.

import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import { describeParams } from '../../runtime/anim-runtime.js'

const web = new URL('../../web/', import.meta.url)
const windows = []
after(() => {
	for (const w of windows) w.close()
})

// The definitions as the runtime sends them (normalised by the runtime itself).
const PARAMS = describeParams({
	titre: { type: 'text', label: 'Titre', value: 'Nitrites', group: 'Texte' },
	taille: { type: 'number', label: 'Taille du titre', value: 90, min: 40, max: 160, step: 2, group: 'Texte' },
	opacite: { type: 'range', label: 'Opacité', value: 0.8, min: 0.2, max: 1, step: 0.05, group: 'Couleurs' },
	bande: { type: 'color', label: 'Couleur de la bande', value: '#1f6f5c', group: 'Couleurs' },
	entree: {
		type: 'select',
		label: 'Entrée',
		value: 'gauche',
		options: [{ value: 'gauche', label: 'Par la gauche' }, { value: 'fondu', label: 'En fondu' }, 3],
		group: 'Mouvement',
	},
	point: { type: 'boolean', label: 'Afficher le point', value: true, group: 'Mouvement' },
	libre: { type: 'text', label: 'Sans groupe', value: '' },
})
// What the animation loaded from its params.json : not the defaults.
const SAVED = { titre: 'Sel', taille: 120, opacite: 0.5, bande: '#ff0000', entree: 3, point: false, libre: '' }

/** The page ; `stored` is put in its localStorage before params.js runs. */
function page(stored = {}) {
	const dom = new JSDOM(readFileSync(new URL('index.html', web), 'utf8'), {
		url: 'http://127.0.0.1:26300/',
		runScripts: 'outside-only',
	})
	const w = dom.window
	windows.push(w)
	const posted = []
	const fetched = []
	let name = null
	w.state = () => ({ name })
	w.post = (msg) => posted.push(structuredClone(msg))
	w.fetch = async (url, init) => {
		fetched.push({ url, method: init.method, type: init.headers['content-type'], body: JSON.parse(init.body) })
		return { ok: true, status: 200, json: async () => ({}) }
	}
	for (const k in stored) w.localStorage.setItem(k, stored[k])
	w.eval(readFileSync(new URL('params.js', web), 'utf8').replace(/^import\b[^'"]*['"][^'"]*['"]/gm, ''))
	const doc = w.document
	const $ = (id) => doc.getElementById(id)
	return {
		w,
		$,
		posted,
		fetched,
		open(n) {
			name = n
			doc.dispatchEvent(new w.Event('preview-open'))
		},
		ready(params, values) {
			doc.dispatchEvent(new w.CustomEvent('preview-params', { detail: { params, values } }))
		},
		field: (id) => doc.getElementById(`param-${id}`),
		label: (id) => doc.querySelector(`label[for="param-${id}"]`)?.textContent,
		change(id, set) {
			const input = doc.getElementById(`param-${id}`)
			set(input)
			input.dispatchEvent(new w.Event('input', { bubbles: true }))
		},
		visible: (el) => !el.hidden,
	}
}

test('réglages : nothing open, then waiting, then the form for every type with its labels, bounds, options and the loaded values', () => {
	const p = page()
	assert.match(p.$('params-state').textContent, /Ouvre une animation/)
	assert.equal(p.visible(p.$('params-save')), false)
	assert.equal(p.visible(p.$('params-body')), false)
	p.open('nitrites-titre')
	assert.match(p.$('params-state').textContent, /En attente/)
	p.ready(PARAMS, SAVED)
	assert.equal(p.visible(p.$('params-body')), true)
	assert.equal(p.$('params').dataset.params, 'some')
	assert.equal(p.$('params-fold').getAttribute('aria-expanded'), 'true')

	// Groups in order of appearance, the ungrouped param first, without a legend.
	const sets = [...p.$('params-form').querySelectorAll('fieldset')]
	assert.deepEqual(
		sets.map((s) => s.querySelector('legend')?.textContent ?? null),
		[null, 'Texte', 'Couleurs', 'Mouvement'],
	)
	assert.deepEqual(
		[...sets[1].querySelectorAll('[data-id]')].map((e) => e.dataset.id),
		['titre', 'taille'],
	)

	assert.equal(p.label('titre'), 'Titre')
	assert.equal(p.field('titre').type, 'text')
	assert.equal(p.field('titre').value, 'Sel')

	const taille = p.field('taille')
	assert.equal(p.label('taille'), 'Taille du titre')
	assert.deepEqual(
		[taille.type, taille.min, taille.max, taille.step, taille.value],
		['number', '40', '160', '2', '120'],
	)

	const opacite = p.field('opacite')
	assert.deepEqual(
		[opacite.type, opacite.min, opacite.max, opacite.step, opacite.value],
		['range', '0.2', '1', '0.05', '0.5'],
	)
	assert.equal(opacite.parentElement.querySelector('output').textContent, '0,5')

	assert.deepEqual([p.field('bande').type, p.field('bande').value], ['color', '#ff0000'])

	const entree = p.field('entree')
	assert.equal(entree.tagName, 'SELECT')
	assert.deepEqual(
		[...entree.options].map((o) => [o.value, o.textContent]),
		[
			['gauche', 'Par la gauche'],
			['fondu', 'En fondu'],
			['3', '3'],
		],
	)
	assert.equal(entree.selectedIndex, 2)

	assert.deepEqual([p.field('point').type, p.field('point').checked], ['checkbox', false])
	assert.equal(p.label('point'), 'Afficher le point')

	assert.equal(p.$('params-state').textContent, 'Enregistré')
	assert.equal(p.$('params-save').disabled, true, 'nothing to save yet')
	assert.equal(p.posted.length, 0, 'loading sends nothing')
})

test('réglages : each change posts anim:params with every value, typed ; the section says « non enregistré »', () => {
	const p = page()
	p.open('nitrites-titre')
	p.ready(PARAMS, SAVED)
	p.change('opacite', (i) => (i.value = '0.75'))
	assert.deepEqual(p.posted.at(-1), { type: 'anim:params', values: { ...SAVED, opacite: 0.75 } })
	assert.equal(p.field('opacite').parentElement.querySelector('output').textContent, '0,75')
	p.change('taille', (i) => (i.value = '100'))
	p.change('titre', (i) => (i.value = 'Sucre'))
	p.change('bande', (i) => (i.value = '#00ff00'))
	p.change('entree', (i) => (i.selectedIndex = 1))
	p.change('point', (i) => (i.checked = true))
	assert.equal(p.posted.length, 6)
	assert.deepEqual(p.posted.at(-1).values, {
		titre: 'Sucre',
		taille: 100,
		opacite: 0.75,
		bande: '#00ff00',
		entree: 'fondu',
		point: true,
		libre: '',
	})
	p.change('entree', (i) => (i.selectedIndex = 2))
	assert.strictEqual(p.posted.at(-1).values.entree, 3, 'a numeric option goes back as a number')
	p.change('taille', (i) => (i.value = ''))
	assert.equal(p.posted.length, 7, 'an emptied number field sends nothing')

	assert.match(p.$('params-state').textContent, /^Non enregistré/)
	assert.match(p.$('params-state').textContent, /export vidéo utilise les valeurs affichées/)
	assert.equal(p.$('params-fold').dataset.dirty, 'true')
	assert.equal(p.$('params-save').disabled, false)
})

test('réglages : Enregistrer PUTs the values on screen, then the section is clean ; the defaults button posts the defaults', async () => {
	const p = page()
	p.open('nitrites titre')
	p.ready(PARAMS, SAVED)
	p.change('titre', (i) => (i.value = 'Sucre'))
	p.$('params-save').click()
	await new Promise((r) => setTimeout(r, 0))
	assert.deepEqual(p.fetched, [
		{
			url: '/api/animations/nitrites%20titre/params',
			method: 'PUT',
			type: 'application/json',
			body: { ...SAVED, titre: 'Sucre' },
		},
	])
	assert.equal(p.$('params-state').textContent, 'Enregistré')
	assert.equal(p.$('params-fold').dataset.dirty, 'false')

	p.$('params-reset').click()
	const defaults = {
		titre: 'Nitrites',
		taille: 90,
		opacite: 0.8,
		bande: '#1f6f5c',
		entree: 'gauche',
		point: true,
		libre: '',
	}
	assert.deepEqual(p.posted.at(-1), { type: 'anim:params', values: defaults })
	assert.equal(p.field('titre').value, 'Nitrites', 'the form shows them')
	assert.equal(p.field('point').checked, true)
	assert.equal(p.$('params-reset').disabled, true)
	assert.match(p.$('params-state').textContent, /^Non enregistré/, 'not saved until Enregistrer')
})

test('réglages : a refused save says so ; an animation without params gets the sentence', async () => {
	const p = page()
	p.w.fetch = async () => ({ ok: false, status: 404 })
	p.open('a')
	p.ready(PARAMS, SAVED)
	p.change('titre', (i) => (i.value = 'x'))
	p.$('params-save').click()
	await new Promise((r) => setTimeout(r, 0))
	assert.equal(p.$('params-state').textContent, "L'enregistrement a échoué : HTTP 404")

	p.open('ancienne')
	p.ready({}, {})
	assert.equal(p.$('params-state').textContent, 'Aucun pour cette animation.')
	assert.equal(p.visible(p.$('params-ask')), true, 'with the link that asks Claude')
	assert.equal(p.$('params').dataset.params, 'none')
	assert.equal(p.visible(p.$('params-body')), false, 'one line, folded small')
	assert.equal(p.$('params-fold').disabled, true)
	assert.equal(p.$('params-form').children.length, 0)
	assert.equal(p.visible(p.$('params-save')), false)
})

test('réglages : the header folds the section, and the next page load remembers it', () => {
	const p = page()
	p.open('a')
	p.ready(PARAMS, SAVED)
	p.$('params-fold').click()
	assert.equal(p.visible(p.$('params-body')), false)
	assert.equal(p.$('params-fold').getAttribute('aria-expanded'), 'false')
	assert.equal(p.visible(p.$('params-save')), true, 'Enregistrer stays in the header')
	assert.equal(p.w.localStorage.getItem('anim-studio.paramsFolded'), '1')
	const q = page({ 'anim-studio.paramsFolded': p.w.localStorage.getItem('anim-studio.paramsFolded') })
	q.open('a')
	q.ready(PARAMS, SAVED)
	assert.equal(q.visible(q.$('params-body')), false, 'folded on the next load')
	q.$('params-fold').click()
	assert.equal(q.visible(q.$('params-body')), true)
	assert.equal(q.w.localStorage.getItem('anim-studio.paramsFolded'), '0')
})

test('index.html : Réglages is a section of Aperçu, not a tab, with its stylesheet and script', () => {
	const html = readFileSync(new URL('index.html', web), 'utf8')
	const doc = new JSDOM(html).window.document
	assert.equal(
		doc.querySelectorAll('.tabs [data-tab]').length,
		0,
		"the tabs are made by tabs.js : an animation's tab is its Aperçu",
	)
	assert.equal(doc.getElementById('preview-select'), null, 'no list of every animation in Aperçu')
	assert.ok(doc.querySelector('section[data-panel="preview"] #params #params-form'))
	assert.equal(doc.querySelector('[data-panel="params"]'), null)
	assert.ok(doc.querySelector('link[href="/params.css"]'))
	assert.ok(doc.querySelector('script[src="/params.js"][type="module"]'))
})

test("preview.js relays the animation's anim:ready to Réglages, and its post() reaches the preview frame", () => {
	const dom = new JSDOM(readFileSync(new URL('index.html', web), 'utf8'), {
		url: 'http://127.0.0.1:26300/',
		runScripts: 'outside-only',
	})
	const w = dom.window
	windows.push(w)
	// Each module in its own block ; params.js gets preview.js's post() and state().
	const source = (file) =>
		readFileSync(new URL(file, web), 'utf8')
			.replace(/^import\b[^'"]*['"][^'"]*['"]/gm, '')
			.replace(/^export /gm, '')
	w.eval(`{\n${source('preview.js')}\nwindow.post = post; window.state = state; window.openPreview = open\n}`)
	w.eval(`{\n${source('params.js')}\n}`)
	const doc = w.document
	w.openPreview('nitrites-titre')
	const frame = doc.getElementById('preview-frame')
	const sent = []
	frame.contentWindow.postMessage = (msg, origin) => sent.push([structuredClone(msg), origin])
	const ready = {
		type: 'anim:ready',
		duration: 2,
		fps: 30,
		width: 1920,
		height: 1080,
		background: 'transparent',
		params: PARAMS,
		values: SAVED,
	}

	w.dispatchEvent(
		new w.MessageEvent('message', { data: ready, origin: 'http://evil.example', source: frame.contentWindow }),
	)
	assert.equal(doc.getElementById('params-form').children.length, 0, 'another origin is not listened to')
	w.dispatchEvent(
		new w.MessageEvent('message', { data: ready, origin: 'http://127.0.0.1:26301', source: frame.contentWindow }),
	)
	assert.equal(doc.getElementById('param-titre').value, 'Sel')

	const input = doc.getElementById('param-titre')
	input.value = 'Gras'
	input.dispatchEvent(new w.Event('input', { bubbles: true }))
	assert.deepEqual(sent, [[{ type: 'anim:params', values: { ...SAVED, titre: 'Gras' } }, 'http://127.0.0.1:26301']])

	// A rebuild's anim:info reply does not reset what is on screen ; a failed rebuild is shown.
	w.dispatchEvent(
		new w.MessageEvent('message', {
			data: { ...ready, type: 'anim:info' },
			origin: 'http://127.0.0.1:26301',
			source: frame.contentWindow,
		}),
	)
	assert.equal(doc.getElementById('param-titre').value, 'Gras')
	w.dispatchEvent(
		new w.MessageEvent('message', {
			data: { type: 'anim:error', message: 'build a échoué' },
			origin: 'http://127.0.0.1:26301',
			source: frame.contentWindow,
		}),
	)
	assert.match(doc.getElementById('params-state').textContent, /n'a pas pu appliquer ces réglages : build a échoué/)
})
