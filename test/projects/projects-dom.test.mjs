// The projects in the page, run in jsdom with the page's own app.js,
// projects.js, files.js and layout.js against the real index.html : the rail
// grouped by project (folding remembered, « Sans projet » last), « Déplacer
// vers… », the band above the chat, the CLAUDE.md editor (dirty mark,
// Ctrl+S, conflict, Écraser) and « Uniquement du projet en cours ».
// Modules run as classic scripts ; what one imports from another is handed
// over through window.

import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import { loadTabs } from '../tabs-dom.mjs'
import { markdown, parseMessage } from '../../web/messages.js'

const web = new URL('../../web/', import.meta.url)
const PREVIEW = 'http://127.0.0.1:26301'
const windows = []
after(() => {
	for (const w of windows) w.close()
})

const S = (n) =>
	`${String(n).repeat(8)}-${String(n).repeat(4)}-4${String(n).repeat(3)}-8${String(n).repeat(3)}-${String(n).repeat(12)}`
const SESSIONS = [
	{ id: S(1), title: 'Titre + molécule', lastModified: 1_765_000_000_000 },
	{ id: S(2), title: 'Plan de la vidéo', lastModified: 1_764_990_000_000 },
	{ id: S(3), title: 'Échelle de risque', lastModified: 1_764_980_000_000 },
	{ id: S(4), title: 'Essai export', lastModified: 1_764_970_000_000 },
]
const PROJECTS = () => [
	{
		nom: 'nitrites',
		title: 'Nitrites',
		sessions: [S(1), S(2)],
		animations: ['nitrites-titre'],
		pages: ['outil'],
		plans: ['nitrites'],
		claudeMdMtime: 1,
	},
	{
		nom: 'ultra',
		title: 'Ultra-transformés',
		sessions: [S(3)],
		animations: [],
		pages: [],
		plans: [],
		claudeMdMtime: 1,
	},
]

