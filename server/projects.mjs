// Projects : sessions grouped under /work/projects/<nom>/, each with its own
// CLAUDE.md (loaded by Claude in addition to /work/.claude/CLAUDE.md, see chat.mjs)
// and a project.json :
//   { "title": "<titre libre>", "sessions": [ids], "animations": [noms],
//     "pages": [noms], "plans": [topics] }
// Missing arrays are empty. A session in no project.json is « Sans projet » ;
// a session id in two projects belongs to the first by name, and the others
// lose it on the next write. Animations, pages and plans may belong to
// several projects : they are what « Uniquement du projet en cours » shows.
//
// Origin checks are done by the caller (server.mjs) for every /api request.

import { readdir, readFile, writeFile, rename, mkdir, stat, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { randomBytes } from 'node:crypto'
import { parseMessage } from '../web/messages.js'

/** A project's folder name : lower-case slug, 60 characters at most. */
export const NOM_RE = /^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/
const SESSION_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const ITEM_RE = /^[^/\\\0]{1,255}$/
/** The arrays of project.json ; `sessions` is the only exclusive one. */
export const KINDS = { sessions: true, animations: true, pages: true, plans: true }

/** What a new project's CLAUDE.md says : what to put there. */
export const CLAUDE_TEMPLATE = `# Projet

<!--
Ce fichier est lu par Claude au début de chaque session de ce projet, en plus
du guide du studio et de tes consignes. Écris ici ce qui vaut pour tout le projet, par exemple :
- les couleurs, les polices, le fond (transparent ou non) ;
- le format (16:9, 9:16…) et le nombre d'images par seconde ;
- le ton, le public, les sources à utiliser pour les chiffres.
Il est pris en compte à la prochaine session du projet.
-->
`
/** The same, as projects made before the guide moved to /work/.claude/ have it (still « untouched »). */
const OLD_TEMPLATE = CLAUDE_TEMPLATE.replace('du guide du studio et de tes consignes.', 'de /work/CLAUDE.md.')

class HttpError extends Error {
	constructor(status, message) {
		super(message)
		this.status = status
	}
}

/** « Nitrites (YouTube) » → nitrites-youtube ; « projet » when nothing is left. */
export function slugify(title) {
	const slug = String(title)
		.normalize('NFD')
		.replace(/\p{M}/gu, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '')
		.slice(0, 60)
		.replace(/-+$/, '')
	return slug || 'projet'
}

const cleanTitle = (t) => (typeof t === 'string' ? t.trim().replace(/\s+/g, ' ') : '')

function json(res, status, body) {
	res.writeHead(status, {
		'content-type': 'application/json',
		'cache-control': 'no-store',
		'x-content-type-options': 'nosniff',
	})
	res.end(JSON.stringify(body))
}

function readBody(req, limit = 16384) {
	return new Promise((resolve, reject) => {
		let body = ''
		req.setEncoding('utf8')
		req.on('data', (chunk) => {
			body += chunk
			if (body.length > limit) {
				reject(new HttpError(413, 'Trop long.'))
				req.destroy()
			}
		})
		req.on('end', () => resolve(body))
		req.on('error', reject)
	})
}

/** A project.json read as is, every array present (strings only). */
function normalize(data, nom) {
	const out = { title: cleanTitle(data?.title) || nom }
	for (const kind in KINDS) {
		const list = []
		const arr = Array.isArray(data?.[kind]) ? data[kind] : []
		for (const v of arr) if (typeof v === 'string' && !list.includes(v)) list.push(v)
		out[kind] = list
	}
	return out
}

/** The animation, page and plan names Claude's « … prête » / « Plan prêt » lines give in `text`. */
export function resultsIn(text) {
	const out = { animations: [], pages: [], plans: [] }
	for (const p of parseMessage(text)) {
		if (p.type === 'animation') out.animations.push(p.name)
		else if (p.type === 'page') out.pages.push(p.name)
		else if (p.type === 'plan') out.plans.push(p.topic)
	}
	return out
}

/**
 * The projects of `work`. `onSessionMoved(id, nom | null)` is told when a
 * session changes project (chat.mjs restarts the running one with its new
 * CLAUDE.md).
 */
export function createProjects({
	work = process.env.WORK_DIR || '/work',
	onSessionMoved = () => {},
	deleteSessions = null,
	log = console.error,
} = {}) {
	const root = join(work, 'projects')
	// Read-modify-write of project.json files, one at a time.
	let chain = Promise.resolve()
	const serial = (fn) => {
		const run = chain.then(fn)
		chain = run.catch(() => {})
		return run
	}

	/** Every project by name : { nom: data } with data normalized ; sessions not yet de-duplicated. */
	async function readAll() {
		const all = {}
		let names = []
		try {
			names = await readdir(root)
		} catch {
			return all
		}
		names.sort()
		for (const nom of names) {
			if (!NOM_RE.test(nom)) continue
			let text
			try {
				text = await readFile(join(root, nom, 'project.json'), 'utf8')
			} catch {
				continue
			}
			let data = {}
			try {
				data = JSON.parse(text)
			} catch {
				log(`projects : projects/${nom}/project.json is not JSON ; read as empty`)
			}
			all[nom] = normalize(data, nom)
		}
		return all
	}

	/** Drops a session id from every project but the first (by name) holding it ; the names changed. */
	function dedupe(all) {
		const owner = {}
		const changed = []
		for (const nom in all) {
			const kept = []
			for (const id of all[nom].sessions) {
				if (owner[id]) continue
				owner[id] = nom
				kept.push(id)
			}
			if (kept.length !== all[nom].sessions.length) {
				all[nom].sessions = kept
				changed.push(nom)
			}
		}
		return changed
	}

	async function save(nom, data) {
		const dir = join(root, nom)
		const tmp = join(dir, `.project-${randomBytes(6).toString('hex')}.json`)
		await writeFile(tmp, `${JSON.stringify(data, null, '\t')}\n`)
		await rename(tmp, join(dir, 'project.json'))
	}

	/** Runs `change(all)` on every project, then writes the ones it names plus the de-duplicated ones. */
	function update(change) {
		return serial(async () => {
			const all = await readAll()
			const touched = (await change(all)) || []
			for (const nom of dedupe(all)) if (!touched.includes(nom)) touched.push(nom)
			for (const nom of touched) if (all[nom]) await save(nom, all[nom])
			return all
		})
	}

	async function claudeMtime(nom) {
		try {
			return (await stat(join(root, nom, 'CLAUDE.md'))).mtimeMs
		} catch {
			return null
		}
	}

	async function list() {
		const all = await readAll()
		dedupe(all)
		const out = []
		for (const nom in all) out.push({ nom, ...all[nom], claudeMdMtime: await claudeMtime(nom) })
		return out
	}

	/** The project holding session `id`, or null. */
	async function projectOf(id) {
		const all = await readAll()
		dedupe(all)
		for (const nom in all) if (all[nom].sessions.includes(id)) return nom
		return null
	}

	async function create(title) {
		const t = cleanTitle(title)
		if (!t || t.length > 120) throw new HttpError(400, 'Donne un titre au projet (120 caractères au plus).')
		return serial(async () => {
			await mkdir(root, { recursive: true })
			const base = slugify(t)
			for (let i = 1; i < 1000; i++) {
				const suffix = i === 1 ? '' : `-${i}`
				const nom = `${base.slice(0, 60 - suffix.length).replace(/-+$/, '')}${suffix}`
				try {
					await mkdir(join(root, nom))
				} catch (e) {
					if (e.code === 'EEXIST') continue
					throw e
				}
				const data = normalize({ title: t }, nom)
				await writeFile(join(root, nom, 'CLAUDE.md'), CLAUDE_TEMPLATE, { flag: 'wx' }).catch((e) => {
					if (e.code !== 'EEXIST') throw e
				})
				await save(nom, data)
				return { nom, ...data, claudeMdMtime: await claudeMtime(nom) }
			}
			throw new HttpError(409, 'Trop de projets portent ce titre.')
		})
	}

	const known = (all, nom) => {
		if (!all[nom]) throw new HttpError(404, `Pas de projet « ${nom} ».`)
		return all[nom]
	}

	async function renameTitle(nom, title) {
		const t = cleanTitle(title)
		if (!t || t.length > 120) throw new HttpError(400, 'Donne un titre au projet (120 caractères au plus).')
		const all = await update((all) => {
			known(all, nom).title = t
			return [nom]
		})
		return { nom, ...all[nom] }
	}

	/** Why projects/<nom>/ may not be deleted (in French), or ''. */
	async function deleteRefusal(nom) {
		const dir = join(root, nom)
		const extra = []
		for (const d of await readdir(dir, { withFileTypes: true })) {
			if (d.name === 'project.json') continue
			if (d.name === 'CLAUDE.md' && d.isFile()) {
				const text = await readFile(join(dir, d.name), 'utf8')
				if (text.trim() === '' || text === CLAUDE_TEMPLATE || text === OLD_TEMPLATE) continue
				extra.push('un CLAUDE.md écrit')
				continue
			}
			extra.push(d.isDirectory() ? `le dossier ${d.name}/` : d.name)
		}
		if (!extra.length) return ''
		return `Le dossier projects/${nom}/ contient ${extra.join(', ')}. Vide-le d'abord (dans Fichiers, ou demande à Claude), ou garde le projet : rien n'est effacé sans toi.`
	}

	/**
	 * Deletes projects/<nom>/ ; its sessions go to « Sans projet », or, with
	 * `withSessions`, are deleted first (sessions.mjs) — the folder stays when
	 * one of them is refused.
	 */
	async function remove(nom, withSessions = false) {
		const check = async () => {
			const all = await readAll()
			known(all, nom)
			const refusal = await deleteRefusal(nom)
			if (refusal) throw new HttpError(409, refusal)
			return all[nom].sessions
		}
		if (withSessions) {
			if (!deleteSessions) throw new HttpError(400, 'Les sessions ne peuvent pas être supprimées ici.')
			const ids = await serial(check)
			const { refused } = ids.length ? await deleteSessions(ids) : { refused: [] }
			if (refused.length)
				throw new HttpError(
					409,
					`${refused.length} session${refused.length > 1 ? 's' : ''} du projet n'${refused.length > 1 ? 'ont' : 'a'} pas été supprimée${refused.length > 1 ? 's' : ''} : ${refused[0].reason} Le projet est gardé.`,
				)
		}
		let moved = []
		await serial(async () => {
			moved = await check()
			await rm(join(root, nom), { recursive: true })
		})
		for (const id of moved) onSessionMoved(id, null)
		return { deleted: nom }
	}

	/** Takes sessions `ids` (deleted) out of every project.json. */
	function forget(ids) {
		const gone = {}
		for (const id of ids) gone[id] = true
		return update((all) => {
			const touched = []
			for (const nom in all) {
				const kept = all[nom].sessions.filter((id) => !gone[id])
				if (kept.length === all[nom].sessions.length) continue
				all[nom].sessions = kept
				touched.push(nom)
			}
			return touched
		})
	}

	/** Adds `item` to project `nom`'s `kind` ; a session leaves its former project. */
	async function add(nom, kind, item) {
		let moved = false
		const all = await update((all) => {
			const p = known(all, nom)
			const touched = [nom]
			if (kind === 'sessions') {
				for (const other in all) {
					const i = all[other].sessions.indexOf(item)
					if (other === nom || i === -1) continue
					all[other].sessions.splice(i, 1)
					touched.push(other)
				}
			}
			if (!p[kind].includes(item)) {
				p[kind].push(item)
				moved = true
			}
			return touched
		})
		if (kind === 'sessions' && moved) onSessionMoved(item, nom)
		return { nom, ...all[nom] }
	}

	async function drop(nom, kind, item) {
		let moved = false
		const all = await update((all) => {
			const p = known(all, nom)
			const i = p[kind].indexOf(item)
			if (i === -1) return []
			p[kind].splice(i, 1)
			moved = true
			return [nom]
		})
		if (kind === 'sessions' && moved) onSessionMoved(item, null)
		return { nom, ...all[nom] }
	}

	/** Records what a turn of a session in project `nom` produced (its « … prête » lines). */
	async function record(nom, text) {
		const found = resultsIn(text)
		if (!found.animations.length && !found.pages.length && !found.plans.length) return
		await update((all) => {
			const p = all[nom]
			if (!p) return []
			let changed = false
			for (const kind in found) {
				for (const name of found[kind]) {
					if (p[kind].includes(name)) continue
					p[kind].push(name)
					changed = true
				}
			}
			return changed ? [nom] : []
		})
	}

	// ── HTTP ──────────────────────────────────────────────────────────────

	const decode = (s) => {
		try {
			return decodeURIComponent(s)
		} catch {
			return null
		}
	}

	async function route(req, res, path) {
		const method = req.method
		if (path === '/api/projects') {
			if (method === 'GET') return json(res, 200, await list())
			if (method === 'POST') {
				const { title } = JSON.parse(await readBody(req))
				return json(res, 201, await create(title))
			}
			return json(res, 405, { error: 'method' })
		}
		const parts = path.slice('/api/projects/'.length).split('/').map(decode)
		const nom = parts[0]
		if (nom === null || !NOM_RE.test(nom)) throw new HttpError(400, 'Nom de projet invalide.')
		if (parts.length === 1) {
			if (method === 'PATCH') return json(res, 200, await renameTitle(nom, JSON.parse(await readBody(req)).title))
			if (method === 'DELETE')
				return json(res, 200, await remove(nom, new URL(req.url, 'http://x').searchParams.get('sessions') === '1'))
			return json(res, 405, { error: 'method' })
		}
		const [, kind, item] = parts
		if (
			parts.length !== 3 ||
			!Object.hasOwn(KINDS, kind) ||
			item === null ||
			!ITEM_RE.test(item) ||
			item === '.' ||
			item === '..'
		)
			throw new HttpError(400, 'Chemin invalide.')
		if (kind === 'sessions' && !SESSION_RE.test(item)) throw new HttpError(400, 'Identifiant de session invalide.')
		if (method === 'PUT') return json(res, 200, await add(nom, kind, item))
		if (method === 'DELETE') return json(res, 200, await drop(nom, kind, item))
		return json(res, 405, { error: 'method' })
	}

	/** The request handler : true when the request was a projects route. */
	function handle(req, res, path) {
		if (path !== '/api/projects' && !path.startsWith('/api/projects/')) return false
		route(req, res, path).catch((e) => {
			if (res.headersSent) return res.destroy()
			if (e instanceof HttpError)
				return json(res, e.status, { error: e.status === 409 ? 'not-empty' : 'refused', message: e.message })
			if (e instanceof SyntaxError) return json(res, 400, { error: 'bad request' })
			log(`projects: ${e.message}`)
			json(res, 500, { error: 'failed' })
		})
		return true
	}

	return {
		list,
		projectOf,
		create,
		rename: renameTitle,
		remove,
		forget,
		add,
		drop,
		record,
		handle,
		dir: (nom) => join(root, nom),
	}
}
