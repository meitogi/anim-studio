import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseMessage } from '../../web/messages.js'

test('messages : « Page prête » lines become page cards, in the variants Claude writes', () => {
	assert.deepEqual(parseMessage('Voilà ton outil.\nPage prête : [Carnet de tournage](/pages/carnet/)'), [
		{ type: 'text', text: 'Voilà ton outil.' },
		{ type: 'page', title: 'Carnet de tournage', name: 'carnet' },
	])
	for (const line of [
		'**Page prête :** [Carnet](/pages/carnet/)',
		'Page prête : [Carnet](/pages/carnet)',
		'page prête: [Carnet](/pages/carnet/index.html).',
		'Page prête : [Carnet](/pages/c%61rnet/)',
	]) {
		assert.deepEqual(parseMessage(line), [{ type: 'page', title: 'Carnet', name: 'carnet' }], line)
	}
})

test('messages : a page link that leaves its folder, points elsewhere or sits in a sentence stays text', () => {
	for (const text of [
		'Page prête : [x](/pages/../CLAUDE.md)',
		'Page prête : [x](/pages/%2e%2e/)',
		'Page prête : [x](/pages/a%2Fb/)',
		'Page prête : [x](https://evil.example/pages/x/)',
		'Page prête : [x](/pages/x/autre.html)',
		'Comme dit, Page prête : [x](/pages/x/) — non.',
		'```\nPage prête : [x](/pages/x/)\n```',
	]) {
		assert.deepEqual(parseMessage(text), [{ type: 'text', text }], text)
	}
})
