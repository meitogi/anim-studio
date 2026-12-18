// The vault : the Claude access (the token) kept across restarts, encrypted in
// this browser behind a 6-digit code or a passphrase. WebCrypto only :
// PBKDF2-SHA-256 turns the code into a non-extractable AES-256-GCM key ; the
// record (ciphertext, salt, IV, iterations, tries left) sits in the page
// origin's IndexedDB. The plain token exists only for the moment it is sealed
// or unsealed, then goes to POST /api/token as a pasted one does.
//
// The tries counter is taken *before* the slow derivation : closing the tab
// mid-check still spends the try. 5 wrong codes erase the record.
// docs/features/token-pin/SECURITY.md says what this does and does not stop.

export const ITERATIONS = 600_000
export const TRIES = 5
const AAD = new TextEncoder().encode('anim-studio vault v1')
const DB = 'anim-studio'
const STORE = 'vault'
const KEY = 'access'

/**
 * The IndexedDB store : get / put / del of one record. Tests pass a memory
 * one with the same three methods.
 */
export function idbStore(idb = globalThis.indexedDB) {
	/** The database, created on first use. */
	const open = () =>
		new Promise((resolve, reject) => {
			const req = idb.open(DB, 1)
			req.onupgradeneeded = () => req.result.createObjectStore(STORE)
			req.onsuccess = () => resolve(req.result)
			req.onerror = () => reject(req.error)
		})
	/** Runs `fn` on the store in one transaction : its request's result. */
	const run = async (mode, fn) => {
		const db = await open()
		try {
			return await new Promise((resolve, reject) => {
				const tx = db.transaction(STORE, mode)
				const req = fn(tx.objectStore(STORE))
				tx.oncomplete = () => resolve(req.result)
				tx.onerror = () => reject(tx.error)
			})
		} finally {
			db.close()
		}
	}
	return {
		get: () => run('readonly', (s) => s.get(KEY)),
		put: (record) => run('readwrite', (s) => s.put(record, KEY)),
		del: () => run('readwrite', (s) => s.delete(KEY)),
	}
}

/** The AES-GCM key from `secret` and `salt` : derived, never extractable. */
async function keyFrom(secret, salt, iterations, subtle) {
	const base = await subtle.importKey('raw', new TextEncoder().encode(secret), 'PBKDF2', false, ['deriveKey'])
	return subtle.deriveKey(
		{ name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
		base,
		{ name: 'AES-GCM', length: 256 },
		false,
		['encrypt', 'decrypt'],
	)
}

/**
 * A 6-digit code, or a passphrase of at least 4 words : '' when good, else
 * the reason (French, shown as is).
 */
export function secretProblem(secret, kind) {
	if (kind === 'pin') return /^\d{6}$/.test(secret) ? '' : 'Le code fait 6 chiffres.'
	return secret.trim().split(/\s+/).length >= 4 ? '' : 'Au moins 4 mots, séparés par des espaces.'
}

/**
 * The vault over `store` (IndexedDB by default), every method async. `info`,
 * `seal` (replaces any record, 5 tries), `unseal` (one try spent first ; 0
 * left : erased) and `forget` — their answers are on each method.
 */
export function createVault({ store = idbStore(), subtle = globalThis.crypto.subtle, iterations = ITERATIONS } = {}) {
	/** `n` random bytes. */
	const random = (n) => globalThis.crypto.getRandomValues(new Uint8Array(n))
	return {
		/** null, or { kind: 'pin' | 'phrase', triesLeft }. */
		async info() {
			const r = await store.get()
			return r ? { kind: r.kind, triesLeft: r.triesLeft } : null
		},
		/** Encrypts `token` under `secret`, fresh salt and IV, tries back to 5. */
		async seal(token, secret, kind) {
			const problem = secretProblem(secret, kind)
			if (problem) throw new Error(problem)
			const salt = random(16)
			const iv = random(12)
			const key = await keyFrom(secret, salt, iterations, subtle)
			const data = await subtle.encrypt(
				{ name: 'AES-GCM', iv, additionalData: AAD },
				key,
				new TextEncoder().encode(token),
			)
			await store.put({ v: 1, kind, salt, iv, iterations, data, triesLeft: TRIES })
		},
		/** { ok: true, token }, { ok: false, triesLeft } or { ok: false, absent: true }. */
		async unseal(secret) {
			const r = await store.get()
			if (!r) return { ok: false, absent: true }
			const triesLeft = r.triesLeft - 1
			await store.put({ ...r, triesLeft })
			try {
				const key = await keyFrom(secret, r.salt, r.iterations, subtle)
				const plain = await subtle.decrypt({ name: 'AES-GCM', iv: r.iv, additionalData: AAD }, key, r.data)
				await store.put({ ...r, triesLeft: TRIES })
				return { ok: true, token: new TextDecoder().decode(plain) }
			} catch {
				if (triesLeft <= 0) await store.del()
				return { ok: false, triesLeft: Math.max(0, triesLeft) }
			}
		},
		/** Erases the record. */
		forget: () => store.del(),
	}
}
