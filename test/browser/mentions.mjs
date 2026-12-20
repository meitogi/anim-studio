// Browser suite for @mentions — no token needed : the composer's « @ » list
// open on « @nitr » (wide light + dark, narrow light), a folder drilled
// (animations/nitrites-s01-titre/ chosen, the list on its content), and the
// chips that @paths become in a sent message and in Claude's reply (light,
// dark, one focused, one opened).
//
// Precondition (not done by the suite) :
//   the stack up and forwarded on localhost:26300 (repo README, dev section)
//   /work/animations/nitrites-s01-titre/ present (the suite fails fast without it)
//
// Run (instance b of the agent browser) :
//   CDP_INSTANCE=b \
//   AGENT_BROWSER_ORIGINS="$(sed -n 's/^AGENT_BROWSER_ORIGINS=//p' /workspace/.devcontainer/.env)" \
//   node /opt/devcontainer/base/skills/visual-loop/scripts/e2e.mjs \
//     --suite test/browser/mentions.mjs \
//     --proofs .tmp/proofs/mentions
//
// Seeds through the page's own API (idempotent) : uploads/note de tournage.txt
// (a name with spaces, for the quoted form). It stays. The chat's messages are
// fed with receive() (nothing is sent to Claude) and cleared at the end.
// Every wait prints what it waits for and fails within its timeout.

import { STUDIO } from './env.mjs'

export const meta = {
	url: `${STUDIO}/`,
	login: false,
	ready: "document.getElementById('link-state')?.dataset.up === 'true' && !!document.getElementById('mention-list')",
	player: {},
}

const USER =
	'Reprends @animations/nitrites-s01-titre/ avec le texte de @"uploads/note de tournage.txt", garde @/home/node/.claude/CLAUDE.md en tête et regarde @inconnu/rien.png.'
