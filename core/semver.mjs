// Version numbers as core and the app use them : x.y.z only (no pre-release),
// and the two ranges an app may ask of core (`^x.y.z`, `x.y.z`).
// Shared by the launcher (core/launch.mjs) and the gateway (gateway/update.mjs).

/**
 * 'x.y.z' → [x, y, z] ; anything else → null.
 * @param {unknown} text
 * @returns {number[] | null}
 */
export function parseVersion(text) {
	const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(String(text ?? '').trim())
	return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null
}

/**
 * > 0 when a is newer than b, 0 when equal ; both 'x.y.z' (an unreadable one counts as 0.0.0).
 * @param {string} a
 * @param {string} b
 * @returns {number}
 */
export function compareVersions(a, b) {
	const x = parseVersion(a) || [0, 0, 0]
	const y = parseVersion(b) || [0, 0, 0]
	return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]
}

/**
 * True when `version` is in `range` : `^1.2.3` (same major, at least 1.2.3 ;
 * `^0.2.3` : same minor), or an exact `1.2.3`. Any other range → false.
 * @param {string} version
 * @param {string} range
 * @returns {boolean}
 */
export function satisfies(version, range) {
	const v = parseVersion(version)
	const text = String(range ?? '').trim()
	const caret = text.startsWith('^')
	const r = parseVersion(caret ? text.slice(1) : text)
	if (!v || !r) return false
	if (!caret) return compareVersions(version, text) === 0
	if (compareVersions(version, text.slice(1)) < 0) return false
	return r[0] > 0 ? v[0] === r[0] : v[0] === 0 && v[1] === r[1]
}
