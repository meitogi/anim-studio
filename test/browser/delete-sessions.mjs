// Browser suite for deleting sessions — no token needed :
//   D1-ONE      a session's « ⋯ » › « Supprimer… » : the confirm says
//               « définitif » ; OK : the row and its files are gone, the
//               other sessions stay.
//   D2-SELECT   « Sélectionner » : a box per row, Échap leaves ; a box then
//               Maj+clic ticks three, the bar says « 3 sélectionnées » ; its
//               « Supprimer » asks with the count and the titles ; OK : the
//               three rows and their files are gone.
//   D3-PROJECT  a project's « Supprimer… » with « Supprimer aussi ses 2
//               sessions » ticked : the group, its two sessions and their
//               files are gone.
// Pictures wide 1440 light + dark and narrow 400 light (the rail's drawer
// open) of the selection, and of each confirm.
//
// Precondition : the stack (compose project anim-studio) built from the
// worktree track/delete (or main once merged) on localhost:26300 (forwarder
// up) ; CLAUDE_DIR is that stack's claude/ folder (the host side of
// /home/node/.claude) — the suite WRITES throw-away sessions there (copies
// of the newest real transcript under new uuids, titled « Jetable n ») and
// checks they are deleted ; it never touches another session.
// Run (instance b of the agent browser) :
//   CLAUDE_DIR=<the checkout>/claude \
//   CDP_INSTANCE=b \
//   AGENT_BROWSER_ORIGINS="$(sed -n 's/^AGENT_BROWSER_ORIGINS=//p' /workspace/.devcontainer/.env)" \
//   node /opt/devcontainer/base/skills/visual-loop/scripts/e2e.mjs \
//     --suite test/browser/delete-sessions.mjs \
//     --proofs .tmp/proofs/delete-sessions
//
// BASE overrides the page's origin (default http://localhost:26300). Every
// wait prints what it waits for and fails within its timeout. A throw-away
// session a failed run leaves behind is named « Jetable n » in the rail.

