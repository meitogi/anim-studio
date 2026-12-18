// anim-studio gateway — the only container that touches both networks.
//
//   external interface : 26300 / 26301  reverse proxy (HTTP + WebSocket) → app
//                        26302          Network page + its admin API
//   internal interface : 3128           CONNECT proxy with an allowlist (app's HTTPS_PROXY)
//
// The app container sits on an `internal: true` network : the CONNECT proxy
// is its only way out, and the Network page is bound where it cannot reach.
// Zero dependencies on purpose — this file is the security boundary.

import http from 'node:http'
import net from 'node:net'
import dns from 'node:dns/promises'
import os from 'node:os'
import { readFileSync, writeFileSync, renameSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createUpdater, handleUpdate, loadPublicKey, RELEASE_URL } from './update.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))

export const PORTS = { page: 26300, preview: 26301, admin: 26302, proxy: 3128 }

// The gateway is part of anim-studio core : its version is core's, core/VERSION
// one level up, in the repo as in the image (/opt/core, baked by
// gateway/Dockerfile). The page compares it with the core the app runs on.
export const VERSION = (() => {
	try {
		return readFileSync(join(HERE, '..', 'core', 'VERSION'), 'utf8').trim() || null
	} catch {
		return null
	}
})()

// ── allowlist ───────────────────────────────────────────────────────────

