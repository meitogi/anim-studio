// Deleting sessions : DELETE /api/sessions/<uuid> and POST /api/sessions/delete
// { ids }. A session is what Claude Code keeps under its id in Claude's home
// (CLAUDE_CONFIG_DIR) — the transcript projects/-work/<id>.jsonl, its
// projects/-work/<id>/ folder (sub-agent transcripts, tool results), and
// file-history/<id>/, session-env/<id>/, debug/<id>.txt (bundled CLI
// 2.1.337). Nothing else is touched : paths are built from the uuid only,
// each folder they sit in must be the real one (no link followed), and an
// entry that is itself a link refuses the session. No undo.
//
// A session running a turn is refused ; an idle one shown in a tab gives way
// to a new empty session there (chat.mjs). Its id leaves every project.json.
// Origin checks are done by the caller (server.mjs) for every /api request.

import { lstat, open, realpath, rm } from 'node:fs/promises'
import { join } from 'node:path'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
/** At most this many ids per POST /api/sessions/delete. */
export const MAX_IDS = 500
/** Where Claude Code keeps sessions run in /work. */
const TRANSCRIPTS = 'projects/-work'
/** A session's entries, relative to Claude's home ; the transcript first. */
const entriesOf = (id) => [
	`${TRANSCRIPTS}/${id}.jsonl`,
	`${TRANSCRIPTS}/${id}`,
	`file-history/${id}`,
	`session-env/${id}`,
	`debug/${id}.txt`,
]

/** Answers `body` as JSON with `status`. */
function json(res, status, body) {
	res.writeHead(status, {
		'content-type': 'application/json',
		'cache-control': 'no-store',
		'x-content-type-options': 'nosniff',
	})
	res.end(JSON.stringify(body))
}

/** The request's body as text, refused past `limit` characters (413). */
function readBody(req, limit) {
	return new Promise((resolve, reject) => {
		let body = ''
		req.setEncoding('utf8')
		req.on('data', (chunk) => {
			body += chunk
			if (body.length > limit) {
				reject(Object.assign(new Error('too large'), { status: 413 }))
				req.destroy()
			}
		})
		req.on('end', () => resolve(body))
		req.on('error', reject)
	})
}

/** How much of a transcript's end is read for its last message. */
const TAIL = 64 * 1024

/**
 * The time (ms) of the last `user` / `assistant` record in the last TAIL
 * bytes of transcript `file`, or null.
 */
export async function lastMessageTime(file) {
	let fh
	try {
		fh = await open(file, 'r')
	} catch {
		return null
	}
	try {
		const { size } = await fh.stat()
		const start = Math.max(0, size - TAIL)
		const buf = Buffer.alloc(size - start)
		await fh.read(buf, 0, buf.length, start)
		const lines = buf.toString('utf8').split('\n')
		// The first line of a tail is cut.
		if (start > 0) lines.shift()
		for (let i = lines.length - 1; i >= 0; i--) {
			const line = lines[i]
			if (!line.includes('"user"') && !line.includes('"assistant"')) continue
			let r
			try {
				r = JSON.parse(line)
			} catch {
				continue
			}
			if (r.type !== 'user' && r.type !== 'assistant') continue
			const t = Date.parse(r.timestamp)
			if (!Number.isNaN(t)) return t
		}
		return null
	} finally {
		await fh.close()
	}
}

// A session's time is its last `user` / `assistant` record : opening one only
// appends metadata (mode, cost-state, last-prompt) and moves the file's mtime,
// not this. No such record in the tail : the SDK's lastModified. A shipped
// example keeps the time it was delivered with (`delivered`, examples.mjs)
// until a real message is newer.
/**
 * The rail's sessions, the latest activity first ; a shipped example is marked `example`.
 * @param {{ list: object[], claudeDir?: string, delivered?: Record<string, string> }} options `list` : listSessions()
 */
export async function railSessions({ list, claudeDir, delivered = {} }) {
	const times = await Promise.all(
		list.map((s) => (claudeDir ? lastMessageTime(join(claudeDir, TRANSCRIPTS, `${s.sessionId}.jsonl`)) : null)),
	)
	const out = []
	const message = {}
	for (let i = 0; i < list.length; i++) {
		const s = list[i]
		const id = s.sessionId
		const t = times[i]
		message[id] = t ?? 0
		out.push({
			id,
			title: s.customTitle || s.summary || '',
			lastModified: Math.max(t ?? s.lastModified, Date.parse(delivered[`sessions/${id}`]) || 0),
			// A shipped example (examples.mjs) : the page gates it (web/gate.js).
			example: Boolean(delivered[`sessions/${id}`]),
		})
	}
	out.sort((a, b) => b.lastModified - a.lastModified || message[b.id] - message[a.id])
	return out
}

