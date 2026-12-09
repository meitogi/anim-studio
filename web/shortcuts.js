// Keyboard shortcuts : the one list of every action with its default key,
// its French label and its scope, the keydown dispatcher, and the person's
// own keys (Paramètres › Raccourcis), kept in this browser only.
//
// A key is written as its modifiers then the key, joined by « + » :
// 'N', 'Shift+E', 'Alt+ArrowLeft', 'Space', '/', '?'. A symbol already says
// whether Shift made it (« ? »), so Shift is written for letters and named
// keys only. The module owning an action gives its handler with on(id, fn) ;
// a handler returning false lets the key through (nothing to do here).

import { activeTab, closeTab, stepTab } from './tabs.js'

/** Where an action works : the scope's French label, for the Raccourcis list. */
export const SCOPES = {
  page: 'Partout',
  preview: 'Aperçu ouvert',
  stage: 'Image de l\'Aperçu sélectionnée',
}

/**
 * Every action. `fixed` : registered elsewhere (the URL history), listed
 * read-only. `typing` : works even while typing in a field (none by default).
 */
export const SHORTCUTS = [
  { id: 'new-session', label: 'Nouvelle session', key: 'N', scope: 'page' },
  { id: 'focus-prompt', label: 'Écrire un message', key: 'C', scope: 'page' },
  { id: 'gallery', label: 'Galerie', key: 'G', scope: 'page' },
  { id: 'files', label: 'Fichiers', key: 'F', scope: 'page' },
  { id: 'videos', label: 'Vidéos', key: 'V', scope: 'page' },
  { id: 'pages', label: 'Pages', key: 'P', scope: 'page' },
  { id: 'panel-wide', label: 'Panneau en grand / à côté du chat', key: 'E', scope: 'page' },
  { id: 'panel-close', label: 'Fermer le panneau', key: 'X', scope: 'page' },
  // Ctrl+W stays the browser's : closing the studio's tab is a key of its own.
  { id: 'tab-next', label: 'Onglet suivant', key: 'Alt+ArrowDown', scope: 'page' },
  { id: 'tab-prev', label: 'Onglet précédent', key: 'Alt+ArrowUp', scope: 'page' },
  { id: 'tab-close', label: 'Fermer l\'onglet', key: 'W', scope: 'page' },
  { id: 'search', label: 'Chercher dans la vue', key: '/', scope: 'page' },
  { id: 'settings', label: 'Paramètres', key: ',', scope: 'page' },
  { id: 'shortcuts', label: 'Paramètres › Raccourcis', key: '?', scope: 'page' },
  { id: 'help', label: 'Aide', key: 'H', scope: 'page' },
  { id: 'back', label: 'Précédent', key: 'Alt+ArrowLeft', scope: 'page', fixed: true },
  { id: 'forward', label: 'Suivant', key: 'Alt+ArrowRight', scope: 'page', fixed: true },
  { id: 'play-pause', label: 'Lecture / pause', key: 'Space', scope: 'preview' },
  { id: 'replay', label: 'Rejouer', key: 'R', scope: 'preview' },
  { id: 'export', label: 'Exporter', key: 'Shift+E', scope: 'preview' },
  { id: 'goto-image', label: 'Aller à une image', key: 'I', scope: 'preview' },
  { id: 'frame-prev', label: 'Image précédente', key: 'ArrowLeft', scope: 'stage' },
  { id: 'frame-next', label: 'Image suivante', key: 'ArrowRight', scope: 'stage' },
  { id: 'second-prev', label: '1 seconde en arrière', key: 'Shift+ArrowLeft', scope: 'stage' },
  { id: 'second-next', label: '1 seconde en avant', key: 'Shift+ArrowRight', scope: 'stage' },
]

const STORE_KEY = 'anim-studio.shortcuts'
const MODIFIERS = { Control: true, Shift: true, Alt: true, Meta: true, AltGraph: true, CapsLock: true, OS: true }
const NAMES = { ' ': 'Space', Spacebar: 'Space', Esc: 'Escape' }
const SHOWN = { Space: 'Espace', Escape: 'Échap', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Ctrl: 'Ctrl', Meta: 'Cmd', Alt: 'Alt', Shift: 'Maj', Enter: 'Entrée', Backspace: 'Retour', Delete: 'Suppr' }

/** The key a keydown event names, as the list writes it ; '' for a modifier alone. */
export function keyOf(e) {
  let key = NAMES[e.key] || e.key
  if (!key || key === 'Unidentified' || MODIFIERS[key]) return ''
  // Alt changes the character on a Mac (Alt+N gives « ˜ ») : the physical key names letters and digits then.
  if (e.altKey && e.code) {
    const m = /^(?:Key|Digit)(.)$/.exec(e.code)
    if (m) key = m[1]
  }
  if (key.length === 1) key = key.toUpperCase()
  const parts = []
  if (e.ctrlKey) parts.push('Ctrl')
  if (e.metaKey) parts.push('Meta')
  if (e.altKey) parts.push('Alt')
  if (e.shiftKey && (key.length > 1 || /^[A-Z]$/.test(key))) parts.push('Shift')
  parts.push(key)
  return parts.join('+')
}

/** A key as the page shows it : 'Shift+ArrowLeft' → 'Maj + ←'. */
export function keyLabel(key) {
  const parts = key === '+' ? ['+'] : key.split('+')
  return parts.map(p => SHOWN[p] || p).join(' + ')
}

const EDITABLE = { INPUT: true, TEXTAREA: true, SELECT: true }
// Space and Enter on these already do something : the browser's click.
const ACTIVATES = { BUTTON: true, A: true, SUMMARY: true, SELECT: true, INPUT: true }

