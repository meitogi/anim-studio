// Browser suite for the side panel's tabs (web/tabs.js) and Back / Forward
// over its steps (web/router.js) — no token needed. Pictures wide 1440 and
// narrow 400, light and dark, of : the start (Galerie alone) ; three
// animations + two terminals + two Fichiers tabs + a page ; the « + »
// picker with « nitr » typed ; the « ⌄ » list ; the ← tooltip ; the steps
// list ; Back reopening a closed animation tab (before / after) ; « en
// grand » with tabs. And the measure : switching between two animation tabs
// (nitrites-s01-titre / exemple), click → the frame on screen and → the
// animation's next anim:time, < 300 ms.
//
// Precondition : the stack (compose project anim-studio) on localhost:26300.
// Run (instance b of the agent browser) :
//   CDP_INSTANCE=b \
//   AGENT_BROWSER_ORIGINS="$(sed -n 's/^AGENT_BROWSER_ORIGINS=//p' /workspace/.devcontainer/.env)" \
//   node /opt/devcontainer/base/skills/visual-loop/scripts/e2e.mjs \
//     --suite test/browser/tabs.mjs \
//     --proofs .tmp/proofs/tabs
//
// It starts from no saved tabs (this browser's localStorage key
// anim-studio.tabs and the steps in sessionStorage are cleared). Every wait
// prints what it waits for and fails within its timeout.

import { STUDIO } from './env.mjs'

const BASE = STUDIO
const A = 'nitrites-s01-titre'
const B = 'exemple'
const C = 'nitrites-style-a'

