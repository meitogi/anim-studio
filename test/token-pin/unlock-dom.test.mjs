// The vault's screens (web/unlock.js) in jsdom, against the real index.html,
// settings.js and app.js, with the real vault.js on Node's WebCrypto ; only
// IndexedDB is replaced, by a store with the same three methods. The payload
// is asserted : what is POSTed to /api/token, what the store holds.

import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import { markdown, parseMessage } from '../../web/messages.js'
import { createVault } from '../../web/vault.js'

const web = new URL('../../web/', import.meta.url)
const html = readFileSync(new URL('index.html', web), 'utf8')
/** A page file without its imports and exports, to eval in the window. */
const source = (file) =>
	readFileSync(new URL(file, web), 'utf8')
		.replace(/^import\b[^'"]*['"][^'"]*['"]/gm, '')
		.replace(/^export /gm, '')
const TOKEN = `sk-ant-oat01-${'a'.repeat(40)}-fake`
const OTHER = `sk-ant-oat01-${'b'.repeat(40)}-fake`
const windows = []
after(() => {
	for (const w of windows) w.close()
})
/** Waits `ms` for the page's promises. */
const settle = async (ms = 60) => new Promise((r) => setTimeout(r, ms))

/** The memory store : idbStore's three methods, plus `peek` for the test. */
function memoryStore() {
	let record
	return {
		get: async () => record && structuredClone(record),
		put: async (r) => void (record = structuredClone(r)),
		del: async () => void (record = undefined),
		spend: async () => {
			if (!record) return undefined
			record.triesLeft -= 1
			return structuredClone(record)
		},
		peek: () => record,
	}
}

/**
 * The page after a (re)start : the server answers `state`, the browser keeps
 * `store`.
 */
async function page({ store = memoryStore(), state = 'absent' } = {}) {
	const dom = new JSDOM(html, { url: 'http://127.0.0.1:26300/', runScripts: 'outside-only' })
	const w = dom.window
	windows.push(w)
	w.HTMLDialogElement.prototype.close = function () {
		if (!this.hasAttribute('open')) return
		this.removeAttribute('open')
		this.dispatchEvent(new w.Event('close'))
	}
	const posted = []
	let server = { state }
	w.fetch = (path, init) => {
		if (path !== '/api/token') return new Promise(() => {})
		if (init?.method === 'POST') {
			const { token } = JSON.parse(init.body)
			posted.push(token)
			server = { state: token === 'dead' ? 'refused' : 'valid', expiresAt: null, reason: 'HTTP 401' }
		}
		return Promise.resolve({ ok: true, json: async () => server })
	}
	w.WebSocket = class {
		static OPEN = 1
		readyState = 0
		/** Nothing : no socket in these tests. */
		addEventListener() {}
	}
	Object.assign(
		w,
		w.eval(`(() => {${source('shortcuts.js')}\nreturn { shortcuts, SHORTCUTS, SCOPES, keyOf, keyLabel } })()`),
	)
	Object.assign(w, w.eval(`(() => {${source('settings.js')}\nreturn { openSettings } })()`))
	w.parseMessage = parseMessage
	w.markdown = markdown
	w.resultCard = () => w.document.createElement('div')
	Object.assign(w, { setSessions() {}, setCurrent() {}, refreshProjects() {} })
	// The vault : vault.js's own code, its store and Node's WebCrypto handed in.
	w.testVault = () => createVault({ store, iterations: 1000 })
	w.eval(`(() => {${source('vault.js')}\n${source('unlock.js').replace('createVault()', 'testVault()')}})()`)
	for (const file of ['copy.js', 'app.js']) w.eval(source(file))
	await settle()
	/** The element of id `id`. */
	const $ = (id) => w.document.getElementById(id)
	/** Types `text` into `input`. */
	const type = (input, text) => {
		input.value = text
		input.dispatchEvent(new w.Event('input', { bubbles: true }))
	}
	/** The button of `data-role` `r` in the keep line. */
	const role = (r) => $('keep').querySelector(`[data-role="${r}"]`)
	/** The keep line's inputs, in order. */
	const fields = () => [...$('keep').querySelectorAll('input')]
	return {
		w,
		$,
		store,
		posted,
		type,
		role,
		fields,
		unlockOpen: () => $('unlock').hasAttribute('open'),
		settingsOpen: () => $('settings').hasAttribute('open'),
	}
}

/** Pastes `token` in Paramètres › Token and validates it. */
async function paste(p, token) {
	p.$('token-input').value = token
	p.$('token-form').requestSubmit()
	await settle()
}

test('paste then choose a code : the window stays on « Garder », the store holds the sealed token, the next start unlocks', async () => {
	const p = await page()
	assert.equal(p.settingsOpen(), true, 'no vault : the token window, as in 0.1')
	assert.equal(p.unlockOpen(), false)
	await paste(p, TOKEN)
	assert.deepEqual(p.posted, [TOKEN])
	assert.equal(p.settingsOpen(), true, 'kept open on the keep step')
	assert.match(p.$('keep').textContent, /Garder ton accès dans ce navigateur/)
	const [code, again] = p.fields()
	p.type(code, '48a29b13')
	assert.equal(code.value, '482913', 'digits only, 6 at most')
	p.type(again, '482913')
	p.role('keep').click()
	await settle(150)
	assert.equal(p.settingsOpen(), false)
	assert.equal(p.store.peek().kind, 'pin')
	assert.equal(p.store.peek().triesLeft, 5)

	const next = await page({ store: p.store })
	assert.equal(next.unlockOpen(), true, 'restart : « Déverrouiller le studio »')
	assert.equal(next.settingsOpen(), false)
	assert.equal(next.$('unlock-title').textContent, 'Déverrouiller le studio')
	next.type(next.$('unlock-code').querySelector('input'), '482913')
	await settle(150)
	assert.deepEqual(next.posted, [TOKEN], 'six digits submit by themselves ; the server gets the token back')
	assert.equal(next.unlockOpen(), false)
})

test('« Choisis un code » shows the digit just typed for a moment, then a dot ; the other code fields never show it', async () => {
	const p = await page()
	await paste(p, TOKEN)
	const [code] = p.fields()
	/** What the six boxes show. */
	const boxes = () => [...code.parentNode.querySelectorAll('.code-box')].map((b) => b.textContent).join('|')
	p.type(code, '4')
	assert.equal(boxes(), '4|||||')
	p.type(code, '48')
	assert.equal(boxes(), '•|8||||', 'only the last digit shows')
	await settle(900)
	assert.equal(boxes(), '•|•||||', 'then a dot')
	p.type(code, '4')
	assert.equal(boxes(), '•|||||', 'a digit erased shows nothing')
	p.type(code, '482913')
	assert.equal(boxes(), '•|•|•|•|•|3', 'a pasted code shows its last digit only')
	// Only where the code is chosen : « Retape-le » and the unlock screen stay dots.
	const again = p.fields()[1]
	p.type(again, '4')
	assert.equal([...again.parentNode.querySelectorAll('.code-box')][0].textContent, '•')
	p.type(code, '482913')
	p.type(again, '482913')
	p.role('keep').click()
	await settle(150)
	const next = await page({ store: p.store })
	const unlock = next.$('unlock-code').querySelector('input')
	next.type(unlock, '4')
	assert.equal(next.$('unlock-code').querySelector('.code-box').textContent, '•')
})

test('codes that differ, or too short, are refused and nothing is stored', async () => {
	const p = await page()
	await paste(p, TOKEN)
	const [code, again] = p.fields()
	p.type(code, '123')
	p.role('keep').click()
	assert.match(p.$('keep').textContent, /Le code fait 6 chiffres/)
	p.type(code, '123456')
	p.type(again, '123457')
	p.role('keep').click()
	await settle()
	assert.match(p.$('keep').textContent, /Les deux codes diffèrent/)
	assert.equal(p.store.peek(), undefined)
})

test('« Pas cette fois » keeps nothing and closes the window', async () => {
	const p = await page()
	await paste(p, TOKEN)
	p.role('no').click()
	await settle()
	assert.equal(p.store.peek(), undefined)
	assert.equal(p.settingsOpen(), false)
})

test('the passphrase option : 4 words at least, then the unlock screen asks for the phrase', async () => {
	const p = await page()
	await paste(p, TOKEN)
	p.role('swap').click()
	let [first, second] = p.fields()
	assert.equal(first.type, 'password')
	p.type(first, 'trois mots seulement')
	p.role('keep').click()
	assert.match(p.$('keep').textContent, /Au moins 4 mots/)
	;[first, second] = p.fields()
	p.type(first, 'cheval correct pile agrafe')
	p.type(second, 'cheval correct pile agrafe')
	p.role('keep').click()
	await settle(150)
	assert.equal(p.store.peek().kind, 'phrase')
	const next = await page({ store: p.store })
	assert.equal(next.$('unlock-forgot').textContent, 'Phrase oubliée ? Recolle ton accès.')
	next.$('unlock-code').querySelector('input').value = 'cheval correct pile agrafe'
	next.$('unlock-form').requestSubmit()
	await settle(150)
	assert.deepEqual(next.posted, [TOKEN])
})

/** A store holding TOKEN behind 482913. */
async function sealed() {
	const store = memoryStore()
	await createVault({ store, iterations: 1000 }).seal(TOKEN, '482913', 'pin')
	return store
}

test('wrong code ×5 : the tries counted down on screen, then the access erased and the token window opened', async () => {
	const p = await page({ store: await sealed() })
	const said = []
	for (let i = 0; i < 5; i++) {
		p.type(p.$('unlock-code').querySelector('input'), `00000${i}`)
		await settle(100)
		if (p.unlockOpen()) said.push(p.$('unlock-error').textContent)
	}
	assert.deepEqual(said, [
		'Code faux. Encore 4 essais.',
		'Code faux. Encore 3 essais.',
		'Code faux. Encore 2 essais.',
		'Code faux. Dernier essai.',
	])
	assert.equal(p.unlockOpen(), false)
	assert.equal(p.settingsOpen(), true)
	assert.equal(p.$('token-error').textContent, '5 essais faux : ton accès a été effacé de ce navigateur. Recolle-le.')
	assert.equal(p.store.peek(), undefined)
	assert.equal(p.$('keep').hidden, true, 'Paramètres no longer says it is kept')
	assert.equal(p.$('token-memory').hidden, false)
	assert.deepEqual(p.posted, [], 'nothing reached the server')
})

test('Enter on top of the 6-digit auto-submit runs one check : one try spent ; the field is empty once closed', async () => {
	const p = await page({ store: await sealed() })
	const input = p.$('unlock-code').querySelector('input')
	p.type(input, '000000')
	p.$('unlock-form').requestSubmit()
	await settle(150)
	assert.equal(p.store.peek().triesLeft, 4)
	assert.equal(p.$('unlock-error').textContent, 'Code faux. Encore 4 essais.')
	p.type(input, '482')
	p.$('unlock').close()
	assert.equal(input.value, '')
})

test('a wrong code after a reload still counts : the count lives with the record', async () => {
	const store = await sealed()
	const p = await page({ store })
	p.type(p.$('unlock-code').querySelector('input'), '000000')
	await settle(100)
	const again = await page({ store })
	again.type(again.$('unlock-code').querySelector('input'), '000001')
	await settle(100)
	assert.equal(again.$('unlock-error').textContent, 'Code faux. Encore 3 essais.')
})

test('« Code oublié » : the token window ; a new token pasted replaces the old access, « Pas cette fois » erases it', async () => {
	const p = await page({ store: await sealed() })
	p.$('unlock-forgot').click()
	assert.equal(p.unlockOpen(), false)
	assert.equal(p.settingsOpen(), true)
	await paste(p, OTHER)
	assert.match(p.$('keep').textContent, /Il remplace l’accès gardé avant/)
	p.role('no').click()
	await settle()
	assert.equal(p.store.peek(), undefined)
	assert.deepEqual(p.posted, [OTHER])
})

test('an access Claude no longer accepts is erased after unlocking, with the reason', async () => {
	const store = memoryStore()
	await createVault({ store, iterations: 1000 }).seal('dead', '482913', 'pin')
	const p = await page({ store })
	p.type(p.$('unlock-code').querySelector('input'), '482913')
	await settle(150)
	assert.deepEqual(p.posted, ['dead'])
	assert.equal(p.store.peek(), undefined)
	assert.match(p.$('token-error').textContent, /Claude n’accepte plus ton accès gardé/)
})

test('Paramètres › Token : the kept line, change the code (old one spends a try when wrong), forget', async () => {
	const store = await sealed()
	const p = await page({ store, state: 'valid' })
	assert.equal(p.unlockOpen(), false, 'the server already holds it (a reload) : nothing to unlock')
	assert.equal(p.$('keep').hidden, false)
	assert.equal(p.$('token-memory').hidden, true)
	assert.match(p.$('keep').textContent, /protégé par un code à 6 chiffres/)
	p.role('change').click()
	let [current, code, again] = p.fields()
	p.type(current, '111111')
	p.type(code, '135790')
	p.type(again, '135790')
	p.role('save').click()
	await settle(150)
	assert.match(p.$('keep').textContent, /Code faux. Encore 4 essais./)
	;[current] = p.fields()
	p.type(current, '482913')
	p.role('save').click()
	await settle(200)
	assert.match(p.$('keep').textContent, /Nouveau code enregistré/)
	const vault = createVault({ store, iterations: 1000 })
	assert.deepEqual(await vault.unseal('135790'), { ok: true, token: TOKEN })
	assert.deepEqual(await vault.unseal('482913'), { ok: false, triesLeft: 4 })
	p.role('forget').click()
	await settle()
	assert.equal(store.peek(), undefined)
	assert.match(p.$('token-memory').textContent, /il faudra recoller ton accès/)
})

test('Paramètres › Token with an access kept : the kept line first, the paste steps folded behind « Coller un nouveau token »', async () => {
	const p = await page({ store: await sealed(), state: 'valid' })
	p.$('token-badge').click()
	await settle()
	assert.equal(p.settingsOpen(), true)
	const section = p.$('keep').parentElement
	assert.equal(section.firstElementChild, p.$('keep'), 'the kept line is the first thing of the tab')
	assert.equal(p.$('keep').hidden, false)
	assert.equal(p.$('token-paste').hidden, true)
	const open = p.role('paste')
	assert.equal(open.textContent, 'Coller un nouveau token')
	open.click()
	assert.equal(p.$('token-paste').hidden, false)
	assert.equal(p.role('paste'), null)
	assert.equal(p.w.document.activeElement, p.$('token-input'))
	await paste(p, OTHER)
	assert.equal(p.$('token-paste').hidden, true, 'once accepted, the window is about keeping it')
	assert.match(p.$('keep').textContent, /Il remplace l’accès gardé avant/)
	p.$('settings').close()
	await settle()
	assert.equal(p.$('token-paste').hidden, true, 'closed and reopened : folded again')
	assert.ok(p.role('paste'))
	assert.deepEqual(p.posted, [OTHER])
})

test('no access kept, or « Code oublié » : the paste steps shown, no « Coller un nouveau token »', async () => {
	const none = await page()
	assert.equal(none.$('keep').hidden, true)
	assert.equal(none.$('token-paste').hidden, false)
	const p = await page({ store: await sealed() })
	p.$('unlock-forgot').click()
	await settle()
	assert.equal(p.$('token-paste').hidden, false)
	assert.equal(p.role('paste'), null)
})

test('the unlock screen never says « token »', async () => {
	const p = await page({ store: await sealed() })
	const dialog = p.$('unlock')
	assert.doesNotMatch(dialog.textContent, /token/i)
	p.type(p.$('unlock-code').querySelector('input'), '000000')
	await settle(100)
	assert.doesNotMatch(dialog.textContent, /token/i)
})

test('page-bridge.js names nothing of the vault ; page-guard.mjs still refuses /api/token (its behaviour : test/page-guard.test.mjs)', () => {
	const bridge = readFileSync(new URL('page-bridge.js', web), 'utf8')
	assert.doesNotMatch(bridge, /vault|unlock|indexedDB/)
	const guard = readFileSync(new URL('../server/page-guard.mjs', web), 'utf8')
	assert.match(guard, /path === '\/api\/token'/)
})
