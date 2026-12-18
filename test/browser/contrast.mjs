// Contrast walk, light and dark (no token needed) : every visible text and
// control of the studio's states, measured from computed colours, alpha
// flattened on the real background behind it (ancestors' fills composited,
// opacity applied). Thresholds :
//   text in the body colour (--fg)        ≥ 7   : 1
//   any other text (--muted, accent, …)   ≥ 4.5 : 1
//   a control's boundary (WCAG 1.4.11)    ≥ 3   : 1 — its border or its fill
//     against what is behind it ; a control with neither (no border, no fill
//     of its own : a tab, a menu item, a link) is identified by its text and
//     only its text is measured ; an opaque box-shadow mark (the selected
//     tab's line) counts as an edge. Disabled controls are exempt (WCAG), the
//     stage / terminal / iframes are content, not chrome.
//   states, from the tokens : the focus ring, the selected tab's mark and the
//     primary fill ≥ 3 : 1 on --panel and on --bg ; hover ≠ rest.
// Every failure is listed ; the list goes to <proofs>/contrast/<run>.json.
//
// Run (instance b) :
//   CDP_INSTANCE=b AGENT_BROWSER_ORIGINS="$(sed -n 's/^AGENT_BROWSER_ORIGINS=//p' /workspace/.devcontainer/.env)" \
//   node /opt/devcontainer/base/skills/visual-loop/scripts/e2e.mjs \
//     --suite test/browser/contrast.mjs \
//     --proofs .tmp/proofs/contrast --set label=after

import { proofsOf } from './env.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'

export const meta = {
	url: 'http://localhost:26300/',
	login: false,
	ready: "document.getElementById('link-state')?.dataset.up === 'true' && !!document.getElementById('settings')",
	player: {},
}

