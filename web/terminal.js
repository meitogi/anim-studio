// Terminal tab : `claude` in a PTY on the server, shown with xterm.js.
// The server spawns only `claude` (new, or --resume of the session selected
// in the list) ; closing the tab's terminal kills it.

import { Terminal } from '/vendor/xterm.mjs'
import { FitAddon } from '/vendor/addon-fit.mjs'

const $ = id => document.getElementById(id)
const host = $('term')
let term = null
let fit = null
let ws = null

function setState(text) {
  $('term-state').textContent = text
}

function running(on) {
  $('term-new').hidden = on
  $('term-resume').hidden = on
  $('term-stop').hidden = !on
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

function ensureTerm() {
  if (term) return
  term = new Terminal({ cursorBlink: true, fontFamily: 'ui-monospace, Consolas, monospace', fontSize: 14, scrollback: 5000 })
  fit = new FitAddon()
  term.loadAddon(fit)
  term.open(host)
  term.onData(data => {
    if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'input', data }))
  })
  term.onResize(({ cols, rows }) => {
    if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'resize', cols, rows }))
  })
  new ResizeObserver(() => {
    if (!host.offsetParent) return
    try {
      fit.fit()
    } catch {}
  }).observe(host)
}

function start(resume) {
  ensureTerm()
  try {
    fit.fit()
  } catch {}
  term.reset()
  const q = new URLSearchParams({ cols: String(term.cols), rows: String(term.rows) })
  if (resume) q.set('resume', resume)
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws/terminal?${q}`)
  ws.binaryType = 'arraybuffer'
  const socket = ws
  setState(resume ? 'claude --resume…' : 'claude…')
  running(true)
  socket.addEventListener('message', e => {
    if (typeof e.data !== 'string') return term.write(new Uint8Array(e.data))
    const m = JSON.parse(e.data)
    if (m.type === 'no-token') {
      $('term-notoken').hidden = false
      setState('')
    } else if (m.type === 'exit') setState(`claude s'est arrêté (code ${m.code}).`)
  })
  socket.addEventListener('open', () => {
    setState(resume ? `Session ${resume.slice(0, 8)}… reprise` : 'Nouvelle session')
    term.focus()
  })
  socket.addEventListener('close', () => {
    if (ws === socket) ws = null
    running(false)
    if ($('term-state').textContent.endsWith('…')) setState('Connexion fermée.')
    refresh()
  })
}

$('term-new').addEventListener('click', () => start(null))
$('term-resume').addEventListener('click', () => start(selectedSession()))
$('term-stop').addEventListener('click', () => ws?.close())

document.querySelector('.tabs [data-tab="terminal"]')?.addEventListener('click', () => {
  refresh()
  requestAnimationFrame(() => {
    if (!term) return
    try {
      fit.fit()
    } catch {}
    term.focus()
  })
})
running(false)
refresh()