const source = (file) =>
	readFileSync(new URL(file, web), 'utf8')
		.replace(/^import\b[^'"]*['"][^'"]*['"]/gm, '')
		.replace(/^export /gm, '')
const module = (file, names) => `(() => {${source(file)}\nreturn { ${names} } })()`
const tick = () => new Promise((r) => setTimeout(r, 0))
const settle = async () => {
	for (let i = 0; i < 5; i++) await tick()
}

/** The studio ; `files` : the /work text files the editor routes serve ({ path: { text, mtime } }). */
function studio({ stored = {}, files = {} } = {}) {
	const html = readFileSync(new URL('index.html', web), 'utf8')
	const dom = new JSDOM(html, { url: 'http://127.0.0.1:26300/', runScripts: 'outside-only' })
	const w = dom.window
	windows.push(w)
	for (const k in stored) w.localStorage.setItem(k, stored[k])
	// jsdom has no <dialog> methods : the shape confirm.js and projects.js use.
	w.HTMLDialogElement.prototype.showModal = function () {
		this.open = true
	}
	w.HTMLDialogElement.prototype.close = function () {
		this.open = false
		this.dispatchEvent(new w.Event('close'))
	}
	let projects = PROJECTS()
	const calls = []
	// fetch : what the page reads of a Response (ok, status, json) ; calls recorded.
	w.fetch = async (path, init = {}) => {
		const method = init.method || 'GET'
		calls.push({ path, method, body: init.body })
		const reply = (status, body) => ({ ok: status < 300, status, json: async () => body })
		const [route, query] = path.split('?')
		if (route === '/api/sessions') return reply(200, SESSIONS)
		if (route === '/api/sessions/delete' && method === 'POST') {
			const ids = JSON.parse(init.body).ids
			return reply(200, {
				deleted: ids.filter((id) => id !== w.refuseId),
				refused: ids
					.filter((id) => id === w.refuseId)
					.map((id) => ({ id, reason: 'Claude répond dans cette session.' })),
			})
		}
		if (route.startsWith('/api/sessions/') && method === 'DELETE')
			return reply(200, { deleted: [route.slice(14)], refused: [] })
		if (/^\/api\/projects\/[^/]+$/.test(route) && method === 'DELETE') {
			projects = projects.filter((p) => `/api/projects/${p.nom}` !== route)
			return reply(200, { deleted: route.slice(14) })
		}
		if (route === '/api/projects' && method === 'GET') return reply(200, projects)
		let m = /^\/api\/projects\/([^/]+)\/sessions\/(.+)$/.exec(route)
		if (m) {
			for (const p of projects) p.sessions = p.sessions.filter((id) => id !== m[2])
			if (method === 'PUT') projects.find((p) => p.nom === m[1]).sessions.push(m[2])
			return reply(200, {})
		}
		if (route === '/api/files/text') {
			const params = new URLSearchParams(query)
			const f = files[params.get('path')]
			if (method === 'GET')
				return f
					? reply(200, { path: params.get('path'), text: f.text, mtime: f.mtime })
					: reply(404, { error: 'not-found' })
			if (!params.get('force') && Number(params.get('mtime')) !== f.mtime)
				return reply(409, { error: 'conflict', message: "Modifié ailleurs depuis l'ouverture.", mtime: f.mtime })
			f.text = init.body
			f.mtime++
			return reply(200, { path: params.get('path'), mtime: f.mtime })
		}
		return new Promise(() => {})
	}
	w.PREVIEW = PREVIEW
	w.preview = { PREVIEW, state: () => ({ name: null }), open() {}, animationUrl: (n) => `${PREVIEW}/animations/${n}/` }
	w.matchMedia = () => ({ matches: false })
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
	w.parseMessage = parseMessage
	w.markdown = markdown
	w.resultCard = () => w.document.createElement('div')
	const asked = []
	w.confirmBox = async (title, detail, ok, check) => {
		asked.push({ title, detail, ok, check })
		const yes = w.confirmAnswer ?? false
		return yes && check ? { checked: w.confirmChecked === true } : yes
	}
	w.deletePath = async () => ''
	const p = w.eval(
		module('projects.js', 'refreshProjects, setCurrent, setSessions, applyFilters, tagMenu, menu, railLabel'),
	)
	Object.assign(w, p)
	w.eval(source('copy.js'))
	// Eval code keeps its consts to itself : app.js's receive() is handed out.
	w.eval(`{\n${source('app.js')}\nwindow.receive = receive\n}`)
	loadTabs(w)
	const files_ = w.eval(
		module('files.js', 'textEditor, editInPanel, closeEditor, hintFor, TRASH, dragsPath, mention, sendFile'),
	)
	Object.assign(w, files_)
	w.pages = { currentPage: () => null, openPage: (name) => `page:${name}`, titleOf: (name) => name }
	const layout = w.eval(module('layout.js', 'openPanel, closePanel, openKind, showKind'))
	Object.assign(w, layout)
	const $ = (id) => w.document.getElementById(id)
	return { w, $, p, sent, calls, asked, files_, layout, set: (list) => (projects = list), projectsNow: () => projects }
}

const groups = (w) =>
	[...w.document.querySelectorAll('#session-list > li.project')].map((g) => [
		g.querySelector('.project-title').textContent,
		[...g.querySelectorAll('.session-open .title')].map((t) => t.textContent),
	])

test('rail : sessions grouped by project, « Sans projet » last, each project with « CLAUDE.md », « + » and its menu', async () => {
	const { w, $, sent } = studio()
	await settle()
	assert.deepEqual(groups(w), [
		['Nitrites', ['Titre + molécule', 'Plan de la vidéo']],
		['Ultra-transformés', ['Échelle de risque']],
		['Sans projet', ['Essai export']],
	])
	const nitrites = w.document.querySelector('li.project[data-nom="nitrites"]')
	assert.equal(nitrites.querySelector('.project-claude').textContent, 'CLAUDE.md')
	assert.equal(
		w.document.querySelector('li.project.no-project .project-claude'),
		null,
		'« Sans projet » has no CLAUDE.md',
	)
	// « + » : a new session in that project.
	nitrites.querySelector('.project-new').click()
	assert.deepEqual(sent.at(-1), { type: 'new', project: 'nitrites' })
	$('new-session').click()
	assert.deepEqual(sent.at(-1), { type: 'new' }, '« Nouvelle session » stays outside any project')
	// A session : resumed on click.
	w.document.querySelector(`.session-open[data-id="${S(3)}"]`).click()
	assert.deepEqual(sent.at(-1), { type: 'resume', sessionId: S(3) })
	// The project's menu : Renommer, Supprimer.
	nitrites.querySelector('.project-more').click()
	assert.deepEqual(
		[...w.document.querySelectorAll('.proj-menu button')].map((b) => b.textContent),
		['Renommer…', 'Supprimer…'],
	)
	assert.equal(nitrites.querySelector('.project-more').getAttribute('aria-expanded'), 'true')
})

test('rail : folding a project hides its sessions and is remembered by the next load', async () => {
	const { w } = studio()
	await settle()
	w.document.querySelector('li.project[data-nom="nitrites"] .project-fold').click()
	const g = w.document.querySelector('li.project[data-nom="nitrites"]')
	assert.equal(g.dataset.folded, 'true')
	assert.equal(g.querySelector('.project-sessions').hidden, true)
	assert.equal(g.querySelector('.project-fold').getAttribute('aria-expanded'), 'false')
	assert.deepEqual(JSON.parse(w.localStorage.getItem('anim-studio.projectsFolded')), { nitrites: true })
	const again = studio({ stored: { 'anim-studio.projectsFolded': '{"nitrites":true}' } })
	await settle()
	assert.equal(again.w.document.querySelector('li.project[data-nom="nitrites"] .project-sessions').hidden, true)
	assert.equal(again.w.document.querySelector('li.project[data-nom="ultra"] .project-sessions').hidden, false)
})

test('rail : with no project, the flat list as before (no « Sans projet » heading)', async () => {
	const s = studio()
	s.set([])
	await s.p.refreshProjects()
	assert.equal(s.w.document.querySelectorAll('#session-list li.project').length, 0)
	assert.equal(s.w.document.querySelectorAll('#session-list .session-open').length, 4)
})

test('« Déplacer vers… » : the projects and « Sans projet », the current one ticked ; a choice moves the session', async () => {
	const { w, calls } = studio()
	await settle()
	const row = w.document.querySelector(`.session-open[data-id="${S(4)}"]`).closest('.session')
	row.querySelector('.session-move').click()
	const items = [...w.document.querySelectorAll('.proj-menu button')]
	assert.equal(w.document.querySelector('.proj-menu-heading').textContent, 'Déplacer vers…')
	assert.deepEqual(
		items.map((b) => [b.textContent, b.getAttribute('aria-checked')]),
		[
			['Nitrites', 'false'],
			['Ultra-transformés', 'false'],
			['Sans projet', 'true'],
			['Supprimer…', null],
		],
	)
	items[1].click()
	await settle()
	assert.ok(calls.some((c) => c.method === 'PUT' && c.path === `/api/projects/ultra/sessions/${S(4)}`))
	assert.deepEqual(groups(w)[1], ['Ultra-transformés', ['Échelle de risque', 'Essai export']])
	assert.deepEqual(groups(w)[2], ['Sans projet', []])
	assert.equal(w.document.querySelector('.proj-menu'), null, 'the menu closes on a choice')
	// Back to « Sans projet » : a DELETE on the project it is in.
	w.document
		.querySelector(`.session-open[data-id="${S(4)}"]`)
		.closest('.session')
		.querySelector('.session-move')
		.click()
	;[...w.document.querySelectorAll('.proj-menu button')].at(-2).click()
	await settle()
	assert.ok(calls.some((c) => c.method === 'DELETE' && c.path === `/api/projects/ultra/sessions/${S(4)}`))
	assert.deepEqual(groups(w)[2], ['Sans projet', ['Essai export']])
})

test("band : shown for a session in a project, naming both CLAUDE.md ; its link opens the project's file in the editor view", async () => {
	const { w, $, files_ } = studio({ files: { 'projects/nitrites/CLAUDE.md': { text: '# Nitrites\n', mtime: 10 } } })
	await settle()
	assert.equal($('project-band').hidden, true)
	w.receive({ type: 'state', busy: false, sessionId: S(1), project: 'nitrites', pending: [] })
	await settle()
	assert.equal($('project-band').hidden, false)
	assert.equal($('project-band-text').textContent, 'Projet Nitrites — Claude lit aussi projects/nitrites/CLAUDE.md')
	assert.equal(w.document.querySelector(`.session-open[data-id="${S(1)}"]`).getAttribute('aria-current'), 'true')
	$('project-band-edit').click()
	await settle()
	assert.equal($('app').dataset.panel, 'beside')
	const tab = w.document.querySelector('.tabs [data-tab="editor"]')
	assert.equal(tab.hidden, false)
	assert.equal(tab.getAttribute('aria-selected'), 'true')
	assert.equal(tab.textContent, 'CLAUDE.md')
	const area = w.document.querySelector('[data-panel="editor"] .editor-text')
	assert.equal(area.value, '# Nitrites\n')
	assert.equal(
		w.document.querySelector('[data-panel="editor"] .editor-path').textContent,
		'projects/nitrites/CLAUDE.md',
	)
	assert.equal(files_.hintFor('projects/nitrites/CLAUDE.md'), 'Pris en compte à la prochaine session du projet.')
	// Measured by test/skills/measure-reload.mjs : a running session sees a saved skill ~4 s later.
	assert.equal(
		files_.hintFor('.claude/skills/motion-design/SKILL.md'),
		'Pris en compte au prochain message de chaque session, quelques secondes après l’enregistrement.',
	)
	w.receive({ type: 'state', busy: false, sessionId: S(4), project: null, pending: [] })
	await settle()
	assert.equal($('project-band').hidden, true)
})

test('editor : unsaved mark, Ctrl+S saves with the mtime, a conflict offers Recharger / Écraser, leaving asks first', async () => {
	const files = { 'CLAUDE.md': { text: 'avant\n', mtime: 5 }, 'notes.md': { text: 'notes\n', mtime: 1 } }
	const { w, calls, asked, files_ } = studio({ files })
	await files_.editInPanel('CLAUDE.md')
	await settle()
	const view = w.document.querySelector('[data-panel="editor"]')
	const area = view.querySelector('.editor-text')
	const mark = view.querySelector('.editor-dirty')
	const save = view.querySelector('.editor-foot .primary')
	assert.equal(mark.hidden, true)
	assert.equal(save.disabled, true)
	area.value = 'après\n'
	area.dispatchEvent(new w.Event('input'))
	assert.equal(mark.hidden, false)
	assert.equal(mark.textContent, 'Non enregistré')
	area.dispatchEvent(new w.KeyboardEvent('keydown', { key: 's', ctrlKey: true, bubbles: true, cancelable: true }))
	await settle()
	const put = calls.find((c) => c.method === 'PUT')
	assert.equal(put.path, '/api/files/text?path=CLAUDE.md&mtime=5')
	assert.equal(put.body, 'après\n')
	assert.equal(files['CLAUDE.md'].text, 'après\n')
	assert.equal(mark.hidden, true)
	// Changed elsewhere : the next save is refused, the bar offers both ways.
	files['CLAUDE.md'] = { text: 'par Claude\n', mtime: 99 }
	area.value = 'encore\n'
	area.dispatchEvent(new w.Event('input'))
	save.click()
	await settle()
	const bar = view.querySelector('.editor-conflict')
	assert.equal(bar.hidden, false)
	assert.match(bar.textContent, /^Modifié ailleurs depuis l'ouverture — recharger/)
	assert.equal(files['CLAUDE.md'].text, 'par Claude\n')
	;[...bar.querySelectorAll('button')].find((b) => b.textContent === 'Écraser').click()
	await settle()
	assert.ok(calls.at(-1).path.endsWith('&force=1'))
	assert.equal(files['CLAUDE.md'].text, 'encore\n')
	assert.equal(bar.hidden, true)
	// Unsaved text, another file asked : its own tab, nothing asked ; the unsaved text waits in its tab.
	area.value = 'pas enregistré\n'
	area.dispatchEvent(new w.Event('input'))
	const before = asked.length
	await files_.editInPanel('notes.md')
	await settle()
	assert.equal(asked.length, before, 'nothing asked')
	assert.equal(view.querySelector('.editor-path').textContent, 'notes.md')
	assert.equal(w.document.querySelectorAll('.tab-item[data-kind="editor"]').length, 2)
	const unload = new w.Event('beforeunload', { cancelable: true })
	w.dispatchEvent(unload)
	assert.equal(unload.defaultPrevented, true, 'the browser warns on leaving : unsaved text in a tab not shown')
	w.document.querySelector('.tabs [data-tab="editor"]').click()
	await settle()
	assert.equal(view.querySelector('.editor-path').textContent, 'CLAUDE.md')
	assert.equal(view.querySelector('.editor-text').value, 'pas enregistré\n', 'its text kept')
})

test("« Uniquement du projet en cours » : hidden outside a project ; ticked, only the project's items ; remembered per view", async () => {
	const { w, $ } = studio()
	await settle()
	const box = w.document.querySelector('.only-project[data-view="gallery"]')
	const list = $('gallery-list')
	for (const name of ['nitrites-titre', 'autre', 'essai']) {
		const li = w.document.createElement('li')
		li.dataset.name = name
		list.append(li)
	}
	await settle()
	assert.equal(box.hidden, true, 'no project : no box')
	w.receive({ type: 'state', busy: false, sessionId: S(1), project: 'nitrites', pending: [] })
	await settle()
	assert.equal(box.hidden, false)
	assert.equal(box.querySelector('input').checked, false, 'unchecked by default')
	const visible = () => [...list.children].filter((li) => !li.hidden).map((li) => li.dataset.name)
	assert.deepEqual(visible(), ['nitrites-titre', 'autre', 'essai'])
	box.querySelector('input').checked = true
	box.querySelector('input').dispatchEvent(new w.Event('change', { bubbles: true }))
	assert.deepEqual(visible(), ['nitrites-titre'])
	assert.equal(w.localStorage.getItem('anim-studio.onlyProject.gallery'), '1')
	assert.equal(w.localStorage.getItem('anim-studio.onlyProject.pages'), null, 'per view')
	// The gallery redrawn : filtered again.
	const li = w.document.createElement('li')
	li.dataset.name = 'nouvelle'
	list.append(li)
	await settle()
	assert.deepEqual(visible(), ['nitrites-titre'])
	// Pages and Vidéos : the same rule on their own lists.
	const pages = $('pages-list')
	pages.innerHTML = '<li><button data-page="outil"></button></li><li><button data-page="autre"></button></li>'
	w.document.querySelector('.only-project[data-view="pages"] input').checked = true
	w.document
		.querySelector('.only-project[data-view="pages"] input')
		.dispatchEvent(new w.Event('change', { bubbles: true }))
	assert.deepEqual(
		[...pages.children].map((li) => li.hidden),
		[false, true],
	)
	const videos = w.document.querySelector('[data-panel="videos"]')
	videos.innerHTML =
		'<div class="plans-bar"><label class="only-project" data-view="videos" hidden><input type="checkbox"></label></div><div class="plans-list"><article data-topic="nitrites"></article><article data-topic="sel"></article></div>'
	await settle()
	assert.equal(videos.querySelector('.only-project').hidden, false)
	assert.deepEqual(
		[...videos.querySelectorAll('[data-topic]')].map((a) => a.hidden),
		[false, false],
	)
	// A project with nothing in this view : a sentence instead of an empty grid.
	w.receive({ type: 'state', busy: false, sessionId: S(3), project: 'ultra', pending: [] })
	await settle()
	assert.deepEqual(visible(), [])
	assert.match(list.nextElementSibling.textContent, /^Rien de « Ultra-transformés » ici/)
	// Out of any project : everything back, boxes hidden.
	w.receive({ type: 'state', busy: false, sessionId: S(4), project: null, pending: [] })
	await settle()
	assert.equal(box.hidden, true)
	assert.equal(visible().length, 4)
	assert.equal(list.nextElementSibling?.classList.contains('only-empty') ?? false, false)
})

test('gallery card menu : « Ajouter à » / « Retirer de » each project, by what project.json says', async () => {
	const { w, p, calls } = studio()
	await settle()
	const anchor = w.document.createElement('button')
	w.document.body.append(anchor)
	p.tagMenu(anchor, 'animations', 'nitrites-titre')
	const items = [...w.document.querySelectorAll('.proj-menu button')]
	assert.deepEqual(
		items.map((b) => [b.textContent, b.getAttribute('aria-checked')]),
		[
			['Retirer de « Nitrites »', 'true'],
			['Ajouter à « Ultra-transformés »', 'false'],
		],
	)
	items[1].click()
	await settle()
	assert.ok(calls.some((c) => c.method === 'PUT' && c.path === '/api/projects/ultra/animations/nitrites-titre'))
})

test('search : accents and case ignored, on the folder name and the <title> ; Escape clears ; « Effacer » on an empty result', async () => {
	const { w, $ } = studio()
	await settle()
	const list = $('gallery-list')
	for (const [name, title] of [
		['nitrites-titre', 'Nitrites — titre'],
		['echelle-risque', 'Échelle de risque'],
		['essai', ''],
	]) {
		const li = w.document.createElement('li')
		li.dataset.name = name
		li.dataset.title = title
		list.append(li)
	}
	await settle()
	const field = w.document.querySelector('.view-search[data-view="gallery"] input')
	assert.ok(field, 'a search field beside the project box, even outside a project')
	assert.equal(field.type, 'search')
	assert.equal(field.placeholder, 'Rechercher…')
	assert.equal(field.closest('.view-search').hidden, false)
	const visible = () => [...list.children].filter((li) => !li.hidden).map((li) => li.dataset.name)
	const type = (value) => {
		field.value = value
		field.dispatchEvent(new w.Event('input'))
	}
	type('NITRITE')
	assert.deepEqual(visible(), ['nitrites-titre'])
	type('echelle')
	assert.deepEqual(visible(), ['echelle-risque'], '« echelle » finds « Échelle »')
	type('risque éch')
	assert.deepEqual(visible(), ['echelle-risque'], 'every word, in any order')
	type('zzz')
	assert.deepEqual(visible(), [])
	const note = list.nextElementSibling
	assert.equal(note.firstChild.textContent, 'Aucune animation ne correspond')
	note.querySelector('button').click()
	assert.equal(note.querySelector('button').textContent, 'Effacer')
	assert.deepEqual(visible(), ['nitrites-titre', 'echelle-risque', 'essai'])
	assert.equal(field.value, '')
	assert.equal(list.nextElementSibling?.classList.contains('only-empty') ?? false, false)
	type('titre')
	field.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
	assert.equal(field.value, '')
	assert.equal(visible().length, 3)
	assert.equal(w.localStorage.length, 0, 'not remembered')
})

test('search : combined with « Uniquement du projet en cours » ; Pages and Vidéos (plan topics and sequence titles) too', async () => {
	const { w, $ } = studio({ stored: { 'anim-studio.onlyProject.gallery': '1' } })
	await settle()
	const list = $('gallery-list')
	for (const [name, title] of [
		['nitrites-titre', 'Nitrites — titre'],
		['nitrites-autre', 'Hors projet'],
		['essai', ''],
	]) {
		const li = w.document.createElement('li')
		li.dataset.name = name
		li.dataset.title = title
		list.append(li)
	}
	w.receive({ type: 'state', busy: false, sessionId: S(1), project: 'nitrites', pending: [] })
	await settle()
	const visible = () => [...list.children].filter((li) => !li.hidden).map((li) => li.dataset.name)
	assert.deepEqual(visible(), ['nitrites-titre'], 'the remembered box applies')
	const field = w.document.querySelector('.view-search[data-view="gallery"] input')
	field.value = 'autre'
	field.dispatchEvent(new w.Event('input'))
	assert.deepEqual(visible(), [], 'in the project and matching : none')
	assert.equal(list.nextElementSibling.firstChild.textContent, 'Aucune animation ne correspond dans « Nitrites »')
	const box = w.document.querySelector('.only-project[data-view="gallery"] input')
	box.checked = false
	box.dispatchEvent(new w.Event('change', { bubbles: true }))
	assert.deepEqual(visible(), ['nitrites-autre'])

	const pages = $('pages-list')
	pages.innerHTML =
		'<li><button data-page="outil"><span class="page-title">Carnet de tournage</span></button></li><li><button data-page="autre"><span class="page-title">Sources</span></button></li>'
	await settle()
	const pageField = w.document.querySelector('.view-search[data-view="pages"] input')
	pageField.value = 'carnet'
	pageField.dispatchEvent(new w.Event('input'))
	assert.deepEqual(
		[...pages.children].map((li) => li.hidden),
		[false, true],
	)
	pageField.value = 'rien'
	pageField.dispatchEvent(new w.Event('input'))
	assert.equal(pages.nextElementSibling.firstChild.textContent, 'Aucune page ne correspond')

	const videos = w.document.querySelector('[data-panel="videos"]')
	const draw = () => {
		videos.innerHTML =
			'<div class="plans-bar"><h2>Plans</h2><label class="only-project" data-view="videos" hidden><input type="checkbox"></label></div><div class="plans-list"><article data-topic="nitrites"><h3>Nitrites</h3><span class="plan-seq-title">Échelle de risque</span></article><article data-topic="sel"><h3>Le sel</h3><span class="plan-seq-title">Titre</span></article></div>'
	}
	draw()
	await settle()
	const videoField = () => videos.querySelector('.view-search[data-view="videos"] input')
	videoField().value = 'ECHELLE'
	videoField().dispatchEvent(new w.Event('input'))
	assert.deepEqual(
		[...videos.querySelectorAll('[data-topic]')].map((a) => a.hidden),
		[false, true],
		'a sequence title finds its plan',
	)
	// plans.js redraws its bar : the field comes back with what was typed.
	draw()
	await settle()
	assert.equal(videoField().value, 'ECHELLE')
	assert.deepEqual(
		[...videos.querySelectorAll('[data-topic]')].map((a) => a.hidden),
		[false, true],
	)
	videoField().value = 'sel'
	videoField().dispatchEvent(new w.Event('input'))
	assert.deepEqual(
		[...videos.querySelectorAll('[data-topic]')].map((a) => a.hidden),
		[true, false],
	)
})

test('editor tab : one per file, its × shows the tab beside it ; unsaved, « Fermer sans enregistrer ? » with Enregistrer / Fermer sans enregistrer / Annuler', async () => {
	const files = { 'projects/nitrites/CLAUDE.md': { text: '# Nitrites\n', mtime: 3 } }
	const { w, $, files_, layout } = studio({ files })
	await settle()
	const selected = () => w.document.querySelector('.tabs [aria-selected="true"]')?.dataset.tab
	const editorTabs = () => w.document.querySelectorAll('.tab-item[data-kind="editor"]')
	const close = { click: () => w.document.querySelector('.tab-item[data-kind="editor"] .tab-close').click() }
	// From Galerie : the × goes back to Galerie, its left neighbour.
	layout.openPanel('gallery')
	await files_.editInPanel('projects/nitrites/CLAUDE.md')
	await settle()
	assert.equal(selected(), 'editor')
	assert.equal(editorTabs().length, 1)
	assert.equal(
		w.document.querySelector('.tab-item[data-kind="editor"] .tab-close').getAttribute('aria-label'),
		"Fermer l'onglet CLAUDE.md",
		'the × sits in the editor tab',
	)
	// The same file again : its tab, not a second one.
	layout.openPanel('gallery')
	await files_.editInPanel('projects/nitrites/CLAUDE.md')
	await settle()
	assert.equal(editorTabs().length, 1)
	assert.equal(selected(), 'editor')
	close.click()
	await settle()
	assert.equal(editorTabs().length, 0)
	assert.equal(selected(), 'gallery')
	assert.equal(w.document.querySelector('[data-panel="editor"] .editor'), null, 'the editor is gone')
	// Unsaved : the three choices (opened from a Fichiers tab, the editor's left neighbour).
	layout.openPanel('files')
	await files_.editInPanel('projects/nitrites/CLAUDE.md')
	await settle()
	const area = () => w.document.querySelector('[data-panel="editor"] .editor-text')
	area().value = '# Nitrites\n- fond vert\n'
	area().dispatchEvent(new w.Event('input'))
	const ask = () => {
		close.click()
		const d = w.document.querySelector('dialog.confirm-dialog[open]')
		assert.equal(d.querySelector('h2').textContent, 'Fermer sans enregistrer ?')
		assert.deepEqual(
			[...d.querySelectorAll('button')].map((b) => b.textContent),
			['Annuler', 'Fermer sans enregistrer', 'Enregistrer'],
		)
		return d
	}
	ask().querySelector('button').click()
	await settle()
	assert.equal(selected(), 'editor', 'Annuler : still open')
	assert.equal(area().value, '# Nitrites\n- fond vert\n')
	;[...ask().querySelectorAll('button')].at(-1).click()
	await settle()
	assert.equal(files['projects/nitrites/CLAUDE.md'].text, '# Nitrites\n- fond vert\n', 'Enregistrer : saved')
	assert.equal(selected(), 'files', 'then back to Fichiers')
	await files_.editInPanel('projects/nitrites/CLAUDE.md')
	await settle()
	area().value = 'jeté\n'
	area().dispatchEvent(new w.Event('input'))
	;[...ask().querySelectorAll('button')][1].click()
	await settle()
	assert.equal(
		files['projects/nitrites/CLAUDE.md'].text,
		'# Nitrites\n- fond vert\n',
		'Fermer sans enregistrer : nothing written',
	)
	assert.equal(selected(), 'files')
})

test('editor tab : unsaved text puts a dot on its tab (named in its label and tooltip, with the path) ; saved, it goes', async () => {
	const files = { 'projects/nitrites/CLAUDE.md': { text: '# Nitrites\n', mtime: 3 } }
	const { w, files_ } = studio({ files })
	await settle()
	await files_.editInPanel('projects/nitrites/CLAUDE.md')
	await settle()
	const tab = () => w.document.querySelector('.tab-item[data-kind="editor"]')
	const button = () => tab().querySelector('[role="tab"]')
	assert.equal(tab().querySelector('.tab-dirty'), null, 'as on disk : no dot')
	assert.equal(button().title, 'projects/nitrites/CLAUDE.md', 'the tooltip tells which CLAUDE.md')
	const area = w.document.querySelector('[data-panel="editor"] .editor-text')
	area.value = '# Nitrites\n- fond vert\n'
	area.dispatchEvent(new w.Event('input'))
	assert.ok(tab().querySelector('.tab-dirty'), 'typed : the dot')
	assert.equal(button().getAttribute('aria-label'), 'CLAUDE.md, non enregistré')
	assert.equal(button().title, 'projects/nitrites/CLAUDE.md — non enregistré')
	w.document.querySelector('[data-panel="editor"] .editor-foot .primary').click()
	await settle()
	assert.equal(files['projects/nitrites/CLAUDE.md'].text, '# Nitrites\n- fond vert\n')
	assert.equal(tab().querySelector('.tab-dirty'), null, 'saved : no dot')
	assert.equal(button().hasAttribute('aria-label'), false)
})

// ── deleting sessions ─────────────────────────────────────────────────────

const rowOf = (w, id) => w.document.querySelector(`.session-open[data-id="${id}"]`)
const box = (w, id) => w.document.querySelector(`.session-check[data-id="${id}"]`)
const groupBox = (w, nom) => w.document.querySelector(`li.project[data-nom="${nom}"] .group-check`)
const click = (w, node, shiftKey = false) =>
	node.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true, shiftKey }))
