// @mentions : the composer's « @ » list and the chat's @path chips, run by the
// page's own scripts in jsdom against the real index.html (modules as classic
// scripts, each in its own block, what one imports from another handed over
// through window) ; and the pure parser of messages.js.

import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import { loadTabs } from '../tabs-dom.mjs'
import { markdown, parseMessage, mentionText, splitMentions } from '../../web/messages.js'

const web = new URL('../../web/', import.meta.url)
const windows = []
after(() => {
	for (const w of windows) w.close()
})

const source = (file) =>
	readFileSync(new URL(file, web), 'utf8')
		.replace(/^import\b[^'"]*['"][^'"]*['"]/gm, '')
		.replace(/^export /gm, '')
const module = (file, names) => `{\n${source(file)}\nObject.assign(window, { ${names} })\n}`

const dir = (name, mtime = 1) => ({ name, kind: 'dir', size: null, mtime, deletable: false })
const file = (name, size = 10) => ({ name, kind: 'file', size, mtime: 1, deletable: true })
const LISTINGS = {
	'': [
		dir('.claude'),
		dir('animations'),
		dir('pages'),
		dir('img'),
		dir('node_modules'),
		dir('uploads'),
		file('.env', 0),
		file('notes.md'),
		file('clip.bin', 2048),
		file('package.json', 120),
		file('yarn.lock', 0),
	],
	animations: [dir('nitrites-s01-titre')],
	'animations/nitrites-s01-titre': [file('index.html'), file('meta.json')],
	pages: [dir('outil')],
	img: [file('photo.png', 5000), file('film.mp4', 9_000_000)],
	uploads: [file('a b.png', 3000)],
}
const SEARCH = {
	nitr: [
		{ path: 'animations/nitrites-s01-titre', kind: 'dir', size: null, mtime: 5 },
		{ path: 'pages/nitro', kind: 'dir', size: null, mtime: 4 },
		{ path: 'img/nitrate.png', kind: 'file', size: 2048, mtime: 3 },
		{ path: 'animations/nitrites-s01-titre/index.html', kind: 'file', size: 900, mtime: 2 },
	],
	'animations/nitrites-s01-titre/': [
		{ path: 'animations/nitrites-s01-titre/index.html', kind: 'file', size: 900, mtime: 2 },
		{ path: 'animations/nitrites-s01-titre/meta.json', kind: 'file', size: 60, mtime: 1 },
	],
	'a b': [{ path: 'uploads/a b.png', kind: 'file', size: 3000, mtime: 1 }],
	upl: [
		{ path: 'uploads', kind: 'dir', size: null, mtime: 1 },
		{ path: 'up loads', kind: 'dir', size: null, mtime: 1 },
	],
	'up loads/': [{ path: 'up loads/x.txt', kind: 'file', size: 1, mtime: 1 }],
	'': [{ path: 'animations', kind: 'dir', size: null, mtime: 1 }],
}

function page() {
	const dom = new JSDOM(readFileSync(new URL('index.html', web), 'utf8'), {
		url: 'http://127.0.0.1:26300/',
		runScripts: 'outside-only',
	})
	const w = dom.window
	windows.push(w)
	const sent = []
	const asked = []
	const opened = []
	w.fetch = async (path) => {
		asked.push(path)
		const url = new URL(path, 'http://x')
		let body = null
		if (url.pathname === '/api/files/search')
			body = { entries: SEARCH[url.searchParams.get('q')] || [], truncated: false }
		else if (url.pathname === '/api/files' && url.searchParams.get('root') === 'claude') {
			const d = url.searchParams.get('dir')
			body = {
				root: 'claude',
				dir: d,
				entries:
					d === '' ? [dir('memory'), dir('projects'), file('.claude.json'), file('CLAUDE.md')] : [file('MEMORY.md')],
			}
		} else if (url.pathname === '/api/files') {
			const d = url.searchParams.get('dir')
			if (LISTINGS[d]) body = { dir: d, entries: LISTINGS[d] }
			else return { ok: false, status: 404, json: async () => ({ error: 'not-found' }) }
		} else if (path === '/api/sessions') body = []
		return body ? { ok: true, json: async () => body } : new Promise(() => {})
	}
	w.WebSocket = class {
		static OPEN = 1
		readyState = 1
		addEventListener() {}
		send(m) {
			sent.push(JSON.parse(m))
		}
	}
	w.parseMessage = parseMessage
	w.markdown = markdown
	w.mentionText = mentionText
	w.splitMentions = splitMentions
	w.resultCard = () => w.document.createElement('div')
	w.confirmBox = async () => false
	w.deletePath = async () => ''
	w.setSessions = w.setCurrent = w.refreshProjects = () => {}
	w.openPanel = (view) => opened.push(['panel', view])
	w.closePanel = () => {}
	w.openAnimation = (name) => opened.push(['animation', name])
	w.openPage = (name) => opened.push(['page', name])
	// layout.js's tab openers, over the real tabs.js : files.js's views follow its anim:tab.
	w.openKind = (kind, options) => (opened.push(['panel', kind]), w.tabsUi.openTab(kind, options))
	w.showKind = (kind) => (opened.push(['panel', kind]), w.tabsUi.openTab(kind))
	w.eval(source('copy.js'))
	w.eval(module('app.js', 'receive'))
	loadTabs(w)
	w.eval(module('files.js', 'humanSize, openDir'))
	w.eval(module('mentions.js', 'tokenAt, pathType, resolveMention, mentionsSettled, claudeEntries'))
	const doc = w.document
	const prompt = doc.getElementById('prompt')
	const settle = () => new Promise((r) => setTimeout(r, 0))
	/** Types `text` (caret at its end, or at `caret`) as an input event. */
	const type = async (text, caret = text.length) => {
		prompt.value = text
		prompt.setSelectionRange(caret, caret)
		prompt.dispatchEvent(new w.Event('input', { bubbles: true }))
		await settle()
		await settle()
	}
	const key = async (k) => {
		const e = new w.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })
		prompt.dispatchEvent(e)
		await settle()
		await settle()
		return e
	}
	const list = () => doc.getElementById('mention-list')
	const rows = () =>
		[...list().querySelectorAll('.mention-row')].map((r) => r.querySelector('.mention-path').textContent)
	const selected = () => list().querySelector('[aria-selected="true"] .mention-path')?.textContent ?? null
	return { w, doc, prompt, sent, asked, opened, type, key, list, rows, selected, settle }
}

