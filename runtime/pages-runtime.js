// pages-runtime 3
// Helpers for a page : a mini-app in /work/pages/<nom>/, opened beside the
// chat in anim-studio. Import it from the page :
//
//   import { readFile, writeFile } from '/pages-runtime.js'
//
// Files of the page's own folder (paths relative to /work/pages/<nom>/) :
//   readFile(path, as = 'text')  → text ; as 'json' | 'blob' | 'arrayBuffer'
//   writeFile(path, data)        → string, Blob, ArrayBuffer or typed array as is ;
//                                  anything else as JSON. Folders are created.
//                                  16 MB per file at most.
//   listFiles(dir = '')          → { dir, entries: [{ name, kind: 'file'|'dir', size, mtime }] }
//   deleteFile(path)             → a file, or a folder with its content
// All of /work, read-only (paths relative to /work) :
//   readWork(path, as = 'text'), listWork(dir = '')
// The studio around the page — what the person can do in it, asked of the
// studio page (a promise each ; an Error with the reason when refused) :
//   Animations : listAnimations() → [{ name, mtime, … }] ; openAnimation(nom)
//     → opens it in Aperçu ; writeParams(nom, values) → its params.json ;
//     deleteAnimation(nom) ; exportAnimation(nom, { format: 'mp4'|'webm',
//     values, toDisk, fill, fps: 24|25|30|50|60 }) → the job, queued in
//     « Exports » (values : the saved settings when left out ; fps : the
//     animation's own when left out) ; listExports() → this page's jobs
//     [{ id, state, progress, text, … }] ; cancelExport(id) ; listReferences()
//   Files of /work : writeWork(path, data, { overwrite, mtime }) → text, Blob or
//     ArrayBuffer, into an existing folder (mtime : a text file's mtime from
//     listWork ; refused if it changed since — Fichiers' editor check) ; uploadWork(file, { dir = 'uploads',
//     name }) → { path } (a taken name gets -2, -3…) ; deleteWork(path) ;
//     downloadFile(path) ; downloadFolder(dir) (a zip) ; mention(path) → @path
//     in the message box
//   Sessions : listPlans() (Vidéos) ; listSessions() ; startSession(prompt,
//     { project }) → a new session (in that project when given), the prompt in
//     the message box, NOT sent : the person presses Envoyer ; openSession(id) ;
//     insertInPrompt(text) → after what is typed, not sent
//   Projets : listProjects() → [{ nom, title, sessions, animations, pages,
//     plans }] ; createProject(title) → { nom, … } ; moveSession(id, nom | null) ;
//     tagItem(nom, 'animation' | 'page' | 'plan', name) ; untagItem(…) ;
//     deleteProject(nom) (refused when its folder holds more than an unwritten
//     CLAUDE.md)
//   Pages and views : listPages() ; openPage(nom) ; openView('preview' |
//     'gallery' | 'files' | 'videos' | 'pages') ; studioInfo() → { version }
// A deletion shows the person a confirmation naming the page and the path ;
// refused when they cancel. Out of reach : the token, Sites autorisés, the
// Terminal, Stop, Claude's questions, and the files ruling Claude's
// permissions (.claude/settings*.json, .claude/agents/, .mcp.json).
//
// Each own-folder and /work read returns a promise and throws an Error
// carrying the server's answer when refused. Symbolic links are refused. The
// page cannot reach the internet.

export const pageName = decodeURIComponent(location.pathname.split('/')[2] || '')
const base = `/_pages/${encodeURIComponent(pageName)}`
const studio = `${location.protocol}//${location.hostname}:${Number(location.port) - 1}`

const enc = (path) => String(path).split('/').map(encodeURIComponent).join('/')

async function call(url, init) {
	const res = await fetch(url, init)
	if (!res.ok) {
		let error = res.statusText
		try {
			error = (await res.json()).error || error
		} catch {}
		throw new Error(`${init?.method || 'GET'} ${url} : ${res.status} ${error}`)
	}
	return res
}