/** `host # reason` lines → lower-case host names ; comments and blanks dropped. */
export function parseAllowlist(text) {
	const hosts = []
	for (const line of text.split('\n')) {
		const host = line.replace(/#.*/, '').trim().toLowerCase()
		if (host) hosts.push(host)
	}
	return hosts
}

/** `host` is allowed by an exact entry, or by a `*.parent` entry for one of its subdomains. */
export function hostMatches(host, entries) {
	for (const entry of entries) {
		if (entry === host) return true
		if (entry.startsWith('*.') && host.endsWith(entry.slice(1))) return true
	}
	return false
}

const HOST_RE = /^(\*\.)?([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z0-9]([a-z0-9-]*[a-z0-9])?$/

export function validHost(host) {
	return typeof host === 'string' && host.length <= 253 && (HOST_RE.test(host) || net.isIPv4(host))
}

// ── private addresses ───────────────────────────────────────────────────

const V4_BLOCKS = [
	['0.0.0.0', 8],
	['10.0.0.0', 8],
	['100.64.0.0', 10],
	['127.0.0.0', 8],
	['169.254.0.0', 16],
	['172.16.0.0', 12],
	['192.0.0.0', 24],
	['192.0.2.0', 24],
	['192.168.0.0', 16],
	['198.18.0.0', 15],
	['198.51.100.0', 24],
	['203.0.113.0', 24],
	['224.0.0.0', 4],
	['240.0.0.0', 4],
]

const v4ToInt = (ip) => ip.split('.').reduce((n, part) => n * 256 + Number(part), 0)

/** True for every address that is not a public unicast one — loopback, RFC 1918, link-local, CGNAT, ULA… */
export function isPrivateAddress(ip) {
	if (net.isIPv4(ip)) {
		const n = v4ToInt(ip)
		for (const [base, bits] of V4_BLOCKS) {
			const size = 2 ** (32 - bits)
			const start = v4ToInt(base)
			if (n >= start && n < start + size) return true
		}
		return false
	}
	if (net.isIPv6(ip)) {
		const lower = ip.toLowerCase()
		const mapped = lower.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/)
		if (mapped) return isPrivateAddress(mapped[1])
		// Only global unicast (2000::/3) is public ; documentation range excluded.
		const first = parseInt(lower.split(':')[0] || '0', 16)
		if (first < 0x2000 || first > 0x3fff) return true
		return lower.startsWith('2001:db8:')
	}
	return true
}

// ── Origin / Host checks ────────────────────────────────────────────────

const LOOPBACK_NAMES = { localhost: true, '127.0.0.1': true, '[::1]': true }

/**
 * Same rule as the app server : the Host must be a loopback name (DNS
 * rebinding), and a state-changing request must carry an Origin equal to
 * that Host. A GET without Origin passes only when the browser says it is
 * same-origin.
 */
export function originAllowed(req, { unsafe }) {
	const host = req.headers.host || ''
	const hostname = host.replace(/:\d+$/, '')
	if (!LOOPBACK_NAMES[hostname]) return false
	const origin = req.headers.origin
	if (origin !== undefined) return origin === `http://${host}`
	if (unsafe) return false
	return req.headers['sec-fetch-site'] === 'same-origin'
}

// ── state ───────────────────────────────────────────────────────────────

export function createState({ baseHosts, dataFile }) {
	let saved = { added: [], removed: [] }
	try {
		saved = { ...saved, ...JSON.parse(readFileSync(dataFile, 'utf8')) }
	} catch {}
	const session = []
	// host → { host, reason, count, first, last }
	const refusals = {}

	const persist = () => {
		mkdirSync(dirname(dataFile), { recursive: true })
		writeFileSync(`${dataFile}.tmp`, JSON.stringify(saved, null, 2))
		renameSync(`${dataFile}.tmp`, dataFile)
	}

	const allowedEntries = () => {
		const out = []
		for (const h of baseHosts) if (!saved.removed.includes(h)) out.push({ host: h, scope: 'base' })
		for (const h of saved.added) out.push({ host: h, scope: 'always' })
		for (const h of session) out.push({ host: h, scope: 'session' })
		return out
	}

	const without = (list, host) => {
		const i = list.indexOf(host)
		if (i !== -1) list.splice(i, 1)
	}

	return {
		allowed(host) {
			const entries = allowedEntries()
			const hosts = []
			for (const e of entries) hosts.push(e.host)
			return hostMatches(host, hosts)
		},
		refuse(host, reason) {
			const now = new Date().toISOString()
			const r = refusals[host] || (refusals[host] = { host, reason, count: 0, first: now, last: now })
			r.count++
			r.last = now
			r.reason = reason
			console.log(JSON.stringify({ at: now, event: 'refused', host, reason, count: r.count }))
		},
		allow(host, scope) {
			if (scope === 'always') {
				without(session, host)
				without(saved.removed, host)
				if (!baseHosts.includes(host) && !saved.added.includes(host)) saved.added.push(host)
				persist()
			} else if (!this.allowed(host)) session.push(host)
			delete refusals[host]
			console.log(JSON.stringify({ at: new Date().toISOString(), event: 'allowed', host, scope }))
		},
		remove(host) {
			without(session, host)
			if (saved.added.includes(host)) without(saved.added, host)
			else if (baseHosts.includes(host) && !saved.removed.includes(host)) saved.removed.push(host)
			persist()
			console.log(JSON.stringify({ at: new Date().toISOString(), event: 'removed', host }))
		},
		/** Refusals the user can act on : hosts still not allowed. */
		pendingRefusals() {
			const out = []
			for (const h in refusals) if (refusals[h].reason === 'not-allowed') out.push(refusals[h])
			return out
		},
		snapshot() {
			const all = []
			for (const h in refusals) all.push(refusals[h])
			all.sort((a, b) => (a.last < b.last ? 1 : -1))
			return { refusals: all, allowed: allowedEntries() }
		},
	}
}

// ── CONNECT proxy ───────────────────────────────────────────────────────

const REFUSAL_BODY = (host) =>
	`anim-studio gateway: access to ${host} is blocked.\n` +
	'Tell the user, who can allow it on the « Sites autorisés » page if they trust it.\n'

function refuseSocket(socket, status, host) {
	const body = REFUSAL_BODY(host)
	socket.end(
		`HTTP/1.1 ${status}\r\nContent-Type: text/plain; charset=utf-8\r\n` +
			`Content-Length: ${Buffer.byteLength(body)}\r\nConnection: close\r\n\r\n${body}`,
	)
}

/** Splits `host:port` / `[v6]:port`. */
export function splitTarget(target) {
	const m = /^\[([^\]]+)\]:(\d+)$/.exec(target) || /^([^:]+):(\d+)$/.exec(target)
	if (!m) return null
	return { host: m[1].toLowerCase().replace(/\.$/, ''), port: Number(m[2]) }
}