// ── the pure parts ──────────────────────────────────────────────────────

test('mentions : mentionText quotes a path with a space — the one form Claude Code attaches', () => {
	assert.equal(mentionText('animations/nitrites-s01-titre/'), '@animations/nitrites-s01-titre/')
	assert.equal(mentionText('uploads/a b.png'), '@"uploads/a b.png"')
})

test('mentions : splitMentions — start or after whitespace, @"…" for spaces, a trailing period is text', () => {
	assert.deepEqual(splitMentions('vois @a/b.png, et @"c d/e.txt".'), [
		{ type: 'text', text: 'vois ' },
		{ type: 'mention', path: 'a/b.png', text: '@a/b.png' },
		{ type: 'text', text: ', et ' },
		{ type: 'mention', path: 'c d/e.txt', text: '@"c d/e.txt"' },
		{ type: 'text', text: '.' },
	])
	assert.deepEqual(splitMentions('@animations/x/'), [
		{ type: 'mention', path: 'animations/x/', text: '@animations/x/' },
	])
	for (const t of ['mail@example.com', '(@a.png)', '@', '@.', 'rien'])
		assert.deepEqual(splitMentions(t), t === '' ? [] : [{ type: 'text', text: t }], t)
	assert.deepEqual(splitMentions('a\n@b c'), [
		{ type: 'text', text: 'a\n' },
		{ type: 'mention', path: 'b', text: '@b' },
		{ type: 'text', text: ' c' },
	])
})

// ── the composer's list ─────────────────────────────────────────────────

