// The Claude Code token : held in this process's memory only, never written
// to disk, never put in this process's environment, never logged. It reaches
// a `claude` child through that child's own env (see childEnv in chat.mjs).

const VALIDATE_URL = 'https://api.anthropic.com/api/oauth/validate'
const PROFILE_URL = 'https://api.anthropic.com/api/oauth/profile'
const INFERENCE_URL = 'https://api.anthropic.com/v1/messages/count_tokens'
const RECHECK_MS = 60 * 60 * 1000

/**
 * Looks for an expiry anywhere in the /validate answer. No field name is
 * assumed : any key containing "expir" whose value reads as a date (ISO
 * string, or epoch seconds / milliseconds) counts. Returns an ISO string or null.
 */
export function findExpiry(value) {
	if (!value || typeof value !== 'object') return null
	for (const key in value) {
		const v = value[key]
		if (/expir/i.test(key)) {
			let ms = NaN
			if (typeof v === 'number') ms = v < 1e12 ? v * 1000 : v
			else if (typeof v === 'string') ms = /^\d+$/.test(v) ? Number(v) * (v.length <= 10 ? 1000 : 1) : Date.parse(v)
			if (Number.isFinite(ms) && ms > Date.UTC(2020, 0, 1)) return new Date(ms).toISOString()
		}
		if (v && typeof v === 'object') {
			const nested = findExpiry(v)
			if (nested) return nested
		}
	}
	return null
}

async function call(fetchImpl, method, url, token) {
	return fetchImpl(url, {
		method,
		headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
		signal: AbortSignal.timeout(15_000),
	})
}

/**
 * A `claude setup-token` token carries the `user:inference` scope only, so
 * /validate and /profile answer 403 for a perfectly good token. It is then
 * judged on what it is for : a free token count, which needs that scope.
 */
async function checkInference(fetchImpl, token, checkedAt) {
	let res
	try {
		res = await fetchImpl(INFERENCE_URL, {
			method: 'POST',
			headers: {
				authorization: `Bearer ${token}`,
				'content-type': 'application/json',
				'anthropic-version': '2023-06-01',
				'anthropic-beta': 'oauth-2025-04-20',
			},
			body: JSON.stringify({ model: 'claude-haiku-4-5', messages: [{ role: 'user', content: 'ok' }] }),
			signal: AbortSignal.timeout(15_000),
		})
	} catch (e) {
		return { state: 'unknown', reason: e.name === 'TimeoutError' ? 'timeout' : 'network', checkedAt }
	}
	if (res.status === 401 || res.status === 403) return { state: 'refused', reason: `HTTP ${res.status}`, checkedAt }
	if (!res.ok) return { state: 'unknown', reason: `HTTP ${res.status}`, checkedAt }
	return {
		state: 'valid',
		expiresAt: null,
		account: null,
		plan: null,
		validateFields: [],
		inferenceOnly: true,
		checkedAt,
	}
}

/**
 * Asks Anthropic whether the token is good. Never throws, never echoes the
 * answer body (it could quote the token back) — only the fields shown.
 */
export async function checkToken(token, fetchImpl = fetch) {
	const checkedAt = new Date().toISOString()
	let res
	try {
		res = await call(fetchImpl, 'POST', VALIDATE_URL, token)
	} catch (e) {
		return { state: 'unknown', reason: e.name === 'TimeoutError' ? 'timeout' : 'network', checkedAt }
	}
	if (res.status === 401) return { state: 'refused', reason: 'HTTP 401', checkedAt }
	if (res.status === 403) return checkInference(fetchImpl, token, checkedAt)
	if (!res.ok) return { state: 'unknown', reason: `HTTP ${res.status}`, checkedAt }
	let validation = {}
	try {
		validation = await res.json()
	} catch {}
	let profile = null
	try {
		const p = await call(fetchImpl, 'GET', PROFILE_URL, token)
		if (p.ok) profile = await p.json()
	} catch {}
	const account = profile?.account
	const org = profile?.organization
	return {
		state: 'valid',
		expiresAt: findExpiry(validation),
		account: account?.email || null,
		plan: org ? [org.organization_type, org.rate_limit_tier].filter(Boolean).join(' · ') || null : null,
		// Field names only, to document what /validate really returns (step 0).
		validateFields: Object.keys(validation),
		checkedAt,
	}
}

export function createTokenStore({ fetchImpl = fetch, onChange = () => {} } = {}) {
	let token = null
	let status = { state: 'absent' }
	let timer = null

	const recheck = async () => {
		if (!token) return
		const current = token
		const next = await checkToken(current, fetchImpl)
		if (token === current) status = next
	}

	return {
		get: () => token,
		status: () => status,
		async set(value) {
			token = value
			status = { state: 'checking' }
			onChange()
			clearInterval(timer)
			timer = setInterval(recheck, RECHECK_MS)
			timer.unref?.()
			await recheck()
			return status
		},
		recheck,
	}
}
