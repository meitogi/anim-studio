// Browser suite for Réglages (the settings of the animation open in Aperçu) — no token needed.
// The sample `exemple` (runtime 2, 8 settings) : two settings changed live, the stage
// must change (frames compared, not only pictured) ; the narrow sheet. Nothing is saved
// by default : P1 and P3 only send values to the animation on screen.
// P2 / P4 (« Enregistrer », reload, the value stays ; then « Valeurs par défaut » +
// « Enregistrer » put the sample back) WRITE work/animations/exemple/params.json :
// they run only with `--set save=1`, on a work folder where that is wanted.
//
// Precondition : the stack up (compose project anim-studio) and the dev forwarder
// (localhost:26300-26302 → the stack).
//
// Run (instance b of the agent browser) :
//   CDP_INSTANCE=b \
//   AGENT_BROWSER_ORIGINS="$(sed -n 's/^AGENT_BROWSER_ORIGINS=//p' /workspace/.devcontainer/.env)" \
//   node /opt/devcontainer/base/skills/visual-loop/scripts/e2e.mjs \
//     --suite test/browser/params.mjs \
//     --proofs .tmp/proofs/align            [--set save=1]

import { STUDIO, PREVIEW } from './env.mjs'

export const meta = {
	url: `${STUDIO}/`,
	login: false,
	ready:
		"document.getElementById('link-state')?.dataset.up === 'true' && document.querySelectorAll('#gallery-list .anim-card').length > 0",
	player: {},
}

const T = 1.5 // the time the stage is held at for every picture (title and band in place)
const TITLE = 'Nitrites et jambon'
const BAND = '#b03a2e'

