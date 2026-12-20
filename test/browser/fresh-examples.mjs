// A fresh install shows the showcase, no token : the rail's project « Exemples » with the
// nine conversations, each opening with its history ; the Galerie with every example and a
// decoded thumbnail. Pictures dark, 1440 and 400. Deleting (D1 one session + one animation,
// then restart, D2 the project with its sessions) is done by the shell around this suite.
//
// Run (instance b) :
//   CDP_INSTANCE=b AGENT_BROWSER_ORIGINS="$(sed -n 's/^AGENT_BROWSER_ORIGINS=//p' /workspace/.devcontainer/.env)" \
//   node /opt/devcontainer/base/skills/visual-loop/scripts/e2e.mjs \
//     --suite test/browser/fresh-examples.mjs --proofs .tmp/proofs/fresh-examples
//   --set sessions=9 --set animations=14   (what to expect)

import { STUDIO } from './env.mjs'

export const meta = {
	url: `${STUDIO}/`,
	login: false,
	ready: "document.getElementById('link-state')?.dataset.up === 'true'",
	player: {},
}

export default async (ctx) => {
	const { js, scenario, shot, conn, sid } = ctx
	const pause = (ms) => new Promise((r) => setTimeout(r, ms))
	const wait = (label, expr, ms = 30_000) => {
		console.log(`   … waiting : ${label}`)
		return ctx.until(label, expr, ms)
	}
	const view = async (w) => {
		await conn.send(
			'Emulation.setDeviceMetricsOverride',
			{ width: w, height: w > 500 ? 900 : 800, deviceScaleFactor: 1, mobile: false },
			sid,
		)
		await conn.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] }, sid)
		await pause(500)
	}
	const wantSessions = Number(ctx.args?.sessions ?? 9)
	const wantAnims = Number(ctx.args?.animations ?? 14)
	await view(1440)
	if (await js("return document.getElementById('settings').open"))
		await js("document.getElementById('token-later').click(); return true")
	const list = await js("return (await (await fetch('/api/sessions')).json()).map(s => [s.id, s.title])")
	const ids = list.map((x) => x[0])
	const titles = {}
	for (const [id, t] of list) titles[id] = t

	await scenario('RAIL', async () => {
		await wait('the project in the rail', "!!document.querySelector('#session-list .project[data-nom=exemples]')")
		const r = await js(
			"const p = document.querySelector('#session-list .project[data-nom=exemples]'); return { head: p.innerText.split('\\n')[0], n: p.querySelectorAll('.session-open').length }",
		)
		await shot('rail-1440')
		if (r.n !== wantSessions) throw new Error(JSON.stringify(r))
		return `${r.head} : ${r.n} sessions`
	})

	await scenario('HISTORY', async () => {
		const out = []
		for (const id of ids) {
			const title = titles[id].slice(0, 40)
			await js(`document.querySelector('#session-list .session-open[data-id="${id}"]').click(); return true`)
			await wait(
				`history of ${id.slice(0, 8)} (« ${title.slice(0, 20)}… » first)`,
				`document.querySelector('#session-list .session-open[data-id="${id}"]')?.getAttribute('aria-current') === 'true' && (document.querySelector('#messages .msg.user')?.textContent || '').startsWith(${JSON.stringify(title)}) && document.querySelectorAll('#messages .msg.assistant').length > 0`,
				20_000,
			)
			await pause(500)
			const n = await js(
				"return [document.querySelectorAll('#messages .msg.user').length, document.querySelectorAll('#messages .msg.assistant').length]",
			)
			out.push(`${id.slice(0, 8)} ${n[0]}/${n[1]}`)
		}
		await shot('v9-history-1440')
		await view(400)
		await shot('v9-history-400')
		await view(1440)
		return out.join(' ; ') + ' (user / assistant messages shown)'
	})

	await scenario('GALLERY', async () => {
		await js("document.querySelector('header [data-open=gallery]').click(); return true")
		await wait('cards', `document.querySelectorAll('#gallery-list .anim-card').length >= ${wantAnims}`)
		// Thumbnails are made only for the cards shown (gallery.js, IntersectionObserver) : each poll
		// scrolls the first card without a decoded one into view.
		await wait(
			'thumbnails decoded',
			`(() => { const c = [...document.querySelectorAll('#gallery-list .anim-card')].find(c => !(c.querySelector('img')?.naturalWidth > 0)); c?.scrollIntoView({ block: 'center' }); return !c && document.querySelectorAll('#gallery-list .anim-card').length >= ${wantAnims} })()`,
			120_000,
		)
		const n = await js(
			"return [document.querySelectorAll('#gallery-list .anim-card').length, [...document.querySelectorAll('#gallery-list .anim-card img')].filter(i => i.naturalWidth > 0).length]",
		)
		if (!(await js("return location.search.includes('grand')")))
			await js("document.getElementById('panel-wide').click(); return true")
		await pause(800)
		await shot('gallery-1440')
		await view(400)
		await shot('gallery-400')
		await view(1440)
		// « En grand » is remembered (layout.js) : put back beside, for the suites run after this one.
		await js("document.getElementById('panel-wide').click(); return true")
		if (n[0] !== wantAnims) throw new Error(`cards ${n[0]}, expected ${wantAnims}`)
		return `${n[0]} cards, ${n[1]} thumbnails decoded`
	})
}
