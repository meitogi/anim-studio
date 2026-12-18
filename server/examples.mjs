// What a fresh studio already shows : the sample animation `exemple` and the
// showcase (template/examples/ : animations, their conversations, the project
// « Exemples »), each delivered ONCE.
//
// work/.anim-studio/delivered.json records what was delivered, one key per
// thing (`animations/<nom>`, `sessions/<id>`, `projects/<nom>`). A thing
// already delivered is never copied again : deleted by the person = never
// comes back ; changed by the person = never overwritten. A later image that
// ships one more example delivers only that one. A thing already there before
// its delivery (the person's own animation of that name, or the sample of an
// install older than this list) is left as it is and counted as delivered.
//
// A project's project.json gets the sessions and animations delivered in the
// same start, appended to what it holds (the person's title, moves and tags
// stay) ; a project the person deleted is not made again.

import {
	copyFileSync,
	cpSync,
	existsSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	utimesSync,
	writeFileSync,
} from 'node:fs'
import { dirname, join } from 'node:path'

const readJson = (path, fallback) => {
	try {
		return JSON.parse(readFileSync(path, 'utf8'))
	} catch {
		return fallback
	}
}
const list = (dir) => {
	try {
		return readdirSync(dir).sort()
	} catch {
		return []
	}
}

/**
 * `template` : the image's template/ ; `claude` : Claude's home (sessions go
 * to its projects/-work/), skipped when absent. Returns the keys delivered now.
 */
export function deliverExamples({ work, template, claude, log = console.log, now = Date.now() }) {
	const recordPath = join(work, '.anim-studio', 'delivered.json')
	const record = readJson(recordPath, {})
	const delivered = record.delivered && typeof record.delivered === 'object' ? record.delivered : {}
	const fresh = []
	const copied = []
	const take = (key, dest, copy) => {
		if (delivered[key]) return false
		if (!existsSync(dest)) {
			mkdirSync(dirname(dest), { recursive: true })
			copy()
			copied.push(key)
		}
		delivered[key] = new Date(now).toISOString()
		fresh.push(key)
		return true
	}

	// Animations : the sample, then the showcase's.
	const newAnimations = {}
	for (const base of [join(template, 'animations'), join(template, 'examples', 'animations')]) {
		for (const name of list(base)) {
			const src = join(base, name)
			if (
				take(`animations/${name}`, join(work, 'animations', name), () =>
					cpSync(src, join(work, 'animations', name), { recursive: true }),
				)
			)
				newAnimations[name] = true
		}
	}

	// Projects' order of sessions : the first one shows on top of the rail (newest mtime and delivery time).
	const projectsDir = join(template, 'examples', 'projects')
	const shipped = {}
	const rank = {}
	for (const nom of list(projectsDir)) {
		const data = readJson(join(projectsDir, nom, 'project.json'), null)
		if (!data) continue
		shipped[nom] = data
		const ids = Array.isArray(data.sessions) ? data.sessions : []
		for (let i = 0; i < ids.length; i++) if (!(ids[i] in rank)) rank[ids[i]] = i
	}

	// Conversations.
	const newSessions = {}
	if (claude && existsSync(claude)) {
		const sessionsDir = join(template, 'examples', 'sessions')
		for (const file of list(sessionsDir)) {
			if (!file.endsWith('.jsonl')) continue
			const id = file.slice(0, -'.jsonl'.length)
			const dest = join(claude, 'projects', '-work', file)
			const was = copied.length
			if (!take(`sessions/${id}`, dest, () => copyFileSync(join(sessionsDir, file), dest))) continue
			newSessions[id] = true
			if (copied.length > was) {
				const t = new Date(now - 1000 * (rank[id] ?? 999))
				utimesSync(dest, t, t)
				// The rail sorts by last message (sessions.mjs) : this time keeps the shipped order until one is sent.
				delivered[`sessions/${id}`] = t.toISOString()
			}
		}
	}

	// Projects : made once, then given what was delivered with them.
	for (const nom in shipped) {
		const data = shipped[nom]
		const dir = join(work, 'projects', nom)
		const key = `projects/${nom}`
		const first = !delivered[key]
		if (first) {
			if (!existsSync(dir)) {
				mkdirSync(dir, { recursive: true })
				const claudeMd = join(projectsDir, nom, 'CLAUDE.md')
				if (existsSync(claudeMd)) copyFileSync(claudeMd, join(dir, 'CLAUDE.md'))
				writeFileSync(
					join(dir, 'project.json'),
					JSON.stringify({ title: data.title || nom, sessions: [], animations: [], pages: [], plans: [] }, null, '\t'),
				)
				copied.push(key)
			}
			delivered[key] = new Date(now).toISOString()
			fresh.push(key)
		} else if (!existsSync(dir)) continue
		const path = join(dir, 'project.json')
		const have = readJson(path, null)
		if (!have || typeof have !== 'object') continue
		let changed = false
		for (const [kind, isNew] of [
			['sessions', newSessions],
			['animations', newAnimations],
		]) {
			const items = Array.isArray(data[kind]) ? data[kind] : []
			if (!Array.isArray(have[kind])) have[kind] = []
			for (const item of items) {
				if (!isNew[item] || have[kind].includes(item)) continue
				have[kind].push(item)
				changed = true
			}
		}
		if (changed) writeFileSync(path, JSON.stringify(have, null, '\t'))
	}

	if (fresh.length) {
		mkdirSync(dirname(recordPath), { recursive: true })
		writeFileSync(recordPath, JSON.stringify({ delivered }, null, '\t'))
	}
	if (copied.length) log(`bootstrap : examples delivered (${copied.join(', ')})`)
	return fresh
}
