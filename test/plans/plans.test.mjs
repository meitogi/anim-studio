import { test } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parsePlan, listPlans } from '../../server/plans.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
// The hand-written sample, in the format the planifier-video skill defines.
const SAMPLE = readFileSync(join(ROOT, 'template', 'examples', 'videos', 'nitrites', 'PLAN.md'), 'utf8')
// A plan whose second sequence heading lost its timecode.
const MALFORMED = `# Le E171

## Séquences

### S01 · 00:00–00:10 · Ouverture

#### Prompt

\`\`\`text
Crée l'ouverture.
\`\`\`

### S02 · Le dioxyde de titane

#### Prompt

\`\`\`
Crée la molécule.
\`\`\`
`

function workDir() {
	const work = mkdtempSync(join(tmpdir(), 'plans-'))
	const write = (rel, text) => {
		mkdirSync(dirname(join(work, rel)), { recursive: true })
		writeFileSync(join(work, rel), text)
	}
	return { work, write, done: () => rmSync(work, { recursive: true, force: true }) }
}

test('the sample plan parses : every sequence with its id, timecode, title, folder and full prompt', () => {
	const plan = parsePlan(SAMPLE)
	assert.equal(plan.title, 'Les nitrites dans la charcuterie')
	assert.deepEqual(
		plan.sequences.map((s) => s.id),
		['S01', 'S02', 'S03', 'S04', 'S05'],
	)
	const s04 = plan.sequences[3]
	assert.equal(s04.timecode, '02:30–02:50')
	assert.equal(s04.title, 'Dose journalière admissible')
	assert.equal(s04.folder, 'animations/nitrites-s04-dja')
	assert.ok(s04.prompt.startsWith("Crée l'animation de la séquence S04 du plan videos/nitrites/PLAN.md"))
	assert.ok(s04.prompt.endsWith('pose-moi la question avec AskUserQuestion plutôt que de deviner.'))
	assert.ok(s04.prompt.includes('affiche « [À VÉRIFIER] » à la place de\nchaque chiffre'), 'line breaks kept')
	assert.ok(!s04.prompt.includes('```'), 'the fence is not part of the prompt')
})

test('format details : ~~~ fences, hyphen between times, H:MM:SS, CRLF, sections after the sequences', () => {
	const text = [
		'# Essai',
		'',
		'## Séquences',
		'',
		'### S10 · 1:02:03 - 1:02:30 · Long',
		'- Dossier : `animations/essai-long/`',
		'#### Prompt',
		'',
		'~~~',
		'Avec un bloc :',
		'```js',
		'x()',
		'```',
		'~~~',
		'',
		'## Notes',
		'### S99 · pas une séquence',
		'',
	].join('\r\n')
	const plan = parsePlan(text)
	assert.equal(plan.sequences.length, 1)
	assert.deepEqual(plan.sequences[0], {
		id: 'S10',
		timecode: '1:02:03–1:02:30',
		title: 'Long',
		folder: 'animations/essai-long',
		prompt: 'Avec un bloc :\n```js\nx()\n```',
	})
})

test('folder : the case is kept as written, « Dossier » and « Animations/ » included', () => {
	const text = [
		'## Séquences',
		'### S01 · 0:00–0:05 · A',
		'- DOSSIER : `Animations/Intro_V2/`',
		'#### Prompt',
		'```',
		'x',
		'```',
		'',
	].join('\n')
	assert.equal(parsePlan(text).sequences[0].folder, 'Animations/Intro_V2')
})

test('malformed plans : a readable French error naming the line', () => {
	assert.throws(() => parsePlan(MALFORMED), {
		message: /^Ligne 13 : titre de séquence illisible, attendu « ### S01 · 00:00–00:12 · Titre »\.$/,
	})
	assert.throws(() => parsePlan('# Rien\n\nDu texte.'), { message: /Aucune section « ## Séquences »/ })
	assert.throws(() => parsePlan('## Séquences\n\nRien.'), { message: /aucune séquence/ })
	assert.throws(() => parsePlan('## Séquences\n### S01 · 00:00–00:05 · A\n- Rôle : titre\n'), {
		message: /^Ligne 2 : la séquence S01 n'a pas de « #### Prompt »/,
	})
	assert.throws(() => parsePlan('## Séquences\n### S01 · 00:00–00:05 · A\n#### Prompt\nsans bloc\n'), {
		message: /^Ligne 3 : « #### Prompt » doit être suivi d'un bloc de code/,
	})
	assert.throws(() => parsePlan('## Séquences\n### S01 · 00:00–00:05 · A\n#### Prompt\n```\njamais fermé\n'), {
		message: /jamais fermé/,
	})
	assert.throws(() => parsePlan('## Séquences\n### S01 · 00:00–00:05 · A\n#### Prompt\n```\n\n```\n'), {
		message: /prompt de S01 est vide/,
	})
	const twice =
		'## Séquences\n### S01 · 00:00–00:05 · A\n#### Prompt\n```\na\n```\n### S01 · 00:05–00:09 · B\n#### Prompt\n```\nb\n```\n'
	assert.throws(() => parsePlan(twice), { message: /^Ligne 7 : l'identifiant S01 est déjà pris/ })
})

test('listPlans : a broken plan is listed with its error next to a good one ; done follows the folder', () => {
	const { work, write, done } = workDir()
	try {
		assert.deepEqual(listPlans(work), [], 'no videos/ folder : empty list')
		write('videos/nitrites/PLAN.md', SAMPLE)
		write('videos/e171/PLAN.md', MALFORMED)
		write('videos/brouillon/notes.md', 'pas de PLAN.md ici')
		write('videos/.cache/PLAN.md', SAMPLE)
		write('animations/nitrites-s02-molecule/index.html', '<canvas></canvas>')
		const plans = listPlans(work)
		assert.deepEqual(
			plans.map((p) => p.topic),
			['e171', 'nitrites'],
		)
		assert.equal(plans[0].title, 'e171')
		assert.match(plans[0].error, /^Ligne 13 :/)
		assert.deepEqual(plans[0].sequences, [])
		assert.equal(plans[1].error, undefined)
		assert.deepEqual(
			plans[1].sequences.map((s) => s.done),
			[false, true, false, false, false],
		)
	} finally {
		done()
	}
})

test('GET /api/plans : Origin-checked, JSON from WORK_DIR', async () => {
	const { work, write, done } = workDir()
	write('videos/nitrites/PLAN.md', SAMPLE)
	process.env.WORK_DIR = work
	const { createServer } = await import(`../../server/server.mjs?plans`)
	const server = createServer({ tokens: {}, chat: {}, sessions: async () => [] })
	const port = await new Promise((r) => server.listen(0, '127.0.0.1', () => r(server.address().port)))
	const get = (headers) =>
		new Promise((resolve, reject) => {
			http
				.get({ host: '127.0.0.1', port, path: '/api/plans', headers }, (res) => {
					let text = ''
					res.on('data', (d) => (text += d))
					res.on('end', () => resolve({ status: res.statusCode, text }))
				})
				.on('error', reject)
		})
	try {
		const host = `localhost:${port}`
		const ok = await get({ host, origin: `http://${host}` })
		assert.equal(ok.status, 200)
		const plans = JSON.parse(ok.text)
		assert.equal(plans[0].topic, 'nitrites')
		assert.equal(plans[0].sequences.length, 5)
		assert.equal((await get({ host, origin: 'http://evil.example' })).status, 403)
		assert.equal((await get({ host: `evil.example:${port}`, origin: `http://evil.example:${port}` })).status, 403)
	} finally {
		server.close()
		done()
	}
})
