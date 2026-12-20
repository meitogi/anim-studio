// Browser suite for the exports queue and the notifications switch. No token,
// no chat turn.
//
// Q1 : nitrites-s01-titre (8 s) then exemple (2 s) queued as WebM, Aperçu
// switched from the first to the second while the first encodes ; the header
// shows 2 jobs (one running with progress, one waiting) ; both files saved
// in /work/exports/, ffprobe'd, frames at 3 times extracted and different,
// and each compared (SSIM) with the live stage's own frame at the same time.
// Q2 : cancel a waiting job and the running one. Q3 : the « Notifications »
// switch on and refused (the browser's answer played by a stand-in
// Notification : the cdp-proxy refuses Browser.setPermission) — no
// notification is sent by this suite (it would pop on the host Mac).
//
// Precondition : the anim-studio stack runs (compose project anim-studio)
// with the dev forwarder, /work = WORK.
//
// Run (instance b of the agent browser) :
//   WORK=<the checkout>/work \
//   PROOFS=.tmp/proofs/queue \
//   CDP_INSTANCE=b \
//   AGENT_BROWSER_ORIGINS="$(sed -n 's/^AGENT_BROWSER_ORIGINS=//p' /workspace/.devcontainer/.env)" \
//   node /opt/devcontainer/base/skills/visual-loop/scripts/e2e.mjs \
//     --suite test/browser/queue.mjs \
//     --proofs .tmp/proofs/queue
//
// Every wait prints what it waits for and fails within its timeout.

import { WORK, proofsOf, STUDIO } from './env.mjs'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const PROOFS = proofsOf('queue')
const ORIGIN = STUDIO

export const meta = {
	url: `${ORIGIN}/`,
	login: false,
	ready: "document.getElementById('link-state')?.dataset.up === 'true'",
	player: {},
}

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
		frames: Number(v.nb_read_frames),
		duration: Number(out.format.duration),
		alpha: v.tags?.alpha_mode ?? v.tags?.ALPHA_MODE ?? null,
	}
}

const latestRun = () => {
	const runs = readdirSync(PROOFS)
		.filter((n) => statSync(join(PROOFS, n)).isDirectory())
		.sort()
	return join(PROOFS, runs.at(-1))
}

