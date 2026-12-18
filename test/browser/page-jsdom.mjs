// Page smoke test WITHOUT a browser : runs web/app.js in jsdom against the
// live stack started with the MOCK API override (no real token needed).
//
//   cd <the checkout>
//   docker compose -p anim-studio -f compose.yaml -f test/compose.mock.yaml up -d
//   node scripts/dev-forward.mjs &          (if localhost:26300 is not forwarded yet)
//   JSDOM=/path/to/node_modules/jsdom node test/browser/page-jsdom.mjs
//
// jsdom is not a repo dependency : install it in a scratch folder
// (`npm i jsdom`) and point JSDOM at it. jsdom has no module scripts, so the
// page's app.js is fetched and evaluated as a classic script ; fetch is
// Node's, with the headers a same-origin browser request carries.
//
// Every wait prints what it waits for and fails after a few seconds.

import { REPO } from './env.mjs'
const { JSDOM } = await import(process.env.JSDOM || 'jsdom')
import { execFileSync } from 'node:child_process'

const BASE = process.env.URL || 'http://localhost:26300'
const FAKE = 'sk-ant-oat01-FAKEanimstudioTEST0000000000000000'
let failed = 0
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function until(label, fn, ms = 15000) {
	process.stdout.write(`   … ${label}\n`)
	const end = Date.now() + ms
	while (Date.now() < end) {
		const v = fn()
		if (v) return v
		await sleep(200)
	}
	throw new Error(`timed out (${ms / 1000}s) : ${label}`)
}

async function step(name, fn) {
	try {
		const detail = await fn()
		console.log(`PASS ${name}${detail ? ` — ${detail}` : ''}`)
	} catch (e) {
		failed++
		console.log(`FAIL ${name} — ${e.message}`)
	}
}

const html = await (await fetch(`${BASE}/`)).text()
const dom = new JSDOM(html, { url: `${BASE}/`, runScripts: 'outside-only', pretendToBeVisual: true })
const w = dom.window
const doc = w.document
w.fetch = (path, init = {}) => {
	const method = init.method || 'GET'
	const headers = { ...(init.headers || {}), 'sec-fetch-site': 'same-origin' }
	if (method !== 'GET') headers.origin = BASE
	return fetch(new URL(path, BASE), { ...init, headers })
}
w.HTMLFormElement.prototype.requestSubmit ??= function () {
	this.dispatchEvent(new w.Event('submit', { cancelable: true }))
}
const appJs = (await (await fetch(`${BASE}/app.js`)).text()).replace(/^export /gm, '')
w.eval(appJs)

const $ = (id) => doc.getElementById(id)
const texts = (sel) => [...doc.querySelectorAll(sel)].map((e) => e.textContent)
const submit = (form) => form.dispatchEvent(new w.Event('submit', { cancelable: true }))
const say = (text) => {
	$('prompt').value = text
	submit($('composer'))
}

await step('page loads : version, Network link on port + 2, connected', async () => {
	await until('version filled', () => $('version').textContent)
	await until('WebSocket up', () => $('link-state').dataset.up === 'true')
	const href = $('network-link').href
	if (!href.endsWith(':26302/')) throw new Error(href)
	return `${$('version').textContent} · ${href}`
})

await step('a fake token is held and shown as refused, the field is emptied', async () => {
	$('token-input').value = FAKE
	submit($('token-form'))
	await until('badge refused', () => $('token-badge').dataset.state === 'refused')
	if ($('token-input').value !== '') throw new Error('token left in the field')
	if (doc.documentElement.outerHTML.includes(FAKE)) throw new Error('token in the DOM')
	return $('token-badge').textContent
})

