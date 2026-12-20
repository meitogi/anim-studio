// The atlas (docs/atlas/) : every feature of docs/features/features.json on the studio's screen,
// a click opens its page in three levels.
//   node scripts/atlas.mjs [port]   serves it, read-only, on http://localhost:<port>/ (26304)
//   node scripts/atlas.mjs --build  writes docs/atlas/dist/atlas.html : one file, every script,
//                                   page, schema and icon inside, that opens from file://
//   node scripts/atlas.mjs --build --out <dir>
//                                   writes <dir>/index.html, the same one file : any static host
//                                   serves that folder (the Pages workflow uses it)
// The page's URLs are the repository's own paths, so the server serves the app's folder, limited
// to docs/, the studio's Markdown parser and GSAP.

import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { dirname, extname, join, normalize, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const PORT = 26304
const GSAP = '/node_modules/gsap/dist/gsap.min.js'
const TYPES = {
	'.html': 'text/html; charset=utf-8',
	'.js': 'text/javascript; charset=utf-8',
	'.css': 'text/css; charset=utf-8',
	'.json': 'application/json; charset=utf-8',
	'.md': 'text/markdown; charset=utf-8',
	'.excalidraw': 'application/json; charset=utf-8',
	'.png': 'image/png',
	'.svg': 'image/svg+xml',
}

/**
 * The GSAP the app depends on, where Node finds it (a worktree finds the main checkout's).
 */
const gsapFile = () => createRequire(join(ROOT, 'package.json')).resolve('gsap/dist/gsap.min.js')

/**
 * The file a URL path names in `app`, or null when it is outside what the atlas may read.
 * @param {string} app the app's folder
 * @param {string} path a URL path, « /docs/atlas/ »
 */
export function fileFor(app, path) {
	if (path === GSAP) return gsapFile()
	let rel
	try {
		rel = normalize(decodeURIComponent(path)).replace(/^\/+/, '')
	} catch {
		return null
	}
	if (rel.split('/').includes('..')) return null
	if (rel !== 'web/messages.js' && !rel.startsWith('docs/')) return null
	const file = join(app, rel)
	return existsSync(file) && statSync(file).isDirectory() ? join(file, 'index.html') : file
}

/**
 * The atlas's server : « / » goes to the atlas, the rest is read by fileFor().
 * @param {string} app the app's folder
 * @returns {import('node:http').Server} not yet listening
 */
export function server(app) {
	return createServer((req, res) => {
		const path = new URL(req.url, 'http://x').pathname
		if (path === '/') {
			res.writeHead(302, { location: '/docs/atlas/' })
			return res.end()
		}
		const file = fileFor(app, path)
		if (!file || !existsSync(file) || !statSync(file).isFile()) {
			res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' })
			return res.end('not found')
		}
		res.writeHead(200, {
			'content-type': TYPES[extname(file)] || 'application/octet-stream',
			'cache-control': 'no-store',
		})
		res.end(readFileSync(file))
	})
}

/**
 * What the atlas fetches, keyed by the URL it asks for (relative to docs/atlas/) : the map, every
 * feature's page, schema and data, every icon ; a picture as a data: URL.
 * @param {string} app the app's folder
 * @returns {Record<string, string>}
 */
export function assets(app) {
	const docs = join(app, 'docs/features')
	const out = { '../features/features.json': readFileSync(join(docs, 'features.json'), 'utf8') }
	for (const d of readdirSync(docs, { withFileTypes: true })) {
		if (!d.isDirectory()) continue
		for (const f of ['README.fr.md', 'DATA.md', 'schema.excalidraw']) {
			const p = join(docs, d.name, f)
			if (existsSync(p)) out[`../features/${d.name}/${f}`] = readFileSync(p, 'utf8')
		}
		const png = join(docs, d.name, 'schema.png')
		if (existsSync(png))
			out[`../features/${d.name}/schema.png`] = `data:image/png;base64,${readFileSync(png).toString('base64')}`
	}
	const icons = join(app, 'docs/atlas/icons')
	for (const f of readdirSync(icons)) if (f.endsWith('.svg')) out[`icons/${f}`] = readFileSync(join(icons, f), 'utf8')
	return out
}

/** A module's code for one classic script : its imports and `export` words removed. */
const unmodule = (code) => code.replace(/^import\b[^'"]*['"][^'"]*['"]\n?/gm, '').replace(/^export /gm, '')

/** `code` safe inside a `<script>` element. */
const scriptSafe = (code) => code.replace(/<\/(script)/gi, '<\\/$1')

/**
 * The atlas as one HTML file : the style, GSAP, the parser and the atlas's modules inlined, and
 * fetch() answered from `files` (assets()).
 * @param {string} app the app's folder
 * @param {Record<string, string>} files
 */
export function page(app, files) {
	/** A file of the app, as text. */
	const read = (path) => readFileSync(join(app, path), 'utf8')
	const shim = `window.ASSETS = ${JSON.stringify(files).replace(/</g, '\\u003c')}
window.assetUrl = (u) => window.ASSETS[u] ?? u
window.fetch = async (u) => {
	const v = window.ASSETS[String(u)]
	return v === undefined ? new Response('not found', { status: 404 }) : new Response(v, { status: 200 })
}`
	const code = `(async () => {
const { markdown } = (() => {
${unmodule(read('web/messages.js'))}
return { markdown }
})()
const { feature, levels } = (() => {
${unmodule(read('docs/atlas/render.js'))}
return { feature, levels }
})()
${unmodule(read('docs/atlas/atlas.js'))}
})()`
	const tags = {
		'<link rel="stylesheet" href="style.css" />': `<style>\n${read('docs/atlas/style.css')}</style>`,
		'<script src="../../node_modules/gsap/dist/gsap.min.js"></script>': `<script>${scriptSafe(readFileSync(gsapFile(), 'utf8'))}</script>\n<script>${scriptSafe(shim)}</script>`,
		'<script type="module" src="atlas.js"></script>': `<script>${scriptSafe(code)}</script>`,
	}
	let html = read('docs/atlas/index.html')
	for (const tag in tags) {
		if (!html.includes(tag)) throw new Error(`docs/atlas/index.html no longer holds ${tag}`)
		html = html.replace(tag, () => tags[tag])
	}
	return html
}

/**
 * Writes the one-file atlas, to `<dir>/index.html` when `dir` is given, else to docs/atlas/dist/atlas.html.
 * @param {string} [dir] the folder to export to, created when missing
 * @returns {string} the file written
 */
export function build(dir) {
	const out = dir ? join(resolve(dir), 'index.html') : join(ROOT, 'docs/atlas/dist/atlas.html')
	mkdirSync(dirname(out), { recursive: true })
	writeFileSync(out, page(ROOT, assets(ROOT)))
	return out
}

if (import.meta.main) {
	const arg = process.argv[2]
	if (arg === '--build') {
		const i = process.argv.indexOf('--out')
		if (i > 0 && !process.argv[i + 1])
			throw new Error('--out needs a folder : node scripts/atlas.mjs --build --out <dir>')
		const out = build(i > 0 ? process.argv[i + 1] : undefined)
		console.log(
			`${out} (${Math.round(statSync(out).size / 1024)} KB) : ${i > 0 ? 'serve its folder from any static host' : 'open it in a browser, file:// works'}`,
		)
	} else {
		const port = Number(arg || process.env.PORT || PORT)
		server(ROOT).listen(port, '127.0.0.1', () => console.log(`the atlas : http://localhost:${port}/ (Ctrl-C to stop)`))
	}
}
