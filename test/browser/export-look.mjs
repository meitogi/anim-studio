// Browser suite for motion blur on export and Aperçu « Comme la vidéo ». No
// token, no chat turn.
//
// L1 : the export bar with « Flou de mouvement » (its cost said on the bar).
// L2 : « Comme la vidéo » on : the stage is stepped at 30 i/s (each shown
//      frame's t is a multiple of 1/30, the cadence is timed), then with blur
//      ×8 (the blended frames drawn over the animation, the frame rate it
//      reaches), then off (live again).
// L3 : nitrites-s01-titre exported as WebM at 30 i/s without blur, ×4, ×8 ;
//      at 60 i/s without blur ; and at 240 i/s (8× the frame rate) without
//      blur, the reference. Encode time of each from its job line.
// L4 : measured with ffmpeg : frame counts and timestamps ; at three times
//      where something moves fast, the width of the gradient band on a row
//      crossing a moving edge (≈ speed × the shutter's spread) ; SSIM of each
//      export's frame against ffmpeg's own reference (tmix over the 240 i/s
//      frames covering the 180° shutter, in linear light), on the whole
//      frame and on the moving region ; a contact sheet of the moving
//      regions (rows : times ; columns : no blur, ×4, ×8, reference).
//
// Precondition : the anim-studio stack runs (compose project anim-studio)
// with the dev forwarder, /work = WORK.
//
// Run (instance b of the agent browser) :
//   WORK=<the checkout>/work \
//   PROOFS=.tmp/proofs/export-look \
//   CDP_INSTANCE=b \
//   AGENT_BROWSER_ORIGINS="$(sed -n 's/^AGENT_BROWSER_ORIGINS=//p' /workspace/.devcontainer/.env)" \
//   node /opt/devcontainer/base/skills/visual-loop/scripts/e2e.mjs \
//     --suite test/browser/export-look.mjs \
//     --proofs .tmp/proofs/export-look
//
// Every wait prints what it waits for and fails within its timeout.

import { WORK, proofsOf, STUDIO } from './env.mjs'
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const PROOFS = proofsOf('export-look')
const ORIGIN = STUDIO
const NAME = 'nitrites-s01-titre'

export const meta = {
	url: `${ORIGIN}/`,
	login: false,
	ready: "document.getElementById('link-state')?.dataset.up === 'true'",
	player: {},
}

const latestRun = () => {
	const runs = readdirSync(PROOFS)
		.filter((n) => statSync(join(PROOFS, n)).isDirectory())
		.sort()
	return join(PROOFS, runs.at(-1))
}

// The animation (work/animations/nitrites-s01-titre/index.html) : where an
// edge moves fast, the row crossing it, the region shown in the sheet and the
// edge's speed (px/s, from its GSAP eases).
const P3 = (p, d) => (3 * (1 - p) ** 2) / d // power3.out derivative
const P2IN = (p, d) => (2 * p) / d // power2.in
const P2IO = (p, d) => (p < 0.5 ? 4 * p : 4 * (1 - p)) / d // power2.inOut
const MOMENTS = [
	{
		t: 0.2,
		what: 'band entering, right edge',
		row: 420,
		to: 0x6a,
		edges: 1,
		crop: [233, 300, 480, 240],
		speed: 1300 * P3(0.1 / 0.7, 0.7),
	},
	{
		t: 2.2,
		what: 'amber dot along the band',
		row: 740,
		to: 0x30,
		edges: 2,
		crop: [502, 620, 480, 240],
		speed: 1100 * P2IO(0.6 / 1.2, 1.2),
	},
	{
		t: 6.9,
		what: 'band leaving, right edge',
		row: 420,
		to: 0x6a,
		edges: 1,
		crop: [584, 300, 480, 240],
		speed: 1300 * P2IN(0.3 / 0.5, 0.5),
	},
]
// Blue channel : the background 0xE6 ; the band (sage) 0x6A, the dot (amber) 0x30.
const BG_B = 0xe6

const ff = (args) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args])