import { CLAUDE_DIR } from './env.mjs'
import { existsSync, readdirSync, readFileSync, statSync, utimesSync, writeFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { join } from 'node:path'

const BASE = process.env.BASE || 'http://localhost:26300'
const DIR = join(CLAUDE_DIR, 'projects', '-work')
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jsonl$/

/** The newest real transcript : the model the throw-away ones are copied from. */
function model() {
	let best = null
	for (const name of readdirSync(DIR)) {
		if (!UUID.test(name)) continue
		const m = statSync(join(DIR, name)).mtimeMs
		if (!best || m > best.m) best = { name, m }
	}
	if (!best) throw new Error(`${DIR} holds no session transcript to copy : run one session in the page first`)
	return best.name.slice(0, -'.jsonl'.length)
}

/** `n` throw-away sessions « Jetable <from+i> », newest first in the rail order given (ids returned in that order). */
function seed(n, from) {
	const source = model()
	const text = readFileSync(join(DIR, `${source}.jsonl`), 'utf8')
	const ids = []
	const now = Date.now() / 1000
	for (let i = 0; i < n; i++) {
		const id = randomUUID()
		const title = `Jetable ${from + i}`
		const body = `${text.split(source).join(id).replace(/\n?$/, '\n')}${JSON.stringify({ type: 'custom-title', customTitle: title, sessionId: id })}\n`
		const file = join(DIR, `${id}.jsonl`)
		writeFileSync(file, body, { mode: 0o644 })
		// Newest first : the first one at the top of its group.
		utimesSync(file, now - i, now - i)
		ids.push(id)
	}
	return ids
}

/** D1's second session, deleted by D2's selection. */
let leftover = null

const gone = (id) => !existsSync(join(DIR, `${id}.jsonl`)) && !existsSync(join(DIR, id))

export const meta = {
	url: `${BASE}/`,
	login: false,
	ready:
		"document.getElementById('link-state')?.dataset.up === 'true' && document.querySelectorAll('#session-list .session-open').length > 0",
	player: {},
	health: async ({ js }) => {
		if (!existsSync(DIR))
			throw new Error(`CLAUDE_DIR=${CLAUDE_DIR} has no projects/-work : point CLAUDE_DIR at the stack's claude/ folder`)
		model()
		if (!(await js("return !!document.getElementById('rail-select')")))
			throw new Error('this stack does not run the delete build (no #rail-select) : rebuild it from track/delete')
	},
}

export default async (ctx) => {
	const { js, scenario, shot, conn, sid } = ctx
	const say = (text) => console.log(`   … ${text}`)
	const wait = (label, expression, ms = 15_000) => {
		say(label)
		return ctx.until(label, expression, ms)
	}
	const pause = (ms) => new Promise((r) => setTimeout(r, ms))
	const view = async (width, height, dark) => {
		await conn.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }, sid)
		await conn.send(
			'Emulation.setEmulatedMedia',
			{ features: [{ name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }] },
			sid,
		)
		await pause(400)
	}
	const mouse = (type, x, y, extra = {}) =>
		conn.send('Input.dispatchMouseEvent', { type, x, y, button: 'none', ...extra }, sid)
	const centre = (sel) =>
		js(
			`const e = [...document.querySelectorAll(${JSON.stringify(sel)})].find(e => e.getClientRects().length); if (!e) throw new Error('no ' + ${JSON.stringify(sel)}); e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }`,
		)
	/** A real click (Input events) ; `shift` : Maj held. */
	const press = async (sel, shift = false) => {
		const { x, y } = await centre(sel)
		const modifiers = shift ? 8 : 0
		await mouse('mouseMoved', x, y, { modifiers })
		await mouse('mousePressed', x, y, { button: 'left', clickCount: 1, modifiers })
		await mouse('mouseReleased', x, y, { button: 'left', clickCount: 1, modifiers })
		await pause(250)
	}
	const escape = async () => {
		await conn.send(
			'Input.dispatchKeyEvent',
			{ type: 'rawKeyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 },
			sid,
		)
		await conn.send(
			'Input.dispatchKeyEvent',
			{ type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 },
			sid,
		)
		await pause(250)
	}
	const row = (id) => `#session-list .session-open[data-id="${id}"]`
	const rowShown = (id) => `!!document.querySelector(${JSON.stringify(row(id))})`
	const menuItem = (text) =>
		`[...document.querySelectorAll('.proj-menu button')].find(b => b.textContent === ${JSON.stringify(text)})`
	const pressMenu = async (text) => {
		await wait(`the menu item « ${text} »`, `!!${menuItem(text)}`)
		await js(`${menuItem(text)}.setAttribute('data-suite', 'item'); return true`)
		await press('.proj-menu button[data-suite="item"]')
	}
	const dialogText = () =>
		js(
			"const d = document.querySelector('dialog[open]'); return d ? { title: d.querySelector('h2')?.textContent, detail: d.querySelector('p')?.textContent, check: d.querySelector('.confirm-check')?.textContent.trim() || null } : null",
		)
	const fresh = async () => {
		say('fresh start : no folded project, no saved tabs, beside the chat')
		await js(
			"localStorage.removeItem('anim-studio.projectsFolded'); localStorage.removeItem('anim-studio.tabs'); return true",
		)
		await conn.send('Page.navigate', { url: `${BASE}/` }, sid)
		await pause(600)
		await wait('the page loaded and connected', meta.ready, 30_000)
		say('1.5 s for the token check to answer (its modal, if it opens)')
		await pause(1500)
		await js("for (const d of document.querySelectorAll('dialog[open]')) d.close(); return true")
	}
	/** Wide light, wide dark, narrow light (the rail's drawer opened first) ; `again` puts the state back after a resize. */
	const shoot3 = async (name, again = async () => {}) => {
		for (const [w, h, size, dark] of [
			[1440, 900, 'wide', false],
			[1440, 900, 'wide', true],
			[400, 800, 'narrow', false],
		]) {
			await view(w, h, dark)
			if (size === 'narrow' && (await js("return document.getElementById('app').dataset.railDrawer !== 'open'"))) {
				await js("document.getElementById('rail-open').click(); return true")
				await pause(300)
			}
			await again(size === 'narrow')
			await pause(300)
			await shot(`${size}-${dark ? 'dark' : 'light'}-${name}`)
		}
		await view(1440, 900, false)
	}

	await view(1440, 900, false)

	await scenario('D1-ONE', async () => {
		const [one, other] = seed(2, 1)
		await fresh()
		await wait('« Jetable 1 » and « Jetable 2 » in the rail', `${rowShown(one)} && ${rowShown(other)}`)
		await js(
			`document.querySelector(${JSON.stringify(row(one))}).closest('.session').querySelector('.session-move').setAttribute('data-suite', 'more'); return true`,
		)
		await press('.session-move[data-suite="more"]')
		await pressMenu('Supprimer…')
		const asked = await dialogText()
		if (asked?.title !== 'Supprimer la session « Jetable 1 » ?' || !/définitif/.test(asked.detail || ''))
			throw new Error(`the confirm reads ${JSON.stringify(asked)}`)
		await shoot3('one-confirm')
		await press('dialog[open] button.danger')
		await wait('« Jetable 1 » gone from the rail', `!${rowShown(one)}`)
		if (!gone(one)) throw new Error(`${one}.jsonl (or its folder) is still in ${DIR}`)
		if (gone(other) || !(await js(`return ${rowShown(other)}`))) throw new Error('« Jetable 2 » went too')
		await shot('wide-light-one-done')
		// « Jetable 2 » is D2's : deleted there by selection.
		leftover = other
	})

	await scenario('D2-SELECT', async () => {
		const ids = seed(3, 3)
		await fresh()
		await wait('« Jetable 3 », « 4 », « 5 » in the rail', ids.map(rowShown).join(' && '))
		await press('#rail-select')
		await wait(
			'the boxes and the bar',
			"document.querySelectorAll('#session-list .session-check').length > 0 && !document.getElementById('select-bar').hidden",
		)
		await press(`.session-check[data-id="${ids[0]}"]`)
		await escape()
		await wait(
			'Échap : out of selection mode',
			"document.getElementById('select-bar').hidden && !document.querySelector('#session-list .session-check')",
		)
		await press('#rail-select')
		// The rail shows them newest first : 3, 4, 5 one under the other ; a box, then Maj+clic on the third.
		await press(`.session-check[data-id="${ids[0]}"]`)
		await press(`.session-check[data-id="${ids[2]}"]`, true)
		await wait('« 3 sélectionnées »', "document.getElementById('select-count').textContent === '3 sélectionnées'")
		const ticked = await js(
			`return ${JSON.stringify(ids)}.map(id => document.querySelector('.session-check[data-id="' + id + '"]').checked)`,
		)
		if (ticked.join() !== 'true,true,true') throw new Error(`Maj+clic ticked ${ticked}`)
		if (leftover) await press(`.session-check[data-id="${leftover}"]`)
		const n = leftover ? 4 : 3
		await wait(`« ${n} sélectionnées »`, `document.getElementById('select-count').textContent === '${n} sélectionnées'`)
		await shoot3('selection')
		await press('#select-delete')
		const asked = await dialogText()
		if (
			asked?.title !== `Supprimer ${n} sessions ?` ||
			!/définitif/.test(asked.detail || '') ||
			!/« Jetable 3 »/.test(asked.detail)
		)
			throw new Error(`the confirm reads ${JSON.stringify(asked)}`)
		await shoot3('selection-confirm', async (narrow) => {
			if (narrow && !(await js("return !!document.querySelector('dialog[open]')"))) await press('#select-delete')
		})
		await press('dialog[open] button.danger')
		const all = leftover ? [...ids, leftover] : ids
		await wait(
			'the ticked rows gone, selection mode over',
			`${all.map((id) => `!${rowShown(id)}`).join(' && ')} && document.getElementById('select-bar').hidden`,
		)
		for (const id of all) if (!gone(id)) throw new Error(`${id} still has files in ${DIR}`)
		await shot('wide-light-selection-done')
	})

	await scenario('D3-PROJECT', async () => {
		const ids = seed(2, 6)
		await fresh()
		await wait('« Jetable 6 » and « 7 » in the rail', ids.map(rowShown).join(' && '))
		say("a project « Jetable projet » holding them (through the page's API)")
		const nom = await js(
			`const h = { 'content-type': 'application/json' }; const p = await (await fetch('/api/projects', { method: 'POST', headers: h, body: JSON.stringify({ title: 'Jetable projet' }) })).json(); for (const id of ${JSON.stringify(ids)}) await fetch('/api/projects/' + p.nom + '/sessions/' + id, { method: 'PUT' }); await (await import('/projects.js')).refreshProjects(); return p.nom`,
		)
		await wait(
			'the group with its two sessions',
			`document.querySelectorAll('#session-list li.project[data-nom="${nom}"] .session-open').length === 2`,
		)
		await press(`li.project[data-nom="${nom}"] .project-more`)
		await pressMenu('Supprimer…')
		const asked = await dialogText()
		if (asked?.check !== 'Supprimer aussi ses 2 sessions (historique effacé)' || !/définitif/.test(asked.detail || ''))
			throw new Error(`the confirm reads ${JSON.stringify(asked)}`)
		if (await js("return document.querySelector('dialog[open] .confirm-check input').checked"))
			throw new Error('the box is ticked by default')
		await press('dialog[open] .confirm-check input')
		await shoot3('project-confirm', async (narrow) => {
			if (narrow && !(await js("return !!document.querySelector('dialog[open]')")))
				throw new Error('the confirm closed on resize')
		})
		await press('dialog[open] button.danger')
		await wait(
			'the group and its sessions gone',
			`!document.querySelector('#session-list li.project[data-nom="${nom}"]') && ${ids.map((id) => `!${rowShown(id)}`).join(' && ')}`,
		)
		for (const id of ids) if (!gone(id)) throw new Error(`${id} still has files in ${DIR}`)
		const left = await js(
			`return (await (await fetch('/api/projects')).json()).some(p => p.nom === ${JSON.stringify(nom)})`,
		)
		if (left) throw new Error(`the project ${nom} is still listed`)
		await shot('wide-light-project-done')
	})
}
