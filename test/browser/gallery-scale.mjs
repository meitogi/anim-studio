// Browser suite for the gallery with hundreds of animations — no token
// needed : first paint with an empty thumbnail cache and with a full one,
// JS memory (performance.memory), « Afficher plus » down to the end with no
// blank card, never more than two animation frames on the page (one capture,
// one hovered card), the sort, « x sur y » under a search, the header at
// 400 px.
//
// Precondition (not done by the suite) : the stack on 26300 with its work
// folder holding the generated animations —
//   node test/browser/gen-animations.mjs <work folder> 200
//   (the stack up, node scripts/dev-forward.mjs for localhost:26300-26302)
//
// Run (instance b of the agent browser) :
//   CDP_INSTANCE=b \
//   AGENT_BROWSER_ORIGINS="$(sed -n 's/^AGENT_BROWSER_ORIGINS=//p' /workspace/.devcontainer/.env)" \
//   node /opt/devcontainer/base/skills/visual-loop/scripts/e2e.mjs \
//     --suite test/browser/gallery-scale.mjs \
//     --proofs .tmp/proofs/gallery-scale
//   (--set n=200 if another count was generated)
//
// Afterwards : gen-animations.mjs <work folder> --remove. Every wait prints
// what it waits for and fails within its timeout. Measurements are returned
// as each scenario's result line.

import { STUDIO } from './env.mjs'

export const meta = {
	url: `${STUDIO}/`,
	login: false,
	ready: "document.getElementById('link-state')?.dataset.up === 'true'",
	player: {},
}