const escape = (w) => w.document.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))

test("« Supprimer… » in a session's menu : asks first (« définitif »), Annuler deletes nothing ; OK deletes it and the rail drops it", async () => {
	const { w, calls, asked } = studio()
	await settle()
	const menuOf = (id) => {
		rowOf(w, id).closest('.session').querySelector('.session-move').click()
		return [...w.document.querySelectorAll('.proj-menu button')].find((b) => b.textContent === 'Supprimer…')
	}
	assert.equal(
		rowOf(w, S(4)).closest('.session').querySelector('.session-move').title,
		'Déplacer ou supprimer « Essai export »',
	)
	const item = menuOf(S(4))
	assert.equal(item.previousElementSibling.className, 'proj-menu-sep', 'a line before « Supprimer… »')
	item.click()
	await settle()
	assert.equal(asked.at(-1).title, 'Supprimer la session « Essai export » ?')
	assert.equal(
		asked.at(-1).detail,
		"Son historique sera effacé, c'est définitif. Les animations, pages et plans restent.",
	)
	assert.ok(!calls.some((c) => c.method === 'DELETE' && c.path.startsWith('/api/sessions/')), 'Annuler : no call')
	assert.ok(rowOf(w, S(4)))
	w.confirmAnswer = true
	menuOf(S(4)).click()
	await settle()
	assert.ok(calls.some((c) => c.method === 'DELETE' && c.path === `/api/sessions/${S(4)}`))
	assert.equal(rowOf(w, S(4)), null, 'gone from the rail')
	assert.deepEqual(groups(w)[2], ['Sans projet', []])
	assert.ok(rowOf(w, S(3)), 'the others stay')
})

