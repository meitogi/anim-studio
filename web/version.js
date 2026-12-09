// Version in the header, the update check (from this browser, never from the
// containers) and the « Lancer / mettre à jour » panel.
//
// COMMANDS is the one table of PowerShell commands : the panel renders it,
// and the READMEs reuse it (`import { COMMANDS } from './web/version.js'`
// works in Node too — nothing below touches the DOM outside a browser).
// Dev : fake a newer release from the browser console with
//   (await import('/version.js')).applyTags([{ name: 'v9.9.9' }])
// — the page itself never reads a fake tag.

export const COMPOSE_OCI = 'oci://ghcr.io/meitogi/anim-studio-compose:latest'
export const COMPOSE_URL = 'https://raw.githubusercontent.com/meitogi/anim-studio/main/compose.yaml'
export const TAGS_API = 'https://api.github.com/repos/meitogi/anim-studio/tags?per_page=100'
export const TAGS_PAGE = 'https://github.com/meitogi/anim-studio/tags'
export const PAGE_PORT = 26300

export const COMMANDS = [
  { id: 'folder', label: 'Créer le dossier (la première fois)', command: 'mkdir anim-studio; cd anim-studio' },
  { id: 'start', label: 'Lancer', command: `docker compose -f ${COMPOSE_OCI} up -d` },
  { id: 'open', label: 'Ouvrir la page', command: `start http://localhost:${PAGE_PORT}` },
  { id: 'update', label: 'Mettre à jour', command: `docker compose -f ${COMPOSE_OCI} pull; docker compose -f ${COMPOSE_OCI} up -d` },
  { id: 'stop', label: 'Arrêter', command: `docker compose -f ${COMPOSE_OCI} down` },
  { id: 'fallback-start', label: 'Lancer, si oci:// est refusé', command: `iwr ${COMPOSE_URL} -OutFile compose.yaml; docker compose up -d` },
  { id: 'fallback-update', label: 'Mettre à jour, si oci:// est refusé', command: `iwr ${COMPOSE_URL} -OutFile compose.yaml; docker compose pull; docker compose up -d` },
  { id: 'fallback-stop', label: 'Arrêter, si oci:// est refusé', command: 'docker compose down' },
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
const state = { app: null, gateway: null, update: null, checked: null, failed: false }

const $ = id => document.getElementById(id)
const timeFr = d => d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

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

function renderVersions() {
  const { app, gateway } = state
  const node = $('version')
  // Under the title : the app's version alone ; hovering shows both containers.
  node.textContent = `v${app || '?'}`
  const both = `anim-studio ${app || '?'} · passerelle ${gateway || '?'}`
  node.title = both.replace(' · ', '\n')
  node.setAttribute('aria-label', both)
  const mismatch = Boolean(app) && app !== gateway
  node.classList.toggle('version-warn', mismatch)
  const note = $('version-note')
  note.hidden = !mismatch
  note.textContent = gateway
    ? 'Les deux conteneurs ne viennent pas de la même version : relance la mise à jour.'
    : 'Version de la passerelle inconnue : relance la mise à jour.'
}

function renderUpdate() {
  const button = $('update-available')
  const { update } = state
  button.hidden = !update
  if (update) button.textContent = `Mise à jour disponible (${update})`
  const line = $('update-status')
  if (!line) return
  const at = state.checked ? timeFr(state.checked) : ''
  if (state.failed) line.textContent = `Vérification des mises à jour impossible (hors ligne, dépôt privé ou limite de GitHub atteinte), essai à ${at}.`
  else if (update) line.textContent = `La version ${update} est disponible ; tu as la ${state.app}. Vérifié à ${at}.`
  else if (state.checked) line.textContent = `Version ${state.app} à jour, vérifié à ${at}.`
  else line.textContent = 'Vérification des mises à jour en cours…'
}

/** Takes a GitHub tags list and updates the header and panel. Exported for the dev console. */
export function applyTags(tags) {
  state.checked = new Date()
  state.failed = false
  state.update = updateFrom(tags, state.app)
  renderUpdate()
}

async function checkUpdate() {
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

function buildPanel() {
  const dialog = el('dialog', 'launch-panel')
  dialog.id = 'launch-panel'
  dialog.setAttribute('aria-labelledby', 'launch-title')
  const head = el('div', 'launch-head')
  const title = el('h2', '', 'Lancer / mettre à jour')
  title.id = 'launch-title'
  const close = el('button', '', 'Fermer')
  close.type = 'button'
  close.addEventListener('click', () => dialog.close())
  head.append(title, close)

  const intro = el('p', 'muted', 'À lancer dans PowerShell, dans le dossier anim-studio. Les conteneurs ne peuvent pas se mettre à jour eux-mêmes : c\'est toi qui lances la commande.')
  const status = el('p', 'update-status')
  status.id = 'update-status'
  const news = el('a', '', 'Voir les nouveautés (tags GitHub)')
  news.href = TAGS_PAGE
  news.target = '_blank'
  news.rel = 'noopener'
  dialog.append(head, intro, status, news)

  const port = Number(location.port) || 80
  if (port !== PAGE_PORT) {
    dialog.append(el('p', 'launch-note', `Tes ports sont décalés : dans la même fenêtre PowerShell, tape d'abord $env:ANIM_STUDIO_PORTS="${port}-${port + 2}" et ouvre http://localhost:${port}.`))
  }

  const list = el('ul', 'launch-commands')
  for (const { label, command } of COMMANDS) {
    const item = el('li')
    const copyButton = el('button', '', 'Copier')
    copyButton.type = 'button'
    copyButton.addEventListener('click', () => copy(command, copyButton))
    const row = el('div', 'launch-row')
    row.append(el('code', '', command), copyButton)
    item.append(el('span', 'launch-label', label), row)
    list.append(item)
  }
  dialog.append(list)

  const token = el('section', 'launch-token')
  token.append(
    el('h3', '', 'Recoller le token après une mise à jour'),
    el('p', 'muted', 'Le token n\'est gardé qu\'en mémoire : après une mise à jour ou un redémarrage, colle-le à nouveau.'),
  )
  const paste = el('button', 'primary', 'Recoller le token')
  paste.type = 'button'
  paste.addEventListener('click', () => {
    dialog.close()
    $('token-badge').click()
  })
  token.append(paste)
  dialog.append(token)
  document.body.append(dialog)
  return dialog
}

async function start() {
  const panel = buildPanel()
  const open = () => {
    renderUpdate()
    panel.showModal()
  }
  $('launch-open').addEventListener('click', open)
  $('update-available').addEventListener('click', open)
  $('version-note').addEventListener('click', open)

  const [app, gateway] = await Promise.allSettled([getJson('/api/info'), getJson('/_gateway/version')])
  state.app = app.status === 'fulfilled' ? app.value.version : null
  state.gateway = gateway.status === 'fulfilled' ? gateway.value.version : null
  renderVersions()
  if (!state.app) return
  checkUpdate()
  setInterval(checkUpdate, SIX_HOURS)
}

if (typeof document !== 'undefined') start()
