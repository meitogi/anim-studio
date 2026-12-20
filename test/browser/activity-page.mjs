// No-token pictures of the context gauge, the red warning and the « Activité »
// strip : the page is fed server messages through app.js's `receive` (the
// shapes server/chat.mjs sends), nothing reaches a server. Wide 1440 and
// narrow 400, light and dark.
//
// Run (instance b) :
//   CDP_INSTANCE=b AGENT_BROWSER_ORIGINS="$(sed -n 's/^AGENT_BROWSER_ORIGINS=//p' /workspace/.devcontainer/.env)" \
//   node /opt/devcontainer/base/skills/visual-loop/scripts/e2e.mjs \
//     --suite test/browser/activity-page.mjs \
//     --proofs .tmp/proofs/activity-page

import { STUDIO } from './env.mjs'

export const meta = {
	url: `${STUDIO}/`,
	login: false,
	ready: "document.getElementById('link-state')?.dataset.up === 'true'",
	player: {},
}

export default async (ctx) => {
	const { js, scenario, shot, conn, sid } = ctx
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
	const feed = (msgs) =>
		js(`const m = await import('/app.js'); for (const x of ${JSON.stringify(msgs)}) m.receive(x); return true`)
	const now = Date.now()

	await scenario('A-RUNNING', async () => {
		await view(1440, 900, false)
		await js(
			"const p = document.getElementById('settings'); if (p.open) document.getElementById('token-later').click(); return true",
		)
		await feed([
			{ type: 'user', text: 'Prépare les trois séquences du plan nitrites en parallèle.' },
			{
				type: 'delta',
				text: 'Je lance deux sous-agents, un par séquence, et je vérifie les crédits en tâche de fond.',
			},
			{ type: 'context', used: 92_000, max: 200_000, percent: 46 },
			{
				type: 'activity',
				rows: [
					{
						id: 't1',
						kind: 'agent',
						description: 'Séquence 1 — titre',
						subagentType: 'general-purpose',
						state: 'running',
						started: now - 42_000,
						ended: null,
						lastStep: 'Write · animations/nitrites-s01-titre/index.html',
					},
					{
						id: 't2',
						kind: 'agent',
						description: 'Séquence 2 — étiquette',
						subagentType: 'general-purpose',
						state: 'done',
						started: now - 80_000,
						ended: now - 5_000,
						lastStep: 'Bash · npx vite build',
					},
					{
						id: 't3',
						kind: 'task',
						description: 'Vérifie les crédits',
						subagentType: null,
						state: 'running',
						started: now - 12_000,
						ended: null,
						lastStep: null,
					},
				],
			},
		])
		const strip = await js(
			"return [document.getElementById('activity').hidden, document.getElementById('activity-strip-text').textContent, document.getElementById('context-gauge').textContent]",
		)
		if (strip[0]) throw new Error('the strip is hidden')
		await shot('wide-light-strip')
		await js("document.getElementById('activity-strip').click(); return true")
		await pause(300)
		await shot('wide-light-list')
		await view(1440, 900, true)
		await shot('wide-dark-list')
		await view(400, 800, false)
		await shot('narrow-light-list')
		await js("document.getElementById('activity-close').click(); return true")
		return JSON.stringify(strip)
	})

	await scenario('B-WARNING', async () => {
		await view(1440, 900, false)
		await feed([
			{ type: 'context', used: 168_000, max: 200_000, percent: 84 },
			{ type: 'compacted', trigger: 'manual', preTokens: 180_000, postTokens: 30_000 },
		])
		const w = await js(
			"return [document.getElementById('context-warning').hidden, document.getElementById('context-gauge').className, document.getElementById('context-gauge').textContent]",
		)
		if (w[0]) throw new Error('the warning is hidden at 84 %')
		await shot('wide-light-warning')
		await view(1440, 900, true)
		await shot('wide-dark-warning')
		await view(400, 800, false)
		await shot('narrow-light-warning')
		await view(400, 800, true)
		await shot('narrow-dark-warning')
		await view(1440, 900, false)
		await js("document.getElementById('handoff').click(); return true")
		await pause(300)
		await shot('wide-light-handoff-confirm')
		return JSON.stringify(w)
	})

	await scenario('C-USAGE-CHIPS', async () => {
		const t = Date.now()
		await js(
			"const p = document.getElementById('settings'); if (p.open) document.getElementById('token-later').click(); return true",
		)
		for (const [w, h, dark, name] of [
			[1440, 900, false, 'wide-light'],
			[1440, 900, true, 'wide-dark'],
			[400, 800, false, 'narrow-light'],
			[400, 800, true, 'narrow-dark'],
		]) {
			await view(w, h, dark)
			await feed([
				{ type: 'context', used: 92_400, max: 200_000, percent: 46 },
				{
					type: 'limits',
					five_hour: { percent: 84, resetsAt: t + 95 * 60_000, status: 'allowed_warning' },
					seven_day: { percent: 23, resetsAt: t + 3 * 86_400_000, status: 'allowed' },
					source: 'headers',
				},
				{ type: 'cache', at: t - 12 * 60_000, now: t, ttl: 60 },
			])
			await pause(300)
			await shot(`${name}-chips`)
			for (const id of ['context-gauge', 'limit-5h', 'cache-chip']) {
				await js(`document.getElementById(${JSON.stringify(id)}).click(); return true`)
				await pause(250)
				await shot(`${name}-bubble-${id}`)
				await js("document.getElementById('messages').click(); return true")
			}
			await feed([{ type: 'cache', at: t - 75 * 60_000, now: t, ttl: 60 }])
			await pause(300)
			await shot(`${name}-cache-expired`)
		}
		return 'pictures only : bubbles judged on the narrow shots'
	})
}
