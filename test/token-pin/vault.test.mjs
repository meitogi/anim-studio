// The vault (web/vault.js) on Node's own WebCrypto : the token comes back from
// the right code, a wrong one spends a try and gives nothing, the fifth wrong
// one erases the record ; what is stored never holds the token in clear.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createVault, secretProblem, ITERATIONS, TRIES } from '../../web/vault.js'

const TOKEN = `sk-ant-oat01-${'x'.repeat(40)}-fake`

/** The memory store : the same three methods as idbStore, nothing more. */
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

// 1 000 iterations : the derivation is the same code, only faster ; the shipped count is checked apart.
/** A fast vault over a memory store. */
const vault = (store = memoryStore()) => ({ store, v: createVault({ store, iterations: 1000 }) })

test('the shipped count is OWASP’s floor or more, and 5 tries', () => {
	assert.ok(ITERATIONS >= 600_000)
	assert.equal(TRIES, 5)
})

test('seal then unseal with the right code gives the token back, tries reset to 5', async () => {
	const { store, v } = vault()
	await v.seal(TOKEN, '482913', 'pin')
	assert.deepEqual(await v.info(), { kind: 'pin', triesLeft: 5 })
	const r = await v.unseal('482913')
	assert.deepEqual(r, { ok: true, token: TOKEN })
	assert.equal(store.peek().triesLeft, 5)
})

test('the stored record holds no token in clear, a 16-byte salt and a 12-byte IV, fresh at each seal', async () => {
	const { store, v } = vault()
	await v.seal(TOKEN, '482913', 'pin')
	const first = store.peek()
	const bytes = Buffer.from(first.data).toString('latin1')
	assert.ok(!bytes.includes('sk-ant'), 'ciphertext only')
	assert.ok(!JSON.stringify(first, (k, x) => (x instanceof Uint8Array ? [...x] : x)).includes('sk-ant'))
	assert.equal(first.salt.length, 16)
	assert.equal(first.iv.length, 12)
	assert.equal(first.iterations, 1000)
	await v.seal(TOKEN, '482913', 'pin')
	assert.notDeepEqual(store.peek().salt, first.salt)
	assert.notDeepEqual(store.peek().iv, first.iv)
})

test('a wrong code gives no token and spends one try ; the right one after it still works', async () => {
	const { v } = vault()
	await v.seal(TOKEN, '482913', 'pin')
	assert.deepEqual(await v.unseal('000000'), { ok: false, triesLeft: 4 })
	assert.deepEqual(await v.info(), { kind: 'pin', triesLeft: 4 })
	assert.deepEqual(await v.unseal('482913'), { ok: true, token: TOKEN })
	assert.deepEqual(await v.info(), { kind: 'pin', triesLeft: 5 })
})

test('5 wrong codes erase the record : the right code then finds nothing', async () => {
	const { store, v } = vault()
	await v.seal(TOKEN, '482913', 'pin')
	const left = []
	for (let i = 0; i < 5; i++) left.push((await v.unseal(`00000${i}`)).triesLeft)
	assert.deepEqual(left, [4, 3, 2, 1, 0])
	assert.equal(store.peek(), undefined)
	assert.equal(await v.info(), null)
	assert.deepEqual(await v.unseal('482913'), { ok: false, absent: true })
})

test('the try is spent before the derivation : a check that never finishes still counts', async () => {
	const store = memoryStore()
	await createVault({ store, iterations: 1000 }).seal(TOKEN, '482913', 'pin')
	const subtle = Object.create(globalThis.crypto.subtle)
	subtle.importKey = () => new Promise(() => {}) // the tab closed mid-derivation
	createVault({ store, subtle, iterations: 1000 }).unseal('000000')
	await new Promise((r) => setTimeout(r, 20))
	assert.equal(store.peek().triesLeft, 4)
})

test('a passphrase vault : the phrase opens it, typed with other spaces or composed accents too ; another phrase does not', async () => {
	const { v } = vault()
	const phrase = 'cheval correct pile agrafe été'
	await v.seal(TOKEN, phrase, 'phrase')
	assert.deepEqual(await v.info(), { kind: 'phrase', triesLeft: 5 })
	assert.deepEqual(await v.unseal('cheval correct pile agrafe ete'), { ok: false, triesLeft: 4 })
	assert.deepEqual(await v.unseal('  cheval  correct pile agrafe e\u0301te\u0301 '), { ok: true, token: TOKEN })
})

test('two checks at once spend two tries : the counter is read and lowered in one step', async () => {
	const { store, v } = vault()
	await v.seal(TOKEN, '482913', 'pin')
	const both = await Promise.all([v.unseal('000000'), v.unseal('000001')])
	assert.deepEqual(both.map((r) => r.triesLeft).sort(), [3, 4])
	assert.equal(store.peek().triesLeft, 3)
})

test('a record whose kind was changed does not open, even with the right code', async () => {
	const { store, v } = vault()
	await v.seal(TOKEN, '482913', 'pin')
	await store.put({ ...store.peek(), kind: 'phrase' })
	assert.deepEqual(await v.unseal('482913'), { ok: false, triesLeft: 4 })
})

test('codes and phrases too weak are refused before anything is stored', async () => {
	assert.equal(secretProblem('12345', 'pin'), 'Le code fait 6 chiffres.')
	assert.equal(secretProblem('12345a', 'pin'), 'Le code fait 6 chiffres.')
	assert.equal(secretProblem('482913', 'pin'), '')
	assert.equal(secretProblem('trois mots seulement', 'phrase'), 'Au moins 4 mots, séparés par des espaces.')
	assert.match(secretProblem('a b c d', 'phrase'), /Au moins 16 lettres/)
	assert.equal(secretProblem('cheval correct pile agrafe', 'phrase'), '')
	const { store, v } = vault()
	await assert.rejects(v.seal(TOKEN, '123', 'pin'), /6 chiffres/)
	assert.equal(store.peek(), undefined)
})

test('forget erases the record', async () => {
	const { v } = vault()
	await v.seal(TOKEN, '482913', 'pin')
	await v.forget()
	assert.equal(await v.info(), null)
})

test('the shipped count, measured here : one derivation of 600 000 iterations', async () => {
	const store = memoryStore()
	const real = createVault({ store })
	const t = performance.now()
	await real.seal(TOKEN, '482913', 'pin')
	const ms = performance.now() - t
	assert.ok(ms < 5000, `${Math.round(ms)} ms`)
	// The count a default vault really used, read back from what it stored.
	assert.equal(store.peek().iterations, ITERATIONS)
	assert.ok(store.peek().iterations >= 600_000)
})
