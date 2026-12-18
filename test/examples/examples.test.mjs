import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { deliverExamples } from '../../server/examples.mjs'

const A = '11111111-1111-4111-8111-111111111111'
const B = '22222222-2222-4222-8222-222222222222'
const C = '33333333-3333-4333-8333-333333333333'

function write(base, rel, text) {
	mkdirSync(dirname(join(base, rel)), { recursive: true })
	writeFileSync(join(base, rel), text)
}
const read = (base, rel) => readFileSync(join(base, rel), 'utf8')
const json = (base, rel) => JSON.parse(read(base, rel))
const has = (base, rel) => existsSync(join(base, rel))

/** template/ with the sample and a showcase of two (animations un, deux ; sessions A, B ; project exemples). */
function fixture() {
	const root = mkdtempSync(join(tmpdir(), 'examples-'))
	const template = join(root, 'template')
	const work = join(root, 'work')
	const claude = join(root, 'claude')
	mkdirSync(work)
	mkdirSync(join(claude, 'projects'), { recursive: true })
	write(template, 'animations/exemple/index.html', 'sample')
	write(template, 'examples/animations/un/index.html', 'un')
	write(template, 'examples/animations/deux/index.html', 'deux')
	write(template, `examples/sessions/${A}.jsonl`, 'a\n')
	write(template, `examples/sessions/${B}.jsonl`, 'b\n')
	write(template, 'examples/projects/exemples/CLAUDE.md', '# Projet')
	write(
		template,
		'examples/projects/exemples/project.json',
		JSON.stringify({ title: 'Exemples', sessions: [A, B], animations: ['un', 'deux'] }),
	)
	write(template, 'examples/videos/nitrites/PLAN.md', 'not delivered')
	const logs = []
	let clock = Date.parse('2026-12-10T12:00:00Z')
	const run = (opts = {}) =>
		deliverExamples({ work, template, claude, log: (l) => logs.push(l), now: (clock += 60_000), ...opts })
	return { template, work, claude, run, logs, done: () => rmSync(root, { recursive: true, force: true }) }
}

test('fresh studio : the sample, the showcase animations, their conversations and the project, once', () => {
	const f = fixture()
	try {
		const keys = f.run()
		assert.deepEqual(
			keys.sort(),
			[
				'animations/deux',
				'animations/exemple',
				'animations/un',
				`sessions/${A}`,
				`sessions/${B}`,
				'projects/exemples',
			].sort(),
		)
		assert.equal(read(f.work, 'animations/exemple/index.html'), 'sample')
		assert.equal(read(f.work, 'animations/un/index.html'), 'un')
		assert.equal(read(f.claude, `projects/-work/${A}.jsonl`), 'a\n')
		const p = json(f.work, 'projects/exemples/project.json')
		assert.equal(p.title, 'Exemples')
		assert.deepEqual(p.sessions, [A, B])
		assert.deepEqual(p.animations, ['un', 'deux'])
		assert.equal(read(f.work, 'projects/exemples/CLAUDE.md'), '# Projet')
		assert.equal(has(f.work, 'videos'), false, 'examples/videos is not delivered')
		const mA = statSync(join(f.claude, `projects/-work/${A}.jsonl`)).mtimeMs
		const mB = statSync(join(f.claude, `projects/-work/${B}.jsonl`)).mtimeMs
		assert.ok(mA > mB, 'the first session of the project is the newest : on top of the rail')
		assert.deepEqual(Object.keys(json(f.work, '.anim-studio/delivered.json').delivered).length, 6)
		assert.deepEqual(f.run(), [], 'the second start delivers nothing')
	} finally {
		f.done()
	}
})

test('deleted by the person = never comes back : the sample, an animation, a session, the project', () => {
	const f = fixture()
	try {
		f.run()
		for (const rel of ['animations/exemple', 'animations/un', 'projects/exemples'])
			rmSync(join(f.work, rel), { recursive: true })
		rmSync(join(f.claude, `projects/-work/${A}.jsonl`))
		assert.deepEqual(f.run(), [])
		assert.equal(has(f.work, 'animations/exemple'), false)
		assert.equal(has(f.work, 'animations/un'), false)
		assert.equal(has(f.claude, `projects/-work/${A}.jsonl`), false)
		assert.equal(has(f.work, 'projects/exemples'), false)
	} finally {
		f.done()
	}
})

