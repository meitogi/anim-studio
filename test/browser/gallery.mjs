// Browser suite for the gallery, Aperçu and the video export on layout A
// (chat first, everything else in the side panel). No token needed and no
// chat turn : the gallery opens from the header « Galerie », the sample
// `exemple` (already in /work) opens in Aperçu beside the chat.
//
// Takes the pictures a reviewer looks at (wide 1440×900 and narrow 400×800,
// light and dark), exports `exemple` as MP4 and WebM with « Exporter » (it
// saves into /work/exports/), checks them with ffprobe and extracts three
// frames with ffmpeg (they must differ). « Exporter et télécharger » (the
// arrow of the split button) is checked with the page's anchor click
// recorded instead of a real download on the browser host. A browser
// without an H.264 encoder shows its message on screen : the MP4 scenario is
// then a SKIP carrying that message, not a FAIL. « Exporter » adds a job to
// the header's Exports queue : results are read on the job's row (newest
// on top of #exports-list) ; the queue itself has suites/queue.mjs.
//
// Precondition (not done by the suite) : the anim-studio stack runs from the
// main checkout with the dev forwarder (localhost:26300-26302 → the stack).
// The suite never types in the chat, never opens the token window, never
// clicks a session.
//
// Run (instance b of the agent browser) :
//   WORK=<the checkout>/work \
//   CDP_INSTANCE=b \
//   AGENT_BROWSER_ORIGINS="$(sed -n 's/^AGENT_BROWSER_ORIGINS=//p' /workspace/.devcontainer/.env)" \
//   node /opt/devcontainer/base/skills/visual-loop/scripts/e2e.mjs \
//     --suite test/browser/gallery.mjs \
//     --proofs .tmp/proofs/gallery
//
// WORK is the host folder mounted as /work (where « Exporter » saves). Every wait prints what it waits for and fails within its timeout.

import { WORK, proofsOf, STUDIO } from './env.mjs'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs'
import { basename, join } from 'node:path'

const PROOFS = proofsOf('gallery')

export const meta = {
	url: `${STUDIO}/`,
	login: false,
	ready:
		"document.getElementById('link-state')?.dataset.up === 'true' && document.querySelectorAll('#gallery-list .anim-card').length > 0",
	player: {},
}

/** ffprobe's first video stream (with its tags) and the container's duration. */
function probe(file) {
	const out = JSON.parse(
		execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-count_frames', '-of', 'json', file], {
			encoding: 'utf8',
		}),
	)
	const v = out.streams.find((s) => s.codec_type === 'video')
	return {
		codec: v.codec_name,
		width: v.width,
		height: v.height,
		fps: v.r_frame_rate,
		frames: Number(v.nb_read_frames),
		duration: Number(out.format.duration),
		alpha: v.tags?.alpha_mode ?? v.tags?.ALPHA_MODE ?? null,
		audio: out.streams.some((s) => s.codec_type === 'audio'),
	}
}

const latestRun = () => {
	const runs = readdirSync(PROOFS)
		.filter((n) => statSync(join(PROOFS, n)).isDirectory())
		.sort()
	return join(PROOFS, runs.at(-1))
}

const REFUSED = /ne sait pas|n'a pas WebCodecs|pas encore prête|Choisis d'abord/
// The newest job's row in the Exports popover.
const TOP = "document.querySelector('#exports-list .export-job')"

/** Three frames of `file` as PNG in `dir` ; their sizes must differ (a frozen export gives identical frames). */
function frames(file, dir, times) {
	const out = times.map((t) => {
		const png = join(dir, `frame-${basename(file)}-${t}.png`)
		execFileSync('ffmpeg', [
			'-v',
			'error',
			'-y',
			...(file.endsWith('.webm') ? ['-c:v', 'libvpx-vp9'] : []),
			'-ss',
			String(t),
			'-i',
			file,
			'-frames:v',
			'1',
			png,
		])
		return { t, png, md5: createHash('md5').update(readFileSync(png)).digest('hex') }
	})
	if (new Set(out.map((f) => f.md5)).size !== out.length)
		throw new Error(`identical frames at ${times.join(', ')} s in ${file}`)
	return out
}

