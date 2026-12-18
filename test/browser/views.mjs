// Browser suite for the panel's views — no token needed : the folded rail
// with no session list, « En grand » (the panel over the whole width) for
// Galerie, Fichiers, Aperçu with Réglages and the sample page « Carnet de
// notes », the header « Pages » menu, and two page tabs.
//
// Precondition (not done by the suite) :
//   cd <the checkout>
//   mkdir -p work && docker compose -p anim-studio up -d --build
//   node scripts/dev-forward.mjs &          (localhost:26300-26302 → the stack)
//
// Run (instance b of the agent browser) :
//   WORK=<the checkout>/work \
//   CDP_INSTANCE=b \
//   AGENT_BROWSER_ORIGINS="$(sed -n 's/^AGENT_BROWSER_ORIGINS=//p' /workspace/.devcontainer/.env)" \
//   node /opt/devcontainer/base/skills/visual-loop/scripts/e2e.mjs \
//     --suite test/browser/views.mjs \
//     --proofs .tmp/proofs/views
//
// WORK is the host folder mounted as /work : the two-tabs scenario copies the
// sample page to pages/sources-test (title « Sources ») and removes it at the
// end. Every wait prints what it waits for and fails within its timeout.

import { WORK } from './env.mjs'
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const SECOND = 'sources-test'

