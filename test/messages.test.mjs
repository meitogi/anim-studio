import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseMessage } from '../web/messages.js'

test('messages : « Animation prête » and « Plan prêt » lines become cards, with their title and name', () => {
	const parts = parseMessage(
		'Bonne idée. Voici le résultat :\n1. la molécule\n\nAnimation prête : [Nitrites — molécule](/animations/nitrites-molecule/)\nClique sur « Ouvrir à côté ».\nPlan prêt : [Nitrites dans le jambon](/videos/nitrites-jambon/PLAN.md)',
	)
	assert.deepEqual(parts, [
		{ type: 'text', text: 'Bonne idée. Voici le résultat :\n1. la molécule' },
		{ type: 'animation', title: 'Nitrites — molécule', name: 'nitrites-molecule' },
		{ type: 'text', text: 'Clique sur « Ouvrir à côté ».' },
		{ type: 'plan', title: 'Nitrites dans le jambon', topic: 'nitrites-jambon' },
	])
})

test('messages : the variants Claude writes — bold label, no trailing slash, index.html, encoded name, final dot', () => {
	for (const line of [
		'**Animation prête :** [Sel](/animations/sel-5g/)',
		'**Animation prête** : [Sel](/animations/sel-5g)',
		'Animation prête : [Sel](/animations/sel-5g/index.html).',
		'  animation prête: [Sel](/animations/sel%2D5g/)  ',
	]) {
		assert.deepEqual(parseMessage(line), [{ type: 'animation', title: 'Sel', name: 'sel-5g' }], line)
	}
})

test('messages : anything else stays text — other links, a card line inside a sentence, a name leaving its folder', () => {
	for (const text of [
		'Voir [la doc](https://example.com) pour la suite.',
		'Comme dit plus haut, Animation prête : [Sel](/animations/sel/) — non.',
		'Animation prête : [x](/animations/../CLAUDE.md)',
		'Animation prête : [x](/animations/%2e%2e/)',
		'Animation prête : [x](/animations/a%2Fb/)',
		'Animation prête : [x](https://evil.example/animations/x/)',
		'Plan prêt : [x](/videos/x/notes.md)',
	]) {
		assert.deepEqual(parseMessage(text), [{ type: 'text', text }], text)
	}
	assert.deepEqual(parseMessage(''), [])
})