function as(res, type) {
	if (type === 'json') return res.json()
	if (type === 'blob') return res.blob()
	if (type === 'arrayBuffer') return res.arrayBuffer()
	return res.text()
}

export const readFile = async (path, type = 'text') => as(await call(`${base}/files/${enc(path)}`), type)
export const listFiles = async (dir = '') => (await call(`${base}/files/${enc(dir)}`)).json()
export const deleteFile = async (path) => (await call(`${base}/files/${enc(path)}`, { method: 'DELETE' })).json()
export const readWork = async (path, type = 'text') => as(await call(`${base}/work/${enc(path)}`), type)
export const listWork = async (dir = '') => (await call(`${base}/work/${enc(dir)}`)).json()

export async function writeFile(path, data) {
	const raw =
		typeof data === 'string' || data instanceof Blob || data instanceof ArrayBuffer || ArrayBuffer.isView(data)
	const body = raw ? data : JSON.stringify(data, null, '\t')
	return (await call(`${base}/files/${enc(path)}`, { method: 'PUT', body })).json()
}

export function openAnimation(nom) {
	parent.postMessage({ type: 'pages:open-animation', name: String(nom) }, studio)
}

export function insertInPrompt(text) {
	parent.postMessage({ type: 'pages:insert', text: String(text) }, studio)
}

// ── calls answered by the studio page (web/page-bridge.js) ───────────────

const waiting = {}
let seq = 0

function onResult(e) {
	const m = e.data
	if (e.source !== parent || e.origin !== studio || m?.type !== 'pages:result' || !waiting[m.id]) return
	const { resolve, reject } = waiting[m.id]
	delete waiting[m.id]
	if (m.ok) resolve(m.value)
	else reject(new Error(m.error))
}

function ask(fn, ...args) {
	if (parent === globalThis) return Promise.reject(new Error(`${fn} : la page n'est pas ouverte dans anim-studio`))
	if (!seq) globalThis.addEventListener('message', onResult)
	const id = ++seq
	return new Promise((resolve, reject) => {
		waiting[id] = { resolve, reject }
		parent.postMessage({ type: 'pages:call', id, fn, args }, studio)
	})
}

export const listAnimations = () => ask('listAnimations')
export const listReferences = () => ask('listReferences')
export const writeParams = (nom, values) => ask('writeParams', nom, values)
export const deleteAnimation = (nom) => ask('deleteAnimation', nom)
export const exportAnimation = (nom, options = {}) => ask('exportAnimation', nom, options)
export const listExports = () => ask('listExports')
export const cancelExport = (id) => ask('cancelExport', id)
export function writeWork(path, data, options = {}) {
	const raw =
		typeof data === 'string' || data instanceof Blob || data instanceof ArrayBuffer || ArrayBuffer.isView(data)
	return ask('writeWork', path, raw ? data : JSON.stringify(data, null, '\t'), options)
}
export const uploadWork = (file, options = {}) => ask('uploadWork', file, options)
export const deleteWork = (path) => ask('deleteWork', path)
export const downloadFile = (path) => ask('downloadFile', path)
export const downloadFolder = (dir = '') => ask('downloadFolder', dir)
export const mention = (path) => ask('mention', path)
export const listPlans = () => ask('listPlans')
export const listSessions = () => ask('listSessions')
export const startSession = (prompt, options = {}) => ask('startSession', String(prompt), options)
export const openSession = (id) => ask('openSession', id)
export const listProjects = () => ask('listProjects')
export const createProject = (title) => ask('createProject', title)
export const deleteProject = (nom) => ask('deleteProject', nom)
export const moveSession = (id, nom) => ask('moveSession', id, nom ?? null)
export const tagItem = (nom, kind, name) => ask('tagItem', nom, kind, name)
export const untagItem = (nom, kind, name) => ask('untagItem', nom, kind, name)
export const listPages = () => ask('listPages')
export const openPage = (nom) => ask('openPage', nom)
export const openView = (view) => ask('openView', view)
export const studioInfo = () => ask('studioInfo')
