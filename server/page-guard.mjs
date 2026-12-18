// What a page (a mini-app Claude made) may not do through the studio.
//
// The studio's page relays a page's calls to /api (web/page-bridge.js) and
// marks each one with `X-Anim-Page: <name>`. Such a request is refused when it
// touches the token, or writes / deletes / uploads where Claude's own Edit is
// denied by the image's managed settings (Dockerfile) : a page is code Claude
// wrote, so it must not hand Claude back what the denies took away (a file
// there runs outside the sandbox, where the token is readable).
//
// Reads stay open : they are what the person sees in Fichiers (Claude's home
// included). Any write route not listed here is refused to a page, so a new
// route starts closed ; any write into Claude's home (root=claude) too.

import { realpath } from 'node:fs/promises'
import { join, posix, resolve } from 'node:path'

/**
 * The managed denies' paths, as globs on absolute paths : every path the
 * Dockerfile denies is in here (a test checks it). Claude's home is covered
 * whole — wider than Claude's own denies, which leave its memory/ open.
 */
export const PROTECTED = [
	'/work/.claude/settings*.json',
	'/work/.claude/agents/**',
	'/work/.mcp.json',
	'/home/node/.claude/**',
]

/**
 * Of those, the ones that decide what `claude` itself runs : its settings, its
 * agents, its MCP servers, its commands and its plugins, in /work and in
 * Claude's home. `claude` loads them (`settingSources: ['user', 'project',
 * 'local']`, `CLAUDE_CONFIG_DIR`) in a process holding the token, outside the
 * sandbox — so **nobody** writes them through the studio, page or person
 * (server/files.mjs). Left out of this list, and still the person's to edit :
 * what only Claude reads as text (`CLAUDE.md`, its memory) and the skills,
 * which the Skills tab owns and whose own hooks the image ignores
 * (`allowManagedHooksOnly`). `/work/.git/**` is in : `git` reads runnable
 * settings from it (`core.pager`, `core.fsmonitor`, its hooks) and `claude`
 * runs `git` itself. Claude's home is covered wider still, by
 * `server/files.mjs` : there the studio writes only the person's guide and
 * Claude's memory. The paths the image's managed settings also deny to
 * Claude's own Edit are checked against the Dockerfile by a test ; the others
 * (the `/work/.claude` folders Claude Code reads and the image does not name,
 * and `/work/.git`) are the studio's own refusals, listed in that test.
 */
export const RUNS_CODE = [
	'/work/.claude/settings*.json',
	'/work/.claude/agents/**',
	'/work/.claude/commands/**',
	'/work/.claude/hooks/**',
	'/work/.claude/plugins/**',
	'/work/.claude/rules/**',
	'/work/.claude/output-styles/**',
	'/work/.claude/workflows/**',
	'/work/.mcp.json',
	'/work/.git/**',
	'/home/node/.claude/settings.json',
	'/home/node/.claude/settings.local.json',
	'/home/node/.claude/remote-settings.json',
	'/home/node/.claude/.claude.json',
	'/home/node/.claude/.config.json',
	'/home/node/.claude/.credentials.json',
	'/home/node/.claude/agents/**',
	'/home/node/.claude/commands/**',
	'/home/node/.claude/hooks/**',
	'/home/node/.claude/skills/**',
	'/home/node/.claude/rules/**',
	'/home/node/.claude/output-styles/**',
	'/home/node/.claude/plugins/**',
	'/home/node/.claude/cowork_plugins/**',
	'/home/node/.claude/workflows/**',
	'/home/node/.claude/dev-mods/**',
]

export const PAGE_HEADER = 'x-anim-page'

/**
 * One path segment as a case-insensitive file system with Windows rules sees
 * it (a /work bind-mounted from Windows) : lower case, no trailing dots or
 * spaces, no `:stream` suffix.
 */
const fold = (segment) =>
	segment
		.toLowerCase()
		.split(':')[0]
		.replace(/[. ]+$/, '')

const segments = (path) => path.split('/').filter(Boolean).map(fold)

const globSegment = (pattern) =>
	new RegExp(
		`^${pattern
			.split('*')
			.map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
			.join('[^/]*')}$`,
	)
const rulesOf = (list) => list.map((p) => segments(p).map((s) => (s === '**' ? s : globSegment(s))))
const RULES = rulesOf(PROTECTED)
const RUNS_CODE_RULES = rulesOf(RUNS_CODE)

/** True when the absolute `path` matches one of `rules`, or holds a path that does. */
function matches(rules, path) {
	const parts = segments(path)
	const n = parts.length
	for (const rule of rules) {
		let i = 0
		for (; i < rule.length && i < n; i++) {
			if (rule[i] === '**') return true
			if (!rule[i].test(parts[i])) break
		}
		// Every segment of `path` matched : it is the rule's path, or one of its folders.
		if (i === n) return true
	}
	return false
}

