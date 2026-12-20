// The pages' way into the studio (pages-runtime.js, « pages-runtime 3 »).
//
// A page — Claude's mini-app, shown in an <iframe class="page-frame"
// data-page="<nom>"> on the preview origin — sends { type: 'pages:call', id,
// fn, args } ; this file answers { type: 'pages:result', id, ok, value |
// error } to that frame only. It does what the person can do in the studio,
// with the studio's own /api routes and functions : every /api request it
// makes carries X-Anim-Page, and the server refuses the token and the files
// that rule Claude's permissions (server/page-guard.mjs) ; refused here too,
// before any request.
//
// Never reached by a page : Sites autorisés (its own URL), the token, the
// Terminal, Stop and Claude's questions. A prompt is put in the message box,
// never sent ; a deletion waits for the person's « Supprimer ».

import { PREVIEW } from './preview.js'
import { openPanel, openAnimation, openPage } from './layout.js'
import { confirmBox } from './confirm.js'
import { add as addExport, cancel as cancelJob } from './queue.js'
import { capReached, newSession, resumeSession } from './app.js'

const TEXT_MAX = 20000
const VIEWS = { preview: true, gallery: true, files: true, videos: true, pages: true }
const FORMATS = { mp4: true, webm: true }
/** tagItem's kinds → project.json's arrays. */
const TAG_KINDS = { animation: 'animations', page: 'pages', plan: 'plans' }
const NOM_RE = /^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/
/** `v` when it is a valid project folder name, else refused. */
const nomOf = (v) => {
	if (typeof v !== 'string' || !NOM_RE.test(v)) throw new Refused(`projet invalide : ${v}`)
	return v
}
/** The /api path of project `nom`, or of its `item` of `kind` when given. */
const projectPath = (nom, kind, item) =>
	`/api/projects/${encodeURIComponent(nom)}${kind ? `/${kind}/${encodeURIComponent(item)}` : ''}`

// ── what a page may not write (server/page-guard.mjs is the authority) ────

/** The same list as server/page-guard.mjs's PROTECTED (a test keeps them equal). */
export const PROTECTED = [
	'/work/.claude/settings*.json',
	'/work/.claude/agents/**',
	'/work/.mcp.json',
	'/home/node/.claude/**',
]

/** A path segment as Windows compares it : lower case, no stream, no end dots. */
const fold = (segment) =>
	segment
		.toLowerCase()
		.split(':')[0]
		.replace(/[. ]+$/, '')
/** A regular expression for one glob segment, `*` matching within it. */
const globSegment = (pattern) =>
	new RegExp(
		`^${pattern
			.split('*')
			.map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
			.join('[^/]*')}$`,
	)
const RULES = PROTECTED.map((p) =>
	p
		.split('/')
		.filter(Boolean)
		.map(fold)
		.map((s) => (s === '**' ? s : globSegment(s))),
)

/**
 * True when the /work-relative `rel` is protected or holds a protected path.
 * Lexical only : the server also follows links.
 */
export function isProtected(rel) {
	const parts = []
	for (const s of `work/${rel}`.split('/')) {
		if (s === '..') parts.pop()
		else if (s && s !== '.') parts.push(fold(s))
	}
	const n = parts.length
	for (const rule of RULES) {
		let i = 0
		for (; i < rule.length && i < n; i++) {
			if (rule[i] === '**') return true
			if (!rule[i].test(parts[i])) break
		}
		if (i === n) return true
	}
	return false
}

// ── helpers ───────────────────────────────────────────────────────────────

/** A call refused : its message goes back to the page as is. */
class Refused extends Error {}

