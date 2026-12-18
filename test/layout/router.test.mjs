// URLs and Back / Forward (web/router.js), run in jsdom with the page's own
// app.js, tabs.js, files.js, pages.js, layout.js, gallery.js and router.js
// against the real index.html. Modules run as classic scripts ; what one imports from
// another is handed over through window. Doubles stand in for preview.js
// (no iframe protocol here), projects.js and thumbs.js, each with only the
// functions the real module exports.

import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import { markdown, mentionText, parseMessage } from '../../web/messages.js'
import { loadTabs } from '../tabs-dom.mjs'

const web = new URL('../../web/', import.meta.url)
const PREVIEW = 'http://127.0.0.1:26301'
const S1 = '11111111-1111-4111-8111-111111111111'
const S2 = '22222222-2222-4222-8222-222222222222'
const ANIMS = Array.from({ length: 120 }, (_, i) => ({ name: `a-${i + 1}`, mtime: 1_765_000_000_000 - i * 1000 }))
// One animation titles itself (its <title>) : its tab reads that.
ANIMS[6].title = 'Nitrites — S01 Titre'
const PAGES = [{ name: 'notes', title: 'Carnet de notes', mtime: 1 }]
const TREE = {
	work: {
		'': [
			{ name: 'animations', kind: 'dir', mtime: 1 },
			{ name: 'notes.txt', kind: 'file', size: 12, mtime: 1 },
		],
		animations: [{ name: 'a-1', kind: 'dir', mtime: 1 }],
		'animations/a-1': [{ name: 'index.html', kind: 'file', size: 40, mtime: 1 }],
	},
	claude: {
		'': [
			{ name: 'CLAUDE.md', kind: 'file', size: 30, mtime: 1 },
			{ name: 'memory', kind: 'dir', mtime: 1 },
		],
		memory: [],
	},
}
const windows = []
after(() => {
	for (const w of windows) w.close()
})