test('mentions : « @ » at the start or after a space opens the list ; in a word, after « ( » or a closed quote it does not', async () => {
	const p = page()
	await p.type('@nitr')
	assert.equal(p.list().hidden, false)
	assert.equal(p.prompt.getAttribute('aria-expanded'), 'true')
	assert.ok(p.asked.includes('/api/files/search?q=nitr&limit=12'))
	assert.deepEqual(p.rows(), [
		'animations/nitrites-s01-titre/',
		'pages/nitro/',
		'img/nitrate.png',
		'animations/nitrites-s01-titre/index.html',
	])
	for (const text of ['mail@nitr', '(@nitr', '@"a b" ', 'plain text']) {
		await p.type(text)
		assert.equal(p.list().hidden, true, text)
		assert.equal(p.prompt.getAttribute('aria-expanded'), 'false', text)
	}
	await p.type('regarde @')
	assert.equal(p.list().hidden, false, 'a bare @ lists /work')
	assert.ok(p.asked.includes('/api/files/search?q=&limit=12'))
	await p.type('@"a b')
	assert.deepEqual(p.rows(), ['uploads/a b.png'], 'an open quote spans the space')
	await p.type('@zzz')
	assert.equal(p.list().hidden, false)
	assert.equal(p.list().querySelector('.mention-empty').textContent, 'Rien dans /work ne correspond à « zzz ».')
})

test('mentions : each row has its icon by kind, its path and a muted hint', async () => {
	const p = page()
	await p.type('@nitr')
	const rows = [...p.list().querySelectorAll('.mention-row')]
	assert.deepEqual(
		rows.map((r) => r.dataset.type),
		['animation', 'page', 'image', 'text'],
	)
	assert.deepEqual(
		rows.map((r) => r.querySelector('.mention-hint').textContent),
		['animation', 'page', p.w.humanSize(2048), p.w.humanSize(900)],
	)
	for (const r of rows) {
		assert.equal(r.getAttribute('role'), 'option')
		assert.equal(r.querySelector('svg.mention-icon').getAttribute('aria-hidden'), 'true')
	}
	assert.equal(p.w.pathType('animations/x', 'dir'), 'animation')
	assert.equal(p.w.pathType('animations/x/assets', 'dir'), 'folder')
	assert.equal(p.w.pathType('pages/x', 'dir'), 'page')
	assert.equal(p.w.pathType('img/film.MP4', 'file'), 'video')
	assert.equal(p.w.pathType('clip.bin', 'file'), 'file')
})

test('mentions : ↑ ↓ move (and wrap), Enter inserts a file with a space after it and does not send, the list closes', async () => {
	const p = page()
	await p.type('vois @nitr')
	assert.equal(p.selected(), 'animations/nitrites-s01-titre/')
	await p.key('ArrowDown')
	await p.key('ArrowDown')
	assert.equal(p.selected(), 'img/nitrate.png')
	assert.equal(p.prompt.getAttribute('aria-activedescendant'), p.list().querySelector('[aria-selected="true"]').id)
	await p.key('ArrowUp')
	await p.key('ArrowUp')
	await p.key('ArrowUp')
	assert.equal(p.selected(), 'animations/nitrites-s01-titre/index.html', 'up from the first wraps to the last')
	const enter = await p.key('Enter')
	assert.equal(enter.defaultPrevented, true)
	assert.equal(p.prompt.value, 'vois @animations/nitrites-s01-titre/index.html ')
	assert.equal(p.list().hidden, true)
	assert.deepEqual(
		p.sent.filter((m) => m.type === 'send'),
		[],
		'Enter chose, it did not send',
	)
	// List closed : Enter sends again.
	await p.key('Enter')
	assert.deepEqual(
		p.sent.filter((m) => m.type === 'send').map((m) => m.text),
		['vois @animations/nitrites-s01-titre/index.html '],
	)
})

test('mentions : Tab inserts too ; the rest of the word under the caret is replaced ; a path with a space is quoted', async () => {
	const p = page()
	await p.type('@nitr suite', 5)
	await p.key('ArrowDown')
	await p.key('ArrowDown')
	await p.key('Tab')
	assert.equal(p.prompt.value, '@img/nitrate.png suite')
	assert.equal(p.prompt.selectionStart, '@img/nitrate.png '.length)
	await p.type('@"a bxyz', 5)
	await p.key('Enter')
	assert.equal(p.prompt.value, '@"uploads/a b.png" ')
})

