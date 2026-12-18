// The Skills tab's API (server/skills.mjs) over a real /work and template :
// the list and its states, compare, take (theirs set aside), ignore, a new
// skill from the model, paths kept inside /work/.claude/skills/, and pages
// refused every write.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { createHash } from 'node:crypto'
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
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { bootstrapWork } from '../../server/server.mjs'
import { createSkills, descriptionOf, skillModel } from '../../server/skills.mjs'
import { pageRefusal } from '../../server/page-guard.mjs'

const MOTION = '.claude/skills/motion-design/SKILL.md'
const RECIPES = '.claude/skills/motion-design/recipes.md'
const PLAN = '.claude/skills/planifier-video/SKILL.md'
/** The hex sha256 of `text`. */
const sha256 = (text) => createHash('sha256').update(text).digest('hex')

/** Writes `text` at `base`/`rel`, folders made. */
function write(base, rel, text) {
	mkdirSync(dirname(join(base, rel)), { recursive: true })
	writeFileSync(join(base, rel), text)
}
/** The text of `base`/`rel`. */
const read = (base, rel) => readFileSync(join(base, rel), 'utf8')
/** A SKILL.md with its front-matter. */
const skill = (name, description, body) => `---\nname: ${name}\ndescription: ${description}\n---\n${body}\n`

/**
 * A /work booted from a template, then : motion-design changed by the person
 * with a newer template version waiting, planifier-video untouched, mon-style
 * added. `call(method, path, body)` → { status, body }.
 */