export default async (ctx) => {
	const { js, scenario, shot, conn, sid } = ctx
	const say = (text) => console.log(`   … ${text}`)
	const wait = async (label, expression, ms = 15_000) => {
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
		await pause(300)
	}
	const click = (sel) =>
		js(
			`const e = document.querySelector(${JSON.stringify(sel)}); if (!e) throw new Error('no ' + ${JSON.stringify(sel)}); e.click(); return true`,
		)
	const closeToken = async () => {
		if (await js("return document.getElementById('settings').open")) await click('#token-later')
	}
	const openExemple = async () => {
		await js('document.querySelector(\'.menu [data-open="gallery"]\').click(); return true')
		await wait(
			'Galerie',
			"[...document.querySelectorAll('#gallery-list .anim-card .name')].some(e => e.textContent === 'exemple')",
		)
		await js(
			"[...document.querySelectorAll('#gallery-list .anim-card')].find(c => c.querySelector('.name').textContent === 'exemple').querySelector('.actions button:not(.delete)').click(); return true",
		)
		await wait('Aperçu on exemple', "/\\/ 2\\.00 s/.test(document.getElementById('preview-time').textContent)")
		await wait('the Réglages form', "!!document.getElementById('param-titre')")
		if (await js("return document.getElementById('params-body').hidden")) await click('#params-fold')
		await wait('Réglages unfolded', "!document.getElementById('params-body').hidden")
	}
	// The stage held at T, and a 64×36 fingerprint of that frame (the runtime's own capture).
	const hold = () =>
		js(`const m = await import('/preview.js')
    const bmp = await m.frameAt(${T})
    const c = new OffscreenCanvas(64, 36)
    const g = c.getContext('2d')
    g.drawImage(bmp, 0, 0, 64, 36)
    bmp.close()
    const d = g.getImageData(0, 0, 64, 36).data
    const px = []
    for (let i = 0; i < d.length; i += 4) px.push(d[i], d[i + 1], d[i + 2])
    return px`)
	const diff = (a, b) => {
		let n = 0
		for (let i = 0; i < a.length; i += 3)
			if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 30) n++
		return n
	}
	const set = (id, value) =>
		js(`const e = document.getElementById('param-${id}')
    e.value = ${JSON.stringify(value)}
    e.dispatchEvent(new Event('input', { bubbles: true }))
    return true`)
	const values = () =>
		js(
			"return { titre: document.getElementById('param-titre').value, bande: document.getElementById('param-couleurBande').value, state: document.getElementById('params-state').textContent }",
		)

	await scenario('P1-LIVE', async () => {
		await view(1440, 900, false)
		await closeToken()
		// Beside the stage needs Aperçu ≥ 900 px wide (params.css) : the panel dragged to its widest share.
		await js("document.getElementById('app').style.setProperty('--panel-w', '75%'); return true")
		await openExemple()
		await wait(
			'Réglages beside the stage',
			"document.getElementById('params').getBoundingClientRect().left >= document.getElementById('preview-stage').getBoundingClientRect().right",
		)
		await pause(500)
		const before = await hold()
		await pause(300)
		const layout =
			await js(`const s = document.getElementById('preview-stage').getBoundingClientRect(), p = document.getElementById('params').getBoundingClientRect()
      return { stageRight: Math.round(s.right), paramsLeft: Math.round(p.left), stageTop: Math.round(s.top), paramsTop: Math.round(p.top) }`)
		if (!(layout.paramsLeft >= layout.stageRight))
			throw new Error(`Réglages not beside the stage : ${JSON.stringify(layout)}`)
		await shot('wide-light-reglages-before')
		const v0 = await values()
		await set('titre', TITLE)
		await set('couleurBande', BAND)
		await wait(
			'the form to say « Non enregistré »',
			"/Non enregistré/.test(document.getElementById('params-state').textContent)",
		)
		await pause(600)
		const after = await hold()
		await pause(300)
		const changed = diff(before, after)
		if (changed < 100) throw new Error(`the stage barely changed : ${changed} of 2304 cells`)
		await shot('wide-light-reglages-after-live')
		await view(1440, 900, true)
		await shot('wide-dark-reglages-after-live')
		await view(1440, 900, false)
		await js(
			"document.getElementById('app').style.setProperty('--panel-w', (localStorage.getItem('anim-studio.panelWidth') || '45') + '%'); return true",
		)
		return `beside the stage ${JSON.stringify(layout)} ; ${JSON.stringify(v0)} → titre « ${TITLE} », bande ${BAND} ; ${changed}/2304 cells of the frame at ${T} s changed`
	})

	const saving = ctx.args.save === '1'

	await scenario('P2-SAVE-RELOAD', async () => {
		if (!saving) ctx.skip('writes work/animations/exemple/params.json : run with --set save=1')
		await view(1440, 900, false)
		await click('#params-save')
		await wait('« Enregistré »', "document.getElementById('params-state').textContent === 'Enregistré'")
		const onDisk = await js(
			`const r = await fetch('${PREVIEW}/animations/exemple/params.json', { cache: 'no-store' }).catch(() => null); return r && r.ok ? await r.text() : null`,
		)
		say('reloading the page')
		await ctx.reload()
		await wait('the page again', meta.ready, 20_000)
		await closeToken()
		await openExemple()
		const v = await values()
		if (v.titre !== TITLE || v.bande !== BAND) throw new Error(`after reload : ${JSON.stringify(v)}`)
		await pause(500)
		await hold()
		await pause(300)
		await shot('wide-light-reglages-after-reload')
		return `after reload ${JSON.stringify(v)} ; params.json ${onDisk ? onDisk.replace(/\s+/g, ' ').slice(0, 160) : '(not readable from the page origin)'}`
	})

	await scenario('P3-NARROW', async () => {
		for (const dark of [false, true]) {
			const where = `narrow-${dark ? 'dark' : 'light'}`
			await view(400, 800, dark)
			await pause(400)
			await js("document.querySelector('#side-panel .tab-panels, #side-panel').scrollTop = 0; return true")
			await hold()
			await pause(300)
			await shot(`${where}-sheet-stage`)
			await js("document.getElementById('params').scrollIntoView({ block: 'start' }); return true")
			await pause(300)
			await shot(`${where}-sheet-reglages`)
		}
		const under = await js(
			"const s = document.getElementById('preview-stage').getBoundingClientRect(), p = document.getElementById('params').getBoundingClientRect(); return p.top >= s.bottom",
		)
		if (!under) throw new Error('Réglages not under the stage at 400 px')
		await view(1440, 900, false)
		return 'Réglages under the stage, light and dark'
	})

	await scenario('P4-RESTORE', async () => {
		await view(1440, 900, false)
		if (!saving) {
			// Unsaved values only : back to the defaults on screen, nothing written.
			await click('#params-reset')
			await js("(await import('/preview.js')).post({ type: 'anim:play' }); return true")
			ctx.skip('defaults put back on screen only (nothing was saved)')
		}
		await click('#params-reset')
		await pause(300)
		await click('#params-save')
		await wait(
			'« Enregistré » with the defaults',
			"document.getElementById('params-state').textContent === 'Enregistré' && document.getElementById('param-titre').value === 'Nitrites'",
		)
		await js("(await import('/preview.js')).post({ type: 'anim:play' }); return true")
		return JSON.stringify(await values())
	})
}
