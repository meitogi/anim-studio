#!/usr/bin/env node
// Claude's command for packs (docs/features/packs/) :
//
//   node /opt/anim-studio/runtime/anim-pack.mjs list          the catalogue and what is installed
//   node /opt/anim-studio/runtime/anim-pack.mjs add <pack>    installs a pack into the store
//
// A pack is installed with npm, --ignore-scripts (no package code runs at
// install), into a dot folder of the store, then renamed into place with its
// record (pack.json) : a reader never sees half an install. A pack the toolkit
// already ships is not installed again.

import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { RECORD, STORE, folderSize, isBundled, loadCatalogue, readRecord } from './packs.mjs'

const mb = (bytes) => `${(bytes / 1e6).toFixed(1)} MB`

/**
 * Runs one command line ; returns the exit code. `say` prints a line, `npm` is the npm binary.
 * @param {string[]} args
 * @param {{ store?: string, catalogue?: Record<string, any>, manifest?: string, npm?: string,
 *   say?: (line: string) => void, now?: () => Date }} [options]
 */
export function run(
	args,
	{
		store = STORE,
		catalogue = loadCatalogue(),
		manifest,
		npm = process.env.ANIM_PACK_NPM || 'npm',
		say = (line) => console.log(line),
		now = () => new Date(),
	} = {},
) {
	const [verb, name] = args
	if (verb === 'list') {
		for (const n in catalogue) {
			const pack = catalogue[n]
			const record = readRecord(store, n)
			const state = isBundled(pack, manifest)
				? 'in the toolkit'
				: record
					? `installed, ${mb(record.size)}`
					: 'not installed'
			say(`${n.padEnd(15)} ${state.padEnd(22)} ${pack.for}`)
		}
		return 0
	}
	if (verb !== 'add' || !name) {
		say('usage : anim-pack.mjs list | add <pack>')
		return 2
	}
	const pack = Object.hasOwn(catalogue, name) ? catalogue[name] : null
	if (!pack) {
		say(`No pack "${name}". Packs : ${Object.keys(catalogue).join(', ')}.`)
		return 2
	}
	const pkgs = Object.keys(pack.packages)
	if (isBundled(pack, manifest)) {
		say(`${name} is in the toolkit (/node_modules) : nothing to install. Import ${pkgs.join(', ')} by bare name.`)
		return 0
	}
	const record = readRecord(store, name)
	if (record && JSON.stringify(record.packages) === JSON.stringify(pack.packages)) {
		say(`${name} is already installed (${mb(record.size)}).`)
		return 0
	}
	if (!existsSync(store)) {
		say(`The pack store ${store} is not there : this studio was started without its packs volume.`)
		return 1
	}
	const tmp = join(store, `.${name}-${process.pid}`)
	rmSync(tmp, { recursive: true, force: true })
	mkdirSync(tmp)
	writeFileSync(
		join(tmp, 'package.json'),
		JSON.stringify({ name: `anim-pack-${name}`, private: true, dependencies: pack.packages }, null, '\t'),
	)
	const r = spawnSync(
		npm,
		['install', '--ignore-scripts', '--no-audit', '--no-fund', '--no-update-notifier', '--loglevel=warn'],
		{
			cwd: tmp,
			stdio: 'inherit',
			// The container's root is read-only : npm's default cache (~/.npm) cannot be created there.
			env: { ...process.env, npm_config_cache: join(tmpdir(), 'anim-pack-npm-cache') },
		},
	)
	const missing = pkgs.filter((p) => !existsSync(join(tmp, 'node_modules', p, 'package.json')))
	if (r.status !== 0 || missing.length) {
		rmSync(tmp, { recursive: true, force: true })
		say(`Could not install ${name}${missing.length ? ` (missing : ${missing.join(', ')})` : ''}.`)
		return 1
	}
	const { size, files } = folderSize(tmp)
	const at = now().toISOString()
	writeFileSync(
		join(tmp, RECORD),
		JSON.stringify({ name, packages: pack.packages, installedAt: at, size, files, lastUse: at }, null, '\t'),
	)
	rmSync(join(store, name), { recursive: true, force: true })
	renameSync(tmp, join(store, name))
	say(`Installed ${name} : ${pkgs.map((p) => `${p}@${pack.packages[p]}`).join(', ')} (${mb(size)}).`)
	say(`Import by bare name (import … from '${pkgs[0]}') : the preview and the build check resolve it.`)
	return 0
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exitCode = run(process.argv.slice(2))