export function createProxy(state, { lookup = dns.lookup } = {}) {
	const server = http.createServer((req, res) => {
		// Plain-HTTP proxying is not offered : everything allowed is HTTPS.
		let host = '?'
		try {
			host = new URL(req.url).hostname
		} catch {}
		state.refuse(host, 'plain-http')
		res.writeHead(403, { 'content-type': 'text/plain; charset=utf-8' })
		res.end(REFUSAL_BODY(host))
	})
	server.on('connect', async (req, client, head) => {
		client.on('error', () => {})
		const target = splitTarget(req.url)
		if (!target) return refuseSocket(client, '400 Bad Request', req.url)
		const { host, port } = target
		if (port !== 443) {
			state.refuse(`${host}:${port}`, 'port')
			return refuseSocket(client, '403 Forbidden', `${host}:${port}`)
		}
		if (net.isIP(host) && isPrivateAddress(host)) {
			state.refuse(host, 'private-address')
			return refuseSocket(client, '403 Forbidden', host)
		}
		if (!state.allowed(host)) {
			state.refuse(host, 'not-allowed')
			return refuseSocket(client, '403 Forbidden', host)
		}
		let addresses
		try {
			addresses = net.isIP(host) ? [{ address: host }] : await lookup(host, { all: true })
		} catch {
			return refuseSocket(client, '502 Bad Gateway', host)
		}
		// Every address must be public : a name that resolves to a private
		// address (rebinding, or the gateway itself) is refused outright.
		for (const a of addresses) {
			if (isPrivateAddress(a.address)) {
				state.refuse(host, 'private-address')
				return refuseSocket(client, '403 Forbidden', host)
			}
		}
		// Connect to the address that was checked, not to the name again.
		const upstream = net.connect(port, addresses[0].address, () => {
			client.write('HTTP/1.1 200 Connection Established\r\n\r\n')
			if (head.length) upstream.write(head)
			upstream.pipe(client)
			client.pipe(upstream)
		})
		upstream.on('error', () => {
			if (!client.destroyed) refuseSocket(client, '502 Bad Gateway', host)
		})
		client.on('close', () => upstream.destroy())
	})
	return server
}

// ── reverse proxy (page, preview) ───────────────────────────────────────

const STARTING_PAGE =
	'<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="2">' +
	'<title>anim-studio</title><body style="font:16px system-ui;padding:2rem">anim-studio démarre…</body>'

// The install lines (web/version.js COMMANDS / UNIX_COMMANDS, kept equal by test/gateway.test.mjs) :
// the gateway image holds no copy of web/.
export const INSTALL_LINES = [
	['Windows, dans PowerShell', 'irm https://raw.githubusercontent.com/meitogi/anim-studio/main/install.ps1 | iex'],
	[
		'macOS ou Linux, dans un terminal',
		'curl -fsSL https://raw.githubusercontent.com/meitogi/anim-studio/main/install.sh | bash',
	],
]
// app unreachable for longer than this : not a slow start any more.
export const STUCK_AFTER = 30_000

const escapeHtml = (text) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

/** The page shown when app has not answered for STUCK_AFTER : most often its folder
 *  (work, claude : binds that must exist) was moved, renamed or deleted. `dir` is the
 *  host folder from .env (ANIM_STUDIO_DIR), display only. Slow refresh : the lines can be copied. */
