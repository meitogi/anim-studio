// Browser suite for the dialogs' scroll areas, the panel tabs' × and the
// clearer theme — no token needed. Same framing before and after the change,
// so the two runs pair by label in the contact sheets :
//   P1-PICTURES  Paramètres (each tab), Aide (each tab), a confirm dialog, the
//                Exports popover, the panel with Terminal open, the studio
//                wide 1440 with chat + Galerie, Aperçu with its export bar —
//                light and dark ; 400 wide for Paramètres and the panel.
//   D-*          one step per dialog / popover : at 1440×900 and 1280×720,
//                every visible scroll container has scrollHeight <=
//                clientHeight and scrollWidth <= clientWidth, and a tabbed
//                dialog keeps one width across its tabs.
//   T1-TAB-CLOSE (after only) the × of Fichiers / Vidéos / Terminal / Pages.
//   F1-FLIGHT    (after only) frames of the export's flight to « Exports ».
//
// Precondition : the stack up (compose project anim-studio) and
// `node scripts/dev-forward.mjs` on localhost:26300-26302.
//
// Run (instance b) :
//   CDP_INSTANCE=b \
//   AGENT_BROWSER_ORIGINS="$(sed -n 's/^AGENT_BROWSER_ORIGINS=//p' /workspace/.devcontainer/.env)" \
//   node /opt/devcontainer/base/skills/visual-loop/scripts/e2e.mjs \
//     --suite test/browser/polish2.mjs \
//     --proofs .tmp/proofs/polish2 --set phase=after
//
// The pictures emulate the always-visible scrollbars of the host Mac with a
// ::-webkit-scrollbar style (a box with its own scrollbar-width / -color
// ignores it and shows its own) ; the D-* steps measure the boxes and do not
// depend on how a scrollbar is drawn.

import { STUDIO } from './env.mjs'

export const meta = {
	url: `${STUDIO}/`,
	login: false,
	ready: "document.getElementById('link-state')?.dataset.up === 'true' && !!document.getElementById('settings')",
	player: {},
}

const CLASSIC =
	'::-webkit-scrollbar{width:15px;height:15px;background:#e8e8e8}::-webkit-scrollbar-thumb{background:#a0a0a0;border:3px solid #e8e8e8;border-radius:8px}'

