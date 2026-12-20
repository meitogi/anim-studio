// Browser suite for the release walk's fixes (session 3B1) — no token needed.
// One scenario per fixed item, each asserting what the page SHOWS, with
// pictures « after » wide 1440 light and dark, and narrow 400 :
//   R1-TIMELINE      Aperçu's timeline under the stage : a real drag pauses on
//                    that image, the time and image number follow.
//   R2-TAB-ROW-CUT   the tab row's cut edge fades (no half tab, no lone ×),
//                    the tab shown stays whole, beside the chat and at 400 px.
//   R3-TAB-KEYS      the row is one Tab stop ; → Entrée Suppr from the keyboard.
//   R4-ANIM-TITLE    an animation tab reads as its <title> (read from WORK).
//   R5-EDITOR-DIRTY  an editor tab with unsaved text shows a dot (never saved).
//   R6-EXPORT-LEAVE  leaving during an export is asked ; done, it is not.
//   R7-SHORTCUT-SWAP Paramètres › Raccourcis : « Échanger » on a taken key.
//   R8-HELP-INSTALL  Aide › Lancer : the install line first, copyable, one sentence.
//
// Precondition : the stack (compose project anim-studio) built from the
// worktree track/walk2 (or main once merged) on localhost:26300 ; its work/
// holds the sample content (animations exemple and nitrites-s01-titre, the
// page exemple, projects/nitrites/CLAUDE.md).
// Run (instance b of the agent browser) :
//   WORK=<the checkout>/work \
//   CDP_INSTANCE=b \
//   AGENT_BROWSER_ORIGINS="$(sed -n 's/^AGENT_BROWSER_ORIGINS=//p' /workspace/.devcontainer/.env)" \
//   node /opt/devcontainer/base/skills/visual-loop/scripts/e2e.mjs \
//     --suite test/browser/release-walk.mjs \
//     --proofs .tmp/proofs/release-walk
//
// WORK : the stack's work/ folder (default the main checkout's) — read only :
// the expected <title> and the CLAUDE.md text come from it ; nothing is
// written there (the editor text is put back, never saved ; the export lands
// in work/exports/ through the page, as a person's would). BASE overrides the
// page's origin (default http://localhost:26300). It starts from no saved
// tabs ; every wait prints what it waits for and fails within its timeout.

import { WORK, STUDIO } from './env.mjs'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const BASE = STUDIO
const A = 'nitrites-s01-titre'
const B = 'exemple'
const CLAUDE_MD = 'projects/nitrites/CLAUDE.md'

/** The first <title> of an animation's index.html, as the server reads it (no entity in the samples). */
function titleIn(name) {
	const m = /<title[^>]*>([^<]*)<\/title>/i.exec(readFileSync(join(WORK, 'animations', name, 'index.html'), 'utf8'))
	return m ? m[1].trim() : ''
}

