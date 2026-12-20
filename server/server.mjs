// anim-studio server : the page, its /api, and the chat WebSocket.
// Runs in the `app` container, reachable only through the gateway.

import http from 'node:http'
import {
	readFileSync,
	readdirSync,
	statSync,
	existsSync,
	writeFileSync,
	mkdirSync,
	accessSync,
	constants,
	cpSync,
	rmSync,
	realpathSync,
	lstatSync,
} from 'node:fs'
import { rm } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { basename, dirname, join, extname, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { WebSocketServer } from 'ws'
import { query, listSessions, getSessionMessages, getSessionInfo } from '@anthropic-ai/claude-agent-sdk'
import { hostAllowed, originAllowed } from './origin.mjs'
import { createTokenStore } from './token.mjs'
import { createChat } from './chat.mjs'
import { listPlans } from './plans.mjs'
import { createFiles } from './files.mjs'
import { createProjects } from './projects.mjs'
import { createSessions, railSessions } from './sessions.mjs'
import { createTerminal } from './terminal.mjs'
import { handleGallery, pageCsp } from './gallery.mjs'
import { startPreviewProcess } from './preview.mjs'
import { deliverExamples } from './examples.mjs'
import { handleParams } from './params.mjs'
import { handlePagesList } from './pages.mjs'
import { PAGE_HEADER, pageRefusal } from './page-guard.mjs'
import { createSkills, NEW_DIR } from './skills.mjs'
import { createPacks, fixedParts } from './packs.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const WEB = join(ROOT, 'web')
const WORK = process.env.WORK_DIR || '/work'
const VERSION = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version
// anim-studio core's version : the launcher (core/launch.mjs) names its folder ; in the repo, core/ beside the app.
const CORE_VERSION = (() => {
	try {
		return readFileSync(join(process.env.ANIM_STUDIO_CORE_DIR || join(ROOT, 'core'), 'VERSION'), 'utf8').trim() || null
	} catch {
		return null
	}
})()
const PAGE_PORT = 26300
const PREVIEW_PORT = 26301

const TYPES = {
	'.html': 'text/html; charset=utf-8',
	'.js': 'text/javascript; charset=utf-8',
	'.css': 'text/css; charset=utf-8',
	'.svg': 'image/svg+xml',
}
const PAGE_HEADERS = {
	'content-security-policy':
		"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' https://api.github.com; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
	'x-content-type-options': 'nosniff',
	'referrer-policy': 'no-referrer',
	'cache-control': 'no-store',
}

// The page's files, read once ; nothing else under web/ is ever served.
const FILES = {}
for (const name of readdirSync(WEB)) FILES[`/${name}`] = name
FILES['/'] = 'index.html'
// The page's own places (web/router.js) : each is the page, which restores it.
const PLACES =
	/^\/(?:galerie|pages|skills|terminal|videos(?:\/[^/]+)?|(?:animation|page|session)\/[^/]+|(?:fichiers|editeur)(?:\/.*)?|animation)\/?$/

// ── /work bootstrap ─────────────────────────────────────────────────────

// The toolkit installed in the image : /node_modules, an ancestor of /work.
const TOOLKIT = process.env.TOOLKIT_DIR || '/node_modules'
// The runtimes the preview serves (gallery.mjs) : read-only, outside /work.
const RUNTIME = join(ROOT, 'runtime')
// Top-level template entries not copied file by file : the toolkit's
// manifest (installed in the image), the examples and the sample animation,
// which examples.mjs delivers once.
const NOT_COPIED = { toolkit: true, examples: true, animations: true }

/** The sha256 of `buf`, in hex. */
const sha256 = (buf) => createHash('sha256').update(buf).digest('hex')

/**
 * Copies `src` to `dest` unless the person changed `dest` since anim-studio wrote it (`stamp[rel]`, its hash) ;
 * theirs stays, and `aside` keeps the template's newer version beside it. A file they deleted stays deleted.
 */
function copyTracked(src, dest, rel, stamp, aside) {
	const want = readFileSync(src)
	const wantHash = sha256(want)
	let have = null
	try {
		have = readFileSync(dest)
	} catch {
		if (stamp[rel]) return false
	}
	// An empty file counts as absent : Claude Code's sandbox leaves 0-byte stubs (package.json & co).
	if (have?.length) {
		const haveHash = sha256(have)
		if (haveHash === wantHash) {
			stamp[rel] = wantHash
			aside.drop(rel)
			return false
		}
		if (stamp[rel] !== haveHash) {
			if (wantHash !== stamp[rel]) aside.offer(rel, want, wantHash)
			else aside.drop(rel)
			return false
		}
	}
	mkdirSync(dirname(dest), { recursive: true })
	writeFileSync(dest, want)
	stamp[rel] = wantHash
	aside.drop(rel)
	return true
}

/**
 * The real path of /work's `rel` for anim-studio's own files (new/) : its
 * folder (made when `make`) really inside /work, the file not a link ; null
 * when it cannot be.
 */
function ownTarget(work, rel, make) {
	try {
		const top = realpathSync(work)
		const lexical = join(top, rel)
		if (make) {
			// The nearest folder that exists is checked before any is made under it.
			let up = dirname(lexical)
			while (!existsSync(up)) up = dirname(up)
			if (!(realpathSync(up) + sep).startsWith(top + sep)) return null
			mkdirSync(dirname(lexical), { recursive: true })
		}
		const dir = realpathSync(dirname(lexical))
		if (!dir.startsWith(top + sep)) return null
		const target = join(dir, basename(lexical))
		return lstatSync(target, { throwIfNoEntry: false })?.isSymbolicLink() ? null : target
	} catch {
		return null
	}
}

/**
 * The template versions kept beside the files the person changed :
 * /work/.anim-studio/new/<rel>, unless `ignored[rel]` is that version's hash
 * (« Ignorer » in the Skills tab). `offered` : the ones written this boot.
 */
function asideVersions(work, ignored) {
	const offered = []
	return {
		offered,
		offer(rel, want, hash) {
			if (ignored[rel] === hash) return
			const target = ownTarget(work, `${NEW_DIR}/${rel}`, true)
			if (!target || hashOf(target) === hash) return
			writeFileSync(target, want)
			offered.push(rel)
		},
		drop(rel) {
			const target = ownTarget(work, `${NEW_DIR}/${rel}`, false)
			if (target) rmSync(target, { force: true })
		},
	}
}

/** The hash of `path`'s content, null when it cannot be read. */
function hashOf(path) {
	try {
		return sha256(readFileSync(path))
	} catch {
		return null
	}
}

/** Top-level package names of a node_modules (scoped ones as `@scope/name`), dot entries left out. */
function packagesIn(dir) {
	const out = []
	for (const name of readdirSync(dir)) {
		if (name[0] === '.') continue
		if (name[0] !== '@') out.push(name)
		else for (const sub of readdirSync(join(dir, name))) out.push(`${name}/${sub}`)
	}
	return out
}

/**
 * Takes out of /work what earlier images put at its top — the guide, the
 * toolkit's lockfile and its node_modules copy, the two runtimes — when it
 * is exactly what anim-studio wrote there : a file whose hash is the stamp's
 * (or, for a runtime, the shipped one's), a node_modules holding the copy's
 * marker and only the toolkit's packages. Anything else stays, logged. Returns
 * the entries removed ; the image serves or installs each of them elsewhere.
 */
export function clearOldPlumbing({ work, stamp, runtime = RUNTIME, toolkit = TOOLKIT, log }) {
	const moved = []
	const kept = []
	/** Removes `rel` from /work and from the stamps. */
	const drop = (rel) => {
		rmSync(join(work, rel), { recursive: true, force: true })
		delete stamp[rel]
		moved.push(rel)
	}
	// package.json is a template file now (a small one) : copyTracked replaced the toolkit's.
	for (const rel of ['CLAUDE.md', 'package-lock.json']) {
		const have = hashOf(join(work, rel))
		if (have === null || !stamp[rel]) continue
		if (have === stamp[rel]) drop(rel)
		else kept.push(rel)
	}
	for (const rel of ['anim-runtime.js', 'pages-runtime.js']) {
		const have = hashOf(join(work, rel))
		if (have === null) continue
		if (have === hashOf(join(runtime, rel))) drop(rel)
		else kept.push(rel)
	}
	const modules = join(work, 'node_modules')
	if (existsSync(join(modules, '.anim-studio-toolkit'))) {
		let foreign = []
		try {
			const shipped = {}
			for (const name of packagesIn(toolkit)) shipped[name] = true
			for (const name of packagesIn(modules)) if (!shipped[name]) foreign.push(name)
		} catch (e) {
			foreign = [`(${e.code || e.message})`]
		}
		if (foreign.length)
			kept.push(`node_modules (${foreign.slice(0, 5).join(', ')}${foreign.length > 5 ? '…' : ''} not from the toolkit)`)
		else {
			// Thousands of files on a Windows bind mount : in the background, the server starts meanwhile.
			moved.push('node_modules')
			rm(modules, { recursive: true, force: true }).then(
				() => log(`bootstrap : the old toolkit copy ${modules} is removed`),
				(e) => log(`bootstrap : ${modules} not fully removed (${e.message})`),
			)
		}
	}
	if (moved.length)
		log(
			`bootstrap : removed from ${work} what earlier versions put there (${moved.join(', ')}) — the image now holds them`,
		)
	if (kept.length) log(`bootstrap : left in ${work}, changed since anim-studio wrote it : ${kept.join(', ')}`)
	return moved
}

/**
 * Fills /work from the image's template/ (.claude/CLAUDE.md, the skills, a small package.json) file by file,
 * takes out what earlier images put at its top, and delivers the sample animation and the showcase once each.
 */
export function bootstrapWork({
	work = WORK,
	template = join(ROOT, 'template'),
	claude = process.env.CLAUDE_CONFIG_DIR,
	runtime = RUNTIME,
	toolkit = TOOLKIT,
	log = console.log,
} = {}) {
	try {
		accessSync(work, constants.W_OK)
	} catch {
		console.error(
			`${work} is not writable by uid ${process.getuid()} : create ./work next to compose.yaml before \`docker compose up\`.`,
		)
		return { files: [], moved: [] }
	}
	const stampPath = join(work, '.anim-studio', 'stamp.json')
	let data = {}
	try {
		data = JSON.parse(readFileSync(stampPath, 'utf8'))
	} catch {}
	const stamp = data.files || {}
	const aside = asideVersions(work, data.ignored || {})
	const files = []
	// package.json : Claude Code's sandbox leaves an empty one at each session start ; Node and Vite then
	// refuse every bare import under /work, so a valid one has to be there.
	for (const rel of readdirSync(template, { recursive: true })) {
		if (NOT_COPIED[rel.split('/')[0]] || !statSync(join(template, rel)).isFile()) continue
		if (copyTracked(join(template, rel), join(work, rel), rel, stamp, aside)) files.push(rel)
	}
	const moved = clearOldPlumbing({ work, stamp, runtime, toolkit, log })
	if (files.length || moved.length) {
		mkdirSync(dirname(stampPath), { recursive: true })
		writeFileSync(stampPath, JSON.stringify({ ...data, files: stamp }, null, '\t'))
	}
	if (files.length) log(`bootstrap : ${files.length} file(s) written in ${work} (${files.join(', ')})`)
	const { offered } = aside
	if (offered.length)
		log(
			`bootstrap : a new version of ${offered.length} file(s) you changed waits in ${NEW_DIR}/ (${offered.join(', ')})`,
		)
	deliverExamples({ work, template, claude, log })
	return { files, moved }
}

// ── Claude's home ───────────────────────────────────────────────────────

/** What a fresh claude/CLAUDE.md says : the person's own instructions, read in every session. */
export const PERSONAL_CLAUDE_MD = `# Mes consignes pour Claude

Claude lit ce fichier au début de chaque session, dans tous les projets.
Écris ici ce qui vaut pour tout ton travail : ta langue, ton ton, tes
couleurs, tes polices, ta façon de citer les sources.
`

/**
 * Claude's home (/home/node/.claude, the install folder's claude/) : copies
 * the old named volume (mounted read-only at `legacy`) once, when
 * claude/projects is absent ; creates memory/ and the person's CLAUDE.md
 * when absent.
 */
export function prepareClaudeHome({
	dir = process.env.CLAUDE_CONFIG_DIR,
	legacy = process.env.CLAUDE_LEGACY_DIR || '/home/node/.claude-legacy',
	log = console.log,
} = {}) {
	if (!dir) return
	try {
		accessSync(dir, constants.W_OK)
	} catch {
		console.error(
			`${dir} is not writable by uid ${process.getuid()} : create ./claude next to compose.yaml before \`docker compose up\`.`,
		)
		return
	}
	let old = []
	try {
		old = readdirSync(legacy)
	} catch {}
	if (old.length && !existsSync(join(dir, 'projects'))) {
		cpSync(legacy, dir, { recursive: true, force: false, errorOnExist: false, verbatimSymlinks: true })
		log(`bootstrap : Claude's home copied from the old volume into ${dir} (${old.length} entries)`)
	}
	mkdirSync(join(dir, 'memory'), { recursive: true })
	try {
		writeFileSync(join(dir, 'CLAUDE.md'), PERSONAL_CLAUDE_MD, { flag: 'wx' })
	} catch {}
}

// ── HTTP ────────────────────────────────────────────────────────────────

/** The request body as text, refused over `limit` characters. */
function readBody(req, limit) {
	return new Promise((resolve, reject) => {
		let body = ''
		req.setEncoding('utf8')
		req.on('data', (chunk) => {
			body += chunk
			if (body.length > limit) {
				reject(new Error('too large'))
				req.destroy()
			}
		})
		req.on('end', () => resolve(body))
		req.on('error', reject)
	})
}

/** A JSON answer. */
function json(res, status, body) {
	res.writeHead(status, { ...PAGE_HEADERS, 'content-type': 'application/json' })
	res.end(JSON.stringify(body))
}

// ── /api/libraries : the toolkit as installed, for Aide › Bibliothèques ──

/** A package's web page, from its homepage or repository field ; '' when none is a web address. */
function webPage(pkg) {
	const repo = pkg.repository
	let url = typeof pkg.homepage === 'string' ? pkg.homepage : typeof repo === 'string' ? repo : repo?.url || ''
	url = url
		.replace(/^git\+/, '')
		.replace(/^(?:git|ssh):\/\/(?:git@)?/, 'https://')
		.replace(/\.git$/, '')
		.replace(/^git@([^:/]+):/, 'https://$1/')
		.replace(/^github:/, 'https://github.com/')
	if (/^[\w.-]+\/[\w.-]+$/.test(url)) url = `https://github.com/${url}`
	return /^https?:\/\//.test(url) ? url : ''
}

// The order Aide shows them in : the engines an animator reaches for first,
// then the rest by name, then icon sets, then fonts (one line each, many).
const FIRST = ['three', 'gsap', 'pixi.js', 'lottie-web', 'd3']
const ICON_SETS = { '@tabler/icons': true, 'lucide-static': true, 'simple-icons': true }
/** Where `name` comes in Aide's list (see FIRST). */
function libraryRank(name) {
	const i = FIRST.indexOf(name)
	if (i >= 0) return i
	if (name.startsWith('@fontsource/')) return FIRST.length + 2
	return FIRST.length + (ICON_SETS[name] ? 1 : 0)
}

/** Each toolkit dependency with the version, licence and web page of the package installed, in Aide's order. */
export function listLibraries({
	manifest = join(ROOT, 'template', 'toolkit', 'package.json'),
	modules = TOOLKIT,
} = {}) {
	const deps = JSON.parse(readFileSync(manifest, 'utf8')).dependencies || {}
	const list = []
	for (const name in deps) {
		let pkg = {}
		try {
			pkg = JSON.parse(readFileSync(join(modules, name, 'package.json'), 'utf8'))
		} catch {}
		const license = typeof pkg.license === 'string' ? pkg.license : pkg.license?.type || ''
		list.push({ name, version: pkg.version || '', license, homepage: webPage(pkg) })
	}
	return list.sort(
		(a, b) => libraryRank(a.name) - libraryRank(b.name) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0),
	)
}

