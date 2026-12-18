import { test } from 'node:test'
import assert from 'node:assert/strict'
import { markdown, parseMessage } from '../../web/messages.js'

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

const t = (text) => ({ type: 'text', text })
const p = (...inline) => ({ type: 'paragraph', inline })

test('messages : a card line inside a code fence stays code — closed or still streaming', () => {
	const fenced = '```\nAnimation prête : [x](/animations/x/)\n```'
	assert.deepEqual(parseMessage(`${fenced}\nPlan prêt : [y](/videos/y/PLAN.md)`), [
		t(fenced),
		{ type: 'plan', title: 'y', topic: 'y' },
	])
	const open = 'Voici :\n~~~~md\nAnimation prête : [x](/animations/x/)\n~~~'
	assert.deepEqual(parseMessage(open), [t(open)])
	assert.deepEqual(markdown(open)[1], { type: 'code', lang: 'md', text: 'Animation prête : [x](/animations/x/)\n~~~' })
})

test('markdown : paragraphs keep their line breaks, a blank line splits them', () => {
	assert.deepEqual(markdown('ligne 1\nligne 2\n\n  ligne 3'), [p(t('ligne 1\nligne 2')), p(t('ligne 3'))])
})

test('markdown : headings # to ###, deeper ones shown as ###, closing hashes dropped', () => {
	assert.deepEqual(markdown('# Un\n## Deux ##\n### Trois\n#### Quatre\n#pas un titre'), [
		{ type: 'heading', level: 1, inline: [t('Un')] },
		{ type: 'heading', level: 2, inline: [t('Deux')] },
		{ type: 'heading', level: 3, inline: [t('Trois')] },
		{ type: 'heading', level: 3, inline: [t('Quatre')] },
		p(t('#pas un titre')),
	])
})

test('markdown : fenced code keeps its language and its text verbatim ; unterminated runs to the end', () => {
	assert.deepEqual(markdown('Avant\n```js\nconst a = `x` < 2 && **b**\n\n  indent()\n```\nAprès'), [
		p(t('Avant')),
		{ type: 'code', lang: 'js', text: 'const a = `x` < 2 && **b**\n\n  indent()' },
		p(t('Après')),
	])
	assert.deepEqual(markdown('````\n```\nnested\n```\n````'), [{ type: 'code', lang: '', text: '```\nnested\n```' }])
	assert.deepEqual(markdown('```python\nprint(1)\n# pas un titre'), [
		{ type: 'code', lang: 'python', text: 'print(1)\n# pas un titre' },
	])
	assert.deepEqual(markdown('``` x ```'), [p({ type: 'code', text: 'x' })])
})

test('markdown : bullet and numbered lists, their items, one nested level, the start number', () => {
	const item = (text, sub = null) => ({ inline: [t(text)], sub })
	assert.deepEqual(markdown('- un\n* deux\n  - sous un\n  - sous deux\n+ trois\n  suite de trois'), [
		{
			type: 'list',
			ordered: false,
			start: 1,
			items: [
				item('un'),
				item('deux', { type: 'list', ordered: false, start: 1, items: [item('sous un'), item('sous deux')] }),
				item('trois\nsuite de trois'),
			],
		},
	])
	assert.deepEqual(markdown('3. trois\n4) quatre\n   1. a\n\n5. cinq\n\nFin'), [
		{
			type: 'list',
			ordered: true,
			start: 3,
			items: [
				item('trois'),
				item('quatre', { type: 'list', ordered: true, start: 1, items: [item('a')] }),
				item('cinq'),
			],
		},
		p(t('Fin')),
	])
	assert.deepEqual(markdown('- a\n1. b'), [
		{ type: 'list', ordered: false, start: 1, items: [item('a')] },
		{ type: 'list', ordered: true, start: 1, items: [item('b')] },
	])
})

test('markdown : blockquotes hold blocks, --- *** ___ are rules', () => {
	assert.deepEqual(markdown('> **Note**\n> suite\n>\n> - point\n\n---\n* * *\n___'), [
		{
			type: 'quote',
			blocks: [
				p({ type: 'strong', children: [t('Note')] }, t('\nsuite')),
				{ type: 'list', ordered: false, start: 1, items: [{ inline: [t('point')], sub: null }] },
			],
		},
		{ type: 'rule' },
		{ type: 'rule' },
		{ type: 'rule' },
	])
})

test('markdown : GFM tables — header, alignment, cells (pipes inside code and escaped kept), short rows padded', () => {
	assert.deepEqual(markdown('| Atome | Couleur | Rayon |\n|:--|:-:|--:|\n| N | **bleu** | `a|b` |\n| O \\| x |\nFin'), [
		{
			type: 'table',
			align: ['left', 'center', 'right'],
			head: [[t('Atome')], [t('Couleur')], [t('Rayon')]],
			rows: [
				[[t('N')], [{ type: 'strong', children: [t('bleu')] }], [{ type: 'code', text: 'a|b' }]],
				[[t('O | x')], [], []],
			],
		},
		p(t('Fin')),
	])
	assert.deepEqual(markdown('a | b\n--|--\n1 | 2'), [
		{ type: 'table', align: ['', ''], head: [[t('a')], [t('b')]], rows: [[[t('1')], [t('2')]]] },
	])
	assert.deepEqual(markdown('pas | une table\n---'), [p(t('pas | une table')), { type: 'rule' }])
})

test('markdown : inline code, bold, italic, links keep their payload ; links carry the URL as data only', () => {
	assert.deepEqual(
		markdown(
			'Le `fichier.js`, **gras**, *italique*, _aussi_, ***les deux*** et [la doc](https://example.com/a_b?x=1 "titre").',
		),
		[
			p(
				t('Le '),
				{ type: 'code', text: 'fichier.js' },
				t(', '),
				{ type: 'strong', children: [t('gras')] },
				t(', '),
				{ type: 'em', children: [t('italique')] },
				t(', '),
				{ type: 'em', children: [t('aussi')] },
				t(', '),
				{ type: 'strong', children: [{ type: 'em', children: [t('les deux')] }] },
				t(' et '),
				{ type: 'link', url: 'https://example.com/a_b?x=1', children: [t('la doc')] },
				t('.'),
			),
		],
	)
	assert.deepEqual(markdown('[**gras**](/x)'), [
		p({ type: 'link', url: '/x', children: [{ type: 'strong', children: [t('gras')] }] }),
	])
})

test('markdown : what is not Markdown stays as written — snake_case, lone stars, escapes, unclosed code, HTML', () => {
	for (const [src, text] of [
		['mon_fichier_test.js et 5 * 3 * 2', 'mon_fichier_test.js et 5 * 3 * 2'],
		['\\*pas italique\\* et \\`pas code\\`', '*pas italique* et `pas code`'],
		['un ` seul et **pas fermé', 'un ` seul et **pas fermé'],
		['[pas un lien] (x) et [vide]()x', '[pas un lien] (x) et '],
		[
			'<img src=x onerror=alert(1)> <script>alert(1)</script> <a href="https://e.x">a</a>',
			'<img src=x onerror=alert(1)> <script>alert(1)</script> <a href="https://e.x">a</a>',
		],
	]) {
		const blocks = markdown(src)
		assert.equal(blocks.length, 1, src)
		assert.equal(blocks[0].inline[0].text, text, src)
	}
})
