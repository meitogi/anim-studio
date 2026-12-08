// Network page — served by the gateway on its own origin, never framed.
const $ = id => document.getElementById(id)

// The studio page is on this page's port − 2, same host.
$('back').href = `${location.protocol}//${location.hostname}:${(Number(location.port) || 80) - 2}/`

const SCOPE = { base: 'de base', always: 'toujours', session: 'cette session' }
const REASON = {
  'not-allowed': 'pas dans la liste',
  'private-address': 'adresse privée, jamais autorisée',
  port: 'port autre que 443, jamais autorisé',
  'plain-http': 'HTTP sans chiffrement, jamais autorisé',
}

function el(tag, cls, text) {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (text !== undefined) e.textContent = text
  return e
}

function button(label, primary, onClick) {
  const b = el('button', primary ? 'primary' : '', label)
  b.type = 'button'
  b.addEventListener('click', onClick)
  return b
}

async function call(path, body) {
  const res = await fetch(path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {})
  if (!res.ok) throw new Error(`${res.status} ${(await res.json().catch(() => ({}))).error || ''}`)
  return res.json()
}

function render(state) {
  const refusals = $('refusals')
  refusals.replaceChildren()
  const refused = state.refusals
  $('no-refusals').hidden = refused.length > 0
  for (const r of refused) {
    const li = el('li', 'blocked')
    li.dataset.host = r.host
    li.append(el('span', 'host', r.host))
    const when = new Date(r.last).toLocaleString('fr-FR')
    li.append(el('span', 'meta', `${r.count} tentative${r.count > 1 ? 's' : ''} · ${when} · ${REASON[r.reason] || r.reason}`))
    if (r.reason === 'not-allowed') {
      const actions = el('span', 'actions')
      actions.append(
        button('Autoriser (cette session)', false, () => act('/api/allow', { host: r.host, scope: 'session' })),
        button('Autoriser (toujours)', true, () => act('/api/allow', { host: r.host, scope: 'always' })),
      )
      li.append(actions)
    }
    refusals.append(li)
  }
  const allowed = $('allowed')
  allowed.replaceChildren()
  for (const a of state.allowed) {
    const li = el('li')
    li.dataset.host = a.host
    li.append(el('span', 'host', a.host), el('span', 'meta', SCOPE[a.scope] || a.scope))
    li.append(button('Retirer', false, () => act('/api/remove', { host: a.host })))
    allowed.append(li)
  }
}

async function act(path, body) {
  try {
    render(await call(path, body))
    $('error').hidden = true
  } catch (e) {
    $('error').textContent = `Échec : ${e.message}`
    $('error').hidden = false
  }
}

async function refresh() {
  try {
    render(await call('/api/state'))
    $('error').hidden = true
  } catch (e) {
    $('error').textContent = `Le gateway ne répond pas (${e.message}).`
    $('error').hidden = false
  }
}

refresh()
setInterval(refresh, 5000)
