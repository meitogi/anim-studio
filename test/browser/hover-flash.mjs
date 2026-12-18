// Hovering a gallery card : the live frame is invisible (opacity 0) until the animation is ready,
// then shows ; a dark-theme picture of the card mid-hover.
const PAGE = process.env.URL || 'http://localhost:26300'
export const meta = {
	url: `${PAGE}/galerie`,
	login: false,
	ready: "document.getElementById('link-state')?.dataset.up === 'true'",
	player: {},
}
export default async (ctx) => {
	const { js, scenario, shot, conn, sid } = ctx
	const pause = (ms) => new Promise((r) => setTimeout(r, ms))
	await conn.send(
		'Emulation.setDeviceMetricsOverride',
		{ width: 1440, height: 900, deviceScaleFactor: 1, mobile: false },
		sid,
	)
	await conn.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] }, sid)
	if (await js("return document.getElementById('settings').open"))
		await js("document.getElementById('token-later').click(); return true")
	await scenario('HOVER', async () => {
		await ctx.until('cards', "document.querySelectorAll('.anim-card').length > 0", 20_000)
		await pause(3000)
		const out = []
		for (const name of ['nitrites-parcours-corps', 'exemple']) {
			const r = await js(
				`const c = document.querySelector('.anim-card[data-name="${name}"]'); c.scrollIntoView({ block: 'center' }); const b = c.getBoundingClientRect(); return [b.left + b.width / 2, b.top + 60]`,
			)
			await conn.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: r[0], y: r[1] }, sid)
			const early = await js(
				"const f = document.querySelector('iframe.live'); return f ? getComputedStyle(f).opacity : 'none'",
			)
			await pause(3000)
			const late = await js(
				"const f = document.querySelector('iframe.live'); return f ? getComputedStyle(f).opacity : 'none'",
			)
			await shot(`dark-hover-${name}`)
			out.push([name, early, late])
			await conn.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 5, y: 450 }, sid)
			await pause(300)
		}
		if (out.some(([, e, l]) => e !== '0' || l !== '1')) throw new Error(JSON.stringify(out))
		return JSON.stringify(out) + ' (opacity right after the hover, then after 3 s)'
	})
}
