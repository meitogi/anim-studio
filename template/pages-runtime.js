// pages-runtime 1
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
// The studio around the page :
//   openAnimation(nom)  → opens /work/animations/<nom>/ in Aperçu
//   insertInPrompt(text) → adds text to the message box ; the person sends it
//
// Each call returns a promise and throws an Error carrying the server's
// answer when refused. Symbolic links are refused. The page cannot reach the
// internet, nor write outside its folder.

export const pageName = decodeURIComponent(location.pathname.split('/')[2] || '')
const base = `/_pages/${encodeURIComponent(pageName)}`
const studio = `${location.protocol}//${location.hostname}:${Number(location.port) - 1}`

const enc = path => String(path).split('/').map(encodeURIComponent).join('/')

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
export const deleteFile = async path => (await call(`${base}/files/${enc(path)}`, { method: 'DELETE' })).json()
export const readWork = async (path, type = 'text') => as(await call(`${base}/work/${enc(path)}`), type)
export const listWork = async (dir = '') => (await call(`${base}/work/${enc(dir)}`)).json()

export async function writeFile(path, data) {
	const raw = typeof data === 'string' || data instanceof Blob || data instanceof ArrayBuffer || ArrayBuffer.isView(data)
	const body = raw ? data : JSON.stringify(data, null, '\t')
	return (await call(`${base}/files/${enc(path)}`, { method: 'PUT', body })).json()
}

export function openAnimation(nom) {
	parent.postMessage({ type: 'pages:open-animation', name: String(nom) }, studio)
}

export function insertInPrompt(text) {
	parent.postMessage({ type: 'pages:insert', text: String(text) }, studio)
}
