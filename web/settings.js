// Paramètres : a dialog with three tabs — Token (the token window ; its
// logic stays in app.js), Raccourcis (shortcuts.js : re-assign a key, refused
// when another action holds it, back to the default per line or for all)
// and Notifications (the switch ; notify.js). A dialog rather than a panel
// view : it sits over whatever the panel shows, beside the chat or « en
// grand », without replacing it, and the first-load token prompt needs a
// modal anyway.
//
// Opened by the header's gear, the token badge (app.js sends anim:settings
// with the tab), the Exports popover's line, and the « , » and « ? » keys.

import { shortcuts, SHORTCUTS, SCOPES, keyOf, keyLabel } from './shortcuts.js'

const $ = id => document.getElementById(id)

function el(tag, cls, text) {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (text !== undefined) e.textContent = text
  return e
}

/** The tabs of a dialog : [role=tab][data-tab] buttons over [role=tabpanel][data-tab] sections. Returns show(tab). */
export function dialogTabs(dialog, onShow = () => {}) {
  const tabs = [...dialog.querySelectorAll('[role="tab"][data-tab]')]
  const show = name => {
    if (!tabs.some(t => t.dataset.tab === name)) name = tabs[0].dataset.tab
    for (const t of tabs) {
      const on = t.dataset.tab === name
      t.setAttribute('aria-selected', String(on))
      t.tabIndex = on ? 0 : -1
    }
    for (const p of dialog.querySelectorAll('[role="tabpanel"][data-tab]')) p.hidden = p.dataset.tab !== name
    onShow(name)
    return name
  }
  for (const t of tabs) t.addEventListener('click', () => show(t.dataset.tab))
  // ← → move between the tabs, as a tab list does.
  dialog.querySelector('[role="tablist"]').addEventListener('keydown', e => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!step) return
    const i = tabs.findIndex(t => t.getAttribute('aria-selected') === 'true')
    const next = tabs[(i + step + tabs.length) % tabs.length]
    show(next.dataset.tab)
    next.focus()
  })
  for (const b of dialog.querySelectorAll('[data-close]')) b.addEventListener('click', () => dialog.close())
  return show
}

/** Opens `dialog` as a modal (an attribute where the DOM has no showModal, as in tests). */
export function openModal(dialog) {
  if (dialog.open) return
  if (typeof dialog.showModal === 'function') dialog.showModal()
  else dialog.setAttribute('open', '')
}

// ── Raccourcis ───────────────────────────────────────────────────────────

let table = null
let message = null
let recording = null
// The default keys, for « Par défaut » : read from the list itself.
const SHORTCUT_DEFAULTS = {}
for (const s of SHORTCUTS) SHORTCUT_DEFAULTS[s.id] = s.key

/** The line over the list ; `offer` : { id, key } a refused key that « Échanger » gives anyway (the other action takes this one's key). */
function say(text, offer = null) {
  message.textContent = text
  message.hidden = !text
  if (!offer) return
  const b = el('button', 'link shortcut-swap', 'Échanger')
  b.type = 'button'
  b.addEventListener('click', () => {
    shortcuts.swap(offer.id, offer.key)
    say('')
    renderShortcuts()
    table.querySelector(`.shortcut-key[data-id="${offer.id}"]`)?.focus()
  })
  message.append(' ', b)
}

