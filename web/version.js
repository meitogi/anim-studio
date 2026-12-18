// Version in the header, the update check and the « Lancer / mettre à jour »
// tab of Aide (help.js). The header shows the app alone (« anim-studio 0.2.0 »),
// core's number on hover ; both, copyable, at the top of the Aide's tab.
// The update check asks the gateway first (GET /_gateway/update : a signed
// release the « Mettre à jour » panel installs, update.js) ; when it has none
// to offer, GitHub's tags from this browser, the install command then updates.
//
// COMMANDS is the one table of PowerShell commands : the panel renders it,
// and the READMEs reuse it (`import { COMMANDS } from './web/version.js'`
// works in Node too — nothing below touches the DOM outside a browser).
// Dev : fake a newer release from the browser console with
//   (await import('/version.js')).applyTags([{ name: 'v9.9.9' }])
// — the page itself never reads a fake tag.

import { openUpdatePanel } from './update.js'

export const RAW_URL = 'https://raw.githubusercontent.com/meitogi/anim-studio/main'
export const INSTALL_URL = `${RAW_URL}/install.ps1`
export const COMPOSE_URL = `${RAW_URL}/compose.release.yaml`
export const TAGS_API = 'https://api.github.com/repos/meitogi/anim-studio/tags?per_page=100'
export const TAGS_PAGE = 'https://github.com/meitogi/anim-studio/tags'
export const PAGE_PORT = 24300
// The default folder of install.ps1 (it asks, and remembers the answer) ; every
// command names its compose.yaml, so they work from any folder. The panel shows
// the real folder when /api/info knows it (launchCommands).
export const INSTALL_DIR = '$HOME\\anim-studio'
const COMPOSE = `docker compose -f "${INSTALL_DIR}\\compose.yaml"`

export const COMMANDS = [
	{ id: 'install', label: 'Installer ou mettre à jour', command: `irm ${INSTALL_URL} | iex` },
	{ id: 'open', label: 'Ouvrir la page', command: `start http://127.0.0.1:${PAGE_PORT}` },
	{ id: 'folder', label: 'Ouvrir le dossier du studio (work, claude)', command: `explorer "${INSTALL_DIR}"` },
	{ id: 'stop', label: 'Arrêter', command: `${COMPOSE} down` },
	{ id: 'logs', label: 'Voir les journaux', command: `${COMPOSE} logs --tail 100` },
	{
		id: 'console',
		label: 'Claude en console, si la page ne marche plus (demande le token)',
		command: `$env:CLAUDE_CODE_OAUTH_TOKEN = Read-Host "Token"; ${COMPOSE} exec -e CLAUDE_CODE_OAUTH_TOKEN -w /work app claude`,
	},
]

// macOS and Linux (install.sh) : the READMEs, and the panel when the browser runs there.
export const INSTALL_SH_URL = `${RAW_URL}/install.sh`
const UNIX_COMPOSE = 'docker compose -f ~/anim-studio/compose.yaml'
export const UNIX_COMMANDS = [
	{ id: 'install', command: `curl -fsSL ${INSTALL_SH_URL} | bash` },
	{ id: 'open', command: `open http://127.0.0.1:${PAGE_PORT}` },
	{ id: 'folder', command: 'open ~/anim-studio' },
	{ id: 'stop', command: `${UNIX_COMPOSE} down` },
	{ id: 'logs', command: `${UNIX_COMPOSE} logs --tail 100` },
	{
		id: 'console',
		command: `printf 'Token : '; read -rs CLAUDE_CODE_OAUTH_TOKEN; export CLAUDE_CODE_OAUTH_TOKEN; ${UNIX_COMPOSE} exec -e CLAUDE_CODE_OAUTH_TOKEN -w /work app claude`,
	},
]

// ── versions ─────────────────────────────────────────────────────────────

/** 'x.y.z' or 'vx.y.z' → [x, y, z] ; anything else (pre-releases included) → null. */
export function parseVersion(text) {
	const m = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(String(text).trim())
	return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null
}

/** > 0 when a is newer than b ; both from parseVersion. */
export function compareVersions(a, b) {
	return a[0] - b[0] || a[1] - b[1] || a[2] - b[2]
}

/** GitHub tags → the newest release as 'x.y.z', or null. */
export function newestTag(tags) {
	let best = null
	for (const tag of tags) {
		const v = parseVersion(tag && tag.name)
		if (v && (!best || compareVersions(v, best) > 0)) best = v
	}
	return best && best.join('.')
}

/** The newest tag when it is newer than `running`, else null. */
export function updateFrom(tags, running) {
	const newest = newestTag(tags)
	const current = parseVersion(running)
	return newest && current && compareVersions(parseVersion(newest), current) > 0 ? newest : null
}