async function fixture() {
	const root = mkdtempSync(join(tmpdir(), 'skills-api-'))
	const template = join(root, 'template')
	const work = join(root, 'work')
	mkdirSync(work)
	write(template, MOTION, skill('motion-design', 'Motion rules.', 'v1'))
	write(template, RECIPES, 'recipes v1')
	write(template, PLAN, skill('planifier-video', '"Plan a video."', 'plan v1'))
	/** One boot of /work from the template. */
	const boot = () => bootstrapWork({ work, template, toolkit: join(root, 'none'), log: () => {} })
	boot()
	write(work, MOTION, skill('motion-design', 'Motion rules.', 'v1 + mine'))
	write(template, MOTION, skill('motion-design', 'Motion rules.', 'v2'))
	write(work, '.claude/skills/mon-style/SKILL.md', skill('mon-style', 'Mon style.', 'mine'))
	boot()
	const handle = createSkills({ work, template, log: () => {} })
	const server = http.createServer((req, res) => {
		const path = req.url.split('?')[0]
		if (!handle(req, res, path)) {
			res.writeHead(404)
			res.end()
		}
	})
	await new Promise((r) => server.listen(0, '127.0.0.1', r))
	const base = `http://127.0.0.1:${server.address().port}`
	/** One API call : { status, body }. */
	const call = async (method, path, body) => {
		const res = await fetch(base + path, {
			method,
			...(body !== undefined && { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
		})
		return { status: res.status, body: await res.json() }
	}
	/** Closes the server and removes the folders. */
	const done = () => {
		server.close()
		rmSync(root, { recursive: true, force: true })
	}
	return { root, work, template, boot, call, done }
}

test('skills : the list carries each skill, its description and the state of each of its files', async () => {
	const f = await fixture()
	try {
		const { status, body } = await f.call('GET', '/api/skills')
		assert.equal(status, 200)
		assert.deepEqual(body.skills, [
			{
				name: 'mon-style',
				description: 'Mon style.',
				state: 'added',
				files: [{ path: 'SKILL.md', state: 'added', update: false, origin: false }],
			},
			{
				name: 'motion-design',
				description: 'Motion rules.',
				state: 'update',
				files: [
					{ path: 'SKILL.md', state: 'edited', update: true, origin: true },
					{ path: 'recipes.md', state: 'origin', update: false, origin: true },
				],
			},
			{
				name: 'planifier-video',
				description: 'Plan a video.',
				state: 'origin',
				files: [{ path: 'SKILL.md', state: 'origin', update: false, origin: true }],
			},
		])
	} finally {
		f.done()
	}
})

test('skills : compare gives both texts ; take sets the person’s aside in old/ and writes the new one ; the state follows', async () => {
	const f = await fixture()
	try {
		const cmp = await f.call('GET', '/api/skills/compare?path=motion-design/SKILL.md&with=new')
		assert.equal(cmp.status, 200)
		assert.equal(cmp.body.mine, skill('motion-design', 'Motion rules.', 'v1 + mine'))
		assert.equal(cmp.body.theirs, skill('motion-design', 'Motion rules.', 'v2'))

		const took = await f.call('POST', '/api/skills/take?path=motion-design/SKILL.md&from=new')
		assert.equal(took.status, 200)
		assert.match(
			took.body.old,
			/^\.anim-studio\/old\/\d{4}-\d\d-\d\dT[\d-]+Z\/\.claude\/skills\/motion-design\/SKILL\.md$/,
		)
		assert.equal(read(f.work, took.body.old), skill('motion-design', 'Motion rules.', 'v1 + mine'), 'theirs, set aside')
		assert.equal(read(f.work, MOTION), skill('motion-design', 'Motion rules.', 'v2'), 'the new one, in place')
		assert.equal(existsSync(join(f.work, `.anim-studio/new/${MOTION}`)), false, 'nothing waits any more')
		const stamp = JSON.parse(read(f.work, '.anim-studio/stamp.json'))
		assert.equal(stamp.files[MOTION], sha256(skill('motion-design', 'Motion rules.', 'v2')))

		const list = await f.call('GET', '/api/skills')
		assert.equal(list.body.skills.find((s) => s.name === 'motion-design').state, 'origin')
		// The next template version updates it like any untouched file.
		write(f.template, MOTION, 'v3')
		f.boot()
		assert.equal(read(f.work, MOTION), 'v3')
	} finally {
		f.done()
	}
})

test('skills : « Version d’origine » compares with the template and takes it back ; an added file has none', async () => {
	const f = await fixture()
	try {
		write(f.work, RECIPES, 'recipes mine')
		const cmp = await f.call('GET', '/api/skills/compare?path=motion-design/recipes.md&with=origin')
		assert.deepEqual([cmp.body.mine, cmp.body.theirs], ['recipes mine', 'recipes v1'])
		const took = await f.call('POST', '/api/skills/take?path=motion-design/recipes.md&from=origin')
		assert.equal(read(f.work, took.body.old), 'recipes mine')
		assert.equal(read(f.work, RECIPES), 'recipes v1')
		const none = await f.call('GET', '/api/skills/compare?path=mon-style/SKILL.md&with=origin')
		assert.equal(none.status, 404)
		const nothing = await f.call('POST', '/api/skills/take?path=planifier-video/SKILL.md&from=new')
		assert.equal(nothing.status, 404, 'no update waits for it')
	} finally {
		f.done()
	}
})

test('skills : ignore keeps the person’s version, empties new/, and the next boot does not offer that version again', async () => {
	const f = await fixture()
	try {
		const res = await f.call('POST', '/api/skills/ignore?path=motion-design/SKILL.md')
		assert.equal(res.status, 200)
		assert.equal(read(f.work, MOTION), skill('motion-design', 'Motion rules.', 'v1 + mine'))
		assert.equal(existsSync(join(f.work, `.anim-studio/new/${MOTION}`)), false)
		assert.equal(
			JSON.parse(read(f.work, '.anim-studio/stamp.json')).ignored[MOTION],
			sha256(skill('motion-design', 'Motion rules.', 'v2')),
		)
		f.boot()
		assert.equal(existsSync(join(f.work, `.anim-studio/new/${MOTION}`)), false, 'not offered again')
		assert.equal((await f.call('GET', '/api/skills')).body.skills[1].state, 'edited')
	} finally {
		f.done()
	}
})

test('skills : a new skill starts from the model ; a taken name is a 409, a bad one a 400', async () => {
	const f = await fixture()
	try {
		const made = await f.call('POST', '/api/skills', { name: 'mon-montage' })
		assert.equal(made.status, 201)
		assert.deepEqual(made.body, { name: 'mon-montage', path: '.claude/skills/mon-montage/SKILL.md' })
		const text = read(f.work, made.body.path)
		assert.equal(text, skillModel('mon-montage'))
		assert.match(text, /^---\nname: mon-montage\ndescription: .+\n---\n/)
		assert.ok(descriptionOf(text).startsWith('Quand Claude doit suivre ce skill'))
		assert.equal((await f.call('POST', '/api/skills', { name: 'mon-montage' })).status, 409)
		for (const name of ['../x', 'Mon', '', 'a/b', '.cache', 'x'.repeat(65)])
			assert.equal((await f.call('POST', '/api/skills', { name })).status, 400, name)
	} finally {
		f.done()
	}
})

test('skills : paths stay in /work/.claude/skills/ — no dot segment, no link followed out', async () => {
	const f = await fixture()
	try {
		for (const path of ['../stamp.json', 'motion-design/../../CLAUDE.md', '.hidden/SKILL.md', 'SKILL.md', 'a\\b/c'])
			assert.equal(
				(await f.call('GET', `/api/skills/compare?path=${encodeURIComponent(path)}&with=origin`)).status,
				400,
				path,
			)
		// A skill folder linked out of /work : not listed, never written through.
		const outside = join(f.root, 'outside')
		mkdirSync(outside)
		writeFileSync(join(outside, 'SKILL.md'), 'outside')
		symlinkSync(outside, join(f.work, '.claude/skills/planifier-video-link'))
		write(f.template, '.claude/skills/planifier-video-link/SKILL.md', 'template')
		const list = await f.call('GET', '/api/skills')
		assert.equal(
			list.body.skills.some((s) => s.name === 'planifier-video-link'),
			false,
		)
		const took = await f.call('POST', '/api/skills/take?path=planifier-video-link/SKILL.md&from=origin')
		assert.equal(took.status, 403)
		assert.equal(readFileSync(join(outside, 'SKILL.md'), 'utf8'), 'outside')
		assert.deepEqual(readdirSync(outside), ['SKILL.md'])
	} finally {
		f.done()
	}
})

test('skills : a page (X-Anim-Page) reads the list but is refused every write', async () => {
	/** A request as a page relays it. */
	const req = (method, url) => ({ method, url, headers: { 'x-anim-page': 'p' } })
	assert.equal(await pageRefusal(req('GET', '/api/skills'), '/api/skills', '/work'), '')
	for (const url of [
		'/api/skills',
		'/api/skills/take?path=motion-design/SKILL.md&from=new',
		'/api/skills/ignore?path=motion-design/SKILL.md',
	])
		assert.notEqual(await pageRefusal(req('POST', url), url.split('?')[0], '/work'), '', url)
})