export default async (ctx) => {
	const { js, scenario, shot, conn, sid } = ctx
	const N = Number(ctx.args?.n) || 200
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
	const closeToken = () =>
		js(
			"const p = document.getElementById('settings'); if (p?.open) document.getElementById('token-later').click(); return true",
		)
	const openGallery = () => js("const l = await import('/layout.js'); l.openPanel('gallery'); return true")
	// The cards shown (not filtered, not beyond « Afficher plus ») and the ones in the panel's view.
	const COUNTS = `(() => {
    const cards = [...document.querySelectorAll('#gallery-list > li')].filter(li => !li.hidden && !li.classList.contains('beyond'))
    const box = document.querySelector('[data-panel="gallery"]').getBoundingClientRect()
    const inView = cards.filter(li => { const r = li.getBoundingClientRect(); return r.bottom > box.top && r.top < box.bottom })
    const state = li => li.querySelector('.thumb').dataset.state || 'none'
    // A « done » card must show a decoded picture : a CSP-blocked blob: URL leaves a broken image under a done state.
    const shows = li => { const img = li.querySelector('.thumb img'); return Boolean(img && img.complete && img.naturalWidth > 0) }
    return {
      total: document.querySelectorAll('#gallery-list > li').length,
      shown: cards.length,
      inView: inView.length,
      done: inView.filter(li => state(li) === 'done' && shows(li)).length,
      broken: inView.filter(li => state(li) === 'done' && !shows(li)).map(li => li.dataset.name),
      failed: inView.filter(li => state(li) === 'error').map(li => li.dataset.name),
      frames: document.querySelectorAll('iframe.thumb-frame, #gallery-list iframe').length,
    }
  })()`
	const counts = () => js(`return ${COUNTS}`)
	const settledInView = `(c => c.inView > 0 && c.done + c.failed.length + c.broken.length === c.inView)(${COUNTS})`
	const heap = () => js('return performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null')
	/** Reloads the page ; `clear` empties the thumbnail cache first. Returns ms from navigation start to the first 48 cards in the DOM and to their pictures in view. */
	const firstPaint = async (label, clear) => {
		if (clear)
			await js(
				"await new Promise(r => { const q = indexedDB.deleteDatabase('anim-studio-thumbs'); q.onsuccess = q.onerror = q.onblocked = r }); return true",
			)
		await js("localStorage.setItem('anim-studio.gallerySort', 'recent'); location.reload(); return true")
		await pause(800)
		await wait('the page back', "document.getElementById('link-state')?.dataset.up === 'true'", 30_000)
		await closeToken()
		await openGallery()
		await wait(
			`${label} : 48 cards in the gallery`,
			"document.querySelectorAll('#gallery-list > li:not(.beyond)').length >= 48",
			30_000,
		)
		const cards = await js('return Math.round(performance.now())')
		let maxFrames = 0
		let brokenBefore = false
		const deadline = Date.now() + 180_000
		for (;;) {
			const c = await counts()
			maxFrames = Math.max(maxFrames, c.frames)
			// Two checks a second apart : a picture may still be decoding on the first.
			if (c.broken.length && brokenBefore)
				throw new Error(`${label} : broken pictures (state done, nothing decoded) : ${c.broken.slice(0, 5).join(', ')}`)
			brokenBefore = c.broken.length > 0
			if (c.inView > 0 && c.done + c.failed.length === c.inView) break
			if (Date.now() > deadline)
				throw new Error(`${label} : pictures in view not settled after 180 s : ${JSON.stringify(c)}`)
			say(`${label} : ${c.done}/${c.inView} pictures in view, ${c.frames} frame(s) on the page`)
			await pause(1000)
		}
		const pictures = await js('return Math.round(performance.now())')
		return { cards, pictures, heap: await heap(), maxFrames }
	}

	await scenario('G0-COUNT', async () => {
		await view(1440, 900, false)
		await closeToken()
		const n = await js(
			"return (await (await fetch('/api/animations')).json()).filter(a => /^gen-\\d+$/.test(a.name)).length",
		)
		if (n < N) throw new Error(`${n} gen-* animations on the stack, ${N} expected : run gen-animations.mjs first`)
		return `${n} generated animations`
	})

	await scenario('G1-FIRST-PAINT-COLD', async () => {
		await view(1440, 900, false)
		const m = await firstPaint('cold cache', true)
		await shot('wide-light-gallery-first-48')
		if (m.maxFrames > 2) throw new Error(`${m.maxFrames} animation frames at once`)
		return `48 cards at ${m.cards} ms, pictures in view at ${m.pictures} ms, heap ${m.heap} MB, at most ${m.maxFrames} frame(s)`
	})

	await scenario('G2-SCROLL-TO-END', async () => {
		await view(1440, 900, false)
		// Down one screen at a time : each screen's pictures settle before the next.
		let steps = 0
		let maxFrames = 0
		const failed = {}
		for (;;) {
			const at = await js(
				'const g = document.querySelector(\'[data-panel="gallery"]\'); g.scrollBy(0, g.clientHeight * 0.9); return Math.round(g.scrollTop + g.clientHeight) >= g.scrollHeight - 2',
			)
			steps++
			await pause(300)
			const deadline = Date.now() + 120_000
			let brokenBefore = false
			for (;;) {
				const c = await counts()
				maxFrames = Math.max(maxFrames, c.frames)
				for (const name of c.failed) failed[name] = true
				if (c.broken.length && brokenBefore)
					throw new Error(
						`screen ${steps} : broken pictures (state done, nothing decoded) : ${c.broken.slice(0, 5).join(', ')}`,
					)
				brokenBefore = c.broken.length > 0
				if (c.done + c.failed.length === c.inView) break
				if (Date.now() > deadline)
					throw new Error(`screen ${steps} : pictures not settled after 120 s : ${JSON.stringify(c)}`)
				say(`screen ${steps} : ${c.done}/${c.inView} pictures, ${c.shown}/${c.total} cards shown`)
				await pause(800)
			}
			const more = await js("return !document.getElementById('gallery-more').hidden")
			if (at && !more) break
			if (steps > 200) throw new Error('still scrolling after 200 screens')
		}
		const c = await counts()
		await shot('wide-light-gallery-end')
		const blank = Object.keys(failed)
		if (c.shown !== c.total) throw new Error(`at the end, ${c.shown} of ${c.total} cards shown`)
		if (maxFrames > 2) throw new Error(`${maxFrames} animation frames at once`)
		if (blank.length) throw new Error(`${blank.length} card(s) with no picture : ${blank.slice(0, 10).join(', ')}`)
		return `${c.total} cards after ${steps} screens, no blank card, at most ${maxFrames} frame(s), heap ${await heap()} MB`
	})

	await scenario('G3-FIRST-PAINT-CACHED', async () => {
		await view(1440, 900, false)
		const m = await firstPaint('cached', false)
		return `48 cards at ${m.cards} ms, pictures in view at ${m.pictures} ms (IndexedDB), heap ${m.heap} MB`
	})

	await scenario('G4-HOVER-ONE-LIVE', async () => {
		await view(1440, 900, false)
		await js('document.querySelector(\'[data-panel="gallery"]\').scrollTop = 0; return true')
		const lives = "document.querySelectorAll('#gallery-list iframe.live').length"
		await js(
			"const [a, b] = document.querySelectorAll('#gallery-list > li'); a.dispatchEvent(new MouseEvent('mouseenter')); b.dispatchEvent(new MouseEvent('mouseenter')); return true",
		)
		await wait('one live card', `${lives} === 1`)
		await pause(1500)
		await shot('wide-light-gallery-hover-second-card')
		await js(
			"document.querySelectorAll('#gallery-list > li')[1].dispatchEvent(new MouseEvent('mouseleave')); return true",
		)
		await wait('no live card', `${lives} === 0`)
		return 'one live frame at a time'
	})

	await scenario('G5-SORT-SEARCH-COUNT', async () => {
		await view(1440, 900, false)
		await js(
			"const s = document.getElementById('gallery-sort'); s.value = 'name'; s.dispatchEvent(new Event('change')); return true",
		)
		await wait(
			'sorted by name',
			"document.querySelector('#gallery-list > li')?.dataset.name !== undefined && [...document.querySelectorAll('#gallery-list > li')].slice(0, 2).map(l => l.dataset.name).join() === [...document.querySelectorAll('#gallery-list > li')].slice(0, 2).map(l => l.dataset.name).sort().join()",
		)
		await shot('wide-light-gallery-sort-name')
		await js(
			"const e = document.querySelector('.view-search[data-view=\"gallery\"] input'); e.value = 'cube'; e.dispatchEvent(new Event('input', { bubbles: true })); return true",
		)
		await wait(
			'« x sur y » under the search',
			"/^\\d+ sur \\d+$/.test(document.getElementById('gallery-count').textContent)",
		)
		const count = await js("return document.getElementById('gallery-count').textContent")
		await shot('wide-light-gallery-search-count')
		await view(400, 800, false)
		await openGallery()
		await pause(500)
		const sideScroll = await js('return document.documentElement.scrollWidth > document.documentElement.clientWidth')
		await shot('narrow-light-gallery-header')
		await view(1440, 900, true)
		await shot('wide-dark-gallery-search-count')
		await js(
			"const e = document.querySelector('.view-search[data-view=\"gallery\"] input'); e.value = ''; e.dispatchEvent(new Event('input', { bubbles: true })); const s = document.getElementById('gallery-sort'); s.value = 'recent'; s.dispatchEvent(new Event('change')); return true",
		)
		if (sideScroll) throw new Error('the page scrolls sideways at 400 px')
		return `search « cube » : « ${count} »`
	})
}
