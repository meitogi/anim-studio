// The line diff of the Skills tab's « Comparer » (web/diff.js).

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DIFF_CELLS_MAX, foldKept, lineDiff } from '../../web/diff.js'

/** Each line as one string : its op then its text, or « … count ». */
const shown = (lines) => lines.map((l) => (l.op === '…' ? `… ${l.count}` : `${l.op}${l.text}`))

test('lineDiff : kept, removed and added lines in reading order', () => {
	assert.deepEqual(shown(lineDiff('a\nb\nc', 'a\nB\nc\nd')), [' a', '-b', '+B', ' c', '+d'])
	assert.deepEqual(shown(lineDiff('', 'x')), ['+x'])
	assert.deepEqual(shown(lineDiff('x', '')), ['-x'])
	assert.deepEqual(shown(lineDiff('same', 'same')), [' same'])
})

test('lineDiff : texts too big for the table are all removed then all added', () => {
	const big = Array.from({ length: Math.ceil(Math.sqrt(DIFF_CELLS_MAX)) + 1 }, (_, i) => `l${i}`).join('\n')
	const out = lineDiff(big, `${big}\nmore`)
	assert.equal(out[0].op, '-')
	assert.equal(out.at(-1).text, 'more')
})

test('foldKept : long kept runs fold to a count, two lines of context around each change', () => {
	const before = Array.from({ length: 20 }, (_, i) => `l${i}`).join('\n')
	const after = before.replace('l10', 'L10')
	assert.deepEqual(shown(foldKept(lineDiff(before, after))), [
		'… 8',
		' l8',
		' l9',
		'-l10',
		'+L10',
		' l11',
		' l12',
		'… 7',
	])
})