export default async (ctx) => {
	const { js, scenario, shot, conn, sid } = ctx
	const after = ctx.args?.phase !== 'before'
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
	const closeDialogs = () =>
		js(
			"for (const d of document.querySelectorAll('dialog[open]')) d.close(); for (const p of ['exports-pop', 'pages-pop']) { const e = document.getElementById(p); if (!e.hidden) document.getElementById(p === 'exports-pop' ? 'exports-toggle' : 'pages-toggle').click() } return true",
		)
	const closePanel = () =>
		js(
			"const p = document.getElementById('side-panel'); if (!p.hidden) document.getElementById('panel-close').click(); return true",
		)
	const openView = async (view) => {
		await js(`const m = await import('/layout.js'); m.openPanel(${JSON.stringify(view)}); return true`)
		await wait(
			`panel on ${view}`,
			`!document.getElementById('side-panel').hidden && document.querySelector('.tabs [aria-selected=true]')?.dataset.tab === ${JSON.stringify(view)}`,
		)
	}
	const openDialog = async (id, tab) => {
		await click(`header.top > [data-open-${id === 'settings' ? 'settings' : 'help'}]`)
		await wait(`${id} open`, `document.getElementById('${id}').open`)
		if (tab) {
			await click(`#${id} [role=tab][data-tab="${tab}"]`)
			await wait(`${id} › ${tab}`, `!document.querySelector('#${id} [role=tabpanel][data-tab="${tab}"]').hidden`)
		}
		await pause(150)
	}
	const openConfirm = async () => {
		await js(
			"import('/confirm.js').then(m => m.confirmBox('Supprimer « exemple » ?', 'Le dossier animations/exemple/ et tout ce qu’il contient. Pas de corbeille : c’est définitif.')); return true",
		)
		await wait('the confirm dialog', "!!document.querySelector('dialog.confirm-dialog[open]')")
	}
	const openExports = async () => {
		await click('#exports-toggle')
		await wait('the Exports popover', "!document.getElementById('exports-pop').hidden")
	}
	/** Every visible box under `sel` (itself included) that scrolls, or would show a scrollbar : overflow auto / scroll with more content than room. */
	const overflow = (sel) =>
		js(`
    const root = document.querySelector(${JSON.stringify(sel)})
    if (!root) throw new Error('no ' + ${JSON.stringify(sel)})
    const name = e => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\\s+/).join('.') : '') + (e.dataset.tab ? '[' + e.dataset.tab + ']' : '')
    const out = []
    for (const e of [root, ...root.querySelectorAll('*')]) {
      if (!e.getClientRects().length) continue
      const cs = getComputedStyle(e)
      if (/auto|scroll/.test(cs.overflowY) && e.scrollHeight > e.clientHeight) out.push(name(e) + ' y ' + e.scrollHeight + '>' + e.clientHeight)
      if (/auto|scroll/.test(cs.overflowX) && e.scrollWidth > e.clientWidth) out.push(name(e) + ' x ' + e.scrollWidth + '>' + e.clientWidth)
    }
    return out`)
	const width = (sel) =>
		js(`return Math.round(document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect().width)`)

	await js(
		`if (!document.getElementById('classic-bars')) { const s = document.createElement('style'); s.id = 'classic-bars'; s.textContent = ${JSON.stringify(CLASSIC)}; document.head.append(s) } return true`,
	)
	await js(
		"document.getElementById('app').dataset.panel === 'wide' && document.getElementById('panel-wide').click(); return true",
	)

	await scenario('P1-PICTURES', async () => {
		for (const dark of [false, true]) {
			const theme = dark ? 'dark' : 'light'
			await view(1440, 900, dark)
			await closeDialogs()
			await closePanel()
			for (const t of ['token', 'shortcuts', 'notify']) {
				await openDialog('settings', t)
				await shot(`${theme}-wide-settings-${t}`)
			}
			await closeDialogs()
			for (const t of ['launch', 'libraries', 'links']) {
				await openDialog('help', t)
				if (t === 'libraries')
					await wait(
						'the libraries listed',
						"document.querySelectorAll('#help-libraries-rows tr').length > 0 || !document.getElementById('help-libraries-state').hidden",
					)
				await shot(`${theme}-wide-help-${t}`)
			}
			await closeDialogs()
			await openConfirm()
			await shot(`${theme}-wide-confirm`)
			await closeDialogs()
			await openExports()
			await shot(`${theme}-wide-exports`)
			await closeDialogs()
			await openView('gallery')
			await wait('gallery cards', "document.querySelectorAll('#gallery-list .anim-card').length > 0")
			await pause(600)
			await shot(`${theme}-wide-studio-gallery`)
			await openView('terminal')
			await shot(`${theme}-wide-panel-terminal`)
			await js("const m = await import('/layout.js'); m.openAnimation('exemple'); return true")
			await wait(
				'Aperçu on exemple',
				"document.querySelector('.tabs [aria-selected=true]')?.dataset.tab === 'preview' && (document.querySelector('.tabs [aria-selected=true]')?.closest('.tab-item')?.dataset.kind === 'animation' ? document.querySelector('.tabs [aria-selected=true]').closest('.tab-item').dataset.key : '') === 'exemple'",
			)
			await pause(800)
			await shot(`${theme}-wide-preview-exportbar`)
			await closePanel()
			await view(400, 800, dark)
			for (const t of ['token', 'shortcuts']) {
				await openDialog('settings', t)
				await shot(`${theme}-narrow-settings-${t}`)
			}
			await closeDialogs()
			await openView('terminal')
			await shot(`${theme}-narrow-panel-terminal`)
			await closePanel()
		}
		await view(1440, 900, false)
	})

	// One step per dialog : no scroll container overflows at 1440×900 nor at 1280×720.
	const dialogs = [
		['D-SETTINGS', 'settings', ['token', 'shortcuts', 'notify'], () => null],
		['D-HELP', 'help', ['launch', 'libraries', 'links'], () => null],
		['D-CONFIRM', 'dialog.confirm-dialog[open]', null, openConfirm],
		['D-EXPORTS', '#exports-pop', null, openExports],
	]
	for (const [id, target, tabs, open] of dialogs) {
		await scenario(id, async () => {
			const found = []
			for (const [w, h] of [
				[1440, 900],
				[1280, 720],
			]) {
				for (const dark of [false, true]) {
					await view(w, h, dark)
					await closeDialogs()
					if (tabs) {
						const widths = {}
						for (const t of tabs) {
							await openDialog(target, t)
							if (t === 'libraries')
								await wait(
									'the libraries listed',
									"document.querySelectorAll('#help-libraries-rows tr').length > 0 || !document.getElementById('help-libraries-state').hidden",
								)
							widths[t] = await width(`#${target}`)
							for (const o of await overflow(`#${target}`)) {
								// Bibliothèques (30+ lines, grows with the toolkit) truly overflows : its tab's body alone scrolls, vertically.
								if (t === 'libraries' && o.startsWith('section[libraries] y ')) continue
								// Raccourcis (one row per action, 24 since the tab shortcuts) scrolls the same way at 720 px high.
								if (t === 'shortcuts' && h < 900 && o.startsWith('section[shortcuts] y ')) continue
								found.push(`${w}×${h} ${dark ? 'dark' : 'light'} ${t} : ${o}`)
							}
							// Head and tabs stay in view : the dialog itself never scrolls.
							const head = await js(
								`const d = document.getElementById('${target}'); const r = d.querySelector('[role=tablist]').getBoundingClientRect(); return d.scrollTop === 0 && r.top >= 0 && r.bottom <= innerHeight`,
							)
							if (!head) found.push(`${w}×${h} ${t} : the tabs scrolled out`)
						}
						const all = Object.values(widths)
						if (Math.max(...all) !== Math.min(...all))
							found.push(`${w}×${h} width changes across tabs ${JSON.stringify(widths)}`)
					} else {
						await open()
						for (const o of await overflow(target)) found.push(`${w}×${h} ${dark ? 'dark' : 'light'} : ${o}`)
					}
					await closeDialogs()
				}
			}
			await view(1440, 900, false)
			if (found.length) throw new Error(found.join(' | '))
			return 'no scroll container overflows at 1440×900 and 1280×720, light and dark'
		})
	}

	if (!after) return

	await scenario('T1-TAB-CLOSE', async () => {
		await view(1440, 900, false)
		await closeDialogs()
		await closePanel()
		// Every tab has its × ; a view's tab opened after Galerie closes back onto it (its left neighbour).
		for (const v of ['files', 'videos', 'terminal', 'pages']) {
			await openView('gallery')
			await openView(v)
			const x = await js(
				`const b = [...document.querySelectorAll('.tabs [data-tab="${v}"]')].at(-1)?.closest('.tab-item').querySelector('.tab-close'); return b && b.getClientRects().length ? { label: b.getAttribute('aria-label'), title: b.title, tabIndex: b.tabIndex } : null`,
			)
			if (!x?.label) throw new Error(`no × on ${v}`)
			if (v === 'terminal') {
				if (x.title !== 'Fermer (arrête ce terminal)') throw new Error(`terminal × title : ${x.title}`)
				await shot('light-wide-terminal-close')
				await view(1440, 900, true)
				await shot('dark-wide-terminal-close')
				await view(1440, 900, false)
			}
			await js(
				`[...document.querySelectorAll('.tabs [data-tab="${v}"]')].at(-1).closest('.tab-item').querySelector('.tab-close').click(); return true`,
			)
			await wait(
				`${v} closed, back on Galerie`,
				`document.querySelector('.tabs [aria-selected=true]')?.dataset.tab === 'gallery'`,
			)
		}
		await closePanel()
		return 'Fichiers, Vidéos, Terminal, Pages : each × back to Galerie, its left neighbour'
	})

	await scenario('F1-FLIGHT', async () => {
		await view(1440, 900, false)
		await closeDialogs()
		await js("const m = await import('/layout.js'); m.openAnimation('exemple'); return true")
		await wait(
			'Aperçu on exemple',
			"(document.querySelector('.tabs [aria-selected=true]')?.closest('.tab-item')?.dataset.kind === 'animation' ? document.querySelector('.tabs [aria-selected=true]').closest('.tab-item').dataset.key : '') === 'exemple' && !document.getElementById('export-start').disabled",
		)
		await pause(500)
		// WebM : the agent browser's Chromium has no H.264 encoder (an MP4 job ends in error there) ;
		// the flight and the queue are the same for both formats.
		await js("document.getElementById('export-format').value = 'webm'; return true")
		// The flight is a Web Animation : paused at 0, 200 and 440 ms for the pictures.
		await js("document.getElementById('export-start').click(); return true")
		await wait('the flight starts', "document.getAnimations().some(a => a.id === 'export-flight')", 3000)
		// Held by reference : a paused animation at its end drops out of getAnimations().
		await js(
			"window.__flight = document.getAnimations().find(a => a.id === 'export-flight'); window.__flight.pause(); return true",
		)
		for (const t of [0, 200, 440]) {
			await js(`window.__flight.currentTime = ${t}; return true`)
			await pause(120)
			await shot(`light-wide-flight-${t}ms`)
		}
		await js('window.__flight.play(); return true')
		// Landed : the chip is gone (queue.js pulses the counter in the same handler — jsdom test).
		await wait('the chip landed', "!document.querySelector('.export-flight')", 3000)
		const states = await js(
			"return [...document.querySelectorAll('#exports-list .export-job')].map(li => li.dataset.state + ' ' + li.querySelector('.export-job-text').textContent)",
		)
		say(`job : ${states.join(' | ')}`)
		// The flight must have queued a job, and one that did not fail at once.
		if (!states.length) throw new Error('the export left no job in the queue')
		if (states.some((t) => t.startsWith('error'))) throw new Error(`a job failed : ${states.join(' | ')}`)
		// « En grand », then a 400 px window (the panel is a sheet over the header) : the chip still flies to « Exports ».
		const midFlight = async (label) => {
			await js("document.getElementById('export-start').click(); return true")
			await wait(`the flight starts (${label})`, "document.getAnimations().some(a => a.id === 'export-flight')", 3000)
			await js(
				"window.__flight = document.getAnimations().find(a => a.id === 'export-flight'); window.__flight.pause(); window.__flight.currentTime = 250; return true",
			)
			await pause(120)
			await shot(`light-${label}-flight-250ms`)
			await js('window.__flight.play(); return true')
			await wait(`the chip landed (${label})`, "!document.querySelector('.export-flight')", 3000)
		}
		await click('#panel-wide')
		await wait('en grand', "document.getElementById('app').dataset.panel === 'wide'")
		await midFlight('grand')
		await click('#panel-wide')
		await view(400, 800, false)
		await midFlight('narrow')
		await view(1440, 900, false)
		// Cancel the jobs : the pictures were the point, not the files.
		await openExports()
		await js(
			"for (const b of document.querySelectorAll('#exports-list button')) if (/Annuler/.test(b.textContent)) b.click(); return true",
		)
		await closeDialogs()
		await closePanel()
	})
}