test('mentions : Escape closes and the same @ stays closed while typing ; a new @ opens again', async () => {
	const p = page()
	await p.type('@nit')
	assert.equal(p.list().hidden, false)
	const esc = await p.key('Escape')
	assert.equal(esc.defaultPrevented, true)
	assert.equal(p.list().hidden, true)
	await p.type('@nitr')
	assert.equal(p.list().hidden, true, 'same @, still closed')
	await p.key('Enter')
	assert.deepEqual(
		p.sent.filter((m) => m.type === 'send').map((m) => m.text),
		['@nitr'],
	)
	await p.type('x @nitr')
	assert.equal(p.list().hidden, false)
})

test('mentions : a click inserts ; a folder inserts « folder/ » and keeps the list open on its content', async () => {
	const p = page()
	await p.type('@nitr')
	p.list().querySelectorAll('.mention-row')[0].click()
	await p.settle()
	await p.settle()
	assert.equal(p.prompt.value, '@animations/nitrites-s01-titre/')
	assert.equal(p.list().hidden, false)
	assert.ok(p.asked.includes(`/api/files/search?q=${encodeURIComponent('animations/nitrites-s01-titre/')}&limit=12`))
	assert.deepEqual(p.rows(), ['animations/nitrites-s01-titre/index.html', 'animations/nitrites-s01-titre/meta.json'])
	await p.key('ArrowDown')
	await p.key('Enter')
	assert.equal(p.prompt.value, '@animations/nitrites-s01-titre/meta.json ')
	assert.equal(p.list().hidden, true)
	// A folder with a space : the quote stays open, the drill goes on inside it.
	await p.type('@upl')
	await p.key('ArrowDown')
	await p.key('Enter')
	assert.equal(p.prompt.value, '@"up loads/')
	assert.deepEqual(p.rows(), ['up loads/x.txt'])
	await p.key('Enter')
	assert.equal(p.prompt.value, '@"up loads/x.txt" ')
})

test('mentions : « @ » on a Fichiers row and a drop quote a name with a space', async () => {
	const p = page()
	p.doc.dispatchEvent(new p.w.CustomEvent('anim:mention', { detail: { path: 'uploads/a b.png' } }))
	assert.equal(p.prompt.value, '@"uploads/a b.png" ')
})

// ── chips in the chat ───────────────────────────────────────────────────

test('mentions : the @paths of a sent message that exist become chips ; an unknown one stays text', async () => {
	const p = page()
	p.w.receive({
		type: 'user',
		text: 'Regarde @animations/nitrites-s01-titre/ avec @pages/outil/, @notes.md, @img/photo.png, @img/film.mp4, @clip.bin, @uploads/ et @inconnu.txt.',
	})
	await p.w.mentionsSettled()
	const msg = p.doc.querySelector('.msg.user')
	const chips = [...msg.querySelectorAll('.mention-chip')]
	assert.deepEqual(
		chips.map((c) => [c.dataset.type, c.textContent]),
		[
			['animation', 'animations/nitrites-s01-titre/'],
			['page', 'pages/outil/'],
			['text', 'notes.md'],
			['image', 'img/photo.png'],
			['video', 'img/film.mp4'],
			['file', 'clip.bin'],
			['folder', 'uploads/'],
		],
	)
	assert.match(msg.textContent, /et @inconnu\.txt\.$/, 'unknown : plain text, punctuation kept')
	for (const c of chips) {
		assert.equal(c.tagName, 'BUTTON', 'keyboard focusable')
		assert.equal(c.type, 'button')
		assert.ok(c.querySelector('svg.mention-icon'))
	}
	assert.equal(chips[0].title, 'Ouvrir dans Aperçu : animations/nitrites-s01-titre')
	// One listing per folder, whatever the number of chips in it.
	assert.equal(p.asked.filter((a) => a === '/api/files?dir=img').length, 1)
})

