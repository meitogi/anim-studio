// The studio page in jsdom for the session gate : the real index.html with
// app.js, activity.js, drafts.js and gate.js, the WebSocket faked (what the
// page sends is recorded), every server message through app.js's receive().

import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import { markdown, parseMessage } from '../../web/messages.js'

const web = new URL('../../web/', import.meta.url)
const windows = []

/** Closes every page opened (call it in `after`). */
export function closePages() {
	for (const w of windows) w.close()
	windows.length = 0
}

/** A web/ file's source, its imports and exports stripped, to eval in the page. */
const source = (file) =>
	readFileSync(new URL(file, web), 'utf8')
		.replace(/^import\b[^'"]*['"][^'"]*['"]/gm, '')
		.replace(/^export /gm, '')

/**
 * A page ; `stored` : localStorage items to start with (a reload : the last page's).
 * @param {{ stored?: Record<string, string> }} [options]
 */
export function page({ stored = {} } = {}) {
	const dom = new JSDOM(readFileSync(new URL('index.html', web), 'utf8'), {
		url: 'http://127.0.0.1:26300/',
		runScripts: 'outside-only',
	})
	const w = dom.window
	windows.push(w)
	for (const k in stored) w.localStorage.setItem(k, stored[k])
	const sent = []
	const copied = []
	w.fetch = () => new Promise(() => {})
	w.WebSocket = class {
		static OPEN = 1
		readyState = 1
		/** Records what the page sends. */
		send(text) {
			sent.push(JSON.parse(text))
		}
		/** The socket's events : none in these tests. */
		addEventListener() {}
	}
	Object.defineProperty(w.navigator, 'clipboard', {
		configurable: true,
		value: { writeText: async (text) => copied.push(text) },
	})
	w.parseMessage = parseMessage
	w.markdown = markdown
	w.resultCard = () => w.document.createElement('div')
	w.confirmBox = async () => true
	// projects.js's rail : not under test here.
	w.setCurrent = w.setSessions = w.setStatus = w.refreshProjects = () => {}
	// Each module in its own scope, as in the page ; what another imports is handed out on window.
	w.eval(`(() => { ${source('gate-rule.js')}\n${source('activity.js')} })()`)
	w.eval(source('copy.js'))
	w.eval(`${source('app.js')}\n;window.receive = receive`)
	Object.assign(w, w.eval(`(() => { ${source('drafts.js')}\nreturn { draftOf, readDrafts } })()`))
	w.eval(`(() => { ${source('gate-rule.js')}\n${source('gate.js')} })()`)
	/** The element of id `id`. */
	const $ = (id) => w.document.getElementById(id)
	const helps = []
	w.document.addEventListener('anim:help', (e) => helps.push(e.detail))
	/** The rail's list, as app.js hands it out after /api/sessions. */
	const rail = (list) => w.document.dispatchEvent(new w.CustomEvent('anim:sessions', { detail: list }))
	/** Types `text` in the box, as a person does. */
	const type = (text) => {
		$('prompt').value = text
		$('prompt').dispatchEvent(new w.Event('input'))
	}
	/** The gate's button whose text starts with `label`. */
	const button = (label) => [...$('gate').querySelectorAll('button')].find((b) => b.textContent.startsWith(label))
	return { w, $, receive: w.receive, sent, copied, helps, rail, type, button }
}

/** Two session ids. */
export const A = '11111111-1111-4111-8111-111111111111'
export const B = '22222222-2222-4222-8222-222222222222'

/** Session `id` shown, idle, as the server answers a resume. */
export function show(receive, id, messages = []) {
	receive({ type: 'history', sessionId: id, messages, streaming: '', running: false })
	receive({ type: 'state', busy: false, sessionId: id, project: null, pending: [] })
}

/**
 * A new empty session shown, as the server answers « new » ; with `compose`,
 * as it answers a recap or a handoff : that text for the box, unsent.
 */
export function fresh(receive, compose) {
	receive({ type: 'reset' })
	receive({ type: 'state', busy: false, sessionId: null, project: null, pending: [] })
	if (compose !== undefined) receive({ type: 'compose', text: compose })
}
