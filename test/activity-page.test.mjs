// The context gauge, the red warning and the Activité strip, run by the
// page's own activity.js and app.js in jsdom against the real index.html :
// every server message goes through app.js's receive(), the two warning
// actions go out on the WebSocket after the in-page confirmation.

import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import { markdown, parseMessage } from '../web/messages.js'

const web = new URL('../web/', import.meta.url)
const windows = []
after(() => {
  for (const w of windows) w.close()
})

function page({ confirm = true } = {}) {
  const dom = new JSDOM(readFileSync(new URL('index.html', web), 'utf8'), { url: 'http://127.0.0.1:26300/', runScripts: 'outside-only' })
  const w = dom.window
  windows.push(w)
  const sent = []
  const asked = []
  w.fetch = () => new Promise(() => {})
  w.WebSocket = class {
    static OPEN = 1
    readyState = 1
    send(text) {
      sent.push(JSON.parse(text))
    }
    addEventListener() {}
  }
  w.parseMessage = parseMessage
  w.markdown = markdown
  w.resultCard = () => w.document.createElement('div')
  // confirm.js's dialog, answered by the test (jsdom has no showModal).
  w.confirmBox = async (title, detail, ok) => {
    asked.push({ title, ok })
    return confirm
  }
  const source = file => readFileSync(new URL(file, web), 'utf8').replace(/^import .*$/gm, '').replace(/^export /gm, '')
  // activity.js in its own scope : its helpers share names with app.js's (two modules in the page).
  w.eval(`(() => { ${source('activity.js')}\n;window.WARN_AT = WARN_AT })()`)
  w.eval(source('copy.js'))
  // Eval code keeps its consts to itself : app.js's receive() is handed out.
  w.eval(`${source('app.js')}\n;window.receive = receive`)
  const receive = w.receive
  const $ = id => w.document.getElementById(id)
  const settle = () => new Promise(r => setTimeout(r, 0))
  return { w, $, receive, sent, asked, settle }
}

const row = (id, kind, state, extra = {}) => ({ id, kind, description: `Tâche ${id}`, subagentType: kind === 'agent' ? 'general-purpose' : null, state, started: Date.now() - 65_000, ended: state === 'running' ? null : Date.now() - 5_000, lastStep: '', ...extra })

test('gauge : a discreet percentage, red with a warning that cannot be closed from 80 %', () => {
  const { w, $, receive } = page()
  assert.equal(w.WARN_AT, 80)
  assert.equal($('context-gauge').hidden, true, 'nothing before the first reading')
  receive({ type: 'context', used: 84_000, max: 200_000, percent: 42 })
  assert.equal($('context-gauge').hidden, false)
  assert.equal($('context-gauge').textContent, 'Contexte : 42 %')
  $('context-gauge').click()
  assert.equal($('context-gauge').classList.contains('open'), true, 'a click pins the explanation')
  $('messages').click()
  assert.equal($('context-gauge').classList.contains('open'), false, 'a click elsewhere closes it')
  assert.match($('context-gauge').dataset.tip, /Mémoire de la conversation : .+ tokens sur .+\.\n.*\nÀ 80 % : passe à une nouvelle session/s, 'the hover explanation carries the numbers and what to do')
  assert.equal($('context-gauge').classList.contains('danger'), false)
  assert.equal($('context-warning').hidden, true)

  receive({ type: 'context', used: 160_000, max: 200_000, percent: 80 })
  assert.equal($('context-gauge').textContent, 'Contexte : 80 %')
  assert.equal($('context-gauge').classList.contains('danger'), true)
  const warning = $('context-warning')
  assert.equal(warning.hidden, false)
  assert.equal(warning.querySelector('p').textContent, 'Conversation trop longue : arrête-toi ici')
  assert.deepEqual([...warning.querySelectorAll('button')].map(b => [b.textContent, b.className]), [['Nouvelle session', 'primary'], ['Résumer maintenant', '']])
  // Inside the composer's form : the gauge sits by the send button.
  assert.ok($('composer').contains($('context-gauge')))
  assert.equal(warning.nextElementSibling, $('composer'), 'the warning is right above the composer')

  receive({ type: 'compacted', trigger: 'manual', preTokens: 160_000, postTokens: 3_000 })
  receive({ type: 'context', used: 6_000, max: 200_000, percent: 3 })
  assert.equal(warning.hidden, true)
  assert.equal($('context-gauge').classList.contains('danger'), false)
  assert.equal($('messages').lastElementChild.textContent, 'Conversation résumée pour continuer.')

  receive({ type: 'reset' })
  assert.equal($('context-gauge').hidden, true)
})

