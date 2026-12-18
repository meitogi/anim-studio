// The feature pages of docs/features/<slug>/ follow docs/features/PAGE-FORMAT.md : a slug of the
// feature map, the page in English and French, the picture first, level 1 short and unheaded,
// the two level headings in order, level 3 folded, no emoji, and one flow step per numbered arrow
// of the schema. Every feature of the map has its page (the atlas shows « à écrire » until then) ; a
// design page of something not built yet is not checked : a folder outside the map whose README.md
// says « > Design ».

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const FEATURES = new URL('../../docs/features/', import.meta.url).pathname
const LANGS = {
	'README.md': { other: 'README.fr.md', h2: ['How it fits', 'Technical'], flow: 'The flow' },
	'README.fr.md': { other: 'README.md', h2: ["Comment ça s'imbrique", 'Technique'], flow: 'Le déroulé' },
}

/** The step numbers that start the schema's arrow labels, in file order. */
function arrowSteps(scene) {
	const byId = {}
	for (const el of scene.elements) byId[el.id] = el
	const steps = []
	for (const el of scene.elements) {
		if (el.type !== 'arrow') continue
		for (const b of el.boundElements ?? []) {
			const m = b.type === 'text' && /^(\d+)\s/.exec(byId[b.id]?.text ?? '')
			if (m) steps.push(Number(m[1]))
		}
	}
	return steps
}

/**
 * What is wrong with the feature folder `dir` named `slug`, as sentences ; [] when it follows the format.
 * @param {string} dir
 * @param {string} slug
 * @param {string[]} slugs the feature map's slugs
 */
function problems(dir, slug, slugs) {
	const out = []
	const readme = join(dir, 'README.md')
	if (!slugs.includes(slug) && existsSync(readme) && /^> Design\b/m.test(readFileSync(readme, 'utf8'))) return out
	if (!slugs.includes(slug)) out.push(`${slug} is not a feature of features.json`)
	for (const f of ['schema.excalidraw', 'schema.png']) if (!existsSync(join(dir, f))) out.push(`${slug} : no ${f}`)
	const steps = existsSync(join(dir, 'schema.excalidraw'))
		? arrowSteps(JSON.parse(readFileSync(join(dir, 'schema.excalidraw'), 'utf8')))
		: []
	for (const file in LANGS) {
		const lang = LANGS[file]
		if (!existsSync(join(dir, file))) {
			out.push(`${slug} : no ${file}`)
			continue
		}
		const text = readFileSync(join(dir, file), 'utf8')
		const where = `${slug}/${file}`
		if (!text.startsWith('> ') || !text.split('\n')[0].includes(`(${lang.other})`))
			out.push(`${where} : the first line links ${lang.other}`)
		if (!text.includes(`\n# `) || !text.includes(`(\`${slug}\`)`)) out.push(`${where} : the title names (\`${slug}\`)`)
		const h2 = [...text.matchAll(/^## (.+)$/gm)].map((m) => m[1].trim())
		if (h2.join(' | ') !== lang.h2.join(' | ')) out.push(`${where} : the ## headings are « ${h2.join(' | ')} »`)
		const top = text.split(/^## /m)[0]
		if (!/^!\[[^\]]+\]\(schema\.png\)$/m.test(top)) out.push(`${where} : no ![…](schema.png) above the first ##`)
		const words = top
			.split('\n')
			.filter((l) => l.trim() && !/^(> |# |!\[)/.test(l))
			.join(' ')
			.split(/\s+/).length
		if (words > 60) out.push(`${where} : level 1 holds ${words} words, 60 at most`)
		const last = text.split(/^## /m).at(-1)
		if (!/^<details>$/m.test(last) || !/^<\/details>\s*$/.test(last.slice(last.lastIndexOf('</details>'))))
			out.push(`${where} : level 3 is not folded in <details>`)
		if (/\p{Extended_Pictographic}/u.test(text.replace(/[©®™↔→←↑↓]/g, ''))) out.push(`${where} : an emoji or icon`)
		const flow = text.split(`### ${lang.flow}\n`)[1]?.split(/^#{2,3} /m)[0] ?? ''
		const items = [...flow.matchAll(/^(\d+)\. /gm)].map((m) => Number(m[1]))
		const want = [...steps].sort((a, b) => a - b)
		if (items.join() !== want.join())
			out.push(
				`${where} : the flow's steps ${items.join(',') || 'none'} ≠ the schema's arrows ${want.join(',') || 'none'}`,
			)
	}
	return out
}

const slugs = Object.keys(JSON.parse(readFileSync(join(FEATURES, 'features.json'), 'utf8')).features)

test('every feature folder of docs/features follows PAGE-FORMAT.md', () => {
	const dirs = readdirSync(FEATURES, { withFileTypes: true }).filter((e) => e.isDirectory())
	assert.ok(
		dirs.some((d) => d.name === 'export'),
		'export, the example page, is there',
	)
	const found = []
	for (const d of dirs) found.push(...problems(join(FEATURES, d.name), d.name, slugs))
	assert.deepEqual(found, [])
})

test('every feature of features.json has its page', () => {
	assert.deepEqual(
		slugs.filter((slug) => !existsSync(join(FEATURES, slug, 'README.md'))),
		[],
	)
})

test('a page off the format is named, with what is off', () => {
	const dir = mkdtempSync(join(tmpdir(), 'feature-page-'))
	try {
		const page = join(dir, 'export')
		mkdirSync(page)
		/** An arrow `id` and its label `label`, as Excalidraw binds them. */
		const arrow = (id, label) => [
			{ id, type: 'arrow', boundElements: [{ type: 'text', id: `${id}-l` }] },
			{ id: `${id}-l`, type: 'text', text: label },
		]
		writeFileSync(
			join(page, 'schema.excalidraw'),
			JSON.stringify({ elements: [...arrow('a', '1 go'), ...arrow('b', '2 back')] }),
		)
		writeFileSync(join(page, 'README.md'), '# Export\n\nText.\n\n## Technical\n\nOpen.\n')
		const found = problems(page, 'export', slugs)
		assert.deepEqual(found, [
			'export : no schema.png',
			'export/README.md : the first line links README.fr.md',
			'export/README.md : the title names (`export`)',
			'export/README.md : the ## headings are « Technical »',
			'export/README.md : no ![…](schema.png) above the first ##',
			'export/README.md : level 3 is not folded in <details>',
			"export/README.md : the flow's steps none ≠ the schema's arrows 1,2",
			'export : no README.fr.md',
		])
		assert.deepEqual(problems(page, 'exports', slugs).slice(0, 1), ['exports is not a feature of features.json'])
		writeFileSync(join(page, 'README.md'), '# Engine\n\n> Design, not built yet.\n')
		assert.deepEqual(problems(page, 'engine', slugs), [], 'a design page outside the map is skipped')
		assert.equal(problems(page, 'export', slugs).length > 0, true, 'a feature folder is checked, design or not')
	} finally {
		rmSync(dir, { recursive: true, force: true })
	}
})
