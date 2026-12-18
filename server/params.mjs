// The Réglages tab's save : PUT /api/animations/<name>/params writes the
// values the page sends to work/animations/<name>/params.json, and nothing
// else. The runtime (runtime/anim-runtime.js) reads that file and checks
// each value against the animation's definitions ; here a value only has to
// be a JSON scalar.

import { randomBytes } from 'node:crypto'
import { rename, stat, unlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { resolveInside } from './files.mjs'
import { originAllowed } from './origin.mjs'

const WORK = process.env.WORK_DIR || '/work'
const ROUTE = /^\/api\/animations\/([^/]+)\/params$/
export const MAX_PARAMS = 64 * 1024

function json(res, status, body) {
	res.writeHead(status, {
		'content-type': 'application/json',
		'cache-control': 'no-store',
		'x-content-type-options': 'nosniff',
	})
	res.end(JSON.stringify(body))
}

/** The animation folder's name : one segment, the Files API's rule. */
function animationName(raw) {
	let name
	try {
		name = decodeURIComponent(raw)
	} catch {
		return null
	}
	if (name === '.' || name === '..' || Buffer.byteLength(name) > 255 || !/^[^/\\\0]+$/.test(name)) return null
	return name
}

function readBody(req) {
	return new Promise((resolve, reject) => {
		let body = ''
		req.setEncoding('utf8')
		req.on('data', (chunk) => {
			body += chunk
			if (body.length > MAX_PARAMS) {
				req.destroy()
				reject(Object.assign(new Error('too large'), { status: 413 }))
			}
		})
		req.on('end', () => resolve(body))
		req.on('error', reject)
	})
}

/** A plain object whose values are strings, finite numbers or booleans ; null otherwise. */
export function checkValues(values) {
	if (!values || typeof values !== 'object' || Array.isArray(values)) return null
	for (const id in values) {
		const v = values[id]
		if (typeof v !== 'string' && typeof v !== 'boolean' && !(typeof v === 'number' && Number.isFinite(v))) return null
	}
	return values
}

async function save(req, res, name, work) {
	if (!(req.headers['content-type'] || '').startsWith('application/json')) return json(res, 415, { error: 'json only' })
	if (Number(req.headers['content-length']) > MAX_PARAMS) return json(res, 413, { error: 'too large' })
	let values
	try {
		values = checkValues(JSON.parse(await readBody(req)))
	} catch (e) {
		return json(res, e.status || 400, { error: e.status ? 'too large' : 'bad json' })
	}
	if (!values) return json(res, 400, { error: 'values must be strings, numbers or booleans' })
	// The folder itself, not a link to elsewhere in /work.
	const rel = `animations/${name}`
	let dir
	try {
		dir = await resolveInside(work, rel)
	} catch {
		return json(res, 404, { error: 'no such animation' })
	}
	if (dir.rel !== rel || !(await stat(dir.real)).isDirectory()) return json(res, 404, { error: 'no such animation' })
	// Written aside then renamed : a params.json that is a link is replaced, never followed.
	const tmp = join(dir.real, `.params-${randomBytes(6).toString('hex')}.part`)
	try {
		await writeFile(tmp, `${JSON.stringify(values, null, '\t')}\n`, { flag: 'wx' })
		await rename(tmp, join(dir.real, 'params.json'))
	} catch (e) {
		await unlink(tmp).catch(() => {})
		throw e
	}
	json(res, 200, { path: `${rel}/params.json` })
}

/** The page server's handler for the params route : true when handled. Checks Origin itself. */
export function handleParams(req, res, path, work = WORK) {
	const m = ROUTE.exec(path)
	if (!m) return false
	const name = animationName(m[1])
	if (!originAllowed(req, { unsafe: true })) json(res, 403, { error: 'origin refused' })
	else if (req.method !== 'PUT') json(res, 405, { error: 'PUT only' })
	else if (!name) json(res, 400, { error: 'invalid name' })
	else
		save(req, res, name, work).catch((e) => {
			if (res.headersSent) return res.destroy()
			console.error(`params: ${e.message}`)
			json(res, 500, { error: 'failed' })
		})
	return true
}
