// The READMEs show the panel's PowerShell commands (web/version.js COMMANDS)
// and the macOS / Linux ones (UNIX_COMMANDS),
// never a hand copy that drifts : each command appears verbatim, the install
// line on a line of its own. And every relative link of the docs resolves.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { COMMANDS, UNIX_COMMANDS } from '../../web/version.js'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const READMES = ['README.md', 'README.fr.md']

for (const name of READMES) {
	const text = readFileSync(join(ROOT, name), 'utf8')
	const lines = text.split('\n')

	test(`${name} : the install / update line is COMMANDS' own, alone on its line`, () => {
		const install = COMMANDS.find((c) => c.id === 'install').command
		assert.ok(
			lines.filter((l) => l === install).length >= 2,
			`${name} needs the install line twice (install, update) : ${install}`,
		)
	})

	test(`${name} : the macOS / Linux commands are UNIX_COMMANDS' text, verbatim`, () => {
		const install = UNIX_COMMANDS.find((c) => c.id === 'install').command
		assert.ok(
			lines.filter((l) => l === install).length >= 2,
			`${name} needs the install.sh line twice (install, update) : ${install}`,
		)
		for (const { id, command } of UNIX_COMMANDS) {
			if (id === 'install') continue
			assert.ok(text.includes(`\`${command}\``), `${name} lacks the macOS / Linux ${id} command : ${command}`)
		}
	})

	test(`${name} : every other command is COMMANDS' text, verbatim`, () => {
		for (const { id, command } of COMMANDS) {
			if (id === 'install') continue
			assert.ok(text.includes(`\`${command}\``), `${name} lacks the ${id} command : ${command}`)
		}
	})
}

test('relative links of the READMEs and docs/*.md resolve', () => {
	const files = [...READMES, 'CHANGELOG.md']
	for (const f of readdirSync(join(ROOT, 'docs'))) if (f.endsWith('.md')) files.push(`docs/${f}`)
	const missing = []
	for (const file of files) {
		const text = readFileSync(join(ROOT, file), 'utf8')
		for (const m of text.matchAll(/\]\(([^)\s]+)\)/g)) {
			const target = m[1].split('#')[0]
			if (!target || /^[a-z]+:/i.test(target)) continue
			if (!existsSync(join(ROOT, dirname(file), decodeURIComponent(target)))) missing.push(`${file} → ${m[1]}`)
		}
	}
	assert.deepEqual(missing, [])
})

test('the English example files keep the French prompts of the French ones, verbatim and in order', () => {
	const parts = ['EXAMPLES', 'EXAMPLES-SIX', 'EXAMPLES-SHOWCASE']
	const prompts = (suffix) =>
		parts.flatMap((part) => {
			const text = readFileSync(join(ROOT, 'docs', part + suffix), 'utf8')
			return [...text.matchAll(/^```\n([\s\S]*?)\n```$/gm)].map((m) => m[1])
		})
	const fr = prompts('.fr.md')
	assert.equal(fr.length, 18, 'prompt 0, the six examples, the eight of the showcase, the three messages of V9')
	assert.deepEqual(prompts('.md'), fr)
})