export default async (ctx) => {
	const { js, scenario, shot, conn, sid } = ctx
	const say = (text) => console.log(`   … ${text}`)
	const pause = (ms) => new Promise((r) => setTimeout(r, ms))
	const wait = async (label, expression, ms = 15_000) => {
		say(label)
		return ctx.until(label, expression, ms)
	}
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
	const text = (id) => js(`return document.getElementById(${JSON.stringify(id)}).textContent`)
	const selected = (tab) =>
		`!document.getElementById('side-panel').hidden && document.querySelector('.tabs [aria-selected="true"]')?.dataset.tab === '${tab}'`
	const shoot4 = async (name) => {
		await view(1440, 900, false)
		await shot(`wide-light-${name}`)
		await view(1440, 900, true)
		await shot(`wide-dark-${name}`)
		await view(400, 800, false)
		await shot(`narrow-light-${name}`)
		await view(400, 800, true)
		await shot(`narrow-dark-${name}`)
		await view(1440, 900, false)
	}

	const jobCount = () => js("return document.querySelectorAll('#exports-list .export-job').length")
	// Long export : the bar's refusal, or the new job's row ; prints its progress every 3 s, fails at the deadline.
	const exportDone = async (label, before, ms = 120_000) => {
		say(`${label} : waiting for the job to end (or the bar to refuse)`)
		const end = Date.now() + ms
		let last = ''
		while (Date.now() < end) {
			const bar = await text('export-status')
			if (REFUSED.test(bar)) return { ok: false, status: bar }
			const top =
				(await jobCount()) > before
					? await js(
							`const r = ${TOP}; return { state: r.dataset.state, label: r.querySelector('.export-job-state').textContent, text: r.querySelector('.export-job-text').textContent }`,
						)
					: null
			if (top && (top.state === 'done' || top.state === 'error')) return { ok: top.state === 'done', status: top.text }
			const s = top ? `${top.state} ${top.label}` : '(not queued yet)'
			if (s !== last) say(`${label} : ${s}`)
			last = s
			await pause(3000)
		}
		throw new Error(`${label} : no result after ${ms / 1000}s (last « ${last} »)`)
	}

	// « Exporter » : queued, encoded and saved into /work/exports/ ; the row names the file.
	const exportToWork = async (ext, label) => {
		const file = join(WORK, 'exports', `exemple.${ext}`)
		rmSync(file, { force: true })
		await js(`document.getElementById('export-format').value = '${ext}'; return true`)
		const before = await jobCount()
		await click('#export-start')
		const done = await exportDone(label, before)
		return { done, file }
	}
	const probeSaved = (done, file, check) => {
		if (!/^Enregistré dans \/work\/exports\/exemple\./.test(done.status)) throw new Error(`status « ${done.status} »`)
		if (!existsSync(file)) throw new Error(`${file} not written`)
		const p = probe(file)
		console.log(`   ffprobe ${file} ${JSON.stringify(p)}`)
		check(p)
		return p
	}

	await scenario('G1-GALLERY', async () => {
		await view(1440, 900, false)
		// No token on this stack : the window opens on load ; « Plus tard » closes it, nothing is typed.
		if (await js("return document.getElementById('settings').open")) await click('#token-later')
		if (!(await js("return document.getElementById('side-panel').hidden"))) await click('#panel-close')
		await click('.menu [data-open="gallery"]')
		await wait('the side panel open on Galerie', selected('gallery'))
		await wait(
			'the exemple card',
			"[...document.querySelectorAll('#gallery-list .name')].some(e => e.textContent === 'exemple')",
		)
		// Thumbnails are made only for the cards shown (gallery.js, IntersectionObserver) : each poll
		// scrolls the first card still without its format into view.
		await wait(
			'every card to show its format (thumbnail announced)',
			"(() => { const c = [...document.querySelectorAll('#gallery-list .anim-card')].find(c => !/^(\\d+:\\d+|\\d+×\\d+) · /.test(c.querySelector('.muted').textContent)); c?.scrollIntoView({ block: 'center' }); return !c })()",
			90_000,
		)
		const cards = await js(
			"return [...document.querySelectorAll('#gallery-list .anim-card')].map(c => c.querySelector('.name').textContent + ' — ' + c.querySelector('.muted').textContent)",
		)
		// Format · duration · fps · date (dd/mm hh:mm) on every card.
		const bad = cards.filter((c) => !/ · \d+(,\d+)? s · \d+ i\/s · \d\d\/\d\d \d\d:\d\d$/.test(c))
		if (bad.length) throw new Error(`card without duration/date : ${bad.join(' | ')}`)
		const ex = cards.find((c) => c.startsWith('exemple — '))
		if (!/^exemple — 16:9 · 2 s · 30 i\/s · /.test(ex)) throw new Error(`exemple card reads « ${ex} »`)
		await pause(1500) // the thumbnails paint their paused middle frame
		await shoot4('gallery')
		return `${await text('gallery-count')} : ${cards.join(' | ')}`
	})

	await scenario('G2-PREVIEW', async () => {
		await view(1440, 900, false)
		await js(
			"[...document.querySelectorAll('#gallery-list .anim-card')].find(c => c.querySelector('.name').textContent === 'exemple').querySelector('.actions button:not(.delete)').click(); return true",
		)
		// « En grand » is remembered across visits (layout.js) : an earlier run may have left it on.
		if (await js("return document.getElementById('panel-wide').getAttribute('aria-pressed') === 'true'"))
			await click('#panel-wide')
		await wait('Aperçu selected beside the chat', selected('preview'))
		await wait(
			'the runtime to announce itself (/ 2.00 s)',
			"/\\/ 2\\.00 s/.test(document.getElementById('preview-time').textContent)",
		)
		const chat = await js(
			"const c = document.querySelector('.chat').getBoundingClientRect(); const p = document.getElementById('side-panel').getBoundingClientRect(); return { chat: Math.round(c.width), panel: Math.round(p.width), beside: p.left >= c.right - 1 }",
		)
		if (!chat.beside || chat.chat < 300) throw new Error(`not beside the chat : ${JSON.stringify(chat)}`)
		await wait(
			'the animation to finish playing (2.00 s / 2.00 s)',
			"/^2\\.00 s/.test(document.getElementById('preview-time').textContent)",
			10_000,
		)
		await pause(300)
		await shoot4('preview-checker')
		// Play : « Rejouer » moves the clock again.
		await click('#preview-replay')
		await wait(
			'the replay to move the clock',
			"/^(0\\.[1-9]|1\\.)/.test(document.getElementById('preview-time').textContent)",
			5000,
		)
		const playing = await text('preview-time')
		await shot('wide-light-preview-playing')
		await wait('the replay to end', "/^2\\.00 s/.test(document.getElementById('preview-time').textContent)", 10_000)
		// Scrub : the page has no scrub bar ; the runtime's seek (what the export uses) pauses on t.
		const frames = await js(`const p = await import('/preview.js')
			const sample = async t => { const b = await p.frameAt(t); const c = new OffscreenCanvas(64, 36); const g = c.getContext('2d'); g.drawImage(b, 0, 0, 64, 36); b.close(); const d = g.getImageData(0, 0, 64, 36).data; let h = 0; for (let i = 0; i < d.length; i += 7) h = (h * 31 + d[i]) >>> 0; return h }
			const a = await sample(0.3), b = await sample(1.0)
			return { a, b }`)
		if (frames.a === frames.b) throw new Error(`seek to 0.3 s and 1.0 s give the same image (${frames.a})`)
		await pause(500)
		await shot('wide-light-preview-scrub-1s')
		await click('[data-bg="green"]')
		await click('[data-aspect="9/16"]')
		await pause(500)
		await shot('wide-light-preview-green-9x16')
		await view(400, 800, true)
		await shot('narrow-dark-preview-green-9x16')
		await view(1440, 900, false)
		await click('[data-aspect="16/9"]')
		await click('[data-bg="checker"]')
		return `${JSON.stringify(chat)} ; playing at « ${playing} » ; seek 0.3 s ≠ 1.0 s (${frames.a} vs ${frames.b})`
	})

	await scenario('G3-EXPORT-MP4', async () => {
		await view(1440, 900, false)
		const { done, file } = await exportToWork('mp4', 'MP4')
		if (!done.ok) {
			await shoot4('export-mp4-refused')
			ctx.skip(`this browser does not encode H.264 — on screen : « ${done.status} »`)
		}
		await shoot4('export-mp4-done')
		const p = probeSaved(done, file, (p) => {
			if (p.codec !== 'h264') throw new Error(`codec ${p.codec}, expected h264`)
			if (p.fps !== '30/1') throw new Error(`fps ${p.fps}, expected 30/1`)
			if (Math.abs(p.duration - 2) > 0.05) throw new Error(`duration ${p.duration}, expected 2`)
			if (p.frames !== 60) throw new Error(`${p.frames} frames, expected 60`)
			if (p.audio) throw new Error('an audio track')
		})
		const run = latestRun()
		copyFileSync(file, join(run, 'exemple.mp4'))
		const f = frames(join(run, 'exemple.mp4'), run, [0.3, 1, 1.8])
		return `${done.status} — ffprobe ${JSON.stringify(p)} — frames ${f.map((x) => x.t + ' s').join(', ')} differ`
	})

	await scenario('G4-EXPORT-WEBM', async () => {
		await view(1440, 900, false)
		const { done, file } = await exportToWork('webm', 'WebM')
		if (!done.ok) {
			await shot('wide-light-export-webm-refused')
			throw new Error(`WebM refused : « ${done.status} »`)
		}
		await shoot4('export-webm-done')
		const p = probeSaved(done, file, (p) => {
			if (p.codec !== 'vp9') throw new Error(`codec ${p.codec}, expected vp9`)
			if (String(p.alpha) !== '1') throw new Error(`alpha_mode ${p.alpha}, expected 1`)
			if (Math.abs(p.duration - 2) > 0.05) throw new Error(`duration ${p.duration}, expected 2`)
			if (p.frames !== 60) throw new Error(`${p.frames} frames, expected 60`)
		})
		const run = latestRun()
		copyFileSync(file, join(run, 'exemple.webm'))
		const f = frames(join(run, 'exemple.webm'), run, [0.3, 1, 1.8])
		return `${done.status} — ffprobe ${JSON.stringify(p)} — frames ${f.map((x) => x.t + ' s').join(', ')} differ`
	})

	await scenario('G4D-EXPORT-DOWNLOAD', async () => {
		await view(1440, 900, false)
		// The download itself is recorded, not performed : the browser runs on the host Mac.
		await js(`window.__downloads = []
			HTMLAnchorElement.prototype.click = function () { if (this.download) window.__downloads.push({ file: this.download, href: this.href.slice(0, 5) }) }
			document.getElementById('export-format').value = 'webm'
			return true`)
		await click('#export-more')
		await wait(
			'the export menu open',
			"!document.getElementById('export-menu').hidden && document.getElementById('export-more').getAttribute('aria-expanded') === 'true'",
		)
		await shoot4('export-menu')
		await view(1440, 900, false)
		await wait('the export menu still open', "!document.getElementById('export-menu').hidden")
		const before = await jobCount()
		await click('#export-download-now')
		const done = await exportDone('WebM download', before)
		if (!done.ok) throw new Error(`refused : « ${done.status} »`)
		const dl = await js('return window.__downloads')
		if (dl.length !== 1 || dl[0].file !== 'exemple.webm' || dl[0].href !== 'blob:')
			throw new Error(`downloads ${JSON.stringify(dl)}`)
		if (!/^exemple\.webm téléchargé · /.test(done.status)) throw new Error(`status « ${done.status} »`)
		if (await js(`return ${TOP}.querySelector('a').hidden`)) throw new Error('no « Télécharger » on the row')
		await js("document.getElementById('exports-toggle').click(); return true")
		await shot('wide-light-export-downloaded')
		await js("document.getElementById('exports-toggle').click(); return true")
		return `${done.status} ; ${JSON.stringify(dl)}`
	})

	await scenario('G5-CANCEL', async () => {
		await view(1440, 900, false)
		await js("document.getElementById('export-format').value = 'webm'; return true")
		await click('#export-start')
		await wait('the job running', `${TOP}.dataset.state === 'running'`, 20_000)
		// The export runs in its own frame : Aperçu keeps playing meanwhile.
		await click('#preview-replay')
		const t0 = await text('preview-time')
		await wait(
			'Aperçu playing during the export',
			`document.getElementById('preview-time').textContent !== ${JSON.stringify(t0)}`,
			5000,
		)
		await js(`${TOP}.querySelector('button').click(); return true`)
		await wait('the row « Annulé »', `${TOP}.dataset.state === 'cancelled'`, 10_000)
		await js("document.getElementById('exports-toggle').click(); return true")
		await shot('wide-light-export-cancelled')
		await js("document.getElementById('exports-toggle').click(); return true")
		return `row « ${await js(`return ${TOP}.querySelector('.export-job-state').textContent`)} » ; clock ${t0} → ${await text('preview-time')} during the export`
	})

	// A Claude-made GSAP animation (8 s, onUpdate draws a canvas) exported as WebM with « Exporter » :
	// the earlier file in /work/exports/ is removed, then written again by the page,
	// and its frames at 1, 4 and 7 s must show content and differ. Run alone :
	//   PROOFS=.tmp/proofs/align … --only G5-NITRITES-WEBM
	await scenario('G5-NITRITES-WEBM', async () => {
		const NAME = 'nitrites-s01-titre'
		const file = join(WORK, 'exports', `${NAME}.webm`)
		// The studio never overwrites an export (a taken name gets -2, -3…) : the earlier one goes first.
		rmSync(file, { force: true })
		const before = 0
		await view(1440, 900, false)
		if (await js("return document.getElementById('settings').open")) await click('#token-later')
		await click('.menu [data-open="gallery"]')
		await wait(
			`the ${NAME} card`,
			`[...document.querySelectorAll('#gallery-list .anim-card .name')].some(e => e.textContent === '${NAME}')`,
		)
		await js(
			`[...document.querySelectorAll('#gallery-list .anim-card')].find(c => c.querySelector('.name').textContent === '${NAME}').querySelector('.actions button:not(.delete)').click(); return true`,
		)
		await wait(
			`Aperçu on ${NAME} (/ 8.00 s)`,
			"/\\/ 8\\.00 s/.test(document.getElementById('preview-time').textContent)",
		)
		await js("document.getElementById('export-format').value = 'webm'; return true")
		const queued = await jobCount()
		await click('#export-start')
		const done = await exportDone('WebM nitrites', queued, 240_000)
		await shot('wide-light-nitrites-export-done')
		if (!done.ok) throw new Error(`refused : « ${done.status} »`)
		if (!done.status.includes(`/work/exports/${NAME}.webm`)) throw new Error(`status « ${done.status} »`)
		if (!existsSync(file) || statSync(file).mtimeMs <= before) throw new Error(`${file} not rewritten`)
		const p = probe(file)
		console.log(`   ffprobe ${file} ${JSON.stringify(p)}`)
		if (p.codec !== 'vp9' || Math.abs(p.duration - 8) > 0.05 || p.frames !== 240)
			throw new Error(`ffprobe ${JSON.stringify(p)}`)
		const run = latestRun()
		copyFileSync(file, join(run, `${NAME}.webm`))
		const f = frames(join(run, `${NAME}.webm`), run, [1, 4, 7])
		// Content, not a flat picture : each frame holds more than a handful of colours.
		const colours = f.map((x) =>
			Number(
				execFileSync(
					'ffprobe',
					[
						'-v',
						'error',
						'-f',
						'lavfi',
						'-i',
						`movie=${x.png},signalstats`,
						'-show_entries',
						'frame_tags=lavfi.signalstats.YMAX,lavfi.signalstats.YMIN',
						'-of',
						'csv=p=0',
					],
					{ encoding: 'utf8' },
				)
					.trim()
					.split(',')
					.map(Number)
					.reduce((a, b) => Math.abs(a - b)),
			),
		)
		if (colours.some((c) => c < 20)) throw new Error(`a flat frame : luma range ${colours.join(', ')}`)
		return `${done.status} — ffprobe ${JSON.stringify(p)} — frames at ${f.map((x) => x.t + ' s').join(', ')} differ, luma ranges ${colours.join(', ')}`
	})
}