const source = (file) =>
	readFileSync(new URL(file, web), 'utf8')
		.replace(/^import\b[^'"]*['"][^'"]*['"]/gm, '')
		.replace(/^export /gm, '')
const module = (file, names) => `(() => {${source(file)}\nreturn { ${names} } })()`
const tick = () => new Promise((r) => setTimeout(r, 0))
/** router.js has restored the loaded URL's place (moves before that are folded into it). */
const loaded = async () => {
	await tick()
	await tick()
}
/** Waits until `test()` holds (2 s at most), else fails with `label`. */
async function until(label, test) {
	for (let i = 0; i < 200; i++) {
		if (test()) return
		await new Promise((r) => setTimeout(r, 10))
	}
	assert.fail(`timed out : ${label}`)
}

/** The studio loaded at `path` ; `state` : the history entry's state before router.js runs (a reload). */
function studio(path = '/', { state, narrow = false } = {}) {
	const dom = new JSDOM(readFileSync(new URL('index.html', web), 'utf8'), {
		url: `http://127.0.0.1:26300${path}`,
		runScripts: 'outside-only',
	})
	const w = dom.window
	windows.push(w)
	const fetched = []
	w.fetch = async (url) => {
		fetched.push(url)
		const reply = (body) => ({ ok: true, status: 200, json: async () => body })
		const [route, query] = url.split('?')
		const q = new URLSearchParams(query)
		if (route === '/api/animations') return reply(ANIMS)
		if (route === '/api/references' || route === '/api/sessions' || route === '/api/projects') return reply([])
		if (route === '/api/pages') return reply(PAGES)
		if (route === '/api/files') {
			const root = q.get('root') || 'work'
			const dir = q.get('dir')
			const entries = TREE[root][dir]
			return entries ? reply({ dir, entries }) : { ok: false, status: 404, json: async () => ({ error: 'not found' }) }
		}
		if (route === '/api/files/text') return reply({ path: q.get('path'), text: 'texte', mtime: 1 })
		return new Promise(() => {})
	}
	w.PREVIEW = PREVIEW
	let shown = null
	w.preview = {
		PREVIEW,
		state: () => ({ name: shown }),
		open(name) {
			shown = name
			w.document.dispatchEvent(new w.Event('preview-open'))
		},
		animationUrl: (n) => `${PREVIEW}/animations/${n}/`,
		setReferences() {},
	}
	// preview.js shows an animation tab's animation.
	w.document.addEventListener('anim:tab', (e) => {
		if (e.detail.tab.kind === 'animation') w.preview.open(e.detail.tab.key)
	})
	w.matchMedia = () => ({ matches: narrow })
	w.formatLabel = () => ''
	w.titleOf = (name) => name
	const sent = []
	w.WebSocket = class {
		static OPEN = 1
		readyState = 1
		addEventListener() {}
		send(m) {
			sent.push(JSON.parse(m))
		}
	}
	Object.assign(w, { parseMessage, markdown, mentionText, resultCard: () => w.document.createElement('div') })
	Object.assign(w, { setSessions() {}, setCurrent() {}, setStatus() {}, refreshProjects() {}, tagMenu() {} })
	w.confirmBox = async () => false
	w.deletePath = async () => ''
	w.thumbKey = (a) => `${a.name}@${a.mtime}`
	w.thumbnail = () => new Promise(() => {})
	w.eval(source('copy.js'))
	w.eval(`{\n${source('app.js')}\nObject.assign(window, { receive, resumeSession })\n}`)
	loadTabs(w)
	Object.assign(
		w,
		w.eval(module('files.js', 'TRASH, dragsPath, mention, sendFile, editInPanel, editorPlace, filesPlace, showPlace')),
	)
	w.pages = w.eval(module('pages.js', 'currentPage, openPage, refresh, titleOf'))
	w.currentPage = w.pages.currentPage
	Object.assign(
		w,
		w.eval(
			module(
				'layout.js',
				'openPanel, closePanel, openAnimation, openPage, openVideos, videosTopic, isWide, setWide, showKind, showPanel, openKind',
			),
		),
	)
	Object.assign(w, w.eval(module('gallery.js', 'selectCard, titleOf')))
	if (state) w.history.replaceState(state, '')
	const router = w.eval(module('router.js', 'parse, format'))
	const $ = (id) => w.document.getElementById(id)
	const at = () => w.location.pathname + w.location.search
	const view = () =>
		$('side-panel').hidden ? null : w.document.querySelector('.tabs [aria-selected="true"]').dataset.tab
	return { w, $, router, sent, fetched, at, view }
}

const menu = (w, view) => w.document.querySelector(`.menu [data-open="${view}"]`).click()

test('routes : every place has its readable path, and reads back the same', () => {
	const { router, w } = studio()
	const place = (over = {}) => ({
		view: null,
		name: null,
		root: 'work',
		path: '',
		kind: 'dir',
		session: null,
		wide: false,
		...over,
	})
	const cases = [
		[place(), '/'],
		[place({ session: S1 }), `/session/${S1}`],
		[place({ view: 'gallery' }), '/galerie'],
		[place({ view: 'gallery', session: S1, wide: true }), `/galerie?session=${S1}&grand`],
		[place({ view: 'preview', name: 'logo animé' }), '/animation/logo%20anim%C3%A9'],
		[place({ view: 'preview' }), '/animation'],
		[place({ view: 'page', name: 'notes' }), '/page/notes'],
		[place({ view: 'pages' }), '/pages'],
		[place({ view: 'files' }), '/fichiers/'],
		[place({ view: 'files', path: 'animations/a-1' }), '/fichiers/animations/a-1/'],
		[place({ view: 'files', path: 'animations/a-1/index.html', kind: 'file' }), '/fichiers/animations/a-1/index.html'],
		[place({ view: 'files', path: 'memory', root: 'claude' }), '/fichiers/memory/?racine=claude'],
		[place({ view: 'editor', path: 'CLAUDE.md', kind: 'file', root: 'claude' }), '/editeur/CLAUDE.md?racine=claude'],
		[
			place({ view: 'editor', path: 'projects/nitrites/CLAUDE.md', kind: 'file' }),
			'/editeur/projects/nitrites/CLAUDE.md',
		],
		[place({ view: 'videos' }), '/videos'],
		[place({ view: 'videos', name: 'nitrites' }), '/videos/nitrites'],
		[place({ view: 'terminal' }), '/terminal'],
	]
	for (const [p, url] of cases) {
		assert.equal(router.format(p), url)
		assert.deepEqual({ ...router.parse(new w.URL(url, 'http://127.0.0.1:26300')) }, p, url)
	}
	const parse = (url) => router.parse(new w.URL(url, 'http://127.0.0.1:26300'))
	assert.equal(parse('/session/pas-un-uuid').session, null, 'a session id is a UUID')
	assert.equal(parse('/galerie?session=x').session, null)
	assert.equal(parse('/nimporte-quoi').view, null, 'an unknown path is the chat')
	assert.equal(parse('/animation/%E0%A4%A').view, null, 'a broken escape is the chat')
	assert.equal(parse('/fichiers').kind, 'dir')
	assert.equal(parse('/?grand').wide, false, 'no « en grand » without a panel')
})

test('each panel move is one history entry ; Back / Forward restore it', async () => {
	const { w, $, at, view } = studio()
	await until('gallery listed', () => w.document.querySelectorAll('#gallery-list .anim-card').length === 120)
	assert.equal(at(), '/')
	const start = w.history.length
	assert.equal(w.document.querySelector('.step-back').disabled, true, 'nothing to go back to')

	menu(w, 'gallery')
	await tick()
	assert.equal(at(), '/galerie')
	w.document.querySelector('.anim-card[data-name="a-5"] .actions button').click()
	await tick()
	assert.equal(at(), '/animation/a-5')
	$('panel-wide').click()
	await tick()
	assert.equal(at(), '/animation/a-5?grand')
	$('panel-wide').click()
	await tick()
	w.openPage('notes')
	await tick()
	assert.equal(at(), '/page/notes')
	menu(w, 'files')
	await tick()
	assert.equal(at(), '/fichiers/')
	await until('Fichiers listed', () => w.document.querySelectorAll('#files-list .entry').length === 2)
	w.document.querySelector('#files-list .entry.dir .name').click()
	await tick()
	assert.equal(at(), '/fichiers/animations/')
	await until('animations/ listed', () => w.document.querySelector('#files-list .entry .label')?.textContent === 'a-1')
	$('panel-close').click()
	await tick()
	assert.equal(at(), '/')
	assert.equal(
		w.history.length,
		start + 8,
		'one entry per move : galerie, animation, grand, beside, page, fichiers, dossier, fermé',
	)
	assert.equal(w.document.querySelector('.step-back').disabled, false)
	assert.equal($('panel-newtab').href, w.location.href, '« Ouvrir dans un nouvel onglet » : this place')
	assert.equal($('panel-newtab').target, '_blank')

	const back = async (expected) => {
		w.history.back()
		await until(`back to ${expected}`, () => at() === expected)
		await tick()
	}
	await back('/fichiers/animations/')
	assert.equal(view(), 'files')
	await back('/fichiers/')
	await until(
		'Fichiers back at the root',
		() => w.document.querySelector('#files-list .entry .label')?.textContent === 'animations',
	)
	await back('/page/notes')
	assert.equal(view(), 'page:notes')
	await back('/animation/a-5')
	assert.equal($('app').dataset.panel, 'beside')
	await back('/animation/a-5?grand')
	assert.equal($('app').dataset.panel, 'wide')
	assert.equal(w.preview.state().name, 'a-5')
	await back('/animation/a-5')
	await back('/galerie')
	assert.equal(view(), 'gallery')
	// The ← button : one panel step.
	w.document.querySelector('.step-back').click()
	await until('back to the chat', () => at() === '/')
	await tick()
	assert.equal(view(), null)
	assert.equal(w.document.querySelector('.step-back').disabled, true)
	assert.equal(w.history.length, start + 8, 'Back pushes nothing')

	w.history.forward()
	await until('forward to the gallery', () => at() === '/galerie')
	await tick()
	assert.equal(view(), 'gallery')
	assert.equal(w.history.length, start + 8, 'Forward pushes nothing : the entries after stay')
})

test('Back to the gallery : at the card clicked, with its scroll ; the chat untouched', async () => {
	const { w, $, at } = studio('/galerie')
	await until('gallery listed', () => w.document.querySelectorAll('#gallery-list .anim-card').length === 120)
	await tick()
	const section = w.document.querySelector('[data-panel="gallery"]')
	const messages = $('messages')
	messages.scrollTop = 77
	$('prompt').value = 'brouillon'
	$('gallery-more').click()
	section.scrollTop = 900
	section.dispatchEvent(new w.Event('scroll'))
	w.document.querySelector('.anim-card[data-name="a-70"] .thumb').click()
	await tick()
	assert.equal(at(), '/animation/a-70')
	assert.equal(w.history.state.n, 1)
	// A browser forgets the scroll of a hidden box.
	section.scrollTop = 0
	w.history.back()
	await until('back to the gallery', () => at() === '/galerie')
	await until('scroll restored', () => section.scrollTop === 900)
	const card = w.document.querySelector('.anim-card[data-name="a-70"]')
	assert.equal(card.classList.contains('selected'), true, 'the card clicked is marked')
	assert.equal(card.classList.contains('beyond'), false, 'shown, not paged out')
	assert.equal(w.document.querySelectorAll('.anim-card.selected').length, 1)
	assert.equal(messages.scrollTop, 77, 'the chat keeps its scroll')
	assert.equal($('prompt').value, 'brouillon', 'the composer keeps its text')
})

test('a reload : the place and the history entry (scroll, card) come back', async () => {
	const { w, $, at, view } = studio('/galerie', { state: { n: 3, scroll: { panel: 640 }, card: 'a-90' } })
	const section = w.document.querySelector('[data-panel="gallery"]')
	await until('scroll restored', () => section.scrollTop === 640)
	assert.equal(view(), 'gallery')
	await until('card marked', () => w.document.querySelector('.anim-card.selected')?.dataset.name === 'a-90')
	assert.equal(
		w.document.querySelector('.anim-card[data-name="a-90"]').classList.contains('beyond'),
		false,
		'« Afficher plus » until it shows',
	)
	assert.equal(w.document.querySelector('.step-back').disabled, false, 'the entries before the reload are still there')
	assert.equal(at(), '/galerie')
})

test('loading each route opens its place, and pushes nothing', async () => {
	const load = async (path, check) => {
		const s = studio(path)
		const length = s.w.history.length
		await until(`${path} restored`, () => check(s))
		await tick()
		assert.equal(s.w.history.length, length, `${path} : no entry pushed`)
		return s
	}
	let s = await load(
		'/animation/a-3?grand',
		({ view, w, $ }) => view() === 'preview' && w.preview.state().name === 'a-3' && $('app').dataset.panel === 'wide',
	)
	assert.equal(s.at(), '/animation/a-3?grand')
	assert.equal(s.w.localStorage.getItem('anim-studio.panelMode'), null, 'a URL does not change the remembered mode')
	s = await load('/page/notes', ({ view }) => view() === 'page:notes')
	assert.equal(s.w.document.querySelector('iframe.page-frame[data-page="notes"]').src, `${PREVIEW}/pages/notes/`)
	s = await load(
		'/fichiers/animations/a-1/index.html',
		({ view, w }) =>
			view() === 'files' && w.document.querySelector('#files-preview .editor, #files-preview .preview-title'),
	)
	assert.equal(s.w.document.querySelector('#files-list .entry .label').textContent, 'index.html', 'its folder listed')
	assert.equal(s.at(), '/fichiers/animations/a-1/index.html')
	s = await load(
		'/fichiers/memory/?racine=claude',
		({ w }) =>
			w.document.getElementById('root-claude').open &&
			w.document.querySelector('#claude-crumbs')?.textContent.includes('memory'),
	)
	assert.equal(s.at(), '/fichiers/memory/?racine=claude')
	s = await load(
		'/editeur/CLAUDE.md?racine=claude',
		({ view, w }) => view() === 'editor' && w.document.querySelector('[data-panel="editor"] .editor'),
	)
	assert.equal(s.w.document.querySelector('.tabs [data-tab="editor"]').textContent, 'CLAUDE.md')
	assert.equal(s.at(), '/editeur/CLAUDE.md?racine=claude')
	s = await load('/videos/nitrites', ({ view, w }) => view() === 'videos' && w.videosTopic() === 'nitrites')
	s = await load('/terminal', ({ view }) => view() === 'terminal')
	s = await load('/pages', ({ view }) => view() === 'pages')
	s = await load('/galerie', ({ view, $ }) => view() === 'gallery' && $('app').dataset.panel === 'beside')
	s = await load(`/session/${S1}`, ({ view }) => view() === null)
	// A file gone since : its folder.
	s = await load('/fichiers/animations/disparu.txt', ({ at }) => at() === '/fichiers/animations/')
})

test('a session in the URL is resumed for display : no message is sent ; opening one rewrites the entry', async () => {
	// The server is on another session, idle : the URL's is resumed instead.
	let s = studio(`/galerie?session=${S1}`)
	await tick()
	s.w.receive({ type: 'state', busy: false, sessionId: S2, pending: [] })
	assert.deepEqual(s.sent, [{ type: 'resume', sessionId: S1 }], 'the URL session, and nothing else')
	assert.equal(s.at(), `/galerie?session=${S1}`, 'the URL keeps its session while it is resumed')
	s.w.receive({ type: 'history', sessionId: S1, messages: [] })
	s.w.receive({ type: 'state', busy: false, sessionId: S1, pending: [] })
	assert.equal(s.at(), `/galerie?session=${S1}`)
	// The rail opens another session : the same entry, its URL rewritten.
	const length = s.w.history.length
	s.w.receive({ type: 'state', busy: false, sessionId: S2, pending: [] })
	assert.equal(s.at(), `/galerie?session=${S2}`)
	assert.equal(s.w.history.length, length, 'no entry per session')
	s.w.receive({ type: 'reset' })
	s.w.receive({ type: 'state', busy: false, sessionId: null, pending: [] })
	assert.equal(s.at(), '/galerie')
	s.$('panel-close').click()
	await tick()
	s.w.receive({ type: 'state', busy: false, sessionId: S2, pending: [] })
	assert.equal(s.at(), `/session/${S2}`)
	assert.equal(
		s.sent.some((m) => m.type === 'send'),
		false,
		'no turn sent',
	)

	// Claude is answering in the server's last session : the URL's is opened all the same, nothing stops.
	s = studio(`/session/${S1}`)
	await tick()
	s.w.receive({ type: 'state', busy: true, sessionId: S2, pending: [] })
	assert.deepEqual(s.sent, [{ type: 'resume', sessionId: S1 }])
	assert.equal(s.at(), `/session/${S1}`)

	// Same session as the server's (a reload, a second tab) : resumed once, as before.
	s = studio(`/session/${S1}`)
	await tick()
	s.w.receive({ type: 'state', busy: false, sessionId: S1, pending: [] })
	assert.deepEqual(s.sent, [{ type: 'resume', sessionId: S1 }])
	assert.equal(s.at(), `/session/${S1}`)

	// No session in the URL : the server's is shown and named in the URL.
	s = studio('/terminal')
	await tick()
	s.w.receive({ type: 'state', busy: false, sessionId: S2, pending: [] })
	assert.deepEqual(s.sent, [{ type: 'resume', sessionId: S2 }])
	assert.equal(s.at(), `/terminal?session=${S2}`)
})

test('Alt+← / Alt+→ : one panel step ; not inside a text field', async () => {
	const { w, $, at } = studio()
	await loaded()
	w.openPanel('pages')
	await tick()
	assert.equal(at(), '/pages')
	assert.equal(w.history.state.n, 1)
	const key = (target, k) =>
		target.dispatchEvent(new w.KeyboardEvent('keydown', { key: k, altKey: true, bubbles: true, cancelable: true }))
	assert.equal(key($('prompt'), 'ArrowLeft'), true, 'the composer keeps Alt+← (word jump)')
	await tick()
	assert.equal(at(), '/pages')
	assert.equal(key(w.document.body, 'ArrowLeft'), false, 'handled')
	await until('back to the chat', () => at() === '/')
	await tick()
	assert.equal(key(w.document.body, 'ArrowLeft'), true, 'nothing before : left to the browser')
	key(w.document.body, 'ArrowRight')
	await until('forward to Pages', () => at() === '/pages')
})

test('« Voir le plan › » : /videos/<sujet> ; that Vidéos tab keeps its plan, a new one from the menu has none', async () => {
	const { w, at } = studio()
	await loaded()
	w.openVideos('nitrites')
	await tick()
	assert.equal(at(), '/videos/nitrites')
	assert.equal(w.history.state.n, 1, 'an entry of its own')
	w.document.querySelector('.tabs [data-tab="gallery"]').click()
	await tick()
	assert.equal(at(), '/galerie')
	w.document.querySelector('.tabs [data-tab="videos"]').click()
	await tick()
	assert.equal(at(), '/videos/nitrites')
	menu(w, 'videos')
	await tick()
	assert.equal(at(), '/videos')
	assert.equal(w.document.querySelectorAll('.tabs [data-tab="videos"]').length, 2)
})

test('steps : Back reopens a closed tab at its place ; a closed terminal is skipped ; ← → name where they go ; the list of steps', async () => {
	const { w, at, view } = studio()
	await until('gallery listed', () => w.document.querySelectorAll('#gallery-list .anim-card').length === 120)
	const back = w.document.querySelector('.head-steps .step-back')
	const forward = w.document.querySelector('.head-steps .step-forward')
	const kinds = () => [...w.document.querySelectorAll('.tabs .tab-item')].map((i) => i.dataset.kind)
	const closeOf = (kind) => w.document.querySelector(`.tab-item[data-kind="${kind}"] .tab-close`).click()
	assert.equal(back.disabled, true)
	assert.equal(back.dataset.tip, 'Retour : rien avant')
	menu(w, 'gallery')
	await tick()
	w.document.querySelector('.anim-card[data-name="a-5"] .actions button').click()
	await tick()
	menu(w, 'terminal')
	await tick()
	assert.equal(at(), '/terminal')
	assert.deepEqual(kinds(), ['gallery', 'animation', 'terminal'])
	// × on a-5, not on screen : no step, the URL stays.
	closeOf('animation')
	await tick()
	assert.deepEqual(kinds(), ['gallery', 'terminal'])
	assert.equal(at(), '/terminal')
	assert.equal(back.dataset.tip, 'Retour : a-5 (Alt+←)')
	assert.equal(forward.disabled, true)
	assert.equal(forward.dataset.tip, 'Avance : rien après')
	// Right-click on ← : the last steps, the nearest first, the closed one said so.
	back.dispatchEvent(new w.MouseEvent('contextmenu', { bubbles: true, cancelable: true }))
	const pop = w.document.getElementById('steps-pop')
	assert.equal(pop.hidden, false)
	assert.equal(w.document.getElementById('steps-head').textContent, 'Étapes précédentes')
	assert.deepEqual(
		[...pop.querySelectorAll('.tab-label')].map((l) => l.textContent),
		['a-5 — fermé, le rouvrir', 'Galerie', 'Chat'],
	)
	pop.querySelector('[data-n]').click()
	assert.equal(pop.hidden, true)
	await until('back to a-5', () => at() === '/animation/a-5')
	await tick()
	assert.deepEqual(kinds(), ['gallery', 'animation', 'terminal'], 'reopened at its place')
	assert.equal(view(), 'preview')
	assert.equal(w.preview.state().name, 'a-5')
	assert.equal(forward.dataset.tip, 'Avance : Terminal (Alt+→)')
	forward.click()
	await until('forward to the terminal', () => at() === '/terminal')
	await tick()
	// × on the terminal, on screen : its left neighbour shows (a step), and its own step is gone for good.
	closeOf('terminal')
	await until('a-5 shown', () => at() === '/animation/a-5')
	await tick()
	assert.equal(back.dataset.tip, 'Retour : Galerie (Alt+←)', 'the closed terminal and a-5 again are skipped')
	back.click()
	await until('back to the gallery', () => at() === '/galerie')
	await tick()
	assert.equal(forward.dataset.tip, 'Avance : a-5 (Alt+→)', 'Forward skips the closed terminal too')
	// The browser's own Back lands on the closed terminal's entry anyway : on to the next one.
	forward.click()
	await until('forward to a-5', () => at() === '/animation/a-5')
	await tick()
	w.history.go(-1)
	await until('passed the terminal', () => at() === '/animation/a-5' && w.history.state.n === 2)
	await tick()
	assert.deepEqual(kinds(), ['gallery', 'animation'], 'the terminal is not reopened')
})

test('an animation tab reads as its <title> (the folder in its tooltip), the folder name when it has none ; a tab opened before the list came gets it', async () => {
	const { w } = studio()
	const tab = (key) => w.document.querySelector(`.tab-item[data-kind="animation"][data-key="${key}"]`)
	// Before the list : the folder name, then the title once it comes.
	w.openAnimation('a-7')
	assert.equal(tab('a-7').querySelector('.tab-label').textContent, 'a-7')
	for (let i = 0; i < 10; i++) await tick()
	assert.equal(tab('a-7').querySelector('.tab-label').textContent, 'Nitrites — S01 Titre')
	assert.equal(tab('a-7').querySelector('[role="tab"]').title, 'Nitrites — S01 Titre — animations/a-7/')
	w.openAnimation('a-8')
	assert.equal(tab('a-8').querySelector('.tab-label').textContent, 'a-8', 'no <title> : the folder name')
	assert.equal(tab('a-8').querySelector('[role="tab"]').title, 'a-8')
	for (let i = 0; i < 10; i++) await tick()
	assert.equal(w.location.pathname, '/animation/a-8', 'the URL keeps the folder')
})