// ── page ─────────────────────────────────────────────────────────────────

const SIX_HOURS = 6 * 3_600_000
const state = {
	app: null,
	core: null,
	gateway: null,
	fallback: null,
	update: null,
	release: null,
	checked: null,
	failed: false,
}

const $ = (id) => document.getElementById(id)
const timeFr = (d) => d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

function el(tag, cls, text) {
	const node = document.createElement(tag)
	if (cls) node.className = cls
	if (text !== undefined) node.textContent = text
	return node
}

async function getJson(url) {
	const res = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(10_000) })
	if (!res.ok) throw new Error(`HTTP ${res.status}`)
	return res.json()
}

/** « anim-studio 0.2.0 · anim-studio core 1.0.0 » : the line the Aide copies. */
export const versionsLine = (app, core) => `anim-studio ${app || '?'} · anim-studio core ${core || '?'}`

function renderVersions() {
	const { app, core, gateway } = state
	const node = $('version')
	// Beside the name : the app's version alone, on the same line ; core's on hover.
	node.textContent = app || '?'
	node.title = `anim-studio core ${core || '?'}`
	node.setAttribute('aria-label', `${versionsLine(app, core)} — ouvrir Aide › Lancer / mettre à jour`)
	// The gateway is part of core : its number is core's. Two numbers = two installs mixed.
	const mismatch = Boolean(core) && core !== gateway
	node.classList.toggle('version-warn', mismatch)
	const note = $('version-note')
	note.hidden = !mismatch
	note.textContent = gateway
		? 'Le moteur et la passerelle ne viennent pas de la même version : relance l’installation.'
		: 'Version de la passerelle inconnue : relance l’installation.'
	const line = $('launch-versions-text')
	if (line) line.textContent = versionsLine(app, core)
}

function renderUpdate() {
	const button = $('update-available')
	const { update } = state
	button.hidden = !update
	if (update) button.textContent = `Mise à jour disponible (${update})`
	const line = $('update-status')
	if (!line) return
	const at = state.checked ? timeFr(state.checked) : ''
	const back = state.fallback ? ` La ${state.fallback} n’a pas démarré : le studio est revenu à la ${state.app}.` : ''
	if (state.failed)
		line.textContent = `Vérification des mises à jour impossible (hors ligne, dépôt privé ou limite de GitHub atteinte), essai à ${at}.`
	else if (update)
		line.textContent = `La version ${update} est disponible ; tu as la ${state.app}. Vérifié à ${at}.${back}`
	else if (state.checked) line.textContent = `Version ${state.app} à jour, vérifié à ${at}.${back}`
	else line.textContent = 'Vérification des mises à jour en cours…'
}

/** Takes a GitHub tags list and updates the header and panel. Exported for the dev console. */
export function applyTags(tags) {
	state.checked = new Date()
	state.failed = false
	state.update = updateFrom(tags, state.app)
	renderUpdate()
}

/** The gateway's offer when it is newer than the running app, else null. Exported for the tests. */
export function releaseFrom(status, running) {
	const v = status && status.enabled && status.available && parseVersion(status.available.version)
	const current = parseVersion(running)
	return v && current && compareVersions(v, current) > 0 ? status : null
}

async function checkUpdate() {
	// The gateway's signed release first ; GitHub's tags when the gateway offers nothing.
	try {
		const status = await getJson('/_gateway/update')
		if (status.enabled && status.available) {
			state.release = releaseFrom(status, state.app)
			state.checked = new Date()
			state.failed = false
			state.update = state.release && status.available.version
			return renderUpdate()
		}
	} catch {}
	state.release = null
	try {
		applyTags(await getJson(TAGS_API))
	} catch {
		state.checked = new Date()
		state.failed = true
		renderUpdate()
	}
}

async function copy(text, button) {
	try {
		await navigator.clipboard.writeText(text)
		button.textContent = 'Copié'
	} catch {
		button.textContent = 'Sélectionne et copie'
	}
	setTimeout(() => (button.textContent = 'Copier'), 2000)
}

/** A command on its line, with « Copier ». */
function commandRow(command) {
	const copyButton = el('button', '', 'Copier')
	copyButton.type = 'button'
	copyButton.addEventListener('click', () => copy(command, copyButton))
	const row = el('div', 'launch-row')
	row.append(el('code', '', command), copyButton)
	return row
}

/** The panel's commands for this platform : COMMANDS' labels, UNIX_COMMANDS' text on
 *  macOS / Linux ; with `dir` (the folder the install script chose, from /api/info)
 *  in place of the default folder. Display only. */
