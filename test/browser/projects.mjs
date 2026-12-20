// Browser suite for projects — no token needed : the rail grouped by project
// (two projects + « Sans projet »), the band above the chat, the project's
// CLAUDE.md in the editor (beside and en grand) and its tab's × (unsaved :
// « Fermer sans enregistrer ? »), « Déplacer vers… », the
// delete refusal, the editor's conflict bar, Galerie's « Uniquement du projet
// en cours » off / on, and the search in Galerie, Pages and Vidéos.
//
// Precondition (not done by the suite) :
//   cd <the checkout>
//   mkdir -p work && docker compose -p anim-studio up -d --build
//   node scripts/dev-forward.mjs &          (localhost:26300-26302 → the stack)
//   work/videos/nitrites/PLAN.md present (for the Vidéos search picture)
//
// Run (instance b of the agent browser) :
//   WORK=<the checkout>/work \
//   CDP_INSTANCE=b \
//   AGENT_BROWSER_ORIGINS="$(sed -n 's/^AGENT_BROWSER_ORIGINS=//p' /workspace/.devcontainer/.env)" \
//   node /opt/devcontainer/base/skills/visual-loop/scripts/e2e.mjs \
//     --suite test/browser/projects.mjs \
//     --proofs .tmp/proofs/projects
//
// Seeds through the page's own API (idempotent) : projects « Nitrites » and
// « Ultra-transformés », the three newest sessions moved into them, a written
// CLAUDE.md for Nitrites, nitrites-s01-titre tagged to Nitrites. They stay
// (anyone may look at them on :26300). WORK is the host folder mounted as
// /work : the conflict scenario rewrites the CLAUDE.md there behind the
// editor's back. Every wait prints what it waits for and fails within its timeout.

import { WORK, STUDIO } from './env.mjs'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const CLAUDE_MD = `# Projet Nitrites (YouTube)

- Couleurs : vert sapin #2f6b4f, fond transparent
- Police : Montserrat, titres en gras
- Chiffres : uniquement ceux de sources/anses-2022.pdf, sinon [À VÉRIFIER]
- Format : 16:9, 30 i/s
- Ton : pédagogique, pas alarmiste
`

