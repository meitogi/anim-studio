// A line diff for the Skills tab's « Comparer » : what changes from one text
// to the other, line by line (longest common subsequence). Pure, no DOM.

/**
 * Above this many line pairs, the texts are shown as all removed then all added (no table that big).
 */
export const DIFF_CELLS_MAX = 4_000_000

/**
 * The lines from `before` to `after` : [{ op, text }], op ' ' (kept),
 * '-' (only in `before`), '+' (only in `after`), in reading order.
 */
export function lineDiff(before, after) {
	const a = before === '' ? [] : before.split('\n')
	const b = after === '' ? [] : after.split('\n')
	const n = a.length
	const m = b.length
	if (n * m > DIFF_CELLS_MAX) return [...a.map((text) => ({ op: '-', text })), ...b.map((text) => ({ op: '+', text }))]
	// lcs[i * (m + 1) + j] : the common length of a[i..] and b[j..].
	const w = m + 1
	const lcs = new Uint32Array((n + 1) * w)
	for (let i = n - 1; i >= 0; i--)
		for (let j = m - 1; j >= 0; j--)
			lcs[i * w + j] = a[i] === b[j] ? lcs[(i + 1) * w + j + 1] + 1 : Math.max(lcs[(i + 1) * w + j], lcs[i * w + j + 1])
	const out = []
	let i = 0
	let j = 0
	while (i < n && j < m) {
		if (a[i] === b[j]) {
			out.push({ op: ' ', text: a[i] })
			i++
			j++
		} else if (lcs[(i + 1) * w + j] >= lcs[i * w + j + 1]) out.push({ op: '-', text: a[i++] })
		else out.push({ op: '+', text: b[j++] })
	}
	while (i < n) out.push({ op: '-', text: a[i++] })
	while (j < m) out.push({ op: '+', text: b[j++] })
	return out
}

/**
 * `lines` (from lineDiff) with the long kept runs folded : `context` kept
 * lines stay around each change, the rest becomes one { op: '…', count }.
 */
export function foldKept(lines, context = 2) {
	const out = []
	const total = lines.length
	let i = 0
	while (i < total) {
		if (lines[i].op !== ' ') {
			out.push(lines[i++])
			continue
		}
		let end = i
		while (end < total && lines[end].op === ' ') end++
		const head = i === 0 ? 0 : context
		const tail = end === total ? 0 : context
		if (end - i > head + tail + 1) {
			for (let k = i; k < i + head; k++) out.push(lines[k])
			out.push({ op: '…', count: end - i - head - tail })
			for (let k = end - tail; k < end; k++) out.push(lines[k])
		} else for (let k = i; k < end; k++) out.push(lines[k])
		i = end
	}
	return out
}