test('« Sélectionner » : a box per row and per project, Maj+clic ticks a range, the group box ticks its sessions, the bar counts ; Échap leaves', async () => {
	const { w, $, sent } = studio()
	await settle()
	assert.equal($('select-bar').hidden, true)
	assert.equal(w.document.querySelectorAll('.session-check').length, 0, 'no boxes outside selection mode')
	$('rail-select').click()
	assert.equal($('rail-select').getAttribute('aria-pressed'), 'true')
	assert.equal(w.document.querySelectorAll('.session-check').length, 4)
	assert.equal(w.document.querySelectorAll('.group-check').length, 3, 'one per project group, « Sans projet » too')
	assert.equal($('select-bar').hidden, false)
	assert.equal($('select-count').textContent, '0 sélectionnée')
	assert.equal($('select-delete').disabled, true)
	// A box, then Maj+clic on another : the range between them.
	click(w, box(w, S(1)))
	assert.equal($('select-count').textContent, '1 sélectionnée')
	click(w, box(w, S(3)), true)
	assert.deepEqual(
		[S(1), S(2), S(3), S(4)].map((id) => box(w, id).checked),
		[true, true, true, false],
	)
	assert.equal($('select-count').textContent, '3 sélectionnées')
	assert.equal($('select-delete').disabled, false)
	assert.equal(groupBox(w, 'nitrites').checked, true)
	assert.equal(groupBox(w, 'ultra').checked, true)
	assert.equal(groupBox(w, '-').checked, false)
	// A row's click ticks it in selection mode (no resume).
	click(w, rowOf(w, S(2)))
	assert.equal(box(w, S(2)).checked, false)
	assert.equal(groupBox(w, 'nitrites').indeterminate, true, 'half the group : mixed')
	assert.ok(!sent.some((m) => m.type === 'resume'), 'no session opened')
	// The group box : every session of the group.
	click(w, groupBox(w, '-'))
	assert.equal(box(w, S(4)).checked, true)
	click(w, groupBox(w, 'nitrites'))
	assert.equal($('select-count').textContent, '4 sélectionnées')
	click(w, groupBox(w, 'nitrites'))
	assert.deepEqual(
		[S(1), S(2), S(3), S(4)].map((id) => box(w, id).checked),
		[false, false, true, true],
	)
	// Keyboard : the boxes are inputs, the bar's buttons are buttons.
	assert.equal(box(w, S(1)).tagName, 'INPUT')
	assert.equal(box(w, S(1)).getAttribute('aria-label'), 'Sélectionner « Titre + molécule »')
	// Échap : out of selection mode, ticks forgotten.
	escape(w)
	assert.equal($('select-bar').hidden, true)
	assert.equal(w.document.querySelectorAll('.session-check').length, 0)
	assert.equal($('rail-select').getAttribute('aria-pressed'), 'false')
	$('rail-select').click()
	assert.equal($('select-count').textContent, '0 sélectionnée', 'a new selection starts empty')
	$('select-cancel').click()
	assert.equal($('select-bar').hidden, true, 'Annuler leaves too')
	// Outside selection mode a row opens its session again.
	click(w, rowOf(w, S(2)))
	assert.deepEqual(sent.at(-1), { type: 'resume', sessionId: S(2) })
})

