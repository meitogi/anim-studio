#!/usr/bin/env node
// CI check : the app image is core's layers, unchanged, plus the app's. For
// every platform of core's image, the app image of the same platform must
// start with exactly core's layer digests — an app release that moved one
// would make every user download core again.
//
//   node scripts/core-layers.mjs <core ref> <app ref>     (refs in a registry : name@sha256:… or name:tag)
//   node scripts/core-layers.mjs --local <core image> <app image>   (local images, one platform : diff ids)

import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

/**
 * Compares two images' layer lists, per platform. Returns the problems (empty when core is kept).
 * @param {Record<string, string[]>} core  platform → layer digests
 * @param {Record<string, string[]>} app   platform → layer digests
 * @returns {string[]}
 */
export function compareLayers(core, app) {
	const problems = []
	for (const platform in core) {
		const c = core[platform]
		const a = app[platform]
		if (!a) {
			problems.push(`${platform} : no app image`)
			continue
		}
		for (let i = 0; i < c.length; i++) {
			if (a[i] !== c[i]) {
				problems.push(`${platform} : layer ${i + 1} of ${c.length} differs (${c[i]} → ${a[i] || 'missing'})`)
				break
			}
		}
		if (a.length <= c.length) problems.push(`${platform} : no app layer on top of core`)
	}
	if (!Object.keys(core).length) problems.push('core : no platform found')
	return problems
}

/** `docker buildx imagetools inspect --raw` → JSON. */
const raw = (ref) =>
	JSON.parse(execFileSync('docker', ['buildx', 'imagetools', 'inspect', '--raw', ref], { encoding: 'utf8' }))

/**
 * platform → layer digests of a registry image (an index or a single manifest).
 * @param {string} ref
 * @returns {Record<string, string[]>}
 */
export function registryLayers(ref) {
	const name = ref.replace(/[@:][^/]*$/, '')
	const top = raw(ref)
	const out = {}
	const manifests = top.manifests || [{ digest: null, platform: { os: 'linux', architecture: '?' } }]
	for (const m of manifests) {
		const p = m.platform || {}
		if (p.os === 'unknown') continue // build attestations
		const manifest = m.digest ? raw(`${name}@${m.digest}`) : top
		out[`${p.os}/${p.architecture}${p.variant ? `/${p.variant}` : ''}`] = manifest.layers.map((l) => l.digest)
	}
	return out
}

/**
 * { local : diff ids } of a local image.
 * @param {string} image
 * @returns {Record<string, string[]>}
 */
export function localLayers(image) {
	const ids = execFileSync('docker', ['image', 'inspect', image, '--format', '{{json .RootFS.Layers}}'], {
		encoding: 'utf8',
	})
	return { local: JSON.parse(ids) }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const args = process.argv.slice(2)
	const local = args[0] === '--local'
	const [coreRef, appRef] = local ? args.slice(1) : args
	if (!coreRef || !appRef) {
		console.error('usage : node scripts/core-layers.mjs [--local] <core> <app>')
		process.exit(2)
	}
	const read = local ? localLayers : registryLayers
	console.log(`[1/2] reading the layers of ${coreRef} and ${appRef}…`)
	const core = read(coreRef)
	const problems = compareLayers(core, read(appRef))
	for (const p of problems) console.log(`  ${p}`)
	console.log(
		problems.length
			? '[2/2] core changed in the app image : every user would download it again'
			: `[2/2] core's layers unchanged (${Object.keys(core).join(', ')})`,
	)
	process.exit(problems.length ? 1 : 0)
}
