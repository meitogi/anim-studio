// The studio walked as a motion designer / editor would, no token : find the
// nitrites animation, open it, change a setting, read the export bar, back to
// the gallery, a page en grand, a project's CLAUDE.md, a file cited with @,
// Aide › Bibliothèques, Fichiers › Claude, the rail's project rows, then the
// narrow window. Each step is a picture plus the measurements the friction
// list needs (cut texts, wrapped rows). It changes nothing on disk : the
// setting is changed in the form only, never saved.
//
// Run (instance b) :
//   CDP_INSTANCE=b AGENT_BROWSER_ORIGINS="$(sed -n 's/^AGENT_BROWSER_ORIGINS=//p' /workspace/.devcontainer/.env)" \
//   node /opt/devcontainer/base/skills/visual-loop/scripts/e2e.mjs \
//     --suite test/browser/walk.mjs \
//     --proofs .tmp/proofs/walk

import { STUDIO } from './env.mjs'

const BASE = STUDIO

export const meta = {
	url: `${BASE}/`,
	login: false,
	ready: "document.getElementById('link-state')?.dataset.up === 'true'",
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
	const closeDialogs = () => js("for (const d of document.querySelectorAll('dialog[open]')) d.close(); return true")
	const go = async (path) => {
		say(`navigate to ${path}`)
		await conn.send('Page.navigate', { url: `${BASE}${path}` }, sid)
		await wait('the page loaded and connected', meta.ready, 30_000)
		await closeDialogs()
	}
	const click = (sel) =>
		js(
			`const e = document.querySelector(${JSON.stringify(sel)}); if (!e) throw new Error('no ' + ${JSON.stringify(sel)}); e.click(); return true`,
		)
	/** Elements under `sel` whose text is cut (scrollWidth > clientWidth). */
	const cut = (sel) =>
		js(
			`return [...document.querySelectorAll(${JSON.stringify(sel)})].filter(e => e.getClientRects().length && e.scrollWidth > e.clientWidth + 1).map(e => e.textContent.trim().slice(0, 40))`,
		)
	const rows = (sel) =>
		js(
			`const tops = {}; for (const e of document.querySelectorAll(${JSON.stringify(sel)} + ' > *')) { if (!e.getClientRects().length) continue; tops[Math.round(e.getBoundingClientRect().top)] = 1 } return Object.keys(tops).length`,
		)
	const notes = {}

	await scenario('W1-GALLERY', async () => {
		await view(1440, 900, false)
		await go('/galerie')
		await wait('cards', "document.querySelectorAll('#gallery-list .anim-card').length > 0")
		notes.galleryHeadRows = await rows('.gallery-head')
		await shot('wide-light-gallery')
		await view(1440, 900, true)
		await shot('wide-dark-gallery')
		return JSON.stringify(notes)
	})

	await scenario('W2-OPEN-NITRITES', async () => {
		await view(1440, 900, false)
		await go('/animation/nitrites-style-a')
		await wait('the preview frame', "document.getElementById('preview-frame').src.includes('nitrites')")
		await pause(1500)
		notes.paramsBarRows = await rows('.params-bar')
		notes.exportBarRows = await rows('.export-bar')
		notes.previewBarRows = await rows('.preview-bar')
		notes.paramsFields = await js(
			"return [...document.querySelectorAll('#params-form label, #params-form .param')].map(e => e.textContent.trim().slice(0, 30)).slice(0, 12)",
		)
		await shot('wide-light-preview')
		await go('/animation/nitrites-style-a?grand')
		await pause(1500)
		notes.paramsBarRowsWide = await rows('.params-bar')
		await shot('wide-light-preview-grand')
		return JSON.stringify(notes)
	})

	await scenario('W3-HELP-LIBS', async () => {
		await view(1440, 900, false)
		await click('header.top > [data-open-help]')
		await wait('Aide open', "document.getElementById('help').open")
		await click('#help [role=tab][data-tab="libraries"]')
		await wait('the libraries', "document.querySelectorAll('#help-libraries-rows tr').length > 0")
		notes.libs = await js(
			"return [...document.querySelectorAll('#help-libraries-rows tr')].map(r => r.cells[0].textContent.trim())",
		)
		notes.libTable = await js(
			"const t = document.querySelector('#help .lib-table'); return { scroll: t.scrollWidth, client: t.clientWidth }",
		)
		await shot('wide-light-help-libraries')
		await closeDialogs()
		return JSON.stringify({ libs: notes.libs, table: notes.libTable })
	})

	await scenario('W4-RAIL', async () => {
		await view(1440, 900, false)
		await go('/')
		await pause(800)
		notes.railCut = await cut('#session-list .title, #session-list .project-name, #session-list button')
		notes.railHtml = await js("return document.getElementById('session-list').innerHTML.slice(0, 1500)")
		await shot('wide-light-rail')
		return JSON.stringify(notes.railCut)
	})

	await scenario('W5-FILES-CLAUDE', async () => {
		await view(1440, 900, false)
		await go('/fichiers/?racine=claude')
		await pause(1000)
		await js("document.getElementById('root-claude').open = true; return true")
		await pause(800)
		notes.claudeList = await js(
			"return [...document.querySelectorAll('#claude-list > li')].map(l => l.textContent.trim().replace(/\\s+/g, ' ').slice(0, 40))",
		)
		await shot('wide-light-files-claude')
		return JSON.stringify(notes.claudeList)
	})

	await scenario('W6-PAGE-GRAND', async () => {
		await view(1440, 900, false)
		await go('/page/exemple?grand')
		await pause(1500)
		await shot('wide-light-page-grand')
	})

	await scenario('W7-PROJECT-CLAUDEMD', async () => {
		await view(1440, 900, false)
		await go('/')
		await pause(500)
		const opened = await js(
			"const b = document.querySelector('#session-list [data-edit], #session-list .project-edit, #session-list button[title*=CLAUDE]'); if (!b) return null; b.click(); return b.outerHTML.slice(0, 200)",
		)
		await pause(1200)
		await shot('wide-light-project-claudemd')
		return JSON.stringify(opened)
	})

	await scenario('W8-MENTION', async () => {
		await view(1440, 900, false)
		await go('/')
		await js(
			"const p = document.getElementById('prompt'); p.focus(); p.value = 'Reprends @nitr'; p.setSelectionRange(14, 14); p.dispatchEvent(new InputEvent('input', { bubbles: true, data: 'r', inputType: 'insertText' })); return true",
		)
		await pause(1000)
		await shot('wide-light-mention')
		await js(
			"const p = document.getElementById('prompt'); p.value = ''; p.dispatchEvent(new InputEvent('input', { bubbles: true })); p.blur(); return true",
		)
	})

	await scenario('W10-PARAMS-BESIDE', async () => {
		await view(1440, 900, false)
		await go('/animation/exemple?grand')
		await wait('Réglages loaded', "document.getElementById('params').dataset.params === 'some'")
		const first = await js(
			"const i = document.querySelector('#params-form input[type=text], #params-form input[type=range]'); if (!i) return null; if (i.type === 'range') i.value = String(Number(i.min) + (Number(i.max) - Number(i.min)) / 3); else i.value = i.value + ' !'; i.dispatchEvent(new Event('input', { bubbles: true })); return i.id",
		)
		await pause(600)
		notes.paramsBar = await js(
			"const b = document.querySelector('.params-bar'); const tops = {}; for (const e of b.children) if (e.getClientRects().length) tops[Math.round(e.getBoundingClientRect().top)] = (tops[Math.round(e.getBoundingClientRect().top)] || '') + ' ' + (e.textContent.trim() || e.id); return { w: Math.round(b.getBoundingClientRect().width), rows: tops }",
		)
		await shot('wide-light-params-beside')
		await view(1440, 900, true)
		await shot('wide-dark-params-beside')
		await view(1440, 900, false)
		await js("document.getElementById('params-reset').click(); return true")
		return JSON.stringify({ first, bar: notes.paramsBar })
	})

	await scenario('W11-EXPORT-WEBM-BLUR', async () => {
		await view(1440, 900, false)
		await go('/animation/exemple')
		await wait('the animation info', "/\\/ \\d/.test(document.getElementById('preview-time').textContent)")
		await js(
			"const f = document.getElementById('export-format'); f.value = 'webm'; f.dispatchEvent(new Event('change')); const b = document.getElementById('export-blur'); b.value = '4'; b.dispatchEvent(new Event('change')); return true",
		)
		await shot('wide-light-export-set')
		await click('#export-start')
		await wait('the job listed', "!!document.querySelector('#exports-list .export-job')", 10_000)
		const t0 = Date.now()
		let final
		for (;;) {
			const r = await js(
				"const j = document.querySelector('#exports-list .export-job'); return { state: j.dataset.state, label: j.querySelector('.export-job-state').textContent, status: document.getElementById('export-status').textContent, count: document.getElementById('exports-count').textContent }",
			)
			say(`export : ${JSON.stringify(r)}`)
			if (r.state !== 'running' && r.state !== 'waiting') {
				final = r
				break
			}
			if (Date.now() - t0 > 120_000) throw new Error('export not done after 120 s')
			if (Date.now() - t0 < 4000) await shot('wide-light-export-running')
			await pause(3000)
		}
		// It ended, but how : a failed or cancelled job is a failure of the walk.
		if (final.state !== 'done') throw new Error(`export ended ${JSON.stringify(final)}`)
		await click('#exports-toggle')
		await pause(400)
		await shot('wide-light-export-done')
		const row = await js("return document.querySelector('#exports-list .export-job').textContent.replace(/\\s+/g, ' ')")
		await click('#exports-toggle')
		return row
	})

	await scenario('W12-KEYBOARD', async () => {
		await view(1440, 900, false)
		await go('/galerie')
		await js('document.activeElement?.blur(); return true')
		const order = []
		for (let i = 0; i < 40; i++) {
			await conn.send(
				'Input.dispatchKeyEvent',
				{ type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 },
				sid,
			)
			await conn.send(
				'Input.dispatchKeyEvent',
				{ type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 },
				sid,
			)
			await pause(60)
			order.push(
				await js(
					"const a = document.activeElement; if (!a) return '-'; const r = a.getBoundingClientRect(); const vis = r.width > 0 && r.height > 0; return (a.getAttribute('aria-label') || a.title || a.textContent.trim().slice(0, 18) || a.id || a.tagName) + (vis ? '' : ' [invisible]')",
				),
			)
			if (i === 12) await shot('wide-light-keyboard-focus')
		}
		notes.tabOrder = order
		return order.join(' | ')
	})

	await scenario('W13-KEYS-IN-FIELDS', async () => {
		await view(1440, 900, false)
		const press = async (key, code) => {
			for (const type of ['keyDown', 'keyUp'])
				await conn.send(
					'Input.dispatchKeyEvent',
					{
						type,
						key,
						code,
						text: type === 'keyDown' ? key.toLowerCase() : undefined,
						windowsVirtualKeyCode: key.toUpperCase().charCodeAt(0),
					},
					sid,
				)
			await pause(250)
		}
		const panel = () =>
			js(
				"return document.getElementById('side-panel').hidden ? null : document.querySelector('.tabs [aria-selected=true]')?.dataset.tab",
			)
		const out = {}
		// The Pages list's search field : G typed there must not open Galerie.
		await go('/pages')
		await wait('the Pages search field', "!!document.querySelector('.view-search[data-view=pages] input')")
		await js("document.querySelector('.view-search[data-view=pages] input').focus(); return true")
		await press('G', 'KeyG')
		out.searchField = await panel()
		// The editor.
		await go('/editeur/projects/nitrites/CLAUDE.md')
		await pause(600)
		await js("const t = document.querySelector('.editor-text'); t.focus(); t.setSelectionRange(0, 0); return true")
		await press('G', 'KeyG')
		out.editor = await panel()
		out.editorDirty = await js("return document.querySelector('.editor-text').value.startsWith('g')")
		// The terminal (no token : xterm's own textarea if it is drawn).
		await go('/terminal')
		await pause(600)
		out.term = await js(
			"const t = document.querySelector('#term textarea'); if (!t) return 'no xterm textarea'; t.focus(); return 'focused'",
		)
		if (out.term === 'focused') {
			await press('G', 'KeyG')
			out.termPanel = await panel()
		}
		// A page in its iframe.
		await go('/page/exemple')
		await pause(1500)
		const box = await js(
			"const f = [...document.querySelectorAll('.page-frame')].find(x => x.getClientRects().length); if (!f) return null; const r = f.getBoundingClientRect(); return { x: r.left + 120, y: r.top + 160 }",
		)
		if (box) {
			for (const type of ['mousePressed', 'mouseReleased'])
				await conn.send('Input.dispatchMouseEvent', { type, x: box.x, y: box.y, button: 'left', clickCount: 1 }, sid)
			await pause(300)
			await press('G', 'KeyG')
			out.pageIframe = await panel()
		}
		// The animation's picture clicked, then Space : does play / pause still work ?
		await go('/animation/exemple')
		await wait('the animation info', "/\\/ \\d/.test(document.getElementById('preview-time').textContent)")
		const st = await js(
			"const r = document.getElementById('preview-stage').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }",
		)
		for (const type of ['mousePressed', 'mouseReleased'])
			await conn.send('Input.dispatchMouseEvent', { type, x: st.x, y: st.y, button: 'left', clickCount: 1 }, sid)
		await pause(300)
		out.afterStageClick = await js('return document.activeElement.id || document.activeElement.tagName')
		const t1 = await js("return document.getElementById('preview-time').textContent")
		for (const type of ['keyDown', 'keyUp'])
			await conn.send('Input.dispatchKeyEvent', { type, key: ' ', code: 'Space', windowsVirtualKeyCode: 32 }, sid)
		await pause(800)
		const t2 = await js("return document.getElementById('preview-time').textContent")
		await pause(800)
		const t3 = await js("return document.getElementById('preview-time').textContent")
		out.spaceAfterClick = { t1, t2, t3, paused: t2 === t3 }
		return JSON.stringify(out)
	})

	await scenario('W9-NARROW', async () => {
		for (const dark of [false, true]) {
			await view(400, 800, dark)
			await go('/')
			notes.badge = await js(
				"const b = document.getElementById('token-badge'); return { text: b.textContent, cut: b.scrollWidth > b.clientWidth + 1, w: b.clientWidth }",
			)
			await shot(`narrow-${dark ? 'dark' : 'light'}-chat`)
		}
		await view(400, 800, false)
		await go('/galerie')
		await pause(800)
		await shot('narrow-light-gallery')
		await go('/animation/nitrites-style-a')
		await pause(1500)
		await shot('narrow-light-preview')
		await view(1440, 900, false)
		return JSON.stringify(notes.badge)
	})
}
