// Desktop notifications, behind the « Notifications » switch of Paramètres
// › Notifications (off by default, remembered in this browser). Two kinds only : an
// export ended (queue.js calls notify()), and Claude has finished working
// while the tab is not in front — a `result` with no sub-agent or background
// task still running. Nothing in between (no question, no step).

import { parseMessage } from './messages.js'

const KEY = 'anim-studio.notify'
const $ = id => document.getElementById(id)
const box = $('notify-switch')
const stateEl = $('notify-state')

const supported = () => typeof Notification !== 'undefined'

function stored() {
  try {
    return localStorage.getItem(KEY) === 'on'
  } catch {
    return false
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

/** The switch as it should show : on only when asked for and allowed. */
export function switchState() {
  if (!supported()) return { on: false, disabled: true, text: 'non prises en charge par ce navigateur' }
  const permission = Notification.permission
  if (permission === 'denied') return { on: false, disabled: false, text: 'bloquées par le navigateur' }
  return { on: wanted && permission === 'granted', disabled: false, text: '' }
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

/** One notification, when the switch is on. */
export function notify(title, body = '') {
  if (!switchState().on) return
  const n = new Notification(title, { body })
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

// What Claude wrote since the person's last message, and the Activité rows.
let text = ''
let rows = []
document.addEventListener('anim:server', e => {
  const m = e.detail
  const type = m.type
  if (type === 'user' || type === 'reset' || type === 'history') text = ''
  else if (type === 'delta') text += m.text
  else if (type === 'assistant-end') text += '\n'
  else if (type === 'activity') rows = m.rows
  else if (type === 'result') {
    const title = turnTitle({ text, rows, focused: document.hasFocus() })
    text = ''
    if (title) notify(title)
  }
})

// A permission changed in the site's settings shows when the person comes back.
window.addEventListener('focus', () => show())
show()
