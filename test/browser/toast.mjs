// The end of an export in the page (no token needed) : the toast, the fps
// default showing the animation's rate, the notifications switch on by default.
//
//   CDP_INSTANCE=b WORK=<the checkout>/work \
//   AGENT_BROWSER_ORIGINS="$(sed -n 's/^AGENT_BROWSER_ORIGINS=//p' /workspace/.devcontainer/.env)" \
//   node /opt/devcontainer/base/skills/visual-loop/scripts/e2e.mjs \
//     --suite test/browser/toast.mjs --proofs .tmp/proofs/toast
//
// T1  « exemple » open in Aperçu : the fps select reads « 30 i/s (animation) »
// T2  WebM export (MP4 has no H.264 in browser b) : a toast « Export terminé : exemple.webm »,
//     wide 1440 + narrow 400, light + dark ; a second export of the same is saved as exemple-2.webm
// T3  « Voir dans Exports » opens the popover, the toast goes ; the switch reads on

import { WORK } from './env.mjs'
import { readdirSync, rmSync } from 'node:fs'

const PAGE = process.env.URL || 'http://localhost:26300'

export const meta = {
	url: `${PAGE}/`,
	login: false,
	ready: "document.getElementById('link-state')?.dataset.up === 'true'",
	player: {},
}

export default async (ctx) => {
	const { js, scenario, shot, conn, sid } = ctx
	const pause = (ms) => new Promise((r) => setTimeout(r, ms))
	const wait = (label, expr, ms = 60_000) => {
		console.log(`   … waiting : ${label}`)
		return ctx.until(label, expr, ms)
	}
	const view = async (width, height, dark) => {
		await conn.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }, sid)
		await conn.send(
			'Emulation.setEmulatedMedia',
			{ features: [{ name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }] },
			sid,
		)
		await pause(400)
	}
	const exported = () =>
		readdirSync(`${WORK}/exports`, { withFileTypes: true })
			.filter((d) => d.isFile() && d.name.startsWith('exemple') && d.name.endsWith('.webm'))
			.map((d) => d.name)
	for (const f of (() => {
		try {
			return exported()
		} catch {
			return []
		}
	})())
		rmSync(`${WORK}/exports/${f}`)

	await view(1440, 900, false)
	// The token window opens as a modal on a fresh load without a token.
	if (await js("return document.getElementById('settings').open"))
		await js("document.getElementById('token-later').click(); return true")
	const exportOnce = async () => {
		await js(
			"const s = document.getElementById('export-format'); s.value = 'webm'; s.dispatchEvent(new Event('change')); document.getElementById('export-blur').value = ''; document.getElementById('export-start').click(); return true",
		)
		await wait('a toast', "!!document.querySelector('.toasts .toast')", 90_000)
	}

	await scenario('T1-FPS-LABEL', async () => {
		await js("document.querySelector('.menu [data-open=gallery]').click(); return true")
		await wait(
			'Galerie',
			"[...document.querySelectorAll('#gallery-list .anim-card .name')].some(e => e.textContent === 'exemple')",
		)
		await js(
			"[...document.querySelectorAll('#gallery-list .anim-card')].find(c => c.querySelector('.name').textContent === 'exemple').querySelector('.actions button:not(.delete)').click(); return true",
		)
		await wait(
			'exemple in Aperçu',
			"document.getElementById('export-fps-own')?.textContent.includes('i/s (animation)')",
			30_000,
		)
		await shot('t1-wide-light-fps')
		return await js("return document.getElementById('export-fps').selectedOptions[0].textContent")
	})

	await scenario('T2-TOAST', async () => {
		await exportOnce()
		const text = await js("return document.querySelector('.toasts .toast-text').textContent")
		await js("document.querySelector('.toasts .toast').dispatchEvent(new MouseEvent('mouseenter')); return true") // held while we take the pictures
		await shot('t2-wide-light-toast')
		await view(1440, 900, true)
		await shot('t2-wide-dark-toast')
		await view(400, 800, false)
		await shot('t2-narrow-light-toast')
		await view(400, 800, true)
		await shot('t2-narrow-dark-toast')
		const r = await js(
			"const t = document.querySelector('.toasts .toast').getBoundingClientRect(); return [Math.round(t.left), Math.round(t.right), innerWidth]",
		)
		await view(1440, 900, false)
		await js("document.querySelector('.toasts .toast-close').click(); return true")
		await exportOnce()
		const second = await js("return document.querySelector('.toasts .toast-text').textContent")
		const files = exported()
		if (text !== 'Export terminé : exemple.webm' || second !== 'Export terminé : exemple-2.webm')
			throw new Error(`${text} / ${second}`)
		if (r[0] < 16 || r[1] > r[2] - 16) throw new Error(`narrow toast outside the gutter : ${r}`)
		return `${text} · ${second} · on disk ${JSON.stringify(files)} · narrow toast x ${r[0]}–${r[1]} of ${r[2]}`
	})

	await scenario('T3-SEE-AND-SWITCH', async () => {
		await js("document.querySelector('.toasts .toast .link').click(); return true")
		await pause(300)
		const open = await js(
			"return !document.getElementById('exports-pop').hidden && !document.querySelector('.toasts .toast')",
		)
		await shot('t3-wide-light-popover')
		const [on, permission, stored, said] = await js(
			"let v = null; try { v = localStorage.getItem('anim-studio.notify') } catch {} return [document.getElementById('notify-switch').checked, typeof Notification === 'undefined' ? 'none' : Notification.permission, v, document.getElementById('notify-state').textContent]",
		)
		// On by default unless turned off here (stored 'off') or refused by the browser (then it says so).
		const expected = stored !== 'off' && permission !== 'denied' && permission !== 'none'
		if (!open || on !== expected)
			throw new Error(
				`popover open & toast gone : ${open} ; switch ${on} (permission ${permission}, stored ${stored}, « ${said} »)`,
			)
		return `popover open, toast gone ; switch ${on} (permission ${permission}, stored ${stored}${said ? `, « ${said} »` : ''})`
	})
}
