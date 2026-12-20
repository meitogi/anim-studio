// The thirteen « Vitrine » animations exported as WebM through the page's own export
// (browser b has no H.264 encoder), queued one after the other ; then each WebM is
// probed. MP4 H.264 for review is made afterwards with ffmpeg (logs/session5/to-mp4.sh).
//   --set only=name1,name2   (default : all thirteen)
//
// Run (instance b) :
//   CDP_INSTANCE=b AGENT_BROWSER_ORIGINS="$(sed -n 's/^AGENT_BROWSER_ORIGINS=//p' /workspace/.devcontainer/.env)" \
//   node /opt/devcontainer/base/skills/visual-loop/scripts/e2e.mjs \
//     --suite test/browser/showcase-export.mjs --proofs .tmp/proofs/showcase-export

import { WORK } from './env.mjs'
import { execFileSync } from 'node:child_process'
import { existsSync, statSync } from 'node:fs'
import { join } from 'node:path'

const ALL = [
	'nitrite-ion-3d',
	'packshot-jambon-9x16',
	'vaisseau-sucre',
	'globe-circuit-crevettes',
	'sucre-bocaux',
	'microplastiques-bouteille',
	'rafale-ingredients',
	'sel-coeur-artere',
	'ouverture-typo',
	'ouverture-3d',
	'ouverture-flat',
	'ouverture-melange',
	'ouverture-finale',
]
export const meta = {
	url: 'http://localhost:26300/galerie',
	login: false,
	ready: "document.getElementById('link-state')?.dataset.up === 'true'",
	player: {},
}

export default async (ctx) => {
	const { js, scenario } = ctx
	const say = (t) => console.log(`   … ${t}`)
	const pause = (ms) => new Promise((r) => setTimeout(r, ms))
	const wait = (label, expr, ms = 30_000) => {
		say(label)
		return ctx.until(label, expr, ms)
	}
	if (await js("return document.getElementById('settings').open"))
		await js("document.getElementById('token-later').click(); return true")
	const names = (ctx.args?.only || '').split(',').filter(Boolean)
	const list = names.length ? names : ALL
	const started = Date.now()

	await scenario('QUEUE', async () => {
		for (const name of list) {
			await js(`(await import('/layout.js')).openAnimation(${JSON.stringify(name)}); return true`)
			await wait(
				`Aperçu on ${name}`,
				`document.querySelector('.tabs [aria-selected=true]')?.closest('.tab-item')?.dataset.key === ${JSON.stringify(name)} && /\\/ \\d/.test(document.getElementById('preview-time').textContent)`,
				45_000,
			)
			await js(
				"document.getElementById('export-format').value = 'webm'; document.getElementById('export-format').dispatchEvent(new Event('change')); return true",
			)
			await js("document.getElementById('export-start').click(); return true")
			await pause(800)
		}
		return `${list.length} queued`
	})

	await scenario('SETTLED', async () => {
		const end = Date.now() + 60 * 60_000
		let last = ''
		while (Date.now() < end) {
			const r = await js(
				"return [...document.querySelectorAll('#exports-list .export-job')].map(li => ({ name: li.querySelector('.export-job-name').textContent, state: li.dataset.state, label: li.querySelector('.export-job-state').textContent }))",
			)
			const line = r.map((x) => `${x.name} ${x.label}`).join(' | ')
			if (r.length >= list.length && r.every((x) => x.state !== 'running' && x.state !== 'waiting')) {
				const bad = r.filter((x) => x.state !== 'done')
				if (bad.length) throw new Error(JSON.stringify(bad))
				return `${Math.round((Date.now() - started) / 1000)} s : ${line}`
			}
			if (line !== last) say(line)
			last = line
			await pause(5000)
		}
		throw new Error(`not finished after 60 min (${last})`)
	})

	await scenario('FILES', async () => {
		const out = []
		for (const name of list) {
			const file = join(WORK, 'exports', `${name}.webm`)
			if (!existsSync(file)) throw new Error(`no ${file}`)
			const p = JSON.parse(
				execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file], {
					encoding: 'utf8',
				}),
			)
			const v = p.streams.find((s) => s.codec_type === 'video')
			out.push(
				`${name} ${v.width}×${v.height} ${Number(p.format.duration).toFixed(2)} s ${Math.round(statSync(file).size / 1024)} ko`,
			)
		}
		return out.join(' ; ')
	})
}
