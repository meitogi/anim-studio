import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync, symlinkSync, readlinkSync, unlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { bootstrapWork, prepareClaudeConfig } from '../server/server.mjs'

function write(base, rel, text) {
	mkdirSync(dirname(join(base, rel)), { recursive: true })
	writeFileSync(join(base, rel), text)
}
const read = (base, rel) => readFileSync(join(base, rel), 'utf8')

/** A template/ and an installed toolkit like the image's, and an empty /work. */
function fixture() {
	const root = mkdtempSync(join(tmpdir(), 'bootstrap-'))
	const template = join(root, 'template')
	const toolkit = join(root, 'toolkit')
	const work = join(root, 'work')
	mkdirSync(work)
	write(template, 'CLAUDE.md', 'guide v1')
	write(template, '.claude/skills/motion-design/SKILL.md', 'skill v1')
	write(template, 'examples/videos/nitrites/PLAN.md', 'sample plan')
	write(template, 'toolkit/package.json', '{}')
	write(template, 'anim-runtime.js', '// anim-runtime 1')
	write(template, 'animations/exemple/index.html', '<canvas>')
	write(toolkit, 'package.json', '{"name":"anim-studio-work","dependencies":{"gsap":"3.15.1"}}')
	write(toolkit, 'package-lock.json', '{"lockfileVersion":3,"v":1}')
	write(toolkit, 'node_modules/gsap/package.json', '{"version":"3.15.1"}')
	write(toolkit, 'node_modules/vite/bin/vite.js', 'vite')
	mkdirSync(join(toolkit, 'node_modules/.bin'))
	symlinkSync('../vite/bin/vite.js', join(toolkit, 'node_modules/.bin/vite'))
	const logs = []
	const run = () => bootstrapWork({ work, template, toolkit, log: line => logs.push(line) })
	return { template, toolkit, work, run, logs, done: () => rmSync(root, { recursive: true, force: true }) }
}

test('fresh /work : template files, package.json + lock, the toolkit with its .bin links ; the second boot copies nothing', async () => {
	const f = fixture()
	try {
		const first = await f.run()
		assert.deepEqual(first.files.sort(), ['.claude/skills/motion-design/SKILL.md', 'CLAUDE.md', 'package-lock.json', 'package.json'])
		assert.equal(first.toolkit, true)
		assert.equal(read(f.work, 'CLAUDE.md'), 'guide v1')
		assert.equal(read(f.work, 'package.json'), read(f.toolkit, 'package.json'))
		assert.equal(read(f.work, 'node_modules/gsap/package.json'), '{"version":"3.15.1"}')
		assert.equal(readlinkSync(join(f.work, 'node_modules/.bin/vite')), '../vite/bin/vite.js', 'relative link kept as is')
		for (const rel of ['examples', 'toolkit']) assert.equal(existsSync(join(f.work, rel)), false, `${rel} is not copied`)
		assert.equal(read(f.work, 'anim-runtime.js'), '// anim-runtime 1', 'the runtime comes through the gallery step')
		assert.equal(read(f.work, 'animations/exemple/index.html'), '<canvas>', 'the sample comes through the gallery step')

		const second = await f.run()
		assert.deepEqual(second, { files: [], toolkit: false })
	} finally {
		f.done()
	}
})

test('an update replaces what anim-studio wrote, never what the person changed or deleted', async () => {
	const f = fixture()
	try {
		await f.run()
		write(f.work, '.claude/skills/motion-design/SKILL.md', 'my own skill')
		unlinkSync(join(f.work, 'CLAUDE.md'))
		write(f.template, 'CLAUDE.md', 'guide v2')
		write(f.template, '.claude/skills/motion-design/SKILL.md', 'skill v2')
		write(f.template, '.claude/skills/planifier-video/SKILL.md', 'new skill')
		const r = await f.run()
		assert.deepEqual(r.files, ['.claude/skills/planifier-video/SKILL.md'])
		assert.equal(existsSync(join(f.work, 'CLAUDE.md')), false, 'deleted stays deleted')
		assert.equal(read(f.work, '.claude/skills/motion-design/SKILL.md'), 'my own skill')

		// Untouched since written : updated.
		write(f.template, '.claude/skills/planifier-video/SKILL.md', 'new skill v2')
		assert.deepEqual((await f.run()).files, ['.claude/skills/planifier-video/SKILL.md'])
		assert.equal(read(f.work, '.claude/skills/planifier-video/SKILL.md'), 'new skill v2')
	} finally {
		f.done()
	}
})

