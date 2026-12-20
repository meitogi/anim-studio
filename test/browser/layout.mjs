// Browser suite for the « chat first » layout (layout A) — no token needed.
// A fake Claude message is fed to the page's own rendering function
// (`receive` in /app.js), so the card, « Ouvrir à côté » and the panel are
// exercised exactly as a real reply would drive them.
//
// Precondition (not done by the suite) :
//   cd <the checkout>   (or the main checkout once merged)
//   mkdir -p work && docker compose -p anim-studio up -d --build
//   node scripts/dev-forward.mjs &          (localhost:26300-26302 → the stack)
//   No token pasted (the suite checks the token window of a fresh load).
//
// Run (instance b of the agent browser) :
//   WORK=<the checkout>/work \
//   CDP_INSTANCE=b \
//   AGENT_BROWSER_ORIGINS="$(sed -n 's/^AGENT_BROWSER_ORIGINS=//p' /workspace/.devcontainer/.env)" \
//   node /opt/devcontainer/base/skills/visual-loop/scripts/e2e.mjs \
//     --suite test/browser/layout.mjs \
//     --proofs .tmp/proofs/layout
//
// WORK is the host folder mounted as /work : the delete scenario copies the
// sample `exemple` to `a-supprimer` there and deletes that copy through the
// page (the sample itself is never deleted). Every wait prints what it waits
// for and fails within its timeout.

import { WORK, proofsOf, STUDIO, NETWORK } from './env.mjs'
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const VICTIM = 'a-supprimer'

export const meta = {
	url: `${STUDIO}/`,
	login: false,
	ready:
		"document.getElementById('link-state')?.dataset.up === 'true' && document.querySelectorAll('#gallery-list .anim-card').length > 0",
	player: {},
}

/**
 * In-page measurement of control rows (an expression : a function of the row
 * selectors). For every visible button / select / text input / link drawn as
 * a button inside each matching container, grouped into visual lines : the
 * box top, height and vertical centre, and the centre of its text. A line
 * passes when each of these spreads by 1 px or less ; the offenders are the
 * controls more than 1 px away from the line's median. `edges` : groups of
 * selectors whose left edges must line up within 1 px.
 */
export const ALIGN = `((rows, edges = {}) => {
  const CONTROLS = 'button, select, input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=hidden]):not([type=file]), a.button, .button, a.network, a.link, a.back'
  const shown = e => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden'
  const label = e => e.id ? '#' + e.id : ((e.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 16) || e.getAttribute('aria-label') || e.tagName.toLowerCase())
  const textMid = e => {
    if (e.tagName === 'SELECT' || e.tagName === 'INPUT') return null
    const walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT)
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      if (!n.textContent.trim()) continue
      const r = document.createRange()
      r.selectNodeContents(n)
      const b = r.getBoundingClientRect()
      if (b.height) return b.top + b.height / 2
    }
    return null
  }
  const median = a => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)] }
  const r1 = x => Math.round(x * 10) / 10
  const out = []
  for (const sel of rows) {
    const boxes = [...document.querySelectorAll(sel)].filter(shown).slice(0, 3)
    boxes.forEach((box, bi) => {
      const items = [...box.querySelectorAll(CONTROLS)].filter(shown).map(e => {
        const b = e.getBoundingClientRect()
        return { name: label(e), top: b.top, h: b.height, mid: b.top + b.height / 2, text: textMid(e) }
      }).sort((a, b) => a.mid - b.mid)
      const lines = []
      for (const it of items) {
        const line = lines.at(-1)
        if (line && Math.abs(it.mid - line[0].mid) <= line[0].h / 2) line.push(it)
        else lines.push([it])
      }
      lines.forEach((line, li) => {
        const stat = k => { const v = line.map(i => i[k]).filter(x => x !== null); return v.length ? [r1(Math.min(...v)), r1(Math.max(...v))] : null }
        const m = { h: median(line.map(i => i.h)), top: median(line.map(i => i.top)), mid: median(line.map(i => i.mid)) }
        const texts = line.map(i => i.text).filter(x => x !== null)
        const mt = texts.length ? median(texts) : null
        const offenders = line.filter(i => Math.abs(i.h - m.h) > 1 || Math.abs(i.top - m.top) > 1 || Math.abs(i.mid - m.mid) > 1 || (i.text !== null && Math.abs(i.text - mt) > 1))
          .map(i => i.name + ' h' + r1(i.h) + ' top' + r1(i.top) + (i.text !== null ? ' text' + r1(i.text) : ''))
        out.push({ row: sel + (boxes.length > 1 ? '[' + bi + ']' : ''), line: li + 1, n: line.length, h: stat('h'), top: stat('top'), mid: stat('mid'), text: stat('text'), ok: offenders.length === 0, offenders, names: line.map(i => i.name).join(', ') })
      })
    })
  }
  for (const group in edges) {
    const xs = edges[group].map(sel => { const e = [...document.querySelectorAll(sel)].find(shown); return e ? { sel, x: r1(e.getBoundingClientRect().left) } : null }).filter(Boolean)
    if (xs.length < 2) continue
    const m = median(xs.map(x => x.x))
    const offenders = xs.filter(x => Math.abs(x.x - m) > 1).map(x => x.sel + ' x' + x.x)
    out.push({ row: 'left edges : ' + group, line: 0, n: xs.length, h: null, top: null, mid: null, text: null, left: [Math.min(...xs.map(x => x.x)), Math.max(...xs.map(x => x.x))], ok: offenders.length === 0, offenders, names: xs.map(x => x.sel + '@' + x.x).join(', ') })
  }
  return out
})`

