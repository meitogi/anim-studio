// Browser suite for the two folders — no token needed : Fichiers with its two
// roots, « Mes fichiers » (/work, open) and « Claude » (Claude's home, folded),
// wide light + dark and narrow ; the hidden-files toggle ; « Claude »
// unfolded ; the memory file and the person's CLAUDE.md in the editor ; the
// « @ » list offering « Tes consignes » / « Mémoire de Claude ».
//
// Precondition (not done by the suite) :
//   the stack up and forwarded on localhost:26300 (repo README, dev section)
//
// Run (instance b of the agent browser) :
//   CDP_INSTANCE=b \
//   AGENT_BROWSER_ORIGINS="$(sed -n 's/^AGENT_BROWSER_ORIGINS=//p' /workspace/.devcontainer/.env)" \
//   node /opt/devcontainer/base/skills/visual-loop/scripts/e2e.mjs \
//     --suite test/browser/folders.mjs \
//     --proofs .tmp/proofs/folders
//
// Seeds through the page's own editor API (idempotent) : claude/memory/MEMORY.md
// and claude/memory/couleurs.md, two sample memory notes. They stay.
// Every wait prints what it waits for and fails within its timeout.

import { STUDIO } from './env.mjs'

export const meta = {
	url: `${STUDIO}/`,
	login: false,
	ready: "document.getElementById('link-state')?.dataset.up === 'true' && !!document.getElementById('root-claude')",
	player: {},
}

