// The thirteen « Vitrine » animations judged in Aperçu, no token needed : for each, the
// clock moves (it plays, no « En attente »), then the stage is paused at the beginning,
// the middle and the end (10 %, 50 %, 95 % of its duration) — dark, 1440 wide, « en grand ».
//   --set only=name1,name2   (default : all thirteen)
//
// Run (instance b) :
//   CDP_INSTANCE=b AGENT_BROWSER_ORIGINS="$(sed -n 's/^AGENT_BROWSER_ORIGINS=//p' /workspace/.devcontainer/.env)" \
//   node /opt/devcontainer/base/skills/visual-loop/scripts/e2e.mjs \
//     --suite test/browser/showcase.mjs --proofs .tmp/proofs/showcase

const PAGE = process.env.URL || 'http://localhost:26300'
const ALL = [
	'nitrite-ion-3d',
	'packshot-jambon-9x16',
	'vaisseau-sucre',
	'globe-circuit-crevettes',
	'sucre-bocaux',
	'microplastiques-bouteille',
	'rafale-ingredients',
	'sel-coeur-artere',
	'ouverture-typo',
	'ouverture-3d',
	'ouverture-flat',
	'ouverture-melange',
	'ouverture-finale',
]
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
	await conn.send(
		'Emulation.setDeviceMetricsOverride',
		{ width: 1440, height: 900, deviceScaleFactor: 1, mobile: false },
		sid,
	)
	await conn.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] }, sid)
	await pause(400)
	if (await js("return document.getElementById('settings').open"))
		await js("document.getElementById('token-later').click(); return true")
	const only = (ctx.args?.only || '').split(',').filter(Boolean)
	for (const name of only.length ? only : ALL) {
		await scenario(name, async () => {
			await js("document.querySelector('header [data-open=gallery]').click(); return true")
			await wait('the card', `!!document.querySelector('.anim-card[data-name="${name}"]')`)
			await js(
				`const c = document.querySelector('.anim-card[data-name="${name}"]'); [...c.querySelectorAll('button')].find(b => b.textContent.trim() === 'Ouvrir').click(); return true`,
			)
			await wait('Aperçu open', `location.pathname === '/animation/${name}'`)
			if (!(await js("return location.search.includes('grand')")))
				await js("document.getElementById('panel-wide').click(); return true")
			try {
				await wait(
					'the clock running',
					"/\\d/.test(document.getElementById('preview-time')?.textContent || '')",
					45_000,
				)
			} catch (e) {
				await shot(`${name}-stuck`)
				throw new Error(
					`${e.message} ; ${await js("return JSON.stringify({ url: location.pathname, time: document.getElementById('preview-time')?.textContent, scrub: document.getElementById('preview-scrub')?.disabled, frame: document.getElementById('preview-frame')?.src })")}`,
				)
			}
			// A tab kept from an earlier run may come back paused at its end : replay from 0.
			await js("document.getElementById('preview-replay').click(); return true")
			await pause(500)
			const a = await js("return document.getElementById('preview-time').textContent")
			await pause(2000)
			const b = await js("return document.getElementById('preview-time').textContent")
			if (a === b) throw new Error(`clock stuck at ${a}`)
			const d = Number(await js("return document.getElementById('preview-scrub').max"))
			const out = [`plays ${a} → ${b}`, `${d} s`]
			for (const [label, f] of [
				['debut', 0.1],
				['milieu', 0.5],
				['fin', 0.95],
			]) {
				const t = Math.round(d * f * 100) / 100
				await js(
					`const s = document.getElementById('preview-scrub'); s.value = '${t}'; s.dispatchEvent(new Event('input')); return true`,
				)
				await wait(
					`paused at ${t}`,
					`Math.abs(Number(document.getElementById('preview-scrub').value) - ${t}) < 0.05 && document.getElementById('preview-play').dataset.paused === 'true'`,
					20_000,
				)
				await pause(1500)
				await shot(`${name}-${label}`)
			}
			const waiting = await js('return /En attente/.test(document.body.innerText)')
			if (waiting) throw new Error('« En attente » still shown')
			return out.join(' ; ')
		})
	}
}