export function launchCommands(unix, dir) {
	return COMMANDS.map((c, i) => {
		let command = unix ? UNIX_COMMANDS[i].command : c.command
		if (dir) {
			command = unix
				? command.replace(/~\/anim-studio(\/compose\.yaml)?/g, (_, file) => shellPath(dir + (file || '')))
				: command.split(INSTALL_DIR).join(dir)
		}
		return { ...c, command }
	})
}

/** A macOS / Linux path as typed in a terminal : in quotes when it has spaces or other specials. */
const shellPath = (path) => (/^[\w./~@%+=:,-]+$/.test(path) ? path : `"${path}"`)

/** Fills Aide › « Lancer / mettre à jour » : the install line first, then the update state and the other commands. */
function buildLaunch(dir) {
	const box = $('help-launch')
	box.replaceChildren()
	// Both numbers on one line, one Copier : what to give when reporting a problem.
	const versions = el('div', 'launch-versions')
	const text = el('span', '', versionsLine(state.app, state.core))
	text.id = 'launch-versions-text'
	const copyVersions = el('button', 'small', 'Copier')
	copyVersions.type = 'button'
	copyVersions.addEventListener('click', () => copy(versionsLine(state.app, state.core), copyVersions))
	versions.append(text, copyVersions)
	box.append(versions)
	// macOS and Linux get install.sh and the terminal's commands ; the labels are the same.
	const unix = /Mac|Linux|X11/.test(navigator.platform || '')
	const shell = unix ? 'un terminal' : 'PowerShell'
	const [install, ...others] = launchCommands(unix, dir)
	const first = el('section', 'launch-install')
	first.append(
		el('h3', '', install.label),
		commandRow(install.command),
		el(
			'p',
			'',
			`Colle-la dans ${shell} : elle installe le studio ou le met à jour, puis ouvre la page — tes fichiers et la mémoire de Claude restent tels quels.`,
		),
	)
	box.append(first)

	const port = Number(location.port) || 80
	if (port !== PAGE_PORT) {
		const ports = `${port}-${port + 2}`
		box.append(
			el(
				'p',
				'launch-note',
				unix
					? `Tes ports sont décalés : lance la ligne avec ANIM_STUDIO_PORTS devant bash, | ANIM_STUDIO_PORTS=${ports} bash, et ouvre http://127.0.0.1:${port}.`
					: `Tes ports sont décalés : dans la même fenêtre PowerShell, tape d'abord $env:ANIM_STUDIO_PORTS="${ports}" et ouvre http://127.0.0.1:${port}.`,
			),
		)
	}

	const status = el('p', 'update-status')
	status.id = 'update-status'
	const news = el('a', '', 'Voir les nouveautés (tags GitHub)')
	news.href = TAGS_PAGE
	news.target = '_blank'
	news.rel = 'noopener'
	box.append(status, news)

	const list = el('ul', 'launch-commands')
	for (const { label, command } of others) {
		const item = el('li')
		item.append(el('span', 'launch-label', label), commandRow(command))
		list.append(item)
	}
	box.append(el('p', 'muted', `Les autres commandes, dans ${shell} depuis n'importe quel dossier :`), list)

	const token = el('section', 'launch-token')
	token.append(
		el('h3', '', 'Le token après une mise à jour'),
		el(
			'p',
			'muted',
			"Le token n'est gardé qu'en mémoire : après une mise à jour ou un redémarrage, colle-le à nouveau.",
		),
	)
	const paste = el('button', 'primary', 'Coller ou changer le token')
	paste.type = 'button'
	paste.addEventListener('click', () => {
		box.closest('dialog').close()
		$('token-badge').click()
	})
	token.append(paste)
	box.append(token)
}

async function start() {
	buildLaunch()
	renderUpdate()
	const open = () => document.dispatchEvent(new CustomEvent('anim:help', { detail: 'launch' }))
	// The chip : the update panel when the gateway can install it, the Aide's install command otherwise.
	$('update-available').addEventListener('click', () =>
		state.release ? openUpdatePanel(state.release, state.app) : open(),
	)
	$('version-note').addEventListener('click', open)
	$('version').addEventListener('click', open)

	const [app, gateway] = await Promise.allSettled([getJson('/api/info'), getJson('/_gateway/version')])
	state.app = app.status === 'fulfilled' ? app.value.version : null
	state.core = app.status === 'fulfilled' ? app.value.core : null
	state.fallback = app.status === 'fulfilled' ? app.value.fallback : null
	// The studio's folder, when the install script told it : the commands name it.
	const dir = app.status === 'fulfilled' ? app.value.dir : null
	if (dir) {
		buildLaunch(dir)
		renderUpdate()
	}
	state.gateway = gateway.status === 'fulfilled' ? gateway.value.version : null
	renderVersions()
	if (!state.app) return
	checkUpdate()
	setInterval(checkUpdate, SIX_HOURS)
}

if (typeof document !== 'undefined') start()
