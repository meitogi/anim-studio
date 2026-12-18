import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
	mkdtempSync,
	mkdirSync,
	writeFileSync,
	readFileSync,
	existsSync,
	rmSync,
	unlinkSync,
	readdirSync,
	statSync,
} from 'node:fs'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { bootstrapWork, prepareClaudeConfig, prepareClaudeHome, PERSONAL_CLAUDE_MD } from '../../server/server.mjs'

function write(base, rel, text) {
	mkdirSync(dirname(join(base, rel)), { recursive: true })
	writeFileSync(join(base, rel), text)
}
const read = (base, rel) => readFileSync(join(base, rel), 'utf8')

/** A template/, the image's runtimes and toolkit (/node_modules), and an empty /work. */
function fixture() {
	const root = mkdtempSync(join(tmpdir(), 'bootstrap-'))
	const template = join(root, 'template')
	const runtime = join(root, 'runtime')
	const toolkit = join(root, 'node_modules')
	const work = join(root, 'work')
	mkdirSync(work)
	write(template, '.claude/CLAUDE.md', 'guide v1')
	write(template, '.claude/skills/motion-design/SKILL.md', 'skill v1')
	write(template, 'package.json', '{"private":true}')
	write(template, 'examples/videos/nitrites/PLAN.md', 'sample plan')
	write(template, 'toolkit/package.json', '{}')
	write(template, 'animations/exemple/index.html', '<canvas>')
	write(runtime, 'anim-runtime.js', '// anim-runtime 5')
	write(runtime, 'pages-runtime.js', '// pages-runtime 3')
	write(toolkit, 'gsap/package.json', '{"version":"3.15.1"}')
	write(toolkit, '@fontsource/inter/package.json', '{}')
	write(toolkit, '.package-lock.json', '{}')
	const logs = []
	const run = () => bootstrapWork({ work, template, runtime, toolkit, log: (line) => logs.push(line) })
	return {
		root,
		template,
		runtime,
		toolkit,
		work,
		run,
		logs,
		done: () => rmSync(root, { recursive: true, force: true }),
	}
}

test('fresh /work : the guide in .claude/, the skills, the sample ; no plumbing at the top ; the second boot writes nothing', () => {
	const f = fixture()
	try {
		const first = f.run()
		assert.deepEqual(first.files.sort(), ['.claude/CLAUDE.md', '.claude/skills/motion-design/SKILL.md', 'package.json'])
		assert.deepEqual(first.moved, [])
		assert.equal(read(f.work, '.claude/CLAUDE.md'), 'guide v1')
		assert.equal(read(f.work, 'animations/exemple/index.html'), '<canvas>', 'the sample comes through the gallery step')
		assert.deepEqual(
			readdirSync(f.work).sort(),
			['.anim-studio', '.claude', 'animations', 'package.json'],
			'nothing else at the top of /work',
		)
		assert.deepEqual(f.run(), { files: [], moved: [] })
	} finally {
		f.done()
	}
})

test('an update replaces what anim-studio wrote, never what the person changed or deleted', () => {
	const f = fixture()
	try {
		f.run()
		write(f.work, '.claude/skills/motion-design/SKILL.md', 'my own skill')
		unlinkSync(join(f.work, '.claude/CLAUDE.md'))
		write(f.template, '.claude/CLAUDE.md', 'guide v2')
		write(f.template, '.claude/skills/motion-design/SKILL.md', 'skill v2')
		write(f.template, '.claude/skills/planifier-video/SKILL.md', 'new skill')
		const r = f.run()
		assert.deepEqual(r.files, ['.claude/skills/planifier-video/SKILL.md'])
		assert.equal(existsSync(join(f.work, '.claude/CLAUDE.md')), false, 'deleted stays deleted')
		assert.equal(read(f.work, '.claude/skills/motion-design/SKILL.md'), 'my own skill')

		// Untouched since written : updated.
		write(f.template, '.claude/skills/planifier-video/SKILL.md', 'new skill v2')
		assert.deepEqual(f.run().files, ['.claude/skills/planifier-video/SKILL.md'])
		assert.equal(read(f.work, '.claude/skills/planifier-video/SKILL.md'), 'new skill v2')
	} finally {
		f.done()
	}
})