test('warning actions : confirmed, then sent ; refused while Claude answers', async () => {
  const { $, receive, sent, asked, settle } = page()
  receive({ type: 'state', busy: false, sessionId: null, pending: [] })
  receive({ type: 'context', used: 170_000, max: 200_000, percent: 85 })
  $('handoff').click()
  await settle()
  assert.deepEqual(asked.at(-1), { title: 'Passer à une nouvelle session ?', ok: 'Nouvelle session' })
  assert.deepEqual(sent.filter(m => m.type === 'handoff'), [{ type: 'handoff' }])
  assert.equal($('messages').lastElementChild.textContent, 'Claude prépare le passage à une nouvelle session…')

  $('compact-now').click()
  await settle()
  assert.equal(asked.at(-1).ok, 'Résumer')
  assert.deepEqual(sent.filter(m => m.type === 'compact'), [{ type: 'compact' }])

  receive({ type: 'state', busy: true, sessionId: null, pending: [] })
  assert.equal($('handoff').disabled, true)
  assert.equal($('compact-now').disabled, true)
})

test('warning actions : nothing is sent when the confirmation is cancelled', async () => {
  const { $, receive, sent, settle } = page({ confirm: false })
  receive({ type: 'context', used: 170_000, max: 200_000, percent: 85 })
  $('handoff').click()
  $('compact-now').click()
  await settle()
  assert.deepEqual(sent.filter(m => m.type === 'handoff' || m.type === 'compact'), [])
})

test('Activité : a one-line count, the list on click, ended rows fade after the turn', () => {
  const { $, receive } = page()
  assert.equal($('activity').hidden, true, 'hidden when empty')
  receive({
    type: 'activity',
    rows: [
      row('a', 'agent', 'running', { description: 'Cherche les polices', lastStep: 'Grep · font-family' }),
      row('b', 'agent', 'running'),
      row('c', 'task', 'running', { description: 'Attente en fond' }),
      row('d', 'agent', 'done', { description: 'Lit la scène' }),
    ],
  })
  assert.equal($('activity').hidden, false)
  assert.equal($('activity-strip-text').textContent, '2 agents en cours · 1 tâche')
  assert.equal($('activity-list').hidden, true)
  $('activity-strip').click()
  assert.equal($('activity-list').hidden, false)
  assert.equal($('activity-strip').getAttribute('aria-expanded'), 'true')
  const items = [...$('activity-rows').children]
  const text = (li, cls) => li.querySelector(cls)?.textContent
  assert.deepEqual(items.map(li => [text(li, '.activity-desc'), text(li, '.activity-state'), text(li, '.activity-kind'), text(li, '.activity-step')]), [
    ['Cherche les polices', 'en cours', 'Agent · general-purpose', 'Grep · font-family'],
    ['Tâche b', 'en cours', 'Agent · general-purpose', undefined],
    ['Attente en fond', 'en cours', 'Tâche de fond', undefined],
    ['Lit la scène', 'terminé', 'Agent · general-purpose', undefined],
  ])
  assert.equal(text(items[0], '.activity-time'), '1 min 05')
  assert.equal(text(items[3], '.activity-time'), '1 min 00', 'an ended row keeps its duration')
  assert.equal(items[3].classList.contains('faded'), false, 'not before the turn ends')

  receive({ type: 'result', subtype: 'success', isError: false })
  assert.deepEqual([...$('activity-rows').children].map(li => li.classList.contains('faded')), [false, false, false, true])

  receive({ type: 'activity', rows: [row('d', 'agent', 'done'), row('e', 'task', 'failed')] })
  assert.equal($('activity-strip-text').textContent, 'Activité : 2 terminées')
  assert.equal($('activity').dataset.running, 'false')
  assert.equal($('activity-rows').children[1].querySelector('.activity-state').textContent, 'échoué')

  // The next turn : the server sends what still runs ; nothing left, nothing shown.
  receive({ type: 'user', text: 'suite' })
  receive({ type: 'activity', rows: [] })
  assert.equal($('activity').hidden, true)
  assert.equal($('activity-list').hidden, true)
})

test('Activité : Escape and × close the list', () => {
  const { w, $, receive } = page()
  receive({ type: 'activity', rows: [row('a', 'agent', 'running')] })
  $('activity-strip').click()
  w.document.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape' }))
  assert.equal($('activity-list').hidden, true)
  $('activity-strip').click()
  $('activity-close').click()
  assert.equal($('activity-list').hidden, true)
})
