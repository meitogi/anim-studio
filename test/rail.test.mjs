// The folded sessions rail, run by the page's own app.js in jsdom : every
// session gets two letters that tell it apart from the others (« Crée … » and
// « Crée l'animation … » were both « C »), the full title in its tooltip.

import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import { markdown, parseMessage } from '../web/messages.js'

const web = new URL('../web/', import.meta.url)
const windows = []
after(() => {
	for (const w of windows) w.close()
})

const TITLES = ['Crée animations/essai-confetti/ : 3 s de confettis', 'Crée l\'animation de la séquence S01', '/planifier-video Planifie une vidéo', 'Quel est le mot de contrôle', 'Quelle phrase exacte', 'Crée encore', 'Crée encore une', 'Ok', '']

test('rail : two letters per session, never the same twice, the title as tooltip', async () => {
	const dom = new JSDOM(readFileSync(new URL('index.html', web), 'utf8'), { url: 'http://127.0.0.1:26300/', runScripts: 'outside-only' })
	const w = dom.window
	windows.push(w)
	const sessions = TITLES.map((title, i) => ({ id: `s${i}`, title, lastModified: 1_765_000_000_000 }))
	// No project : the flat list.
	w.fetch = path => (path === '/api/sessions' ? Promise.resolve({ ok: true, json: async () => sessions }) : path === '/api/projects' ? Promise.resolve({ ok: true, json: async () => [] }) : new Promise(() => {}))
	w.WebSocket = class {
		static OPEN = 1
		readyState = 0
		addEventListener() {}
	}
	w.parseMessage = parseMessage
	w.markdown = markdown
	w.resultCard = () => w.document.createElement('div')
	const source = file => readFileSync(new URL(file, web), 'utf8').replace(/^import .*$/gm, '').replace(/^export /gm, '')
	// projects.js draws the rail ; app.js hands it the sessions.
	Object.assign(w, w.eval(`(() => {${source('projects.js')}\nreturn { setSessions, setCurrent, refreshProjects } })()`))
	for (const file of ['copy.js', 'app.js']) w.eval(source(file))
	await new Promise(r => setTimeout(r, 10))
	const buttons = [...w.document.querySelectorAll('#session-list .session-open')]
	const labels = buttons.map(b => b.querySelector('.initial').textContent)
	assert.deepEqual(labels, ['CA', 'CL', 'PV', 'QE', 'QP', 'CE', 'C2', 'OK', 'ST'])
	assert.equal(new Set(labels).size, labels.length)
	assert.equal(buttons[1].title, TITLES[1])
	assert.equal(buttons[8].title, 'Sans titre')
})
