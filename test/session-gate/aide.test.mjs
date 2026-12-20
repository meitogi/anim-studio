// Aide › « Contexte, limites, cache » (web/usage-help.js, web/help.js) : one
// section per chip, and `anim:help` « usage#<section> » opens the tab there.

import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import { USAGE_HELP } from '../../web/usage-help.js'

const web = new URL('../../web/', import.meta.url)
/** A web/ file's source, its imports and exports stripped, to eval in the page. */
const source = (file) =>
	readFileSync(new URL(file, web), 'utf8')
		.replace(/^import\b[^'"]*['"][^'"]*['"]/gm, '')
		.replace(/^export /gm, '')
const windows = []
after(() => {
	for (const w of windows) w.close()
})

test('sections : context, limits, cache, then the gate ; the thresholds from the rule', () => {
	assert.deepEqual(
		USAGE_HELP.map(([id]) => id),
		['context', 'limits', 'cache', 'gate'],
	)
	const text = JSON.stringify(USAGE_HELP)
	assert.match(text, /À 60 % : un encart remplace la zone de saisie/)
	assert.match(text, /« Refaire cet exemple » ouvre une nouvelle session avec le premier message de l’exemple/)
	assert.match(text, /bouton Copier/)
	assert.match(text, /le texte est écrit dans la zone de saisie de la nouvelle session, sans être envoyé/)
})

test('anim:help « usage#cache » : the tab shown, scrolled to its section', () => {
	const dom = new JSDOM(readFileSync(new URL('index.html', web), 'utf8'), {
		url: 'http://127.0.0.1:26300/',
		runScripts: 'outside-only',
	})
	const w = dom.window
	windows.push(w)
	w.fetch = () => new Promise(() => {})
	const scrolled = []
	w.HTMLElement.prototype.scrollIntoView = function () {
		scrolled.push(this.id)
	}
	Object.assign(
		w,
		w.eval(`(() => {${source('shortcuts.js')}\nreturn { shortcuts, SHORTCUTS, SCOPES, keyOf, keyLabel } })()`),
	)
	Object.assign(w, w.eval(`(() => {${source('settings.js')}\nreturn { dialogTabs, openModal } })()`))
	Object.assign(
		w,
		w.eval(`(() => {${source('gate-rule.js')}\n${source('usage-help.js')}\nreturn { renderUsageHelp } })()`),
	)
	w.eval(`(() => {${source('help.js')}})()`)
	/** The element of id `id`. */
	const $ = (id) => w.document.getElementById(id)
	assert.deepEqual(
		[...$('help-usage').children].map((s) => [s.id, s.querySelector('h3').textContent]),
		[
			['help-context', 'Le contexte (l’anneau)'],
			['help-limits', 'Les limites 5 h et semaine (le sablier, le calendrier)'],
			['help-cache', 'Le cache (l’horloge)'],
			['help-gate', 'L’encart à la place de la saisie'],
		],
	)
	w.document.dispatchEvent(new w.CustomEvent('anim:help', { detail: 'usage#cache' }))
	assert.equal($('help').hasAttribute('open'), true)
	assert.equal($('help').querySelector('[role="tab"][aria-selected="true"]').textContent, 'Contexte, limites, cache')
	assert.equal($('help-usage').hidden, false)
	assert.deepEqual(scrolled, ['help-cache'])
})