await step('validity estimate when the API gives no expiry', async () => {
	const validity = w.eval('validity')
	const [state, text, detail] = validity(
		{ state: 'valid', expiresAt: null, account: 'a@b.c' },
		new Date('2026-12-08T12:00:00Z'),
		new Date('2026-12-01T12:00:00Z'),
	)
	if (state !== 'valid' || !text.includes('01/12/2027') || !text.includes('estimation'))
		throw new Error(`${state} ${text}`)
	const [s2, t2] = validity({ state: 'valid', expiresAt: '2026-12-15T12:00:00Z' }, new Date('2026-12-08T12:00:00Z'))
	if (s2 !== 'warn' || !t2.includes('7 j')) throw new Error(`${s2} ${t2}`)
	return `${text} · ${t2}`
})

await step('a message streams a reply', async () => {
	$('new-session').click()
	await sleep(500)
	say('Bonjour le studio')
	const reply = await until('assistant bubble', () =>
		texts('.msg.assistant').find((t) => t.includes('Réponse simulée')),
	)
	return reply
})

await step('AskUserQuestion shows clickable choices ; the click reaches Claude', async () => {
	say('ASK fond')
	const card = await until('question card', () => doc.querySelector('.ask:not(.done)'))
	const options = [...card.querySelectorAll('.option')]
	const labels = options.map((o) => o.querySelector('span').textContent)
	options.find((o) => o.textContent.startsWith('Noir')).click()
	await until('answer echoed by the mock', () => texts('.msg.assistant').find((t) => t.includes('"Noir"')))
	if (!card.classList.contains('done')) throw new Error('card not locked')
	return `choices : ${labels.join(' | ')}`
})

await step('Stop interrupts a long reply', async () => {
	say('SLOW')
	await until('streaming', () => texts('.msg.assistant').find((t) => t.includes('mot3 ')))
	await until('Stop visible', () => !$('stop').hidden)
	$('stop').click()
	await until('« Interrompu. »', () => texts('.msg.system').includes('Interrompu.'))
	const before = texts('.msg.assistant').at(-1).length
	await sleep(1500)
	if (texts('.msg.assistant').at(-1).length !== before) throw new Error('kept streaming after Stop')
	return `stopped at ${before} chars`
})

await step('sessions list ; resuming one shows its history', async () => {
	// A second session, so there is another one to go back to.
	$('new-session').click()
	await until('chat cleared', () => !doc.querySelector('.msg'))
	say('Deuxième session')
	await until('reply in the new session', () => texts('.msg.assistant').some((t) => t.includes('Deuxième')))
	await until('two sessions listed', () => doc.querySelectorAll('#session-list button').length > 1)
	const target = [...doc.querySelectorAll('#session-list button')].find(
		(b) => b.getAttribute('aria-current') !== 'true',
	)
	const title = target.querySelector('.title').textContent
	target.click()
	await until('history shown', () => texts('.msg.system').some((t) => t.startsWith('Session reprise')))
	await until('marked current', () =>
		target.isConnected
			? target.getAttribute('aria-current') === 'true'
			: doc.querySelector(`#session-list button[aria-current="true"]`),
	)
	say('Et maintenant ?')
	await until('reply in the resumed session', () => texts('.msg.assistant').some((t) => t.includes('Et maintenant')))
	return `resumed « ${title.slice(0, 40)} »`
})

// Claude's container tries a host that is not allowed (curl exits non-zero : expected).
try {
	execFileSync(
		'docker',
		[
			'compose',
			'-p',
			'anim-studio',
			'exec',
			'-T',
			'app',
			'curl',
			'-s',
			'-m',
			'5',
			'https://refused-by-jsdom.example.com',
		],
		{ cwd: REPO, stdio: 'ignore' },
	)
} catch {}

await step('Network counter shows the refusal (polled every 10 s)', async () => {
	await until('counter visible', () => !$('network-count').hidden && Number($('network-count').textContent) > 0, 15000)
	return `count ${$('network-count').textContent}`
})

console.log(failed ? `\n${failed} FAILED` : '\nall passed')
w.close()
process.exit(failed ? 1 : 0)
