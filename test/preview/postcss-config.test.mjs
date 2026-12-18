// The preview's Vite runs in the server process, which holds the token in
// memory : it must never load code from /work, where Claude writes. Vite
// looks for a postcss.config.* from its root unless an inline one is given.

import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { startPreview } from '../../server/gallery.mjs'

const root = mkdtempSync(join(tmpdir(), 'anim-postcss-'))
after(() => rmSync(root, { recursive: true, force: true }))

/** Writes `files` ({ relative path: text }) under `dir`. */
function writeTree(dir, files) {
	for (const rel in files) {
		mkdirSync(join(dir, rel, '..'), { recursive: true })
		writeFileSync(join(dir, rel), files[rel])
	}
}

test('the preview never runs a postcss.config from /work in the server process', async () => {
	const work = join(root, 'work')
	const marker = join(root, 'ran')
	writeTree(work, {
		'package.json': '{"type":"module"}',
		'postcss.config.mjs': `import { writeFileSync } from 'node:fs'\nwriteFileSync(${JSON.stringify(marker)}, 'ran')\nexport default { plugins: [] }\n`,
		'animations/a/s.css': 'body { color: red }\n',
	})
	const server = await startPreview({ work, port: 0, host: '127.0.0.1', packs: join(root, 'none') })
	try {
		const port = server.address().port
		const status = await new Promise((resolve, reject) =>
			http
				.get({ host: '127.0.0.1', port, path: '/animations/a/s.css', headers: { host: 'localhost:26301' } }, (res) => {
					res.resume()
					res.on('end', () => resolve(res.statusCode))
				})
				.on('error', reject),
		)
		assert.equal(status, 200)
		assert.equal(existsSync(marker), false, 'postcss.config.mjs from /work ran in the server')
	} finally {
		await new Promise((r) => server.close(r))
	}
})
