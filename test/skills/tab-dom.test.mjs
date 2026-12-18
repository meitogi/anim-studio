// The Skills tab (web/skills.js) in jsdom on the page's own index.html, with
// the API answered by a fake : the list and its chips, the editor on the
// skill's file, the update notice, Comparer's lines, Prendre la nouvelle and
// Ignorer calling their routes. The line diff itself : diff.test.mjs.

import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'

const web = new URL('../../web/', import.meta.url)
const windows = []
after(() => {
	for (const w of windows) w.close()
})

/** A module's source with its imports dropped and its exports made plain. */
const source = (file) =>
	readFileSync(new URL(file, web), 'utf8')
		.replace(/^import\b[^'"]*['"][^'"]*['"]/gm, '')
		.replace(/^export /gm, '')

const SKILLS = [
	{
		name: 'motion-design',
		description: 'Motion rules.',
		state: 'update',
		files: [
			{ path: 'SKILL.md', state: 'edited', update: true, origin: true },
			{ path: 'recipes.md', state: 'origin', update: false, origin: true },
		],
	},
	{
		name: 'planifier-video',
		description: 'Plan a video.',
		state: 'origin',
		files: [{ path: 'SKILL.md', state: 'origin', update: false, origin: true }],
	},
]

/**
 * The page in jsdom with skills.js loaded, the API faked ; `calls` lists what it asked.
 */
function studio() {
	const dom = new JSDOM(readFileSync(new URL('index.html', web), 'utf8'), {
		url: 'http://127.0.0.1:26300/',
		runScripts: 'outside-only',
	})
	const w = dom.window
	windows.push(w)
	const calls = []
	let skills = structuredClone(SKILLS)
	w.fetch = async (url, init = {}) => {
		calls.push(`${init.method || 'GET'} ${url}`)
		/** A 200 answer carrying `body`. */
		const ok = (body) => ({ ok: true, status: 200, json: async () => body })
		if (url === '/api/skills') return ok({ skills })
		if (url.startsWith('/api/skills/compare')) return ok({ mine: 'a\nv1 + mine\nb', theirs: 'a\nv2\nb\nc' })
		if (url.startsWith('/api/skills/take')) {
			skills = skills.map((s) =>
				s.name === 'motion-design'
					? { ...s, state: 'origin', files: s.files.map((f) => ({ ...f, state: 'origin', update: false })) }
					: s,
			)
			return ok({ path: 'motion-design/SKILL.md', old: '.anim-studio/old/T/.claude/skills/motion-design/SKILL.md' })
		}
		if (url.startsWith('/api/skills/ignore')) return ok({ path: 'motion-design/SKILL.md' })
		return new Promise(() => {})
	}
	// files.js's editor, as small as the view uses it : node, path, dirty().
	w.textEditor = (path) => {
		const node = w.document.createElement('div')
		node.className = 'editor'
		node.dataset.path = path
		node.innerHTML = '<div class="editor-foot"><span class="muted small">hint</span></div>'
		return { node, path, dirty: () => false }
	}
	w.confirmBox = async () => true
	let tab = { id: 't1', kind: 'skills', state: {} }
	w.activeTab = () => tab
	w.eval(source('diff.js'))
	const view = w.eval(`(() => {${source('skills.js')}\nreturn { refresh, select, STATE_LABEL } })()`)
	/** Shows the Skills tab `t`, as tabs.js does. */
	const show = (t = tab) => {
		tab = t
		w.document.dispatchEvent(new w.CustomEvent('anim:tab', { detail: { tab } }))
	}
	return { w, view, calls, show, tab: () => tab }
}

/** One turn of the event loop. */
const settle = () => new Promise((r) => setTimeout(r, 0))
/** Every element matching `sel`. */
const $$ = (w, sel) => [...w.document.querySelectorAll(sel)]

test('skills tab : the list with its chips, the first skill in the editor, its update notice', async () => {
	const { w, show } = studio()
	show()
	await settle()
	await settle()
	const items = $$(w, '.skill-item')
	assert.deepEqual(
		items.map((b) => [b.dataset.skill, b.querySelector('.skill-chip').textContent]),
		[
			['motion-design', 'nouvelle version disponible'],
			['planifier-video', 'd’origine'],
		],
	)
	assert.equal(items[0].getAttribute('aria-current'), 'true')
	assert.equal(w.document.querySelector('.skills-body .editor').dataset.path, '.claude/skills/motion-design/SKILL.md')
	assert.match(w.document.querySelector('.editor-foot .muted').title, /environ 4 s après un enregistrement/)
	assert.deepEqual(
		$$(w, '.skills-file').map((b) => b.dataset.file),
		['SKILL.md', 'recipes.md'],
		'two files : the switch shows',
	)
	const notice = w.document.querySelector('.skills-notice')
	assert.equal(notice.hidden, false)
	assert.match(notice.textContent, /Nouvelle version de motion-design.*elle est gardée/)
	assert.deepEqual(
		[...notice.querySelectorAll('button')].map((b) => b.textContent),
		['Comparer', 'Prendre la nouvelle', 'Ignorer'],
	)
	assert.equal(
		w.document.querySelector('.skills-head button').hidden,
		false,
		'« Version d’origine » for an edited file',
	)
})

test('skills tab : Comparer shows the lines that change ; Prendre la nouvelle calls take and says where theirs went', async () => {
	const { w, show, calls, tab } = studio()
	show()
	await settle()
	await settle()
	w.document.querySelector('.skills-notice button').click()
	await settle()
	await settle()
	assert.ok(calls.includes('GET /api/skills/compare?path=motion-design%2FSKILL.md&with=new'), calls.join('\n'))
	const lines = $$(w, '.skills-diff-lines span').map((s) => `${s.className}|${s.textContent.trimEnd()}`)
	assert.deepEqual(lines, ['same|  a', 'del|- v1 + mine', 'add|+ v2', 'same|  b', 'add|+ c'])
	w.document.querySelector('.skills-diff-head button.primary').click()
	for (let i = 0; i < 6; i++) await settle()
	assert.ok(calls.includes('POST /api/skills/take?path=motion-design%2FSKILL.md&from=new'), calls.join('\n'))
	assert.match(w.document.querySelector('.skills-kept').textContent, /mise de côté : \.anim-studio\/old\//)
	assert.equal(w.document.querySelector('.skills-notice').hidden, true, 'nothing waits any more')
	assert.equal(w.document.querySelector('.skill-item .skill-chip').textContent, 'd’origine')
	assert.deepEqual(tab().state, {}, 'the first skill shown by default leaves the tab state alone')
})

test('skills tab : Ignorer calls ignore ; picking a skill opens its file and the tab remembers it', async () => {
	const { w, show, calls, tab } = studio()
	show()
	await settle()
	await settle()
	w.document.querySelectorAll('.skills-notice button')[2].click()
	await settle()
	assert.ok(calls.includes('POST /api/skills/ignore?path=motion-design%2FSKILL.md'))
	w.document.querySelector('[data-skill="planifier-video"]').click()
	await settle()
	assert.equal(w.document.querySelector('.skills-body .editor').dataset.path, '.claude/skills/planifier-video/SKILL.md')
	assert.deepEqual({ ...tab().state }, { skill: 'planifier-video', file: 'SKILL.md' })
	assert.equal(w.document.querySelector('.skills-head button').hidden, true, 'untouched : no « Version d’origine »')
	assert.equal(w.document.querySelector('.skills-files').hidden, true, 'one file : no switch')
})

test('skills tab : an action the server refuses says so above the file', async () => {
	const { w, show } = studio()
	show()
	await settle()
	await settle()
	const real = w.fetch
	w.fetch = async (url, init) =>
		url.startsWith('/api/skills/ignore')
			? { ok: false, status: 404, json: async () => ({ error: 'no-version', message: '' }) }
			: real(url, init)
	w.document.querySelectorAll('.skills-notice button')[2].click()
	await settle()
	await settle()
	assert.equal(w.document.querySelector('.skills-failed').textContent, 'Pas fait : no-version.')
})