/**
 * In-page measurement of the content INSIDE each control (an expression : a
 * function of container selectors). For every visible control in the
 * containers : the box of its content (the union of its text nodes' range
 * rects and of its svg / img rects) against the control's own border box.
 * dy = content centre − box centre, vertically for every control ;
 * dx too for an icon-only control (no word, one glyph or an svg). A control
 * passes when |dy| (and |dx|) ≤ 1 px. Selects and text inputs are drawn by
 * the browser and skipped.
 */
export const CENTRE = `((containers) => {
  const CONTROLS = 'button, a.button, label.button, .button, a.network, a.link, a.back, [role=tab]'
  const shown = e => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden'
  const label = e => e.id ? '#' + e.id : ((e.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 20) || e.getAttribute('aria-label') || e.tagName.toLowerCase())
  const r1 = x => Math.round(x * 10) / 10
  const out = []
  const seen = []
  for (const sel of containers) {
    for (const box of [...document.querySelectorAll(sel)].filter(shown)) {
      const controls = [...(box.matches(CONTROLS) ? [box] : []), ...box.querySelectorAll(CONTROLS)].filter(shown)
      for (const c of controls.slice(0, 40)) {
        if (seen.includes(c)) continue
        seen.push(c)
        const rects = []
        const walk = document.createTreeWalker(c, NodeFilter.SHOW_TEXT)
        let text = ''
        for (let n = walk.nextNode(); n; n = walk.nextNode()) {
          if (!n.textContent.trim()) continue
          const r = document.createRange()
          r.selectNodeContents(n)
          for (const b of r.getClientRects()) if (b.width && b.height) { rects.push(b); text += n.textContent.trim() }
        }
        for (const g of c.querySelectorAll('svg, img')) if (shown(g)) rects.push(g.getBoundingClientRect())
        if (!rects.length) continue
        const top = Math.min(...rects.map(b => b.top)), bottom = Math.max(...rects.map(b => b.bottom))
        const left = Math.min(...rects.map(b => b.left)), right = Math.max(...rects.map(b => b.right))
        const b = c.getBoundingClientRect()
        const dy = (top + bottom) / 2 - (b.top + b.height / 2)
        const icon = [...text].length <= 1
        const dx = icon ? (left + right) / 2 - (b.left + b.width / 2) : null
        const ok = Math.abs(dy) <= 1 && (dx === null || Math.abs(dx) <= 1)
        out.push({ where: sel, name: label(c), h: r1(b.height), dy: r1(dy), dx: dx === null ? null : r1(dx), ok })
      }
    }
  }
  return out
})`

/** One printable line per control ; Δ in px. */
export function centreTable(where, rows) {
	return rows.map(
		(r) =>
			`${r.ok ? 'OK  ' : 'FAIL'} ${where.padEnd(13)} ${r.where.slice(0, 26).padEnd(26)} ${r.name.slice(0, 26).padEnd(26)} h${String(r.h).padEnd(5)} dy ${String(r.dy).padStart(5)}${r.dx === null ? '' : ' dx ' + String(r.dx).padStart(5)}`,
	)
}

/** One printable line per measured row ; the failing ones carry their offenders. */
export function alignTable(where, rows) {
	const span = (v) => (v ? (v[0] === v[1] ? String(v[0]) : `${v[0]}–${v[1]}`) : '–')
	return rows.map(
		(r) =>
			`${r.ok ? 'OK  ' : 'FAIL'} ${where.padEnd(13)} ${(r.row + (r.line ? ' #' + r.line : '')).padEnd(34)} n=${String(r.n).padEnd(2)} ${r.left ? 'left ' + span(r.left) : `h ${span(r.h)} top ${span(r.top)} mid ${span(r.mid)} text ${span(r.text)}`}${r.ok ? '' : '  ← ' + r.offenders.join(' ; ')}`,
	)
}