test("Claude Code's 0-byte stubs count as absent ; a file there before anim-studio is the person's", async () => {
	const f = fixture()
	try {
		write(f.work, 'package.json', '')
		write(f.work, 'package-lock.json', '')
		write(f.work, 'CLAUDE.md', 'written by hand before the first boot')
		const r = await f.run()
		assert.deepEqual(r.files.sort(), ['.claude/skills/motion-design/SKILL.md', 'package-lock.json', 'package.json'])
		assert.equal(read(f.work, 'package.json'), read(f.toolkit, 'package.json'))
		assert.equal(read(f.work, 'CLAUDE.md'), 'written by hand before the first boot')
	} finally {
		f.done()
	}
})

test('a new toolkit version is copied again ; packages the person added stay', async () => {
	const f = fixture()
	try {
		await f.run()
		write(f.work, 'node_modules/their-lib/index.js', 'mine')
		write(f.toolkit, 'node_modules/gsap/package.json', '{"version":"3.16.0"}')
		write(f.toolkit, 'package-lock.json', '{"lockfileVersion":3,"v":2}')
		write(f.toolkit, 'package.json', '{"name":"anim-studio-work","dependencies":{"gsap":"3.16.0"}}')
		const r = await f.run()
		assert.equal(r.toolkit, true)
		assert.deepEqual(r.files.sort(), ['package-lock.json', 'package.json'])
		assert.equal(read(f.work, 'node_modules/gsap/package.json'), '{"version":"3.16.0"}')
		assert.equal(read(f.work, 'node_modules/their-lib/index.js'), 'mine')
		assert.match(f.logs.join('\n'), /toolkit copied in/)
	} finally {
		f.done()
	}
})

test('no toolkit next to the server (a run outside the image) : template only, no crash', async () => {
	const f = fixture()
	try {
		rmSync(f.toolkit, { recursive: true })
		const r = await f.run()
		assert.equal(r.toolkit, false)
		assert.deepEqual(r.files.sort(), ['.claude/skills/motion-design/SKILL.md', 'CLAUDE.md'])
		assert.equal(existsSync(join(f.work, 'package.json')), false)
	} finally {
		f.done()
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

test('an existing /work from the previous image gets this image\'s runtime, guide and skill ; its animations stay', async () => {
	const f = fixture()
	const real = join(dirname(fileURLToPath(import.meta.url)), '..', 'template')
	try {
		// The previous image : runtime 1, its guide and skill, written and stamped.
		write(f.template, '.claude/skills/motion-design/recipes.md', 'recipes v1')
		await f.run()
		write(f.work, 'animations/exemple/index.html', 'the sample as Claude changed it')
		write(f.work, 'animations/mine/index.html', '<canvas> mine')

		// This image's template/ over that /work.
		const r = await bootstrapWork({ work: f.work, template: real, toolkit: f.toolkit, log: () => {} })
		for (const rel of ['CLAUDE.md', '.claude/skills/motion-design/SKILL.md', '.claude/skills/motion-design/recipes.md']) {
			assert.ok(r.files.includes(rel), `${rel} updated`)
			assert.equal(read(f.work, rel), read(real, rel))
		}
		assert.equal(read(f.work, 'anim-runtime.js'), read(real, 'anim-runtime.js'))
		assert.match(read(f.work, 'anim-runtime.js'), /^\/\/ anim-runtime 4\n/)
		assert.match(read(f.work, 'CLAUDE.md'), /register\(\{ params, build/)
		assert.match(read(f.work, '.claude/skills/motion-design/recipes.md'), /register\(\{ params, build/)
		assert.equal(read(f.work, 'animations/exemple/index.html'), 'the sample as Claude changed it', 'the sample is copied once, never replaced')
		assert.equal(read(f.work, 'animations/mine/index.html'), '<canvas> mine')
	} finally {
		f.done()
	}
})