test("Claude Code's 0-byte stubs count as absent ; a guide there before anim-studio is the person's", () => {
	const f = fixture()
	try {
		write(f.work, '.claude/CLAUDE.md', '')
		write(f.work, 'package.json', '')
		write(f.work, 'yarn.lock', '')
		const r = f.run()
		assert.deepEqual(r.files.sort(), ['.claude/CLAUDE.md', '.claude/skills/motion-design/SKILL.md', 'package.json'])
		assert.equal(
			read(f.work, 'package.json'),
			'{"private":true}',
			'the empty package.json Claude Code leaves is replaced : Node refuses an empty one',
		)
		assert.equal(read(f.work, 'yarn.lock'), '', 'the other stubs are left as they are')
		write(f.work, '.claude/CLAUDE.md', 'written by hand')
		f.run()
		assert.equal(read(f.work, '.claude/CLAUDE.md'), 'written by hand')
	} finally {
		f.done()
	}
})

/** A /work as the previous image left it : guide, manifest + lock at the top (stamped), both runtimes, the toolkit copy. */
function oldWork(f) {
	write(f.work, 'CLAUDE.md', 'old guide')
	write(f.work, 'package.json', '{"name":"anim-studio-work"}')
	write(f.work, 'package-lock.json', '{"lockfileVersion":3}')
	const hash = (text) => createHash('sha256').update(text).digest('hex')
	write(
		f.work,
		'.anim-studio/stamp.json',
		JSON.stringify({
			files: {
				'CLAUDE.md': hash('old guide'),
				'package.json': hash('{"name":"anim-studio-work"}'),
				'package-lock.json': hash('{"lockfileVersion":3}'),
				'.claude/skills/motion-design/SKILL.md': hash('skill v1'),
			},
		}),
	)
	write(f.work, 'anim-runtime.js', read(f.runtime, 'anim-runtime.js'))
	write(f.work, 'pages-runtime.js', read(f.runtime, 'pages-runtime.js'))
	write(f.work, 'node_modules/.anim-studio-toolkit', 'abc\n')
	write(f.work, 'node_modules/.package-lock.json', '{}')
	write(f.work, 'node_modules/.bin/vite', 'x')
	write(f.work, 'node_modules/gsap/package.json', '{}')
	write(f.work, 'node_modules/@fontsource/inter/package.json', '{}')
	write(f.work, 'animations/mine/index.html', '<canvas> mine')
}

test('an existing /work : what earlier images put at its top goes when it is exactly theirs ; the rest stays', async () => {
	const f = fixture()
	try {
		oldWork(f)
		const r = f.run()
		assert.deepEqual(r.moved.sort(), [
			'CLAUDE.md',
			'anim-runtime.js',
			'node_modules',
			'package-lock.json',
			'pages-runtime.js',
		])
		assert.ok(
			r.files.includes('package.json'),
			"the toolkit's package.json, untouched since written, becomes the small one",
		)
		assert.equal(read(f.work, 'package.json'), '{"private":true}')
		await new Promise((resolve) => setTimeout(resolve, 100)) // node_modules goes in the background
		assert.deepEqual(readdirSync(f.work).sort(), ['.anim-studio', '.claude', 'animations', 'package.json'])
		assert.equal(read(f.work, '.claude/CLAUDE.md'), 'guide v1', 'the guide is now in .claude/')
		assert.equal(read(f.work, 'animations/mine/index.html'), '<canvas> mine')
		const stamp = JSON.parse(read(f.work, '.anim-studio/stamp.json')).files
		assert.equal(stamp['CLAUDE.md'], undefined, 'the stamp forgets what moved')
		assert.ok(stamp['.claude/CLAUDE.md'])
		assert.match(
			f.logs.join('\n'),
			/removed from .* \(CLAUDE\.md, package-lock\.json, anim-runtime\.js, pages-runtime\.js, node_modules\)/,
		)
		assert.deepEqual(f.run().moved, [], 'once')
	} finally {
		f.done()
	}
})

test('an existing /work : a changed guide, a changed runtime, a package the person added — all stay, logged', () => {
	const f = fixture()
	try {
		oldWork(f)
		write(f.work, 'CLAUDE.md', 'old guide + my line')
		write(f.work, 'anim-runtime.js', '// anim-runtime 5\nmine')
		write(f.work, 'node_modules/their-lib/index.js', 'mine')
		const r = f.run()
		assert.deepEqual(r.moved.sort(), ['package-lock.json', 'pages-runtime.js'])
		for (const rel of [
			'CLAUDE.md',
			'anim-runtime.js',
			'node_modules/their-lib/index.js',
			'node_modules/gsap/package.json',
		])
			assert.ok(existsSync(join(f.work, rel)), `${rel} stays`)
		assert.match(
			f.logs.join('\n'),
			/left in .*CLAUDE\.md, anim-runtime\.js, node_modules \(their-lib not from the toolkit\)/,
		)
	} finally {
		f.done()
	}
})

