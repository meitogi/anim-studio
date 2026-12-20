// Background sessions on the MOCK stack, pictured in the agent browser (b) :
// two sessions « en cours » in the rail ; switching between them while both
// stream (each shows its own words) ; the « attend ta réponse » mark ; the cap
// message (a 4th turn refused, the text left in the box) ; and a short video
// of a row sliding to the top when a real message moves it (opening it moved
// nothing). Wide 1440 and narrow 400, light and dark.
//
// Needs : the stack from the background worktree with the mock override
// (SLOW-<tag> streams 120 « <tag>-motN » words, 250 ms apart ; ASK asks a
// question), a token posted (any : the mock takes it), the dev forwarder :
//   cd <the checkout>
//   docker compose -p anim-studio -f compose.yaml -f test/compose.mock.yaml up -d
// Run (instance b) :
//   CDP_INSTANCE=b AGENT_BROWSER_ORIGINS="$(sed -n 's/^AGENT_BROWSER_ORIGINS=//p' /workspace/.devcontainer/.env)" \
//   node /opt/devcontainer/base/skills/visual-loop/scripts/e2e.mjs \
//     --suite test/browser/background.mjs \
//     --proofs .tmp/proofs/background
// Duration : about 2 min.

import { STUDIO } from './env.mjs'

export const meta = {
	url: `${STUDIO}/`,
	login: false,
	ready: "document.getElementById('link-state')?.dataset.up === 'true'",
	player: {},
}