/** `v` when it is a string of `max` characters at most, no NUL, else refused. */
const text = (v, what, max = 4096) => {
	if (typeof v !== 'string' || v.length > max || v.includes('\0'))
		throw new Refused(`${what} : une chaîne de ${max} caractères au plus`)
	return v
}
/** `v` when it is a file name : no slash, not `.` or `..`, else refused. */
const name = (v, what = 'nom') => {
	text(v, what, 255)
	if (!v || v === '.' || v === '..' || /[/\\]/.test(v)) throw new Refused(`${what} invalide : ${v}`)
	return v
}
/** `rel` when a page may write it, else refused. */
const writable = (rel) => {
	if (isProtected(rel))
		throw new Refused(`Une page ne peut pas modifier ${rel} : ce fichier règle ce que Claude a le droit de faire.`)
	return rel
}

/**
 * A same-origin /api call marked with the page's name.
 * Resolves to the JSON answer ; throws an Error with the server's message.
 */
async function api(page, path, init = {}) {
	const res = await fetch(path, { ...init, headers: { ...init.headers, 'x-anim-page': encodeURIComponent(page) } })
	let body = null
	try {
		body = await res.json()
	} catch {}
	if (!res.ok) throw new Error(body?.message || body?.error || `HTTP ${res.status}`)
	return body
}

/** `params` as a query string. */
const q = (params) => new URLSearchParams(params).toString()

/** Downloads `href` through a temporary link. */
function download(href) {
	const a = document.createElement('a')
	a.href = href
	a.download = ''
	a.click()
}

/** The saved settings of an animation (its params.json), {} when there are none. */
async function savedValues(page, anim) {
	try {
		return await api(page, `/api/files/raw?${q({ path: `animations/${anim}/params.json` })}`)
	} catch {
		return {}
	}
}

/** Resolves once the person confirms, naming `page` ; refused when they cancel. */
async function confirmed(page, title, detail) {
	if (!(await confirmBox(title, `La page « ${page} » le demande. ${detail}`)))
		throw new Refused('La personne a annulé.')
}

/** Refused when 3 sessions already run. */
function startable() {
	// Opening a session stops none : the others keep running, up to the cap.
	if (capReached()) throw new Refused("Claude travaille déjà dans 3 sessions : réessaie quand l'une d'elles a fini.")
}

// The exports this studio tab queued for each page : { page: { id: job } }.
const jobs = {}
/** Text into the message box, after what is typed ; never sent (app.js). */
const compose = (value) => void document.dispatchEvent(new CustomEvent('anim:compose', { detail: { text: value } }))

/** What a page sees of export job `j`. */
const jobState = (j) => ({
	id: j.id,
	name: j.name,
	format: j.format,
	file: j.file,
	state: j.state,
	progress: j.progress,
	text: j.text,
})

// ── the functions (pages-runtime.js has the same names) ──────────────────

