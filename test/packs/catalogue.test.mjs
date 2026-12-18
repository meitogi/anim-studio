// The pack catalogue (runtime/packs.json) : names, pinned versions, the five
// groups the toolkit ships today at the toolkit's own versions, the three
// additions outside it — and the catalogue is not a core input.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PACK_NAME, isBundled, loadCatalogue } from '../../runtime/packs.mjs'
import { coreInputs } from '../../scripts/core-inputs.mjs'

const catalogue = loadCatalogue()
const toolkit = JSON.parse(readFileSync(new URL('../../template/toolkit/package.json', import.meta.url), 'utf8'))
const deps = toolkit.dependencies

test('catalogue : eight packs, valid names, exact versions, a label and a use each, no package twice', () => {
	assert.deepEqual(Object.keys(catalogue).sort(), [
		'dotlottie',
		'gl-transitions',
		'icons',
		'lottie',
		'noto',
		'pixi',
		'rapier',
		'rive',
	])
	const seen = {}
	for (const name in catalogue) {
		const p = catalogue[name]
		assert.match(name, PACK_NAME)
		assert.ok(p.label && p.for, name)
		for (const pkg in p.packages) {
			assert.match(p.packages[pkg], /^\d+\.\d+\.\d+$/, `${pkg} pinned`)
			assert.equal(seen[pkg], undefined, `${pkg} in ${seen[pkg]} and ${name}`)
			seen[pkg] = name
		}
	}
})

test('catalogue : the five groups are bundled today, at the toolkit versions ; the three additions are not', () => {
	const groups = {
		pixi: ['pixi.js', 'pixi-filters'],
		icons: ['lucide-static', '@tabler/icons', 'simple-icons'],
		noto: ['@fontsource/noto-color-emoji', '@fontsource/noto-sans'],
		lottie: ['lottie-web'],
		'gl-transitions': ['gl-transitions'],
	}
	for (const name in groups) {
		assert.deepEqual(Object.keys(catalogue[name].packages).sort(), groups[name].sort(), name)
		for (const pkg in catalogue[name].packages) assert.equal(catalogue[name].packages[pkg], deps[pkg], pkg)
		assert.equal(isBundled(catalogue[name]), true, name)
	}
	assert.deepEqual(catalogue.dotlottie.packages, { '@lottiefiles/dotlottie-web': '0.84.0' })
	assert.deepEqual(catalogue.rapier.packages, {
		'@dimforge/rapier3d-compat': '0.21.0',
		'@dimforge/rapier2d-compat': '0.21.0',
	})
	assert.deepEqual(catalogue.rive.packages, { '@rive-app/canvas': '2.61.0' })
	for (const name of ['dotlottie', 'rapier', 'rive']) assert.equal(isBundled(catalogue[name]), false, name)
})

test('catalogue : outside the core inputs (a new pack is an app update, not a core one)', () => {
	const paths = coreInputs().map((i) => i.path)
	assert.ok(!paths.some((p) => p.startsWith('runtime/')), paths.join(', '))
})
