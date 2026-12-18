// Browser suite for Aperçu's step buttons and « Aller à » — no token needed.
// Each scenario asserts what the page SHOWS (the time and image text, the
// play button's paused state), with pictures wide 1440 light and dark, and
// narrow 400 light :
//   G1-STEP    ▶| clicked three times from image 1 : image 4, paused ;
//              Maj+clic : one second further.
//   G2-GOTO    46 typed in « image » + Entrée : image 46 (1.50 s), paused ;
//              12 typed then Échap : still 46 ; 1,5 typed in « s » from
//              elsewhere + Entrée : 1.50 s ; « abc » : refused, value back ;
//              the I key puts the cursor in « image ».
//   G3-BAR-400 the Aperçu toolbar at 400 px : two rows at most, nothing cut.
//
// Precondition : the stack built from the worktree track/goto (or main once
// merged) on localhost:26300 ; its work/ holds the sample animation exemple
// (2 s at 30 i/s : 60 images). « i/s de l'animation » left as the export's
// frame rate.
// Run (instance b of the agent browser) :
//   WORK=<the checkout>/work \
//   CDP_INSTANCE=b \
//   AGENT_BROWSER_ORIGINS="$(sed -n 's/^AGENT_BROWSER_ORIGINS=//p' /workspace/.devcontainer/.env)" \
//   node /opt/devcontainer/base/skills/visual-loop/scripts/e2e.mjs \
//     --suite test/browser/goto.mjs \
//     --proofs .tmp/proofs/goto
//
// WORK : the stack's work/ folder (default the main checkout's) — read only,
// to check the sample is there. BASE overrides the page's origin (default
// http://localhost:26300). It starts from no saved tabs ; every wait prints
// what it waits for and fails within its timeout.

import { WORK } from './env.mjs'
import { existsSync } from 'node:fs'
import { join } from 'node:path'

const BASE = process.env.BASE || 'http://localhost:26300'
const NAME = 'exemple'

