// web/page-bridge.js in jsdom, with the studio's own app.js, layout.js and
// pages.js : a page's calls (pages-runtime 2) are answered to its frame only,
// relayed to /api with X-Anim-Page, prompts are never sent, deletions wait for
// the person, protected writes are refused before any request.

import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import { loadTabs } from '../tabs-dom.mjs'
import { markdown, parseMessage } from '../../web/messages.js'
import { isProtected as serverProtected, PROTECTED as SERVER_PROTECTED } from '../../server/page-guard.mjs'

const web = new URL('../../web/', import.meta.url)
const PREVIEW = 'http://127.0.0.1:26301'
const windows = []
after(() => {
	for (const w of windows) w.close()
})

/** A web/ file's source, its imports and exports stripped. */
const source = (file) =>
	readFileSync(new URL(file, web), 'utf8')
		.replace(/^import\b[^'"]*['"][^'"]*['"]/gm, '')
		.replace(/^export /gm, '')
/** A module's source as a function body returning `names` (imports dropped). */
const module = (file, names) => `(() => {${source(file)}\nreturn { ${names} } })()`

const ANSWERS = {
	'/api/animations': [{ name: 'intro', mtime: 1 }],
	'/api/references': ['fond.mp4'],
	'/api/plans': [{ topic: 'nitrites', title: 'Nitrites', sequences: [] }],
	'/api/sessions': [{ id: 's1', title: 'Une session', lastModified: 1 }],
	'/api/pages': [{ name: 'outil', title: 'Outil', mtime: 1 }],
	'/api/info': { version: '0.1.0' },
	'/api/projects': [{ nom: 'nitrites', title: 'Nitrites', sessions: ['s1'], animations: [], pages: [], plans: [] }],
}

/** The studio in jsdom with the bridge ; `confirm` answers the box. */
function studio({ confirm = async () => true } = {}) {
	const dom = new JSDOM(readFileSync(new URL('index.html', web), 'utf8'), {
		url: 'http://127.0.0.1:26300/',
		runScripts: 'outside-only',
	})
	const w = dom.window
	windows.push(w)
	// fetch : what api() reads of a Response (ok, status, json), nothing more ; calls recorded.
	const calls = []
	w.fetch = (path, init = {}) => {
		const page = init.headers?.['x-anim-page']
		if (page === undefined) return new Promise(() => {})
		calls.push({ path, method: init.method || 'GET', page, body: init.body })
		const [route] = path.split('?')
		const body = route === '/api/files/raw' ? { titre: 'Sauvé' } : (ANSWERS[route] ?? { path: 'x' })
		return Promise.resolve({ ok: true, status: 200, json: async () => body })
	}
	const opened = []
	w.preview = {
		PREVIEW,
		state: () => ({ name: null }),
		open: (name) => opened.push(name),
		animationUrl: (name) => `${PREVIEW}/animations/${name}/`,
	}
	// preview.js shows an animation tab's animation.
	w.document.addEventListener('anim:tab', (e) => e.detail.tab.kind === 'animation' && w.preview.open(e.detail.tab.key))
	w.PREVIEW = PREVIEW
	w.matchMedia = () => ({ matches: false })
	w.formatLabel = () => ''
	w.titleOf = (name) => name
	// The socket, open : what app.js sends is recorded.
	const sent = []
	w.WebSocket = class {
		static OPEN = 1
		readyState = 1
		/** The socket's events : none here. */
		addEventListener() {}
		/** Records what app.js sends. */
		send(data) {
			sent.push(JSON.parse(data))
		}
	}
	w.parseMessage = parseMessage
	w.markdown = markdown
	w.resultCard = () => w.document.createElement('div')
	// projects.js draws the rail's marks : not loaded here.
	w.setStatus = w.setCurrent = w.setSessions = w.refreshProjects = () => {}
	w.eval(source('copy.js'))
	// Eval code keeps its consts to itself : app.js's receive() is handed out.
	w.eval(`{\n${source('app.js')}\nwindow.receive = receive\n}`)
	// drafts.js : the box follows the session shown, a carried text lands in the new one.
	Object.assign(w, w.eval(module('drafts.js', 'draftOf')))
	loadTabs(w)
	w.pages = w.eval(module('pages.js', 'frame, currentPage, openPage, pageUrl, refresh, titleOf'))
	const layout = w.eval(module('layout.js', 'openPanel, openAnimation, openPage'))
	Object.assign(w, layout)
	// confirm.js and queue.js : their exports' shapes only.
	const asked = []
	w.confirmBox = (title, detail) => {
		asked.push(`${title} ${detail}`)
		return confirm(title, detail)
	}
	const queued = []
	const cancelled = []
	w.addExport = (spec) => {
		const job = {
			...spec,
			id: queued.length + 1,
			file: `${spec.name}.${spec.format}`,
			state: 'waiting',
			progress: 0,
			text: '',
		}
		queued.push(job)
		return job
	}
	w.cancelJob = (id) => cancelled.push(id)
	const bridge = w.eval(module('page-bridge.js', 'PROTECTED, isProtected'))

	const frame = w.document.createElement('iframe')
	frame.className = 'page-frame'
	frame.dataset.page = 'outil'
	w.document.body.append(frame)
	const replies = []
	frame.contentWindow.postMessage = (data, target) => replies.push({ data, target })
	const composed = []
	w.document.addEventListener('anim:compose', (e) => composed.push(e.detail.text))
	const mentioned = []
	w.document.addEventListener('anim:mention', (e) => mentioned.push(e.detail.path))
	return { w, bridge, frame, replies, sent, calls, opened, queued, cancelled, asked, composed, mentioned }
}

/** A message event on the studio window, from `source` at `origin`. */
const post = (w, data, origin, source) => w.dispatchEvent(new w.MessageEvent('message', { data, origin, source }))
/** One turn of the event loop. */
const tick = () => new Promise((r) => setTimeout(r, 0))

/** One call from the page frame ; resolves to the reply's data. */
async function call(s, fn, ...args) {
	const id = `c${s.replies.length}-${fn}`
	post(s.w, { type: 'pages:call', id, fn, args }, PREVIEW, s.frame.contentWindow)
	for (let i = 0; i < 20; i++) {
		await tick()
		const r = s.replies.find((x) => x.data.id === id)
		if (r) {
			assert.equal(r.target, PREVIEW, 'answered on the preview origin only')
			return r.data
		}
	}
	throw new Error(`no reply to ${fn}`)
}

test('bridge : a call from another frame, another origin or an unmarked frame is ignored', async () => {
	const s = studio()
	const other = s.w.document.getElementById('preview-frame').contentWindow
	// An iframe without the page-frame mark (#pages-frame is gone since the page tabs).
	const unmarked = s.w.document.createElement('iframe')
	s.w.document.body.append(unmarked)
	const legacy = unmarked.contentWindow
	const msg = { type: 'pages:call', id: 1, fn: 'listAnimations', args: [] }
	post(s.w, msg, 'http://127.0.0.1:26300', s.frame.contentWindow)
	post(s.w, msg, 'https://example.com', s.frame.contentWindow)
	post(s.w, msg, PREVIEW, other)
	post(s.w, msg, PREVIEW, legacy)
	post(s.w, msg, PREVIEW, null)
	post(s.w, { type: 'pages:insert', text: 'x' }, PREVIEW, other)
	await tick()
	await tick()
	assert.deepEqual(s.replies, [])
	assert.deepEqual(s.calls, [])
	assert.deepEqual(s.composed, [])
})

test('bridge : each family answered — animations, files, plans and sessions, pages and views, info', async () => {
	const s = studio()
	/** Call `fn`, asserted ok ; its value. */
	const ok = async (fn, ...args) => {
		const r = await call(s, fn, ...args)
		assert.equal(r.ok, true, `${fn} : ${r.error}`)
		return r.value
	}
	assert.deepEqual(await ok('listAnimations'), ANSWERS['/api/animations'])
	assert.deepEqual(await ok('listReferences'), ANSWERS['/api/references'])
	assert.deepEqual(await ok('listPlans'), ANSWERS['/api/plans'])
	assert.deepEqual(await ok('listSessions'), ANSWERS['/api/sessions'])
	assert.deepEqual(await ok('listPages'), ANSWERS['/api/pages'])
	assert.deepEqual(await ok('studioInfo'), { version: '0.1.0' })
	assert.ok(
		s.calls.every((c) => c.page === 'outil'),
		'every /api request carries X-Anim-Page',
	)

	await ok('openAnimation', 'intro')
	assert.deepEqual(s.opened, ['intro'], 'opened in Aperçu')
	await ok('writeParams', 'intro', { titre: 'B' })
	assert.deepEqual(s.calls.at(-1), {
		path: '/api/animations/intro/params',
		method: 'PUT',
		page: 'outil',
		body: '{"titre":"B"}',
	})

	const job = await ok('exportAnimation', 'intro', { format: 'webm' })
	assert.equal(
		s.calls.at(-1).path,
		'/api/files/raw?path=animations%2Fintro%2Fparams.json',
		'the saved settings are read',
	)
	assert.deepEqual(s.queued[0], {
		name: 'intro',
		format: 'webm',
		values: { titre: 'Sauvé' },
		fill: null,
		toDisk: false,
		id: 1,
		file: 'intro.webm',
		state: 'waiting',
		progress: 0,
		text: '',
	})
	assert.equal(job.id, 1)
	await ok('exportAnimation', 'intro', { values: { titre: 'Autre' }, toDisk: true })
	assert.deepEqual(
		[s.queued[1].format, s.queued[1].fill, s.queued[1].values, s.queued[1].toDisk],
		['mp4', '#000', { titre: 'Autre' }, true],
	)
	assert.deepEqual([...(await ok('listExports')).map((j) => j.id)], [1, 2])
	await ok('cancelExport', 2)
	assert.deepEqual(s.cancelled, [2])
	assert.match((await call(s, 'cancelExport', 99)).error, /aucun export 99/)
	assert.match((await call(s, 'exportAnimation', 'intro', { format: 'gif' })).error, /mp4 ou webm/)

	await ok('writeWork', 'notes/a.txt', 'texte')
	assert.deepEqual(s.calls.at(-1), {
		path: '/api/files/upload?dir=notes&name=a.txt',
		method: 'POST',
		page: 'outil',
		body: 'texte',
	})
	await ok('writeWork', 'b.txt', 'texte', { overwrite: true })
	assert.equal(s.calls.at(-1).path, '/api/files/upload?dir=&name=b.txt&overwrite=1')
	const blob = new s.w.Blob(['abc'])
	await ok('uploadWork', blob, { name: 'photo.png' })
	assert.equal(s.calls.at(-1).path, '/api/files/upload?dir=uploads&name=photo.png&unique=1')
	assert.equal(s.calls.at(-1).body, blob)
	await ok('downloadFolder', 'exports')
	assert.equal(s.calls.at(-1).path, '/api/files/zip?dir=exports&check=1')
	await ok('mention', 'animations/intro/')
	assert.deepEqual(s.mentioned, ['animations/intro/'])

	await ok('insertInPrompt', 'Refais la séquence 3')
	assert.deepEqual(s.composed, ['Refais la séquence 3'])

	await ok('openPage', 'autre')
	assert.equal(s.w.pages.currentPage(), 'autre')
	await ok('openView', 'files')
	assert.equal(s.w.document.querySelector('.tabs [data-tab="files"]').getAttribute('aria-selected'), 'true')
	assert.match((await call(s, 'openView', 'terminal')).error, /vue :/, "the Terminal is not a page's")
	assert.match((await call(s, 'readToken')).error, /fonction inconnue/)
	assert.match((await call(s, '__proto__')).error, /fonction inconnue/)
	assert.match((await call(s, 'openAnimation', '../CLAUDE.md')).error, /invalide/)
})

test('bridge : startSession opens a new session and puts the prompt in the box, unsent ; allowed while Claude answers, refused when 3 sessions run', async () => {
	const s = studio()
	s.w.document.getElementById('prompt').value = ''
	const r = await call(s, 'startSession', 'Crée la séquence 2 du plan nitrites')
	assert.equal(r.ok, true, r.error)
	assert.deepEqual(s.sent, [{ type: 'new' }], 'a new session, and no « send »')
	shownNew(s)
	assert.equal(s.w.document.getElementById('prompt').value, 'Crée la séquence 2 du plan nitrites')
	assert.equal(s.w.document.getElementById('messages').children.length, 0)

	// Claude answers in the session shown : opening another one cuts nothing, so it is allowed.
	s.w.document.getElementById('stop').hidden = false
	/** `n` sessions running, as the server's status says. */
	const running = (n) =>
		s.w.receive({
			type: 'status',
			now: Date.now(),
			sessions: Array.from({ length: n }, (_, i) => ({
				id: `r${i}`,
				running: true,
				since: Date.now(),
				waiting: false,
			})),
		})
	running(2)
	assert.equal((await call(s, 'openSession', 's1')).ok, true)
	assert.equal((await call(s, 'startSession', 'autre')).ok, true)
	assert.deepEqual(s.sent, [{ type: 'new' }, { type: 'resume', sessionId: 's1' }, { type: 'new' }])
	// Three running : refused, nothing sent.
	running(3)
	const full = await call(s, 'startSession', 'encore')
	assert.equal(full.ok, false)
	assert.match(full.error, /^Claude travaille déjà dans 3 sessions : réessaie quand l'une d'elles a fini\.$/)
	assert.equal((await call(s, 'openSession', 's1')).ok, false)
	assert.equal(s.sent.length, 3)
})

/** The server's answer to « new » : a new empty session shown. */
function shownNew(s) {
	s.w.receive({ type: 'reset' })
	s.w.receive({ type: 'state', busy: false, sessionId: null, project: null, pending: [] })
}

test('bridge : startSession from a session with an id — the prompt survives the server’s reset, that session keeps its draft', async () => {
	const s = studio()
	const A = '11111111-1111-4111-8111-111111111111'
	const prompt = s.w.document.getElementById('prompt')
	s.w.receive({ type: 'history', sessionId: A, messages: [], streaming: '', running: false })
	s.w.receive({ type: 'state', busy: false, sessionId: A, project: null, pending: [] })
	prompt.value = 'Brouillon de A'
	prompt.dispatchEvent(new s.w.Event('input'))
	assert.equal((await call(s, 'startSession', 'TEST-LANCER')).ok, true)
	assert.deepEqual(s.sent, [{ type: 'new' }])
	shownNew(s)
	assert.equal(prompt.value, 'TEST-LANCER', 'the prompt alone, after the reset')
	assert.equal(s.w.draftOf(A), 'Brouillon de A', 'A keeps its own draft')
	await tick()
	assert.equal(s.w.document.activeElement, prompt, 'focused')
	assert.equal(prompt.selectionStart, prompt.value.length, 'caret at the end')
})

test('bridge : startSession from a new session — the text typed there stays, the prompt after it', async () => {
	const s = studio()
	const prompt = s.w.document.getElementById('prompt')
	shownNew(s)
	prompt.value = 'Pas encore envoyé'
	prompt.dispatchEvent(new s.w.Event('input'))
	assert.equal((await call(s, 'startSession', 'TEST-LANCER')).ok, true)
	shownNew(s)
	assert.equal(prompt.value, 'Pas encore envoyé\nTEST-LANCER')
})

test("bridge : a deletion waits for the person's confirmation, naming the page and the path", async () => {
	let answer
	const s = studio({ confirm: () => new Promise((r) => (answer = r)) })
	post(s.w, { type: 'pages:call', id: 'd1', fn: 'deleteWork', args: ['uploads/a.txt'] }, PREVIEW, s.frame.contentWindow)
	await tick()
	assert.equal(s.asked.length, 1)
	assert.match(s.asked[0], /uploads\/a\.txt/)
	assert.match(s.asked[0], /« outil »/)
	assert.deepEqual(s.calls, [], 'nothing deleted before the answer')
	answer(false)
	await tick()
	await tick()
	assert.deepEqual(s.calls, [])
	assert.deepEqual(
		{ ...s.replies.at(-1).data },
		{ type: 'pages:result', id: 'd1', ok: false, error: 'La personne a annulé.' },
	)

	post(s.w, { type: 'pages:call', id: 'd2', fn: 'deleteAnimation', args: ['intro'] }, PREVIEW, s.frame.contentWindow)
	await tick()
	assert.match(s.asked[1], /animations\/intro/)
	answer(true)
	for (let i = 0; i < 5; i++) await tick()
	assert.deepEqual(s.calls, [
		{ path: '/api/files?path=animations%2Fintro', method: 'DELETE', page: 'outil', body: undefined },
	])
	assert.equal(s.replies.at(-1).data.ok, true)
})

test('bridge : a protected write is refused before any request or confirmation', async () => {
	const s = studio()
	for (const [fn, ...args] of [
		['writeWork', '.claude/settings.json', '{}'],
		['writeWork', '.claude/./Settings.Local.JSON', '{}', { overwrite: true }],
		['writeWork', 'notes/../.claude/agents/x.md', 'x'],
		['writeWork', '.mcp.json', '{}'],
		['uploadWork', new s.w.Blob(['x']), { dir: '.claude', name: 'settings.local.json' }],
		['deleteWork', '.claude'],
		['deleteWork', '.claude/agents/x.md'],
	]) {
		const r = await call(s, fn, ...args)
		assert.equal(r.ok, false, `${fn} ${args[0]}`)
		assert.match(r.error, /règle ce que Claude a le droit de faire/)
	}
	assert.deepEqual(s.calls, [])
	assert.deepEqual(s.asked, [])
})

test("bridge : the local check agrees with the server's list and matcher", () => {
	const { bridge } = studio()
	assert.deepEqual([...bridge.PROTECTED], SERVER_PROTECTED)
	for (const rel of [
		'.claude/settings.json',
		'.claude/settings.local.json',
		'.CLAUDE/agents/a.md',
		'.claude',
		'',
		'.mcp.json',
		'.claude/settings.json.',
		'.claude/skills/x/SKILL.md',
		'notes/settings.json',
		'animations/intro/params.json',
		'mcp.json',
	]) {
		assert.equal(bridge.isProtected(rel), serverProtected(`/work/${rel}`), rel)
	}
})

test("bridge : pages-runtime 1's two messages still work, from a page frame only", async () => {
	const s = studio()
	post(s.w, { type: 'pages:insert', text: 'Bonjour' }, PREVIEW, s.frame.contentWindow)
	post(s.w, { type: 'pages:open-animation', name: 'intro' }, PREVIEW, s.frame.contentWindow)
	post(s.w, { type: 'pages:open-animation', name: '..' }, PREVIEW, s.frame.contentWindow)
	post(s.w, { type: 'pages:insert', text: 'x'.repeat(20001) }, PREVIEW, s.frame.contentWindow)
	post(s.w, { type: 'pages:insert', text: { a: 1 } }, PREVIEW, s.frame.contentWindow)
	await tick()
	assert.deepEqual(s.composed, ['Bonjour'])
	assert.deepEqual(s.opened, ['intro'])
	assert.equal(s.w.document.getElementById('prompt').value, 'Bonjour')
	assert.equal(s.w.document.getElementById('messages').children.length, 0, 'never sent')
	assert.deepEqual(s.replies, [], 'no answer to a fire-and-forget message')
})

test("bridge : projects — list, create, move a session (in, out), tag, untag, delete after the person's « Supprimer », startSession in a project", async () => {
	const s = studio()
	/** Call `fn`, asserted ok ; its value. */
	const ok = async (fn, ...args) => {
		const r = await call(s, fn, ...args)
		assert.equal(r.ok, true, `${fn} : ${r.error}`)
		return r.value
	}
	assert.deepEqual(await ok('listProjects'), ANSWERS['/api/projects'])
	await ok('createProject', 'Shrinkflation')
	assert.deepEqual(s.calls.at(-1), {
		path: '/api/projects',
		method: 'POST',
		page: 'outil',
		body: '{"title":"Shrinkflation"}',
	})
	await ok('moveSession', 's2', 'nitrites')
	assert.deepEqual(s.calls.at(-1), {
		path: '/api/projects/nitrites/sessions/s2',
		method: 'PUT',
		page: 'outil',
		body: undefined,
	})
	await ok('moveSession', 's1', null)
	assert.deepEqual(
		s.calls.slice(-2).map((c) => `${c.method} ${c.path}`),
		['GET /api/projects', 'DELETE /api/projects/nitrites/sessions/s1'],
		'out : removed from the project that holds it',
	)
	await ok('tagItem', 'nitrites', 'animation', 'intro')
	assert.deepEqual(s.calls.at(-1), {
		path: '/api/projects/nitrites/animations/intro',
		method: 'PUT',
		page: 'outil',
		body: undefined,
	})
	await ok('untagItem', 'nitrites', 'plan', 'nitrites')
	assert.deepEqual(s.calls.at(-1), {
		path: '/api/projects/nitrites/plans/nitrites',
		method: 'DELETE',
		page: 'outil',
		body: undefined,
	})
	assert.match((await call(s, 'tagItem', 'nitrites', 'session', 'x')).error, /animation, page ou plan/)
	assert.match((await call(s, 'tagItem', '../x', 'animation', 'intro')).error, /projet invalide/)
	await ok('deleteProject', 'nitrites')
	assert.match(s.asked.at(-1), /^Supprimer le projet « nitrites » \? La page « outil » le demande\./)
	assert.deepEqual(s.calls.at(-1), { path: '/api/projects/nitrites', method: 'DELETE', page: 'outil', body: undefined })
	await ok('writeWork', 'projects/nitrites/CLAUDE.md', '# texte', { mtime: 12.5 })
	assert.deepEqual(s.calls.at(-1), {
		path: '/api/files/text?path=projects%2Fnitrites%2FCLAUDE.md&mtime=12.5',
		method: 'PUT',
		page: 'outil',
		body: '# texte',
	})
	assert.match((await call(s, 'writeWork', '.claude/settings.json', '{}', { mtime: 1 })).error, /ne peut pas modifier/)
	const n = s.calls.length
	s.sent.length = 0
	await ok('startSession', 'Crée le titre', { project: 'nitrites' })
	assert.deepEqual(s.sent, [{ type: 'new', project: 'nitrites' }], 'a new session in that project, nothing sent')
	assert.match((await call(s, 'startSession', 'x', { project: 'Pas Bon' })).error, /projet invalide/)
	assert.equal(s.calls.length, n)
})

test('bridge : a deleteProject the person cancels sends nothing', async () => {
	const s = studio({ confirm: async () => false })
	const r = await call(s, 'deleteProject', 'nitrites')
	assert.equal(r.ok, false)
	assert.equal(r.error, 'La personne a annulé.')
	assert.deepEqual(s.calls, [])
})
