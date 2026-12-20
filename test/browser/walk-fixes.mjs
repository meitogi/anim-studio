// The fixes of the expert walk, each asserted then pictured wide 1440 light +
// dark and narrow 400 : Aide › Bibliothèques (order, nothing cut), the rail's
// project names whole (buttons on hover / focus), Fichiers › Claude (the
// person's two entries, the rest folded), the narrow header's token badge,
// Réglages beside the stage (« Enregistrer » on the title's line), the
// Galerie header on one row, Aperçu's play button and Space after a click on
// the picture, « Exporter » on the selects' row, the file pickers in the Tab
// order, and no single-letter shortcut while typing in a field, the editor or
// a page. No token ; nothing written on disk (the Réglages change is undone).
//
// Run (instance b) :
//   CDP_INSTANCE=b AGENT_BROWSER_ORIGINS="$(sed -n 's/^AGENT_BROWSER_ORIGINS=//p' /workspace/.devcontainer/.env)" \
//   node /opt/devcontainer/base/skills/visual-loop/scripts/e2e.mjs \
//     --suite test/browser/walk-fixes.mjs \
//     --proofs .tmp/proofs/walk-fixes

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
	const top = (sel) =>
		js(
			`const e = document.querySelector(${JSON.stringify(sel)}); return e ? Math.round(e.getBoundingClientRect().top) : null`,
		)
	const key = async (k, code, vk, text) => {
		for (const type of ['keyDown', 'keyUp'])
			await conn.send(
				'Input.dispatchKeyEvent',
				{ type, key: k, code, windowsVirtualKeyCode: vk, text: type === 'keyDown' ? text : undefined },
				sid,
			)
		await pause(200)
	}
	const mouse = async (x, y, press) => {
		await conn.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }, sid)
		if (press)
			for (const type of ['mousePressed', 'mouseReleased'])
				await conn.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }, sid)
		await pause(250)
	}
	/** wide light, wide dark, narrow light (and narrow dark when `narrowDark`) pictures of the state `setup` builds. */
	const pictures = async (name, setup, narrowDark = false) => {
		for (const [w, h, dark, label] of [
			[1440, 900, false, 'wide-light'],
			[1440, 900, true, 'wide-dark'],
			[400, 800, false, 'narrow-light'],
			...(narrowDark ? [[400, 800, true, 'narrow-dark']] : []),
		]) {
			await view(w, h, dark)
			if (setup) await setup(w)
			await shot(`${label}-${name}`)
		}
		await view(1440, 900, false)
	}

	await scenario('F1-LIBRARIES', async () => {
		await view(1440, 900, false)
		await go('/')
		const open = async () => {
			await closeDialogs()
			await js("document.dispatchEvent(new CustomEvent('anim:help', { detail: 'libraries' })); return true")
			await wait(
				'Aide › Bibliothèques',
				"document.getElementById('help').open && document.querySelectorAll('#help-libraries-rows tr').length > 10",
			)
		}
		await open()
		const names = await js(
			"return [...document.querySelectorAll('#help-libraries-rows tr')].map(r => r.cells[0].textContent.trim())",
		)
		if (names.slice(0, 5).join() !== 'three,gsap,pixi.js,lottie-web,d3')
			throw new Error(`first rows ${names.slice(0, 5)}`)
		const firstFont = names.findIndex((n) => n.startsWith('@fontsource/'))
		if (firstFont < 0 || names.slice(firstFont).some((n) => !n.startsWith('@fontsource/')))
			throw new Error(`fonts not grouped at the end : ${names.join(', ')}`)
		const fit = await js(
			"const t = document.querySelector('#help .lib-table'); return { scroll: t.scrollWidth, client: t.clientWidth }",
		)
		if (fit.scroll > fit.client + 1) throw new Error(`the table is wider than the dialog : ${JSON.stringify(fit)}`)
		await pictures('help-libraries', open)
		await closeDialogs()
		return `${names.slice(0, 6).join(', ')} … ${names.slice(-2).join(', ')} ; table ${fit.scroll}/${fit.client} px`
	})

	await scenario('F2-RAIL-NAMES', async () => {
		await view(1440, 900, false)
		await go('/')
		await wait('the projects in the rail', "document.querySelectorAll('#session-list .project-title').length >= 2")
		const cut = await js(
			"return [...document.querySelectorAll('#session-list .project-title')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.textContent)",
		)
		if (cut.length) throw new Error(`project names cut : ${cut}`)
		const hiddenAtRest = await js("return getComputedStyle(document.querySelector('.project-actions')).opacity")
		if (hiddenAtRest !== '0') throw new Error(`the buttons show at rest (opacity ${hiddenAtRest})`)
		await shot('wide-light-rail-rest')
		const row = await js(
			'const r = document.querySelector(\'li.project[data-nom="ultra-transformes"] .project-row\').getBoundingClientRect(); return { x: r.left + 40, y: r.top + r.height / 2 }',
		)
		await mouse(row.x, row.y)
		const shown = await js(
			'return getComputedStyle(document.querySelector(\'li.project[data-nom="ultra-transformes"] .project-actions\')).opacity',
		)
		if (shown !== '1') throw new Error(`hover does not show the buttons (opacity ${shown})`)
		await shot('wide-light-rail-hover')
		await view(1440, 900, true)
		await shot('wide-dark-rail-hover')
		await mouse(900, 400)
		await view(1440, 900, false)
		// Keyboard : Tab onto the fold button, then on to the project's own buttons.
		await js('document.querySelector(\'li.project[data-nom="nitrites"] .project-fold\').focus(); return true')
		await key('Tab', 'Tab', 9)
		const focused = await js(
			"return document.activeElement.className + ' ' + getComputedStyle(document.activeElement.closest('.project-actions') || document.body).opacity",
		)
		if (!/^project-claude 1$/.test(focused)) throw new Error(`Tab from the name : ${focused}`)
		await shot('wide-light-rail-keyboard')
		await view(400, 800, false)
		await click('#rail-open')
		await pause(400)
		const cutNarrow = await js(
			"return [...document.querySelectorAll('#session-list .project-title')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.textContent)",
		)
		await shot('narrow-light-rail-drawer')
		await click('#rail-open')
		if (cutNarrow.length) throw new Error(`project names cut in the drawer : ${cutNarrow}`)
		return 'names whole ; buttons on hover and on Tab'
	})

	await scenario('F3-FILES-CLAUDE', async () => {
		await view(1440, 900, false)
		await go('/fichiers/?racine=claude')
		await js(
			"const d = document.getElementById('root-claude'); if (!d.open) d.querySelector('summary').click(); return true",
		)
		await wait('« Claude » listed', "!!document.querySelector('#claude-list > .tech-group')")
		const top = await js(
			"return [...document.querySelectorAll('#claude-list > li')].map(l => l.classList.contains('tech-group') ? 'GROUP:' + l.querySelector('summary').textContent : l.querySelector('.label').textContent)",
		)
		if (
			top.length !== 3 ||
			top[0] !== 'CLAUDE.md' ||
			top[1] !== 'memory' ||
			!top[2].startsWith('GROUP:Fichiers techniques de Claude (')
		)
			throw new Error(`top of « Claude » : ${JSON.stringify(top)}`)
		if (await js("return document.querySelector('#claude-list > .tech-group > details').open"))
			throw new Error('the technical files are not folded')
		await pictures('files-claude', async () => {
			await js("document.getElementById('root-claude').open = true; return true")
		})
		await click('#claude-list > .tech-group > details > summary')
		await pause(300)
		await shot('wide-light-files-claude-technical-open')
		await click('#claude-list > .tech-group > details > summary')
		return top.join(' | ')
	})

	await scenario('F4-NARROW-HEADER', async () => {
		const out = []
		for (const dark of [false, true]) {
			await view(400, 800, dark)
			await go('/')
			const m = await js(
				"const b = document.getElementById('token-badge'), brand = document.querySelector('.top .brand'); return { badge: b.textContent, cut: b.scrollWidth > b.clientWidth + 1, brandCut: brand.scrollWidth > brand.clientWidth + 1, docW: document.documentElement.scrollWidth, sessions: document.getElementById('rail-open').getAttribute('aria-label'), menu: document.getElementById('menu-toggle').getAttribute('aria-label') }",
			)
			if (m.cut || m.brandCut || m.docW > 400) throw new Error(`narrow header : ${JSON.stringify(m)}`)
			await shot(`narrow-${dark ? 'dark' : 'light'}-header`)
			await click('#menu-toggle')
			await pause(300)
			await shot(`narrow-${dark ? 'dark' : 'light'}-menu`)
			await click('#menu-toggle')
			out.push(m)
		}
		await view(1440, 900, false)
		await shot('wide-light-header')
		return JSON.stringify(out[0])
	})

	await scenario('F5-PARAMS-BESIDE', async () => {
		await view(1440, 900, false)
		await go('/animation/exemple?grand')
		await wait('Réglages loaded', "document.getElementById('params').dataset.params === 'some'")
		await js(
			"const i = document.getElementById('param-titre'); i.value = i.value + ' !'; i.dispatchEvent(new Event('input', { bubbles: true })); return true",
		)
		await wait('« Non enregistré »', "/Non enregistré/.test(document.getElementById('params-state').textContent)")
		const beside = await js(
			"return document.getElementById('params').getBoundingClientRect().left >= document.getElementById('preview-stage').getBoundingClientRect().right",
		)
		if (!beside) throw new Error('Réglages not beside the stage at 1440 en grand')
		const fold = await top('#params-fold')
		const save = await top('#params-save')
		if (Math.abs(fold - save) > 4)
			throw new Error(`« Enregistrer » not on the title's line : fold ${fold}, save ${save}`)
		await pictures('params-beside', async (w) => {
			if (w < 800) await js("document.getElementById('params').scrollIntoView({ block: 'start' }); return true")
		})
		await click('#params-reset')
		return `fold top ${fold}, Enregistrer top ${save}`
	})

	await scenario('F6-GALLERY-HEAD', async () => {
		await view(1440, 900, false)
		await go('/galerie')
		await wait('cards', "document.querySelectorAll('#gallery-list .anim-card').length > 0")
		// One row : every visible item's middle within 8 px of the others'.
		const mids = await js(
			"return [...document.querySelector('.gallery-head').children].map(e => e.getBoundingClientRect()).filter(r => r.height > 0).map(r => Math.round(r.top + r.height / 2))",
		)
		const spread = Math.max(...mids) - Math.min(...mids)
		if (spread > 8) throw new Error(`Galerie header on several rows : middles ${mids}`)
		await pictures('gallery')
		return `one row (middles ${mids})`
	})

	await scenario('F7-PREVIEW-TRANSPORT', async () => {
		await view(1440, 900, false)
		await go('/animation/exemple')
		await wait('the animation info', "/\\/ \\d/.test(document.getElementById('preview-time').textContent)")
		// The export bar : « Exporter » on the selects' row at the default panel width.
		const fmt = await top('#export-format')
		const exp = await top('#export-start')
		if (Math.abs(fmt - exp) > 4) throw new Error(`« Exporter » under the selects : ${fmt} / ${exp}`)
		// A reopened tab keeps its play state (preview.js resume) : playing first, if an earlier run left it paused.
		if (await js("return document.getElementById('preview-play').dataset.paused === 'true'")) {
			await click('#preview-play')
			await pause(300)
		}
		// The play button pauses ; the clock stops.
		await click('#preview-play')
		await pause(300)
		const a = await js(
			"return [document.getElementById('preview-play').dataset.paused, document.getElementById('preview-time').textContent]",
		)
		await pause(700)
		const b = await js("return document.getElementById('preview-time').textContent")
		if (a[0] !== 'true' || a[1] !== b) throw new Error(`the play button did not pause : ${a} → ${b}`)
		await shot('wide-light-preview-paused')
		await click('#preview-play')
		// A click on the picture, then Space : paused.
		const st = await js(
			"const r = document.getElementById('preview-stage').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }",
		)
		await mouse(st.x, st.y, true)
		await pause(300)
		const focus = await js('return document.activeElement.id')
		await key(' ', 'Space', 32, ' ')
		await pause(300)
		const t1 = await js(
			"return [document.getElementById('preview-play').dataset.paused, document.getElementById('preview-time').textContent]",
		)
		await pause(700)
		const t2 = await js("return document.getElementById('preview-time').textContent")
		if (focus !== 'preview-stage' || t1[0] !== 'true' || t1[1] !== t2)
			throw new Error(`Space after a click on the picture : focus ${focus}, ${t1} → ${t2}`)
		await key('ArrowRight', 'ArrowRight', 39)
		await pause(300)
		const t3 = await js("return document.getElementById('preview-time').textContent")
		if (t3 === t2) throw new Error('→ did not step a frame')
		await pictures('preview', null, true)
		// Export status on its own line.
		await js(
			"const b = document.getElementById('export-blur'); b.value = '4'; b.dispatchEvent(new Event('change')); return true",
		)
		await pause(200)
		const st2 = await js(
			"const s = document.getElementById('export-status').getBoundingClientRect(), e = document.getElementById('export-start').getBoundingClientRect(); return { below: s.top >= e.bottom - 1, text: document.getElementById('export-status').textContent }",
		)
		if (!st2.below) throw new Error(`the status sits beside « Exporter » : ${JSON.stringify(st2)}`)
		await shot('wide-light-export-status')
		await js(
			"const b = document.getElementById('export-blur'); b.value = ''; b.dispatchEvent(new Event('change')); return true",
		)
		return `paused ${t1[1]} ; → ${t3} ; Exporter on row ${exp}`
	})

	await scenario('F8-KEYBOARD-PICKERS', async () => {
		await view(1440, 900, false)
		await go('/galerie')
		await js("document.getElementById('gallery-sort').focus(); return true")
		await key('Tab', 'Tab', 9)
		const add = await js('return document.activeElement.textContent.trim()')
		if (add !== '+ Ajouter des fichiers') throw new Error(`Tab after the sort : « ${add} »`)
		await shot('wide-light-gallery-add-focused')
		// From the prompt, Tab goes to « Joindre » (the prompt keeps Tab only while the @ list is open).
		await go('/')
		// A new session : the session shown may be gated (a shipped example, a cold one), its box hidden (gate.js).
		await js("document.getElementById('new-session').click(); return true")
		await pause(800)
		await js("document.getElementById('prompt').focus(); return true")
		await key('Tab', 'Tab', 9)
		const joindre = await js('return document.activeElement.textContent.trim()')
		if (joindre !== 'Joindre') throw new Error(`Tab after the prompt : « ${joindre} »`)
		await shot('wide-light-joindre-focused')
		return `gallery : ${add} ; composer : Joindre focusable`
	})

	await scenario('F9-KEYS-IN-FIELDS', async () => {
		await view(1440, 900, false)
		const panel = () =>
			js(
				"return document.getElementById('side-panel').hidden ? null : document.querySelector('.tabs [aria-selected=true]')?.dataset.tab",
			)
		const out = {}
		await go('/pages')
		await wait('the Pages search field', "!!document.querySelector('.view-search[data-view=pages] input')")
		await js("document.querySelector('.view-search[data-view=pages] input').focus(); return true")
		await key('G', 'KeyG', 71, 'g')
		out.search = await panel()
		await js(
			"const i = document.querySelector('.view-search[data-view=pages] input'); i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); return true",
		)
		await go('/editeur/projects/nitrites/CLAUDE.md')
		await wait(
			'the editor',
			"!!document.querySelector('.editor-text') && !document.querySelector('.editor-text').disabled",
		)
		await js("const t = document.querySelector('.editor-text'); t.focus(); t.setSelectionRange(0, 0); return true")
		await key('G', 'KeyG', 71, 'g')
		out.editor = await panel()
		await js(
			"const t = document.querySelector('.editor-text'); t.value = t.value.replace(/^g/, ''); t.dispatchEvent(new Event('input', { bubbles: true })); return true",
		)
		await go('/page/exemple')
		await wait('the page frame', "[...document.querySelectorAll('.page-frame')].some(f => f.getClientRects().length)")
		await pause(1200)
		const box = await js(
			"const f = [...document.querySelectorAll('.page-frame')].find(x => x.getClientRects().length); const r = f.getBoundingClientRect(); return { x: r.left + 120, y: r.top + 160 }",
		)
		await mouse(box.x, box.y, true)
		await key('G', 'KeyG', 71, 'g')
		out.page = await panel()
		await js('document.activeElement.blur(); return true')
		await go('/')
		await js("document.getElementById('prompt').focus(); return true")
		await key('G', 'KeyG', 71, 'g')
		out.prompt = await panel()
		await js(
			"const p = document.getElementById('prompt'); p.value = ''; p.dispatchEvent(new Event('input', { bubbles: true })); p.blur(); return true",
		)
		if (out.search !== 'pages' || out.editor !== 'editor' || out.page !== 'page:exemple' || out.prompt !== null)
			throw new Error(`a shortcut fired while typing : ${JSON.stringify(out)}`)
		// And outside a field, G does open Galerie.
		await js('document.activeElement.blur(); return true')
		await key('G', 'KeyG', 71, 'g')
		out.free = await panel()
		if (out.free !== 'gallery') throw new Error(`G outside a field : ${out.free}`)
		return JSON.stringify(out)
	})
}