/**
 * The studio's HTTP server : the page, its /api routes (a page's calls through page-guard.mjs) and the chat socket.
 */
export function createServer({
	tokens,
	chat,
	sessions,
	deletion = null,
	work = WORK,
	dir = process.env.ANIM_STUDIO_DIR || null,
	core = CORE_VERSION,
	fallback = process.env.ANIM_STUDIO_FALLBACK || null,
	libraries = listLibraries,
	files = createFiles({ work }),
	skills = createSkills({ work, template: join(ROOT, 'template') }),
	projects = createProjects({ work }),
	packs = createPacks({ work }),
	terminal = createTerminal({ getToken: tokens.get, version: VERSION, cwd: WORK, running: (id) => chat.running(id) }),
}) {
	let libs = null
	const server = http.createServer(async (req, res) => {
		const path = (req.url || '/').split('?')[0]
		// A page's call, relayed by the studio (web/page-bridge.js) : page-guard.mjs decides.
		if (req.headers[PAGE_HEADER] !== undefined && path.startsWith('/api/')) {
			const refusal = await pageRefusal(req, path, work).catch(() => 'Refusé.')
			if (refusal) {
				res.shouldKeepAlive = false
				return json(res, 403, { error: 'page-refused', message: refusal })
			}
		}
		if (handleGallery(req, res, path)) return
		if (handleParams(req, res, path)) return
		if (handlePagesList(req, res, path)) return
		if (path.startsWith('/api/')) {
			const unsafe = req.method !== 'GET' && req.method !== 'HEAD'
			if (!originAllowed(req, { unsafe })) return json(res, 403, { error: 'origin refused' })
			try {
				// dir : the host folder the install script chose (compose passes it from .env), shown in Aide ; never a path here.
				if (path === '/api/info' && req.method === 'GET')
					return json(res, 200, { version: VERSION, core, fallback, dir })
				if (path === '/api/token' && req.method === 'GET') return json(res, 200, tokens.status())
				if (path === '/api/token' && req.method === 'POST') {
					if (!(req.headers['content-type'] || '').startsWith('application/json'))
						return json(res, 415, { error: 'json only' })
					const { token } = JSON.parse(await readBody(req, 8192))
					if (typeof token !== 'string' || !/^[\x21-\x7e]{20,4000}$/.test(token.trim())) {
						return json(res, 400, { error: 'invalid token format' })
					}
					const status = tokens.set(token.trim())
					chat.tokenChanged()
					return json(res, 200, await status)
				}
				if (path === '/api/sessions' && req.method === 'GET') return json(res, 200, await sessions())
				if (deletion?.handle(req, res, path)) return
				if (path === '/api/plans' && req.method === 'GET') return json(res, 200, listPlans(WORK))
				if (path === '/api/libraries' && req.method === 'GET') return json(res, 200, (libs ??= libraries()))
				if (files(req, res, path)) return
				if (skills(req, res, path)) return
				if (projects.handle(req, res, path)) return
				if (packs.handle(req, res, path)) return
			} catch (e) {
				return json(res, 400, { error: 'bad request' })
			}
			return json(res, 404, { error: 'not found' })
		}
		// Static : Host check only (DNS rebinding) ; no Origin on navigation.
		if (!hostAllowed(req)) return json(res, 403, { error: 'host refused' })
		if (terminal.serve(req, res, path)) return
		const file = FILES[path] || (PLACES.test(path) ? 'index.html' : undefined)
		if (!file || req.method !== 'GET') return json(res, 404, { error: 'not found' })
		res.writeHead(200, {
			...PAGE_HEADERS,
			'content-security-policy': pageCsp(PAGE_HEADERS['content-security-policy'], req.headers.host),
			'content-type': TYPES[extname(file)] || 'application/octet-stream',
		})
		res.end(readFileSync(join(WEB, file)))
	})

	const wss = new WebSocketServer({ noServer: true, maxPayload: 1 << 20 })
	server.on('upgrade', (req, socket, head) => {
		if (terminal.upgrade(req, socket, head)) return
		if (req.url !== '/ws' || !originAllowed(req, { unsafe: true })) {
			socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n')
			return
		}
		wss.handleUpgrade(req, socket, head, (ws) => {
			chat.attach(ws)
			ws.on('message', (data) => {
				let msg
				try {
					msg = JSON.parse(String(data))
				} catch {
					return
				}
				chat.handle(ws, msg).catch((e) => console.error(`chat: ${e.message}`))
			})
			ws.on('close', () => chat.detach(ws))
		})
	})
	return server
}

