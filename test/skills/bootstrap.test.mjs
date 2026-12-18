// Skills Claude may write : /work/.claude/skills/ is Claude's too. The boot
// copy of template/ (bootstrapWork) never overwrites a skill Claude or the
// person changed : it keeps theirs and puts the template's newer version
// beside it, in /work/.anim-studio/new/, for the Skills tab to offer. It never
// touches one they added, never brings back one they deleted, and still
// updates the ones nobody changed.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
	mkdtempSync,
	mkdirSync,
	writeFileSync,
	readFileSync,
	existsSync,
	rmSync,
	symlinkSync,
	readdirSync,
} from 'node:fs'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { bootstrapWork } from '../../server/server.mjs'

/** Writes `text` at `base`/`rel`, folders made. */
function write(base, rel, text) {
	mkdirSync(dirname(join(base, rel)), { recursive: true })
	writeFileSync(join(base, rel), text)
}
/** The text of `base`/`rel`. */
const read = (base, rel) => readFileSync(join(base, rel), 'utf8')
/** The hex sha256 of `text`. */
const sha256 = (text) => createHash('sha256').update(text).digest('hex')
const MOTION = '.claude/skills/motion-design/SKILL.md'
const PLAN = '.claude/skills/planifier-video/SKILL.md'

/** A template with two skills, an empty /work, and its boot (logs collected). */
function fixture() {
	const root = mkdtempSync(join(tmpdir(), 'skills-'))
	const template = join(root, 'template')
	const work = join(root, 'work')
	mkdirSync(work)
	write(template, 'animations/exemple/index.html', '<canvas>')
	write(template, MOTION, 'motion v1')
	write(template, PLAN, 'plan v1')
	const logs = []
	/** One boot of /work from the template, its log lines kept. */
	const boot = () => bootstrapWork({ work, template, toolkit: join(root, 'none'), log: (l) => logs.push(l) })
	return { root, template, work, logs, boot, done: () => rmSync(root, { recursive: true, force: true }) }
}

test('bootstrap : a changed skill stays and its new version waits in new/ ; an added one stays ; an untouched one is updated', () => {
	const f = fixture()
	try {
		f.boot()
		assert.equal(read(f.work, MOTION), 'motion v1')

		// Claude edits one skill and creates another (its Write / Edit tools).
		write(f.work, MOTION, 'motion v1 + my recipe')
		write(f.work, '.claude/skills/mon-style/SKILL.md', '---\nname: mon-style\n---\nmine')
		// The image ships new versions of both template skills.
		write(f.template, MOTION, 'motion v2')
		write(f.template, PLAN, 'plan v2')
		f.logs.length = 0
		f.boot()
		assert.equal(read(f.work, MOTION), 'motion v1 + my recipe', 'changed : kept')
		assert.equal(read(f.work, `.anim-studio/new/${MOTION}`), 'motion v2', 'its new version waits beside it')
		assert.equal(
			read(f.work, '.claude/skills/mon-style/SKILL.md'),
			'---\nname: mon-style\n---\nmine',
			'added : untouched',
		)
		assert.equal(read(f.work, PLAN), 'plan v2', 'nobody changed it : updated')
		assert.equal(existsSync(join(f.work, `.anim-studio/new/${PLAN}`)), false, 'updated : nothing waits')
		assert.ok(
			f.logs.some((l) => l.includes('new version of 1 file(s)') && l.includes(MOTION)),
			`the boot says it : ${f.logs.join(' | ')}`,
		)
		const stamp = JSON.parse(read(f.work, '.anim-studio/stamp.json')).files
		assert.equal(stamp[MOTION], sha256('motion v1'), 'the stamp still holds what anim-studio wrote')

		// The same template again : nothing new is offered, nothing rewritten.
		f.logs.length = 0
		f.boot()
		assert.equal(f.logs.filter((l) => l.includes('new version')).length, 0)
		assert.equal(read(f.work, `.anim-studio/new/${MOTION}`), 'motion v2')

		// A newer template version replaces the waiting one.
		write(f.template, MOTION, 'motion v3')
		f.boot()
		assert.equal(read(f.work, `.anim-studio/new/${MOTION}`), 'motion v3')

		// A skill deleted on purpose is not brought back, nor offered.
		rmSync(join(f.work, '.claude/skills/planifier-video'), { recursive: true })
		write(f.template, PLAN, 'plan v3')
		f.boot()
		assert.equal(existsSync(join(f.work, PLAN)), false)
		assert.equal(existsSync(join(f.work, `.anim-studio/new/${PLAN}`)), false)
	} finally {
		f.done()
	}
})

test('bootstrap : a version dismissed (stamp « ignored ») is not offered again, the next one is ; a file back to the template drops the waiting one', () => {
	const f = fixture()
	try {
		f.boot()
		write(f.work, MOTION, 'mine')
		write(f.template, MOTION, 'motion v2')
		// « Ignorer » in the Skills tab : the hash of v2 in the stamp, new/ emptied.
		const stampPath = join(f.work, '.anim-studio/stamp.json')
		const data = JSON.parse(readFileSync(stampPath, 'utf8'))
		data.ignored = { [MOTION]: sha256('motion v2') }
		writeFileSync(stampPath, JSON.stringify(data))
		f.boot()
		assert.equal(existsSync(join(f.work, `.anim-studio/new/${MOTION}`)), false, 'v2 dismissed : not offered')
		write(f.template, PLAN, 'plan v2')
		f.boot()
		assert.deepEqual(
			JSON.parse(readFileSync(stampPath, 'utf8')).ignored,
			{ [MOTION]: sha256('motion v2') },
			'a boot that writes the stamp keeps « ignored »',
		)
		write(f.template, MOTION, 'motion v3')
		f.boot()
		assert.equal(read(f.work, `.anim-studio/new/${MOTION}`), 'motion v3', 'a newer one is offered')

		// The template goes back to what anim-studio wrote : the waiting one goes.
		write(f.template, MOTION, 'motion v1')
		f.boot()
		assert.equal(existsSync(join(f.work, `.anim-studio/new/${MOTION}`)), false, 'template back : nothing waits')
		write(f.template, MOTION, 'motion v3')
		f.boot()
		assert.equal(read(f.work, `.anim-studio/new/${MOTION}`), 'motion v3')

		// The person makes theirs the template's : nothing waits any more.
		write(f.work, MOTION, 'motion v3')
		f.boot()
		assert.equal(existsSync(join(f.work, `.anim-studio/new/${MOTION}`)), false)
	} finally {
		f.done()
	}
})

test('bootstrap : a .anim-studio/new linked out of /work is never written through', () => {
	const f = fixture()
	try {
		f.boot()
		write(f.work, MOTION, 'mine')
		write(f.template, MOTION, 'motion v2')
		const outside = join(f.root, 'outside')
		mkdirSync(outside)
		symlinkSync(outside, join(f.work, '.anim-studio/new'))
		f.boot()
		assert.deepEqual(readdirSync(outside), [], 'nothing written outside /work')
		assert.equal(read(f.work, MOTION), 'mine')
	} finally {
		f.done()
	}
})
