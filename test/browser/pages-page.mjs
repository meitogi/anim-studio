// No-token pictures of Pages (menu → tab → list → the sample page open, a
// « Page prête » card) and of the context gauge's explanation bubble. Writes
// nothing in /work (the sample page is only opened, not used).
//
// Run (instance b) :
//   CDP_INSTANCE=b AGENT_BROWSER_ORIGINS="$(sed -n 's/^AGENT_BROWSER_ORIGINS=//p' /workspace/.devcontainer/.env)" \
//   node /opt/devcontainer/base/skills/visual-loop/scripts/e2e.mjs \
//     --suite test/browser/pages-page.mjs \
//     --proofs .tmp/proofs/pages-page

export const meta = {
	url: 'http://localhost:26300/',
	login: false,
	ready: "document.getElementById('link-state')?.dataset.up === 'true'",
	player: {},
}

export default async (ctx) => {
	const { js, scenario, shot, conn, sid } = ctx
	const pause = (ms) => new Promise((r) => setTimeout(r, ms))
	const say = (t) => console.log(`   … ${t}`)
	const wait = (label, expr, ms = 15_000) => {
		say(label)
		return ctx.until(label, expr, ms)
	}
	const view = async (width, height, dark) => {
		await conn.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }, sid)
		await conn.send(
			'Emulation.setEmulatedMedia',
			{ features: [{ name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }] },
			sid,
		)
		await pause(300)
	}
	const feed = (msgs) =>
		js(`const m = await import('/app.js'); for (const x of ${JSON.stringify(msgs)}) m.receive(x); return true`)

	await scenario('P-LIST-OPEN', async () => {
		await view(1440, 900, false)
		await js(
			"const p = document.getElementById('settings'); if (p.open) document.getElementById('token-later').click(); return true",
		)
		// Header « Pages » is a menu of the pages ; « Toutes les pages » opens the list.
		await js("document.getElementById('pages-toggle').click(); return true")
		await wait('the Pages menu', "!document.getElementById('pages-pop').hidden")
		await js("document.getElementById('pages-all').click(); return true")
		await wait('the pages list', "document.querySelectorAll('#pages-list button').length > 0")
		await pause(400)
		await shot('wide-light-pages-list')
		await js("document.querySelector('#pages-list button').click(); return true")
		// Each page opens in its own tab, its own iframe.page-frame.
		await wait(
			'the page frame',
			'(f => !!f && !f.parentElement.hidden && /\\/pages\\/exemple\\//.test(f.src))(document.querySelector(\'iframe.page-frame[data-page="exemple"]\'))',
		)
		await pause(2500)
		await shot('wide-light-page-open')
		await view(1440, 900, true)
		await shot('wide-dark-page-open')
		await view(400, 800, false)
		await shot('narrow-light-page-open')
		return await js('return document.querySelector(\'.tabs [data-tab="page:exemple"]\').textContent')
	})

	await scenario('P-CARD', async () => {
		await view(1440, 900, false)
		await js("document.getElementById('panel-close')?.click(); return true")
		await feed([
			{ type: 'user', text: 'Fais-moi un petit carnet pour noter les sources de chaque séquence.' },
			{
				type: 'delta',
				text: 'Voilà un carnet qui garde tes notes dans son dossier.\n\nPage prête : [Carnet de notes](/pages/exemple/)',
			},
			{ type: 'result' },
		])
		await wait('the page card', "!!document.querySelector('.result-card')")
		await pause(500)
		await shot('wide-light-page-card')
		return await js("return [...document.querySelectorAll('.result-card button')].map(b => b.textContent).join(' | ')")
	})

	await scenario('G-GAUGE-BUBBLE', async () => {
		await view(1440, 900, false)
		await feed([{ type: 'context', used: 92_400, max: 200_000, percent: 46 }])
		await js("document.getElementById('context-gauge').click(); return true")
		await pause(300)
		await shot('wide-light-gauge-pinned')
		await view(1440, 900, true)
		await shot('wide-dark-gauge-pinned')
		await view(400, 800, false)
		await shot('narrow-light-gauge-pinned')
		const open = await js("return document.getElementById('context-gauge').classList.contains('open')")
		await js("document.getElementById('messages').click(); return true")
		const closed = await js("return !document.getElementById('context-gauge').classList.contains('open')")
		if (!open || !closed) throw new Error(`pinned ${open}, closed after outside click ${closed}`)
		return 'pinned then closed'
	})
}