test('« Supprimer » in the bar : the count and the first three titles asked ; the ticked ones deleted in one call ; a refused one named', async () => {
	const { w, $, calls, asked } = studio()
	await settle()
	$('rail-select').click()
	for (const id of [S(1), S(2), S(3), S(4)]) click(w, box(w, id))
	$('select-delete').click()
	await settle()
	assert.equal(asked.at(-1).title, 'Supprimer 4 sessions ?')
	assert.equal(
		asked.at(-1).detail,
		"« Titre + molécule », « Plan de la vidéo », « Échelle de risque » et 1 autre. Leur historique sera effacé, c'est définitif. Les animations, pages et plans restent.",
	)
	assert.ok(!calls.some((c) => c.path === '/api/sessions/delete'), 'Annuler : no call')
	assert.equal($('select-bar').hidden, false, 'still selecting after Annuler')
	w.confirmAnswer = true
	w.refuseId = S(3)
	$('select-delete').click()
	await settle()
	const call = calls.find((c) => c.path === '/api/sessions/delete')
	assert.equal(call.method, 'POST')
	assert.deepEqual(JSON.parse(call.body), { ids: [S(1), S(2), S(3), S(4)] })
	for (const id of [S(1), S(2), S(4)]) assert.equal(rowOf(w, id), null, id)
	assert.ok(rowOf(w, S(3)), 'the refused one stays')
	assert.equal($('select-bar').hidden, true, 'selection mode ends')
	const notice = w.document.querySelector('dialog.project-notice')
	assert.equal(notice.querySelector('h2').textContent, '1 session gardée')
	assert.equal(notice.querySelector('p').textContent, '« Échelle de risque » : Claude répond dans cette session.')
})