const CLAUDE =
	'J\'ai repris @animations/nitrites-s01-titre/ : le titre entre maintenant en 0,6 s. Le texte vient de @"uploads/note de tournage.txt" ; les réglages sont dans `@animations/nitrites-s01-titre/params.json`.'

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
	/** Types `text` in the composer, caret at the end, as the person would (an input event). */
	const typeInPrompt = (text) =>
		js(
			`const p = document.getElementById('prompt'); p.focus(); p.value = ${JSON.stringify(text)}; p.setSelectionRange(p.value.length, p.value.length); p.dispatchEvent(new Event('input', { bubbles: true })); return true`,
		)
	const rows = () =>
		js(
			"return [...document.querySelectorAll('#mention-list .mention-row .mention-path')].map(r => r.textContent).join(' | ')",
		)
	const listOpen =
		"!document.getElementById('mention-list').hidden && document.querySelectorAll('#mention-list .mention-row').length > 0"

	await scenario('M0-SEED', async () => {
		await view(1440, 900, false)
		await js(
			"const p = document.getElementById('settings'); if (p.open) document.getElementById('token-later').click(); return true",
		)
		const seeded = await js(`
      const anim = await fetch('/api/files?dir=' + encodeURIComponent('animations/nitrites-s01-titre'))
      if (!anim.ok) throw new Error('animations/nitrites-s01-titre/ missing in /work (precondition)')
      await fetch('/api/files/upload?dir=uploads&name=' + encodeURIComponent('note de tournage.txt') + '&overwrite=1', { method: 'POST', body: 'Titre : Les nitrites, vraiment dangereux ?\\n' })
      const s = await (await fetch('/api/files/search?q=nitr')).json()
      return s.entries.map(e => e.path).join(' | ')
    `)
		if (!/animations\/nitrites-s01-titre/.test(seeded)) throw new Error(`search nitr : ${seeded}`)
		return seeded
	})

	await scenario('M1-LIST', async () => {
		await view(1440, 900, false)
		await typeInPrompt('Reprends le titre de @nitr')
		await wait('the list on « @nitr »', listOpen)
		await pause(300)
		const got = await rows()
		// Data-independent : the first row is a folder, and the animation comes before its own export.
		const list = got.split(' | ')
		if (!list[0].endsWith('/')) throw new Error(`first row is not a folder : ${got}`)
		const a = list.indexOf('animations/nitrites-s01-titre/'),
			e = list.indexOf('exports/nitrites-s01-titre.webm')
		if (a < 0 || (e >= 0 && e < a)) throw new Error(`the animation must come before its export : ${got}`)
		await shot('wide-light-list-nitr')
		await js(
			"document.getElementById('prompt').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true })); return true",
		)
		await pause(200)
		await shot('wide-light-list-arrow-down')
		await view(1440, 900, true)
		await typeInPrompt('Reprends le titre de @nitr')
		await wait('the list again (dark)', listOpen)
		await pause(300)
		await shot('wide-dark-list-nitr')
		await view(400, 800, false)
		await typeInPrompt('Reprends le titre de @nitr')
		await wait('the list again (narrow)', listOpen)
		await pause(300)
		const inside = await js(
			"const r = document.getElementById('mention-list').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.top >= 0",
		)
		if (!inside) throw new Error('the list leaves the narrow window')
		await shot('narrow-light-list-nitr')
		return got
	})

	await scenario('M2-DRILL', async () => {
		await view(1440, 900, false)
		await typeInPrompt('Reprends le titre de @nitr')
		await wait('the list on « @nitr »', listOpen)
		// By its path : the shipped example nitrite-ion-3d also matches « nitr », and comes first.
		await js(
			"[...document.querySelectorAll('#mention-list .mention-row')].find(r => r.querySelector('.mention-path')?.textContent === 'animations/nitrites-s01-titre/').click(); return true",
		)
		await wait(
			'the folder drilled',
			"document.getElementById('prompt').value.endsWith('@animations/nitrites-s01-titre/') && [...document.querySelectorAll('#mention-list .mention-path')].some(r => r.textContent.startsWith('animations/nitrites-s01-titre/index'))",
		)
		await pause(300)
		const got = await rows()
		await shot('wide-light-drill-folder')
		await js(
			"const p = document.getElementById('prompt'); p.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); p.value = ''; p.blur(); return true",
		)
		return got
	})

	await scenario('M3-CHIPS', async () => {
		await view(1440, 900, false)
		await js(
			`const a = await import('/app.js'); a.receive({ type: 'reset' }); a.receive({ type: 'user', text: ${JSON.stringify(USER)} }); a.receive({ type: 'delta', text: ${JSON.stringify(CLAUDE)} }); a.receive({ type: 'assistant-end' }); return true`,
		)
		await wait(
			'the chips',
			"document.querySelectorAll('#messages .msg.user .mention-chip').length === 3 && document.querySelectorAll('#messages .msg.assistant .mention-chip').length === 2",
		)
		const plain = await js(
			"return /@inconnu\\/rien\\.png/.test(document.querySelector('#messages .msg.user').textContent) && document.querySelector('#messages .msg.assistant code').textContent",
		)
		if (!plain) throw new Error('the unknown path or the code is not plain')
		await pause(300)
		await shot('wide-light-chips')
		await view(1440, 900, true)
		await shot('wide-dark-chips')
		await view(1440, 900, false)
		await js("document.querySelector('#messages .mention-chip').focus(); return true")
		await shot('wide-light-chip-focused')
		await view(400, 800, false)
		await shot('narrow-light-chips')
		await view(1440, 900, false)
		await js('document.querySelector(\'#messages .mention-chip[data-type="animation"]\').click(); return true')
		await wait(
			'Aperçu on the animation',
			"!document.getElementById('side-panel').hidden && document.querySelector('.tabs [aria-selected=\"true\"]')?.dataset.tab === 'preview'",
		)
		await pause(800)
		await shot('wide-light-chip-opened-preview')
		const types = await js(
			"return [...document.querySelectorAll('#messages .mention-chip')].map(c => c.dataset.type + ':' + c.dataset.path).join(' | ')",
		)
		await js(
			"const l = await import('/layout.js'); l.closePanel(); const a = await import('/app.js'); a.receive({ type: 'reset' }); return true",
		)
		return types
	})
}