export const meta = {
	url: `${BASE}/`,
	login: false,
	ready:
		"document.getElementById('link-state')?.dataset.up === 'true' && document.querySelectorAll('#gallery-list .anim-card').length > 0",
	player: {},
	health: async ({ js }) => {
		if (!existsSync(join(WORK, 'animations', NAME, 'index.html')))
			throw new Error(`WORK=${WORK} has no animations/${NAME} : point WORK at the stack's work/ folder`)
		if (!(await js("return !!document.getElementById('preview-n') && !!document.getElementById('preview-next')")))
			throw new Error(
				'this stack does not run the goto build (no #preview-n / #preview-next) : rebuild it from track/goto',
			)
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
	// Input.dispatchMouseEvent modifiers : 8 = Shift.
	/** A real click (Input events) ; `shift` : Maj+clic. */
	const press = async (sel, shift = false) => {
		const { x, y } = await centre(sel)
		const modifiers = shift ? 8 : 0
		await mouse('mousePressed', x, y, { button: 'left', clickCount: 1, modifiers })
		await mouse('mouseReleased', x, y, { button: 'left', clickCount: 1, modifiers })
		await pause(250)
	}
	const VK = { Enter: 13, Escape: 27 }
	/** A real key (Input events) to whatever has the focus. */
	const key = async (k, { code = k, text } = {}) => {
		const vk = VK[k] || k.toUpperCase().charCodeAt(0)
		await conn.send(
			'Input.dispatchKeyEvent',
			{ type: text ? 'keyDown' : 'rawKeyDown', key: k, code, windowsVirtualKeyCode: vk, text },
			sid,
		)
		await conn.send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk }, sid)
		await pause(250)
	}
	/** A real click on a field, then `text` typed (it replaces the selected value), then `end` pressed. */
	const typeIn = async (sel, text, end = 'Enter') => {
		await press(sel)
		const focused = await js('return document.activeElement?.id')
		if (`#${focused}` !== sel) throw new Error(`a click on ${sel} left the focus on #${focused}`)
		await conn.send('Input.insertText', { text }, sid)
		await pause(150)
		await key(end)
	}
	const shown = () =>
		js(
			"const p = document.getElementById('preview-play'); return { time: document.getElementById('preview-time').textContent, image: document.getElementById('preview-image').textContent, paused: p.dataset.paused, label: p.getAttribute('aria-label') }",
		)
	/** What the bar shows must be `want` (time, image) and paused. */
	const expect = async (what, want) => {
		await wait(
			`${what} : « ${want.time} » « ${want.image} »`,
			`document.getElementById('preview-time').textContent === ${JSON.stringify(want.time)} && document.getElementById('preview-image').textContent === ${JSON.stringify(want.image)}`,
			5000,
		)
		const s = await shown()
		if (s.paused !== 'true' || s.label !== 'Lecture') throw new Error(`${what} : not shown paused ${JSON.stringify(s)}`)
		say(`${what} : ${s.time} · ${s.image} · paused`)
		return s
	}
	const closeDialogs = () => js("for (const d of document.querySelectorAll('dialog[open]')) d.close(); return true")
	const fresh = async () => {
		say(`fresh start on /animation/${NAME} : no saved tabs, no steps, beside the chat`)
		await js(
			"const clear = () => { localStorage.removeItem('anim-studio.tabs'); sessionStorage.removeItem('anim-studio.steps'); localStorage.removeItem('anim-studio.panelMode') }; clear(); addEventListener('pagehide', clear); return true",
		)
		await conn.send('Page.navigate', { url: `${BASE}/animation/${NAME}` }, sid)
		await pause(600)
		await wait('the page loaded and connected', meta.ready, 30_000)
		// With no token, Paramètres › Token opens as a modal once /api/token answers : it would eat the clicks.
		say('1.5 s for the token check to answer (its modal, if it opens)')
		await pause(1500)
		await closeDialogs()
		if (await js("return document.getElementById('app').dataset.panel === 'wide'"))
			await js("document.getElementById('panel-wide').click(); return true")
		await wait(
			`${NAME} running (/ 2.00 s)`,
			"/ s \\/ 2\\.00 s$/.test(document.getElementById('preview-time').textContent) && !document.getElementById('preview-next').disabled",
			20_000,
		)
	}
	/** The toolbar's rows : visible children grouped by their vertical middle (12 px apart = a new row ; a text span and a button on one row differ by a few px), and whether one sticks out. */
	const rows = () =>
		js(
			"const bar = document.querySelector('.preview-bar'), b = bar.getBoundingClientRect(); const kids = [...bar.children].filter(e => e.getClientRects().length && getComputedStyle(e).display !== 'none'); const tops = kids.map(e => e.getBoundingClientRect()).map(r => r.top + r.height / 2).sort((x, y) => x - y).filter((m, i, a) => i === 0 || m - a[i - 1] > 12); const out = kids.filter(e => { const r = e.getBoundingClientRect(); return r.right > b.right + 1 || r.left < b.left - 1 }).map(e => e.id || e.className); return { rows: tops.length, out, width: Math.round(b.width) }",
		)
	/** Wide light, wide dark, narrow light. */
	const shoot3 = async (name) => {
		for (const [w, h, size, dark] of [
			[1440, 900, 'wide', false],
			[1440, 900, 'wide', true],
			[400, 800, 'narrow', false],
		]) {
			await view(w, h, dark)
			await pause(300)
			await shot(`${size}-${dark ? 'dark' : 'light'}-${name}`)
		}
		await view(1440, 900, false)
	}

	await view(1440, 900, false)

	await scenario('G1-STEP', async () => {
		await fresh()
		// From image 1 : 0 typed in « s ».
		await typeIn('#preview-at', '0')
		await expect('0 + Entrée', { time: '0.00 s / 2.00 s', image: 'image 1 / 60' })
		for (let i = 0; i < 3; i++) await press('#preview-next')
		await expect('▶| × 3', { time: '0.10 s / 2.00 s', image: 'image 4 / 60' })
		await press('#preview-next', true)
		await expect('Maj+clic ▶|', { time: '1.10 s / 2.00 s', image: 'image 34 / 60' })
		await press('#preview-prev')
		await expect('|◀', { time: '1.07 s / 2.00 s', image: 'image 33 / 60' })
		await shoot3('step')
		return 'image 1 → 4 (three clicks) → 34 (Maj+clic) → 33 (|◀), paused each time'
	})

	await scenario('G2-GOTO', async () => {
		await fresh()
		// While it plays the fields are read-only : a click pauses it.
		await typeIn('#preview-n', '46')
		await expect('46 + Entrée', { time: '1.50 s / 2.00 s', image: 'image 46 / 60' })
		if ((await js('return document.activeElement?.id')) !== 'preview-stage')
			throw new Error('after Entrée the stage should have the focus')
		await typeIn('#preview-n', '12', 'Escape')
		await expect('12 then Échap', { time: '1.50 s / 2.00 s', image: 'image 46 / 60' })
		await press('#preview-prev', true)
		await expect('Maj+clic |◀', { time: '0.50 s / 2.00 s', image: 'image 16 / 60' })
		await typeIn('#preview-at', '1,5')
		await expect('1,5 + Entrée', { time: '1.50 s / 2.00 s', image: 'image 46 / 60' })
		await shoot3('goto')
		await typeIn('#preview-at', 'abc')
		const refused = await js(
			"const e = document.getElementById('preview-at'); return { cls: e.classList.contains('refused'), text: e.textContent, colour: getComputedStyle(e).color, focus: document.activeElement === e }",
		)
		say(`« abc » : ${JSON.stringify(refused)}`)
		if (!refused.cls || refused.text !== '1.50' || !refused.focus)
			throw new Error(`« abc » not refused as shown : ${JSON.stringify(refused)}`)
		await shot('wide-light-refused')
		await key('Escape')
		// The « Aller à une image » key (I by default) from the stage.
		await js("document.getElementById('preview-stage').focus(); return true")
		await key('i', { code: 'KeyI', text: 'i' })
		const focus = await js('const e = document.activeElement; return { id: e?.id, text: e?.textContent }')
		if (focus.id !== 'preview-n' || focus.text !== '46')
			throw new Error(`I : the focus is on ${JSON.stringify(focus)}, want #preview-n holding 46 (no « i » typed)`)
		await shot('wide-light-key-i')
		await key('Escape')
		return `46 → image 46 · 1.50 s ; Échap kept it ; 1,5 from 0.50 s → 1.50 s ; « abc » refused (${refused.colour}) ; I → image field`
	})

	await scenario('G3-BAR-400', async () => {
		await fresh()
		await typeIn('#preview-n', '46')
		await expect('46 + Entrée', { time: '1.50 s / 2.00 s', image: 'image 46 / 60' })
		const out = {}
		for (const [w, label] of [
			[400, 'narrow'],
			[1440, 'wide'],
		]) {
			await view(w, w === 400 ? 800 : 900, false)
			await pause(300)
			out[label] = await rows()
			say(`${label} : ${JSON.stringify(out[label])}`)
			await shot(`${label}-light-bar`)
		}
		if (out.narrow.rows > 2 || out.narrow.out.length)
			throw new Error(`the toolbar at 400 px : ${JSON.stringify(out.narrow)} — want two rows at most, nothing out`)
		return `400 px : ${out.narrow.rows} rows over ${out.narrow.width} px ; 1440 beside the chat : ${out.wide.rows} rows over ${out.wide.width} px`
	})
}
