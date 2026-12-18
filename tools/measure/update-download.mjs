// What an update downloads : reads the published images' manifests from ghcr.io (a few KB each,
// no image is pulled) and prints, per release and per architecture, each layer with its compressed
// size — what `docker compose pull` transfers — and which layers a user moving from the previous
// release already has.
//
//   node tools/measure/update-download.mjs                 the app image, every release
//   node tools/measure/update-download.mjs --json out.json also write the raw numbers
//   node tools/measure/update-download.mjs --repo meitogi/anim-studio-gateway
//
// Anonymous : the packages are public. Node 24+, no dependency.

import { writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const REGISTRY = 'https://ghcr.io'
const ACCEPT = [
	'application/vnd.oci.image.index.v1+json',
	'application/vnd.docker.distribution.manifest.list.v2+json',
	'application/vnd.oci.image.manifest.v1+json',
	'application/vnd.docker.distribution.manifest.v2+json',
].join(',')

const args = process.argv.slice(2)
const flag = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback)
const repo = flag('--repo', 'meitogi/anim-studio')
const jsonOut = flag('--json', null)

/** A pull token for `repo` ; ghcr.io gives one to anybody for a public package. */
async function pullToken() {
	const res = await fetch(`${REGISTRY}/token?scope=repository:${repo}:pull`)
	if (!res.ok) throw new Error(`token : HTTP ${res.status}`)
	return (await res.json()).token
}

/** GET a registry path as JSON. */
async function get(token, path) {
	const res = await fetch(`${REGISTRY}/v2/${repo}/${path}`, {
		headers: { Authorization: `Bearer ${token}`, Accept: ACCEPT },
	})
	if (!res.ok) throw new Error(`${path} : HTTP ${res.status}`)
	return res.json()
}

/** 'x.y.z' tags in release order ; any other tag (latest, sha-…) is dropped. */
export function releases(tags) {
	const key = (t) => t.split('.').map(Number)
	return tags
		.filter((t) => /^\d+\.\d+\.\d+$/.test(t))
		.sort((a, b) => {
			const x = key(a)
			const y = key(b)
			return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]
		})
}

/**
 * The layers of one platform image : digest, compressed size, and the Dockerfile step that made
 * it (the config's history, minus the steps that add no layer).
 */
async function layersOf(token, digest) {
	const manifest = await get(token, `manifests/${digest}`)
	const config = await get(token, `blobs/${manifest.config.digest}`)
	const steps = config.history.filter((h) => !h.empty_layer)
	return manifest.layers.map((layer, i) => ({
		digest: layer.digest,
		size: layer.size,
		created: steps[i] ? steps[i].created : '',
		step: steps[i] ? steps[i].created_by.replace(/\s+/g, ' ').replace(/^\/bin\/sh -c /, '') : '',
	}))
}

const mb = (bytes) => (bytes / 1e6).toFixed(1).padStart(7)

/**
 * Marks each layer `kept` when `had` (digest → true, the previous release) holds it.
 * Returns the image's compressed bytes and the bytes an update downloads.
 */
export function compare(layers, had) {
	let total = 0
	let fresh = 0
	for (const layer of layers) {
		layer.kept = Boolean(had[layer.digest])
		total += layer.size
		if (!layer.kept) fresh += layer.size
	}
	return { total, fresh }
}

/** Reads every release of `repo` and prints its layers. */
async function main() {
	const token = await pullToken()
	const tags = releases((await get(token, 'tags/list')).tags)
	const out = { repo, measured: new Date().toISOString(), releases: {} }
	const previous = {}
	for (const tag of tags) {
		const index = await get(token, `manifests/${tag}`)
		out.releases[tag] = {}
		for (const entry of index.manifests) {
			const arch = entry.platform.architecture
			if (arch === 'unknown') continue
			const layers = await layersOf(token, entry.digest)
			const first = !previous[arch]
			const { total, fresh } = compare(layers, previous[arch] || {})
			console.log(`\n${repo}:${tag} ${arch}${first ? ' (first release measured : everything is new)' : ''}`)
			for (const layer of layers) {
				const id = layer.digest.slice(7, 19)
				console.log(`${mb(layer.size)} MB  ${layer.kept ? 'kept' : 'NEW '}  ${id}  ${layer.step.slice(0, 90)}`)
			}
			const update = mb(fresh).trim()
			console.log(`${mb(total)} MB  image, compressed — an update from the previous release downloads ${update} MB`)
			out.releases[tag][arch] = { total, fresh, layers }
			previous[arch] = {}
			for (const layer of layers) previous[arch][layer.digest] = true
		}
	}
	if (jsonOut) writeFileSync(jsonOut, `${JSON.stringify(out, null, '\t')}\n`)
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) await main()