export const meta = {
	url: 'http://localhost:26300/',
	login: false,
	ready:
		"document.getElementById('link-state')?.dataset.up === 'true' && document.querySelectorAll('#gallery-list .anim-card').length > 0",
	player: {},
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
		await pause(350)
	}
	const click = (sel) =>
		js(
			`const e = document.querySelector(${JSON.stringify(sel)}); if (!e) throw new Error('no ' + ${JSON.stringify(sel)}); e.click(); return true`,
		)
	const displayed = (sel) =>
		js(`const e = document.querySelector(${JSON.stringify(sel)}); return !!e && e.getClientRects().length > 0`)
	const layout = (call) => js(`const l = await import('/layout.js'); l.${call}; return true`)
	/** Beside the chat (false) or « en grand » (true), through the panel's button. */
	const setWide = async (on) => {
		const state = await js("return document.getElementById('app').dataset.panel")
		if ((state === 'wide') !== on) await click('#panel-wide')
		await wait(
			on ? 'the panel full width' : 'the panel beside the chat',
			`document.getElementById('app').dataset.panel === '${on ? 'wide' : 'beside'}'`,
		)
	}
	const checkWide = async (label, on) => {
		const m = await js(
			"const p = document.getElementById('side-panel').getBoundingClientRect(); return { panel: Math.round(p.width), page: innerWidth, chat: document.querySelector('.chat').getClientRects().length > 0, rail: document.getElementById('rail').getClientRects().length > 0, header: document.querySelector('header.top').getClientRects().length > 0 }",
		)
		if (!m.header) throw new Error(`${label} : header hidden`)
		if (on && (m.chat || m.rail || m.panel < m.page - 2)) throw new Error(`${label} en grand : ${JSON.stringify(m)}`)
		if (!on && (!m.chat || m.panel > m.page * 0.8)) throw new Error(`${label} beside : ${JSON.stringify(m)}`)
		return m
	}

	await scenario('V1-FOLDED-RAIL', async () => {
		await view(1440, 900, false)
		await js(
			"const p = document.getElementById('settings'); if (p.open) document.getElementById('token-later').click(); return true",
		)
		await js("localStorage.setItem('anim-studio.panelMode', 'beside'); return true")
		if ((await js("return document.getElementById('app').dataset.rail")) !== 'collapsed') await click('#rail-collapse')
		await wait('the rail folded', "document.getElementById('app').dataset.rail === 'collapsed'")
		if (await displayed('#session-list')) throw new Error('folded rail still shows the session list')
		if (!(await displayed('#rail-collapse')) || !(await displayed('#new-session'))) throw new Error('› or + missing')
		await shot('wide-light-rail-folded-panel-closed')
		await view(1440, 900, true)
		await shot('wide-dark-rail-folded-panel-closed')
		await view(1440, 900, false)
		await layout("openPanel('gallery')")
		await wait('the gallery beside', "!document.getElementById('side-panel').hidden")
		await pause(800)
		if (await displayed('#session-list')) throw new Error('folded rail (panel open) shows the session list')
		await shot('wide-light-rail-folded-panel-open')
		await view(1440, 900, true)
		await shot('wide-dark-rail-folded-panel-open')
		await layout('closePanel()')
		await click('#rail-collapse')
		await wait('the rail unfolded', "document.getElementById('app').dataset.rail === 'open'")
		if (!(await displayed('#session-list'))) throw new Error('unfolded rail lost its list')
		await view(400, 800, false)
		await click('#rail-open')
		await wait('the narrow drawer', "document.getElementById('rail').getClientRects().length > 0")
		const drawer = await displayed('#session-list')
		await shot('narrow-light-rail-drawer')
		await click('#rail-open')
		return `folded : no list, › and + ; narrow drawer list shown ${drawer}`
	})

	const VIEWS = [
		['galerie', "openPanel('gallery')", "document.querySelectorAll('#gallery-list .anim-card').length > 0"],
		['fichiers', "openPanel('files')", "document.querySelectorAll('#files-list li').length > 0"],
		[
			'apercu-reglages',
			"openAnimation('exemple')",
			"/\\/ 2\\.00 s/.test(document.getElementById('preview-time').textContent) && document.querySelectorAll('#params-form .param').length > 0",
		],
		[
			'page-carnet',
			"openPage('exemple')",
			'!!document.querySelector(\'iframe.page-frame[data-page="exemple"]\') && !document.querySelector(\'iframe.page-frame[data-page="exemple"]\').parentElement.hidden',
		],
	]
	for (const [name, call, ready] of VIEWS) {
		await scenario(`V2-${name.toUpperCase()}`, async () => {
			await view(1440, 900, false)
			await layout(call)
			await wait(`${name} shown`, ready)
			await setWide(false)
			await pause(1500)
			const beside = await checkWide(name, false)
			await shot(`wide-light-${name}-beside`)
			await view(1440, 900, true)
			await shot(`wide-dark-${name}-beside`)
			await view(1440, 900, false)
			await setWide(true)
			await pause(900)
			const full = await checkWide(name, true)
			await shot(`wide-light-${name}-en-grand`)
			await view(1440, 900, true)
			await shot(`wide-dark-${name}-en-grand`)
			await view(400, 800, false)
			if (await displayed('#panel-wide')) throw new Error('« en grand » button shown on a narrow window')
			await shot(`narrow-light-${name}`)
			await view(1440, 900, false)
			await setWide(false)
			await layout('closePanel()')
			return `beside panel ${beside.panel}/${beside.page} ; en grand ${full.panel}/${full.page}, chat ${full.chat}, rail ${full.rail}`
		})
	}

	await scenario('V3-PAGES-MENU', async () => {
		await view(1440, 900, false)
		await click('#pages-toggle')
		await wait(
			'the Pages menu with the sample',
			"!document.getElementById('pages-pop').hidden && !!document.querySelector('#pages-pop [data-page=\"exemple\"]')",
		)
		const items = await js(
			"return [...document.querySelectorAll('#pages-pop button')].map(b => b.textContent).join(' | ')",
		)
		await shot('wide-light-pages-menu')
		await view(1440, 900, true)
		await shot('wide-dark-pages-menu')
		await view(1440, 900, false)
		await click('#pages-toggle')
		await view(400, 800, false)
		await click('#menu-toggle')
		await wait('the narrow menu', "document.getElementById('app').dataset.menu === 'open'")
		await click('#pages-toggle')
		await wait(
			'the pages inside the narrow menu',
			"!document.getElementById('pages-pop').hidden && document.getElementById('app').dataset.menu === 'open'",
		)
		await pause(300)
		await shot('narrow-light-pages-menu')
		await click('#pages-pop [data-page="exemple"]')
		await wait(
			'the page opened, menu closed',
			"document.getElementById('app').dataset.menu === 'closed' && !document.getElementById('side-panel').hidden",
		)
		await view(1440, 900, false)
		await layout('closePanel()')
		return items
	})

	await scenario('V4-TWO-PAGE-TABS', async () => {
		const dir = join(WORK, 'pages', SECOND)
		rmSync(dir, { recursive: true, force: true })
		cpSync(join(WORK, 'pages', 'exemple'), dir, { recursive: true })
		const file = join(dir, 'index.html')
		writeFileSync(file, readFileSync(file, 'utf8').replace('<title>Carnet de notes</title>', '<title>Sources</title>'))
		try {
			await view(1440, 900, false)
			await js("await (await import('/pages.js')).refresh(); return true")
			await layout("openPage('exemple')")
			await layout(`openPage('${SECOND}')`)
			await layout("openPage('exemple')")
			await wait(
				'two page tabs',
				"document.querySelectorAll('.tabs [data-tab^=\"page:\"]').length === 2 && /Sources/.test(document.querySelector('.tabs').textContent)",
			)
			const tabs = await js(
				"return [...document.querySelectorAll('.tabs [data-tab^=\"page:\"]')].map(t => t.textContent).join(' | ')",
			)
			// A note written in the first page survives a switch to the other tab and back.
			const frameWin = 'document.querySelector(\'iframe.page-frame[data-page="exemple"]\').contentWindow'
			await js(`window.__mark = ${frameWin}; return true`)
			await click(`.tabs [data-tab="page:${SECOND}"]`)
			await pause(1200)
			await shot('wide-light-two-page-tabs')
			await view(1440, 900, true)
			await shot('wide-dark-two-page-tabs')
			await view(1440, 900, false)
			await click('.tabs [data-tab="page:exemple"]')
			const kept = await js(`return window.__mark === ${frameWin}`)
			if (!kept) throw new Error('switching tabs replaced the first page')
			await setWide(true)
			await pause(600)
			await shot('wide-light-two-page-tabs-en-grand')
			await setWide(false)
			await view(400, 800, false)
			await shot('narrow-light-two-page-tabs')
			await view(1440, 900, false)
			await click(`.tab-item:has([data-tab="page:${SECOND}"]) .tab-close`)
			await wait('one page tab left', 'document.querySelectorAll(\'.tabs [data-tab^="page:"]\').length === 1')
			await layout('closePanel()')
			return `${tabs} ; same window after switching ${kept}`
		} finally {
			rmSync(dir, { recursive: true, force: true })
		}
	})
}
