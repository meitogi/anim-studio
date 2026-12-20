// Browser suite for the page frame on layout A : the header, the token badge
// (read only — the token is never changed), the sessions rail, and the
// « Sites autorisés » link opening the gateway page on port +2. Nothing here
// needs a chat turn, and the suite never types in the chat, never opens the
// token window, never clicks a session (a click resumes it for every
// connected window), never clicks « Autoriser » on the Sites page.
//
// Precondition (not done by the suite) : the anim-studio stack runs from the
// main checkout with the dev forwarder (localhost:26300-26302 → the stack).
// The token may be absent or valid : the suite reads the badge and checks it
// agrees with /api/token.
//
// Run (instance b of the agent browser) :
//   CDP_INSTANCE=b \
//   AGENT_BROWSER_ORIGINS="$(sed -n 's/^AGENT_BROWSER_ORIGINS=//p' /workspace/.devcontainer/.env)" \
//   node /opt/devcontainer/base/skills/visual-loop/scripts/e2e.mjs \
//     --suite test/browser/core-page.mjs \
//     --proofs .tmp/proofs/core-page
//
// The Sites scenario runs last : it navigates the tab to port 26302 and stays
// there (going back would reload the page). Every wait prints what it waits
// for and fails within its timeout.

import { ALIGN, alignTable } from './layout.mjs'
import { STUDIO, NETWORK } from './env.mjs'

export const meta = {
	url: `${STUDIO}/`,
	login: false,
	ready:
		"document.getElementById('link-state')?.dataset.up === 'true' && document.getElementById('token-badge').dataset.state !== 'absent' || document.getElementById('settings').open",
	player: {},
}

const BADGE = {
	absent: 'Pas de token',
	valid: 'Token valide',
	warn: 'Token : expire',
	refused: 'Token refusé',
	expired: 'Token expiré',
	unknown: 'Token non vérifié',
}