const REPLY = [
	'Bonne idée. Je fais une animation de 2 secondes en 3 temps :',
	'1. le titre « Nitrites » qui entre ;',
	'2. le point qui pulse ;',
	'3. la sortie.',
	'',
	'Animation prête : [Nitrites — exemple](/animations/exemple/)',
	"Clique sur « Ouvrir à côté » pour la voir, changer le fond et l'exporter. La doc est sur [ce site](https://example.com).",
].join('\n')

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
	const visible = (sel) =>
		`(() => { const e = document.querySelector(${JSON.stringify(sel)}); return !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden' })()`
	const mouse = (type, x, y) =>
		conn.send(
			'Input.dispatchMouseEvent',
			{ type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 },
			sid,
		)

	await scenario('L1-TOKEN-WINDOW', async () => {
		await view(1440, 900, false)
		await wait('the token window open on a fresh load', "document.getElementById('settings').open === true")
		const badge = await js(
			"return [document.getElementById('token-badge').dataset.state, getComputedStyle(document.getElementById('token-badge')).color]",
		)
		if (badge[0] !== 'absent') throw new Error(`badge state ${badge[0]}`)
		await shot('wide-light-token-window')
		await view(1440, 900, true)
		await shot('wide-dark-token-window')
		await view(400, 800, false)
		await shot('narrow-light-token-window')
		await view(1440, 900, false)
		// A validation error stays inside the window (the format check : no token is sent anywhere real).
		await js(
			"document.getElementById('token-input').value = 'pas-un-token'; document.getElementById('token-form').requestSubmit(); return true",
		)
		await wait(
			'the error line in the window',
			"!document.getElementById('token-error').hidden && document.getElementById('settings').open",
		)
		const error = await js("return document.getElementById('token-error').textContent")
		await shot('wide-light-token-error')
		await click('#token-later')
		await wait('« Plus tard » closes it', "document.getElementById('settings').open === false")
		await click('#token-badge')
		await wait('the red badge reopens it', "document.getElementById('settings').open === true")
		await click('#token-later')
		return `badge ${badge.join(' ')} ; error « ${error} »`
	})

	await scenario('L2-CHAT-ALONE', async () => {
		await view(1440, 900, false)
		if (!(await js("return document.getElementById('side-panel').hidden"))) throw new Error('the panel is open on load')
		await js(`const m = await import('/app.js')
      m.receive({ type: 'user', text: 'Fais-moi une animation sur les nitrites : le titre qui entre, puis un point qui pulse.' })
      m.receive({ type: 'delta', text: ${JSON.stringify(REPLY.slice(0, 40))} })
      m.receive({ type: 'delta', text: ${JSON.stringify(REPLY.slice(40))} })
      m.receive({ type: 'tool', summary: '› Écrit animations/exemple/index.html' })
      return true`)
		await wait('the card for exemple', '!!document.querySelector(\'.result-card button[data-anim="exemple"]\')')
		const card = await js(
			"const c = document.querySelector('.result-card'); return { title: c.querySelector('.title').textContent, button: c.querySelector('button').textContent, links: document.querySelectorAll('#messages a').length }",
		)
		if (card.button !== 'Ouvrir à côté ›') throw new Error(`button reads « ${card.button} »`)
		if (card.links !== 0) throw new Error('a link in a message is clickable')
		const column = await js(
			"const r = document.querySelector('.msg.user').getBoundingClientRect(); const c = document.getElementById('messages').getBoundingClientRect(); return { messages: Math.round(c.width), rightEdge: Math.round(c.right - r.right) }",
		)
		await wait(
			'the card thumbnail to announce its format',
			"/16:9/.test(document.querySelector('.result-card .info').textContent)",
		)
		await pause(800)
		await shot('wide-light-chat-alone')
		await view(1440, 900, true)
		await shot('wide-dark-chat-alone')
		return `${JSON.stringify(card)} column ${JSON.stringify(column)}`
	})

	await scenario('L3-OPEN-BESIDE', async () => {
		await view(1440, 900, false)
		await click('.result-card button[data-anim="exemple"]')
		await wait(
			'the panel open on Aperçu',
			"!document.getElementById('side-panel').hidden && document.querySelector('.tabs [aria-selected=true]')?.closest('.tab-item')?.dataset.kind === 'animation'",
		)
		await wait(
			'the runtime to announce itself (/ 2.00 s)',
			"/\\/ 2\\.00 s/.test(document.getElementById('preview-time').textContent)",
		)
		const button = await js("return document.querySelector('.result-card button[data-anim=exemple]').textContent")
		if (button !== 'Ouvert à côté') throw new Error(`card button reads « ${button} »`)
		await pause(2200)
		await shot('wide-light-panel-preview')
		await view(1440, 900, true)
		await shot('wide-dark-panel-preview')
		await view(1440, 900, false)
		const shown = await js(
			"return (document.querySelector('.tabs [aria-selected=true]')?.closest('.tab-item')?.dataset.kind === 'animation' ? document.querySelector('.tabs [aria-selected=true]').closest('.tab-item').dataset.key : '')",
		)
		// « Plan prêt » : its card opens the Vidéos view beside the chat.
		await js(`const m = await import('/app.js')
      m.receive({ type: 'delta', text: 'Le plan est écrit.\\nPlan prêt : [Nitrites dans le jambon](/videos/nitrites-jambon/PLAN.md)' })
      m.receive({ type: 'assistant-end' })
      return true`)
		await wait('the plan card', '!!document.querySelector(\'.result-card button[data-plan="nitrites-jambon"]\')')
		await click('.result-card button[data-plan="nitrites-jambon"]')
		await wait(
			'the Vidéos view in the panel',
			"document.querySelector('.tabs [aria-selected=true]')?.closest('.tab-item')?.dataset.kind === 'videos' && !document.querySelector('[data-panel=\"videos\"]').hidden",
		)
		const plan = await js("return document.querySelector('.result-card button[data-plan]').textContent")
		await pause(600)
		await shot('wide-light-plan-card-videos')
		await click('.result-card button[data-anim="exemple"]')
		return `${button} ; ${shown} ; plan card « ${plan} »`
	})

	await scenario('L4-RESIZE', async () => {
		await view(1440, 900, false)
		const before = await js("return Math.round(document.getElementById('side-panel').getBoundingClientRect().width)")
		const s = await js(
			"const r = document.getElementById('splitter').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }",
		)
		say(`dragging the splitter from x=${Math.round(s.x)} to x=560`)
		await mouse('mouseMoved', s.x, s.y)
		await mouse('mousePressed', s.x, s.y)
		for (const x of [s.x - 60, s.x - 160, 560]) await mouse('mouseMoved', x, s.y)
		await mouse('mouseReleased', 560, s.y)
		const after = await js("return Math.round(document.getElementById('side-panel').getBoundingClientRect().width)")
		const stored = await js("return localStorage.getItem('anim-studio.panelWidth')")
		if (!(after > before + 100)) throw new Error(`panel ${before} → ${after} px`)
		if (!stored) throw new Error('width not remembered')
		await pause(500)
		await shot('wide-light-panel-resized')
		// Back to the default share for the next pictures.
		await js(
			"localStorage.setItem('anim-studio.panelWidth', '45'); document.getElementById('app').style.setProperty('--panel-w', '45%'); return true",
		)
		return `panel ${before} → ${after} px, stored ${stored} %`
	})

	await scenario('L5-GALLERY-DELETE', async () => {
		await view(1440, 900, false)
		rmSync(join(WORK, 'animations', VICTIM), { recursive: true, force: true })
		cpSync(join(WORK, 'animations', 'exemple'), join(WORK, 'animations', VICTIM), { recursive: true })
		await click('.menu [data-open="gallery"]')
		await click('#gallery-refresh')
		await wait(
			`the ${VICTIM} card`,
			`[...document.querySelectorAll('#gallery-list .name')].some(e => e.textContent === '${VICTIM}')`,
		)
		await wait(
			'the gallery cards to show their format',
			// Any ratio (the 0.2 examples have 9:16 ones) ; thumbnails are made only for the cards
			// shown (gallery.js, IntersectionObserver) : the first card without its format is scrolled in.
			"(() => { const c = [...document.querySelectorAll('#gallery-list .anim-card')].find(c => !/^(\\d+:\\d+|\\d+×\\d+) · /.test(c.querySelector('.muted').textContent)); c?.scrollIntoView({ block: 'center' }); return !c })()",
			90_000,
		)
		await pause(1200)
		await shot('wide-light-panel-gallery')
		await js(
			`[...document.querySelectorAll('#gallery-list .anim-card')].find(c => c.querySelector('.name').textContent === '${VICTIM}').querySelector('.delete').click(); return true`,
		)
		await wait('the in-page confirmation', "!!document.querySelector('dialog.confirm-dialog[open]')")
		await shot('wide-light-gallery-delete-confirm')
		await view(1440, 900, true)
		await shot('wide-dark-gallery-delete-confirm')
		await view(1440, 900, false)
		await js(
			"[...document.querySelectorAll('dialog.confirm-dialog[open] button')].find(b => b.textContent === 'Supprimer').click(); return true",
		)
		await wait(
			`${VICTIM} gone from the grid`,
			`![...document.querySelectorAll('#gallery-list .name')].some(e => e.textContent === '${VICTIM}')`,
		)
		if (existsSync(join(WORK, 'animations', VICTIM))) throw new Error(`${VICTIM} still on disk`)
		if (!existsSync(join(WORK, 'animations', 'exemple', 'index.html'))) throw new Error('the sample was touched')
		return await js("return document.getElementById('gallery-msg').textContent")
	})

	await scenario('L6-FILES-VIEW', async () => {
		await view(1440, 900, false)
		mkdirSync(join(WORK, 'uploads'), { recursive: true })
		writeFileSync(join(WORK, 'uploads', 'a-supprimer.txt'), 'à supprimer')
		await click('.menu [data-open="files"]')
		await wait(
			'the Fichiers view with its entries',
			"!document.querySelector('[data-panel=\"files\"]').hidden && document.querySelectorAll('#files-list .entry').length > 0",
		)
		const entry = (name) =>
			`[...document.querySelectorAll('#files-list .entry')].find(e => e.querySelector('.label').textContent === ${JSON.stringify(name)})`
		// What Claude needs has no delete button ; the server refuses it anyway (npm test).
		const kept = await js(
			"return ['package.json', '.claude', 'node_modules', 'animations'].filter(n => [...document.querySelectorAll('#files-list .entry')].find(e => e.querySelector('.label').textContent === n)?.querySelector('.delete'))",
		)
		if (kept.length) throw new Error(`delete offered on ${kept.join(', ')}`)
		await pause(400)
		await shot('wide-light-panel-files')
		await js(`${entry('uploads')}.querySelector('.name').click(); return true`)
		await wait('uploads/ listed', `!!${entry('a-supprimer.txt')}`)
		await js(`${entry('a-supprimer.txt')}.querySelector('.delete').click(); return true`)
		await wait('the in-page confirmation', "!!document.querySelector('dialog.confirm-dialog[open]')")
		await shot('wide-light-files-delete-confirm')
		await js(
			"[...document.querySelectorAll('dialog.confirm-dialog[open] button')].find(b => b.textContent === 'Supprimer').click(); return true",
		)
		await wait('a-supprimer.txt gone from the list', `!${entry('a-supprimer.txt')}`)
		if (existsSync(join(WORK, 'uploads', 'a-supprimer.txt'))) throw new Error('still on disk')
		const header = await js(
			"return { text: document.querySelector('.menu').textContent.replace(/\\s+/g, ' ').trim(), href: document.getElementById('network-link').href }",
		)
		if (!/Sites autorisés/.test(header.text) || /Réseau/.test(header.text)) throw new Error(`header : ${header.text}`)
		return `uploads/a-supprimer.txt deleted ; no delete on what Claude needs — header ${JSON.stringify(header)}`
	})

	await scenario('L7-NARROW', async () => {
		await js("document.getElementById('panel-close').click(); return true")
		await view(400, 800, false)
		await pause(500)
		await shot('narrow-light-chat')
		await click('.result-card button[data-anim="exemple"]')
		await wait(
			'the panel as a full-screen sheet',
			"(() => { const r = document.getElementById('side-panel').getBoundingClientRect(); return r.width === innerWidth && r.top === 0 })()",
		)
		await wait('the « ‹ Chat » button', visible('#panel-back'))
		await pause(1500)
		await shot('narrow-light-sheet-preview')
		await click('.tabs [data-tab="gallery"]')
		await pause(1000)
		await shot('narrow-light-sheet-gallery')
		await click('#panel-back')
		await wait('back to the chat', "document.getElementById('side-panel').hidden")
		await click('#rail-open')
		await wait('the sessions drawer', visible('#rail'))
		await shot('narrow-light-rail-drawer')
		await click('#rail-open')
		await click('#menu-toggle')
		await wait('the menu', visible('#menu'))
		await shot('narrow-light-menu')
		await view(400, 800, true)
		await shot('narrow-dark-menu')
		await click('#menu-toggle')
		await view(1440, 900, false)
		return 'sheet, back, drawer, menu'
	})

	// Citing /work paths in the composer : drag a gallery card or a Fichiers row onto the chat, « Ajouter au prompt »,
	// « Demander à Claude d'ajouter des réglages ». Nothing is ever sent ; the composer is emptied at the end.
	await scenario('L9-MENTION', async () => {
		await view(1440, 900, false)
		const prompt = () => js("return document.getElementById('prompt').value")
		// Run alone (--only), the token window of the fresh load is still open and makes the composer inert.
		if (await js("return document.getElementById('settings').open")) await click('#token-later')
		// A new session : a gated one (a shipped example, a cold session) takes no drop (gate.js).
		await click('#new-session')
		await pause(800)
		await js("document.getElementById('prompt').value = ''; return true")
		await click('.menu [data-open="gallery"]')
		await wait('Galerie', "document.querySelectorAll('#gallery-list .anim-card').length > 0")
		// A real DataTransfer through the page's own dragstart / dragover / drop handlers.
		await js(`const card = [...document.querySelectorAll('#gallery-list .anim-card')].find(c => c.querySelector('.name').textContent === 'exemple')
      window.__dt = new DataTransfer()
      card.dispatchEvent(new DragEvent('dragstart', { dataTransfer: __dt, bubbles: true }))
      document.querySelector('.messages').dispatchEvent(new DragEvent('dragover', { dataTransfer: __dt, bubbles: true, cancelable: true }))
      return true`)
		await wait('the chat as a drop target', "document.querySelector('.chat').classList.contains('dragging')")
		await shot('wide-light-drag-card-over-chat')
		await view(1440, 900, true)
		await shot('wide-dark-drag-card-over-chat')
		await view(1440, 900, false)
		await js(
			"document.getElementById('prompt').dispatchEvent(new DragEvent('drop', { dataTransfer: __dt, bubbles: true, cancelable: true })); return true",
		)
		const dropped = await prompt()
		if (dropped !== '@animations/exemple/ ') throw new Error(`after the card drop : « ${dropped} »`)
		if (await js("return document.querySelectorAll('.attachments .chip').length"))
			throw new Error('an upload chip appeared')
		await shot('wide-light-composer-after-card-drop')
		// Fichiers : a folder row dragged, then « @ » on a file row.
		await click('.menu [data-open="files"]')
		await click('#files-crumbs .crumb')
		await wait(
			'Fichiers at the top of /work',
			"[...document.querySelectorAll('#files-list .entry .label')].some(e => e.textContent === 'animations')",
		)
		await js(`const row = name => [...document.querySelectorAll('#files-list .entry')].find(e => e.querySelector('.label').textContent === name)
      const dt = new DataTransfer()
      row('animations').dispatchEvent(new DragEvent('dragstart', { dataTransfer: dt, bubbles: true }))
      document.querySelector('.messages').dispatchEvent(new DragEvent('dragover', { dataTransfer: dt, bubbles: true, cancelable: true }))
      window.__dt = dt
      return true`)
		await shot('wide-light-drag-folder-over-chat')
		await js(
			"document.querySelector('.messages').dispatchEvent(new DragEvent('drop', { dataTransfer: __dt, bubbles: true, cancelable: true })); return true",
		)
		// The top of /work holds only folders now (the guide is in .claude/, hidden) : « @ » on the videos folder.
		await js(
			"[...document.querySelectorAll('#files-list .entry')].find(e => e.querySelector('.label').textContent === 'videos').querySelector('.mention').click(); return true",
		)
		const files = await prompt()
		if (files !== '@animations/exemple/ @animations/ @videos/ ') throw new Error(`after Fichiers : « ${files} »`)
		await shot('wide-light-files-mention')
		// Aperçu's « Ajouter au prompt » and the no-settings link, on an animation without settings
		// (the sample `exemple` has 8 since runtime 2).
		await js("document.getElementById('prompt').value = 'Garde le même rythme.'; return true")
		await js(
			"[...document.querySelectorAll('#gallery-list .anim-card')].find(c => c.querySelector('.name').textContent === 'nitrites-s01-titre').querySelector('.actions button:not(.delete)').click(); return true",
		)
		await wait(
			'Aperçu on nitrites-s01-titre, without settings',
			"/\\/ 8\\.00 s/.test(document.getElementById('preview-time').textContent) && !document.getElementById('params-ask').hidden",
		)
		await shot('wide-light-preview-ask-link')
		await click('#params-ask')
		const asked = await prompt()
		if (
			!/^Garde le même rythme\.\nAjoute des réglages \(le plus possible : textes, couleurs, durées, vitesse, options\) à l'animation @animations\/nitrites-s01-titre\/index\.html, avec register\(\{ params, build \}\)\.$/.test(
				asked,
			)
		)
			throw new Error(`after the ask link : « ${asked} »`)
		if ((await js('return document.activeElement.id')) !== 'prompt') throw new Error('composer not focused')
		await shot('wide-light-composer-after-ask')
		await view(1440, 900, true)
		await shot('wide-dark-composer-after-ask')
		// Narrow : the sheet goes back to the chat so the text is seen.
		await view(400, 800, false)
		await js("document.getElementById('prompt').value = ''; return true")
		await click('#preview-mention')
		await wait('the sheet closed', "document.getElementById('side-panel').hidden")
		const narrowText = await prompt()
		if (narrowText !== '@animations/nitrites-s01-titre/ ')
			throw new Error(`narrow « Ajouter au prompt » : « ${narrowText} »`)
		await shot('narrow-light-composer-after-mention')
		await view(400, 800, true)
		await shot('narrow-dark-composer-after-mention')
		await view(1440, 900, false)
		await js("document.getElementById('prompt').value = ''; return true")
		return `card drop « ${dropped} » ; Fichiers « ${files} » ; ask « ${asked.split('\n')[1].slice(0, 40)}… » ; narrow « ${narrowText} »`
	})

	// Every control row, measured (not eyeballed) : wide and narrow, light and dark.
	await scenario('L8-ALIGN', async () => {
		const table = []
		const measure = async (where, rows, edges) => {
			const res = await js(`return ${ALIGN}(${JSON.stringify(rows)}, ${JSON.stringify(edges || {})})`)
			const missing = rows.filter((r) => !res.some((x) => x.row.startsWith(r)))
			for (const line of alignTable(where, res)) {
				console.log(`   ${line}`)
				table.push(line)
			}
			if (missing.length) console.log(`   (not on screen at ${where} : ${missing.join(', ')})`)
		}
		const PREVIEW_EDGES = {
			'Aperçu column': [
				'.preview-bar > :first-child',
				'#preview-stage',
				'.export-bar > :first-child',
				'.params-bar #params-fold svg',
				'.params-form fieldset',
			],
		}
		for (const [w, h, size] of [
			[1440, 900, 'wide'],
			[400, 800, 'narrow'],
		]) {
			for (const dark of [false, true]) {
				const where = `${size}-${dark ? 'dark' : 'light'}`
				await view(w, h, dark)
				if (!(await js("return document.getElementById('side-panel').hidden"))) await click('#panel-close')
				await pause(300)
				await measure(where, ['header.top', '.composer-actions'])
				if (size === 'narrow') {
					await click('#menu-toggle')
					await pause(200)
					await measure(where, ['#menu'])
					await click('#menu-toggle')
				}
				await click('.menu [data-open="gallery"]')
				await wait('Galerie', "document.querySelectorAll('#gallery-list .anim-card').length > 0")
				await pause(300)
				await measure(where, ['.panel-head', '.gallery-head', '.anim-card .actions'])
				await js(
					"[...document.querySelectorAll('#gallery-list .anim-card')].find(c => c.querySelector('.name').textContent === 'exemple').querySelector('.actions button:not(.delete)').click(); return true",
				)
				await wait('Aperçu on exemple', "/\\/ 2\\.00 s/.test(document.getElementById('preview-time').textContent)")
				await pause(400)
				await measure(where, ['.preview-bar', '.export-bar', '.params-bar'], PREVIEW_EDGES)
				await click('#export-more')
				await pause(150)
				await measure(where, ['.export-bar .split'])
				await js("document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return true")
				await js("document.getElementById('menu').querySelector('[data-open=\"files\"]').click(); return true")
				await wait('Fichiers', "document.querySelectorAll('#files-list .entry').length > 0")
				await pause(300)
				await measure(where, ['.files-bar', '#files-list .entry'])
				await js("document.getElementById('menu').querySelector('[data-open=\"videos\"]').click(); return true")
				await pause(800)
				await measure(where, ['.plans-bar', '.plan-actions'])
				await click('#panel-close')
				await click('#token-badge')
				await wait('the token window', "document.getElementById('settings').open === true")
				await pause(200)
				await measure(where, ['.token-command', '#token-form', '.token-foot'])
				await click('#token-later')
				await wait('the token window closed', "document.getElementById('settings').open === false")
			}
		}
		await view(1440, 900, false)
		const failed = table.filter((l) => l.startsWith('FAIL'))
		if (failed.length) throw new Error(`${failed.length} rows out of line :\n${failed.join('\n')}`)
		return `${table.length} rows measured, all within 1 px`
	})

	// The content inside every control, centred (text range / svg rect vs the control's box) : wide and narrow,
	// light and dark, every view ; pictures of each view and 2× crops of three controls a review pointed at.
	await scenario('L10-CENTRED', async () => {
		const table = []
		const measure = async (where, containers) => {
			const res = await js(`return ${CENTRE}(${JSON.stringify(containers)})`)
			for (const line of centreTable(where, res)) table.push(line)
			const bad = res.filter((r) => !r.ok).length
			const missing = containers.filter((c) => !res.some((r) => r.where === c))
			say(
				`${where} ${containers.join(' ')} : ${res.length} controls, ${bad} off${missing.length ? ' (nothing measured in ' + missing.join(', ') + ')' : ''}`,
			)
		}
		const proofs = proofsOf('align')
		const runDir = () =>
			readdirSync(proofs)
				.filter((d) => /^\d{8}-\d{6}$/.test(d))
				.sort()
				.at(-1)
		const crop = async (sel, name) => {
			const r = await js(
				`const e = document.querySelector(${JSON.stringify(sel)}); if (!e || !e.getClientRects().length) return null; const b = e.getBoundingClientRect(); return { x: b.left - 6, y: b.top - 6, width: b.width + 12, height: b.height + 12 }`,
			)
			if (!r) return say(`no ${sel} on screen for its crop`)
			const shotData = await conn.send(
				'Page.captureScreenshot',
				{ format: 'png', clip: { ...r, scale: 2 }, fromSurface: Boolean(conn.surface) },
				sid,
			)
			const dir = join(proofs, runDir())
			mkdirSync(dir, { recursive: true })
			writeFileSync(join(dir, `crop-${name}.png`), Buffer.from(shotData.data, 'base64'))
		}
		const open = async (tab, ready) => {
			await js(`document.querySelector('.menu [data-open="${tab}"]').click(); return true`)
			await wait(tab, ready)
			await pause(300)
		}
		// A fresh load opens the token window : closed, so the pictures are not under its backdrop.
		if (await js("return document.getElementById('settings').open")) await click('#token-later')
		for (const [w, h, size] of [
			[1440, 900, 'wide'],
			[400, 800, 'narrow'],
		]) {
			for (const dark of [false, true]) {
				const where = `${size}-${dark ? 'dark' : 'light'}`
				await view(w, h, dark)
				if (!(await js("return document.getElementById('side-panel').hidden"))) await click('#panel-close')
				await pause(300)
				await measure(where, ['header.top', '#rail', '#composer'])
				if (size === 'wide') {
					await shot(`${where}-header-rail-composer`)
					if (!dark) await crop('#new-session', 'nouvelle-session-wide-light')
					if (!dark) await crop('#composer label.attach', 'joindre-wide-light')
					if (dark) await crop('#new-session', 'nouvelle-session-wide-dark')
					await click('#rail-collapse')
					await pause(300)
					await measure(where + '-folded', ['#rail'])
					await click('#rail-collapse')
					await pause(200)
				} else {
					await shot(`${where}-chat`)
					await click('#menu-toggle')
					await pause(200)
					await measure(where, ['#menu'])
					await click('#menu-toggle')
					await click('#rail-open')
					await wait('the sessions drawer', visible('#rail'))
					await measure(where, ['#rail'])
					await shot(`${where}-rail-drawer`)
					await click('#rail-open')
				}
				await open('gallery', "document.querySelectorAll('#gallery-list .anim-card').length > 0")
				await measure(where, ['.panel-head', '.gallery-head', '#gallery-list'])
				await js(
					"[...document.querySelectorAll('#gallery-list .anim-card')].find(c => c.querySelector('.name').textContent === 'exemple').querySelector('.actions button:not(.delete)').click(); return true",
				)
				await wait('Aperçu on exemple', "/\\/ 2\\.00 s/.test(document.getElementById('preview-time').textContent)")
				await pause(600)
				await measure(where, ['.preview-bar', '.export-bar', '.params-bar', '#params-form'])
				await shot(`${where}-preview-export-params`)
				if (!dark && size === 'wide') await crop('.export-bar .split', 'exporter-wide-light')
				await click('#export-more')
				await pause(150)
				await measure(where, ['#export-menu'])
				if (!dark && size === 'wide') await crop('.export-bar .split', 'exporter-menu-open-wide-light')
				await js("document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return true")
				await open('files', "document.querySelectorAll('#files-list .entry').length > 0")
				await measure(where, ['.files-bar', '#files-crumbs', '#files-list'])
				await open('videos', '!document.querySelector(\'[data-panel="videos"]\').hidden')
				await pause(500)
				await measure(where, ['[data-panel="videos"]'])
				await click('#panel-close')
				await click('#token-badge')
				await wait('the token window', "document.getElementById('settings').open === true")
				await pause(200)
				await measure(where, ['#settings'])
				await shot(`${where}-token-window`)
				await click('#token-later')
				await wait('the token window closed', "document.getElementById('settings').open === false")
				// « Lancer / mettre à jour » now lives in Aide (header icon ; in the narrow menu on small screens).
				await js("document.dispatchEvent(new CustomEvent('anim:help')); return true")
				await wait('the help window', "document.getElementById('help')?.open === true")
				await pause(200)
				await measure(where, ['#help'])
				await js("document.getElementById('help').close(); return true")
				// The confirmation box, opened by its own module and answered « Annuler » : nothing is deleted.
				await js(
					"import('/confirm.js').then(m => m.confirmBox('Supprimer « essai » ?', 'Le dossier est supprimé de /work.')); return true",
				)
				await wait('the confirmation', "!!document.querySelector('dialog.confirm-dialog[open]')")
				await measure(where, ['dialog.confirm-dialog'])
				await js(
					"[...document.querySelectorAll('dialog.confirm-dialog[open] button')].find(b => b.textContent === 'Annuler').click(); return true",
				)
				await wait('the confirmation closed', "!document.querySelector('dialog.confirm-dialog')")
			}
		}
		// Sites autorisés (26302), its own page.
		const page = await js('return location.href')
		await conn.send('Page.navigate', { url: `${NETWORK}/` }, sid)
		await wait(
			'the Sites autorisés page',
			"document.readyState === 'complete' && !!document.querySelector('button, a')",
		)
		await pause(600)
		for (const [w, h, size] of [
			[1440, 900, 'wide'],
			[400, 800, 'narrow'],
		]) {
			for (const dark of [false, true]) {
				const where = `net-${size}-${dark ? 'dark' : 'light'}`
				await view(w, h, dark)
				await measure(where, ['body'])
				if (!dark || size === 'wide') await shot(`${where}-sites`)
			}
		}
		await conn.send('Page.navigate', { url: page }, sid)
		await wait('the studio again', meta.ready)
		await view(1440, 900, false)
		for (const l of table) console.log(`   ${l}`)
		const failed = table.filter((l) => l.startsWith('FAIL'))
		if (failed.length) throw new Error(`${failed.length} controls with off-centre content :\n${failed.join('\n')}`)
		return `${table.length} controls measured, content centred within 1 px`
	})
}