test('mentions : a chip opens what it names — Aperçu, the page tab, the editor, Fichiers at that place', async () => {
	const p = page()
	p.w.receive({
		type: 'user',
		text: '@animations/nitrites-s01-titre/ @pages/outil/ @notes.md @img/photo.png @uploads/',
	})
	await p.w.mentionsSettled()
	const chip = (path) => p.doc.querySelector(`.mention-chip[data-path="${path}"]`)
	chip('animations/nitrites-s01-titre').click()
	chip('pages/outil').click()
	assert.deepEqual(p.opened, [
		['animation', 'nitrites-s01-titre'],
		['page', 'outil'],
	])
	const edits = []
	p.doc.addEventListener('anim:edit', (e) => edits.push(e.detail.path))
	chip('notes.md').click()
	assert.deepEqual(edits, ['notes.md'])
	await p.settle()
	assert.deepEqual(p.opened.slice(2), [['panel', 'editor']], 'files.js opens the editor view')
	chip('img/photo.png').click()
	await p.settle()
	await p.settle()
	assert.deepEqual(p.opened.slice(3), [['panel', 'files']])
	assert.equal(p.doc.getElementById('files-crumbs').textContent, 'work/img', "Fichiers opened on the file's folder")
	assert.equal(
		p.doc.querySelector('#files-preview img').getAttribute('src'),
		'/api/files/raw?path=img%2Fphoto.png',
		'and shows the file',
	)
	chip('uploads').click()
	await p.settle()
	await p.settle()
	assert.equal(p.doc.getElementById('files-crumbs').textContent, 'work/uploads', 'a folder : Fichiers inside it')
})

test("mentions : in Claude's replies too, but not inside code ; a streamed reply keeps its chips", async () => {
	const p = page()
	p.w.receive({ type: 'delta', text: "J'ai lu @notes.md" })
	await p.w.mentionsSettled()
	assert.equal(p.doc.querySelectorAll('.msg.assistant .mention-chip').length, 1)
	p.w.receive({ type: 'delta', text: ' et `@img/photo.png` :\n\n```\n@notes.md\n```\nvois @img/photo.png' })
	await p.w.mentionsSettled()
	const bubble = p.doc.querySelector('.msg.assistant')
	assert.deepEqual(
		[...bubble.querySelectorAll('.mention-chip')].map((c) => c.dataset.path),
		['notes.md', 'img/photo.png'],
	)
	assert.equal(bubble.querySelector('p code').textContent, '@img/photo.png', 'inline code stays code')
	assert.equal(bubble.querySelector('pre code').textContent, '@notes.md', 'a code block stays code')
})

test('mentions : a path out of /work or with « .. » never becomes a chip', async () => {
	const p = page()
	for (const path of ['/etc/hostname', '../x', 'img/../notes.md', 'a\\b'])
		assert.equal(await p.w.resolveMention(path), null, path)
	assert.equal(await p.w.resolveMention('notes.md/'), null, 'a file named as a folder')
	assert.deepEqual(JSON.parse(JSON.stringify(await p.w.resolveMention('notes.md'))), {
		path: 'notes.md',
		kind: 'file',
		size: 10,
		type: 'text',
	})
})

// ── Claude's home : two fixed entries, their chips, and Fichiers' « Claude » root ──

test('mentions : « Tes consignes » and « Mémoire de Claude » are offered by name and insert their absolute path', async () => {
	const p = page()
	await p.type('@consig')
	assert.deepEqual(p.rows(), ['Tes consignes'])
	assert.equal(p.list().querySelector('.mention-hint').textContent, 'claude/CLAUDE.md')
	await p.key('Enter')
	assert.equal(p.prompt.value, '@/home/node/.claude/CLAUDE.md ')
	await p.type('@memoire')
	assert.deepEqual(p.rows(), ['Mémoire de Claude'], 'accents do not matter')
	await p.type('@')
	assert.deepEqual(p.rows().slice(-2), ['Tes consignes', 'Mémoire de Claude'], 'a bare @ lists them after /work')
	await p.type('@animations/')
	assert.ok(!p.rows().includes('Tes consignes'), 'not inside a folder of /work')
	assert.deepEqual(
		[...p.w.claudeEntries('claude/memory')].map((e) => e.rel),
		['memory/MEMORY.md'],
	)
})

