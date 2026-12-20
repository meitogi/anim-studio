// scripts/release-gate.mjs : the gate's arguments it picks (the last tag, `--full`, no tag), the
// sandbox test's `docker run` (the app service's conditions, a linked node_modules mounted), and
// « could not measure » — never a pass — when docker or the image is missing or a case skipped.
// The two steps are stand-ins here : the real gate would run this suite inside itself.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { countsOf, gateArgs, imageArgs, imageStep, releaseGate, verdict } from '../../scripts/release-gate.mjs'

/** A step's result with `code`. */
const step = (code, pass = 0, fail = 0, skip = 0) => ({ code, line: `step ${code}`, pass, fail, skip })

test('by default the gate runs in release mode since the last tag ; --full or no tag runs it all', () => {
	assert.deepEqual(gateArgs({ full: false, tag: 'v0.1.4' }), ['--release', 'v0.1.4'])
	assert.deepEqual(gateArgs({ full: true, tag: 'v0.1.4' }), ['--all'])
	assert.deepEqual(gateArgs({ full: false, tag: null }), ['--all'])
})

test('the gate gets the arguments chosen, then the image runs, one line each and a totals line', () => {
	const seen = []
	const out = []
	const result = releaseGate({
		full: false,
		tag: 'v0.1.4',
		gate: (args) => (seen.push(args), step(0, 564, 0, 2)),
		image: () => step(0, 6),
		write: (line) => out.push(line),
	})
	assert.deepEqual(seen, [['--release', 'v0.1.4']])
	assert.equal(result.code, 0)
	assert.equal(out.length, 4)
	assert.match(out[0], /gate\.mjs --release v0\.1\.4 \(since v0\.1\.4\)/)
	assert.match(out[1], /^ {2}gate {3}green/)
	assert.match(out[2], /^ {2}image {2}green/)
	assert.equal(out[3], 'release gate : green — 570 pass · 0 fail · 2 skip')
})

test('--full hands the gate --all', () => {
	const seen = []
	releaseGate({
		full: true,
		tag: null,
		gate: (args) => (seen.push(args), step(0)),
		image: () => step(0, 6),
		write: () => {},
	})
	assert.deepEqual(seen, [['--all']])
})

test('a missing image is « could not measure », exit 2, even with the gate green', () => {
	const image = imageStep({ image: `anim-studio-app:no-such-tag-${process.pid}` })
	assert.equal(image.code, 2)
	assert.match(image.line, /^could not measure : no (image anim-studio-app:no-such-tag-|`docker`)/)
	const out = []
	const result = releaseGate({
		full: false,
		tag: 'v0.1.4',
		gate: () => step(0, 10),
		image: () => image,
		write: (line) => out.push(line),
	})
	assert.equal(result.code, 2)
	assert.match(out[2], /^ {2}image {2}NOT MEASURED {2}could not measure/)
	assert.match(out[3], /^release gate : NOT MEASURED/)
	assert.match(out[4], /is not a pass/)
})

test('no docker program is « could not measure » too', () => {
	const image = imageStep({ docker: `no-such-docker-${process.pid}` })
	assert.equal(image.code, 2)
	assert.match(image.line, /no `no-such-docker-\d+` \(ENOENT\)/)
})

test('a refusal wins over « not measured » ; all green is the only pass', () => {
	assert.equal(verdict([1, 2]), 1)
	assert.equal(verdict([0, 2]), 2)
	assert.equal(verdict([0, 0]), 0)
})

test("the image run is the app service's sandbox, with a linked node_modules mounted read-only at its real path", () => {
	const args = imageArgs({ tree: '/t', image: 'img', name: 'n', nodeModules: '/main/node_modules' })
	const text = args.join(' ')
	for (const part of ['--cap-drop ALL', '--read-only', 'seccomp=/t/seccomp.json', '--network none', '-v /t:/src:ro'])
		assert.ok(text.includes(part), part)
	assert.ok(text.includes('-v /main/node_modules:/main/node_modules:ro'))
	assert.deepEqual(args.slice(-4), ['node', 'img', '--test', 'test/preview/process.test.mjs'])
	assert.ok(!imageArgs({ tree: '/t', image: 'img', name: 'n' }).join(' ').includes('node_modules'))
})

test('the counts come from node:test’s summary ; a skipped case is counted', () => {
	assert.deepEqual(countsOf('ok\nℹ tests 6\nℹ pass 5\nℹ fail 0\nℹ skipped 1\n'), { pass: 5, fail: 0, skip: 1 })
	assert.deepEqual(countsOf('crashed'), { pass: 0, fail: 0, skip: 0 })
})