const MEMORY = '- [Couleurs préférées](couleurs.md) — vert sapin #1f6f5c, jamais de rouge vif\n'
const NOTE =
	'---\nname: couleurs\ndescription: Couleurs préférées de la chaîne\ntype: user\n---\nLa chaîne utilise le vert sapin #1f6f5c ; le rouge vif est réservé aux alertes.\n'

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
	const layout = (call) => js(`const l = await import('/layout.js'); l.${call}; return true`)
	const labels = (id) =>
		js(`return [...document.querySelectorAll('#${id} .entry .label')].map(e => e.textContent).join(' | ')`)
	/** Clicks the row `name` of the list `id`. */
	const row = (id, name) =>
		js(
			`const r = [...document.querySelectorAll('#${id} .entry')].find(e => e.querySelector('.label').textContent === ${JSON.stringify(name)}); if (!r) throw new Error('no row ' + ${JSON.stringify(name)} + ' in #${id}'); r.querySelector('.name').click(); return true`,
		)
	const typeInPrompt = (text) =>
		js(
			`const p = document.getElementById('prompt'); p.focus(); p.value = ${JSON.stringify(text)}; p.setSelectionRange(p.value.length, p.value.length); p.dispatchEvent(new Event('input', { bubbles: true })); return true`,
		)

	await scenario('F0-SEED', async () => {
		await view(1440, 900, false)
		await js(
			"const p = document.getElementById('settings'); if (p.open) document.getElementById('token-later').click(); return true",
		)
		const seeded = await js(`
      const put = async (path, text) => {
        const r = await fetch('/api/files/text?root=claude&force=1&path=' + encodeURIComponent(path), { method: 'PUT', headers: { 'content-type': 'text/plain; charset=utf-8' }, body: text })
        if (!r.ok) throw new Error(path + ' : HTTP ' + r.status + ' ' + await r.text())
      }
      await put('memory/MEMORY.md', ${JSON.stringify(MEMORY)})
      await put('memory/couleurs.md', ${JSON.stringify(NOTE)})
      const home = await (await fetch('/api/files?root=claude&dir=')).json()
      return home.entries.map(e => e.name).join(' ')
    `)
		if (!/\bCLAUDE\.md\b/.test(seeded) || !/\bmemory\b/.test(seeded))
			throw new Error(`Claude's home lacks CLAUDE.md or memory/ : ${seeded}`)
		return `Claude's home : ${seeded}`
	})

	await scenario('F1-TWO-ROOTS', async () => {
		await view(1440, 900, false)
		await layout("openPanel('files')")
		await wait('Fichiers listed', "document.querySelectorAll('#files-list .entry').length > 0")
		const state = await js(
			`return { work: document.getElementById('root-work').open, claude: document.getElementById('root-claude').open, order: [...document.querySelectorAll('.files-root > summary .root-name')].map(e => e.textContent).join(' / ') }`,
		)
		if (!state.work || state.claude)
			throw new Error(`expected « Mes fichiers » open and « Claude » folded : ${JSON.stringify(state)}`)
		if (state.order !== 'Mes fichiers / Claude') throw new Error(`root order ${state.order}`)
		const shown = await labels('files-list')
		for (const hidden of [
			'.claude',
			'.env',
			'package.json',
			'yarn.lock',
			'pnpm-lock.yaml',
			'bunfig.toml',
			'node_modules',
			'.anim-studio',
		]) {
			if (shown.split(' | ').includes(hidden)) throw new Error(`${hidden} shown while hidden files are off : ${shown}`)
		}
		for (const want of ['animations', 'exports', 'pages', 'uploads', 'videos'])
			if (!shown.split(' | ').includes(want)) throw new Error(`${want} missing : ${shown}`)
		await shot('wide-light-two-roots')
		await view(1440, 900, true)
		await shot('wide-dark-two-roots')
		await view(400, 860, false)
		await pause(400)
		await shot('narrow-light-two-roots')
		await view(400, 860, true)
		await shot('narrow-dark-two-roots')
		await view(1440, 900, false)
		return `roots ${state.order} ; « Mes fichiers » : ${shown}`
	})

	await scenario('F2-HIDDEN-TOGGLE', async () => {
		await js(
			"const t = document.getElementById('files-hidden'); t.checked = true; t.dispatchEvent(new Event('change')); return true",
		)
		await wait(
			'hidden entries listed',
			"[...document.querySelectorAll('#files-list .entry .label')].some(e => e.textContent === '.claude')",
		)
		const shown = await labels('files-list')
		await shot('wide-light-hidden-shown')
		await js(
			"const t = document.getElementById('files-hidden'); t.checked = false; t.dispatchEvent(new Event('change')); return true",
		)
		await wait(
			'hidden again',
			"![...document.querySelectorAll('#files-list .entry .label')].some(e => e.textContent === '.claude')",
		)
		return `with the toggle : ${shown}`
	})

	await scenario('F3-CLAUDE-UNFOLDED', async () => {
		await js("document.querySelector('#root-claude > summary').click(); return true")
		await wait(
			'« Claude » listed',
			"document.getElementById('root-claude').open && document.querySelectorAll('#claude-list .entry').length > 0",
		)
		const shown = await labels('claude-list')
		const deletable = await js(
			"return [...document.querySelectorAll('#claude-list .entry')].filter(e => e.querySelector('.delete')).map(e => e.querySelector('.label').textContent).join(' ')",
		)
		if (deletable) throw new Error(`delete offered at the top of Claude's home : ${deletable}`)
		if (await js("return document.querySelectorAll('#claude-list .mention').length"))
			throw new Error("« @ » offered on Claude's files")
		await js("document.querySelector('#root-work > summary').click(); return true")
		await pause(300)
		await shot('wide-light-claude-unfolded')
		await view(1440, 900, true)
		await shot('wide-dark-claude-unfolded')
		await view(400, 860, false)
		await pause(300)
		await shot('narrow-light-claude-unfolded')
		await view(1440, 900, false)
		return `« Claude » : ${shown}`
	})

	await scenario('F4-MEMORY-IN-EDITOR', async () => {
		await row('claude-list', 'memory')
		await wait(
			'memory/ listed',
			"[...document.querySelectorAll('#claude-list .entry .label')].some(e => e.textContent === 'MEMORY.md')",
		)
		const deletable = await js(
			"return [...document.querySelectorAll('#claude-list .entry')].map(e => e.querySelector('.label').textContent + (e.querySelector('.delete') ? ' (supprimable)' : '')).join(' | ')",
		)
		if (!/MEMORY\.md \(supprimable\)/.test(deletable)) throw new Error(`memory files not deletable : ${deletable}`)
		await row('claude-list', 'MEMORY.md')
		await wait(
			'MEMORY.md in the editor',
			`(document.querySelector('#files-preview .editor-text')?.value || '').includes('vert sapin')`,
		)
		const head = await js(
			"return document.querySelector('#files-preview .editor-path').textContent + ' — ' + document.querySelector('#files-preview .editor-foot .muted').textContent",
		)
		if (!head.startsWith('claude/memory/MEMORY.md')) throw new Error(`editor head : ${head}`)
		await shot('wide-light-memory-editor')
		await view(1440, 900, true)
		await shot('wide-dark-memory-editor')
		await view(400, 860, false)
		await pause(300)
		await shot('narrow-light-memory-editor')
		await view(1440, 900, false)
		return `${deletable} ; editor : ${head}`
	})

	await scenario('F5-CONSIGNES-IN-EDITOR', async () => {
		await js("document.querySelector('#claude-crumbs .crumb').click(); return true")
		await wait(
			"Claude's home again",
			"[...document.querySelectorAll('#claude-list .entry .label')].some(e => e.textContent === 'CLAUDE.md')",
		)
		await row('claude-list', 'CLAUDE.md')
		await wait(
			'CLAUDE.md in the editor',
			`(document.querySelector('#files-preview .editor-text')?.value || '').includes('Mes consignes')`,
		)
		const head = await js(
			"return document.querySelector('#files-preview .editor-path').textContent + ' — ' + document.querySelector('#files-preview .editor-foot .muted').textContent",
		)
		if (!head.startsWith('claude/CLAUDE.md')) throw new Error(`editor head : ${head}`)
		await shot('wide-light-consignes-editor')
		await view(1440, 900, true)
		await shot('wide-dark-consignes-editor')
		await view(1440, 900, false)
		return `editor : ${head}`
	})

	await scenario('F6-AT-LIST', async () => {
		await layout('closePanel()')
		await typeInPrompt('Relis @consig')
		await wait(
			'the « @ » list on « Tes consignes »',
			"!document.getElementById('mention-list').hidden && [...document.querySelectorAll('#mention-list .mention-path')].some(e => e.textContent === 'Tes consignes')",
		)
		await shot('wide-light-at-consignes')
		await typeInPrompt('Relis @')
		await wait(
			'a bare « @ » : /work, then the two fixed entries',
			"[...document.querySelectorAll('#mention-list .mention-path')].map(e => e.textContent).slice(-2).join() === 'Tes consignes,Mémoire de Claude'",
		)
		const rows = await js(
			"return [...document.querySelectorAll('#mention-list .mention-row')].map(r => r.querySelector('.mention-path').textContent + ' (' + r.querySelector('.mention-hint').textContent + ')').join(' | ')",
		)
		await shot('wide-light-at-bare')
		await js(
			"const p = document.getElementById('prompt'); p.value = ''; p.dispatchEvent(new Event('input', { bubbles: true })); p.blur(); return true",
		)
		return rows
	})
}