export const meta = {
	url: `${BASE}/`,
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
		await pause(400)
	}
	const click = (sel) =>
		js(
			`const e = document.querySelector(${JSON.stringify(sel)}); if (!e) throw new Error('no ' + ${JSON.stringify(sel)}); e.click(); return true`,
		)
	const mouse = (type, x, y, extra = {}) =>
		conn.send('Input.dispatchMouseEvent', { type, x, y, button: 'none', ...extra }, sid)
	/**
	 * A real click (Input events) : Chrome skips, on Back, the history entries
	 * a page added with no user activation since — a person's clicks always
	 * carry one, a script's element.click() does not.
	 */
	const press = async (sel) => {
		await js(
			`[...document.querySelectorAll(${JSON.stringify(sel)})].find(e => e.getClientRects().length)?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); return true`,
		)
		const { x, y } = await centre(sel)
		await mouse('mousePressed', x, y, { button: 'left', clickCount: 1 })
		await mouse('mouseReleased', x, y, { button: 'left', clickCount: 1 })
		await pause(150)
	}
	const centre = (sel) =>
		js(
			`const e = [...document.querySelectorAll(${JSON.stringify(sel)})].find(e => e.getClientRects().length); if (!e) throw new Error('no ' + ${JSON.stringify(sel)}); const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }`,
		)
	const kinds = () =>
		js(
			"return [...document.querySelectorAll('.tabs .tab-item')].map(i => i.dataset.kind + ':' + (i.dataset.kind === 'animation' ? i.dataset.key : i.querySelector('.tab-label').textContent)).join(' | ')",
		)
	const active = () =>
		js(
			"return ((i) => i && (i.dataset.kind === 'animation' ? i.dataset.key : i.querySelector('.tab-label').textContent))(document.querySelector('.tabs [aria-selected=true]')?.closest('.tab-item')) || null",
		)
	const tabOf = (kind, label) =>
		`[...document.querySelectorAll('.tabs .tab-item[data-kind="${kind}"]')].find(i => (i.dataset.kind === 'animation' ? i.dataset.key : i.querySelector('.tab-label').textContent) === ${JSON.stringify(label)})`
	const closeDialogs = () => js("for (const d of document.querySelectorAll('dialog[open]')) d.close(); return true")
	const openMenu = async (view) => {
		// On a narrow window the menu is behind « Menu ».
		await js(`document.querySelector('.menu [data-open="${view}"]').click(); return true`)
		await pause(250)
	}
	/** One picture in each of the four looks ; `prepare(narrow)` puts the state back after a resize. */
	const shoot4 = async (name, prepare = async () => {}) => {
		for (const [w, h, size] of [
			[1440, 900, 'wide'],
			[400, 800, 'narrow'],
		]) {
			for (const dark of [false, true]) {
				await view(w, h, dark)
				await prepare(size === 'narrow')
				await pause(300)
				await shot(`${size}-${dark ? 'dark' : 'light'}-${name}`)
			}
		}
		await view(1440, 900, false)
	}
	const fresh = async () => {
		say('fresh start : no saved tabs, no steps')
		// tabs.js saves on pagehide : cleared after it, as the page goes.
		await js(
			"const clear = () => { localStorage.removeItem('anim-studio.tabs'); sessionStorage.removeItem('anim-studio.steps') }; clear(); addEventListener('pagehide', clear); return true",
		)
		await conn.send('Page.navigate', { url: `${BASE}/` }, sid)
		await pause(500)
		await wait('the page loaded and connected', meta.ready, 30_000)
		await closeDialogs()
	}
	const backBtn = (narrow) => (narrow ? '.panel-head .step-back' : '.head-steps .step-back')

	await view(1440, 900, false)

	await scenario('T1-START', async () => {
		await fresh()
		const k = await kinds()
		if (k !== 'gallery:Galerie') throw new Error(`at start : ${k}`)
		await openMenu('gallery')
		await wait(
			'the panel on Galerie',
			"!document.getElementById('side-panel').hidden && document.querySelector('.tabs [aria-selected=true]')?.dataset.tab === 'gallery'",
		)
		if ((await kinds()) !== 'gallery:Galerie') throw new Error(`the menu opened a second Galerie : ${await kinds()}`)
		await pause(1200)
		await shoot4('start')
		return k
	})

	await scenario('T2-WORKING', async () => {
		const open = (name) =>
			js(`const m = await import('/layout.js'); m.openAnimation(${JSON.stringify(name)}); return true`)
		for (const n of [A, B, C]) {
			await open(n)
			await wait(
				`${n}'s tab`,
				`${tabOf('animation', n)}?.querySelector('[role=tab]').getAttribute('aria-selected') === 'true'`,
			)
		}
		await openMenu('terminal')
		await openMenu('terminal')
		await openMenu('files')
		await wait('Fichiers listed', "document.querySelectorAll('#files-list .entry').length > 0")
		await openMenu('files')
		await wait(
			'Fichiers listed',
			"[...document.querySelectorAll('#files-list .entry .label')].some(l => l.textContent === 'animations')",
		)
		await js(
			"[...document.querySelectorAll('#files-list .entry.dir .name')].find(b => b.textContent.includes('animations')).click(); return true",
		)
		await wait('the second Fichiers tab named « animations »', `!!${tabOf('files', 'animations')}`)
		await js("const m = await import('/layout.js'); m.openPage('exemple'); return true")
		await wait('the page tab', "document.querySelector('.tabs [aria-selected=true]')?.dataset.tab === 'page:exemple'")
		await js(`${tabOf('animation', B)}.querySelector('[role=tab]').click(); return true`)
		await wait(
			`${B} active`,
			`((i) => i && (i.dataset.kind === 'animation' ? i.dataset.key : i.querySelector('.tab-label').textContent))(document.querySelector('.tabs [aria-selected=true]')?.closest('.tab-item')) === ${JSON.stringify(B)}`,
		)
		await wait(`${B} playing`, "/\\/ 2\\.00 s/.test(document.getElementById('preview-time').textContent)")
		const k = await kinds()
		const want = `gallery:Galerie | animation:${A} | animation:${B} | animation:${C} | terminal:Terminal | terminal:Terminal 2 | files:work | files:animations | page:`
		if (!k.startsWith(want)) throw new Error(`tabs : ${k}`)
		const count = await js("return document.getElementById('tabs-count').textContent")
		await shoot4('working', async () =>
			js(`${tabOf('animation', B)}.scrollIntoView({ inline: 'nearest' }); return true`),
		)
		return `${k} ; hidden count wide ${count}`
	})

	await scenario('T3-PICKER', async () => {
		const prepare = async () => {
			await js('document.body.click(); return true')
			await click('#tabs-add')
			await pause(200)
			await js(
				"const s = document.getElementById('tabs-search'); s.value = 'nitr'; s.dispatchEvent(new Event('input')); return true",
			)
			await wait(
				'the picker filtered',
				"[...document.querySelectorAll('#tabs-results [data-pick=animation]')].length > 0 && [...document.querySelectorAll('#tabs-results [data-pick=animation] .tab-label')].every(l => l.textContent.includes('nitr'))",
			)
		}
		await prepare()
		const rows = await js(
			"return [...document.querySelectorAll('#tabs-results [data-pick]')].map(b => b.textContent).join(' | ')",
		)
		const focused = await js('return document.activeElement?.id')
		if (focused !== 'tabs-search') throw new Error(`focus on ${focused}`)
		if (!/ouvert/.test(rows)) throw new Error('no « ouvert » mark')
		await shoot4('picker-nitr', prepare)
		await js("document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return true")
		return rows
	})

	await scenario('T4-ALL-TABS', async () => {
		const prepare = async () => {
			await js('document.body.click(); return true')
			await click('#tabs-all')
			await wait('the list open', "!document.getElementById('tabs-list').hidden")
		}
		await prepare()
		const rows = await js(
			"return [...document.querySelectorAll('#tabs-list .tabs-list-open')].map(b => b.textContent).join(' | ')",
		)
		await shoot4('all-tabs', prepare)
		await js('document.body.click(); return true')
		return rows
	})

	await scenario('T5-SWITCH-SPEED', async () => {
		await view(1440, 900, false)
		// Both animations have their frame : shown once each.
		for (const n of [A, B]) {
			await js(`${tabOf('animation', n)}.querySelector('[role=tab]').click(); return true`)
			await wait(`${n} running`, "/ s \\/ /.test(document.getElementById('preview-time').textContent)", 20_000)
			// From the start : still playing during the measure (nitrites-s01-titre stops at its end, 8 s).
			await click('#preview-replay')
			await pause(800)
		}
		const runs = []
		for (let i = 0; i < 6; i++) {
			const n = i % 2 ? B : A
			runs.push(
				await js(`
          const tab = ${tabOf('animation', n)}.querySelector('[role=tab]')
          const t0 = performance.now()
          let first = null
          const got = new Promise(resolve => {
            const on = e => {
              const f = document.getElementById('preview-frame')
              if (e.source !== f?.contentWindow || e.data?.type !== 'anim:time') return
              removeEventListener('message', on)
              resolve(performance.now() - t0)
            }
            addEventListener('message', on)
            setTimeout(() => resolve(null), 3000)
          })
          tab.click()
          await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))
          const painted = performance.now() - t0
          const f = document.getElementById('preview-frame')
          const ok = !f.hidden && f.src.includes('/animations/${n}/')
          const time = await got
          await new Promise(r => setTimeout(r, 400))
          return { to: '${n}', painted: Math.round(painted), frame: time === null ? null : Math.round(time), ok }
        `),
			)
		}
		const bad = runs.filter((r) => !r.ok || r.frame === null || r.frame >= 300 || r.painted >= 300)
		const line = runs.map((r) => `${r.to} ${r.painted} ms painted / ${r.frame} ms first anim:time`).join(' ; ')
		if (bad.length) throw new Error(`over 300 ms or wrong frame : ${line}`)
		return line
	})

	await scenario('T6-BACK-REOPENS', async () => {
		await fresh()
		await press('.menu [data-open="gallery"]')
		await wait('the gallery', `!!document.querySelector('.anim-card[data-name="${A}"]')`)
		await press(`.anim-card[data-name="${A}"] .actions button`)
		await wait(
			`${A} active`,
			`((i) => i && (i.dataset.kind === 'animation' ? i.dataset.key : i.querySelector('.tab-label').textContent))(document.querySelector('.tabs [aria-selected=true]')?.closest('.tab-item')) === ${JSON.stringify(A)}`,
		)
		await pause(1200)
		await press('.menu [data-open="terminal"]')
		await wait('the terminal tab', "document.querySelector('.tabs [aria-selected=true]')?.dataset.tab === 'terminal'")
		// × on the animation (not on screen) : the row loses it, the panel stays on Terminal.
		await press(`.tab-item[data-kind="animation"] .tab-close`)
		await wait('closed', `!${tabOf('animation', A)}`)
		const before = await kinds()
		const tip = await js(
			"return document.querySelector('.head-steps .step-back').dataset.tip || document.querySelector('.head-steps .step-back').title",
		)
		if (!tip.startsWith(`Retour : ${A}`) && !tip.startsWith('Retour : Nitrites')) throw new Error(`← says « ${tip} »`)
		await shoot4('back-reopen-before')
		// The tooltip, hovering ←.
		await shoot4('back-tooltip', async (narrow) => {
			const { x, y } = await centre(backBtn(narrow))
			await mouse('mouseMoved', x, y)
		})
		await mouse('mouseMoved', 700, 600)
		// The steps list : right-click on ←.
		await shoot4('steps-list', async (narrow) => {
			await js('document.body.click(); return true')
			await js(
				`document.querySelector('${backBtn(narrow)}').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })); return true`,
			)
			await wait('the steps list', "!document.getElementById('steps-pop').hidden")
		})
		const steps = await js(
			"return [...document.querySelectorAll('#steps-pop .tab-label')].map(l => l.textContent).join(' | ')",
		)
		await js('document.body.click(); return true')
		await press('.head-steps .step-back')
		await wait(
			`${A} reopened`,
			`((i) => i && (i.dataset.kind === 'animation' ? i.dataset.key : i.querySelector('.tab-label').textContent))(document.querySelector('.tabs [aria-selected=true]')?.closest('.tab-item')) === ${JSON.stringify(A)} && location.pathname === '/animation/${A}'`,
		)
		const after = await kinds()
		if (after !== `gallery:Galerie | animation:${A} | terminal:Terminal`) throw new Error(`after Back : ${after}`)
		await pause(1200)
		await shoot4('back-reopen-after')
		return `before ${before} ; ← « ${tip} » ; steps ${steps} ; after ${after}`
	})

	await scenario('T7-EN-GRAND', async () => {
		await view(1440, 900, false)
		await js(
			`const m = await import('/layout.js'); m.openAnimation(${JSON.stringify(B)}); m.openPage('exemple'); return true`,
		)
		await js(`${tabOf('animation', A)}.querySelector('[role=tab]').click(); return true`)
		// « En grand » is remembered (layout.js) : an earlier run may have left it on already.
		if (await js("return document.getElementById('app').dataset.panel !== 'wide'")) await click('#panel-wide')
		await wait('en grand', "document.getElementById('app').dataset.panel === 'wide'")
		await pause(1200)
		await shoot4('en-grand')
		const url = await js('return location.pathname + location.search')
		await click('#panel-wide')
		return url
	})
}
