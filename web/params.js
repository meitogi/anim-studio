// Réglages tab : the settings of the animation open in Aperçu, as a form
// built from the definitions its register({ params }) declares. Every change
// goes to the animation at once (anim:params, live) ; « Enregistrer » writes
// them to animations/<name>/params.json, which the animation loads with.
// While Réglages is open, Aperçu's stage stays visible above the form
// (params.css). The export records what is on screen : unsaved values
// included, so the tab says when they differ from the saved ones.

import { post, state } from './preview.js'

const $ = id => document.getElementById(id)
const form = $('params-form')
const empty = $('params-empty')
const nameEl = $('params-name')
const stateEl = $('params-state')
const saveBtn = $('params-save')
const resetBtn = $('params-reset')
const tabBtn = document.querySelector('.tabs [data-tab="params"]')

let params = {} // definitions, keyed by id
let values = {} // on screen
let saved = {} // in params.json, as the animation loaded them
let ready = false
let note = ''

function sameValues(a, b) {
  for (const k in a) if (a[k] !== b[k]) return false
  for (const k in b) if (!(k in a)) return false
  return true
}

function defaults() {
  const out = {}
  for (const id in params) out[id] = params[id].value
  return out
}

function hasParams() {
  for (const _ in params) return true
  return false
}

const decimal = v => String(v).replace('.', ',')

function el(tag, cls, text) {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (text !== undefined) e.textContent = text
  return e
}

function control(id, p, v) {
  let input
  if (p.type === 'select') {
    input = el('select')
    for (const o of p.options) input.append(new Option(o.label, String(o.value), false, o.value === v))
  } else {
    input = el('input')
    input.type = { text: 'text', number: 'number', range: 'range', color: 'color', boolean: 'checkbox' }[p.type]
    for (const k of ['min', 'max', 'step']) if (p[k] !== undefined) input[k] = String(p[k])
    if (p.type === 'number' && p.step === undefined) input.step = 'any'
    if (p.type === 'boolean') input.checked = v
    else input.value = String(v)
  }
  input.id = `param-${id}`
  input.dataset.id = id
  return input
}

function field(id, p) {
  const v = values[id]
  const row = el('div', `param param-${p.type}`)
  const label = el('label', null, p.label)
  label.htmlFor = `param-${id}`
  const input = control(id, p, v)
  if (p.type === 'boolean') row.append(input, label)
  else row.append(label, input)
  if (p.type === 'range') {
    const out = el('output', null, decimal(v))
    out.htmlFor = input.id
    row.append(out)
  }
  return row
}

function render() {
  form.replaceChildren()
  // Groups in the order they first appear ; a param without one goes first.
  const order = []
  const groups = {}
  for (const id in params) {
    const g = params[id].group
    if (!groups[g]) {
      groups[g] = []
      order.push(g)
    }
    groups[g].push(id)
  }
  order.sort((a, b) => (a === '' ? -1 : b === '' ? 1 : 0))
  for (const g of order) {
    const set = el('fieldset')
    if (g) set.append(el('legend', null, g))
    for (const id of groups[g]) set.append(field(id, params[id]))
    form.append(set)
  }
}

function refresh() {
  const name = state().name
  const has = ready && hasParams()
  const dirty = has && !sameValues(values, saved)
  nameEl.textContent = name || ''
  form.hidden = !has
  saveBtn.hidden = resetBtn.hidden = !has
  saveBtn.disabled = !dirty
  resetBtn.disabled = !has || sameValues(values, defaults())
  tabBtn.dataset.dirty = String(dirty)
  if (!name) empty.textContent = 'Ouvre une animation depuis la Galerie pour voir ses réglages.'
  else if (!ready) empty.textContent = 'En attente de l\'animation…'
  else if (!has) empty.textContent = 'Cette animation n\'a pas de réglages : demande à Claude d\'ajouter des réglages (textes, couleurs, durées…).'
  empty.hidden = has
  stateEl.textContent = note || (!has ? '' : dirty ? 'Non enregistré : l\'export vidéo utilise les valeurs affichées.' : 'Enregistré')
}

function send() {
  post({ type: 'anim:params', values: { ...values } })
}

function read(input, p) {
  switch (p.type) {
    case 'number':
    case 'range':
      return Number.isFinite(input.valueAsNumber) ? input.valueAsNumber : undefined
    case 'boolean':
      return input.checked
    case 'select':
      return p.options[input.selectedIndex]?.value
  }
  return input.value
}

form.addEventListener('submit', e => e.preventDefault())
form.addEventListener('input', e => {
  const input = e.target
  const p = params[input.dataset?.id]
  if (!p) return
  const v = read(input, p)
  if (v === undefined) return
  values[input.dataset.id] = v
  if (p.type === 'range') input.parentElement.querySelector('output').textContent = decimal(v)
  note = ''
  send()
  refresh()
})

resetBtn.addEventListener('click', () => {
  values = defaults()
  note = ''
  render()
  send()
  refresh()
})

saveBtn.addEventListener('click', async () => {
  const name = state().name
  const body = { ...values }
  saveBtn.disabled = true
  try {
    const res = await fetch(`/api/animations/${encodeURIComponent(name)}/params`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    if (state().name === name) saved = body
    note = ''
  } catch (e) {
    note = `L'enregistrement a échoué : ${e.message}`
  }
  refresh()
})

document.addEventListener('preview-open', () => {
  ready = false
  params = {}
  values = {}
  saved = {}
  note = ''
  form.replaceChildren()
  refresh()
})

// A (re)load of the animation : its definitions and the saved values it started with.
document.addEventListener('preview-params', e => {
  params = e.detail.params
  values = { ...e.detail.values }
  saved = { ...e.detail.values }
  ready = true
  note = ''
  render()
  refresh()
})

document.addEventListener('preview-params-error', e => {
  note = `L'animation n'a pas pu appliquer ces réglages : ${e.detail}`
  refresh()
})

refresh()
