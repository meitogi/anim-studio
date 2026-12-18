// How core and the app ship : the Dockerfile's two targets, the app-code
// volume in compose, the CI that builds core once and checks the app kept
// its layers (scripts/core-layers.mjs).

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { compareLayers } from '../../scripts/core-layers.mjs'

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')

test('Dockerfile : target core runs the launcher ; the app is core by digest plus one --link layer of the app', () => {
	const d = read('Dockerfile')
	assert.match(d, /^ARG CORE=core$/m)
	assert.match(d, /^FROM node:26-slim AS core$/m)
	assert.match(d, /^CMD \["node", "\/opt\/anim-studio\/core\/launch\.mjs"\]$/m)
	const app = d.slice(d.indexOf('FROM ${CORE} AS app'))
	assert.deepEqual(
		app.split('\n').filter((l) => l.trim() && !l.startsWith('#')),
		['FROM ${CORE} AS app', 'COPY --link --from=app-files /out/ /opt/anim-studio/'],
	)
	// every heavy layer of core : its own stage, fixed dates, --link
	for (const from of ['deps', 'ffmpeg', 'toolkit', 'extras'])
		assert.match(d, new RegExp(`^COPY --link --from=${from} `, 'm'), from)
	const touches = d.match(/touch -h -d "@\$FIXED_TIME"/g) || []
	assert.equal(touches.length, 5, 'deps, ffmpeg, toolkit, extras, app-files')
	assert.match(
		d,
		/rm -rf node_modules\/node-pty\/prebuilds node_modules\/\.package-lock\.json/,
		"npm's hidden lockfile names the app version",
	)
})

test("compose : the app-code volume, read-write in the gateway, read-only in app, at the launcher's folder", () => {
	for (const file of ['compose.yaml', 'compose.release.yaml']) {
		const c = read(file)
		const gateway = c.slice(c.indexOf('  gateway:'), c.indexOf('  app:'))
		const app = c.slice(c.indexOf('  app:'), c.indexOf('\nnetworks:'))
		assert.match(gateway, /^\s+- app-code:\/app-code$/m, file)
		assert.match(app, /^\s+- app-code:\/opt\/anim-studio\/apps:ro$/m, file)
		assert.match(c, /^volumes:[\s\S]*^\s+app-code:$/m, file)
	}
	assert.match(read('compose.release.yaml'), /anim-studio-gateway:\$\{ANIM_STUDIO_CORE_VERSION:-latest\}/)
	assert.match(read('gateway/Dockerfile'), /mkdir -p \/data \/app-code && chown node:node \/data \/app-code/)
})

test('image.yml : core built only when its version is missing, the app on it by digest, core layers checked, archive signed', () => {
	const y = read('.github/workflows/image.yml')
	assert.match(y, /run: node scripts\/core-inputs\.mjs/)
	assert.match(y, /imagetools inspect "\$ref"/)
	assert.match(y, /if: steps\.published\.outputs\.core != 'true'\n\s+uses: docker\/build-push-action/)
	assert.match(y, /target: core/)
	assert.match(y, /target: app\n\s+build-args: CORE=\$\{\{ steps\.core\.outputs\.ref \}\}/)
	assert.match(y, /node scripts\/core-layers\.mjs "\$\{\{ steps\.core\.outputs\.ref \}\}"/)
	assert.match(y, /UPDATE_SIGNING_KEY: \$\{\{ secrets\.UPDATE_SIGNING_KEY \}\}/)
	assert.match(y, /gh release create "\$tag" --draft/)
	assert.match(y, /value=\$\{\{ steps\.name\.outputs\.core_version \}\}/, 'gateway and core tagged with core/VERSION')
})

test('core-layers : core kept on every platform passes ; a moved layer, a missing platform or no app layer fails', () => {
	const core = { 'linux/amd64': ['a1', 'a2'], 'linux/arm64': ['b1', 'b2'] }
	assert.deepEqual(compareLayers(core, { 'linux/amd64': ['a1', 'a2', 'x'], 'linux/arm64': ['b1', 'b2', 'y'] }), [])
	assert.deepEqual(compareLayers(core, { 'linux/amd64': ['a1', 'z', 'x'], 'linux/arm64': ['b1', 'b2', 'y'] }), [
		'linux/amd64 : layer 2 of 2 differs (a2 → z)',
	])
	assert.deepEqual(compareLayers(core, { 'linux/amd64': ['a1', 'a2', 'x'] }), ['linux/arm64 : no app image'])
	assert.deepEqual(compareLayers(core, { 'linux/amd64': ['a1', 'a2'], 'linux/arm64': ['b1', 'b2', 'y'] }), [
		'linux/amd64 : no app layer on top of core',
	])
	assert.deepEqual(compareLayers({}, {}), ['core : no platform found'])
})