/**
 * True when the absolute `path` is protected, or holds a protected path
 * (deleting /work/.claude would take its settings with it).
 */
export function isProtected(path) {
	return matches(RULES, path)
}

/** True when the absolute `path` is one of the files that decide what `claude` runs, or holds one. */
export function runsCode(path) {
	return matches(RUNS_CODE_RULES, path)
}

/** `rel` (relative to `work`) resolved through the links that exist, then given back under `label` (`/work` by default). */
async function realTarget(work, rel, label = '/work') {
	const base = await realpath(work).catch(() => resolve(work))
	const lexical = resolve(base, rel)
	let existing = lexical
	const rest = []
	for (;;) {
		try {
			existing = await realpath(existing)
			break
		} catch {
			const up = posix.dirname(existing)
			if (up === existing) break
			rest.unshift(posix.basename(existing))
			existing = up
		}
	}
	const real = join(existing, ...rest)
	const asWork = (p) => (p === base ? label : p.startsWith(`${base}/`) ? `${label}/${p.slice(base.length + 1)}` : p)
	return [asWork(lexical), asWork(real)]
}

const decode = (s) => {
	try {
		return decodeURIComponent(s)
	} catch {
		return null
	}
}

/** The /work-relative path a page's write request would change, or null for a route pages may not write through. */
function writeTarget(req, path) {
	const url = new URL(req.url || '/', 'http://x')
	const q = url.searchParams
	const key = `${req.method} ${path}`
	if (key === 'POST /api/files/upload') return `${q.get('dir') ?? ''}/${q.get('name') ?? ''}`
	if (key === 'DELETE /api/files') return q.get('path') ?? ''
	if (key === 'PUT /api/files/text') return q.get('path') ?? ''
	// Projects : their project.json (a create writes under projects/ too).
	if (key === 'POST /api/projects') return 'projects/project.json'
	const p = /^\/api\/projects\/([^/]+)(?:\/(sessions|animations|pages|plans)\/[^/]+)?$/.exec(path)
	if (p && (req.method === 'PATCH' || req.method === 'DELETE' || (req.method === 'PUT' && p[2]))) {
		return decode(p[1]) === null ? null : `projects/${decode(p[1])}/project.json`
	}
	let m = /^\/api\/animations\/([^/]+)\/params$/.exec(path)
	if (m && req.method === 'PUT') return decode(m[1]) === null ? null : `animations/${decode(m[1])}/params.json`
	m = /^\/api\/exports\/([^/]+)$/.exec(path)
	if (m && req.method === 'POST') return decode(m[1]) === null ? null : `exports/${decode(m[1])}`
	return null
}

/**
 * The file deciding what `claude` runs that a write request would change, ''
 * when it changes none, or null when its path cannot be read. `base` is the
 * tree the request writes in and `label` that tree's path in the container
 * (`/work`, or Claude's home for `?root=claude`) : the rules are written on
 * container paths, so a test's temporary tree is judged by the same rules. The
 * tree's own root is left to the routes, which refuse it with their own words.
 */
export async function runsCodeTarget(req, path, base, label = '/work') {
	const rel = writeTarget(req, path)
	if (rel === null) return ''
	if (rel.includes('\0')) return null
	for (const p of await realTarget(base, rel.replace(/^\/+/, ''), label)) {
		if (p !== label && runsCode(p)) return p
	}
	return ''
}

/**
 * Why the studio refuses this request from a page, or '' to let it through.
 * Only requests carrying X-Anim-Page are asked about.
 */
export async function pageRefusal(req, path, work) {
	if (path === '/api/token') return 'Une page ne touche pas au token.'
	if (req.method === 'GET' || req.method === 'HEAD') return ''
	const q = new URL(req.url || '/', 'http://x').searchParams
	// Claude's home (Fichiers' « Claude ») : read, never written by a page.
	if (q.get('root') === 'claude') return 'Une page lit le dossier de Claude, elle ne le modifie pas.'
	// Sessions live in Claude's home too : deleting them (alone or with a project) is the person's call.
	if (path.startsWith('/api/sessions/') || (path.startsWith('/api/projects/') && q.has('sessions')))
		return 'Une page ne supprime pas de sessions.'
	const rel = writeTarget(req, path)
	if (rel === null) return 'Une page ne peut pas faire ça.'
	if (rel.includes('\0')) return 'Chemin invalide.'
	for (const p of await realTarget(work, rel.replace(/^\/+/, ''))) {
		if (isProtected(p))
			return `Une page ne peut pas modifier ${p} : ce fichier règle ce que Claude a le droit de faire.`
	}
	return ''
}
