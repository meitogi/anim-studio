// Browser suite for the studio's URLs and Back / Forward (web/router.js) — no
// token needed : Galerie scrolled, an animation opened, Back → Galerie at the
// same card and scroll ; a reload on /animation/<nom>?grand ; a page route in
// a second tab, the first one still connected ; Alt+← / Alt+→ ; pictures wide
// light + dark and narrow.
//
// Precondition (not done by the suite) :
//   cd <the checkout>            (or the checkout under test)
//   mkdir -p work claude && docker compose -p anim-studio up -d --build
//   node scripts/dev-forward.mjs &          (localhost:26300-26302 → the stack)
//
// Run (instance b of the agent browser) :
//   WORK=<the checkout>/work \
//   CDP_INSTANCE=b \
//   AGENT_BROWSER_ORIGINS="$(sed -n 's/^AGENT_BROWSER_ORIGINS=//p' /workspace/.devcontainer/.env)" \
//   node /opt/devcontainer/base/skills/visual-loop/scripts/e2e.mjs \
//     --suite test/browser/urls.mjs \
//     --proofs .tmp/proofs/urls
//
// WORK is the host folder mounted as /work : the suite copies the sample
// animation to animations/urls-01 … urls-40 (so the gallery scrolls) and
// removes them at the end. Every wait prints what it waits for and fails
// within its timeout.

import { WORK } from './env.mjs'
import { cpSync, rmSync } from 'node:fs'
import { join } from 'node:path'

const BASE = 'http://localhost:26300'
const COPIES = 40
const CARD = 'urls-30'

export const meta = {
	url: `${BASE}/`,
	login: false,
	ready:
		"document.getElementById('link-state')?.dataset.up === 'true' && document.querySelectorAll('#gallery-list .anim-card').length > 0",
	player: {},
}