export default async (ctx) => {
	const { js, scenario, shot, conn, sid } = ctx
	const say = (text) => console.log(`   … ${text}`)
	const pause = (ms) => new Promise((r) => setTimeout(r, ms))
	const wait = async (label, expression, ms = 15_000) => {
		say(label)
		return ctx.until(label, expression, ms)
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
	const click = (sel) =>
		js(
			`const e = document.querySelector(${JSON.stringify(sel)}); if (!e) throw new Error('no ' + ${JSON.stringify(sel)}); e.click(); return true`,
		)
	const visible = (sel) =>
		`(() => { const e = document.querySelector(${JSON.stringify(sel)}); return !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden' })()`
	// What sticks out to the right of the window, by its id / class / text.
	const overflow = () =>
		js(`const h = document.querySelector('header.top')
		const out = [...document.querySelectorAll('body *')].filter(e => e.getClientRects().length && e.getBoundingClientRect().right > innerWidth + 1)
			.map(e => (e.id ? '#' + e.id : e.tagName.toLowerCase() + (e.className && typeof e.className === 'string' ? '.' + e.className.split(' ')[0] : '')) + ' → ' + Math.round(e.getBoundingClientRect().right)).slice(0, 8)
		return { header: h.scrollWidth > h.clientWidth + 1, page: document.documentElement.scrollWidth > innerWidth + 1, out }`)

	let narrow = null

	await scenario('C1-HEADER-TOKEN-BADGE', async () => {
		await view(1440, 900, false)
		if (await js("return document.getElementById('settings').open")) {
			// Only on a stack without a usable token : close it, never fill it.
			await click('#token-later')
			await wait('the token window closed', "document.getElementById('settings').open === false")
		}
		if (!(await js("return document.getElementById('side-panel').hidden"))) await click('#panel-close')
		const server = await js("const r = await fetch('/api/token'); return (await r.json()).state")
		const badge = await js(
			"const b = document.getElementById('token-badge'); return { state: b.dataset.state, text: b.textContent, color: getComputedStyle(b).color, border: getComputedStyle(b).borderColor }",
		)
		if (badge.state !== server) throw new Error(`badge ${badge.state}, server ${server}`)
		if (!badge.text.startsWith(BADGE[badge.state])) throw new Error(`badge reads « ${badge.text} » for ${badge.state}`)
		const menu = await js(
			"return [...document.querySelectorAll('#menu > *')].map(e => e.textContent.replace(/\\s+/g, ' ').trim())",
		)
		for (const want of ['Galerie', 'Fichiers', 'Sites autorisés', 'Vidéos', 'Terminal']) {
			if (!menu.some((m) => m.startsWith(want))) throw new Error(`menu lacks « ${want} » : ${menu.join(' | ')}`)
		}
		// « Lancer / mettre à jour » lives in the Aide dialog now : the header has its button.
		if (!(await js("return !!document.querySelector('[data-open-help]')")))
			throw new Error('the header lacks the Aide button')
		const version = await js("return document.getElementById('version').textContent")
		const link = await js("return document.getElementById('link-state').dataset.up")
		const wide = await overflow()
		if (wide.header || wide.page) throw new Error(`horizontal overflow at 1440 : ${JSON.stringify(wide)}`)
		await pause(500)
		await shot('wide-light-header')
		await view(1440, 900, true)
		await shot('wide-dark-header')
		await view(400, 800, false)
		await pause(300)
		narrow = await overflow()
		await wait('the « Menu » button (narrow)', visible('#menu-toggle'))
		await shot('narrow-light-header')
		await click('#menu-toggle')
		await wait('the menu open', visible('#menu'))
		await shot('narrow-light-menu')
		await view(400, 800, true)
		await shot('narrow-dark-menu')
		await click('#menu-toggle')
		await view(400, 800, true)
		await shot('narrow-dark-header')
		await view(1440, 900, false)
		if (await js("return document.getElementById('settings').open")) throw new Error('the token window opened')
		return `badge ${JSON.stringify(badge)} (server ${server}) ; version « ${version} » ; link up ${link} ; menu ${menu.join(' | ')} ; overflow 1440 ${JSON.stringify(wide)} 400 ${JSON.stringify(narrow)}`
	})

	// Separate from C1 so the pictures and the other checks keep their verdict.
	await scenario('C1N-NARROW-NO-SIDE-SCROLL', async () => {
		if (!narrow) ctx.skip('C1 did not reach the narrow view')
		if (narrow.page || narrow.header)
			throw new Error(`at 400 px the page scrolls sideways — sticking out : ${narrow.out.join(', ')}`)
		return JSON.stringify(narrow)
	})

	await scenario('C2-SESSIONS-RAIL', async () => {
		await view(1440, 900, false)
		await wait('the sessions list filled', "document.querySelectorAll('#session-list li').length > 0")
		const sessions = await js(
			"return [...document.querySelectorAll('#session-list .session-open')].map(b => ({ title: b.querySelector('.title').textContent, when: b.querySelector('.when').textContent, current: b.getAttribute('aria-current') === 'true' }))",
		)
		const state = await js("return document.getElementById('app').dataset.rail")
		if (state === 'collapsed') await click('#rail-collapse')
		await wait('the rail open with titles', "document.getElementById('app').dataset.rail === 'open'")
		const cut = await js(
			"return [...document.querySelectorAll('#session-list .title')].filter(t => t.scrollWidth > t.clientWidth + 1).length",
		)
		await pause(400)
		await shot('wide-light-rail-open')
		await view(1440, 900, true)
		await shot('wide-dark-rail-open')
		await view(1440, 900, false)
		await click('#rail-collapse')
		await wait('the rail folded to initials', "document.getElementById('app').dataset.rail === 'collapsed'")
		await pause(400)
		await shot('wide-light-rail-folded')
		await click('#rail-collapse')
		await wait('the rail open again', "document.getElementById('app').dataset.rail === 'open'")
		await view(400, 800, false)
		await click('#rail-open')
		await wait('the sessions drawer', visible('#rail'))
		await pause(400)
		await shot('narrow-light-rail-drawer')
		await view(400, 800, true)
		await shot('narrow-dark-rail-drawer')
		await click('#rail-open')
		await view(1440, 900, false)
		const current = sessions.filter((s) => s.current).length
		return `${sessions.length} sessions, ${current} current, ${cut} titles cut with an ellipsis ; first : ${JSON.stringify(sessions[0])}`
	})

	await scenario('C3-SITES-AUTORISES', async () => {
		await view(1440, 900, false)
		const link = await js(
			"const a = document.getElementById('network-link'); return { href: a.href, target: a.target, count: document.getElementById('network-count').hidden ? 0 : Number(document.getElementById('network-count').textContent), title: a.title }",
		)
		if (link.href !== `${NETWORK}/`) throw new Error(`link href ${link.href}`)
		if (link.target !== '_blank') throw new Error(`link target ${link.target}`)
		await shot('wide-light-header-sites-link')
		// Same tab rather than target=_blank : a second tab would come to the front.
		await js(`location.href = ${JSON.stringify(link.href)}; return true`)
		await pause(1000)
		await wait(
			'the Sites autorisés page',
			`location.origin === ${JSON.stringify(NETWORK)} && document.readyState === 'complete' && !!document.querySelector('#refusals')`,
		)
		await wait('the lists filled', "document.querySelectorAll('#allowed li').length > 0", 10_000)
		const page = await js(
			"return { title: document.title, refused: document.querySelectorAll('#refusals li').length, allowed: document.querySelectorAll('#allowed li').length, emptyShown: !document.getElementById('no-refusals').hidden, error: document.getElementById('error').hidden ? '' : document.getElementById('error').textContent }",
		)
		if (page.error) throw new Error(`page error : ${page.error}`)
		if (link.count && page.refused !== link.count)
			say(`counter ${link.count} vs ${page.refused} rows (polled 10 s apart, not a failure)`)
		const back = await js("const a = document.getElementById('back'); return { href: a.href, text: a.textContent }")
		if (back.href !== `${STUDIO}/` || !/Retour au studio/.test(back.text))
			throw new Error(`back link ${JSON.stringify(back)}`)
		await pause(400)
		// Each site on one line : its buttons the same height as each other, never under the name.
		const table = []
		for (const [w, h, size] of [
			[1440, 900, 'wide'],
			[400, 800, 'narrow'],
		]) {
			for (const dark of [false, true]) {
				await view(w, h, dark)
				await shot(`${size}-${dark ? 'dark' : 'light'}-sites`)
				const rows = await js(`return ${ALIGN}(['#allowed li', '#refusals li', 'main'])`)
				const under = await js(
					"return [...document.querySelectorAll('#allowed li')].filter(li => { const b = li.querySelector('button').getBoundingClientRect(), n = li.querySelector('.host').getBoundingClientRect(); return b.top >= n.bottom - 1 }).map(li => li.dataset.host)",
				)
				for (const line of alignTable(`${size}-${dark ? 'dark' : 'light'}`, rows)) {
					console.log(`   ${line}`)
					table.push(line)
				}
				if (under.length) table.push(`FAIL ${size} « Retirer » under the name for ${under.join(', ')}`)
			}
		}
		await view(1440, 900, false)
		const failed = table.filter((l) => l.startsWith('FAIL'))
		if (failed.length) throw new Error(`${failed.length} rows out of line :\n${failed.join('\n')}`)
		return `link ${JSON.stringify(link)} → ${JSON.stringify(page)} ; back ${JSON.stringify(back)} ; ${table.length} rows within 1 px`
	})
}