/** Packet timestamps (s) and frame count of a WebM. */
function probe(file) {
	const pts = execFileSync(
		'ffprobe',
		['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'packet=pts_time', '-of', 'csv=p=0', file],
		{ encoding: 'utf8' },
	)
		.split('\n')
		.filter((l) => l.trim())
		.map((l) => parseFloat(l))
		.sort((a, b) => a - b)
	const steps = pts.slice(1).map((p, i) => p - pts[i])
	return {
		frames: pts.length,
		first: pts[0],
		last: pts.at(-1),
		minStep: Math.min(...steps),
		maxStep: Math.max(...steps),
	}
}

/** Frame n of a 30 i/s export as a PNG (whole frame, rgb24). */
const frameOf = (file, n, png) =>
	ff(['-i', file, '-vf', `select=eq(n\\,${n}),format=rgb24`, '-frames:v', '1', '-fps_mode', 'passthrough', png])

/** ffmpeg's reference for the 30 i/s frame n : the 240 i/s frames 8n..8n+4 (the 180° shutter, ends weighted half) averaged in linear light. */
const referenceOf = (file, n, png) =>
	ff([
		'-i',
		file,
		'-vf',
		`select=between(n\\,${8 * n}\\,${8 * n + 4}),format=rgb24,format=gbrpf32le,zscale=tin=iec61966-2-1:t=linear:npl=100,tmix=frames=5:weights=1 2 2 2 1,select=eq(n\\,4),zscale=tin=linear:t=iec61966-2-1:npl=100,format=rgb24`,
		'-frames:v',
		'1',
		'-fps_mode',
		'passthrough',
		png,
	])

/** Blue channel of one row of a PNG. */
function row(png, y) {
	const buf = execFileSync('ffmpeg', [
		'-v',
		'error',
		'-i',
		png,
		'-vf',
		`crop=1920:1:0:${y},format=rgb24`,
		'-f',
		'rawvideo',
		'-',
	])
	const out = []
	for (let i = 2; i < buf.length; i += 3) out.push(buf[i])
	return out
}

/** Pixels of the row strictly between the background and the moving shape's colour (margin 10), per edge : the gradient band. */
function band(blues, to, edges) {
	let n = 0
	for (const b of blues) if (b > to + 10 && b < BG_B - 10) n++
	return n / edges
}

function ssim(a, b, crop) {
	const c = crop ? `crop=${crop[2]}:${crop[3]}:${crop[0]}:${crop[1]},` : ''
	const out = execFileSync(
		'sh',
		[
			'-c',
			`ffmpeg -v info -i '${a}' -i '${b}' -lavfi "[0]${c}format=rgb24[x];[1]${c}format=rgb24[y];[x][y]ssim" -f null - 2>&1 | sed -n 's/.*All:\\([0-9.]*\\).*/\\1/p'`,
		],
		{ encoding: 'utf8' },
	).trim()
	return Number(out)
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
	const choose = (id, value) =>
		js(
			`const s = document.getElementById(${JSON.stringify(id)}); s.value = ${JSON.stringify(value)}; s.dispatchEvent(new Event('change')); return s.value`,
		)
	const shoot4 = async (name, before = async () => {}) => {
		for (const [w, h, dark, tag] of [
			[1440, 900, false, 'wide-light'],
			[1440, 900, true, 'wide-dark'],
			[400, 800, false, 'narrow-light'],
			[400, 800, true, 'narrow-dark'],
		]) {
			await view(w, h, dark)
			await before()
			await shot(`${tag}-${name}`)
		}
		await view(1440, 900, false)
	}
	const openAnim = async (name, duration) => {
		await js(`(await import('/layout.js')).openAnimation(${JSON.stringify(name)}); return true`)
		await wait(
			`Aperçu on ${name} (/ ${duration})`,
			`(document.querySelector('.tabs [aria-selected=true]')?.closest('.tab-item')?.dataset.kind === 'animation' ? document.querySelector('.tabs [aria-selected=true]').closest('.tab-item').dataset.key : '') === ${JSON.stringify(name)} && /\\/ ${duration.replace('.', '\\.')}/.test(document.getElementById('preview-time').textContent)`,
			20_000,
		)
	}
	const popOpen = (open) =>
		js(
			`const p = document.getElementById('exports-pop'); if (p.hidden === ${open}) document.getElementById('exports-toggle').click(); return true`,
		)
	const asVideo = (on) =>
		js(
			`const b = document.getElementById('preview-asvideo'); if ((b.getAttribute('aria-pressed') === 'true') !== ${on}) b.click(); return b.getAttribute('aria-pressed')`,
		)
	// The frames the stage is asked for (Aperçu's anim:frame replies), with their arrival time.
	const logFrames = () =>
		js(
			"window.__frames = []; if (!window.__frameLog) { window.__frameLog = true; addEventListener('message', e => e.data?.type === 'anim:frame' && window.__frames.push([performance.now(), e.data.t])) } ; return true",
		)

	await scenario('L1-BAR', async () => {
		await view(1440, 900, false)
		await js("try { localStorage.setItem('anim-studio.notify', 'off') } catch {} ; return true")
		if (await js("return document.getElementById('settings').open")) await click('#token-later')
		await openAnim(NAME, '8.00')
		await choose('export-format', 'webm')
		await choose('export-fps', '30')
		await choose('export-blur', '4')
		const status = await js("return document.getElementById('export-status').textContent")
		if (status !== "Flou de mouvement ×4 : l'export prend environ 4 fois plus de temps.")
			throw new Error(`bar says « ${status} »`)
		await shoot4('bar-blur-4')
		const options = await js("return [...document.getElementById('export-blur').options].map(o => o.textContent)")
		await choose('export-blur', '')
		return `bar « ${status} » ; options ${JSON.stringify(options)}`
	})

	await scenario('L2-AS-VIDEO', async () => {
		await view(1440, 900, false)
		await openAnim(NAME, '8.00')
		await choose('export-fps', '30')
		await choose('export-blur', '')
		await logFrames()
		await click('#preview-replay')
		await asVideo(true)
		await pause(2000)
		const plain = await js('return window.__frames.slice()')
		if (plain.length < 10) throw new Error(`only ${plain.length} frames in 2 s`)
		const off = plain.filter(([, t]) => Math.abs(t * 30 - Math.round(t * 30)) > 1e-6)
		if (off.length) throw new Error(`frames off the 1/30 grid : ${JSON.stringify(off.slice(0, 5))}`)
		const span = (plain.at(-1)[0] - plain[0][0]) / 1000
		const advanced = plain.at(-1)[1] - plain[0][1]
		const plainRate = (plain.length - 1) / span
		say(
			`no blur : ${plain.length} frames, ${plainRate.toFixed(1)} shown/s, video time ${advanced.toFixed(2)} s in ${span.toFixed(2)} s`,
		)
		if (Math.abs(advanced - span) > 0.15)
			throw new Error(`the stepped clock drifts : ${advanced} s of video in ${span} s`)
		await asVideo(false)
		const resumed = await js("return document.getElementById('preview-time').textContent")
		// Blur ×8 from 1.9 s, where the amber dot runs fastest : the stage put at 1.9 s, then « Comme la vidéo » on from there.
		await choose('export-blur', '8')
		await js(
			"const p = await import('/preview.js'); p.post({ type: 'anim:play', t: 1.9 }); p.post({ type: 'anim:pause' }); return true",
		)
		await wait(
			'the stage paused at 1.9 s',
			"document.getElementById('preview-time').textContent.startsWith('1.90 s')",
			5000,
		).catch(async (e) => {
			throw new Error(
				`${e.message} — the clock reads « ${await js("return document.getElementById('preview-time').textContent")} »`,
			)
		})
		await js('window.__frames.length = 0; return true')
		await asVideo(true)
		await wait(
			'a blended frame drawn over the animation',
			"document.getElementById('preview-stage').hasAttribute('data-blurred') && window.__frames.length >= 16",
			10_000,
		)
		await pause(300)
		const iframeOpacity = await js("return getComputedStyle(document.getElementById('preview-frame')).opacity")
		await shot('wide-light-as-video-blur-8')
		await view(1440, 900, true)
		await shot('wide-dark-as-video-blur-8')
		await view(400, 800, false)
		await shot('narrow-light-as-video-blur-8')
		await view(1440, 900, false)
		await js('window.__frames.length = 0; return true')
		await pause(3000)
		const blurred = await js('return window.__frames.slice()')
		const blurRate = blurred.length / 8 / 3
		say(`blur ×8 : ${blurred.length} sub-frames in 3 s = ${blurRate.toFixed(1)} video frames/s`)
		const time8 = await js("return document.getElementById('preview-time').textContent")
		await asVideo(false)
		const live = await js(
			"return { blurred: document.getElementById('preview-stage').hasAttribute('data-blurred'), opacity: getComputedStyle(document.getElementById('preview-frame')).opacity }",
		)
		if (live.blurred || live.opacity !== '1') throw new Error(`off : ${JSON.stringify(live)}`)
		await choose('export-blur', '')
		return `no blur : ${plainRate.toFixed(1)} frames shown per s at 30 i/s, all on the 1/30 grid, clock ${advanced.toFixed(2)} s in ${span.toFixed(2)} s ; off at ${resumed} ; blur ×8 : iframe opacity ${iframeOpacity}, ${blurRate.toFixed(1)} frames/s (at ${time8}) ; off : live again`
	})

	const jobs = {}
	await scenario('L3-EXPORTS', async () => {
		await view(1440, 900, false)
		await openAnim(NAME, '8.00')
		await choose('export-format', 'webm')
		const run = latestRun()
		const one = async (tag, fps, blur) => {
			// The studio never overwrites an export (a taken name gets -2, -3…) and names a blurred one
			// <name>-flou<N> (web/export.js fileName) : the file this job will write is removed first.
			const file = join(WORK, 'exports', `${NAME}${blur ? `-flou${blur}` : ''}.webm`)
			rmSync(file, { force: true })
			const since = Date.now()
			if (fps === 240) {
				// 8× the frame rate is not on the bar : the same job, handed to the queue directly.
				await js(
					`const p = await import('/preview.js'); const { name, values } = p.state(); document.dispatchEvent(new CustomEvent('anim:export', { detail: { name, format: 'webm', fps: 240, blur: 0, values: { ...values }, fill: null, toDisk: false } })); return true`,
				)
			} else {
				await choose('export-fps', String(fps))
				await choose('export-blur', blur ? String(blur) : '')
				await click('#export-start')
			}
			await wait(
				`${tag} running`,
				"document.querySelector('#exports-list .export-job')?.dataset.state === 'running'",
				20_000,
			)
			const format = await js(
				"return document.querySelector('#exports-list .export-job .export-job-format').textContent",
			)
			if (tag === 'blur8') await shoot4('popover-blur-job', () => popOpen(true))
			await popOpen(false)
			say(`${tag} : ${format}`)
			const end = Date.now() + 900_000
			let last = ''
			for (;;) {
				const r = await js(
					"const li = document.querySelector('#exports-list .export-job'); return { state: li.dataset.state, label: li.querySelector('.export-job-state').textContent, text: li.querySelector('.export-job-text').textContent }",
				)
				if (r.state === 'done') {
					const secs = Number(/en (\d+,\d) s/.exec(r.text)[1].replace(',', '.'))
					if (!existsSync(file) || statSync(file).mtimeMs < since) throw new Error(`${file} not rewritten`)
					const copy = join(run, `${tag}.webm`)
					copyFileSync(file, copy)
					jobs[tag] = { file: copy, secs, format, text: r.text }
					say(`${tag} done in ${secs} s`)
					return
				}
				if (r.state !== 'running' && r.state !== 'waiting') throw new Error(`${tag} : ${JSON.stringify(r)}`)
				if (r.label !== last && /0 %$/.test(r.label)) say(`${tag} : ${r.label}`)
				last = r.label
				if (Date.now() > end) throw new Error(`${tag} : not done after 15 min (${last})`)
				await pause(2000)
			}
		}
		await one('none30', 30, 0)
		await one('blur4', 30, 4)
		await one('blur8', 30, 8)
		await one('none60', 60, 0)
		await one('ref240', 240, 0)
		await choose('export-fps', '')
		await choose('export-blur', '')
		const lines = []
		for (const k in jobs) lines.push(`${k} « ${jobs[k].format} » ${jobs[k].secs} s`)
		return lines.join(' ; ')
	})

	await scenario('L4-MEASURE', async () => measure(latestRun(), jobs, say))
}

/** L4, on the files of a run (also runnable on its own : node -e "import('./export-look.mjs').then(m => m.measure(dir, jobs, console.log))"). */
export function measure(run, jobs, say) {
	const counts = {}
	for (const k in jobs) counts[k] = probe(jobs[k].file)
	say(`ffprobe ${JSON.stringify(counts)}`)
	const want = { none30: 240, blur4: 240, blur8: 240, none60: 480, ref240: 1920 }
	for (const k in want)
		if (counts[k].frames !== want[k]) throw new Error(`${k} : ${counts[k].frames} frames, want ${want[k]}`)
	// WebM timestamps are whole milliseconds : 1/60 s is 16 or 17 ms.
	const c60 = counts.none60
	if (c60.minStep < 0.0159 || c60.maxStep > 0.0171) throw new Error(`60 i/s irregular : ${JSON.stringify(c60)}`)
	const lines = []
	const rows = []
	for (const m of MOMENTS) {
		const n = Math.round(m.t * 30)
		const pngs = {}
		for (const k of ['none30', 'blur4', 'blur8']) {
			pngs[k] = join(run, `f-${m.t}-${k}.png`)
			frameOf(jobs[k].file, n, pngs[k])
		}
		pngs.ref = join(run, `f-${m.t}-ref.png`)
		referenceOf(jobs.ref240.file, n, pngs.ref)
		const shutterPx = (m.speed * 0.5) / 30
		const bands = {}
		const s = {}
		for (const k in pngs) {
			bands[k] = band(row(pngs[k], m.row), m.to, m.edges)
			s[k] = { frame: ssim(pngs[k], pngs.ref), region: ssim(pngs[k], pngs.ref, m.crop) }
		}
		const line = `t=${m.t} s (${m.what}, ${Math.round(m.speed)} px/s, speed × shutter = ${shutterPx.toFixed(1)} px) : band px ${JSON.stringify(bands)} ; SSIM vs reference frame/region none ${s.none30.frame.toFixed(4)}/${s.none30.region.toFixed(4)}, ×4 ${s.blur4.frame.toFixed(4)}/${s.blur4.region.toFixed(4)}, ×8 ${s.blur8.frame.toFixed(4)}/${s.blur8.region.toFixed(4)}`
		say(line)
		lines.push(line)
		rows.push({ m, pngs, bands, s })
	}
	// Contact sheet : one row per moment, columns no blur / ×4 / ×8 / reference.
	const inputs = []
	const parts = []
	let i = 0
	for (const r of rows) {
		const [x, y, w, h] = r.m.crop
		const cells = []
		for (const k of ['none30', 'blur4', 'blur8', 'ref']) {
			inputs.push('-i', r.pngs[k])
			parts.push(`[${i}]crop=${w}:${h}:${x}:${y},pad=${w + 8}:${h + 8}:4:4:white[c${i}]`)
			cells.push(`[c${i}]`)
			i++
		}
		parts.push(`${cells.join('')}hstack=inputs=4[r${rows.indexOf(r)}]`)
	}
	parts.push(`${rows.map((_, k) => `[r${k}]`).join('')}vstack=inputs=${rows.length}`)
	const sheet = join(run, 'contact-sheet.png')
	ff([...inputs, '-filter_complex', parts.join(';'), '-frames:v', '1', sheet])
	const times = []
	for (const k in jobs) times.push(`${k} ${jobs[k].secs} s`)
	const summary = {
		counts,
		times,
		moments: lines,
		columns: 'contact-sheet.png : rows t=0.2 / 2.2 / 6.9 ; columns no blur | ×4 | ×8 | ffmpeg reference',
	}
	writeFileSync(join(run, 'measure.json'), JSON.stringify(summary, null, 2))
	// The blur is judged on the gradient band at the moving edge, the quantity the 180° shutter
	// sets (≈ speed × spread) : ×8 within 70–115 % of the ffmpeg reference's band, the sharp
	// export ≤ 2 px. Measured 2026-12-20 : ×8 at 87, 90 and 88 % of the reference (65/75, 39.5/44,
	// 43/49 px), sharp 0–1 px. SSIM stays printed only : at t=0.2 s the sharp frame scored closer
	// to the reference (0.9604) than ×8 (0.9536) while its band was 1 px against 75.
	const off = []
	for (const { m, bands } of rows) {
		const ratio = bands.blur8 / bands.ref
		if (!(ratio >= 0.7 && ratio <= 1.15) || bands.none30 > 2)
			off.push(`t=${m.t} s : band ×8 ${bands.blur8} px for ${bands.ref} px in the reference, sharp ${bands.none30} px`)
	}
	if (off.length) throw new Error(`blur off the reference : ${off.join(' | ')} (${lines.join(' | ')})`)
	const frames = []
	for (const k in counts) frames.push(`${k} ${counts[k].frames}`)
	return `frames ${frames.join(', ')} ; 60 i/s steps ${c60.minStep.toFixed(3)}–${c60.maxStep.toFixed(3)} s ; encode ${times.join(', ')} ; ${lines.join(' | ')}`
}
