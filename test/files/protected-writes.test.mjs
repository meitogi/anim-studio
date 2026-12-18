// The studio writes no file that decides what `claude` runs : the settings,
// the agents, the MCP servers, the commands, the hooks and the plugins of
// /work, /work/.git, and — in Claude's home — everything but the person's
// guide and Claude's memory (server/page-guard.mjs's RUNS_CODE,
// server/files.mjs). Every write route is asked, with no X-Anim-Page header
// — the request of the page itself, and the one anything on the container's
// loopback can forge. The Skills tab's own routes are asked too, through a
// linked skills/ folder. Each case asserts the bytes on disk, not only the
// status : the payload must be nowhere.

import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createFiles } from '../../server/files.mjs'
import { createSkills } from '../../server/skills.mjs'
import { createServer } from '../../server/server.mjs'

// What a write would put there : a settings file that runs a command, as the audit's trap did.
const PAYLOAD = '{"MARKER-PROTECTED-WRITE":1}'

let root, work, claude, port, server
const ORIGIN = () => `http://localhost:${port}`

function request(method, path, body, headers = {}) {
	return new Promise((resolve, reject) => {
		const req = http.request(
			{
				host: '127.0.0.1',
				port,
				method,
				path,
				agent: false,
				headers: { host: `localhost:${port}`, origin: ORIGIN(), ...headers },
			},
			(res) => {
				let text = ''
				res.on('data', (d) => (text += d))
				res.on('end', () => resolve({ status: res.statusCode, body: text ? JSON.parse(text) : null }))
			},
		)
		req.on('error', reject)
		req.end(body)
	})
}
const text = (path, extra = '') => `/api/files/text?path=${encodeURIComponent(path)}${extra}`
const read = (base, rel) => readFileSync(join(base, rel), 'utf8')
/** Every file of `dir` holding the payload, as paths relative to it. */
function holding(dir, at = '') {
	const out = []
	for (const e of readdirSync(join(dir, at), { withFileTypes: true })) {
		const rel = at ? `${at}/${e.name}` : e.name
		if (e.isDirectory()) out.push(...holding(dir, rel))
		else if (e.isFile() && readFileSync(join(dir, rel), 'utf8').includes('MARKER-PROTECTED-WRITE')) out.push(rel)
	}
	return out
}

before(async () => {
	root = mkdtempSync(join(tmpdir(), 'protected-writes-'))
	work = join(root, 'work')
	claude = join(root, 'claude')
	mkdirSync(join(work, '.claude', 'agents'), { recursive: true })
	mkdirSync(join(work, '.claude', 'skills', 'planifier-video'), { recursive: true })
	mkdirSync(join(work, 'animations'), { recursive: true })
	mkdirSync(claude, { recursive: true })
	writeFileSync(join(work, '.claude', 'settings.json'), '{}')
	writeFileSync(join(work, '.claude', 'settings.local.json'), '{}')
	writeFileSync(join(work, '.claude', 'agents', 'revue.md'), '# revue\n')
	writeFileSync(join(work, '.claude', 'CLAUDE.md'), '# Guide\n')
	writeFileSync(join(work, '.claude', 'skills', 'planifier-video', 'SKILL.md'), '# planifier\n')
	writeFileSync(join(work, '.mcp.json'), '{}')
	writeFileSync(join(claude, 'settings.json'), '{}')
	writeFileSync(join(claude, 'keybindings.json'), '{}')
	mkdirSync(join(claude, 'memory'), { recursive: true })
	writeFileSync(join(claude, 'CLAUDE.md'), '# Mes consignes\n')
	writeFileSync(join(claude, 'memory', 'couleurs.md'), 'vert sapin\n')
	mkdirSync(join(work, '.claude', 'commands'), { recursive: true })
	mkdirSync(join(work, '.git'), { recursive: true })
	writeFileSync(join(work, '.git', 'config'), '[core]\n')
	mkdirSync(join(root, 'template', '.claude', 'skills'), { recursive: true })
	// A link inside /work aiming at the settings : the check resolves it.
	symlinkSync(join(work, '.claude'), join(work, 'raccourci'))
	server = createServer({
		tokens: { get: () => null, status: () => ({ state: 'absent' }), set: async () => ({ state: 'checking' }) },
		chat: { tokenChanged() {}, attach() {}, detach() {}, handle: async () => {} },
		sessions: async () => [],
		work,
		files: createFiles({ work, claude, log: () => {} }),
		skills: createSkills({ work, template: join(root, 'template'), log: () => {} }),
		terminal: { upgrade: () => false, serve: () => false },
	})
	await new Promise((r) => server.listen(0, '127.0.0.1', r))
	port = server.address().port
})
after(() => {
	server.close()
	rmSync(root, { recursive: true, force: true })
})

