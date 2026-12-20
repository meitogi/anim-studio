// Browser suite for the header's Aide and Paramètres — no token needed :
// the header wide and narrow (the brand never cut, Aide / Paramètres in the
// narrow menu), light and dark ; Paramètres on each tab ; a shortcut
// re-assigned, a conflict refused with its message, then a key that really
// opens Galerie ; Aide › Bibliothèques read from the installed toolkit.
//
// Precondition (not done by the suite) :
//   cd <the checkout>            (main, once track/header is merged)
//   mkdir -p work claude && docker compose -p anim-studio up -d --build
//   node scripts/dev-forward.mjs &          (localhost:26300-26302 → the stack)
//
// Run (instance b of the agent browser) :
//   CDP_INSTANCE=b \
//   AGENT_BROWSER_ORIGINS="$(sed -n 's/^AGENT_BROWSER_ORIGINS=//p' /workspace/.devcontainer/.env)" \
//   node /opt/devcontainer/base/skills/visual-loop/scripts/e2e.mjs \
//     --suite test/browser/header.mjs \
//     --proofs .tmp/proofs/header
//
// It writes only this browser's localStorage key anim-studio.shortcuts, and
// clears it at the end. Every wait prints what it waits for and fails within
// its timeout.

import { STUDIO } from './env.mjs'

