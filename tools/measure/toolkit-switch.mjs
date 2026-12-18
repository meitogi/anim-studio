#!/usr/bin/env node
// The switch that takes the packs the toolkit ships today out of the image
// (docs/features/packs/), prepared and measured, never applied by itself.
//
//   node tools/measure/toolkit-switch.mjs            the reduced manifest, measured, every example built
//   node tools/measure/toolkit-switch.mjs --out <d>  also writes the reduced package.json + package-lock.json to <d>
//
// Steps : copy template/toolkit/{package.json,package-lock.json} to a temp
// folder ; `npm uninstall --package-lock-only` the bundled packs' packages
// (the other versions stay as locked) ; `npm ci --ignore-scripts` ; size on
// disk, files, `tar | gzip -6` (what an image layer downloads, lane 4's
// method) ; then `vite build` of every shipped example against that
// node_modules with an empty pack store. The temp folder is removed at the end.
//
// Flipping it (a core release) : copy the two files over template/toolkit/,
// bump core/VERSION, `node scripts/core-inputs.mjs --write`, and move the five
// packs from the guide's toolkit list to its « Packs » paragraph.

import { execFileSync, spawnSync } from 'node:child_process'
import { copyFileSync, cpSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { folderSize, isBundled, loadCatalogue } from '../../runtime/packs.mjs'

const ROOT = join(fileURLToPath(import.meta.url), '..', '..', '..')
const TOOLKIT = join(ROOT, 'template', 'toolkit')
const EXAMPLES = join(ROOT, 'template', 'examples', 'animations')

const args = process.argv.slice(2)
const out = args.includes('--out') ? args[args.indexOf('--out') + 1] : null
const mb = (b) => (b / 1e6).toFixed(1)
const sh = (cmd, cwd) => execFileSync('sh', ['-c', cmd], { cwd, encoding: 'utf8', maxBuffer: 1 << 26 }).trim()

const catalogue = loadCatalogue()
const leaving = []
const packs = []
for (const name in catalogue) {
	if (!isBundled(catalogue[name])) continue
	packs.push(name)
	leaving.push(...Object.keys(catalogue[name].packages))
}

const dir = mkdtempSync(join(tmpdir(), 'toolkit-switch-'))
try {
	console.log(`[1/4] reduced manifest : ${packs.join(', ')} out (${leaving.length} packages)`)
	copyFileSync(join(TOOLKIT, 'package.json'), join(dir, 'package.json'))
	copyFileSync(join(TOOLKIT, 'package-lock.json'), join(dir, 'package-lock.json'))
	sh(
		`npm uninstall --package-lock-only --ignore-scripts --no-audit --no-fund ${leaving.map((p) => `'${p}'`).join(' ')}`,
		dir,
	)
	if (out) {
		mkdirSync(out, { recursive: true })
		for (const f of ['package.json', 'package-lock.json']) copyFileSync(join(dir, f), join(out, f))
		console.log(`      written to ${out}`)
	}
	console.log('[2/4] npm ci --ignore-scripts (a minute)…')
	sh('npm ci --ignore-scripts --no-audit --no-fund --loglevel=error', dir)
	const { size, files } = folderSize(join(dir, 'node_modules'))
	console.log('[3/4] tar | gzip -6…')
	const gz = Number(sh('tar -cf - node_modules | gzip -6 | wc -c', dir))
	console.log(`      reduced toolkit : ${mb(size)} MB on disk, ${mb(gz)} MB to download, ${files} files`)
	console.log(
		'      (docs/LIBRARIES.md : today 360.4 MB / 122.7 MB / 35 068 files ; what would stay 98 / 39 MB / 4 131 files)',
	)
	const names = readdirSync(EXAMPLES)
	console.log(`[4/4] vite build of the ${names.length} shipped examples against it`)
	const work = join(dir, 'work')
	mkdirSync(join(work, 'animations'), { recursive: true })
	writeFileSync(join(work, 'package.json'), '{"name":"work","private":true,"type":"module"}')
	const failed = []
	for (const name of names) {
		cpSync(join(EXAMPLES, name), join(work, 'animations', name), { recursive: true })
		const r = spawnSync(
			join(dir, 'node_modules', '.bin', 'vite'),
			[
				'build',
				`animations/${name}`,
				'--outDir',
				join(dir, 'out', name),
				'--config',
				join(ROOT, 'runtime', 'vite.config.mjs'),
				'--configLoader',
				'native',
				'--logLevel',
				'error',
			],
			{ cwd: work, encoding: 'utf8', env: { ...process.env, ANIM_PACKS_DIR: join(dir, 'no-packs') } },
		)
		const ok = r.status === 0
		if (!ok) failed.push(name)
		console.log(
			`      ${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `\n${(r.stderr || r.stdout).trim().split('\n').slice(0, 4).join('\n')}`}`,
		)
	}
	console.log(
		failed.length
			? `${failed.length} example(s) do not build : ${failed.join(', ')}`
			: `all ${names.length} examples build`,
	)
	process.exitCode = failed.length ? 1 : 0
} finally {
	rmSync(dir, { recursive: true, force: true })
}