const FNS = {
	// Animations
	listAnimations: (page) => api(page, '/api/animations'),
	listReferences: (page) => api(page, '/api/references'),
	openAnimation: (page, anim) => void openAnimation(name(anim, 'animation')),
	writeParams: (page, anim, values) => {
		writable(`animations/${name(anim, 'animation')}/params.json`)
		return api(page, `/api/animations/${encodeURIComponent(anim)}/params`, {
			method: 'PUT',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify(values),
		})
	},
	deleteAnimation: async (page, anim) => {
		name(anim, 'animation')
		await confirmed(
			page,
			`Supprimer « ${anim} » ?`,
			`Le dossier animations/${anim} et tout ce qu'il contient seront effacés de /work. Ça ne s'annule pas.`,
		)
		return api(page, `/api/files?${q({ path: `animations/${anim}` })}`, { method: 'DELETE' })
	},
	exportAnimation: async (page, anim, options = {}) => {
		name(anim, 'animation')
		const format = options.format || 'mp4'
		if (!FORMATS[format]) throw new Refused(`format : mp4 ou webm, pas ${format}`)
		if (
			options.values !== undefined &&
			(typeof options.values !== 'object' || options.values === null || Array.isArray(options.values))
		)
			throw new Refused('values : un objet { réglage: valeur }')
		const values = options.values ?? (await savedValues(page, anim))
		const fill = options.fill ?? (format === 'mp4' ? '#000' : null)
		if (fill !== null && !/^#(?:[0-9a-f]{3}){1,2}$/i.test(fill)) throw new Refused('fill : une couleur #rrggbb')
		const fps = options.fps === undefined ? undefined : Number(options.fps)
		if (fps !== undefined && ![24, 25, 30, 50, 60].includes(fps)) throw new Refused('fps : 24, 25, 30, 50 ou 60')
		const job = addExport({
			name: anim,
			format,
			...(fps ? { fps } : {}),
			values,
			fill,
			toDisk: options.toDisk === true,
		})
		;(jobs[page] ||= {})[job.id] = job
		return jobState(job)
	},
	listExports: (page) => {
		const out = []
		for (const id in jobs[page]) out.push(jobState(jobs[page][id]))
		return out
	},
	cancelExport: (page, id) => {
		if (!jobs[page]?.[id]) throw new Refused(`aucun export ${id} lancé par cette page`)
		cancelJob(jobs[page][id].id)
	},

	// Files of /work
	writeWork: (page, path, data, options = {}) => {
		const rel = writable(text(path, 'chemin'))
		// { mtime } : a text file replaced only if nobody changed it since (Fichiers' editor route).
		if (options.mtime !== undefined) {
			if (typeof data !== 'string' || typeof options.mtime !== 'number')
				throw new Refused('mtime : un nombre, avec un texte')
			return api(page, `/api/files/text?${q({ path: rel, mtime: String(options.mtime) })}`, {
				method: 'PUT',
				body: data,
			})
		}
		const cut = rel.lastIndexOf('/')
		const raw =
			typeof data === 'string' || data instanceof Blob || data instanceof ArrayBuffer || ArrayBuffer.isView(data)
		if (!raw) throw new Refused('données : texte, Blob ou ArrayBuffer')
		const params = { dir: cut < 0 ? '' : rel.slice(0, cut), name: rel.slice(cut + 1) }
		if (options.overwrite === true) params.overwrite = '1'
		return api(page, `/api/files/upload?${q(params)}`, { method: 'POST', body: data })
	},
	uploadWork: (page, file, options = {}) => {
		if (!(file instanceof Blob)) throw new Refused('fichier : un Blob ou un File')
		const dir = text(options.dir ?? 'uploads', 'dossier')
		const fileName = name(options.name ?? file.name, 'nom du fichier')
		writable(`${dir}/${fileName}`)
		return api(page, `/api/files/upload?${q({ dir, name: fileName, unique: '1' })}`, { method: 'POST', body: file })
	},
	deleteWork: async (page, path) => {
		const rel = writable(text(path, 'chemin'))
		await confirmed(page, `Supprimer ${rel} ?`, `${rel} sera effacé de /work. Ça ne s'annule pas.`)
		return api(page, `/api/files?${q({ path: rel })}`, { method: 'DELETE' })
	},
	downloadFile: (page, path) => void download(`/api/files/raw?${q({ path: text(path, 'chemin'), download: '1' })}`),
	downloadFolder: async (page, dir) => {
		const params = q({ dir: text(dir ?? '', 'dossier') })
		await api(page, `/api/files/zip?${params}&check=1`)
		download(`/api/files/zip?${params}`)
	},
	mention: (page, path) =>
		void document.dispatchEvent(new CustomEvent('anim:mention', { detail: { path: text(path, 'chemin') } })),

	// Vidéos, sessions, the message box
	listPlans: (page) => api(page, '/api/plans'),
	listSessions: (page) => api(page, '/api/sessions'),
	startSession: (page, prompt, options = {}) => {
		text(prompt, 'prompt', TEXT_MAX)
		const project = options?.project == null ? null : nomOf(options.project)
		startable()
		// Handed to the new session's box once the server shows it (drafts.js) : written now, the
		// `reset` that follows would leave it with the session shown before.
		document.dispatchEvent(new CustomEvent('anim:carry', { detail: { text: prompt, from: null, append: true } }))
		newSession(project)
	},
	openSession: (page, id) => {
		text(id, 'session', 100)
		startable()
		resumeSession(id)
	},
	insertInPrompt: (page, value) => compose(text(value, 'texte', TEXT_MAX)),

	// Projets
	listProjects: (page) => api(page, '/api/projects'),
	createProject: (page, title) =>
		api(page, '/api/projects', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ title: text(title, 'titre', 120) }),
		}),
	deleteProject: async (page, nom) => {
		nomOf(nom)
		await confirmed(
			page,
			`Supprimer le projet « ${nom} » ?`,
			`Le dossier projects/${nom}/ sera effacé ; ses sessions passent dans « Sans projet ».`,
		)
		return api(page, projectPath(nom), { method: 'DELETE' })
	},
	/** Moves session `id` to project `nom`, or out of any project with null. */
	moveSession: async (page, id, nom) => {
		text(id, 'session', 100)
		if (nom != null) return api(page, projectPath(nomOf(nom), 'sessions', id), { method: 'PUT' })
		for (const p of await api(page, '/api/projects')) {
			if (p.sessions.includes(id)) await api(page, projectPath(p.nom, 'sessions', id), { method: 'DELETE' })
		}
	},
	tagItem: (page, nom, kind, item) => {
		if (!Object.hasOwn(TAG_KINDS, kind)) throw new Refused(`type : animation, page ou plan, pas ${kind}`)
		return api(page, projectPath(nomOf(nom), TAG_KINDS[kind], name(item)), { method: 'PUT' })
	},
	untagItem: (page, nom, kind, item) => {
		if (!Object.hasOwn(TAG_KINDS, kind)) throw new Refused(`type : animation, page ou plan, pas ${kind}`)
		return api(page, projectPath(nomOf(nom), TAG_KINDS[kind], name(item)), { method: 'DELETE' })
	},

	// Pages, views, info
	listPages: (page) => api(page, '/api/pages'),
	openPage: (page, other) => void openPage(name(other, 'page')),
	openView: (page, view) => {
		if (!VIEWS[view]) throw new Refused(`vue : preview, gallery, files, videos ou pages, pas ${view}`)
		openPanel(view)
	},
	studioInfo: (page) => api(page, '/api/info'),
}

