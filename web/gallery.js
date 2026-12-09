// Gallery tab : one card per work/animations/<name>/, with a live thumbnail
// (the animation paused at its middle), its format, « Ouvrir » and a delete
// button ; « Ajouter des fichiers » sends files to work/uploads. Refreshed
// when a chat turn ends.

import * as preview from './preview.js'
import './export.js'
import { confirmBox, deletePath } from './confirm.js'
import { TRASH, dragsPath, mention, sendFile } from './files.js'
import { tagMenu } from './projects.js'

const FOLDER = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M12 11v4M10 13h4"/></svg>'

const $ = id => document.getElementById(id)
const list = $('gallery-list')
const cards = {}

/** « 16:9 », « 9:16 », « 1:1 » for those ratios, else « 1280×720 ». */
export function formatLabel(w, h) {
  if (!w || !h) return ''
  const r = w / h
  for (const [label, value] of [['16:9', 16 / 9], ['9:16', 9 / 16], ['1:1', 1], ['4:3', 4 / 3], ['3:4', 3 / 4]]) {
    if (Math.abs(r - value) < 0.01) return label
  }
  return `${w}×${h}`
}

const whenFr = ms => new Date(ms).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

function el(tag, cls, text) {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (text !== undefined) e.textContent = text
  return e
}

function details(a, format) {
  const parts = []
  if (format) parts.push(format)
  if (a.duration) parts.push(`${String(a.duration).replace('.', ',')} s`)
  if (a.fps) parts.push(`${a.fps} i/s`)
  parts.push(whenFr(a.mtime))
  return parts.join(' · ')
}

function openAnimation(name) {
  preview.open(name)
  document.querySelector('.tabs [data-tab="preview"]').click()
}

function message(text) {
  const m = $('gallery-msg')
  m.textContent = text || ''
  m.hidden = !text
}

async function remove(name) {
  const yes = await confirmBox(`Supprimer « ${name} » ?`, `Le dossier animations/${name} et tout ce qu'il contient seront effacés de /work. Ça ne s'annule pas.`)
  if (!yes) return
  const error = await deletePath(`animations/${name}`)
  message(error ? `« ${name} » n'a pas été supprimée : ${error}` : `« ${name} » a été supprimée.`)
  refresh()
}

function card(a) {
  const li = el('li', 'anim-card')
  li.dataset.name = a.name
  li.title = 'Glisse la carte dans le chat pour citer cette animation'
  dragsPath(li, () => `animations/${a.name}/`)
  const thumb = el('div', 'thumb')
  const frame = el('iframe')
  frame.title = `Miniature de ${a.name}`
  frame.loading = 'lazy'
  frame.tabIndex = -1
  frame.setAttribute('sandbox', 'allow-scripts allow-same-origin')
  frame.src = preview.animationUrl(a.name, '?thumb')
  thumb.append(frame)
  const meta = el('div', 'meta')
  const title = el('div', 'name', a.name)
  const info = el('div', 'muted small', details(a))
  const credits = el('span', 'chip', 'Sources')
  credits.title = 'CREDITS.md présent : les sources des chiffres sont notées.'
  credits.hidden = !a.credits
  const open = el('button', '', 'Ouvrir')
  open.type = 'button'
  open.addEventListener('click', () => openAnimation(a.name))
  thumb.addEventListener('click', () => openAnimation(a.name))
  const del = el('button', 'delete')
  del.type = 'button'
  del.title = `Supprimer ${a.name}`
  del.setAttribute('aria-label', `Supprimer ${a.name}`)
  del.innerHTML = TRASH
  del.addEventListener('click', () => remove(a.name))
  const add = el('button', '', 'Ajouter au prompt')
  add.type = 'button'
  add.title = `Cite @animations/${a.name}/ dans le message`
  add.addEventListener('click', () => mention(`animations/${a.name}/`))
  // « Ajouter au projet… » / « Retirer du projet » : projects.js's menu of projects.
  const tag = el('button', 'tag-project')
  tag.type = 'button'
  tag.title = 'Ajouter au projet… / Retirer du projet'
  tag.setAttribute('aria-label', `Projets de ${a.name}`)
  tag.setAttribute('aria-haspopup', 'menu')
  tag.setAttribute('aria-expanded', 'false')
  tag.innerHTML = FOLDER
  tag.addEventListener('click', () => tagMenu(tag, 'animations', a.name))
  const actions = el('div', 'actions')
  actions.append(open, add, tag, del)
  meta.append(title, credits, info, actions)
  li.append(thumb, meta)
  return { li, frame, info, credits, mtime: a.mtime, anim: a, format: '' }
}

export async function refresh() {
  let anims = []
  try {
    const res = await fetch('/api/animations')
    if (!res.ok) throw new Error()
    anims = await res.json()
  } catch {
    return
  }
  const seen = {}
  const nodes = []
  for (const a of anims) {
    seen[a.name] = true
    let c = cards[a.name]
    if (!c) c = cards[a.name] = card(a)
    else if (c.mtime !== a.mtime) {
      c.mtime = a.mtime
      c.frame.src = preview.animationUrl(a.name, '?thumb')
    }
    c.anim = a
    // The search (projects.js) reads the folder name and the <title>.
    c.li.dataset.title = a.title || ''
    c.info.textContent = details(a, c.format)
    c.credits.hidden = !a.credits
    nodes.push(c.li)
  }
  for (const name in cards) if (!seen[name]) delete cards[name]
  list.replaceChildren(...nodes)
  $('gallery-empty').hidden = anims.length > 0
  $('gallery-count').textContent = anims.length ? `${anims.length} animation${anims.length > 1 ? 's' : ''}` : ''
  preview.setAnimations(anims)
  fetch('/api/references').then(r => (r.ok ? r.json() : [])).then(preview.setReferences, () => {})
}

// A thumbnail announces the animation's size : the card shows its format.
window.addEventListener('message', e => {
  if (e.origin !== preview.PREVIEW || e.data?.type !== 'anim:ready') return
  for (const name in cards) {
    const c = cards[name]
    if (c.frame.contentWindow !== e.source) continue
    c.format = formatLabel(e.data.width, e.data.height)
    c.info.textContent = details(c.anim, c.format)
  }
})

/** « Ajouter des fichiers » and drops on the gallery : into work/uploads. */
async function addFiles(files) {
  const sent = []
  const failed = []
  for (const file of files) {
    message(`Envoi de ${file.name}…`)
    const { status, body } = await sendFile(file, 'uploads', file.name, 'unique', () => {})
    if (status === 201) sent.push(body.path)
    else failed.push(file.name)
  }
  message([sent.length ? `Envoyé dans /work : ${sent.join(', ')}.` : '', failed.length ? `Pas envoyé : ${failed.join(', ')}.` : ''].filter(Boolean).join(' '))
}

$('gallery-pick').addEventListener('change', e => {
  addFiles([...e.target.files])
  e.target.value = ''
})
const section = document.querySelector('[data-panel="gallery"]')
section.addEventListener('dragover', e => {
  if (!e.dataTransfer?.types?.includes('Files')) return
  e.preventDefault()
  section.classList.add('dragging')
})
section.addEventListener('dragleave', e => {
  if (!section.contains(e.relatedTarget)) section.classList.remove('dragging')
})
section.addEventListener('drop', e => {
  if (!e.dataTransfer?.types?.includes('Files')) return
  e.preventDefault()
  e.stopPropagation()
  section.classList.remove('dragging')
  addFiles([...e.dataTransfer.files])
})

$('gallery-refresh').addEventListener('click', refresh)
document.addEventListener('turn-end', refresh)
refresh()