export function stuckPage(dir) {
	const where = dir ? ` : <code>${escapeHtml(dir)}</code>` : ''
	const lines = INSTALL_LINES.map(([label, line]) => `<p>${label} :</p><pre>${escapeHtml(line)}</pre>`).join('')
	return (
		'<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="15">' +
		'<title>anim-studio</title><body style="font:16px system-ui;padding:2rem;max-width:48rem">' +
		'<h1 style="font-size:1.3rem">Le studio ne démarre pas.</h1>' +
		`<p>Le plus souvent, son dossier a été déplacé, renommé ou supprimé${where}.</p>` +
		"<p>Remets-le à cette place, ou relance la ligne d'installation : elle le retrouve et te demande son nouveau chemin.</p>" +
		`${lines}</body>`
	)
}

export function createReverseProxy({ appHost, appPort, state, dir = null, now = Date.now, updater = null }) {
	let downSince = 0
	const server = http.createServer((req, res) => {
		// The update button (gateway/update.mjs) : the page's own origin only.
		if (updater && (req.url || '').split('?')[0] === '/_gateway/update') {
			if (!originAllowed(req, { unsafe: req.method !== 'GET' })) {
				res.writeHead(403, { 'content-type': 'application/json' })
				return res.end('{"error":"origin refused"}')
			}
			return handleUpdate(req, res, updater)
		}
		if (state && req.method === 'GET' && req.url === '/_gateway/status') {
			res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' })
			return res.end(JSON.stringify({ refusals: state.pendingRefusals().length }))
		}
		if (state && req.method === 'GET' && req.url === '/_gateway/version') {
			res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' })
			return res.end(JSON.stringify({ version: VERSION }))
		}
		const upstream = http.request(
			{ host: appHost, port: appPort, method: req.method, path: req.url, headers: req.headers },
			(upRes) => {
				downSince = 0
				res.writeHead(upRes.statusCode, upRes.headers)
				upRes.pipe(res)
			},
		)
		upstream.on('error', () => {
			if (!downSince) downSince = now()
			if (!res.headersSent) res.writeHead(502, { 'content-type': 'text/html; charset=utf-8' })
			res.end(now() - downSince > STUCK_AFTER ? stuckPage(dir) : STARTING_PAGE)
		})
		req.pipe(upstream)
	})
	server.on('upgrade', (req, socket, head) => {
		socket.on('error', () => {})
		const upstream = net.connect(appPort, appHost, () => {
			let raw = `${req.method} ${req.url} HTTP/${req.httpVersion}\r\n`
			const h = req.rawHeaders
			for (let i = 0; i < h.length; i += 2) raw += `${h[i]}: ${h[i + 1]}\r\n`
			upstream.write(`${raw}\r\n`)
			if (head.length) upstream.write(head)
			upstream.pipe(socket)
			socket.pipe(upstream)
		})
		upstream.on('error', () => socket.destroy())
		socket.on('close', () => upstream.destroy())
	})
	return server
}

// ── Network page + admin API ────────────────────────────────────────────

const SECURITY_HEADERS = {
	'content-security-policy': "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
	'x-frame-options': 'DENY',
	'x-content-type-options': 'nosniff',
	'referrer-policy': 'no-referrer',
	'cache-control': 'no-store',
}

const STATIC = {
	'/': ['network.html', 'text/html; charset=utf-8'],
	'/network.js': ['network.js', 'text/javascript; charset=utf-8'],
	'/network.css': ['network.css', 'text/css; charset=utf-8'],
}

function readJson(req, limit = 4096) {
	return new Promise((resolve, reject) => {
		let body = ''
		req.setEncoding('utf8')
		req.on('data', (chunk) => {
			body += chunk
			if (body.length > limit) reject(new Error('too large'))
		})
		req.on('end', () => {
			try {
				resolve(JSON.parse(body || '{}'))
			} catch (e) {
				reject(e)
			}
		})
		req.on('error', reject)
	})
}

