// tools/measure/update-download.mjs : the two pure parts of the measure — which tags are
// releases, and what an update downloads given the layers the previous release left.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { releases, compare } from '../../tools/measure/update-download.mjs'

test('releases : only x.y.z tags, in release order', () => {
	assert.deepEqual(releases(['latest', '0.1.10', 'sha-967f6f2', '0.1.2', '0.2.0', '0.1.4']), [
		'0.1.2',
		'0.1.4',
		'0.1.10',
		'0.2.0',
	])
})

test('compare : an update downloads the layers the previous release did not have', () => {
	const layers = [
		{ digest: 'sha256:base', size: 90 },
		{ digest: 'sha256:deps-rebuilt', size: 227 },
		{ digest: 'sha256:web', size: 1 },
	]
	const result = compare(layers, { 'sha256:base': true, 'sha256:deps': true })
	assert.deepEqual(result, { total: 318, fresh: 228 })
	assert.deepEqual(
		layers.map((l) => l.kept),
		[true, false, false],
	)
})

test('compare : a first release downloads everything', () => {
	assert.deepEqual(compare([{ digest: 'sha256:a', size: 5 }], {}), { total: 5, fresh: 5 })
})