/**
 * A registry over `list`, its own keys in `storage` (a localStorage or
 * anything with getItem / setItem ; it may throw), `active(scope)` telling
 * whether a scope applies now.
 */
export function createShortcuts({ list = SHORTCUTS, storage = null, active = () => true } = {}) {
  const byId = {}
  for (const s of list) byId[s.id] = s
  const handlers = {}
  let own = {}
  try {
    const saved = JSON.parse(storage?.getItem(STORE_KEY) || '{}')
    for (const id in saved) if (byId[id] && !byId[id].fixed && typeof saved[id] === 'string') own[id] = saved[id]
  } catch {}

  function save() {
    try {
      storage?.setItem(STORE_KEY, JSON.stringify(own))
    } catch {}
  }

  const keyFor = id => own[id] || byId[id].key

  /** The actions as shown : with the key in use and whether it is the person's own. */
  function rows() {
    return list.map(s => ({ ...s, key: keyFor(s.id), custom: own[s.id] !== undefined }))
  }

  /** The action holding `key`, other than `except`. */
  function holder(key, except) {
    for (const s of list) if (s.id !== except && keyFor(s.id) === key) return s
    return null
  }

  /** { ok: true } or { ok: false, conflict: the action already on that key }. */
  function assign(id, key) {
    const s = byId[id]
    if (!s || s.fixed || !key) return { ok: false, conflict: null }
    const other = holder(key, id)
    if (other) return { ok: false, conflict: other }
    put(id, key)
    save()
    return { ok: true }
  }

  const put = (id, key) => {
    if (key === byId[id].key) delete own[id]
    else own[id] = key
  }

  /** `key` to `id`, and the key `id` had to the action holding `key` ; refused (with it) when that one is fixed. */
  function swap(id, key) {
    const s = byId[id]
    const other = holder(key, id)
    if (!s || s.fixed || !key) return { ok: false, conflict: null }
    if (!other) return assign(id, key)
    if (other.fixed) return { ok: false, conflict: other }
    put(other.id, keyFor(id))
    put(id, key)
    save()
    return { ok: true }
  }

  /** Back to the default key ; refused (with the action) when another took it meanwhile. */
  function reset(id) {
    return assign(id, byId[id].key)
  }

  function resetAll() {
    own = {}
    save()
  }

  function on(id, fn) {
    handlers[id] = fn
  }

  /** Runs the action for this keydown, if any ; true when one ran. */
  function dispatch(e) {
    if (e.defaultPrevented || e.isComposing) return false
    const key = keyOf(e)
    if (!key) return false
    const s = holder(key, null)
    const run = s && handlers[s.id]
    if (!run || !active(s.scope)) return false
    const target = e.target
    const tag = target?.tagName || ''
    const typing = EDITABLE[tag] || target?.isContentEditable
    if (typing && !s.typing) return false
    if ((key === 'Space' || key === 'Enter') && ACTIVATES[tag]) return false
    if (run(e) === false) return false
    e.preventDefault()
    return true
  }

  return { rows, keyFor, assign, swap, reset, resetAll, on, dispatch, holder }
}

// ── page ─────────────────────────────────────────────────────────────────

const $ = id => document.getElementById(id)
const panelOpen = () => !$('side-panel').hidden
const panelView = () => (panelOpen() ? document.querySelector('.tabs [aria-selected="true"]')?.dataset.tab : null)

function storage() {
  try {
    return localStorage
  } catch {
    return null
  }
}

function pageScope(scope) {
  if (scope === 'page') return true
  if (panelView() !== 'preview') return false
  return scope === 'preview' || document.activeElement === $('preview-stage')
}

/** The page's registry ; null outside a browser. */
export const shortcuts = typeof document === 'undefined' ? null : createShortcuts({ storage: storage(), active: pageScope })

function start() {
  const click = selector => () => {
    const b = document.querySelector(selector)
    if (!b) return false
    b.click()
  }
  const inPanel = selector => () => (panelOpen() && !$(selector).hidden ? $(selector).click() : false)
  shortcuts.on('new-session', click('#new-session'))
  shortcuts.on('focus-prompt', () => $('prompt').focus())
  shortcuts.on('gallery', click('.menu [data-open="gallery"]'))
  shortcuts.on('files', click('.menu [data-open="files"]'))
  shortcuts.on('videos', click('.menu [data-open="videos"]'))
  shortcuts.on('pages', click('#pages-all'))
  shortcuts.on('panel-wide', inPanel('panel-wide'))
  shortcuts.on('panel-close', inPanel('panel-close'))
  shortcuts.on('tab-next', () => (panelOpen() ? stepTab(1) : false))
  shortcuts.on('tab-prev', () => (panelOpen() ? stepTab(-1) : false))
  shortcuts.on('tab-close', () => {
    const tab = panelOpen() && activeTab()
    if (!tab) return false
    closeTab(tab.id)
  })
  shortcuts.on('search', () => {
    const view = panelView()
    const field = view && document.querySelector(`.tab-panels > section[data-panel="${view}"] input[type="search"]`)
    if (!field) return false
    field.focus()
    field.select()
  })
  // Aperçu's actions run in preview.js, which listens for them.
  for (const s of SHORTCUTS) {
    if (s.scope !== 'page') shortcuts.on(s.id, () => document.dispatchEvent(new CustomEvent('anim:shortcut', { detail: s.id })))
  }
  // A dialog over the page (Paramètres, Aide, a confirmation) keeps its keys.
  document.addEventListener('keydown', e => {
    if (!document.querySelector('dialog[open]')) shortcuts.dispatch(e)
  })
}

if (shortcuts) start()
