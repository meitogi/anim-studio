// Desktop notifications, on by default : the browser is asked at the first
// « Exporter » or the first message sent (a click the person made), and the
// « Notifications » switch of Paramètres › Notifications turns them off
// (remembered in this browser). Two kinds only : an export ended while the tab
// is not in front (queue.js calls notify()), and Claude has finished working
// while the tab is not in front — a `result` with no sub-agent or background
// task still running in the session shown, or, for any other session, its
// end of turn in the server's status (named by its title in the rail).
// Nothing in between (no question, no step).

import { parseMessage } from './messages.js'

const KEY = 'anim-studio.notify'
const $ = id => document.getElementById(id)
const box = $('notify-switch')
const stateEl = $('notify-state')

const supported = () => typeof Notification !== 'undefined'

function stored() {
  try {
    return localStorage.getItem(KEY) !== 'off'
  } catch {
    return true
  }
}

// The choice for this page ; remembered too when the browser keeps site data.
let wanted = stored()
function store(on) {
  wanted = on
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off')
  } catch {}
}

/** The switch as it should show : on unless turned off here or refused by the browser. */
export function switchState() {
  if (!supported()) return { on: false, disabled: true, text: 'non prises en charge par ce navigateur' }
  const permission = Notification.permission
  if (permission === 'denied') return { on: false, disabled: false, text: 'bloquées par le navigateur' }
  return { on: wanted, disabled: false, text: '' }
}

function show(s = switchState()) {
  box.checked = s.on
  box.disabled = s.disabled
  stateEl.textContent = s.text
  stateEl.hidden = !s.text
}

box.addEventListener('change', async () => {
  if (!box.checked) {
    store(false)
    return show()
  }
  // The browser asks once ; a refusal stays until it is changed in the site's settings.
  const permission = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission
  store(permission === 'granted')
  show()
})

/** Asks the browser, once, while notifications are wanted and it has not answered yet. */
export async function ask() {
  if (!supported() || !wanted || Notification.permission !== 'default') return
  await Notification.requestPermission()
  show()
}
// The first moments a notification makes sense, both a click of the person's.
document.addEventListener('click', e => e.target.closest?.('#export-start, #export-download-now') && ask(), true)
$('composer')?.addEventListener('submit', () => ask())

/** One notification, when the switch is on and the browser allows it ; `tag` : one per tag (two tabs, one note). */
export function notify(title, body = '', tag = '') {
  if (!switchState().on || Notification.permission !== 'granted') return
  const n = new Notification(title, tag ? { body, tag } : { body })
  n.onclick = () => {
    window.focus()
    n.close()
  }
}

/**
 * The title for the end of a turn, or '' when nothing is to be sent : the
 * tab is in front, or a sub-agent / background task still runs. A turn that
 * wrote an « Animation prête » / « Plan prêt » line names it (the last one).
 */
export function turnTitle({ text, rows, focused }) {
  if (focused) return ''
  for (const r of rows) if (r.state === 'running') return ''
  const parts = parseMessage(text)
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]
    if (p.type === 'animation') return `Animation prête : ${p.title}`
    if (p.type === 'plan') return `Plan prêt : ${p.title}`
  }
  return 'Claude a fini'
}

/** A session's title as the rail shows it, '' when it is not there. */
const titleIn = id => document.querySelector(`#session-list .session-open[data-id="${id}"]`)?.title || ''

// What Claude wrote since the person's last message, and the Activité rows ;
// the session shown, and the other sessions running at the last status.
let text = ''
let rows = []
let shown = null
let running = {}
document.addEventListener('anim:server', e => {
  const m = e.detail
  const type = m.type
  if (type === 'user' || type === 'reset' || type === 'history') text = ''
  else if (type === 'delta') text += m.text
  else if (type === 'assistant-end') text += '\n'
  else if (type === 'activity') rows = m.rows
  else if (type === 'state') shown = m.sessionId
  else if (type === 'result') {
    const title = turnTitle({ text, rows, focused: document.hasFocus() })
    text = ''
    if (title) notify(title, shown ? titleIn(shown) : '', shown ? `turn-${shown}` : '')
  } else if (type === 'status') {
    const now = {}
    for (const s of m.sessions) if (s.id && s.running) now[s.id] = true
    for (const id in running) {
      if (now[id] || id === shown) continue
      const title = turnTitle({ text: '', rows: [], focused: document.hasFocus() })
      if (title) notify(title, titleIn(id), `turn-${id}`)
    }
    running = now
  }
})

// A permission changed in the site's settings shows when the person comes back.
window.addEventListener('focus', () => show())
show()