export default async (ctx) => {
	const { js, scenario, shot, conn, sid, waitFor, record } = ctx
	const pause = (ms) => new Promise((r) => setTimeout(r, ms))
	const wait = async (label, expr, timeout = 20_000) => {
		console.log(`   … waiting for ${label}`)
		return waitFor(expr, { label, timeout, every: 200 })
	}
	const view = async (width, height, dark) => {
		await conn.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }, sid)
		await conn.send(
			'Emulation.setEmulatedMedia',
			{
				features: [
					{ name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' },
					{ name: 'prefers-reduced-motion', value: 'no-preference' },
				],
			},
			sid,
		)
		await pause(300)
	}
	const drawer = (open) =>
		js(
			`const app = document.querySelector('.app'); if ((app.dataset.railDrawer === 'open') !== ${open}) document.getElementById('rail-open').click(); return true`,
		)
	/** Four pictures : wide and narrow, light and dark ; `rail` : the narrow ones with the sessions drawer open. */
	const four = async (name, { rail = false } = {}) => {
		for (const [w, h, dark, size] of [
			[1440, 900, false, 'wide'],
			[1440, 900, true, 'wide'],
			[400, 800, false, 'narrow'],
			[400, 800, true, 'narrow'],
		]) {
			await view(w, h, dark)
			if (size === 'narrow') await drawer(rail)
			await pause(250)
			await shot(`${size}-${dark ? 'dark' : 'light'}-${name}`)
		}
		await drawer(false)
		await view(1440, 900, false)
	}
	const here = () => js('return location.pathname.match(/\\/session\\/([0-9a-f-]{36})/)?.[1] || null')
	const newSession = () => js("document.getElementById('new-session').click(); return true")
	const say = (text) =>
		js(
			`const p = document.getElementById('prompt'); p.value = ${JSON.stringify(text)}; document.getElementById('composer').requestSubmit(); return true`,
		)
	const mark = (id) => `document.querySelector('#session-list .session-open[data-id="${id}"]')?.dataset.live`
	const openRow = (id) =>
		js(`document.querySelector('#session-list .session-open[data-id="${id}"]').click(); return true`)
	const chatText = "document.getElementById('messages').textContent"
	const runningRows = "document.querySelectorAll('#session-list .session-open[data-live]').length"
	/** Starts a new session streaming SLOW-<tag> ; answers its id. */
	const slow = async (tag) => {
		await newSession()
		await wait(
			'an empty session',
			`!location.pathname.includes('/session/') && !document.getElementById('messages').children.length`,
		)
		await say(`SLOW-${tag}`)
		await wait(`${tag} streaming`, `${chatText}.includes('${tag}-mot2')`)
		const id = await wait(`${tag}'s id in the URL`, 'location.pathname.match(/\\/session\\/([0-9a-f-]{36})/)?.[1]')
		await wait(`${tag}'s row marked « en cours »`, `${mark(id)} === 'running'`)
		return id
	}
	const ids = {}

	await scenario('A-TWO-RUNNING', async () => {
		await view(1440, 900, false)
		// A token for the mock (any text of the right form) when the server holds none ; never a real one.
		await js(
			"const r = await fetch('/api/token'); if ((await r.json()).state === 'absent') await fetch('/api/token', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: 'sk-ant-oat01-' + 'MOCKONLY'.repeat(5) }) }); return true",
		)
		await js(
			"const p = document.getElementById('settings'); if (p.open) document.getElementById('token-later').click(); return true",
		)
		// The showcase project folded : the sessions without project in sight.
		await js(
			"const li = document.querySelector('#session-list .project[data-nom=\"exemples\"]'); if (li && li.dataset.folded !== 'true') li.querySelector('.project-fold').click(); return true",
		)
		ids.A = await slow('A')
		ids.B = await slow('B')
		if ((await js(`return ${mark(ids.A)}`)) !== 'running') throw new Error('A is not marked « en cours » once B runs')
		const marks = await js(
			"return [...document.querySelectorAll('#session-list .session-open[data-live]')].map(b => [b.dataset.id.slice(0, 8), b.querySelector('.session-live').textContent])",
		)
		await four('two-running', { rail: true })
		return JSON.stringify(marks)
	})

	await scenario('B-SWITCH', async () => {
		await openRow(ids.A)
		await wait(
			'A shown, streaming',
			`location.pathname.includes('${ids.A}') && ${chatText}.includes('A-mot') && document.getElementById('messages').lastElementChild?.classList.contains('working')`,
		)
		const before = await js(`return ${chatText}.match(/A-mot\\d+/g).length`)
		await pause(1500)
		const later = await js(`return [${chatText}.match(/A-mot\\d+/g).length, /B-mot/.test(${chatText})]`)
		if (later[0] <= before) throw new Error('A does not stream live once opened')
		if (later[1]) throw new Error("a B word in A's chat")
		await shot('wide-light-on-A')
		await view(400, 800, true)
		await shot('narrow-dark-on-A')
		await view(1440, 900, false)
		await openRow(ids.B)
		await wait('B shown, streaming', `location.pathname.includes('${ids.B}') && ${chatText}.includes('B-mot')`)
		await pause(1500)
		if (await js(`return /A-mot/.test(${chatText})`)) throw new Error("an A word in B's chat")
		await shot('wide-light-on-B')
		await view(1440, 900, true)
		await shot('wide-dark-on-B')
		await view(400, 800, false)
		await shot('narrow-light-on-B')
		await view(1440, 900, false)
		return `A ${before}→${later[0]} words while shown ; B alone on B`
	})

	await scenario('C-WAITING', async () => {
		await newSession()
		await wait(
			'an empty session',
			`!location.pathname.includes('/session/') && !document.getElementById('messages').children.length`,
		)
		await say('ASK')
		await wait('the question card', "document.querySelector('#messages .ask:not(.done)')")
		ids.Q = await wait("the asking session's id", 'location.pathname.match(/\\/session\\/([0-9a-f-]{36})/)?.[1]')
		await wait('its row marked « attend ta réponse »', `${mark(ids.Q)} === 'waiting'`)
		const text = await js(
			`return document.querySelector('#session-list .session-open[data-id="${ids.Q}"] .session-live').textContent`,
		)
		await four('waiting', { rail: true })
		return text
	})

	await scenario('D-CAP', async () => {
		// Three running : the question's session, and SLOW ones while A and B may have ended.
		let n = await js(`return ${runningRows}`)
		for (const tag of ['C', 'D']) {
			if (n >= 3) break
			ids[tag] = await slow(tag)
			n = await js(`return ${runningRows}`)
		}
		if (n < 3) throw new Error(`only ${n} sessions running`)
		await newSession()
		await wait(
			'an empty session',
			`!location.pathname.includes('/session/') && !document.getElementById('messages').children.length`,
		)
		await say('SLOW-E')
		await wait('the cap message', `${chatText}.includes('Claude travaille déjà dans 3 sessions')`)
		const box = await js("return document.getElementById('prompt').value")
		if (box !== 'SLOW-E') throw new Error(`the box holds « ${box} »`)
		if (await here()) throw new Error('a 4th session started')
		await four('cap')
		// Clean up : the question answered, so its session ends.
		await openRow(ids.Q)
		await wait('the question card again', "document.querySelector('#messages .ask:not(.done) .option')")
		await js("document.querySelector('#messages .ask:not(.done) .option').click(); return true")
		await js("document.getElementById('prompt').value = ''; return true")
		return `${n} running ; the box kept « ${box} »`
	})

	await scenario('E-MOVE-VIDEO', async () => {
		await view(1280, 720, false)
		await wait('every session idle', `${runningRows} === 0`, 60_000)
		// The rail is fetched again when a turn ends anywhere : let the last one land.
		await pause(2000)
		// The second row without project : opened (nothing moves), then a message (it slides to the top).
		const rows =
			"[...document.querySelectorAll('#session-list .project.no-project .session-open')].map(b => b.dataset.id)"
		const before = await js(`return ${rows}`)
		const q = before[1]
		let opened
		await record(
			'row-slides-to-top',
			async () => {
				await pause(800)
				await openRow(q)
				await wait('the second row opened', `location.pathname.includes('${q}')`)
				await pause(1500)
				opened = await js(`return ${rows}`)
				await say('Bonjour, une petite retouche')
				await wait(
					'the reply ended',
					"document.getElementById('stop').hidden && document.getElementById('messages').textContent.includes('Réponse simulée')",
				)
				await wait('the row on top', `${rows}[0] === '${q}'`)
				await pause(1500)
			},
			{ screencast: true },
		)
		if (JSON.stringify(opened) !== JSON.stringify(before)) throw new Error('opening the session moved the rail')
		await shot('wide-light-after-move')
		return `opened : same order ; after the message : ${q.slice(0, 8)} on top`
	})
}