// Runs in the page : walk(rootSelectors) → failures.
const WALKER = String.raw`
window.__contrast = (roots, state) => {
  const parse = c => {
    const m = /rgba?\(([^)]+)\)/.exec(c)
    if (!m) return null
    const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number)
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }
  }
  // Normalise any CSS colour (color-mix, oklch…) to rgb through a probe.
  const probe = document.createElement('i')
  probe.style.display = 'none'
  document.body.append(probe)
  const rgb = c => {
    probe.style.color = ''
    probe.style.color = c
    return parse(getComputedStyle(probe).color)
  }
  const over = (top, under) => {
    const a = top.a + under.a * (1 - top.a)
    if (!a) return { r: 0, g: 0, b: 0, a: 0 }
    const ch = k => (top[k] * top.a + under[k] * under.a * (1 - top.a)) / a
    return { r: ch('r'), g: ch('g'), b: ch('b'), a }
  }
  const lum = c => {
    const f = v => {
      v /= 255
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
    }
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b)
  }
  const ratio = (a, b) => {
    const x = lum(a)
    const y = lum(b)
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
  }
  const hex = c => '#' + [c.r, c.g, c.b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('')
  const root = getComputedStyle(document.documentElement)
  const fg = rgb(root.getPropertyValue('--fg'))
  const same = (a, b) => a && b && Math.abs(a.r - b.r) < 2 && Math.abs(a.g - b.g) < 2 && Math.abs(a.b - b.b) < 2
  /** The opaque colour behind el's own box : its ancestors' fills composited ; null over an image. */
  const behind = el => {
    const layers = []
    for (let e = el; e; e = e.parentElement) {
      const cs = getComputedStyle(e)
      if (cs.backgroundImage !== 'none' && e !== el) return null
      const c = parse(cs.backgroundColor)
      if (c && c.a > 0) {
        layers.push(c)
        if (c.a >= 1) break
      }
      if (e.tagName === 'DIALOG' && e.open) break
    }
    let acc = rgb(root.getPropertyValue('--bg')) || { r: 255, g: 255, b: 255, a: 1 }
    for (let i = layers.length - 1; i >= 0; i--) acc = over(layers[i], acc)
    return acc
  }
  const opacityOf = el => {
    let o = 1
    for (let e = el; e; e = e.parentElement) o *= Number(getComputedStyle(e).opacity)
    return o
  }
  const name = e => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : '') + (e.dataset?.tab ? '[' + e.dataset.tab + ']' : '')
  const SKIP = '.xterm, iframe, video, canvas, svg, .stage, #classic-bars, .export-frame, .anim-card .thumb, .result-card .thumb'
  const disabled = e => !!e.closest(':disabled, [aria-disabled="true"], .ask.done')
  const shown = e => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && e.getClientRects().length > 0
  const out = []
  const seen = new Set()
  for (const sel of roots) {
    for (const top of document.querySelectorAll(sel)) {
      for (const e of [top, ...top.querySelectorAll('*')]) {
        if (seen.has(e) || e.closest(SKIP) || !shown(e)) continue
        seen.add(e)
        const cs = getComputedStyle(e)
        // Text : an element with its own non-blank text.
        const text = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())
        const isInput = /^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName) && !/checkbox|radio|range|color|file|hidden/.test(e.type)
        if ((text || isInput) && !disabled(e)) {
          const bg = behind(e)
          let c = parse(cs.color)
          if (bg && c) {
            c = over({ ...c, a: c.a * opacityOf(e) }, bg)
            const r = ratio(c, bg)
            const need = same(parse(cs.color), fg) ? 7 : 4.5
            if (r < need - 0.005) out.push({ state, kind: 'text', el: name(e), text: (e.value || e.textContent).trim().slice(0, 40), ratio: +r.toFixed(2), need, color: hex(c), bg: hex(bg) })
          }
        }
        // Controls : their boundary.
        const control = e.matches('button, .button, select, input:not([type=checkbox],[type=radio],[type=range],[type=color],[type=file],[type=hidden]), textarea, [role=switch], input[type=checkbox]')
        if (control && !disabled(e)) {
          const outer = behind(e.parentElement)
          if (!outer) continue
          const fill = parse(cs.backgroundColor)
          const own = fill && fill.a > 0 ? over({ ...fill, a: fill.a * opacityOf(e) }, outer) : null
          const bw = parseFloat(cs.borderTopWidth)
          const bc = parse(cs.borderTopColor)
          const border = bw > 0 && cs.borderTopStyle !== 'none' && bc && bc.a > 0 ? over({ ...bc, a: bc.a * opacityOf(e) }, own || outer) : null
          const fillR = own ? ratio(own, outer) : 1
          const borderR = border ? ratio(border, outer) : 1
          // A mark drawn as a box-shadow (the selected tab's line) counts as its edge.
          let markR = 1
          for (const m of cs.boxShadow.matchAll(/rgba?\([^)]+\)/g)) {
            const mc = parse(m[0])
            if (mc && mc.a >= 1) markR = Math.max(markR, ratio(mc, outer))
          }
          const bounded = (own && fillR > 1.05) || (border && borderR > 1.05)
          if (bounded && Math.max(fillR, borderR, markR) < 3 - 0.005) out.push({ state, kind: 'control', el: name(e), text: (e.textContent || e.value || e.getAttribute('aria-label') || '').trim().slice(0, 40), ratio: +Math.max(fillR, borderR).toFixed(2), need: 3, border: border ? hex(border) : '', fill: own ? hex(own) : '', bg: hex(outer) })
        }
      }
    }
  }
  probe.remove()
  return out
}
window.__tokens = state => {
  const probe = document.createElement('i')
  document.body.append(probe)
  const v = name => {
    probe.style.color = ''
    probe.style.color = 'var(' + name + ')'
    const m = /rgba?\(([^)]+)\)/.exec(getComputedStyle(probe).color)
    const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number)
    return { r: p[0], g: p[1], b: p[2] }
  }
  const lum = c => {
    const f = x => {
      x /= 255
      return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
    }
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b)
  }
  const ratio = (a, b) => {
    const x = lum(a)
    const y = lum(b)
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
  }
  const out = []
  const need = (what, a, b, min) => {
    const r = ratio(v(a), v(b))
    if (r < min - 0.005) out.push({ state, kind: 'token', el: what, text: a + ' on ' + b, ratio: +r.toFixed(2), need: min })
  }
  for (const bg of ['--panel', '--bg']) {
    need('focus ring / selected mark / primary fill', '--accent', bg, 3)
    need('control border', getComputedStyle(document.documentElement).getPropertyValue('--line-strong').trim() ? '--line-strong' : '--line', bg, 3)
    need('body text', '--fg', bg, 7)
    need('muted text', '--muted', bg, 4.5)
  }
  need('panels distinct from the page', '--panel', '--bg', 1.04)
  need('hover distinct from rest', '--hover', '--panel', 1.08)
  need('text on primary', '--accent-fg', '--accent', 4.5)
  probe.remove()
  return out
}
`