export const meta = {
	url: `${BASE}/`,
	login: false,
	ready:
		"document.getElementById('link-state')?.dataset.up === 'true' && document.querySelectorAll('#gallery-list .anim-card').length > 0",
	player: {},
	health: async ({ js }) => {
		for (const p of [`animations/${A}/index.html`, `animations/${B}/index.html`, 'pages/exemple', CLAUDE_MD]) {
			if (!existsSync(join(WORK, p)))
				throw new Error(`WORK=${WORK} has no ${p} : point WORK at the stack's work/ folder`)
		}
		if (!(await js("return !!document.getElementById('preview-scrub')")))
			throw new Error(
				'this stack does not run the release-walk build (no #preview-scrub) : rebuild it from track/walk2',
			)
	},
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
	const mouse = (type, x, y, extra = {}) =>
		conn.send('Input.dispatchMouseEvent', { type, x, y, button: 'none', ...extra }, sid)
	const centre = (sel) =>
		js(
			`const e = [...document.querySelectorAll(${JSON.stringify(sel)})].find(e => e.getClientRects().length); if (!e) throw new Error('no ' + ${JSON.stringify(sel)}); e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, left: r.left, width: r.width }`,
		)
	/** A real click (Input events). */
	const press = async (sel) => {
		const { x, y } = await centre(sel)
		await mouse('mousePressed', x, y, { button: 'left', clickCount: 1 })
		await mouse('mouseReleased', x, y, { button: 'left', clickCount: 1 })
		await pause(200)
	}
	const VK = { ArrowRight: 39, ArrowLeft: 37, Enter: 13, Delete: 46, Tab: 9, Escape: 27 }
	/** A real key (Input events) to whatever has the focus. */
	const key = async (k, { code = k, text } = {}) => {
		const vk = VK[k] || k.toUpperCase().charCodeAt(0)
		await conn.send(
			'Input.dispatchKeyEvent',
			{ type: text ? 'keyDown' : 'rawKeyDown', key: k, code, windowsVirtualKeyCode: vk, text },
			sid,
		)
		await conn.send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk }, sid)
		await pause(200)
	}
	const closeDialogs = () => js("for (const d of document.querySelectorAll('dialog[open]')) d.close(); return true")
	const label = "document.querySelector('.tabs [aria-selected=true] .tab-label')?.textContent"
	const tabOf = (key) =>
		`document.querySelector('.tabs .tab-item[data-key=${JSON.stringify(key).replace(/"/g, '\\"')}]')`
	const fresh = async (path = '/') => {
		say(`fresh start on ${path} : no saved tabs, no steps, beside the chat`)
		await js(
			"const clear = () => { localStorage.removeItem('anim-studio.tabs'); sessionStorage.removeItem('anim-studio.steps'); localStorage.removeItem('anim-studio.panelMode') }; clear(); addEventListener('pagehide', clear); return true",
		)
		await conn.send('Page.navigate', { url: `${BASE}${path}` }, sid)
		await pause(600)
		await wait('the page loaded and connected', meta.ready, 30_000)
		// With no token, Paramètres › Token opens as a modal once /api/token answers — maybe after « ready » :
		// a modal left open eats every real click and drag that follows.
		say('1.5 s for the token check to answer (its modal, if it opens)')
		await pause(1500)
		await closeDialogs()
		if (await js("return document.getElementById('app').dataset.panel === 'wide'"))
			await js("document.getElementById('panel-wide').click(); return true")
	}
	/** Wide light, wide dark, narrow light : `prepare(narrow)` puts the state back after a resize. */
	const shoot3 = async (name, prepare = async () => {}) => {
		for (const [w, h, size, dark] of [
			[1440, 900, 'wide', false],
			[1440, 900, 'wide', true],
			[400, 800, 'narrow', false],
		]) {
			await view(w, h, dark)
			await prepare(size === 'narrow')
			await pause(300)
			await shot(`${size}-${dark ? 'dark' : 'light'}-${name}`)
		}
		await view(1440, 900, false)
	}
	const openAnim = async (name) => {
		await js(`(await import('/layout.js')).openAnimation(${JSON.stringify(name)}); return true`)
		await wait(
			`${name}'s tab shown`,
			`${tabOf(name)}?.querySelector('[role=tab]').getAttribute('aria-selected') === 'true'`,
		)
		await wait(`${name} running`, "/ s \\/ /.test(document.getElementById('preview-time').textContent)", 20_000)
	}

	await view(1440, 900, false)

	await scenario('R1-TIMELINE', async () => {
		await fresh(`/animation/${B}`)
		await wait(`${B} running`, "/ s \\/ /.test(document.getElementById('preview-time').textContent)", 20_000)
		const bar = await js(
			"const s = document.getElementById('preview-scrub'), st = document.getElementById('preview-stage'); const a = s.getBoundingClientRect(), b = st.getBoundingClientRect(); return { shown: s.getClientRects().length > 0 && getComputedStyle(s).visibility !== 'hidden', disabled: s.disabled, max: Number(s.max), step: Number(s.step), w: Math.round(a.width), stageW: Math.round(b.width), below: Math.round(a.top - b.bottom) }",
		)
		if (!bar.shown || bar.disabled) throw new Error(`the timeline is not usable : ${JSON.stringify(bar)}`)
		if (bar.max !== 2 || Math.abs(bar.step - 1 / 30) > 1e-6)
			throw new Error(`max ${bar.max} / step ${bar.step} : want 2 s and 1/30`)
		if (Math.abs(bar.w - bar.stageW) > 2 || bar.below < 0 || bar.below > 16)
			throw new Error(`not under the stage at its width : ${JSON.stringify(bar)}`)
		// A real drag : from the start to three quarters of the bar (nothing modal over it).
		await closeDialogs()
		await pause(200)
		const over = await js(
			"const r = document.getElementById('preview-scrub').getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return e?.id || e?.tagName",
		)
		if (over !== 'preview-scrub') throw new Error(`the timeline is under ${over}`)
		const r = await centre('#preview-scrub')
		const y = r.y
		const x0 = r.left + 8
		const x1 = r.left + 8 + (r.width - 16) * 0.75
		await mouse('mousePressed', x0, y, { button: 'left', clickCount: 1 })
		for (let i = 1; i <= 8; i++) await mouse('mouseMoved', x0 + ((x1 - x0) * i) / 8, y, { button: 'left', buttons: 1 })
		await mouse('mouseReleased', x1, y, { button: 'left', clickCount: 1 })
		const state =
			"JSON.stringify({ paused: document.getElementById('preview-play').dataset.paused, time: document.getElementById('preview-time').textContent, value: document.getElementById('preview-scrub').value, dialog: !!document.querySelector('dialog[open]') })"
		try {
			await wait(
				'paused near 1.5 s',
				"document.getElementById('preview-play').dataset.paused === 'true' && Math.abs(parseFloat(document.getElementById('preview-time').textContent) - 1.5) < 0.1",
				8_000,
			)
		} catch (e) {
			throw new Error(`${e.message} — after the drag : ${await js(`return ${state}`)}`)
		}
		await pause(500)
		const shown = await js(
			"return { time: document.getElementById('preview-time').textContent, image: document.getElementById('preview-image').textContent, value: Number(document.getElementById('preview-scrub').value) }",
		)
		const t = parseFloat(shown.time)
		const want = `image ${Math.floor(t * 30 + 1e-6) + 1} / 60`
		if (shown.image !== want) throw new Error(`« ${shown.image} » for ${shown.time} : want « ${want} »`)
		if (Math.abs(shown.value - t) > 1e-3) throw new Error(`the bar at ${shown.value}, the time ${t}`)
		await shoot3('timeline')
		return `${JSON.stringify(bar)} ; after the drag : ${shown.time} · ${shown.image}`
	})

	await scenario('R2-TAB-ROW-CUT', async () => {
		await fresh()
		for (const n of [A, B]) await openAnim(n)
		for (const v of ['terminal', 'terminal', 'files', 'files', 'gallery']) {
			await js(`document.querySelector('.menu [data-open="${v}"]').click(); return true`)
			await pause(250)
		}
		await js("(await import('/layout.js')).openPage('exemple'); return true")
		await wait(
			'the page tab shown',
			"document.querySelector('.tabs [aria-selected=true]')?.dataset.tab === 'page:exemple'",
		)
		// B in the middle of the row, shown.
		await js(`${tabOf(B)}.querySelector('[role=tab]').click(); return true`)
		await wait(`${B} shown`, `${tabOf(B)}.querySelector('[role=tab]').getAttribute('aria-selected') === 'true'`)
		const measure = () =>
			js(
				`const row = document.querySelector('.panel-head .tabs'); const r = row.getBoundingClientRect(); const a = document.querySelector('.tabs .tab-item:has([aria-selected=true])').getBoundingClientRect(); const fade = parseFloat(getComputedStyle(row).scrollPaddingLeft) || 0; return { cut: row.dataset.cut, mask: getComputedStyle(row).maskImage || getComputedStyle(row).webkitMaskImage, row: [Math.round(r.left), Math.round(r.right)], active: [Math.round(a.left), Math.round(a.right)], fade, count: document.getElementById('tabs-count').textContent }`,
			)
		const check = (m, where) => {
			if (!m.cut) throw new Error(`${where} : ${JSON.stringify(m)} — the row should overflow here`)
			if (!m.mask || m.mask === 'none') throw new Error(`${where} : a cut row without its fade (${m.mask})`)
			// The tab shown : whole, and clear of the fade (1 px of rounding).
			if (m.active[0] < m.row[0] - 1 || m.active[1] > m.row[1] + 1)
				throw new Error(`${where} : the tab shown is cut ${JSON.stringify(m)}`)
		}
		await pause(500)
		const wide = await measure()
		check(wide, 'beside the chat, 1440')
		await view(400, 800, false)
		await pause(600)
		const narrow = await measure()
		check(narrow, '400 px')
		await view(1440, 900, false)
		await shoot3('tab-row', async () => {
			await js(`${tabOf(B)}.scrollIntoView({ block: 'nearest', inline: 'nearest' }); return true`)
		})
		return `1440 ${JSON.stringify(wide)} ; 400 ${JSON.stringify(narrow)}`
	})

	await scenario('R3-TAB-KEYS', async () => {
		const stops = await js(
			"return [...document.querySelectorAll('.panel-head .tabs button')].filter(b => b.tabIndex >= 0).map(b => b.className || b.querySelector('.tab-label')?.textContent)",
		)
		if (stops.length !== 1) throw new Error(`Tab stops in the row : ${JSON.stringify(stops)} — want the tab shown only`)
		await js(`${tabOf(B)}.querySelector('[role=tab]').focus(); return true`)
		await key('ArrowRight')
		const focused = await js(
			"const a = document.activeElement; return a.getAttribute('role') === 'tab' ? a.querySelector('.tab-label').textContent : a.tagName",
		)
		const shownBefore = await js(`return ${label}`)
		if (focused === shownBefore) throw new Error(`→ did not move the focus (${focused})`)
		await key('Enter', { text: '\r' })
		await wait(`Entrée shows « ${focused} »`, `${label} === ${JSON.stringify(focused)}`)
		await shoot3('tab-keys', async () =>
			js(
				`const b = [...document.querySelectorAll('.tabs [role=tab]')].find(b => b.querySelector('.tab-label').textContent === ${JSON.stringify(focused)}); b.focus(); b.scrollIntoView({ inline: 'nearest' }); return true`,
			),
		)
		const before = await js("return document.querySelectorAll('.tabs .tab-item').length")
		await key('Delete')
		await wait(
			'Suppr closed it',
			`document.querySelectorAll('.tabs .tab-item').length === ${before - 1} && ![...document.querySelectorAll('.tabs .tab-label')].some(l => l.textContent === ${JSON.stringify(focused)})`,
		)
		const after = await js(
			"const a = document.activeElement; return a.getAttribute('role') === 'tab' && a.getAttribute('aria-selected') === 'true'",
		)
		if (!after)
			throw new Error(
				`after Suppr the focus is not on the tab shown : ${await js("const a = document.activeElement; return a.tagName + '#' + a.id + '.' + a.className + ' ' + (a.getAttribute('role') || '') + ' ' + (a.textContent || '').slice(0, 40)")}`,
			)
		return `→ ${shownBefore} → ${focused} ; Entrée showed it ; Suppr closed it, focus on the tab shown`
	})

	await scenario('R4-ANIM-TITLE', async () => {
		const want = titleIn(A)
		if (!want) throw new Error(`${A} has no <title> in WORK`)
		await openAnim(A)
		await wait(
			`the tab reads « ${want} »`,
			`${tabOf(A)}.querySelector('.tab-label').textContent === ${JSON.stringify(want)}`,
		)
		const tip = await js(`return ${tabOf(A)}.querySelector('[role=tab]').title`)
		if (tip !== `${want} — animations/${A}/`) throw new Error(`tooltip « ${tip} »`)
		const fit = await js(
			`const l = ${tabOf(A)}.querySelector('.tab-label'); return l.getClientRects().length ? (l.scrollWidth <= l.clientWidth + 1 ? 'whole' : 'ends in …') : 'not drawn'`,
		)
		if (fit === 'not drawn') throw new Error('the tab label is not drawn')
		const path = await js('return location.pathname')
		if (path !== `/animation/${A}`) throw new Error(`URL ${path} : the folder stays the address`)
		await shoot3('anim-title', async () => js(`${tabOf(A)}.scrollIntoView({ inline: 'nearest' }); return true`))
		return `« ${want} » (${fit} at 1440), tooltip « ${tip} », URL ${path}`
	})

	await scenario('R5-EDITOR-DIRTY', async () => {
		const original = readFileSync(join(WORK, CLAUDE_MD), 'utf8')
		await js(`(await import('/files.js')).editInPanel(${JSON.stringify(CLAUDE_MD)}); return true`)
		await wait(
			'the editor loaded',
			"!!document.querySelector('[data-panel=editor] .editor-text') && !document.querySelector('[data-panel=editor] .editor-text').disabled",
		)
		const dot = () =>
			js(
				`const t = ${tabOf(`work:${CLAUDE_MD}`)}; const d = t?.querySelector('.tab-dirty'); return d ? { shown: d.getClientRects().length > 0 && d.getBoundingClientRect().width >= 5, bg: getComputedStyle(d).backgroundColor, name: t.querySelector('[role=tab]').getAttribute('aria-label'), tip: t.querySelector('[role=tab]').title } : null`,
			)
		if (await dot()) throw new Error('a dot before any typing')
		await press('[data-panel=editor] .editor-text')
		await js(
			"const t = document.querySelector('[data-panel=editor] .editor-text'); t.setSelectionRange(t.value.length, t.value.length); return true",
		)
		await conn.send('Input.insertText', { text: '\nNote du walk, jamais enregistrée.' }, sid)
		await pause(300)
		const on = await dot()
		if (!on?.shown || /rgba\(0, 0, 0, 0\)|transparent/.test(on.bg))
			throw new Error(`no visible dot : ${JSON.stringify(on)}`)
		if (on.name !== 'CLAUDE.md, non enregistré' || on.tip !== `${CLAUDE_MD} — non enregistré`)
			throw new Error(`label / tooltip : ${JSON.stringify(on)}`)
		await shoot3('editor-dirty', async () =>
			js(`${tabOf(`work:${CLAUDE_MD}`)}.scrollIntoView({ inline: 'nearest' }); return true`),
		)
		// Back to the text on disk : the dot goes ; nothing was saved.
		await js(
			`const t = document.querySelector('[data-panel=editor] .editor-text'); t.value = ${JSON.stringify(original)}; t.dispatchEvent(new Event('input', { bubbles: true })); return true`,
		)
		await wait('the dot gone', `!${tabOf(`work:${CLAUDE_MD}`)}.querySelector('.tab-dirty')`)
		if (readFileSync(join(WORK, CLAUDE_MD), 'utf8') !== original) throw new Error(`${CLAUDE_MD} changed on disk`)
		await js(`${tabOf(`work:${CLAUDE_MD}`)}.querySelector('.tab-close').click(); return true`)
		await wait(
			'the editor tab closed (nothing to ask)',
			`!${tabOf(`work:${CLAUDE_MD}`)} && !document.querySelector('dialog[open]')`,
		)
		return `dot ${on.bg}, « ${on.name} », « ${on.tip} » ; gone once the text is back ; file untouched`
	})

	await scenario('R6-EXPORT-LEAVE', async () => {
		const leaving = () =>
			js("const e = new Event('beforeunload', { cancelable: true }); dispatchEvent(e); return e.defaultPrevented")
		await openAnim(B)
		if (await leaving()) throw new Error('the page asks to leave with no export running')
		await js(
			"const f = document.getElementById('export-format'); f.value = 'webm'; f.dispatchEvent(new Event('change', { bubbles: true })); const b = document.getElementById('export-blur'); b.value = '4'; b.dispatchEvent(new Event('change', { bubbles: true })); return true",
		)
		await press('#export-start')
		await wait(
			'the export running',
			"[...document.querySelectorAll('#exports-list .export-job')].some(j => j.dataset.state === 'running')",
			10_000,
		)
		const asked = await leaving()
		if (!asked) throw new Error('leaving during the export is not asked')
		await press('#exports-toggle')
		await wait('the Exports popover', "!document.getElementById('exports-pop').hidden")
		await shot('wide-light-export-running')
		await wait(
			'the export done (WebM, blur ×4, about 10 s)',
			"[...document.querySelectorAll('#exports-list .export-job')].some(j => j.dataset.state === 'done')",
			90_000,
		)
		const link = await js(
			"const a = [...document.querySelectorAll('#exports-list .export-job[data-state=done] a.button')].find(a => a.getClientRects().length); return a ? a.textContent + ' ' + a.href : null",
		)
		if (!link) throw new Error('no « Télécharger » shown once done')
		const after = await leaving()
		if (after) throw new Error('still asked once everything is done')
		await shoot3('export-done', async () => {
			if (await js("return document.getElementById('exports-pop').hidden"))
				await js("document.getElementById('exports-toggle').click(); return true")
		})
		await js("document.getElementById('exports-close').click(); return true")
		return `asked while running ; done : ${link} ; not asked after`
	})

	await scenario('R7-SHORTCUT-SWAP', async () => {
		const open = async () => {
			await closeDialogs()
			await js("(await import('/settings.js')).openSettings('shortcuts'); return true")
			await wait(
				'Raccourcis',
				"document.getElementById('settings').open && !!document.querySelector('.shortcut-key[data-id=gallery]')",
			)
		}
		await open()
		// From the default keys, whatever this browser kept.
		await press('#shortcut-reset-all')
		await press('.shortcut-key[data-id="gallery"]')
		await key('F', { code: 'KeyF' })
		const msg = await js(
			"const m = document.getElementById('shortcut-msg'); const b = m.querySelector('button.shortcut-swap'); return { text: m.textContent, shown: !m.hidden, button: !!b && b.getClientRects().length > 0 }",
		)
		if (!msg.shown || !msg.button || !/« Fichiers » prendra G/.test(msg.text))
			throw new Error(`the offer : ${JSON.stringify(msg)}`)
		await shoot3('shortcut-offer', async (narrow) => {
			if (!(await js("return !document.getElementById('shortcut-msg').hidden")))
				throw new Error('the message went away on resize')
			if (narrow) await js("document.getElementById('shortcut-msg').scrollIntoView({ block: 'nearest' }); return true")
		})
		await press('#shortcut-msg button.shortcut-swap')
		const keys = await js(
			"return document.querySelector('.shortcut-key[data-id=gallery]').textContent + ' / ' + document.querySelector('.shortcut-key[data-id=files]').textContent",
		)
		if (keys !== 'F / G') throw new Error(`after Échanger : Galerie / Fichiers = ${keys}`)
		await shot('wide-light-shortcut-swapped')
		await press('#shortcut-reset-all')
		const back = await js(
			"return document.querySelector('.shortcut-key[data-id=gallery]').textContent + ' / ' + document.querySelector('.shortcut-key[data-id=files]').textContent",
		)
		await closeDialogs()
		if (back !== 'G / F') throw new Error(`« Tout remettre par défaut » : ${back}`)
		return `${msg.text} → ${keys} → reset ${back}`
	})

	await scenario('R8-HELP-INSTALL', async () => {
		const open = async () => {
			await closeDialogs()
			await js("document.dispatchEvent(new CustomEvent('anim:help', { detail: 'launch' })); return true")
			await wait(
				'Aide › Lancer',
				"document.getElementById('help').open && !document.getElementById('help-launch').hidden",
			)
		}
		await open()
		const first = await js(
			"const box = document.getElementById('help-launch'); const f = box.querySelector('.launch-install'); const code = f.querySelector('code'); const b = f.querySelector('button'); const top = box.getBoundingClientRect().top; return { cls: f.className, title: f.querySelector('h3')?.textContent, code: code?.textContent, copy: b?.textContent, sentence: f.querySelector('p')?.textContent, codeTop: Math.round(code.getBoundingClientRect().top - top), visible: code.getClientRects().length > 0 }",
		)
		if (first.cls !== 'launch-install' || first.copy !== 'Copier' || !first.visible)
			throw new Error(`the first block : ${JSON.stringify(first)}`)
		// The line follows the browser's system : PowerShell on Windows, a terminal on macOS / Linux.
		if (
			!/^(irm https:\/\/raw\.githubusercontent\.com\/meitogi\/anim-studio\/main\/install\.ps1 \| iex|curl -fsSL https:\/\/raw\.githubusercontent\.com\/meitogi\/anim-studio\/main\/install\.sh \| bash)$/.test(
				first.code,
			)
		)
			throw new Error(`the install line : ${first.code}`)
		if (
			!/^Colle-la dans (PowerShell|un terminal) : elle installe le studio ou le met à jour, puis ouvre la page/.test(
				first.sentence,
			)
		)
			throw new Error(`the sentence : ${first.sentence}`)
		// 0.2 puts the two version numbers above it (one line) : the install line comes right after.
		if (first.codeTop > 100)
			throw new Error(`the install line starts ${first.codeTop} px down the tab : not the first thing`)
		await shoot3('help-install', open)
		await closeDialogs()
		return first
	})
}