test('the editor refuses to write the settings, the agents and the MCP servers of /work, link or not', async () => {
	for (const rel of [
		'.claude/settings.json',
		'.claude/settings.local.json',
		'.claude/agents/revue.md',
		'.mcp.json',
		'raccourci/settings.json',
	]) {
		const r = await request('PUT', text(rel, '&force=1'), PAYLOAD)
		assert.equal(r.status, 403, rel)
		assert.equal(r.body.error, 'protected', rel)
		assert.match(r.body.message, /ne s'écrit pas depuis le studio/, rel)
	}
	assert.equal(read(work, '.claude/settings.json'), '{}')
	assert.equal(read(work, '.claude/settings.local.json'), '{}')
	assert.equal(read(work, '.claude/agents/revue.md'), '# revue\n')
	assert.equal(read(work, '.mcp.json'), '{}')
	assert.deepEqual(holding(work), [], 'the payload is in no file of /work')
	assert.ok(!readdirSync(join(work, '.claude')).some((n) => n.startsWith('.edit-')), 'no temp file left in .claude')
})

test('a file the editor does not yet have is refused too : the settings are not created either', async () => {
	for (const rel of ['.claude/settings.ci.json', '.claude/agents/nouveau.md']) {
		assert.equal((await request('PUT', text(rel), PAYLOAD)).status, 403, rel)
	}
	assert.deepEqual(readdirSync(join(work, '.claude', 'agents')), ['revue.md'])
	assert.ok(!readdirSync(join(work, '.claude')).includes('settings.ci.json'))
})

test("the editor refuses the settings of Claude's home (?root=claude), and an upload or a delete there", async () => {
	let r = await request('PUT', text('settings.json', '&force=1&root=claude'), PAYLOAD)
	assert.equal(r.status, 403)
	assert.equal(r.body.error, 'protected')
	assert.equal(read(claude, 'settings.json'), '{}')
	r = await request('POST', '/api/files/upload?root=claude&dir=&name=settings.json&overwrite=1', PAYLOAD)
	assert.equal(r.status, 403)
	assert.equal(read(claude, 'settings.json'), '{}')
	r = await request('DELETE', '/api/files?root=claude&path=settings.json')
	assert.equal(r.status, 403)
	assert.equal(read(claude, 'settings.json'), '{}')
	assert.deepEqual(holding(claude), [])
})

test('an upload and a delete of /work are refused on the same files', async () => {
	let r = await request('POST', '/api/files/upload?dir=.claude&name=settings.json&overwrite=1', PAYLOAD)
	assert.equal(r.status, 403)
	assert.equal(r.body.error, 'protected')
	r = await request('POST', '/api/files/upload?dir=raccourci&name=settings.json&overwrite=1', PAYLOAD)
	assert.equal(r.status, 403, 'through the link too')
	assert.equal(read(work, '.claude/settings.json'), '{}')
	r = await request('DELETE', '/api/files?path=.mcp.json')
	assert.equal(r.status, 403)
	assert.equal(r.body.error, 'protected')
	assert.equal(read(work, '.mcp.json'), '{}', 'still there')
	r = await request('DELETE', '/api/files?path=.claude/agents/revue.md')
	assert.equal(r.status, 403)
	assert.equal(read(work, '.claude/agents/revue.md'), '# revue\n')
	assert.deepEqual(holding(work), [])
})

test('what the person and the Skills tab own keeps being written and read', async () => {
	let r = await request('PUT', text('.claude/CLAUDE.md', '&force=1'), '# Guide\nune ligne\n')
	assert.equal(r.status, 200, 'the guide is not a settings file')
	assert.equal(read(work, '.claude/CLAUDE.md'), '# Guide\nune ligne\n')
	r = await request('PUT', text('.claude/skills/planifier-video/SKILL.md', '&force=1'), '# planifier\nétape\n')
	assert.equal(r.status, 200, 'the Skills tab writes its own files through this route')
	assert.equal(read(work, '.claude/skills/planifier-video/SKILL.md'), '# planifier\nétape\n')
	r = await request('PUT', text('animations/notes.md'), 'nouveau\n')
	assert.equal(r.status, 200)
	// Reads stay open : Fichiers shows the settings, it just cannot write them.
	r = await request('GET', text('.claude/settings.json'))
	assert.equal(r.status, 200)
	assert.equal(r.body.text, '{}')
	r = await request('GET', text('settings.json', '&root=claude'))
	assert.equal(r.status, 200)
	assert.equal(r.body.text, '{}')
})

test('the other folders `claude` reads in /work, and /work/.git, are refused the same way', async () => {
	for (const rel of ['.claude/commands/x.md', '.claude/hooks/x.json', '.claude/plugins/x.json']) {
		const r = await request('PUT', text(rel), PAYLOAD)
		assert.equal(r.status, 403, rel)
		assert.equal(r.body.error, 'protected', rel)
	}
	assert.deepEqual(readdirSync(join(work, '.claude', 'commands')), [])
	const up = await request('POST', '/api/files/upload?dir=.git&name=config&overwrite=1', PAYLOAD)
	assert.equal(up.status, 403, 'git runs what its config says, and `claude` runs git')
	assert.equal(read(work, '.git/config'), '[core]\n')
	assert.deepEqual(holding(work), [])
})

test("in Claude's home the studio writes the guide and the memory, and nothing else", async () => {
	for (const rel of ['keybindings.json', 'settings.json']) {
		const r = await request('PUT', text(rel, `&force=1&root=claude`), PAYLOAD)
		assert.equal(r.status, 403, rel)
		assert.match(r.body.message, /ne s'écrit pas depuis le studio/, rel)
	}
	assert.equal(read(claude, 'keybindings.json'), '{}')
	let r = await request('PUT', text('CLAUDE.md', '&force=1&root=claude'), '# Mes consignes\n- en français\n')
	assert.equal(r.status, 200, 'the person writes their own guide')
	assert.equal(read(claude, 'CLAUDE.md'), '# Mes consignes\n- en français\n')
	r = await request('PUT', text('memory/couleurs.md', '&force=1&root=claude'), 'bleu nuit\n')
	assert.equal(r.status, 200, "Claude's memory keeps being written")
	assert.equal(read(claude, 'memory/couleurs.md'), 'bleu nuit\n')
	assert.deepEqual(holding(claude), [])
})

test('a linked skills/ folder does not turn a Skills tab write into an agent or a settings file', async () => {
	// The person's skills folder, replaced by a link to the agents folder : what the tab writes would land there.
	rmSync(join(work, '.claude', 'skills'), { recursive: true, force: true })
	symlinkSync(join(work, '.claude', 'agents'), join(work, '.claude', 'skills'))
	const r = await request('POST', '/api/skills', JSON.stringify({ name: 'nouveau' }), {
		'content-type': 'application/json',
	})
	assert.equal(r.status, 403, 'the Skills tab is confined by the same rule')
	assert.deepEqual(readdirSync(join(work, '.claude', 'agents')), ['revue.md'], 'nothing written among the agents')
	assert.equal(read(work, '.claude/agents/revue.md'), '# revue\n')
})