test("a project's « Supprimer… » : a box « Supprimer aussi ses n sessions », off by default ; on, the sessions go with it", async () => {
	const s = studio()
	const { w, calls, asked } = s
	await settle()
	const deleteMenu = (nom) => {
		w.document.querySelector(`li.project[data-nom="${nom}"] .project-more`).click()
		;[...w.document.querySelectorAll('.proj-menu button')].find((b) => b.textContent === 'Supprimer…').click()
	}
	w.confirmAnswer = true
	// Unticked : the project only, its sessions to « Sans projet ».
	deleteMenu('ultra')
	await settle()
	assert.equal(asked.at(-1).check, 'Supprimer aussi sa session (historique effacé)')
	assert.match(asked.at(-1).detail, /c'est définitif/)
	assert.ok(calls.some((c) => c.method === 'DELETE' && c.path === '/api/projects/ultra'))
	assert.ok(rowOf(w, S(3)), 'its session stays')
	// Ticked : the sessions are deleted with it.
	w.confirmChecked = true
	deleteMenu('nitrites')
	await settle()
	assert.equal(asked.at(-1).check, 'Supprimer aussi ses 2 sessions (historique effacé)')
	assert.ok(calls.some((c) => c.method === 'DELETE' && c.path === '/api/projects/nitrites?sessions=1'))
	assert.equal(rowOf(w, S(1)), null)
	assert.equal(rowOf(w, S(2)), null)
	assert.ok(rowOf(w, S(4)))
})

test('confirmBox with a box : unticked by default, OK answers { checked } ; without one, true / false as before', async () => {
	const dom = new JSDOM('<body></body>', { runScripts: 'outside-only' })
	const w = dom.window
	windows.push(w)
	w.HTMLDialogElement.prototype.showModal = function () {
		this.open = true
	}
	w.HTMLDialogElement.prototype.close = function () {
		this.open = false
		this.dispatchEvent(new w.Event('close'))
	}
	const { confirmBox } = w.eval(module('confirm.js', 'confirmBox'))
	const press = (label) =>
		[...w.document.querySelectorAll('dialog button')].find((b) => b.textContent === label).click()
	let answer = confirmBox('T', 'D', 'Supprimer', 'Supprimer aussi ses 2 sessions')
	const input = w.document.querySelector('dialog .confirm-check input')
	assert.equal(input.checked, false)
	assert.match(w.document.querySelector('dialog .confirm-check').textContent, /Supprimer aussi ses 2 sessions/)
	input.click()
	press('Supprimer')
	assert.equal((await answer).checked, true)
	answer = confirmBox('T', 'D', 'Supprimer', 'X')
	press('Supprimer')
	assert.equal((await answer).checked, false)
	answer = confirmBox('T', 'D', 'Supprimer', 'X')
	press('Annuler')
	assert.equal(await answer, false)
	answer = confirmBox('T', 'D')
	assert.equal(w.document.querySelector('dialog .confirm-check'), null)
	press('Supprimer')
	assert.equal(await answer, true)
})