/**
 * Interactive `claude` (the Terminal tab, or `docker exec … claude` when the
 * page is broken) stops at first-run screens : the theme picker, then « do you
 * trust /work ? ». Both are answered once in its config file, keeping
 * whatever is already there (a theme picked later wins).
 */
export function prepareClaudeConfig({ dir = process.env.CLAUDE_CONFIG_DIR, work = WORK, log = console.log } = {}) {
	if (!dir) return
	const file = join(dir, '.claude.json')
	let config = {}
	if (existsSync(file)) {
		try {
			config = JSON.parse(readFileSync(file, 'utf8'))
		} catch {
			log(`bootstrap : ${file} is not JSON ; left as is`)
			return
		}
	}
	const projects = config.projects || (config.projects = {})
	const project = projects[work] || (projects[work] = {})
	if (config.hasCompletedOnboarding && config.theme && project.hasTrustDialogAccepted) return
	config.hasCompletedOnboarding = true
	if (!config.theme) config.theme = 'dark'
	project.hasTrustDialogAccepted = true
	mkdirSync(dir, { recursive: true })
	writeFileSync(file, JSON.stringify(config, null, 2))
	log(`bootstrap : first-run screens of interactive claude answered in ${file}`)
}

// ── main ────────────────────────────────────────────────────────────────

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	prepareClaudeHome()
	prepareClaudeConfig()
	bootstrapWork()
	const tokens = createTokenStore()
	// A session moved to another project : the chat reloads its CLAUDE.md.
	const projects = createProjects({
		work: WORK,
		onSessionMoved: (id, nom) => chat.sessionMoved(id, nom),
		deleteSessions: (ids) => deletion.remove(ids),
	})
	const chat = createChat({
		query,
		getSessionMessages,
		getSessionInfo,
		getToken: tokens.get,
		version: VERSION,
		cwd: WORK,
		projects,
	})
	/** The rail's sessions : Claude's own list, the delivered examples marked. */
	const sessions = async () => {
		const list = await listSessions({ dir: WORK }).catch(() => [])
		let delivered = {}
		try {
			delivered = JSON.parse(readFileSync(join(WORK, '.anim-studio', 'delivered.json'), 'utf8')).delivered || {}
		} catch {}
		return railSessions({ list, claudeDir: process.env.CLAUDE_CONFIG_DIR, delivered })
	}
	const deletion = createSessions({ chat, projects })
	// Stockage's « Livré avec le studio » : sizes measured once, from now, so the first look finds them ready.
	const coreDir = process.env.ANIM_STUDIO_CORE_DIR || join(ROOT, 'core')
	const packs = createPacks({
		work: WORK,
		fixed: fixedParts({ root: ROOT, version: VERSION, coreDir, toolkit: TOOLKIT }),
	})
	packs.fixedSizes()
	createServer({ tokens, chat, sessions, deletion, projects, packs }).listen(PAGE_PORT, () =>
		console.log(`anim-studio ${VERSION} on :${PAGE_PORT}`),
	)
	// The preview's Vite runs what Claude writes in /work : in its own sandboxed process, which never sees the token.
	const preview = startPreviewProcess({
		work: WORK,
		port: PREVIEW_PORT,
		toolkit: TOOLKIT,
		onPackUse: packs.used,
		hide: [
			process.env.CLAUDE_CONFIG_DIR || '/home/node/.claude',
			process.env.CLAUDE_LEGACY_DIR || '/home/node/.claude-legacy',
		],
	})
	process.on('SIGTERM', () => {
		preview.stop()
		process.exit(0)
	})
}
