// Terminal tabs : `claude` in a PTY on the server, shown with xterm.js. Each
// Terminal tab (tabs.js) has its own xterm and WebSocket, kept alive while
// another tab shows ; the bar above acts on the tab on screen. The server
// spawns only `claude` (new, or --resume of the session selected in the
// list) ; a tab's × closes its socket, which kills its process.

import { Terminal } from '/vendor/xterm.mjs'
import { FitAddon } from '/vendor/addon-fit.mjs'

const $ = id => document.getElementById(id)
const host = $('term')
/** Each terminal tab's : { term, fit, ws, box, state } — tab id → that. */
const terms = {}
// The terminal tab on screen.
let current = null

function setState(t, text) {
  t.state = text
  if (t === current) $('term-state').textContent = text
}

/** The bar follows the terminal on screen : « Lancer » while it has no process, « Fermer » while it has. */
function bar() {
  const on = !!current?.ws
  $('term-new').hidden = on
  $('term-resume').hidden = on
  $('term-stop').hidden = !on
  $('term-state').textContent = current?.state || ''
}

/** The session selected in the left column's list, if any. */
const selectedSession = () => document.querySelector('#session-list button[aria-current="true"]')?.dataset.id || null

async function hasToken() {
  try {
    const res = await fetch('/api/token')
    const { state } = await res.json()
    return state !== 'absent'
  } catch {
    return false
  }
}

async function refresh() {
  const ok = await hasToken()
  $('term-notoken').hidden = ok
  $('term-new').disabled = !ok
  $('term-resume').disabled = !ok || !selectedSession()
}

function fitNow(t) {
  try {
    t.fit.fit()
  } catch {}
}

/** The terminal of tab `id`, made the first time it shows. */
function ensure(id) {
  if (terms[id]) return terms[id]
  const box = document.createElement('div')
  box.className = 'term-box'
  host.append(box)
  const term = new Terminal({ cursorBlink: true, fontFamily: 'ui-monospace, Consolas, monospace', fontSize: 14, scrollback: 5000 })
  const fit = new FitAddon()
  term.loadAddon(fit)
  term.open(box)
  const t = { term, fit, ws: null, box, state: '' }
  term.onData(data => {
    if (t.ws?.readyState === WebSocket.OPEN) t.ws.send(JSON.stringify({ type: 'input', data }))
  })
  term.onResize(({ cols, rows }) => {
    if (t.ws?.readyState === WebSocket.OPEN) t.ws.send(JSON.stringify({ type: 'resize', cols, rows }))
  })
  new ResizeObserver(() => box.offsetParent && fitNow(t)).observe(box)
  terms[id] = t
  return t
}

function start(t, resume) {
  fitNow(t)
  t.term.reset()
  const q = new URLSearchParams({ cols: String(t.term.cols), rows: String(t.term.rows) })
  if (resume) q.set('resume', resume)
  const socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws/terminal?${q}`)
  socket.binaryType = 'arraybuffer'
  t.ws = socket
  setState(t, resume ? 'claude --resume…' : 'claude…')
  bar()
  socket.addEventListener('message', e => {
    if (typeof e.data !== 'string') return t.term.write(new Uint8Array(e.data))
    const m = JSON.parse(e.data)
    if (m.type === 'no-token') {
      if (t === current) $('term-notoken').hidden = false
      setState(t, '')
    } else if (m.type === 'exit') setState(t, `claude s'est arrêté (code ${m.code}).`)
  })
  socket.addEventListener('open', () => {
    setState(t, resume ? `Session ${resume.slice(0, 8)}… reprise` : 'Nouvelle session')
    // Not while the keyboard is on the tab row (a tab shown with Entrée or Suppr) : it stays there.
    if (t === current && !document.activeElement?.closest('.panel-head .tabs')) t.term.focus()
  })
  socket.addEventListener('close', () => {
    if (t.ws === socket) t.ws = null
    if (t.state.endsWith('…')) setState(t, 'Connexion fermée.')
    if (t === current) {
      bar()
      refresh()
    }
  })
}

$('term-new').addEventListener('click', () => current && start(current, null))
$('term-resume').addEventListener('click', () => current && start(current, selectedSession()))
// « Fermer le terminal » : the process stops and the screen is cleared.
$('term-stop').addEventListener('click', () => {
  if (!current) return
  current.ws?.close()
  current.term.reset()
  setState(current, '')
})

document.addEventListener('anim:tab', e => {
  const { tab, keep } = e.detail
  if (tab.kind !== 'terminal') return
  current = ensure(tab.id)
  for (const id in terms) terms[id].box.hidden = terms[id] !== current
  bar()
  refresh()
  requestAnimationFrame(() => {
    if (!current) return
    fitNow(current)
    // Shown from the row's keyboard : the focus stays on the row.
    if (!keep) current.term.focus()
  })
})
// The tab's × : its process stops with its socket.
document.addEventListener('anim:tab-close', e => {
  const { tab } = e.detail
  const t = terms[tab.id]
  if (!t) return
  delete terms[tab.id]
  t.ws?.close()
  t.term.dispose()
  t.box.remove()
  if (t === current) current = null
})
bar()
refresh()
