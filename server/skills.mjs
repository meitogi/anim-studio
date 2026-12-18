// The Skills tab's API : the skills of /work/.claude/skills/, read from the
// files themselves, with their state against the template the image ships.
// The text itself is read and saved through the editor's routes
// (/api/files/text, its conflict check) ; this module adds what the editor
// does not know : the list, a new skill from a small model, and the template
// versions (the one that came with an update, the original) with their
// compare / take / ignore.
//
//   GET  /api/skills                            the list
//   POST /api/skills            { name }        a new skill from the model
//   GET  /api/skills/compare?path=&with=        { mine, theirs } (with : new | origin)
//   POST /api/skills/take?path=&from=           the template's version replaces mine, mine set aside
//   POST /api/skills/ignore?path=               the update is dismissed until a newer one
//
// `path` is `<skill>/<file>` under /work/.claude/skills/ : no dot segment, no
// link followed out. A page (X-Anim-Page) is refused every write here
// (page-guard.mjs refuses any write route it does not list).
//
// The files under /work/.anim-studio/ (DATA.md of docs/features/skills/) :
//   stamp.json  { files: { <rel>: sha256 of what anim-studio wrote }, ignored: { <rel>: sha256 } }
//   new/<rel>   the template's version of a file the person changed (bootstrapWork)
//   old/<time>/<rel>  the person's version, set aside when a template one replaced it

import { createHash, randomBytes } from 'node:crypto'
import { lstat, mkdir, readFile, readdir, realpath, rename, rm, unlink, writeFile } from 'node:fs/promises'
import { basename, dirname, join, sep } from 'node:path'
import { runsCode } from './page-guard.mjs'

export const SKILLS_DIR = '.claude/skills'
export const STAMP = '.anim-studio/stamp.json'
export const NEW_DIR = '.anim-studio/new'
export const OLD_DIR = '.anim-studio/old'

/** Files listed per skill, at most ; a text file the tab compares, at most. */
const FILES_MAX = 200
const TEXT_MAX = 1024 * 1024

/**
 * A new skill's name, as Claude Code takes it : lower case, digits and dashes, 64 at most.
 */
export const SKILL_NAME = /^[a-z0-9][a-z0-9-]{0,63}$/

const JSON_HEADERS = {
	'content-type': 'application/json',
	'cache-control': 'no-store',
	'x-content-type-options': 'nosniff',
}

/** An error the route answers with `status` and `code`. */
class HttpError extends Error {
	/** `message` : what the page shows, when it shows one. */
	constructor(status, code, message) {
		super(message || code)
		this.status = status
		this.code = code
	}
}

/** The hex sha256 of `buf`. */
const sha256 = (buf) => createHash('sha256').update(buf).digest('hex')
/** True when `p` is `base` or under it. */
const isInside = (base, p) => p === base || p.startsWith(base + sep)

/**
 * The SKILL.md a new skill starts from : its front-matter and three short parts, in French.
 */
export function skillModel(name) {
	return `---
name: ${name}
description: Quand Claude doit suivre ce skill, en une phrase. Claude lit cette ligne pour décider de l'utiliser.
---

# ${name}

## Quand l'utiliser

Les demandes où ce skill s'applique.

## Étapes

1. Première chose à faire.
2. Ensuite.

## Règles

- Ce qu'il faut toujours faire, ou ne jamais faire.
`
}

/**
 * The `description:` of a SKILL.md's front-matter, '' when it has none (one line, quotes taken off).
 */