test("mentions : their chips carry the name and open the editor on Claude's home ; any other path there stays text", async () => {
	const p = page()
	p.w.receive({ type: 'user', text: 'Relis @/home/node/.claude/memory/MEMORY.md et @/home/node/.claude/settings.json' })
	await p.w.mentionsSettled()
	const chips = [...p.doc.querySelectorAll('.msg.user .mention-chip')]
	assert.deepEqual(
		chips.map((c) => c.textContent),
		['Mémoire de Claude'],
	)
	assert.equal(chips[0].title, "Ouvrir dans l'éditeur : claude/memory/MEMORY.md")
	const edits = []
	p.doc.addEventListener('anim:edit', (e) => edits.push(e.detail))
	chips[0].click()
	assert.deepEqual(JSON.parse(JSON.stringify(edits)), [{ path: 'memory/MEMORY.md', root: 'claude' }])
	await p.settle()
	assert.equal(p.doc.querySelector('[data-panel="editor"] .editor-path').textContent, 'claude/memory/MEMORY.md')
	assert.ok(
		p.asked.includes('/api/files/text?path=memory%2FMEMORY.md&root=claude'),
		"the editor reads it from Claude's home",
	)
	assert.equal(await p.w.resolveMention('/home/node/.claude/settings.json'), null)
})

test('Fichiers : « Mes fichiers » open, « Claude » folded ; dot entries and the sandbox stubs hidden until the toggle', async () => {
	const p = page()
	await p.settle()
	await p.settle()
	const labels = (id) => [...p.doc.querySelectorAll(`#${id} .entry .label`)].map((e) => e.textContent)
	assert.equal(p.doc.getElementById('root-work').open, true)
	assert.equal(p.doc.getElementById('root-claude').open, false)
	assert.deepEqual(labels('files-list'), ['animations', 'pages', 'img', 'uploads', 'notes.md', 'clip.bin'])
	const toggle = p.doc.getElementById('files-hidden')
	toggle.checked = true
	toggle.dispatchEvent(new p.w.Event('change'))
	await p.settle()
	await p.settle()
	assert.deepEqual(labels('files-list'), [
		'.claude',
		'animations',
		'pages',
		'img',
		'node_modules',
		'uploads',
		'.env',
		'notes.md',
		'clip.bin',
		'package.json',
		'yarn.lock',
	])
	assert.ok(!p.asked.some((a) => a.includes('root=claude')), "Claude's home is not listed while folded")
	const claude = p.doc.getElementById('root-claude')
	claude.open = true
	claude.dispatchEvent(new p.w.Event('toggle'))
	await p.settle()
	await p.settle()
	assert.ok(p.asked.includes('/api/files?dir=&root=claude'))
	assert.deepEqual(
		labels('claude-list'),
		['CLAUDE.md', 'memory', 'projects', '.claude.json'],
		"nothing hidden in « Claude » ; the person's two entries first",
	)
	assert.deepEqual(
		[...p.doc.querySelectorAll('#claude-list .pinned')].map((e) => e.textContent),
		['tes consignes', 'sa mémoire'],
	)
	const tech = p.doc.querySelector('#claude-list > .tech-group > details')
	assert.ok(tech && !tech.open, "Claude Code's own entries folded")
	assert.match(tech.querySelector('summary').textContent, /^Fichiers techniques de Claude \(2\)/)
	assert.deepEqual(
		[...tech.querySelectorAll('.entry .label')].map((e) => e.textContent),
		['projects', '.claude.json'],
	)
	assert.deepEqual(
		[...p.doc.querySelectorAll('#claude-list > .entry .label')].map((e) => e.textContent),
		['CLAUDE.md', 'memory'],
		"the person's two entries outside the fold",
	)
	assert.equal(p.doc.getElementById('claude-crumbs').textContent, 'claude')
	assert.equal(p.doc.querySelectorAll('#claude-list .mention').length, 0, "no « @ » on Claude's files")
})

test('Fichiers : « Joindre », « + Ajouter des fichiers », « Envoyer des fichiers » are reached with Tab and open with Enter or Space', async () => {
	const p = page()
	await p.settle()
	for (const id of ['chat-pick', 'gallery-pick', 'files-pick']) {
		const input = p.doc.getElementById(id)
		const label = input.parentElement
		assert.equal(label.tabIndex, 0, `${id} : in the Tab order`)
		assert.equal(label.getAttribute('role'), 'button')
		let opened = 0
		input.click = () => opened++
		for (const key of ['Enter', ' ']) {
			const e = new p.w.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
			label.dispatchEvent(e)
			assert.ok(e.defaultPrevented, `${id} : ${JSON.stringify(key)} taken`)
		}
		assert.equal(opened, 2, `${id} : the file picker opened by each key`)
	}
})
