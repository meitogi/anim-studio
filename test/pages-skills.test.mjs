// Skills Claude may write : /work/.claude/skills/ is Claude's too. The boot
// copy of template/ (bootstrapWork) never overwrites a skill Claude or the
// person changed, never touches one they added, and still updates the ones
// nobody changed.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { bootstrapWork } from '../server/server.mjs'

function write(base, rel, text) {
	mkdirSync(dirname(join(base, rel)), { recursive: true })
	writeFileSync(join(base, rel), text)
}
const read = (base, rel) => readFileSync(join(base, rel), 'utf8')

test('bootstrap : a changed skill stays, an added skill stays, an untouched skill is updated', async () => {
	const root = mkdtempSync(join(tmpdir(), 'skills-'))
	const template = join(root, 'template')
	const work = join(root, 'work')
	mkdirSync(work)
	write(template, 'anim-runtime.js', '// anim-runtime 1')
	write(template, 'animations/exemple/index.html', '<canvas>')
	write(template, '.claude/skills/motion-design/SKILL.md', 'motion v1')
	write(template, '.claude/skills/planifier-video/SKILL.md', 'plan v1')
	const boot = () => bootstrapWork({ work, template, toolkit: join(root, 'none'), log: () => {} })
	try {
		await boot()
		assert.equal(read(work, '.claude/skills/motion-design/SKILL.md'), 'motion v1')

		// Claude edits one skill and creates another (its Write / Edit tools).
		write(work, '.claude/skills/motion-design/SKILL.md', 'motion v1 + my recipe')
		write(work, '.claude/skills/mon-style/SKILL.md', '---\nname: mon-style\n---\nmine')
		// The image ships new versions of both template skills.
		write(template, '.claude/skills/motion-design/SKILL.md', 'motion v2')
		write(template, '.claude/skills/planifier-video/SKILL.md', 'plan v2')
		await boot()
		assert.equal(read(work, '.claude/skills/motion-design/SKILL.md'), 'motion v1 + my recipe', 'changed : kept')
		assert.equal(
			read(work, '.claude/skills/mon-style/SKILL.md'),
			'---\nname: mon-style\n---\nmine',
			'added : untouched',
		)
		assert.equal(read(work, '.claude/skills/planifier-video/SKILL.md'), 'plan v2', 'nobody changed it : updated')

		// A skill deleted on purpose is not brought back.
		rmSync(join(work, '.claude/skills/planifier-video'), { recursive: true })
		write(template, '.claude/skills/planifier-video/SKILL.md', 'plan v3')
		await boot()
		assert.equal(existsSync(join(work, '.claude/skills/planifier-video/SKILL.md')), false)
	} finally {
		rmSync(root, { recursive: true, force: true })
	}
})