export function descriptionOf(text) {
	const head = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text)
	const line = head && /^description:[ \t]*(.*)$/m.exec(head[1])
	if (!line) return ''
	return line[1].trim().replace(/^(['"])(.*)\1$/, '$2')
}

/**
 * `rel`'s segments when it is `<skill>/<file…>` with no empty, dot or hidden segment ; else a 400.
 */
function skillPath(rel) {
	const parts = typeof rel === 'string' ? rel.split('/') : []
	if (parts.length < 2 || /[\0\\]/.test(rel) || parts.some((p) => !p || p[0] === '.'))
		throw new HttpError(400, 'bad-path')
	return parts
}

/** The JSON of stamp.json, { files, ignored } always there. */
async function readStamp(work) {
	let data = {}
	try {
		data = JSON.parse(await readFile(join(work, STAMP), 'utf8'))
	} catch {}
	if (!data.files || typeof data.files !== 'object') data.files = {}
	if (!data.ignored || typeof data.ignored !== 'object') data.ignored = {}
	return data
}

/** Reads `p` when it is a regular file (no link) ; null when absent. */
async function readPlain(p) {
	if (p === null) return null
	try {
		const st = await lstat(p)
		if (!st.isFile()) return null
		if (st.size > TEXT_MAX) throw new HttpError(413, 'too-large', "Plus de 1 Mo : trop gros pour l'éditeur.")
		return await readFile(p)
	} catch (e) {
		if (e.code === 'ENOENT' || e.code === 'ENOTDIR') return null
		throw e
	}
}

/**
 * The real path of `rel` under /work/`sub`, links resolved : `sub` inside /work, `rel`'s folder inside `sub`,
 * the file not a link. `make` : the folders are made (a write) ; else a missing folder gives null.
 */
async function confined(work, sub, rel, make = false) {
	let top
	/**
	 * `p`'s real path ; when missing and `make`, made only under a folder that exists inside /work.
	 */
	const real = async (p) => {
		try {
			return await realpath(p)
		} catch (e) {
			if (e.code !== 'ENOENT' || !make) throw e
			let up = dirname(p)
			for (;;) {
				const at = await realpath(up).catch(() => null)
				if (at) {
					if (!isInside(top, at)) throw new HttpError(403, 'outside-work')
					break
				}
				up = dirname(up)
			}
			await mkdir(p, { recursive: true })
			return realpath(p)
		}
	}
	try {
		top = await realpath(work)
		const base = await real(join(top, sub))
		if (!isInside(top, base)) throw new HttpError(403, 'outside-work')
		const lexical = join(base, rel)
		const dir = await real(dirname(lexical))
		if (!isInside(base, dir)) throw new HttpError(403, 'outside-work')
		const target = join(dir, basename(lexical))
		// A linked skills/ (or new/, or old/) must not land a write on a file that decides what `claude` runs.
		if (runsCode(`/work/${target === top ? '' : target.slice(top.length + 1)}`))
			throw new HttpError(
				403,
				'protected',
				"Ce fichier règle ce que Claude a le droit de faire : il ne s'écrit pas depuis le studio.",
			)
		const st = await lstat(target).catch(() => null)
		if (st && !st.isFile()) throw new HttpError(403, 'not-a-file')
		return target
	} catch (e) {
		if (e.code === 'ENOENT' || e.code === 'ENOTDIR') return null
		throw e
	}
}

/** Writes `data` to `target` through a temp file renamed over it. */
async function replace(target, data) {
	const tmp = join(dirname(target), `.skill-${randomBytes(8).toString('hex')}.part`)
	try {
		await writeFile(tmp, data, { flag: 'wx' })
		await rename(tmp, target)
	} catch (e) {
		await unlink(tmp).catch(() => {})
		throw e
	}
}

/**
 * The regular files of a skill folder, relative to it, sorted ; links and hidden entries left out.
 */
async function filesOf(dir, prefix = '', out = []) {
	let entries = []
	try {
		entries = await readdir(dir, { withFileTypes: true })
	} catch {
		return out
	}
	for (const d of entries) {
		if (out.length >= FILES_MAX || d.name[0] === '.') continue
		const rel = prefix ? `${prefix}/${d.name}` : d.name
		if (d.isFile()) out.push(rel)
		else if (d.isDirectory()) await filesOf(join(dir, d.name), rel, out)
	}
	return out.sort()
}

/** The person's file `sub` (`<skill>/<file>`) ; `make` : for a write. */
const mineAt = (work, sub, make = false) => confined(work, SKILLS_DIR, sub, make)
/** The template version waiting in new/ for `rel` (/work-relative). */
const waitingAt = (work, rel) => confined(work, NEW_DIR, rel)

/**
 * One file's state : 'origin' (as anim-studio wrote it, or as the template
 * has it), 'edited' (changed since), 'added' (the template never had it) ;
 * `update` : a template version waits in new/ ; `origin` : the template has one.
 */
async function fileState(work, template, stamp, sub) {
	const rel = `${SKILLS_DIR}/${sub}`
	const mine = await readPlain(await mineAt(work, sub))
	const theirs = await readPlain(join(template, rel))
	const update = (await readPlain(await waitingAt(work, rel))) !== null
	let state = 'edited'
	if (!stamp.files[rel] && theirs === null) state = 'added'
	else if (mine !== null && (sha256(mine) === stamp.files[rel] || (theirs !== null && mine.equals(theirs))))
		state = 'origin'
	return { state, update, origin: theirs !== null }
}

/**
 * The skills of /work/.claude/skills/, by name, each with its description, its state and its files'.
 */
export async function listSkills(work, template) {
	const stamp = await readStamp(work)
	const probe = await confined(work, SKILLS_DIR, 'x')
	const root = probe && dirname(probe)
	const dirs = root ? await readdir(root, { withFileTypes: true }).catch(() => []) : []
	const skills = []
	for (const d of dirs) {
		if (!d.isDirectory() || d.name[0] === '.') continue
		const files = []
		for (const path of await filesOf(join(root, d.name)))
			files.push({ path, ...(await fileState(work, template, stamp, `${d.name}/${path}`)) })
		const main = await readPlain(await mineAt(work, `${d.name}/SKILL.md`))
		let state = 'origin'
		if (files.some((f) => f.update)) state = 'update'
		else if (files.length && files.every((f) => f.state === 'added')) state = 'added'
		else if (files.some((f) => f.state !== 'origin')) state = 'edited'
		skills.push({ name: d.name, description: main ? descriptionOf(String(main)) : '', state, files })
	}
	return skills.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
}

/**
 * The template's version of `rel` : the one an update brought (new/), or the original.
 */
async function templateText(work, template, rel, which) {
	if (which !== 'new' && which !== 'origin') throw new HttpError(400, 'bad-version')
	const data = await readPlain(which === 'new' ? await waitingAt(work, rel) : join(template, rel))
	if (data === null) throw new HttpError(404, 'no-version')
	return data
}

/**
 * { mine, theirs } : the person's text of `path` ('' when absent) and the template's `which` version.
 */
async function compare(work, template, path, which) {
	const sub = skillPath(path).join('/')
	const theirs = await templateText(work, template, `${SKILLS_DIR}/${sub}`, which)
	const mine = await readPlain(await mineAt(work, sub))
	return { path, with: which, mine: mine === null ? '' : String(mine), theirs: String(theirs) }
}

/** The moment a set-aside version is filed under, safe as a folder name. */
const asideStamp = (now) => now.toISOString().replace(/[:.]/g, '-')

/** Saves stamp.json's `data`. */
const saveStamp = async (work, data) => replace(await confined(work, '', STAMP, true), JSON.stringify(data, null, '\t'))

/**
 * The template's `which` version replaces the person's `path` : theirs is
 * set aside first in old/<time>/ (when it differs), the stamp then holds the
 * version written, the waiting one in new/ goes. { old } : where theirs went.
 */
async function take(work, template, path, which, now = new Date()) {
	const sub = skillPath(path).join('/')
	const rel = `${SKILLS_DIR}/${sub}`
	const data = await templateText(work, template, rel, which)
	const target = await mineAt(work, sub, true)
	const mine = await readPlain(target)
	let old = null
	if (mine !== null && !mine.equals(data)) {
		old = `${OLD_DIR}/${asideStamp(now)}/${rel}`
		await replace(await confined(work, '', old, true), mine)
	}
	await replace(target, data)
	const stamp = await readStamp(work)
	stamp.files[rel] = sha256(data)
	delete stamp.ignored[rel]
	await saveStamp(work, stamp)
	const waiting = await waitingAt(work, rel)
	if (waiting) await rm(waiting, { force: true })
	return { path, old }
}

/**
 * Dismisses the version waiting in new/ for `path` : it is not offered again, a newer one will be.
 */
async function ignore(work, path) {
	const rel = `${SKILLS_DIR}/${skillPath(path).join('/')}`
	const waiting = await waitingAt(work, rel)
	const data = await readPlain(waiting)
	if (data === null) throw new HttpError(404, 'no-version')
	const stamp = await readStamp(work)
	stamp.ignored[rel] = sha256(data)
	await saveStamp(work, stamp)
	await rm(waiting, { force: true })
	return { path }
}

/**
 * A new skill `name` : its folder and a SKILL.md from the model ; a 409 when the name is taken.
 */
async function create(work, name) {
	if (typeof name !== 'string' || !SKILL_NAME.test(name))
		throw new HttpError(400, 'bad-name', 'Un nom en minuscules, chiffres et tirets (64 au plus).')
	const root = dirname(await confined(work, SKILLS_DIR, 'x', true))
	try {
		await mkdir(join(root, name))
		await writeFile(join(root, name, 'SKILL.md'), skillModel(name), { flag: 'wx' })
	} catch (e) {
		if (e.code === 'EEXIST') throw new HttpError(409, 'exists', 'Un skill porte déjà ce nom.')
		throw e
	}
	return { name, path: `${SKILLS_DIR}/${name}/SKILL.md` }
}

/** The JSON body of a request, 4 KB at most. */
async function jsonBody(req) {
	let body = ''
	req.setEncoding('utf8')
	for await (const chunk of req) {
		body += chunk
		if (body.length > 4096) throw new HttpError(413, 'too-large')
	}
	try {
		return JSON.parse(body)
	} catch {
		throw new HttpError(400, 'bad-json')
	}
}

/**
 * The request handler : true when the request was a Skills route.
 * `template` : the image's template/ (the versions an update brings).
 */
export function createSkills({ work = process.env.WORK_DIR || '/work', template, log = console.error }) {
	// take and ignore rewrite stamp.json : one at a time, or one would lose the other's change.
	let stampQueue = Promise.resolve()
	const queued = (fn) => (stampQueue = stampQueue.then(fn, fn))
	const routes = {
		'GET /api/skills': () => listSkills(work, template).then((skills) => ({ skills })),
		'POST /api/skills': async (req) => create(work, (await jsonBody(req)).name),
		'GET /api/skills/compare': (req, q) => compare(work, template, q.get('path'), q.get('with')),
		'POST /api/skills/take': (req, q) => queued(() => take(work, template, q.get('path'), q.get('from'))),
		'POST /api/skills/ignore': (req, q) => queued(() => ignore(work, q.get('path'))),
	}
	return (req, res, path) => {
		const route = routes[`${req.method} ${path}`]
		if (!route) return false
		const q = new URL(req.url, 'http://x').searchParams
		route(req, q)
			.then((body) => {
				res.writeHead(req.method === 'POST' && path === '/api/skills' ? 201 : 200, JSON_HEADERS)
				res.end(JSON.stringify(body))
			})
			.catch((e) => {
				if (res.headersSent) return res.destroy()
				const status = e instanceof HttpError ? e.status : 500
				if (status === 500) log(`skills: ${e.message}`)
				res.writeHead(status, JSON_HEADERS)
				res.end(JSON.stringify({ error: e.code || 'failed', message: e instanceof HttpError ? e.message : '' }))
			})
		return true
	}
}