function renderShortcuts() {
  table.replaceChildren()
  const rows = shortcuts.rows()
  // settings.css lays the lines out in two columns of this many.
  table.style.setProperty('--rows', String(Math.ceil(rows.length / 2)))
  for (const s of rows) {
    const row = el('tr')
    row.dataset.id = s.id
    const key = el('td')
    if (s.fixed) {
      key.append(el('kbd', '', keyLabel(s.key)))
    } else {
      const b = el('button', 'shortcut-key')
      b.type = 'button'
      b.dataset.id = s.id
      const on = recording === s.id
      b.setAttribute('aria-pressed', String(on))
      b.setAttribute('aria-label', on ? `${s.label} : appuie sur la nouvelle touche` : `${s.label} : ${keyLabel(s.key)}, cliquer pour changer`)
      b.append(on ? el('span', 'shortcut-wait', 'Appuie sur une touche…') : el('kbd', '', keyLabel(s.key)))
      b.addEventListener('click', () => {
        recording = recording === s.id ? null : s.id
        say('')
        renderShortcuts()
        if (recording) table.querySelector(`.shortcut-key[data-id="${s.id}"]`).focus()
      })
      key.append(b)
    }
    const reset = el('td')
    if (s.fixed) reset.append(el('span', 'muted small', 'géré par la navigation'))
    else {
      const b = el('button', 'link shortcut-default', 'Par défaut')
      b.type = 'button'
      b.disabled = !s.custom
      b.title = `Remettre ${keyLabel(SHORTCUT_DEFAULTS[s.id])}`
      b.addEventListener('click', () => {
        const r = shortcuts.reset(s.id)
        say(r.ok ? '' : conflictText(SHORTCUT_DEFAULTS[s.id], r.conflict))
        renderShortcuts()
      })
      reset.append(b)
    }
    row.append(el('td', 'shortcut-label', s.label), key, el('td', 'muted small', SCOPES[s.scope]), reset)
    table.append(row)
  }
}

const conflictText = (key, other) => `${keyLabel(key)} est déjà pris par « ${other.label} ». Choisis une autre touche, ou change d'abord celle de « ${other.label} ».`
/** A key another action holds : « Échanger » offered (a fixed one, the history's, is only refused). */
const swapText = (id, key, other) => `${keyLabel(key)} est déjà pris par « ${other.label} ». Choisis une autre touche, ou échange : « ${other.label} » prendra ${keyLabel(shortcuts.keyFor(id))}.`

/** The key pressed while a line waits for one : Échap cancels. */
function record(e) {
  if (!recording) return
  e.preventDefault()
  e.stopPropagation()
  if (e.key === 'Escape') {
    recording = null
    say('')
    return renderShortcuts()
  }
  const key = keyOf(e)
  if (!key) return
  const id = recording
  const r = shortcuts.assign(id, key)
  recording = null
  if (r.ok || !r.conflict) say('')
  else if (r.conflict.fixed) say(`${keyLabel(key)} est réservé à « ${r.conflict.label} » (la navigation du navigateur) : choisis une autre touche.`)
  else say(swapText(id, key, r.conflict), { id, key })
  renderShortcuts()
  table.querySelector(`.shortcut-key[data-id="${id}"]`)?.focus()
}

// ── dialog ───────────────────────────────────────────────────────────────

let dialog = null
let show = null

/** Opens Paramètres on `tab` : token, shortcuts or notify. */
export function openSettings(tab = 'token') {
  show(tab)
  openModal(dialog)
}

function start() {
  table = $('shortcut-rows')
  message = $('shortcut-msg')
  dialog = $('settings')
  show = dialogTabs(dialog, tab => {
    if (tab !== 'shortcuts' && recording) {
      recording = null
      renderShortcuts()
    }
  })
  dialog.addEventListener('keydown', record, true)
  // Échap while a line waits for a key cancels that, not the dialog.
  dialog.addEventListener('cancel', e => recording && e.preventDefault())
  dialog.addEventListener('close', () => {
    recording = null
    say('')
    renderShortcuts()
  })
  $('shortcut-reset-all').addEventListener('click', () => {
    shortcuts.resetAll()
    recording = null
    say('')
    renderShortcuts()
  })
  document.addEventListener('anim:settings', e => openSettings(e.detail))
  for (const b of document.querySelectorAll('[data-open-settings]')) b.addEventListener('click', () => openSettings(b.dataset.openSettings || 'token'))
  $('exports-notify').addEventListener('click', () => {
    $('exports-close').click()
    openSettings('notify')
  })
  shortcuts.on('settings', () => openSettings('token'))
  shortcuts.on('shortcuts', () => openSettings('shortcuts'))
  renderShortcuts()
}

if (typeof document !== 'undefined') start()