export const meta = {
	url: `${STUDIO}/`,
	login: false,
	ready:
		"document.getElementById('link-state')?.dataset.up === 'true' && document.querySelectorAll('#session-list .session-open').length > 2",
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
	const layout = (call) => js(`const l = await import('/layout.js'); l.${call}; return true`)
	const setWide = async (on) => {
		const state = await js("return document.getElementById('app').dataset.panel")
		if ((state === 'wide') !== on) await click('#panel-wide')
		await wait(
			on ? 'the panel full width' : 'the panel beside the chat',
			`document.getElementById('app').dataset.panel === '${on ? 'wide' : 'beside'}'`,
		)
	}
	const type = (sel, value) =>
		js(
			`const e = document.querySelector(${JSON.stringify(sel)}); e.value = ${JSON.stringify(value)}; e.dispatchEvent(new Event('input', { bubbles: true })); return true`,
		)
	const closeMenus = () =>
		js("document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); return true")
	const resumeIn = (nom) =>
		js(
			`const p = (await (await fetch('/api/projects')).json()).find(p => p.nom === '${nom}'); document.querySelector('.session-open[data-id="' + p.sessions[0] + '"]').click(); return p.sessions[0]`,
		)

	await scenario('P0-SEED', async () => {
		await view(1440, 900, false)
		await js(
			"const p = document.getElementById('settings'); if (p.open) document.getElementById('token-later').click(); return true",
		)
		await js(
			"localStorage.setItem('anim-studio.panelMode', 'beside'); localStorage.removeItem('anim-studio.projectsFolded'); localStorage.removeItem('anim-studio.onlyProject.gallery'); localStorage.setItem('anim-studio.rail', 'open'); return true",
		)
		const seeded = await js(`
      const j = (path, init) => fetch(path, init).then(r => r.json())
      const send = (method, path, body) => fetch(path, { method, headers: { 'content-type': 'application/json' }, body: body && JSON.stringify(body) })
      let list = await j('/api/projects')
      for (const title of ['Nitrites', 'Ultra-transformés']) if (!list.some(p => p.title === title)) await send('POST', '/api/projects', { title })
      list = await j('/api/projects')
      const nitrites = list.find(p => p.title === 'Nitrites').nom
      const ultra = list.find(p => p.title === 'Ultra-transformés').nom
      const sessions = await j('/api/sessions')
      const owned = {}
      for (const p of list) for (const id of p.sessions) owned[id] = p.nom
      // Nitrites gets 2 sessions, Ultra-transformés 1, taken from those of no project (the shipped
      // « Exemples » owns its own) ; a second run finds them there and moves nothing.
      const free = sessions.filter(s => !owned[s.id])
      for (const [nom, want] of [[nitrites, 2], [ultra, 1]]) {
        let have = 0
        for (const id in owned) if (owned[id] === nom) have++
        while (have < want && free.length) { await send('PUT', '/api/projects/' + nom + '/sessions/' + free.shift().id); have++ }
      }
      await send('PUT', '/api/projects/' + nitrites + '/animations/nitrites-s01-titre')
      const t = await j('/api/files/text?path=' + encodeURIComponent('projects/' + nitrites + '/CLAUDE.md'))
      await fetch('/api/files/text?path=' + encodeURIComponent('projects/' + nitrites + '/CLAUDE.md') + '&mtime=' + t.mtime + '&force=1', { method: 'PUT', body: ${JSON.stringify(CLAUDE_MD)} })
      return { nitrites, ultra, sessions: sessions.length }
    `)
		await js('location.reload(); return true')
		await pause(1500)
		await js(
			"const p = document.getElementById('settings'); if (p?.open) document.getElementById('token-later').click(); return true",
		)
		await wait(
			'the rail grouped',
			"document.querySelectorAll('#session-list > li.project:not([data-nom=exemples])').length === 3",
		)
		return JSON.stringify(seeded)
	})

	await scenario('P1-RAIL-BAND', async () => {
		await view(1440, 900, false)
		const id = await resumeIn('nitrites')
		await wait(
			'the band for Nitrites',
			"!document.getElementById('project-band').hidden && /Nitrites/.test(document.getElementById('project-band').textContent)",
		)
		await pause(600)
		const groups = await js(
			"return [...document.querySelectorAll('#session-list > li.project:not([data-nom=exemples])')].map(g => g.querySelector('.project-title').textContent + ' (' + g.querySelectorAll('.session-open').length + ')').join(' | ')",
		)
		if (!/^Nitrites \(2\) \| Ultra-transformés \(1\) \| Sans projet/.test(groups)) throw new Error(`groups : ${groups}`)
		const band = await js("return document.getElementById('project-band').textContent")
		await shot('wide-light-rail-band')
		await view(1440, 900, true)
		await shot('wide-dark-rail-band')
		await view(400, 800, false)
		await shot('narrow-light-band')
		await click('#rail-open')
		await wait('the narrow drawer', "document.getElementById('rail').getClientRects().length > 0")
		await pause(400)
		await shot('narrow-light-rail-drawer')
		await click('#rail-open')
		// Folded rail : only › and + (and no « Nouveau projet »).
		await view(1440, 900, false)
		await click('#rail-collapse')
		await wait('the rail folded', "document.getElementById('app').dataset.rail === 'collapsed'")
		const folded = await js(
			"return ['#session-list', '#new-project'].map(s => document.querySelector(s).getClientRects().length).join(',')",
		)
		if (folded !== '0,0') throw new Error(`folded rail shows ${folded}`)
		await shot('wide-light-rail-folded')
		await click('#rail-collapse')
		return `${groups} ; band « ${band} » ; session ${id}`
	})

	await scenario('P2-EDITOR', async () => {
		await view(1440, 900, false)
		await click('li.project[data-nom="nitrites"] .project-claude')
		await wait(
			'the editor beside, with the text',
			"!document.getElementById('side-panel').hidden && /vert sapin/.test(document.querySelector('[data-panel=\"editor\"] .editor-text')?.value || '')",
		)
		await setWide(false)
		await pause(500)
		await shot('wide-light-editor-beside')
		await view(1440, 900, true)
		await shot('wide-dark-editor-beside')
		await view(1440, 900, false)
		await setWide(true)
		await pause(500)
		await shot('wide-light-editor-en-grand')
		await setWide(false)
		await view(400, 800, false)
		await pause(300)
		await shot('narrow-light-editor')
		await view(1440, 900, false)
		return await js(
			"return document.querySelector('.tabs [data-tab=\"editor\"]').textContent + ' · ' + document.querySelector('[data-panel=\"editor\"] .editor-foot').textContent",
		)
	})

	await scenario('P3-CONFLICT', async () => {
		await view(1440, 900, false)
		await type('[data-panel="editor"] .editor-text', `${CLAUDE_MD}- Musique : aucune\n`)
		await wait('the unsaved mark', '!document.querySelector(\'[data-panel="editor"] .editor-dirty\').hidden')
		// Claude (or anyone) writes the file meanwhile.
		const file = join(WORK, 'projects', 'nitrites', 'CLAUDE.md')
		writeFileSync(file, `${readFileSync(file, 'utf8')}- Ajouté par Claude : sous-titres en bas\n`)
		await pause(50)
		await click('[data-panel="editor"] .editor-foot .primary')
		await wait('the conflict bar', '!document.querySelector(\'[data-panel="editor"] .editor-conflict\').hidden')
		await pause(300)
		await shot('wide-light-editor-conflict')
		await view(1440, 900, true)
		await shot('wide-dark-editor-conflict')
		await view(400, 800, false)
		await shot('narrow-light-editor-conflict')
		await view(1440, 900, false)
		// Recharger : the file as it is on disk, nothing left unsaved.
		await js(
			"[...document.querySelectorAll('[data-panel=\"editor\"] .editor-conflict button')].find(b => b.textContent === 'Recharger').click(); return true",
		)
		await wait(
			'reloaded, clean',
			'document.querySelector(\'[data-panel="editor"] .editor-dirty\').hidden && /sous-titres/.test(document.querySelector(\'[data-panel="editor"] .editor-text\').value)',
		)
		writeFileSync(file, CLAUDE_MD)
		await layout('closePanel()')
		return 'conflict shown, reloaded'
	})

	await scenario('P3B-EDITOR-CLOSE', async () => {
		await view(1440, 900, false)
		await layout("openPanel('gallery')")
		await click('li.project[data-nom="nitrites"] .project-claude')
		await wait(
			'the editor with its ×',
			// The selected tab : tabs are kept across visits, an earlier run may have left other editor tabs.
			"(() => { const t = document.querySelector('.tabs [role=tab][aria-selected=true]'); return t?.dataset.tab === 'editor' && !!t.closest('.tab-item').querySelector('.tab-close')?.getClientRects().length && /vert sapin/.test(document.querySelector('[data-panel=\"editor\"] .editor-text')?.value || '') })()",
		)
		await shot('wide-light-editor-tab-close')
		await type('[data-panel="editor"] .editor-text', `${CLAUDE_MD}- Musique : aucune\n`)
		await js(
			"document.querySelector('.tabs [role=tab][aria-selected=true]').closest('.tab-item').querySelector('.tab-close').click(); return true",
		)
		await wait(
			'« Fermer sans enregistrer ? »',
			"!!document.querySelector('dialog.confirm-dialog[open]') && /Fermer sans enregistrer/.test(document.querySelector('dialog.confirm-dialog[open]').textContent)",
		)
		await pause(300)
		const buttons = await js(
			"return [...document.querySelectorAll('dialog.confirm-dialog[open] button')].map(b => b.textContent).join(' | ')",
		)
		await shot('wide-light-editor-close-unsaved')
		await view(1440, 900, true)
		await shot('wide-dark-editor-close-unsaved')
		await view(400, 800, false)
		await shot('narrow-light-editor-close-unsaved')
		await view(1440, 900, false)
		await js(
			"[...document.querySelectorAll('dialog.confirm-dialog[open] button')].find(b => b.textContent === 'Fermer sans enregistrer').click(); return true",
		)
		await wait(
			'back on Galerie',
			"document.querySelector('.tabs [aria-selected=\"true\"]')?.dataset.tab === 'gallery' && !document.querySelector('.tabs [data-tab=\"editor\"]')",
		)
		if (/Musique/.test(readFileSync(join(WORK, 'projects', 'nitrites', 'CLAUDE.md'), 'utf8')))
			throw new Error('written despite « Fermer sans enregistrer »')
		await layout('closePanel()')
		return buttons
	})

	await scenario('P4-MOVE-MENU', async () => {
		await view(1440, 900, false)
		await js(
			"const s = document.querySelector('li.project.no-project .session'); s.querySelector('.session-move').click(); return true",
		)
		await wait('the move menu', "!!document.querySelector('.proj-menu')")
		await pause(300)
		const items = await js(
			"return [...document.querySelectorAll('.proj-menu button')].map(b => b.textContent + (b.getAttribute('aria-checked') === 'true' ? ' ✓' : '')).join(' | ')",
		)
		await shot('wide-light-move-menu')
		await view(1440, 900, true)
		await shot('wide-dark-move-menu')
		await closeMenus()
		await view(400, 800, false)
		await click('#rail-open')
		await wait('the narrow drawer', "document.getElementById('rail').getClientRects().length > 0")
		await js(
			"const s = document.querySelector('li.project.no-project .session'); s.querySelector('.session-move').click(); return true",
		)
		await wait('the move menu (narrow)', "!!document.querySelector('.proj-menu')")
		await pause(300)
		await shot('narrow-light-move-menu')
		await closeMenus()
		await click('#rail-open')
		return items
	})

	await scenario('P5-DELETE-REFUSED', async () => {
		await view(1440, 900, false)
		await click('li.project[data-nom="nitrites"] .project-more')
		await wait('the project menu', "!!document.querySelector('.proj-menu')")
		await js(
			"[...document.querySelectorAll('.proj-menu button')].find(b => b.textContent === 'Supprimer…').click(); return true",
		)
		await wait('the confirmation', "!!document.querySelector('dialog.confirm-dialog[open]')")
		await js("document.querySelector('dialog.confirm-dialog[open] .danger').click(); return true")
		await wait('the refusal', "!!document.querySelector('dialog.project-notice[open]')")
		await pause(300)
		const text = await js("return document.querySelector('dialog.project-notice').textContent")
		await shot('wide-light-delete-refused')
		await view(1440, 900, true)
		await shot('wide-dark-delete-refused')
		await view(400, 800, false)
		await shot('narrow-light-delete-refused')
		await view(1440, 900, false)
		await js("document.querySelector('dialog.project-notice .primary').click(); return true")
		if (!(await js('return !!document.querySelector(\'li.project[data-nom="nitrites"]\')')))
			throw new Error('project gone')
		return text
	})

	const gallery = async () => {
		await layout("openPanel('gallery')")
		await wait('the gallery cards', "document.querySelectorAll('#gallery-list .anim-card').length >= 2")
		await pause(1200)
	}
	const visibleCards = () =>
		js(
			"return [...document.querySelectorAll('#gallery-list .anim-card')].filter(c => !c.hidden).map(c => c.dataset.name).join(',')",
		)

	await scenario('P6-GALLERY-PROJECT-FILTER', async () => {
		await view(1440, 900, false)
		await gallery()
		await wait('the project box', '!document.querySelector(\'.only-project[data-view="gallery"]\').hidden')
		const off = await visibleCards()
		await shot('wide-light-gallery-only-off')
		await click('.only-project[data-view="gallery"] input')
		await wait(
			"only the project's animations",
			"[...document.querySelectorAll('#gallery-list .anim-card')].filter(c => !c.hidden).length === 1",
		)
		const on = await visibleCards()
		await pause(400)
		await shot('wide-light-gallery-only-on')
		await view(1440, 900, true)
		await shot('wide-dark-gallery-only-on')
		await view(400, 800, false)
		await shot('narrow-light-gallery-only-on')
		await view(1440, 900, false)
		await click('.only-project[data-view="gallery"] input')
		return `off : ${off} ; on : ${on}`
	})

	await scenario('P7-SEARCH', async () => {
		await view(1440, 900, false)
		await gallery()
		await type('.view-search[data-view="gallery"] input', 'nitrite')
		// Every shown card holds « nitrite », none hidden that holds it (the count depends on what /work holds).
		await wait(
			'the search applied',
			"(() => { const cards = [...document.querySelectorAll('#gallery-list .anim-card')]; const has = c => /nitrite/i.test(c.textContent); return cards.some(c => !c.hidden) && cards.every(c => c.hidden !== has(c)) })()",
		)
		const found = await visibleCards()
		await shot('wide-light-gallery-search')
		await type('.view-search[data-view="gallery"] input', 'zzz')
		await wait(
			'the empty result',
			"/Aucune animation ne correspond/.test(document.querySelector('#gallery-list + .only-empty')?.textContent || '')",
		)
		await shot('wide-light-gallery-search-empty')
		await view(1440, 900, true)
		await shot('wide-dark-gallery-search-empty')
		await view(400, 800, false)
		await shot('narrow-light-gallery-search-empty')
		await view(1440, 900, false)
		await js("document.querySelector('#gallery-list + .only-empty button').click(); return true")
		await layout("openPanel('pages')")
		await wait('the pages list', "document.querySelectorAll('#pages-list li').length > 0")
		await type('.view-search[data-view="pages"] input', 'carnet')
		await pause(400)
		const pages = await js(
			"return [...document.querySelectorAll('#pages-list li')].filter(l => !l.hidden).length + '/' + document.querySelectorAll('#pages-list li').length",
		)
		await shot('wide-light-pages-search')
		await type('.view-search[data-view="pages"] input', '')
		await layout("openPanel('videos')")
		await wait(
			'the plans',
			'!!document.querySelector(\'[data-panel="videos"] [data-topic]\') && !!document.querySelector(\'.view-search[data-view="videos"] input\')',
		)
		const seq = await js("return document.querySelector('[data-panel=\"videos\"] .plan-seq-title')?.textContent || ''")
		await type('.view-search[data-view="videos"] input', seq.split(/\s+/).slice(-1)[0] || 'nitrites')
		await pause(500)
		await shot('wide-light-videos-search')
		await type('.view-search[data-view="videos"] input', 'zzz')
		await wait(
			'no plan',
			"/Aucun plan ne correspond/.test(document.querySelector('[data-panel=\"videos\"] .only-empty')?.textContent || '')",
		)
		await shot('wide-light-videos-search-empty')
		await type('.view-search[data-view="videos"] input', '')
		await layout('closePanel()')
		// Leave the chat as the other suites expect it : no session open.
		await click('#new-session')
		await wait(
			'no session open',
			"document.getElementById('project-band').hidden && !document.querySelector('#messages .msg')",
		)
		return `gallery « nitrite » → ${found} ; pages « carnet » → ${pages} ; videos « ${seq} »`
	})
}
