// After runtime 5 : the GSAP animation of example 6 plays in Aperçu and has its thumbnail ;
// the chat's working line stays on one line with a long tool text (cut with …), wide and 400 px.

import { STUDIO } from './env.mjs'

const PAGE = STUDIO
const ANIM = 'nitrites-parcours-corps'
export const meta = {
	url: `${PAGE}/galerie`,
	login: false,
	ready: "document.getElementById('link-state')?.dataset.up === 'true'",
	player: {},
}
export default async (ctx) => {
	const { js, scenario, shot, conn, sid } = ctx
	const pause = (ms) => new Promise((r) => setTimeout(r, ms))
	const wait = (label, expr, ms = 30_000) => {
		console.log(`   … waiting : ${label}`)
		return ctx.until(label, expr, ms)
	}
	const view = async (w, h, dark) => {
		await conn.send(
			'Emulation.setDeviceMetricsOverride',
			{ width: w, height: h, deviceScaleFactor: 1, mobile: false },
			sid,
		)
		await conn.send(
			'Emulation.setEmulatedMedia',
			{ features: [{ name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }] },
			sid,
		)
		await pause(400)
	}
	await view(1440, 900, true)
	if (await js("return document.getElementById('settings').open"))
		await js("document.getElementById('token-later').click(); return true")

	await scenario('G1-THUMBNAIL', async () => {
		await wait('the card', `!!document.querySelector('.anim-card[data-name="${ANIM}"]')`)
		await pause(6000)
		const card = await js(
			`const c = document.querySelector('.anim-card[data-name="${ANIM}"]'); c.scrollIntoView({ block: 'center' }); return c.innerText.replace(/\\s+/g, ' ')`,
		)
		await pause(500)
		await shot('dark-gallery')
		if (/Pas de miniature/i.test(card)) throw new Error(card)
		return card.slice(0, 120)
	})

	await scenario('G2-PLAYS', async () => {
		// Opened as the gallery's card does (layout.js openAnimation) : the pushState + popstate of 0.1 left Aperçu empty.
		await js(`const m = await import('/layout.js'); m.openAnimation('${ANIM}'); return true`)
		await wait('the clock running', "/\\d/.test(document.getElementById('preview-time')?.textContent || '')", 30_000)
		// A reopened tab keeps its play state (preview.js resume) : playing, if an earlier run left it paused.
		if (await js("return document.getElementById('preview-play').dataset.paused === 'true'"))
			await js("document.getElementById('preview-play').click(); return true")
		const a = await js("return document.getElementById('preview-time').textContent")
		await pause(2000)
		const b = await js("return document.getElementById('preview-time').textContent")
		await shot('dark-apercu')
		if (a === b) throw new Error(`clock stuck : ${a}`)
		return `${a} → ${b} ; Réglages : ${await js("return (document.querySelector('[data-panel=preview] .params-state, #params-state')?.textContent || '').trim()")}`
	})

	await scenario('W-ONE-LINE', async () => {
		const inject = `const m = document.getElementById('messages'); m.querySelector('.probe-working')?.remove()
      const w = document.createElement('div'); w.className = 'working probe-working'; w.setAttribute('role', 'status')
      w.innerHTML = '<span class="working-mark"></span><span class="working-verb">Compose…</span><span class="working-time">128 s</span><span class="working-detail">Bash · cd /work/animations/nitrites-parcours-corps &amp;&amp; npx vite build animations/nitrites-parcours-corps --outDir /tmp/n --config /opt/anim-studio/runtime/vite.config.mjs</span>'
      m.append(w); w.scrollIntoView(); return true`
		const tops =
			"const w = document.querySelector('.probe-working'); const r = [...w.children].map(c => Math.round(c.getBoundingClientRect().top + c.getBoundingClientRect().height / 2)); const d = w.querySelector('.working-detail'); return [Math.max(...r) - Math.min(...r), d.scrollWidth > d.clientWidth, Math.round(w.getBoundingClientRect().height)]"
		const out = []
		for (const [w, h] of [
			[1440, 900],
			[400, 800],
		]) {
			await view(w, h, true)
			await js(inject)
			await pause(300)
			out.push([w, await js(tops)])
			await shot(`dark-${w}-working-line`)
		}
		await js("document.querySelector('.probe-working')?.remove(); return true")
		for (const [w, [spread, cut]] of out) if (spread > 2 || !cut) throw new Error(JSON.stringify(out))
		return JSON.stringify(out) + ' (vertical spread of the parts in px, detail cut with …, line height)'
	})
}