export default async (ctx) => {
	const { js, scenario, shot, conn, sid, evaluate } = ctx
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
	const at = () => js('return location.pathname + location.search')
	const go = async (path) => {
		say(`navigate to ${path}`)
		await conn.send('Page.navigate', { url: `${BASE}${path}` }, sid)
		await wait('the page loaded and connected', meta.ready, 30_000)
		await js(
			"const p = document.getElementById('settings'); if (p.open) document.getElementById('token-later').click(); return true",
		)
	}
	const key = async (code, modifiers) => {
		for (const type of ['rawKeyDown', 'keyUp'])
			await conn.send(
				'Input.dispatchKeyEvent',
				{ type, key: code, code, windowsVirtualKeyCode: code === 'ArrowLeft' ? 37 : 39, modifiers },
				sid,
			)
	}
	const ALT = 1
	const names = Array.from({ length: COPIES }, (_, i) => `urls-${String(i + 1).padStart(2, '0')}`)
	for (const name of names) {
		rmSync(join(WORK, 'animations', name), { recursive: true, force: true })
		cpSync(join(WORK, 'animations', 'exemple'), join(WORK, 'animations', name), { recursive: true })
	}

	try {
		await scenario('U1-BACK-TO-THE-CARD', async () => {
			await view(1440, 900, false)
			await go('/galerie')
			await wait(
				`${COPIES + 1} cards listed`,
				`document.querySelectorAll('#gallery-list .anim-card').length >= ${COPIES + 1}`,
				30_000,
			)
			if ((await at()) !== '/galerie' && !(await at()).startsWith('/galerie?'))
				throw new Error(`loaded /galerie, URL is ${await at()}`)
			const scrolled = await js(
				`const s = document.querySelector('[data-panel="gallery"]'); const c = document.querySelector('.anim-card[data-name="${CARD}"]'); c.scrollIntoView({ block: 'center' }); await new Promise(r => setTimeout(r, 400)); return s.scrollTop`,
			)
			if (!(scrolled > 100)) throw new Error(`the gallery did not scroll (scrollTop ${scrolled})`)
			await js(`document.querySelector('.anim-card[data-name="${CARD}"] .actions button').click(); return true`)
			await wait(`the URL /animation/${CARD}`, `location.pathname === '/animation/${CARD}'`)
			await wait('Aperçu shown', "document.querySelector('.tabs [aria-selected=\"true\"]')?.dataset.tab === 'preview'")
			await pause(1200)
			await shot('wide-light-animation-opened')
			const backEnabled = await js("return !document.querySelector('.head-steps .step-back').disabled")
			if (!backEnabled) throw new Error('« ← » disabled after a move')
			await js("document.querySelector('.head-steps .step-back').click(); return true")
			await wait('back on /galerie', "location.pathname === '/galerie'")
			await wait(
				`the scroll back near ${scrolled}`,
				`Math.abs(document.querySelector('[data-panel="gallery"]').scrollTop - ${scrolled}) < 4`,
			)
			await wait(`${CARD} marked`, `document.querySelector('.anim-card.selected')?.dataset.name === '${CARD}'`)
			const inView = await js(
				`const r = document.querySelector('.anim-card[data-name="${CARD}"]').getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight`,
			)
			if (!inView) throw new Error(`${CARD} not on screen after Back`)
			await pause(800)
			await shot('wide-light-back-at-the-card')
			await view(1440, 900, true)
			await shot('wide-dark-back-at-the-card')
			await view(400, 800, false)
			await pause(400)
			await shot('narrow-light-galerie')
			await view(1440, 900, false)
			// Forward : the animation again.
			await js('history.forward(); return true')
			await wait(`forward to /animation/${CARD}`, `location.pathname === '/animation/${CARD}'`)
			return `scrollTop ${scrolled} restored, ${CARD} marked and on screen ; Forward OK`
		})

		await scenario('U2-RELOAD-EN-GRAND', async () => {
			await view(1440, 900, false)
			await go('/animation/exemple?grand')
			const ready =
				"document.getElementById('app').dataset.panel === 'wide' && document.querySelector('.tabs [aria-selected=\"true\"]')?.dataset.tab === 'preview' && /\\/ 2\\.00 s/.test(document.getElementById('preview-time').textContent)"
			await wait('Aperçu en grand on exemple', ready, 20_000)
			say('reload')
			await ctx.reload()
			await wait('the page reloaded and connected', meta.ready, 30_000)
			await js(
				"const p = document.getElementById('settings'); if (p.open) document.getElementById('token-later').click(); return true",
			)
			await wait('Aperçu en grand on exemple again', ready, 20_000)
			const url = await at()
			if (!url.startsWith('/animation/exemple?') || !url.includes('grand'))
				throw new Error(`after the reload the URL is ${url}`)
			await pause(800)
			await shot('wide-light-reload-en-grand')
			await view(1440, 900, true)
			await shot('wide-dark-reload-en-grand')
			await view(400, 800, false)
			await pause(400)
			await shot('narrow-light-reload-animation')
			await view(1440, 900, false)
			const newTab = await js(
				"const a = document.getElementById('panel-newtab'); return { href: a.href, target: a.target, shown: a.getClientRects().length > 0 }",
			)
			if (newTab.href !== `${BASE}${url}` || newTab.target !== '_blank' || !newTab.shown)
				throw new Error(`« Ouvrir dans un nouvel onglet » : ${JSON.stringify(newTab)}`)
			return `${url} restored after reload ; new-tab link ${newTab.href}`
		})

		await scenario('U3-PAGE-IN-A-SECOND-TAB', async () => {
			await view(1440, 900, false)
			await go('/galerie')
			// A background tab : the point is that it loads its place and that the
			// first tab keeps working, not that it paints (see e2e.mjs on focus).
			const { targetId } = await conn.send('Target.createTarget', { url: `${BASE}/page/exemple`, background: true })
			const { sessionId: other } = await conn.send('Target.attachToTarget', { targetId, flatten: true })
			try {
				const run = (expression) => evaluate(conn, other, `(async () => { ${expression} })()`)
				let state = null
				const deadline = Date.now() + 20_000
				say('the second tab on /page/exemple, its page tab shown')
				while (Date.now() < deadline) {
					state = await run(
						"return { path: location.pathname, up: document.getElementById('link-state')?.dataset.up, tab: document.querySelector('.tabs [aria-selected=\"true\"]')?.dataset.tab, frame: document.querySelector('iframe.page-frame[data-page=\"exemple\"]')?.src || null }",
					).catch(() => null)
					if (state?.tab === 'page:exemple' && state.up === 'true' && state.frame) break
					await pause(400)
				}
				if (state?.tab !== 'page:exemple' || state.up !== 'true')
					throw new Error(`second tab : ${JSON.stringify(state)}`)
				const first = await js(
					"return { up: document.getElementById('link-state').dataset.up, path: location.pathname }",
				)
				if (first.up !== 'true' || first.path !== '/galerie')
					throw new Error(`first tab after the second opened : ${JSON.stringify(first)}`)
				await shot('wide-light-first-tab-still-up')
				return `second tab ${JSON.stringify(state)} ; first tab ${JSON.stringify(first)}`
			} finally {
				await conn.send('Target.closeTarget', { targetId }).catch(() => {})
			}
		})

		await scenario('U4-ALT-ARROWS', async () => {
			await view(1440, 900, false)
			await go('/galerie')
			await js("(await import('/layout.js')).openPanel('pages'); return true")
			await wait('the URL /pages', "location.pathname === '/pages'")
			await js('document.activeElement?.blur(); return true')
			await key('ArrowLeft', ALT)
			await wait('Alt+← back to /galerie', "location.pathname === '/galerie'")
			await key('ArrowRight', ALT)
			await wait('Alt+→ forward to /pages', "location.pathname === '/pages'")
			await js("document.getElementById('prompt').focus(); return true")
			await key('ArrowLeft', ALT)
			await pause(600)
			const still = await at()
			if (!still.startsWith('/pages')) throw new Error(`Alt+← in the composer moved the panel (${still})`)
			await shot('wide-light-panel-head')
			return 'Alt+← / Alt+→ step the panel ; the composer keeps Alt+←'
		})
	} finally {
		for (const name of names) rmSync(join(WORK, 'animations', name), { recursive: true, force: true })
		await conn.send('Page.navigate', { url: meta.url }, sid).catch(() => {})
	}
}