/** The page shown in the frame whose window is `source`, or null. */
function pageOf(source) {
	if (!source) return null
	for (const frame of document.querySelectorAll('iframe.page-frame[data-page]')) {
		if (frame.contentWindow === source) return frame.dataset.page
	}
	return null
}

/** Runs call `m` of `page` and posts the result back to its frame `source`. */
async function answer(source, page, m) {
	const reply = { type: 'pages:result', id: m.id }
	try {
		if (!Object.hasOwn(FNS, m.fn)) throw new Refused(`fonction inconnue : ${m.fn}`)
		const args = Array.isArray(m.args) ? m.args : []
		reply.value = (await FNS[m.fn](page, ...args)) ?? null
		reply.ok = true
	} catch (e) {
		reply.ok = false
		reply.error = String(e?.message || e)
	}
	source.postMessage(reply, PREVIEW)
}

window.addEventListener('message', (e) => {
	if (e.origin !== PREVIEW) return
	const source = e.source
	const page = pageOf(source)
	if (page === null) return
	const m = e.data || {}
	const type = m.type
	// pages-runtime 1's two messages, still sent by pages written before runtime 2.
	if (type === 'pages:open-animation' || type === 'pages:insert') {
		try {
			if (type === 'pages:open-animation') FNS.openAnimation(page, m.name)
			else FNS.insertInPrompt(page, m.text)
		} catch {}
	} else if (type === 'pages:call' && (typeof m.id === 'number' || typeof m.id === 'string')) answer(source, page, m)
})