export function createAdmin(state, { staticDir = HERE } = {}) {
	return http.createServer(async (req, res) => {
		const send = (status, body, type = 'application/json') => {
			res.writeHead(status, { ...SECURITY_HEADERS, 'content-type': type })
			res.end(typeof body === 'string' ? body : JSON.stringify(body))
		}
		const unsafe = req.method !== 'GET' && req.method !== 'HEAD'
		const path = (req.url || '/').split('?')[0]
		const isApi = path.startsWith('/api/')
		// Static files need only the Host check ; the API needs the full Origin rule.
		const hostOk = LOOPBACK_NAMES[(req.headers.host || '').replace(/:\d+$/, '')]
		if (!hostOk || ((isApi || unsafe) && !originAllowed(req, { unsafe }))) {
			return send(403, { error: 'origin refused' })
		}
		const file = STATIC[path]
		if (file && req.method === 'GET') {
			return send(200, readFileSync(join(staticDir, file[0]), 'utf8'), file[1])
		}
		if (path === '/api/state' && req.method === 'GET') return send(200, state.snapshot())
		if ((path === '/api/allow' || path === '/api/remove') && req.method === 'POST') {
			if (!(req.headers['content-type'] || '').startsWith('application/json')) {
				return send(415, { error: 'json only' })
			}
			let body
			try {
				body = await readJson(req)
			} catch {
				return send(400, { error: 'bad json' })
			}
			const host = String(body.host || '').toLowerCase()
			if (!validHost(host)) return send(400, { error: 'invalid host' })
			if (path === '/api/allow') state.allow(host, body.scope === 'always' ? 'always' : 'session')
			else state.remove(host)
			return send(200, state.snapshot())
		}
		send(404, { error: 'not found' })
	})
}

// ── interfaces ──────────────────────────────────────────────────────────

/**
 * The external interface is the one carrying the default route ; the
 * internal network (`internal: true`) has none. Env overrides exist for
 * tests and for running outside compose.
 */
export function detectAddresses() {
	const external = process.env.GATEWAY_EXTERNAL_ADDR
	const internal = process.env.GATEWAY_INTERNAL_ADDR
	if (external && internal) return { external, internal }
	let routeIf = ''
	for (const line of readFileSync('/proc/net/route', 'utf8').split('\n').slice(1)) {
		const f = line.trim().split(/\s+/)
		if (f[1] === '00000000') routeIf = f[0]
	}
	const ifs = os.networkInterfaces()
	let ext = ''
	let int = ''
	for (const name in ifs) {
		for (const a of ifs[name]) {
			if (a.internal || a.family !== 'IPv4') continue
			if (name === routeIf) ext = a.address
			else int = a.address
		}
	}
	if (!ext || !int) throw new Error(`cannot tell the two networks apart (default route on "${routeIf}")`)
	return { external: ext, internal: int }
}

// ── main ────────────────────────────────────────────────────────────────

function listen(server, port, host, label) {
	server.listen(port, host, () => console.log(JSON.stringify({ event: 'listening', label, host, port })))
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const appHost = process.env.APP_HOST || 'app'
	const state = createState({
		baseHosts: parseAllowlist(readFileSync(join(HERE, 'allowlist.txt'), 'utf8')),
		dataFile: join(process.env.GATEWAY_DATA || '/data', 'allowlist.json'),
	})
	const { external, internal } = detectAddresses()
	// The app-code volume (compose.release.yaml) ; ANIM_STUDIO_UPDATE_URL serves a release from elsewhere (a local test) : the signature still decides.
	const updater = createUpdater({
		dir: process.env.APP_CODE_DIR || '/app-code',
		publicKey: loadPublicKey(join(HERE, '..', 'core', 'update.pub')),
		coreVersion: VERSION,
		baseUrl: process.env.ANIM_STUDIO_UPDATE_URL || RELEASE_URL,
	})
	listen(
		createReverseProxy({ appHost, appPort: PORTS.page, state, dir: process.env.ANIM_STUDIO_DIR || null, updater }),
		PORTS.page,
		external,
		'page',
	)
	listen(createReverseProxy({ appHost, appPort: PORTS.preview }), PORTS.preview, external, 'preview')
	listen(createAdmin(state), PORTS.admin, external, 'network-page')
	listen(createProxy(state), PORTS.proxy, internal, 'egress-proxy')
	process.on('SIGTERM', () => process.exit(0))
}