test("Claude's home : the old volume copied once when projects/ is absent ; memory/ and the person's CLAUDE.md created, never overwritten", () => {
	const root = mkdtempSync(join(tmpdir(), 'claude-home-'))
	const dir = join(root, 'claude')
	const legacy = join(root, 'legacy')
	const logs = []
	try {
		mkdirSync(dir)
		write(legacy, 'projects/-work/s1.jsonl', '{"a":1}')
		write(legacy, '.claude.json', '{"theme":"light"}')
		prepareClaudeHome({ dir, legacy, log: (l) => logs.push(l) })
		assert.equal(read(dir, 'projects/-work/s1.jsonl'), '{"a":1}')
		assert.equal(read(dir, '.claude.json'), '{"theme":"light"}')
		assert.equal(read(dir, 'CLAUDE.md'), PERSONAL_CLAUDE_MD)
		assert.ok(statSync(join(dir, 'memory')).isDirectory())
		assert.match(logs.join('\n'), /copied from the old volume/)

		write(dir, 'CLAUDE.md', 'mes consignes')
		write(legacy, 'projects/-work/s2.jsonl', 'later')
		prepareClaudeHome({ dir, legacy, log: (l) => logs.push(l) })
		assert.equal(read(dir, 'CLAUDE.md'), 'mes consignes')
		assert.equal(existsSync(join(dir, 'projects/-work/s2.jsonl')), false, 'copied once')

		// A fresh install : no old volume.
		const fresh = join(root, 'fresh')
		mkdirSync(fresh)
		prepareClaudeHome({ dir: fresh, legacy: join(root, 'none'), log: () => {} })
		assert.deepEqual(readdirSync(fresh).sort(), ['CLAUDE.md', 'memory'])
	} finally {
		rmSync(root, { recursive: true, force: true })
	}
})

test('claude config : first-run screens answered, existing settings kept, broken file left alone', () => {
	const dir = mkdtempSync(join(tmpdir(), 'claude-config-'))
	const file = join(dir, '.claude.json')
	const quiet = () => {}
	prepareClaudeConfig({ dir, work: '/work', log: quiet })
	const fresh = JSON.parse(readFileSync(file, 'utf8'))
	assert.equal(fresh.hasCompletedOnboarding, true)
	assert.equal(fresh.theme, 'dark')
	assert.equal(fresh.projects['/work'].hasTrustDialogAccepted, true)
	writeFileSync(file, JSON.stringify({ userID: 'u1', theme: 'light', projects: { '/work': { allowedTools: ['x'] } } }))
	prepareClaudeConfig({ dir, work: '/work', log: quiet })
	const merged = JSON.parse(readFileSync(file, 'utf8'))
	assert.equal(merged.userID, 'u1')
	assert.equal(merged.theme, 'light')
	assert.deepEqual(merged.projects['/work'], { allowedTools: ['x'], hasTrustDialogAccepted: true })
	assert.equal(merged.hasCompletedOnboarding, true)
	writeFileSync(file, '{broken')
	prepareClaudeConfig({ dir, work: '/work', log: quiet })
	assert.equal(readFileSync(file, 'utf8'), '{broken')
	rmSync(dir, { recursive: true })
})

test('the real template : the guide lands in /work/.claude/CLAUDE.md and names where the runtimes are', () => {
	const f = fixture()
	const real = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'template')
	try {
		const r = bootstrapWork({ work: f.work, template: real, runtime: f.runtime, toolkit: f.toolkit, log: () => {} })
		assert.ok(r.files.includes('.claude/CLAUDE.md'))
		assert.equal(existsSync(join(f.work, 'CLAUDE.md')), false)
		assert.match(read(f.work, '.claude/CLAUDE.md'), /\/opt\/anim-studio\/runtime\/anim-runtime\.js/)
		assert.match(read(f.work, '.claude/CLAUDE.md'), /register\(\{ params, build/)
	} finally {
		f.done()
	}
})