/** `lstat(p)`, null when the path does not exist. */
const lstatOrNull = (p) => lstat(p).catch((e) => (e.code === 'ENOENT' ? null : Promise.reject(e)))

/**
 * `claudeDir` : Claude's home. `chat.forget(ids)` answers the ids of those
 * running a turn (refused) and resets the idle ones shown ; `projects.forget(ids)`
 * takes them out of project.json.
 */
export function createSessions({
	claudeDir = process.env.CLAUDE_CONFIG_DIR,
	chat,
	projects,
	log = console.error,
} = {}) {
	// One deletion at a time.
	let chain = Promise.resolve()

	/** The entries of session `id` to delete, or the reason (French) not to. */
	async function plan(base, id) {
		const found = []
		for (const rel of entriesOf(id)) {
			const parent = join(base, rel, '..')
			const realParent = await realpath(parent).catch((e) => (e.code === 'ENOENT' ? null : Promise.reject(e)))
			if (realParent === null) continue
			if (realParent !== parent)
				return `${rel.split('/').slice(0, -1).join('/')}/ est un lien dans le dossier de Claude : rien n'est effacé.`
			const st = await lstatOrNull(join(base, rel))
			if (!st) continue
			if (st.isSymbolicLink()) return `${rel} est un lien : rien n'est effacé.`
			found.push(rel)
		}
		if (found[0] !== entriesOf(id)[0]) return 'Session introuvable.'
		return found
	}

	/** Deletes sessions `ids` (uuids) : { deleted: [ids], refused: [{ id, reason }] }. */
	function remove(ids) {
		const run = chain.then(async () => {
			const deleted = []
			const refused = []
			if (!claudeDir) {
				for (const id of ids) refused.push({ id, reason: 'Le dossier de Claude est inconnu.' })
				return { deleted, refused }
			}
			const base = await realpath(claudeDir)
			const plans = {}
			const go = []
			for (const id of ids) {
				if (plans[id]) continue
				const p = await plan(base, id)
				plans[id] = p
				if (typeof p === 'string') refused.push({ id, reason: p })
				else go.push(id)
			}
			// The chat lets go of these first : those in a turn stay.
			const running = chat.forget(go)
			for (const id of go) {
				if (running.includes(id)) {
					refused.push({
						id,
						reason: 'Claude répond dans cette session : attends la fin de la réponse ou arrête-la, puis recommence.',
					})
					continue
				}
				try {
					for (const rel of plans[id]) await rm(join(base, rel), { recursive: true, force: true })
					deleted.push(id)
				} catch (e) {
					log(`sessions : ${id} not fully deleted (${e.code || e.message})`)
					refused.push({ id, reason: `La suppression a échoué (${e.code || 'erreur'}).` })
				}
			}
			if (deleted.length) await projects.forget(deleted)
			return { deleted, refused }
		})
		chain = run.catch(() => {})
		return run
	}

	/** Answers `POST /api/sessions/delete` and `DELETE /api/sessions/<id>`. */
	async function route(req, res, path) {
		if (req.method === 'POST' && path === '/api/sessions/delete') {
			if (!(req.headers['content-type'] || '').startsWith('application/json'))
				return json(res, 415, { error: 'json only' })
			const ids = JSON.parse(await readBody(req, 64 * 1024))?.ids
			if (!Array.isArray(ids) || !ids.length || ids.length > MAX_IDS)
				return json(res, 400, { error: 'refused', message: `Donne entre 1 et ${MAX_IDS} sessions.` })
			for (const id of ids)
				if (typeof id !== 'string' || !UUID_RE.test(id))
					return json(res, 400, { error: 'refused', message: 'Identifiant de session invalide.' })
			return json(res, 200, await remove(ids))
		}
		const id = path.slice('/api/sessions/'.length)
		if (path.startsWith('/api/sessions/') && req.method === 'DELETE') {
			if (!UUID_RE.test(id)) return json(res, 400, { error: 'refused', message: 'Identifiant de session invalide.' })
			const out = await remove([id])
			const reason = out.refused[0]?.reason
			if (!reason) return json(res, 200, out)
			return json(res, reason === 'Session introuvable.' ? 404 : 409, { error: 'refused', message: reason, ...out })
		}
		return json(res, 405, { error: 'method' })
	}

	/** The request handler : true when the request was a session deletion route. */
	function handle(req, res, path) {
		if (!path.startsWith('/api/sessions/')) return false
		route(req, res, path).catch((e) => {
			if (res.headersSent) return res.destroy()
			if (e instanceof SyntaxError) return json(res, 400, { error: 'bad request' })
			if (e.status === 413) return json(res, 413, { error: 'too large' })
			log(`sessions : ${e.message}`)
			json(res, 500, { error: 'failed' })
		})
		return true
	}

	return { remove, handle }
}
