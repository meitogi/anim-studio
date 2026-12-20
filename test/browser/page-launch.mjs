// live-pages P5's browser walk, no token needed : a page lists the animations and its
// « Lancer » (a real mouse click inside the page frame) calls startSession(prompt) :
// a new session, the prompt in the box, nothing sent, Claude not running. L2 does it again from a
// session with an id (opened in the rail) : the prompt must outlast the server's `reset` (drafts.js).
// The page is work/pages/lanceur/index.html (written for this check, like the one Claude wrote in P5).
//   CDP_INSTANCE=b AGENT_BROWSER_ORIGINS=… node …/e2e.mjs --suite suites/page-launch.mjs --proofs proofs/page-launch

import { STUDIO } from './env.mjs'

const PAGE = STUDIO
export const meta = {
	url: `${PAGE}/page/lanceur`,
	login: false,
	ready: "document.getElementById('link-state')?.dataset.up === 'true'",
	player: {},
}

export default async (ctx) => {
	const { js, scenario, shot, conn, sid } = ctx
	/** Waits `ms`. */
	const pause = (ms) => new Promise((r) => setTimeout(r, ms))
	/** Waits until `expr` is true in the page, `label` printed. */
	const wait = (label, expr, ms = 30_000) => {
		console.log(`   … waiting : ${label}`)
		return ctx.until(label, expr, ms)
	}
	/** A `w`×`h` window, dark or light. */
	const view = async (w, h, dark) => {
		await conn.send(
			'Emulation.setDeviceMetricsOverride',
			{ width: w, height: h, deviceScaleFactor: 1, mobile: false },
			sid,
		)
		await conn.send(
			'Emulation.setEmulatedMedia',
			{ features: [{ name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }] },
			sid,
		)
		await pause(400)
	}
	await view(1440, 900, false)
	if (await js("return document.getElementById('settings').open"))
		await js("document.getElementById('token-later').click(); return true")

	const frame = 'document.querySelector(\'iframe.page-frame[data-page="lanceur"]\')'
	/** A real mouse click on the page's « Lancer », inside its frame. */
	const lancer = async () => {
		const r = await js(`const r = ${frame}.getBoundingClientRect(); return [r.left, r.top]`)
		const x = r[0] + 16 + 110,
			y = r[1] + 12 + 20
		for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased'])
			await conn.send(
				'Input.dispatchMouseEvent',
				{ type, x, y, button: 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount: 1 },
				sid,
			)
	}

	await scenario('L1-LANCER', async () => {
		await wait('the page tab', `!!${frame} && ${frame}.getClientRects().length > 0`)
		await pause(2500) // the page lists the animations through the bridge
		await shot('wide-light-page')
		const before = await js(
			"return [document.querySelectorAll('#messages .msg.user').length, document.getElementById('prompt').value]",
		)
		await lancer()
		await wait(
			'the prompt in the box',
			"document.getElementById('prompt').value.startsWith('Décris en une phrase')",
			15_000,
		)
		await pause(800)
		const after = await js(
			"return [document.getElementById('prompt').value, document.querySelectorAll('#messages .msg.user').length, document.getElementById('stop').hidden, document.activeElement?.id]",
		)
		await shot('wide-light-after-lancer')
		await view(1440, 900, true)
		await shot('wide-dark-after-lancer')
		await view(1440, 900, false)
		if (after[1] !== 0 || after[2] !== true) throw new Error(`sent or running : ${JSON.stringify(after)}`)
		return `before ${JSON.stringify(before)} → prompt « ${after[0]} », 0 message sent, Stop hidden (Claude not running), focus on #${after[3]}`
	})

	await scenario('L2-LANCER-FROM-SESSION', async () => {
		// L1's prompt, in a new session, would follow into the session opened : the box emptied first.
		await js(
			"const p = document.getElementById('prompt'); p.value = ''; p.dispatchEvent(new Event('input')); return true",
		)
		if (!(await js("return !!document.querySelector('#session-list .session-open')")))
			throw new Error('no session in the rail : this check needs one with an id')
		await js("document.querySelector('#session-list .session-open').click(); return true")
		await wait(
			'a session with an id shown',
			'!!document.querySelector(\'#session-list .session-open[aria-current="true"]\')',
		)
		await pause(1500)
		const shown = await js(
			'return document.querySelector(\'#session-list .session-open[aria-current="true"]\').dataset.id',
		)
		const draft = await js("return document.getElementById('prompt').value")
		await lancer()
		await wait('a new session shown', '!document.querySelector(\'#session-list .session-open[aria-current="true"]\')')
		await wait(
			'the prompt in the box',
			"document.getElementById('prompt').value.startsWith('Décris en une phrase')",
			15_000,
		)
		await pause(1500) // the server's reset has long arrived : the box must not have been emptied since
		const after = await js(
			"return [document.getElementById('prompt').value, document.querySelectorAll('#messages .msg.user').length, document.activeElement?.id]",
		)
		await shot('wide-light-after-lancer-from-session')
		if (!after[0].startsWith('Décris en une phrase'))
			throw new Error(`the box lost the prompt : ${JSON.stringify(after[0])}`)
		if (draft && after[0].includes(draft))
			throw new Error(`the old session's draft came along : ${JSON.stringify(after[0])}`)
		if (after[1] !== 0) throw new Error(`sent : ${JSON.stringify(after)}`)
		return `from ${shown.slice(0, 8)} (draft ${JSON.stringify(draft)}) → 1.5 s after the new session, prompt « ${after[0]} », 0 message sent, focus on #${after[2]}`
	})
}