test('a changed example is never overwritten, even when the image ships a new version of it', () => {
	const f = fixture()
	try {
		f.run()
		write(f.work, 'animations/un/index.html', 'changed by the person')
		write(f.claude, `projects/-work/${A}.jsonl`, 'a\ncontinued\n')
		write(f.template, 'examples/animations/un/index.html', 'un v2')
		write(f.template, `examples/sessions/${A}.jsonl`, 'a v2\n')
		write(f.template, 'animations/exemple/index.html', 'sample v2')
		assert.deepEqual(f.run(), [])
		assert.equal(read(f.work, 'animations/un/index.html'), 'changed by the person')
		assert.equal(read(f.claude, `projects/-work/${A}.jsonl`), 'a\ncontinued\n')
		assert.equal(read(f.work, 'animations/exemple/index.html'), 'sample')
	} finally {
		f.done()
	}
})

test('a later version with one more example delivers only that one, appended to the project as the person left it', () => {
	const f = fixture()
	try {
		f.run()
		// The person renames the project, moves B out, tags an animation of theirs, deletes « deux ».
		const p = json(f.work, 'projects/exemples/project.json')
		p.title = 'Mes exemples'
		p.sessions = [A]
		p.animations.push('perso')
		writeFileSync(join(f.work, 'projects/exemples/project.json'), JSON.stringify(p))
		rmSync(join(f.work, 'animations/deux'), { recursive: true })
		// The next image ships a third example.
		write(f.template, 'examples/animations/trois/index.html', 'trois')
		write(f.template, `examples/sessions/${C}.jsonl`, 'c\n')
		write(
			f.template,
			'examples/projects/exemples/project.json',
			JSON.stringify({ title: 'Exemples', sessions: [A, B, C], animations: ['un', 'deux', 'trois'] }),
		)
		assert.deepEqual(f.run().sort(), ['animations/trois', `sessions/${C}`])
		const after = json(f.work, 'projects/exemples/project.json')
		assert.equal(after.title, 'Mes exemples')
		assert.deepEqual(after.sessions, [A, C], 'B stays out, C added')
		assert.deepEqual(after.animations, ['un', 'deux', 'perso', 'trois'])
		assert.equal(has(f.work, 'animations/deux'), false)
		assert.equal(read(f.work, 'animations/trois/index.html'), 'trois')
	} finally {
		f.done()
	}
})

test('a deleted project is not made again when a later version ships one more example ; its session comes without project', () => {
	const f = fixture()
	try {
		f.run()
		rmSync(join(f.work, 'projects/exemples'), { recursive: true })
		write(f.template, `examples/sessions/${C}.jsonl`, 'c\n')
		write(
			f.template,
			'examples/projects/exemples/project.json',
			JSON.stringify({ title: 'Exemples', sessions: [A, B, C], animations: ['un', 'deux'] }),
		)
		assert.deepEqual(f.run(), [`sessions/${C}`])
		assert.equal(has(f.work, 'projects/exemples'), false)
		assert.equal(read(f.claude, `projects/-work/${C}.jsonl`), 'c\n')
	} finally {
		f.done()
	}
})

test("an install older than the list : what is there stays as it is and counts as delivered ; the person's own « exemples » project is merged into", () => {
	const f = fixture()
	try {
		write(f.work, 'animations/exemple/index.html', 'sample edited by Claude')
		write(f.work, 'animations/un/index.html', 'their own « un »')
		write(
			f.work,
			'projects/exemples/project.json',
			JSON.stringify({ title: 'À moi', sessions: [], animations: ['x'], pages: [], plans: [] }),
		)
		write(f.work, 'projects/exemples/CLAUDE.md', 'mine')
		f.run()
		assert.equal(read(f.work, 'animations/exemple/index.html'), 'sample edited by Claude')
		assert.equal(read(f.work, 'animations/un/index.html'), 'their own « un »')
		assert.equal(read(f.work, 'projects/exemples/CLAUDE.md'), 'mine')
		const p = json(f.work, 'projects/exemples/project.json')
		assert.equal(p.title, 'À moi')
		assert.deepEqual(p.sessions, [A, B])
		assert.deepEqual(p.animations, ['x', 'un', 'deux'])
		rmSync(join(f.work, 'animations/exemple'), { recursive: true })
		assert.deepEqual(f.run(), [])
		assert.equal(has(f.work, 'animations/exemple'), false)
	} finally {
		f.done()
	}
})

test('no Claude home : the conversations wait for one, the rest is delivered', () => {
	const f = fixture()
	try {
		assert.deepEqual(f.run({ claude: undefined }).sort(), [
			'animations/deux',
			'animations/exemple',
			'animations/un',
			'projects/exemples',
		])
		assert.deepEqual(json(f.work, 'projects/exemples/project.json').sessions, [])
		assert.deepEqual(f.run().sort(), [`sessions/${A}`, `sessions/${B}`])
		assert.deepEqual(json(f.work, 'projects/exemples/project.json').sessions, [A, B])
	} finally {
		f.done()
	}
})