export default async (ctx) => {
	const { js, scenario, conn, sid } = ctx
	const label = ctx.args?.label || 'run'
	const say = (text) => console.log(`   … ${text}`)
	const wait = (what, expression, ms = 15_000) => {
		say(what)
		return ctx.until(what, expression, ms)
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
	const closeAll = () =>
		js(
			"for (const d of document.querySelectorAll('dialog[open]')) d.close(); if (!document.getElementById('exports-pop').hidden) document.getElementById('exports-toggle').click(); return true",
		)
	const openView = async (v) => {
		await js(`const m = await import('/layout.js'); m.openPanel(${JSON.stringify(v)}); return true`)
		await wait(
			`panel on ${v}`,
			`document.querySelector('.tabs [aria-selected=true]')?.dataset.tab === ${JSON.stringify(v)}`,
		)
		await pause(300)
	}
	const all = []
	const walk = async (state, roots) => {
		const f = await js(`return window.__contrast(${JSON.stringify(roots)}, ${JSON.stringify(state)})`)
		all.push(...f)
		say(`${state} : ${f.length} below threshold`)
	}

	await js(`${WALKER}; return true`)
	await js(
		"document.getElementById('app').dataset.panel === 'wide' && document.getElementById('panel-wide').click(); return true",
	)

	await scenario('C1-WALK', async () => {
		for (const dark of [false, true]) {
			const t = dark ? 'dark' : 'light'
			await view(1440, 900, dark)
			await closeAll()
			all.push(...(await js(`return window.__tokens(${JSON.stringify(t + ' tokens')})`)))
			await openView('gallery')
			await wait('gallery cards', "document.querySelectorAll('#gallery-list .anim-card').length > 0")
			await walk(`${t} studio+galerie`, ['header.top', '#rail', '.chat', '#side-panel'])
			await js("const m = await import('/layout.js'); m.openAnimation('exemple'); return true")
			await wait(
				'Aperçu on exemple',
				"(document.querySelector('.tabs [aria-selected=true]')?.closest('.tab-item')?.dataset.kind === 'animation' ? document.querySelector('.tabs [aria-selected=true]').closest('.tab-item').dataset.key : '') === 'exemple'",
			)
			await pause(500)
			await walk(`${t} apercu`, ['#side-panel'])
			for (const v of ['files', 'terminal', 'pages']) {
				await openView(v)
				await walk(`${t} ${v}`, ['#side-panel'])
			}
			await click('#panel-close')
			for (const [id, tabs] of [
				['settings', ['token', 'shortcuts', 'notify']],
				['help', ['launch', 'libraries', 'links']],
			]) {
				await click(`header.top > [data-open-${id}]`)
				await wait(`${id} open`, `document.getElementById('${id}').open`)
				for (const tab of tabs) {
					await click(`#${id} [role=tab][data-tab="${tab}"]`)
					if (tab === 'libraries')
						await wait('libraries listed', "document.querySelectorAll('#help-libraries-rows tr').length > 0")
					await pause(150)
					await walk(`${t} ${id}/${tab}`, [`#${id}`])
				}
				await closeAll()
			}
			await js(
				"import('/confirm.js').then(m => m.confirmBox('Supprimer « exemple » ?', 'Pas de corbeille : c’est définitif.')); return true",
			)
			await wait('confirm', "!!document.querySelector('dialog.confirm-dialog[open]')")
			await walk(`${t} confirm`, ['dialog.confirm-dialog[open]'])
			await closeAll()
			await click('#exports-toggle')
			await wait('exports popover', "!document.getElementById('exports-pop').hidden")
			await walk(`${t} exports`, ['#exports-pop'])
			await closeAll()
			await view(400, 800, dark)
			await click('#menu-toggle')
			await wait('narrow menu', "document.getElementById('app').dataset.menu === 'open'")
			await walk(`${t} narrow menu`, ['header.top'])
			await click('#menu-toggle')
		}
		await view(1440, 900, false)
		const dir = proofsOf('contrast')
		mkdirSync(dir, { recursive: true })
		writeFileSync(`${dir}/${label}.json`, JSON.stringify(all, null, 1))
		const by = {}
		for (const f of all) by[f.state.split(' ')[0]] = (by[f.state.split(' ')[0]] || 0) + 1
		for (const f of all)
			console.log(
				`   ✗ ${f.state} ${f.kind} ${f.el} « ${f.text} » ${f.ratio} < ${f.need} ${f.color || f.border || ''} ${f.fill || ''} on ${f.bg || ''}`,
			)
		if (all.length) throw new Error(`${all.length} below threshold ${JSON.stringify(by)} — ${dir}/${label}.json`)
		return 'zero below threshold, light and dark'
	})
}