/** Frame at t of a WebM (alpha kept), flattened on black, 192×108 PNG. */
function exportedFrame(file, t, png) {
	execFileSync('ffmpeg', [
		'-v',
		'error',
		'-y',
		'-c:v',
		'libvpx-vp9',
		'-ss',
		String(t),
		'-i',
		file,
		'-f',
		'lavfi',
		'-i',
		'color=black:s=192x108',
		'-filter_complex',
		'[0:v]scale=192:108,format=rgba[f];[1:v][f]overlay=format=auto,format=rgb24',
		'-frames:v',
		'1',
		png,
	])
	return createHash('md5').update(readFileSync(png)).digest('hex')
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
	const rows = () =>
		js(
			"return [...document.querySelectorAll('#exports-list .export-job')].map(li => ({ name: li.querySelector('.export-job-name').textContent, state: li.dataset.state, label: li.querySelector('.export-job-state').textContent, text: li.querySelector('.export-job-text').textContent }))",
		)
	const popOpen = (open) =>
		js(
			`const p = document.getElementById('exports-pop'); if (p.hidden === ${open}) document.getElementById('exports-toggle').click(); return true`,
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
	const queueWebm = async () => {
		await js("document.getElementById('export-format').value = 'webm'; return true")
		await click('#export-start')
	}
	// Long waits : one line every 3 s with every job's state, fails at the deadline.
	const allSettled = async (label, ms) => {
		say(`${label} : waiting for every job to end`)
		const end = Date.now() + ms
		let last = ''
		while (Date.now() < end) {
			const r = await rows()
			const line = r.map((x) => `${x.name} ${x.label}`).join(' | ')
			if (r.length && r.every((x) => x.state !== 'running' && x.state !== 'waiting')) return r
			if (line !== last) say(`${label} : ${line}`)
			last = line
			await pause(3000)
		}
		throw new Error(`${label} : not finished after ${ms / 1000}s (${last})`)
	}

	// The live stage's frame at t (Aperçu's own seek), flattened on black, 192×108 PNG.
	const stageFrame = async (t, png) => {
		const data = await js(`const p = await import('/preview.js')
			const b = await p.frameAt(${t}); const c = new OffscreenCanvas(192, 108); const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 192, 108); g.drawImage(b, 0, 0, 192, 108); b.close()
			const blob = await c.convertToBlob({ type: 'image/png' }); const r = new FileReader(); return await new Promise(ok => { r.onload = () => ok(r.result); r.readAsDataURL(blob) })`)
		writeFileSync(png, Buffer.from(data.split(',')[1], 'base64'))
	}

	/** ffprobe, 3 frames that differ, each matched against the stage (Aperçu must show `name`). */
	const checkFile = async (name, times, duration, frames, since) => {
		const file = join(WORK, 'exports', `${name}.webm`)
		if (!existsSync(file) || statSync(file).mtimeMs < since) throw new Error(`${file} not (re)written`)
		const p = probe(file)
		say(`ffprobe ${name}.webm ${JSON.stringify(p)}`)
		if (p.codec !== 'vp9' || Math.abs(p.duration - duration) > 0.05 || p.frames !== frames || String(p.alpha) !== '1')
			throw new Error(`ffprobe ${JSON.stringify(p)}`)
		const run = latestRun()
		const copy = join(run, `${name}.webm`)
		copyFileSync(file, copy)
		const out = []
		for (const t of times) {
			const exp = join(run, `frame-${name}-${t}-export.png`)
			const live = join(run, `frame-${name}-${t}-stage.png`)
			const md5 = exportedFrame(copy, t, exp)
			await stageFrame(t, live)
			const s = execFileSync(
				'sh',
				[
					'-c',
					`ffmpeg -v info -i '${exp}' -i '${live}' -lavfi ssim -f null - 2>&1 | sed -n 's/.*All:\\([0-9.]*\\).*/\\1/p'`,
				],
				{ encoding: 'utf8' },
			).trim()
			out.push({ t, md5, ssim: Number(s) })
		}
		if (new Set(out.map((f) => f.md5)).size !== out.length)
			throw new Error(`identical frames in ${name}.webm : ${JSON.stringify(out)}`)
		const bad = out.filter((f) => !(f.ssim > 0.9))
		if (bad.length) throw new Error(`exported frames unlike the stage : ${JSON.stringify(bad)}`)
		return `${name}.webm ${p.frames} frames ${p.duration} s, frames ${out.map((f) => `${f.t} s ssim ${f.ssim.toFixed(3)}`).join(', ')}`
	}

	// Chrome stops drawing a cross-origin frame it considers out of sight : the
	// runtime then waits 100 ms per frame instead of one rAF. Time 20 seeks in
	// a frame placed like the queue's (class export-frame) and, for reference,
	// one far off screen.
	await scenario('Q0-THROTTLE', async () => {
		await view(1440, 900, false)
		if (await js("return document.getElementById('settings').open")) await click('#token-later')
		const timing = await js(`const p = await import('/preview.js')
			const time = async css => {
				const f = document.createElement('iframe')
				if (css) f.style.cssText = css
				else f.className = 'export-frame'
				f.setAttribute('sandbox', 'allow-scripts allow-same-origin')
				const ready = new Promise(ok => addEventListener('message', function on(e) { if (e.source === f.contentWindow && e.data?.type === 'anim:ready') { removeEventListener('message', on); ok() } }))
				f.src = p.animationUrl('exemple')
				document.body.append(f)
				await ready
				const t0 = performance.now()
				for (let i = 0; i < 20; i++) (await p.frameAt(i / 10, f.contentWindow)).close()
				f.remove()
				return Math.round((performance.now() - t0) / 20)
			}
			return { queue: await time(''), offscreen: await time('position:fixed;left:-10000px;top:0;width:320px;height:180px;border:0') }`)
		say(`ms per seek : ${JSON.stringify(timing)}`)
		if (timing.queue > 120) throw new Error(`the queue's frame is throttled : ${JSON.stringify(timing)} ms per seek`)
		return `ms per seek ${JSON.stringify(timing)}`
	})

	await scenario('Q1-TWO-JOBS', async () => {
		await view(1440, 900, false)
		await js("try { localStorage.setItem('anim-studio.notify', 'off') } catch {} ; return true")
		if (await js("return document.getElementById('settings').open")) await click('#token-later')
		// The studio never overwrites an export (a taken name gets -2, -3…) : the earlier files go first.
		for (const name of ['nitrites-s01-titre', 'exemple']) rmSync(join(WORK, 'exports', `${name}.webm`), { force: true })
		const since = Date.now() - 2000
		await openAnim('nitrites-s01-titre', '8.00')
		await queueWebm()
		await wait(
			'the first job running',
			"document.querySelector('#exports-list .export-job')?.dataset.state === 'running'",
			20_000,
		)
		const bar = await js("return document.getElementById('export-status').textContent")
		// Aperçu goes to another animation while the first encodes.
		await openAnim('exemple', '2.00')
		await queueWebm()
		await wait(
			'2 on the counter, the first past 5 %',
			"document.getElementById('exports-count').textContent === '2' && parseInt(document.querySelector('#exports-list .export-job[data-state=\"running\"] .export-job-state')?.textContent) >= 5",
			60_000,
		)
		// Aperçu stays usable : its clock moves on exemple while nitrites encodes.
		await click('#preview-replay')
		const t0 = await js("return document.getElementById('preview-time').textContent")
		await wait(
			'Aperçu playing exemple during the export',
			`document.getElementById('preview-time').textContent !== ${JSON.stringify(t0)}`,
			5000,
		)
		await shot('wide-light-preview-while-exporting')
		const during = await rows()
		if (during.length !== 2 || during[0].state !== 'waiting' || during[1].state !== 'running')
			throw new Error(`rows ${JSON.stringify(during)}`)
		await shoot4('header-2-jobs', () => popOpen(false))
		await shoot4('popover-2-jobs', () => popOpen(true))
		const end = await allSettled('two WebM', 300_000)
		await popOpen(true)
		await shoot4('popover-done', () => popOpen(true))
		for (const r of end)
			if (r.state !== 'done' || !/^Enregistré dans \/work\/exports\//.test(r.text))
				throw new Error(`row ${JSON.stringify(r)}`)
		if (!(await js("return document.getElementById('exports-count').hidden"))) throw new Error('the counter stays')
		const a = await checkFile('exemple', [0.3, 1, 1.8], 2, 60, since)
		await openAnim('nitrites-s01-titre', '8.00')
		const b = await checkFile('nitrites-s01-titre', [1, 4, 7], 8, 240, since)
		await popOpen(false)
		return `bar « ${bar} » ; during ${JSON.stringify(during)} ; ${end.map((r) => r.text).join(' | ')} ; ${a} ; ${b}`
	})

	await scenario('Q2-CANCEL', async () => {
		await view(1440, 900, false)
		await openAnim('nitrites-s01-titre', '8.00')
		await queueWebm()
		await queueWebm()
		await wait(
			'one running, one waiting',
			'document.querySelector(\'#exports-list .export-job[data-state="running"]\') && document.querySelector(\'#exports-list .export-job[data-state="waiting"]\')',
			20_000,
		)
		await popOpen(true)
		await click('#exports-list .export-job[data-state="waiting"] button')
		await wait(
			'the waiting one « Annulé »',
			"document.querySelector('#exports-list .export-job').dataset.state === 'cancelled'",
			5000,
		)
		await click('#exports-list .export-job[data-state="running"] button')
		await wait(
			'the running one « Annulé »',
			'!document.querySelector(\'#exports-list .export-job[data-state="running"], #exports-list .export-job[data-state="waiting"]\')',
			10_000,
		)
		await shoot4('popover-cancelled', () => popOpen(true))
		const r = await rows()
		if (r[0].label !== 'Annulé' || r[1].label !== 'Annulé') throw new Error(`rows ${JSON.stringify(r.slice(0, 2))}`)
		const frames = await js("return document.querySelectorAll('iframe.export-frame').length")
		if (frames) throw new Error(`${frames} export frame(s) left in the page`)
		await popOpen(false)
		return JSON.stringify(r.slice(0, 2))
	})

	// The cdp-proxy refuses Browser.setPermission : the browser's answer is
	// played by a stand-in Notification (permission + requestPermission) set
	// in the page ; the switch, its text and what it remembers are the page's
	// own. Nothing is ever shown on the desktop.
	await scenario('Q3-NOTIFY-SWITCH', async () => {
		await view(1440, 900, false)
		const browserSays = (now, answer) =>
			js(
				`window.Notification = class { static permission = ${JSON.stringify(now)}; static async requestPermission() { window.Notification.permission = ${JSON.stringify(answer)}; return ${JSON.stringify(answer)} } constructor(t) { (window.__shown ||= []).push(t) } }; return true`,
			)
		await js("try { localStorage.setItem('anim-studio.notify', 'off') } catch {} ; return true")
		await browserSays('default', 'granted')
		await popOpen(true)
		await shoot4('switch-off', () => popOpen(true))
		await click('#notify-switch')
		await wait('the switch on', "document.getElementById('notify-switch').checked", 5000)
		await shoot4('switch-on', () => popOpen(true))
		const stored = await js("return localStorage.getItem('anim-studio.notify')")
		await click('#notify-switch')
		await browserSays('default', 'denied')
		await click('#notify-switch')
		await wait(
			'« bloquées par le navigateur »',
			"!document.getElementById('notify-state').hidden && document.getElementById('notify-state').textContent === 'bloquées par le navigateur' && !document.getElementById('notify-switch').checked",
			5000,
		)
		await shoot4('switch-denied', () => popOpen(true))
		const shown = await js('return window.__shown || []')
		if (shown.length) throw new Error(`notifications created : ${JSON.stringify(shown)}`)
		await js("try { localStorage.setItem('anim-studio.notify', 'off') } catch {} ; return true")
		await popOpen(false)
		await ctx.reload()
		return `on → stored « ${stored} » ; refused → « bloquées par le navigateur » ; none shown`
	})
}