export const meta = {
	url: `${STUDIO}/`,
	login: false,
	ready: "document.getElementById('link-state')?.dataset.up === 'true' && !!document.getElementById('settings')",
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
	/** A real key press through the browser's input pipeline (modifiers : Alt 1, Ctrl 2, Meta 4, Shift 8). */
	const key = async (k, code, modifiers = 0) => {
		for (const type of ['keyDown', 'keyUp'])
			await conn.send(
				'Input.dispatchKeyEvent',
				{ type, key: k, code, modifiers, windowsVirtualKeyCode: k.length === 1 ? k.toUpperCase().charCodeAt(0) : 0 },
				sid,
			)
		await pause(100)
	}
	const closeDialogs = () => js("for (const d of document.querySelectorAll('dialog[open]')) d.close(); return true")
	const tab = (id) => js(`return document.querySelector('#${id} [role=tab][aria-selected=true]')?.dataset.tab || null`)

	await scenario('H1-HEADER', async () => {
		await view(1440, 900, false)
		await closeDialogs()
		await js("localStorage.removeItem('anim-studio.shortcuts'); return true")
		if (await js("return !!document.getElementById('launch-open')"))
			throw new Error('« Lancer / mettre à jour » still in the menu')
		for (const sel of [
			'header.top > [data-open-help]',
			'header.top > [data-open-settings]',
			'#token-badge',
			'#exports-toggle',
		]) {
			if (!(await displayed(sel))) throw new Error(`${sel} not shown wide`)
		}
		const icons = await js(
			"return [...document.querySelectorAll('header.top > .wide-only')].map(b => ({ label: b.getAttribute('aria-label'), title: b.title, w: Math.round(b.getBoundingClientRect().width), svg: b.querySelector('svg').getBoundingClientRect().width }))",
		)
		for (const i of icons) if (!i.title || i.svg < 12 || i.w > 40) throw new Error(`icon button ${JSON.stringify(i)}`)
		await shot('wide-light-header')
		await view(1440, 900, true)
		await shot('wide-dark-header')
		for (const dark of [false, true]) {
			await view(400, 800, dark)
			const brand = await js(
				"const b = document.querySelector('.top .brand'); const r = b.getBoundingClientRect(); return { text: b.firstChild.textContent.trim(), cut: b.scrollWidth > b.clientWidth + 1, right: Math.round(r.right), page: innerWidth, docW: document.documentElement.scrollWidth }",
			)
			if (brand.text !== 'anim-studio' || brand.cut) throw new Error(`brand cut at 400 px : ${JSON.stringify(brand)}`)
			if (brand.docW > brand.page) throw new Error(`the header widens the page : ${JSON.stringify(brand)}`)
			if (await displayed('header.top > .wide-only')) throw new Error('header icons still shown narrow')
			if (!(await displayed('#token-badge'))) throw new Error('token badge hidden narrow')
			await shot(`narrow-${dark ? 'dark' : 'light'}-header`)
			await click('#menu-toggle')
			await wait('the narrow menu open', "document.getElementById('app').dataset.menu === 'open'")
			for (const sel of ['#menu [data-open-help]', '#menu [data-open-settings]'])
				if (!(await displayed(sel))) throw new Error(`${sel} not in the narrow menu`)
			await shot(`narrow-${dark ? 'dark' : 'light'}-menu`)
			await click('#menu-toggle')
		}
	})

	await scenario('H2-SETTINGS-TABS', async () => {
		await view(1440, 900, false)
		await click('header.top > [data-open-settings]')
		await wait('Paramètres open', "document.getElementById('settings').open")
		for (const t of ['token', 'shortcuts', 'notify']) {
			await click(`#settings [role=tab][data-tab="${t}"]`)
			await wait(`tab ${t}`, `!document.querySelector('#settings [role=tabpanel][data-tab="${t}"]').hidden`)
			await shot(`wide-light-settings-${t}`)
			await view(1440, 900, true)
			await shot(`wide-dark-settings-${t}`)
			await view(1440, 900, false)
		}
		await view(400, 800, false)
		await click('#settings [role=tab][data-tab="shortcuts"]')
		const fits = await js(
			"const d = document.getElementById('settings').getBoundingClientRect(); return d.left >= 0 && d.right <= innerWidth",
		)
		if (!fits) throw new Error('Paramètres wider than a 400 px screen')
		await shot('narrow-light-settings-shortcuts')
		await closeDialogs()
		// The badge opens the Token tab ; the Exports popover's line the Notifications one.
		await view(1440, 900, false)
		await click('#token-badge')
		await wait('Paramètres › Token from the badge', "document.getElementById('settings').open")
		if ((await tab('settings')) !== 'token') throw new Error('the badge did not open Token')
		await closeDialogs()
		await click('#exports-toggle')
		await wait('the Exports popover', "!document.getElementById('exports-pop').hidden")
		await click('#exports-notify')
		await wait('Paramètres › Notifications from Exports', "document.getElementById('settings').open")
		if ((await tab('settings')) !== 'notify') throw new Error('the Exports line did not open Notifications')
		await closeDialogs()
	})

	await scenario('H3-SHORTCUT-REASSIGN', async () => {
		await view(1440, 900, false)
		await key('?', 'Slash', 8)
		await wait(
			'« ? » opens Raccourcis',
			"document.getElementById('settings').open && document.querySelector('#settings [role=tab][aria-selected=true]').dataset.tab === 'shortcuts'",
		)
		await click('#shortcut-rows tr[data-id="gallery"] .shortcut-key')
		await wait(
			'Galerie waits for a key',
			"document.querySelector('#shortcut-rows tr[data-id=gallery] .shortcut-key').getAttribute('aria-pressed') === 'true'",
		)
		await shot('wide-light-shortcut-waiting')
		await key('g', 'KeyG', 1)
		await wait(
			'Galerie on Alt + G',
			"document.querySelector('#shortcut-rows tr[data-id=gallery] .shortcut-key').textContent === 'Alt + G'",
		)
		await click('#shortcut-rows tr[data-id="files"] .shortcut-key')
		await key('g', 'KeyG', 1)
		await wait('the conflict message', "!document.getElementById('shortcut-msg').hidden")
		const msg = await js("return document.getElementById('shortcut-msg').textContent")
		if (!msg.includes('« Galerie »')) throw new Error(`conflict message : ${msg}`)
		await shot('wide-light-shortcut-conflict')
		await view(1440, 900, true)
		await shot('wide-dark-shortcut-conflict')
		await view(1440, 900, false)
		// The new key works on the page, the old one no more.
		await closeDialogs()
		await js(
			"document.getElementById('panel-close').hidden || document.getElementById('side-panel').hidden || document.getElementById('panel-close').click(); document.activeElement?.blur(); return true",
		)
		await key('g', 'KeyG')
		await pause(300)
		if (!(await js("return document.getElementById('side-panel').hidden"))) throw new Error('G still opens Galerie')
		await key('g', 'KeyG', 1)
		await wait(
			'Alt + G opens Galerie',
			"!document.getElementById('side-panel').hidden && document.querySelector('.tabs [aria-selected=true]').dataset.tab === 'gallery'",
		)
		await shot('wide-light-gallery-by-shortcut')
		await click('#panel-close')
		await key(',', 'Comma')
		await wait('« , » opens Paramètres', "document.getElementById('settings').open")
		await click('#settings [role=tab][data-tab="shortcuts"]')
		await click('#shortcut-reset-all')
		await wait(
			'all back to the defaults',
			"document.querySelector('#shortcut-rows tr[data-id=gallery] .shortcut-key').textContent === 'G' && localStorage.getItem('anim-studio.shortcuts') === '{}'",
		)
		await closeDialogs()
	})

	await scenario('H4-HELP-LIBRARIES', async () => {
		await view(1440, 900, false)
		await click('header.top > [data-open-help]')
		await wait(
			'Aide open on Lancer',
			"document.getElementById('help').open && document.querySelector('#help [role=tab][aria-selected=true]').dataset.tab === 'launch'",
		)
		await shot('wide-light-help-launch')
		await click('#help [role=tab][data-tab="libraries"]')
		await wait('the libraries listed', "document.querySelectorAll('#help-libraries-rows tr').length >= 30")
		const three = await js(
			"const r = [...document.querySelectorAll('#help-libraries-rows tr')].find(r => r.firstChild.textContent === 'three'); return r && [...r.children].map(c => c.textContent)",
		)
		if (!three || !/^0\.\d+\.\d+$/.test(three[1]) || three[2] !== 'MIT' || !three[3])
			throw new Error(`three : ${JSON.stringify(three)}`)
		const blank = await js(
			"return [...document.querySelectorAll('#help a')].filter(a => a.target !== '_blank').map(a => a.href)",
		)
		if (blank.length) throw new Error(`links not in a new tab : ${blank.join(' ')}`)
		await shot('wide-light-help-libraries')
		await view(1440, 900, true)
		await shot('wide-dark-help-libraries')
		await click('#help [role=tab][data-tab="links"]')
		await shot('wide-dark-help-links')
		await view(400, 800, false)
		await click('#help [role=tab][data-tab="libraries"]')
		await shot('narrow-light-help-libraries')
		await closeDialogs()
		await js("localStorage.removeItem('anim-studio.shortcuts'); return true")
	})
}
