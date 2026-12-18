import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import net from 'node:net'
import {
	mkdtempSync,
	mkdirSync,
	writeFileSync,
	symlinkSync,
	readFileSync,
	existsSync,
	readdirSync,
	rmSync,
	createReadStream,
	openSync,
	ftruncateSync,
	closeSync,
	statSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import { createFiles, parseRange, MAX_UPLOAD } from '../../server/files.mjs'
import { createServer } from '../../server/server.mjs'

const ORIGIN = 'http://localhost'
let root, work, outside, port, server

function request({ method = 'GET', path, headers = {}, body, host = 'localhost' }) {
	return new Promise((resolve, reject) => {
		const req = http.request(
			{ host: '127.0.0.1', port, method, path, headers: { host: `${host}:${port}`, ...headers } },
			(res) => {
				const chunks = []
				res.on('data', (d) => chunks.push(d))
				res.on('end', () => {
					const buf = Buffer.concat(chunks)
					resolve({ status: res.statusCode, headers: res.headers, buf, text: buf.toString() })
				})
			},
		)
		req.on('error', reject)
		req.end(body)
	})
}
// What the page sends : same-origin GETs, Origin on writes.
const get = (path, headers = {}) => request({ path, headers: { 'sec-fetch-site': 'same-origin', ...headers } })
const post = (path, body, headers = {}) =>
	request({ method: 'POST', path, body, headers: { origin: `${ORIGIN}:${port}`, ...headers } })
const q = encodeURIComponent

before(async () => {
	root = mkdtempSync(join(tmpdir(), 'anim-files-'))
	work = join(root, 'work')
	outside = join(root, 'outside')
	mkdirSync(join(work, 'animations', 'intro'), { recursive: true })
	mkdirSync(outside)
	writeFileSync(join(outside, 'secret.txt'), 'SECRET')
	writeFileSync(join(work, 'animations', 'intro', 'index.html'), '<canvas></canvas><script>alert(1)</script>')
	writeFileSync(join(work, 'animations', 'intro', 'CREDITS.md'), '# Crédits\n')
	writeFileSync(join(work, 'animations', 'intro', 'clip.bin'), Buffer.alloc(100_000, 7))
	writeFileSync(join(work, 'notes.txt'), '0123456789')
	symlinkSync(outside, join(work, 'evil'))
	symlinkSync(join(outside, 'secret.txt'), join(work, 'animations', 'intro', 'leak.txt'))
	symlinkSync(join(work, 'notes.txt'), join(work, 'animations', 'notes-link.txt'))
	const noop = { tokenChanged() {}, attach() {}, detach() {}, handle: async () => {} }
	server = createServer({
		tokens: { get: () => null, status: () => ({ state: 'absent' }) },
		chat: noop,
		sessions: async () => [],
		files: createFiles({ work, log: () => {} }),
		terminal: { upgrade: () => false, serve: () => false },
	})
	await new Promise((r) => server.listen(0, '127.0.0.1', r))
	port = server.address().port
})
after(() => {
	server.close()
	rmSync(root, { recursive: true, force: true })
})

test('files : every route refuses a foreign Origin and a foreign Host', async () => {
	assert.equal((await get('/api/files?dir=', { origin: 'http://evil.example' })).status, 403)
	assert.equal((await request({ path: '/api/files/raw?path=notes.txt' })).status, 403, 'GET without same-origin mark')
	assert.equal((await get('/api/files/zip?dir=', { origin: 'http://localhost:1' })).status, 403)
	assert.equal(
		(await request({ method: 'POST', path: '/api/files/upload?dir=&name=x.txt', body: 'x' })).status,
		403,
		'POST without Origin',
	)
	assert.equal((await post('/api/files/upload?dir=&name=x.txt', 'x', { origin: 'http://evil.example' })).status, 403)
	assert.equal(
		(await request({ path: '/api/files?dir=', host: 'evil.example', headers: { 'sec-fetch-site': 'same-origin' } }))
			.status,
		403,
	)
	assert.equal(existsSync(join(work, 'x.txt')), false)
	assert.equal((await get('/api/files?dir=')).status, 200)
})

test('files : traversal refused — "..", absolute, symlink out of /work', async () => {
	for (const p of [
		'..',
		'../outside',
		'animations/../../outside/secret.txt',
		'/etc/passwd',
		'evil',
		'evil/secret.txt',
		'animations/intro/leak.txt',
		'a\\..\\b',
	]) {
		const list = await get(`/api/files?dir=${q(p)}`)
		const raw = await get(`/api/files/raw?path=${q(p)}`)
		const zip = await get(`/api/files/zip?dir=${q(p)}`)
		const up = await post(`/api/files/upload?dir=${q(p)}&name=planted.txt`, 'x')
		for (const r of [list, raw, zip, up]) {
			assert.ok(r.status === 400 || r.status === 403, `${p} → ${r.status}`)
			assert.ok(!r.text.includes('SECRET'))
		}
	}
	for (const name of ['../planted.txt', '..', 'a/b', '.', 'x\0y']) {
		assert.equal((await post(`/api/files/upload?dir=&name=${q(name)}`, 'x')).status, 400, name)
	}
	assert.deepEqual(readdirSync(outside), ['secret.txt'], 'nothing written outside')
})

test('files : listing — dirs first, symlinks out of /work hidden, links inside shown as their target', async () => {
	const top = JSON.parse((await get('/api/files?dir=')).text)
	assert.equal(top.dir, '')
	assert.deepEqual(
		top.entries.map((e) => [e.name, e.kind]),
		[
			['animations', 'dir'],
			['notes.txt', 'file'],
		],
	)
	const intro = JSON.parse((await get('/api/files?dir=animations%2Fintro')).text)
	assert.deepEqual(
		intro.entries.map((e) => e.name),
		['clip.bin', 'CREDITS.md', 'index.html'],
	)
	assert.equal(intro.entries[0].size, 100_000)
	assert.equal(typeof intro.entries[0].mtime, 'number')
	const anim = JSON.parse((await get('/api/files?dir=animations')).text)
	assert.deepEqual(
		anim.entries.map((e) => [e.name, e.kind]),
		[
			['intro', 'dir'],
			['notes-link.txt', 'file'],
		],
	)
	assert.equal((await get('/api/files?dir=nope')).status, 404)
})

test('files : raw — inline vs download, HTML never served as HTML, ranges', async () => {
	const html = await get('/api/files/raw?path=animations%2Fintro%2Findex.html')
	assert.equal(html.status, 200)
	assert.equal(html.headers['content-type'], 'text/plain; charset=utf-8')
	assert.match(html.headers['content-security-policy'], /sandbox/)
	assert.equal(html.headers['x-content-type-options'], 'nosniff')
	assert.match(html.headers['content-disposition'], /^inline; filename="index.html"/)
	const dl = await get('/api/files/raw?path=notes.txt&download=1')
	assert.equal(dl.headers['content-type'], 'application/octet-stream')
	assert.match(dl.headers['content-disposition'], /^attachment; filename="notes.txt"; filename\*=UTF-8''notes.txt$/)
	assert.equal(dl.text, '0123456789')
	const part = await get('/api/files/raw?path=notes.txt', { range: 'bytes=2-4' })
	assert.equal(part.status, 206)
	assert.equal(part.text, '234')
	assert.equal(part.headers['content-range'], 'bytes 2-4/10')
	assert.equal(part.headers['accept-ranges'], 'bytes')
	assert.equal((await get('/api/files/raw?path=notes.txt', { range: 'bytes=-3' })).text, '789')
	const bad = await get('/api/files/raw?path=notes.txt', { range: 'bytes=20-' })
	assert.equal(bad.status, 416)
	assert.equal(bad.headers['content-range'], 'bytes */10')
	assert.equal((await get('/api/files/raw?path=animations')).status, 400, 'a folder is not a file')
	assert.equal(
		(await get('/api/files/raw?path=animations%2Fnotes-link.txt')).text,
		'0123456789',
		'a link inside /work is followed',
	)
	assert.deepEqual(parseRange('bytes=0-', 5), [0, 4])
	assert.equal(parseRange('bytes=1-2,4-5', 10), false)
	assert.equal(parseRange(undefined, 10), null)
})

test('files : upload — streamed, refuses an existing name unless overwrite=1, no temp file left', async () => {
	const r = await post('/api/files/upload?dir=animations&name=photo%20%C3%A9t%C3%A9.txt', 'bonjour')
	assert.equal(r.status, 201)
	assert.deepEqual(JSON.parse(r.text), { path: 'animations/photo été.txt', size: 7 })
	assert.equal(readFileSync(join(work, 'animations', 'photo été.txt'), 'utf8'), 'bonjour')
	assert.equal((await post('/api/files/upload?dir=animations&name=photo%20%C3%A9t%C3%A9.txt', 'autre')).status, 409)
	assert.equal(readFileSync(join(work, 'animations', 'photo été.txt'), 'utf8'), 'bonjour')
	assert.equal(
		(await post('/api/files/upload?dir=animations&name=photo%20%C3%A9t%C3%A9.txt&overwrite=1', 'autre')).status,
		201,
	)
	assert.equal(readFileSync(join(work, 'animations', 'photo été.txt'), 'utf8'), 'autre')
	assert.equal(
		(await post('/api/files/upload?dir=&name=animations&overwrite=1', 'x')).status,
		409,
		'never replaces a folder',
	)
	assert.equal((await post('/api/files/upload?dir=missing&name=a.txt', 'x')).status, 404, 'only uploads/ is created')
	// Chat drops : uploads/ is created, a taken name gets a suffix, nothing is replaced.
	const paths = []
	for (const body of ['one', 'two', 'three']) {
		const up = await post('/api/files/upload?dir=uploads&name=drop.png&unique=1', body)
		assert.equal(up.status, 201)
		paths.push(JSON.parse(up.text).path)
	}
	assert.deepEqual(paths, ['uploads/drop.png', 'uploads/drop-2.png', 'uploads/drop-3.png'])
	assert.equal(readFileSync(join(work, 'uploads', 'drop.png'), 'utf8'), 'one')
	assert.equal(
		JSON.parse((await post('/api/files/upload?dir=uploads&name=.env&unique=1', 'x')).text).path,
		'uploads/.env',
	)
	assert.equal(
		JSON.parse((await post('/api/files/upload?dir=uploads&name=.env&unique=1', 'x')).text).path,
		'uploads/.env-2',
	)
	// Over 4 GB announced : refused before a byte is read.
	const sock = net.connect(port, '127.0.0.1')
	sock.write(
		`POST /api/files/upload?dir=&name=big.bin HTTP/1.1\r\nhost: localhost:${port}\r\norigin: ${ORIGIN}:${port}\r\ncontent-length: ${MAX_UPLOAD + 1}\r\n\r\n`,
	)
	const [head] = await once(sock, 'data')
	sock.destroy()
	assert.match(String(head), /^HTTP\/1.1 413 /)
	assert.equal(existsSync(join(work, 'big.bin')), false)
	for (const dir of [work, join(work, 'animations'), join(work, 'uploads')]) {
		assert.deepEqual(
			readdirSync(dir).filter((n) => n.endsWith('.part')),
			[],
			dir,
		)
	}
})

test('files : zip — streamed, lists and extracts with unzip -t, symlinks out of /work left out', async () => {
	const check = await get('/api/files/zip?dir=animations&check=1')
	assert.equal(check.status, 200)
	const res = await get('/api/files/zip?dir=animations')
	assert.equal(res.status, 200)
	assert.equal(res.headers['content-type'], 'application/zip')
	assert.match(res.headers['content-disposition'], /^attachment; filename="animations.zip"/)
	assert.equal(res.headers['content-length'], undefined, 'streamed')
	const file = join(root, 'out.zip')
	writeFileSync(file, res.buf)
	const t = execFileSync('unzip', ['-t', file], { encoding: 'utf8' })
	assert.match(t, /No errors detected/)
	const names = execFileSync('unzip', ['-Z1', file], { encoding: 'utf8' }).trim().split('\n').sort()
	assert.deepEqual(names, [
		'animations/intro/CREDITS.md',
		'animations/intro/clip.bin',
		'animations/intro/index.html',
		'animations/notes-link.txt',
		'animations/photo été.txt',
	])
	assert.equal(execFileSync('unzip', ['-p', file, 'animations/intro/CREDITS.md'], { encoding: 'utf8' }), '# Crédits\n')
	assert.deepEqual(execFileSync('unzip', ['-p', file, 'animations/intro/clip.bin']), Buffer.alloc(100_000, 7))
	assert.ok(!res.buf.includes('SECRET'))
	const all = await get('/api/files/zip?dir=')
	assert.match(all.headers['content-disposition'], /filename="work.zip"/)
})

test('files : 1 GB sparse upload is streamed — server memory stays flat', { timeout: 180_000 }, async () => {
	const big = join(root, 'sparse.bin')
	const fd = openSync(big, 'w')
	ftruncateSync(fd, 1024 ** 3)
	closeSync(fd)
	// The server in its own process, so its peak RSS (VmHWM) is its own.
	const child = spawn(
		process.execPath,
		[
			'--input-type=module',
			'-e',
			`
		import http from 'node:http'
		import { readFileSync } from 'node:fs'
		import { createFiles } from ${JSON.stringify(new URL('../../server/files.mjs', import.meta.url).href)}
		const files = createFiles({ work: ${JSON.stringify(work)} })
		const mem = () => { const s = readFileSync('/proc/self/status', 'utf8'); return { rss: +/VmRSS:\\s+(\\d+)/.exec(s)[1], hwm: +/VmHWM:\\s+(\\d+)/.exec(s)[1] } }
		http.createServer((req, res) => {
			if (req.url === '/mem') return res.end(JSON.stringify(mem()))
			files(req, res, req.url.split('?')[0]) || res.end()
		}).listen(0, '127.0.0.1', function () { console.log(this.address().port) })
	`,
		],
		{ stdio: ['ignore', 'pipe', 'inherit'] },
	)
	try {
		const [line] = await once(child.stdout, 'data')
		const childPort = Number(String(line).trim())
		const ask = (method, path, body) =>
			new Promise((resolve, reject) => {
				const req = http.request(
					{
						host: '127.0.0.1',
						port: childPort,
						method,
						path,
						headers: body ? { 'content-length': String(statSync(body.path).size) } : {},
					},
					(res) => {
						let t = ''
						res.on('data', (d) => (t += d))
						res.on('end', () => resolve({ status: res.statusCode, text: t }))
					},
				)
				req.on('error', reject)
				if (body) body.pipe(req)
				else req.end()
			})
		const before = JSON.parse((await ask('GET', '/mem')).text)
		// A 64 MB upload first : whatever streaming costs, it costs it here.
		const small = join(root, 'small.bin')
		writeFileSync(small, Buffer.alloc(64 * 1024 ** 2))
		assert.equal(
			(await ask('POST', '/api/files/upload?dir=&name=small.bin', createReadStream(small, { highWaterMark: 1 << 20 })))
				.status,
			201,
		)
		const warm = JSON.parse((await ask('GET', '/mem')).text)
		const t0 = Date.now()
		const up = await ask(
			'POST',
			'/api/files/upload?dir=&name=big.bin',
			createReadStream(big, { highWaterMark: 1 << 20 }),
		)
		const secs = (Date.now() - t0) / 1000
		const afterMem = JSON.parse((await ask('GET', '/mem')).text)
		assert.equal(up.status, 201, up.text)
		assert.equal(statSync(join(work, 'big.bin')).size, 1024 ** 3)
		const mb = (kb) => (kb / 1024).toFixed(0)
		const growMb = (afterMem.hwm - warm.hwm) / 1024
		console.log(
			`# 1 GB upload : ${secs.toFixed(1)} s ; server RSS at start ${mb(before.rss)} MB, peak after 64 MB upload ${mb(warm.hwm)} MB, peak after 1 GB upload ${mb(afterMem.hwm)} MB`,
		)
		assert.ok(growMb < 32, `16x more data raised the server's peak by ${growMb.toFixed(0)} MB`)
	} finally {
		child.kill()
		rmSync(join(work, 'big.bin'), { force: true })
		rmSync(join(work, 'small.bin'), { force: true })
		rmSync(big, { force: true })
	}
})

test('files : delete — Origin-checked, protected names and folders refused, links removed not followed', async () => {
	const del = (p, headers = {}) =>
		request({ method: 'DELETE', path: `/api/files?path=${q(p)}`, headers: { origin: `${ORIGIN}:${port}`, ...headers } })
	mkdirSync(join(work, 'animations', 'gone', 'sub'), { recursive: true })
	writeFileSync(join(work, 'animations', 'gone', 'sub', 'a.txt'), 'a')
	mkdirSync(join(work, 'uploads'), { recursive: true })
	writeFileSync(join(work, 'uploads', 'drop.png'), 'png')
	mkdirSync(join(work, 'scratch', 'keep'), { recursive: true })
	mkdirSync(join(work, '.claude', 'skills'), { recursive: true })
	mkdirSync(join(work, 'node_modules', 'x'), { recursive: true })
	for (const f of [
		'CLAUDE.md',
		'package.json',
		'package-lock.json',
		'anim-runtime.js',
		'.claude/settings.json',
		'node_modules/x/i.js',
		'animations/gone/CLAUDE.md',
	])
		writeFileSync(join(work, f), 'keep')
	symlinkSync(join(outside, 'secret.txt'), join(work, 'uploads', 'link-out.txt'))
	symlinkSync(outside, join(work, 'animations', 'dir-out'))

	assert.equal(
		(await request({ method: 'DELETE', path: `/api/files?path=${q('uploads/drop.png')}` })).status,
		403,
		'no Origin',
	)
	assert.equal((await del('uploads/drop.png', { origin: 'http://evil.example' })).status, 403, 'foreign Origin')
	assert.equal(existsSync(join(work, 'uploads', 'drop.png')), true)

	for (const p of [
		'',
		'.',
		'animations',
		'animations/',
		'uploads',
		'scratch/keep',
		'CLAUDE.md',
		'package.json',
		'package-lock.json',
		'anim-runtime.js',
		'.claude',
		'.claude/settings.json',
		'node_modules',
		'node_modules/x/i.js',
		'animations/gone/CLAUDE.md',
	]) {
		const r = await del(p)
		assert.equal(r.status, 403, `${p || '(work)'} → ${r.status}`)
		assert.ok(JSON.parse(r.text).message, `${p} carries a message`)
	}
	for (const p of ['..', '../outside', '../outside/secret.txt', 'evil/secret.txt', 'animations/dir-out/secret.txt']) {
		const r = await del(p)
		assert.ok(r.status === 400 || r.status === 403, `${p} → ${r.status}`)
	}
	for (const p of ['/etc/passwd', 'a\\b']) assert.equal((await del(p)).status, 400, p)
	for (const p of ['uploads/nope.txt', 'nodir/nope.txt']) {
		const gone = await del(p)
		assert.equal(gone.status, 404, p)
		assert.deepEqual(JSON.parse(gone.text), { error: 'not-found', message: 'Déjà supprimé.' }, p)
	}
	assert.deepEqual(readdirSync(outside), ['secret.txt'])

	assert.equal((await del('uploads/drop.png')).status, 200)
	assert.equal(existsSync(join(work, 'uploads', 'drop.png')), false)
	const r = await del('animations/gone')
	assert.equal(r.status, 200)
	assert.deepEqual(JSON.parse(r.text), { deleted: 'animations/gone' })
	assert.equal(
		existsSync(join(work, 'animations', 'gone')),
		false,
		'a folder under animations/ goes, with what it holds',
	)
	assert.equal((await del('uploads/link-out.txt')).status, 200)
	assert.equal((await del('animations/dir-out')).status, 200, 'a link to a folder is a link : removed')
	assert.equal(readFileSync(join(outside, 'secret.txt'), 'utf8'), 'SECRET', 'the link target is untouched')
	assert.equal(existsSync(join(work, 'CLAUDE.md')), true)
	assert.equal(existsSync(join(work, 'scratch', 'keep')), true)

	// The listing says what DELETE would accept, so the page shows the button only there.
	const top = Object.fromEntries(
		JSON.parse((await get('/api/files?dir=')).text).entries.map((e) => [e.name, e.deletable]),
	)
	assert.deepEqual(
		[
			top['CLAUDE.md'],
			top['package.json'],
			top['.claude'],
			top.node_modules,
			top.animations,
			top.scratch,
			top['notes.txt'],
		],
		[false, false, false, false, false, false, true],
	)
	const anims = Object.fromEntries(
		JSON.parse((await get('/api/files?dir=animations')).text).entries.map((e) => [e.name, e.deletable]),
	)
	assert.equal(anims.intro, true)
})
