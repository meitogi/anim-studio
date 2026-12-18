// Video plans : work/videos/<topic>/PLAN.md, written by the planifier-video
// skill, parsed for the page's « Vidéos » tab (GET /api/plans).
// The format is docs/PLAN-FORMAT.md ; errors are French sentences, shown as is.

import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs'
import { join } from 'node:path'

const MAX_PLAN_BYTES = 1 << 20
const TIME = String.raw`(\d{1,2}:\d{2}(?::\d{2})?)`
const SEQ_RE = new RegExp(String.raw`^###\s+(S\d{2,3})\s+·\s+${TIME}\s*[–-]\s*${TIME}\s+·\s+(\S.*?)\s*$`)
const FOLDER_RE = /^[-*]\s+Dossier\s*:\s*`?(animations\/[a-z0-9][a-z0-9_-]*)\/?`?\s*$/i
const SEQUENCES_RE = /^##\s+S[ée]quences\s*$/i
const FENCE_RE = /^(`{3,}|~{3,})/
const SHAPE = '« ### S01 · 00:00–00:12 · Titre »'

/**
 * PLAN.md text → { title, sequences: [{ id, timecode, title, prompt, folder }] }.
 * Throws an Error whose message says what is wrong and on which line.
 */
export function parsePlan(text) {
	const lines = text.replace(/\r\n?/g, '\n').split('\n')
	const count = lines.length
	let title = ''
	let i = 0
	for (; i < count; i++) {
		const line = lines[i]
		if (!title && /^#\s+\S/.test(line)) title = line.replace(/^#\s+/, '').trim()
		if (SEQUENCES_RE.test(line)) break
	}
	if (i === count) throw new Error('Aucune section « ## Séquences » dans le plan.')

	const sequences = []
	const ids = {}
	let seq = null
	const close = () => {
		if (seq && seq.prompt === null)
			throw new Error(`Ligne ${seq.line} : la séquence ${seq.id} n'a pas de « #### Prompt » suivi d'un bloc de code.`)
		if (seq)
			sequences.push({ id: seq.id, timecode: seq.timecode, title: seq.title, prompt: seq.prompt, folder: seq.folder })
		seq = null
	}
	for (i++; i < count; i++) {
		const line = lines[i]
		if (/^##\s/.test(line)) break
		if (/^###\s/.test(line)) {
			close()
			const m = SEQ_RE.exec(line)
			if (!m) throw new Error(`Ligne ${i + 1} : titre de séquence illisible, attendu ${SHAPE}.`)
			if (ids[m[1]]) throw new Error(`Ligne ${i + 1} : l'identifiant ${m[1]} est déjà pris par une autre séquence.`)
			ids[m[1]] = true
			seq = { id: m[1], timecode: `${m[2]}–${m[3]}`, title: m[4], prompt: null, folder: null, line: i + 1 }
			continue
		}
		if (!seq) continue
		const folder = FOLDER_RE.exec(line)
		if (folder) {
			seq.folder = folder[1]
			continue
		}
		if (!/^####\s+Prompt\s*$/i.test(line)) continue
		// The prompt is the first fenced block after its heading.
		let j = i + 1
		while (j < count && !lines[j].trim()) j++
		const open = FENCE_RE.exec(lines[j] || '')
		if (!open) throw new Error(`Ligne ${i + 1} : « #### Prompt » doit être suivi d'un bloc de code (\`\`\` … \`\`\`).`)
		const fence = open[1]
		const body = []
		for (j++; j < count && !(lines[j].startsWith(fence) && !lines[j].slice(fence.length).trim()); j++)
			body.push(lines[j])
		if (j === count) throw new Error(`Ligne ${i + 2} : le bloc de code du prompt de ${seq.id} n'est jamais fermé.`)
		const prompt = body.join('\n').trim()
		if (!prompt) throw new Error(`Ligne ${i + 1} : le prompt de ${seq.id} est vide.`)
		seq.prompt = prompt
		i = j
	}
	close()
	if (!sequences.length) throw new Error('La section « ## Séquences » ne contient aucune séquence.')
	return { title, sequences }
}

/**
 * Every work/videos/<topic>/PLAN.md, parsed. A plan that does not parse is
 * listed with its error, so one broken file never hides the others.
 */
export function listPlans(work) {
	const videos = join(work, 'videos')
	let topics = []
	try {
		topics = readdirSync(videos, { withFileTypes: true })
	} catch {
		return []
	}
	const out = []
	for (const entry of topics) {
		const topic = entry.name
		if (!entry.isDirectory() || topic.startsWith('.')) continue
		const file = join(videos, topic, 'PLAN.md')
		let size
		try {
			size = statSync(file).size
		} catch {
			continue
		}
		const plan = { topic, title: topic, sequences: [] }
		try {
			if (size > MAX_PLAN_BYTES) throw new Error("Le plan dépasse 1 Mo : il n'est pas lu.")
			const parsed = parsePlan(readFileSync(file, 'utf8'))
			if (parsed.title) plan.title = parsed.title
			for (const s of parsed.sequences) {
				s.done = s.folder !== null && existsSync(join(work, s.folder, 'index.html'))
				plan.sequences.push(s)
			}
		} catch (e) {
			plan.error = e.message
		}
		out.push(plan)
	}
	out.sort((a, b) => a.topic.localeCompare(b.topic))
	return out
}
