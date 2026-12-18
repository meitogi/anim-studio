// The session gate's rule : when continuing a session costs more or answers
// worse, the composer is replaced by the gate (gate.js) until one click.
// Pure : no DOM, read by gate.js in the page and by the tests in Node. The
// first reason that holds wins : an example, then a cold cache, then a long
// context. A new session (no id) is never gated ; a running turn keeps the
// cache warm, so it is never cold.

/** From this share of the context window, a session is « long ». */
export const GATE_CONTEXT_AT = 60
/** The cache's lifetime when the replies do not say it : the CLI asks for 1 h. */
export const CACHE_TTL_DEFAULT = 60

/**
 * Why session `s` is gated, or null. `cacheAt` : the last reply (ms, this
 * page's clock) ; `ttl` : the cache's lifetime in minutes, null when unknown.
 * @param {{ id?: string|null, example?: boolean, busy?: boolean, percent?: number|null, cacheAt?: number|null, ttl?: number|null, now?: number }} s
 * @returns {'example'|'cold'|'long'|null}
 */
export function gateReason(s) {
	if (!s?.id) return null
	if (s.example) return 'example'
	const cacheAt = s.cacheAt
	if (
		!s.busy &&
		typeof cacheAt === 'number' &&
		(s.now ?? Date.now()) - cacheAt >= (s.ttl ?? CACHE_TTL_DEFAULT) * 60_000
	)
		return 'cold'
	if (s.percent >= GATE_CONTEXT_AT) return 'long'
	return null
}

/**
 * « 72 min », « 3 h », « 2 j » : how long a session has slept, in French.
 * @param {number} ms
 * @returns {string}
 */
export function sleptFr(ms) {
	const minutes = Math.max(0, Math.floor(ms / 60_000))
	if (minutes < 120) return `${minutes} min`
	const hours = Math.floor(minutes / 60)
	return hours < 48 ? `${hours} h` : `${Math.floor(hours / 24)} j`
}
