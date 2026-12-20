// The chat's Markdown, rendered by the page's own app.js in jsdom : every
// construct becomes the expected element, HTML in Claude's text stays text,
// code copies its exact text. The page's scripts run as classic scripts
// (jsdom has no module scripts) : copy.js is evaluated before them, the other
// imports are given as globals — messages.js as it is, stand-ins for
// layout.js. No server : fetch never answers (or serves one plan), the
// WebSocket never opens, messages are fed through app.js's own `receive`.

import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import { markdown, parseMessage } from '../../web/messages.js'

const web = new URL('../../web/', import.meta.url)
const sample = readFileSync(new URL('../fixtures/markdown-sample.md', import.meta.url), 'utf8')

// A window left open (a failed assertion) would keep its timers alive.
const windows = []
after(() => {
	for (const w of windows) w.close()
})

/** The page with copy.js and `scripts` evaluated ; `plans` answers GET /api/plans. */
function page(scripts = ['app.js'], plans) {
	const dom = new JSDOM(readFileSync(new URL('index.html', web), 'utf8'), {
		url: 'http://127.0.0.1:26300/',
		runScripts: 'outside-only',
	})
	const w = dom.window
	windows.push(w)
	const copied = []
	w.fetch = (path) =>
		plans && path === '/api/plans' ? Promise.resolve({ ok: true, json: async () => plans }) : new Promise(() => {})
	w.WebSocket = class {
		static OPEN = 1
		readyState = 0
		addEventListener() {}
	}
	Object.defineProperty(w.navigator, 'clipboard', {
		configurable: true,
		value: { writeText: async (text) => copied.push(text) },
	})
	w.parseMessage = parseMessage
	w.markdown = markdown
	w.resultCard = (p) => {
		const card = w.document.createElement('div')
		card.className = 'result-card'
		card.textContent = p.title
		return card
	}
	w.openAnimation = () => {}
	// An eval's const stay in that eval : app.js hands its `receive` out.
	const source = (file) =>
		readFileSync(new URL(file, web), 'utf8')
			.replace(/^import\b[^'"]*['"][^'"]*['"]/gm, '')
			.replace(/^export /gm, '') + (file === 'app.js' ? '\nwindow.receive = receive' : '')
	for (const file of ['copy.js', ...scripts]) w.eval(source(file))
	return { w, receive: w.receive, messages: w.document.getElementById('messages'), copied }
}

const ALLOWED = [
	'DIV',
	'P',
	'H1',
	'H2',
	'H3',
	'UL',
	'OL',
	'LI',
	'BLOCKQUOTE',
	'HR',
	'PRE',
	'CODE',
	'STRONG',
	'EM',
	'SPAN',
	'BUTTON',
	'TABLE',
	'THEAD',
	'TBODY',
	'TR',
	'TH',
	'TD',
	'svg',
	'path',
]
const ATTRIBUTES = ['class', 'title', 'type', 'style', 'start', 'aria-label', 'aria-hidden', 'viewBox', 'd']

/** Every element and attribute in the bubble is one the renderer makes. */
function onlyRendererNodes(bubble) {
	for (const node of bubble.querySelectorAll('*')) {
		assert.ok(ALLOWED.includes(node.tagName), `unexpected <${node.tagName.toLowerCase()}>`)
		for (const a of node.attributes)
			assert.ok(ATTRIBUTES.includes(a.name), `unexpected attribute ${a.name} on <${node.tagName.toLowerCase()}>`)
	}
}

const texts = (root, selector) => Array.from(root.querySelectorAll(selector), (n) => n.textContent)

function checkSample(bubble) {
	onlyRendererNodes(bubble)
	assert.deepEqual(texts(bubble, 'h1, h2, h3'), ["Plan de l'animation", 'Étapes', 'Le code'])
	assert.deepEqual(
		Array.from(bubble.querySelectorAll('h1, h2, h3'), (n) => n.tagName),
		['H1', 'H2', 'H3'],
	)
	assert.deepEqual(texts(bubble, 'p strong'), ['molécule de nitrite'])
	assert.deepEqual(texts(bubble, 'p em'), ['rotation lente'])
	assert.deepEqual(texts(bubble, 'p > code'), ['scene.js'])
	const link = bubble.querySelector('.md-link')
	assert.equal(link.tagName, 'SPAN')
	assert.equal(link.textContent, 'fiche ANSES')
	assert.equal(link.title, 'https://www.anses.fr/fr/content/nitrites')
	assert.match(bubble.querySelector('p').textContent, /scene\.js`?\.\nUne deuxième ligne/)
	assert.deepEqual(texts(bubble, '.md > ol > li'), [
		'Poser la molécule au centre',
		'Ajouter les liaisonssimple N–Odouble N=O',
		'Lancer la rotation',
	])
	assert.deepEqual(texts(bubble, 'ol li > ul > li'), ['simple N–O', 'double N=O'])
	assert.deepEqual(texts(bubble, '.md > ul > li'), ['Durée : 8 s', 'Format : 1920 × 1080'])
	assert.equal(bubble.querySelector('.md-code pre code').className, 'language-js')
	assert.equal(
		bubble.querySelector('.md-code pre code').textContent,
		'const molecule = new Group()\nmolecule.rotation.y += 0.01 // une très longue ligne de commentaire pour vérifier que le bloc défile horizontalement au lieu de couper la ligne',
	)
	for (const box of bubble.querySelectorAll('.md-code')) {
		const icon = box.querySelector(':scope > .copy-icon')
		assert.equal(icon.getAttribute('aria-label'), 'Copier')
		assert.ok(icon.querySelector('svg path'), 'an icon, not a text button')
	}
	assert.deepEqual(
		Array.from(bubble.querySelectorAll('.md p code, .md td code'), (n) => n.title),
		['Cliquer pour copier', 'Cliquer pour copier'],
	)
	assert.equal(
		bubble.querySelector('blockquote p').textContent,
		'Astuce : garde la caméra fixe,\nseule la molécule tourne.',
	)
	assert.equal(bubble.querySelectorAll('hr').length, 1)
	assert.equal(bubble.querySelector('.md-table > table') !== null, true)
	assert.deepEqual(texts(bubble, 'th'), ['Atome', 'Couleur', 'Rayon'])
	assert.deepEqual(texts(bubble, 'td'), ['N', 'bleu', '0.7', 'O', 'rouge', '0.6'])
	assert.deepEqual(
		Array.from(bubble.querySelectorAll('tr:first-child td'), (n) => n.style.textAlign),
		['left', 'center', 'right'],
	)
	const last = Array.from(bubble.querySelectorAll('p')).at(-1).textContent
	assert.equal(last, 'Le HTML reste du texte : <img src=x onerror=alert(1)> et <script>alert(1)</script>.')
}

test('markdown dom : a streamed reply renders every construct while it streams, HTML stays text', async () => {
	const { w, receive, messages, copied } = page()
	const reply = `${sample}\n\`\`\`\nAnimation prête : [dans le code](/animations/code/)\n\`\`\`\nAnimation prête : [Nitrites](/animations/nitrites/)`
	for (let i = 0; i < reply.length; i += 37) {
		receive({ type: 'delta', text: reply.slice(i, i + 37) })
		// While it streams, a half-written fence is already a code block.
		if (i === 37 * 12) assert.ok(messages.querySelector('.msg.assistant p'), 'paragraphs render mid-stream')
	}
	receive({ type: 'assistant-end' })
	assert.equal(messages.children.length, 1)
	const bubble = messages.firstElementChild
	checkSample(bubble)
	assert.deepEqual(
		texts(bubble, '.result-card'),
		['Nitrites'],
		'the card line outside the fence is a card, the one inside stays code',
	)
	assert.equal(
		bubble.querySelectorAll('.md-code')[1].querySelector('code').textContent,
		'Animation prête : [dans le code](/animations/code/)',
	)
	assert.equal(bubble.querySelector('img, script, a, iframe'), null)

	const block = bubble.querySelector('.md-code')
	block.querySelector('.copy-icon').click()
	await new Promise((r) => setTimeout(r, 0))
	assert.equal(
		copied[0],
		'const molecule = new Group()\nmolecule.rotation.y += 0.01 // une très longue ligne de commentaire pour vérifier que le bloc défile horizontalement au lieu de couper la ligne',
	)
	assert.equal(block.querySelector('.copy-icon').title, 'Copié')
	const inline = bubble.querySelector('td code')
	inline.click()
	await new Promise((r) => setTimeout(r, 0))
	assert.equal(copied[1], '0.7')
	assert.equal(inline.dataset.copied, 'Copié')
	assert.equal(inline.textContent, '0.7', 'the feedback is not part of the code')

	// A delta after the end opens a new bubble.
	receive({ type: 'delta', text: '```sh\nnpm test' })
	assert.equal(messages.children.length, 2)
	assert.equal(messages.lastElementChild.querySelector('.md-code code').textContent, 'npm test')
	w.close()
})

test('markdown dom : a resumed session renders the assistant as Markdown and the user as plain text', () => {
	const { w, receive, messages } = page()
	receive({
		type: 'history',
		messages: [
			{ role: 'user', text: '**pas du gras** <b>ni du HTML</b>' },
			{ role: 'assistant', text: sample },
		],
	})
	const [user, assistant] = messages.children
	assert.equal(user.textContent, '**pas du gras** <b>ni du HTML</b>')
	assert.equal(user.children.length, 0)
	checkSample(assistant)
	w.close()
})

test('history : « Session reprise » after an idle session, none when it is opened mid-turn', () => {
	const { w, receive, messages } = page()
	const lines = () => [...messages.children].map((n) => n.textContent)
	receive({
		type: 'history',
		messages: [
			{ role: 'user', text: 'Bonjour' },
			{ role: 'assistant', text: 'Salut' },
		],
		streaming: '',
		running: false,
	})
	assert.deepEqual(lines(), ['Bonjour', 'Salut', 'Session reprise : la suite de la conversation continue ici.'])
	receive({ type: 'history', messages: [{ role: 'user', text: 'Écris ALPHA' }], streaming: 'ALPHA-1', running: true })
	assert.deepEqual(lines(), ['Écris ALPHA', 'ALPHA-1'])
	receive({ type: 'delta', text: ' ALPHA-2' })
	assert.deepEqual(lines(), ['Écris ALPHA', 'ALPHA-1 ALPHA-2'])
	w.close()
})

test('history : a stopped turn (« [Request interrupted by user] ») is the quiet « Interrompu. » line, never a user bubble', () => {
	const { w, receive, messages } = page()
	receive({
		type: 'history',
		messages: [
			{ role: 'user', text: 'Fais rebondir le logo' },
			{ role: 'assistant', text: 'Je commence' },
			{ role: 'user', text: '[Request interrupted by user]' },
			{ role: 'user', text: '[Request interrupted by user for tool use]' },
			{ role: 'user', text: 'Reprends' },
		],
		streaming: '',
		running: true,
	})
	const lines = [...messages.children].map((n) => [n.className, n.textContent])
	assert.deepEqual(lines, [
		['msg user', 'Fais rebondir le logo'],
		['msg assistant', 'Je commence'],
		['msg system', 'Interrompu.'],
		['msg system', 'Interrompu.'],
		['msg user', 'Reprends'],
	])
	w.close()
})

test('markdown dom : a 20 KB reply renders fast enough to re-render on every delta', (t) => {
	const { w, receive, messages } = page()
	let reply = ''
	while (reply.length < 20_000) reply += `${sample}\n`
	receive({ type: 'delta', text: reply })
	const runs = 20
	const start = performance.now()
	for (let i = 0; i < runs; i++) receive({ type: 'delta', text: ' ' })
	const each = (performance.now() - start) / runs
	t.diagnostic(
		`20 KB reply (${reply.length} chars, ${messages.querySelectorAll('.msg.assistant *').length} elements) : ${each.toFixed(1)} ms per render in jsdom`,
	)
	assert.ok(each < 500, `${each} ms per render`)
	w.close()
})

test('markdown dom : a one-line code block gets its copy icon too', async () => {
	const { w, receive, messages, copied } = page()
	receive({ type: 'delta', text: '```\nnpm run build\n```' })
	messages.querySelector('.md-code .copy-icon').click()
	await new Promise((r) => setTimeout(r, 0))
	assert.deepEqual(copied, ['npm run build'])
	w.close()
})

test('copy : the « Vidéos » tab prompt has the same icon, which copies the exact prompt', async () => {
	const prompt = 'Anime la molécule de nitrite :\n- rotation lente\n- fond <noir>'
	const { w, copied } = page(
		['plans.js'],
		[
			{
				title: 'Nitrites',
				topic: 'nitrites',
				sequences: [{ id: 'S1', timecode: '0:00', title: 'Molécule', prompt, done: false }],
			},
		],
	)
	const doc = w.document
	// A Vidéos tab shown (tabs.js) : plans.js lists the plans.
	doc.dispatchEvent(
		new w.CustomEvent('anim:tab', {
			detail: { tab: { id: 't1', kind: 'videos', key: null, title: 'Vidéos', state: {} } },
		}),
	)
	await new Promise((r) => setTimeout(r, 0))
	const box = doc.querySelector('.plan-prompt .copy-box')
	assert.equal(box.querySelector('pre').textContent, prompt)
	const icon = box.querySelector(':scope > .copy-icon')
	assert.equal(icon.getAttribute('aria-label'), 'Copier')
	icon.click()
	await new Promise((r) => setTimeout(r, 0))
	assert.deepEqual(copied, [prompt])
	w.close()
})

test('copy : when the clipboard refuses, the icon says « Sélectionne et copie »', async () => {
	const { w, receive, messages } = page()
	Object.defineProperty(w.navigator, 'clipboard', {
		value: { writeText: async () => Promise.reject(new Error('denied')) },
	})
	receive({ type: 'delta', text: '```\nx\n```' })
	const icon = messages.querySelector('.copy-icon')
	icon.click()
	await new Promise((r) => setTimeout(r, 0))
	assert.equal(icon.textContent, 'Sélectionne et copie')
	w.close()
})

test('working line : shown at the end of the chat while busy, with the tool in use, gone when idle', () => {
	const { receive, messages } = page()
	receive({ type: 'state', busy: true, sessionId: null, project: null, pending: [] })
	const line = messages.querySelector('.working')
	assert.ok(line, 'a working line while busy')
	assert.match(line.querySelector('.working-verb').textContent, /…$/)
	receive({ type: 'tool', summary: 'Write animations/titre/index.html' })
	assert.equal(messages.lastElementChild, line, 'stays last after a tool line')
	assert.equal(line.querySelector('.working-detail').textContent, 'Write animations/titre/index.html')
	receive({ type: 'delta', text: 'Voilà.' })
	assert.equal(messages.lastElementChild, line, 'stays last after the reply starts')
	assert.equal(line.querySelector('.working-detail').textContent, '')
	receive({ type: 'state', busy: false, sessionId: null, project: null, pending: [] })
	assert.equal(messages.querySelector('.working'), null, 'gone when idle')
})
