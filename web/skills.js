// Skills : the skills of /work/.claude/skills/ (Claude's recipes), in their
// own tab. The list on the left (name, state chip) ; on the right the skill's
// files in the editor of Fichiers (same files, same conflict check), and,
// when the studio's update brought a newer version of a file the person
// changed, a notice : Comparer, Prendre la nouvelle, Ignorer. « Version
// d'origine » compares with the template's and goes back to it. The API :
// server/skills.mjs. One view for every Skills tab ; each tab remembers its
// skill and file (tab.state).

import { confirmBox } from './confirm.js'
import { foldKept, lineDiff } from './diff.js'
import { textEditor } from './files.js'
import { activeTab } from './tabs.js'

const section = document.querySelector('[data-panel="skills"]')

/** The chip of each state, as the person reads it. */
export const STATE_LABEL = {
	origin: 'd’origine',
	edited: 'modifié par toi',
	added: 'ajouté',
	update: 'nouvelle version disponible',
}
/**
 * The hover detail of the editor's reload hint (measured : test/skills/measure-reload.mjs).
 */
const RELOAD_DETAIL =
	'Claude Code relit le dossier des skills environ 4 s après un enregistrement, même dans une conversation en cours. Un skill déjà suivi plus haut dans une conversation y garde aussi son ancien texte : redemande-le pour qu’il lise le nouveau.'

/** A new `tag` element with its class and text. */
function el(tag, cls, text) {
	const e = document.createElement(tag)
	if (cls) e.className = cls
	if (text !== undefined) e.textContent = text
	return e
}

/** A `type=button` button. */
function button(label, cls = '') {
	const b = el('button', cls, label)
	b.type = 'button'
	return b
}

/** `<skill>/<file>`, as the API names a skill's file. */
const fileRel = (skill, file) => `${skill}/${file}`

let skills = []
let built = null
/** The editor on screen : textEditor() of files.js, with its skill and file. */
let editor = null
let shown = { skill: null, file: 'SKILL.md' }

/** The view's parts, made once. */
function build() {
	const list = el('ul', 'skills-list')
	const add = button('+ Nouveau skill', 'link skills-add')
	const form = el('form', 'skills-new')
	form.hidden = true
	const name = el('input')
	name.placeholder = 'nom-du-skill'
	name.setAttribute('aria-label', 'Nom du nouveau skill')
	name.pattern = '[a-z0-9][a-z0-9\\-]{0,63}'
	name.title = 'Minuscules, chiffres et tirets.'
	const create = button('Créer', 'primary')
	create.type = 'submit'
	const cancel = button('Annuler')
	const formState = el('span', 'muted small')
	form.append(name, create, cancel, formState)
	const side = el('nav', 'skills-side')
	side.setAttribute('aria-label', 'Skills')
	side.append(list, add, form)

	const head = el('div', 'skills-head')
	const title = el('b', 'skills-name')
	const description = el('span', 'skills-description muted small')
	const origin = button('Version d’origine')
	origin.title = 'Compare ta version avec celle livrée par le studio'
	head.append(title, description, el('span', 'spacer'), origin)
	const files = el('div', 'skills-files')
	const notice = el('div', 'skills-notice')
	notice.setAttribute('role', 'status')
	notice.hidden = true
	const body = el('div', 'skills-body')
	const empty = el(
		'p',
		'placeholder',
		'Aucun skill pour l’instant. Un skill est une recette que Claude suit : « + Nouveau skill » en crée un.',
	)
	empty.hidden = true
	const main = el('div', 'skills-main')
	main.append(head, files, notice, body)
	const split = el('div', 'skills-split')
	split.append(side, main)
	section.replaceChildren(split, empty)

	add.addEventListener('click', () => {
		form.hidden = false
		add.hidden = true
		formState.textContent = ''
		name.value = ''
		name.focus()
	})
	cancel.addEventListener('click', () => {
		form.hidden = true
		add.hidden = false
	})
	form.addEventListener('submit', async (e) => {
		e.preventDefault()
		formState.textContent = ''
		const res = await fetch('/api/skills', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ name: name.value.trim() }),
		}).catch(() => null)
		const answer = await res?.json().catch(() => ({}))
		if (!res?.ok) {
			formState.textContent = answer?.message || 'Pas créé (erreur réseau).'
			return
		}
		form.hidden = true
		add.hidden = false
		await refresh()
		select(answer.name, 'SKILL.md')
	})
	list.addEventListener('click', (e) => {
		const b = e.target.closest('[data-skill]')
		if (b) select(b.dataset.skill, 'SKILL.md')
	})
	files.addEventListener('click', (e) => {
		const b = e.target.closest('[data-file]')
		if (b) select(shown.skill, b.dataset.file)
	})
	origin.addEventListener('click', () => compare('origin'))
	built = { list, split, empty, title, description, origin, files, notice, body }
	return built
}

/** The listed skill `name`, or null. */
const skillOf = (name) => skills.find((s) => s.name === name) || null
/** `skill`'s file `path` as listed, or null. */
const fileOf = (skill, path) => skill?.files.find((f) => f.path === path) || null

/** The list and the head, from `skills` ; the editor stays as it is. */
function render() {
	const v = built || build()
	v.empty.hidden = skills.length > 0
	v.split.hidden = !skills.length
	const items = []
	for (const s of skills) {
		const li = el('li')
		const b = button('', 'skill-item')
		b.dataset.skill = s.name
		b.setAttribute('aria-current', String(s.name === shown.skill))
		b.title = s.description
		b.append(el('span', 'skill-title', s.name), el('span', `skill-chip ${s.state}`, STATE_LABEL[s.state]))
		li.append(b)
		items.push(li)
	}
	v.list.replaceChildren(...items)
	const skill = skillOf(shown.skill)
	const file = fileOf(skill, shown.file)
	v.title.textContent = shown.skill || ''
	v.description.textContent = skill?.description || ''
	v.description.title = skill?.description || ''
	v.origin.hidden = !file?.origin || file.state === 'origin'
	const tabs = []
	if (skill && skill.files.length > 1)
		for (const f of skill.files) {
			const b = button(f.path, 'skills-file')
			b.dataset.file = f.path
			b.setAttribute('aria-current', String(f.path === shown.file))
			if (f.update) b.append(el('span', 'skills-dot', ' · nouvelle version'))
			tabs.push(b)
		}
	v.files.replaceChildren(...tabs)
	v.files.hidden = !tabs.length
	renderNotice(file)
}

/** « Nouvelle version de … » under the head, when the shown file has one waiting. */
function renderNotice(file) {
	const { notice } = built
	notice.hidden = !file?.update
	if (!file?.update) return notice.replaceChildren()
	const see = button('Comparer')
	const take = button('Prendre la nouvelle', 'primary')
	const skip = button('Ignorer')
	skip.title = 'Garder ta version ; le studio la proposera de nouveau à sa prochaine version de ce fichier'
	const text = el('span')
	text.append(
		el('b', '', `Nouvelle version de ${shown.skill}`),
		` avec la mise à jour du studio. Tu as modifié la tienne : elle est gardée.`,
	)
	const row = el('div', 'row')
	row.append(see, take, skip)
	notice.replaceChildren(text, row)
	see.addEventListener('click', () => compare('new'))
	take.addEventListener('click', () => takeVersion('new'))
	skip.addEventListener('click', ignore)
}

/** The editor on `skill`'s `file` (kept when it is already the one shown). */
function showEditor() {
	const path = `.claude/skills/${fileRel(shown.skill, shown.file)}`
	if (editor?.path === path && editor.node.isConnected) return
	editor = textEditor(path, 'work', (dirty) => !dirty && refresh())
	const hint = editor.node.querySelector('.editor-foot .muted')
	if (hint) hint.title = RELOAD_DETAIL
	built.body.replaceChildren(editor.node)
}

/** Asks before dropping the editor's unsaved text ; true when it may go. */
async function mayLeave(why = 'Tes modifications non enregistrées seront perdues.') {
	if (!editor?.dirty()) return true
	return confirmBox(`Quitter ${shown.file} sans enregistrer ?`, why, 'Quitter sans enregistrer')
}

/** Shows `skill`'s `file` ; the tab remembers them. */
export async function select(skill, file = 'SKILL.md') {
	if ((skill !== shown.skill || file !== shown.file) && !(await mayLeave())) return
	shown = { skill, file }
	const tab = activeTab()
	if (tab?.kind === 'skills') tab.state = { ...tab.state, skill, file }
	render()
	if (skill) showEditor()
}

/**
 * Ta version beside the template's (`which` : 'new' or 'origin'), with the button that takes it.
 */
async function compare(which) {
	const path = fileRel(shown.skill, shown.file)
	const res = await fetch(`/api/skills/compare?path=${encodeURIComponent(path)}&with=${which}`).catch(() => null)
	const body = await res?.json().catch(() => null)
	if (!res?.ok || !body) return failed(body)
	const box = el('div', 'skills-diff')
	const head = el('div', 'skills-diff-head')
	const label = which === 'new' ? 'la nouvelle version' : 'la version d’origine'
	const take = button(which === 'new' ? 'Prendre la nouvelle' : 'Revenir à la version d’origine', 'primary')
	const close = button('Fermer')
	head.append(
		el('span', 'small', `Ta version`),
		el('span', 'muted small', `→ ${label}`),
		el('span', 'spacer'),
		take,
		close,
	)
	const pre = el('pre', 'skills-diff-lines')
	const lines = foldKept(lineDiff(body.mine, body.theirs))
	if (!lines.some((l) => l.op === '-' || l.op === '+'))
		pre.append(el('span', 'muted', 'Les deux versions sont identiques.'))
	for (const l of lines) {
		if (l.op === '…')
			pre.append(
				el('span', 'fold muted', `… ${l.count} ligne${l.count > 1 ? 's' : ''} identique${l.count > 1 ? 's' : ''}\n`),
			)
		else pre.append(el('span', l.op === '+' ? 'add' : l.op === '-' ? 'del' : 'same', `${l.op} ${l.text}\n`))
	}
	box.append(head, pre)
	built.body.replaceChildren(box)
	take.addEventListener('click', () => takeVersion(which))
	close.addEventListener('click', () => (editor ? built.body.replaceChildren(editor.node) : showEditor()))
}

/**
 * The template's `which` version replaces the person's ; theirs is set aside (.anim-studio/old/).
 */
async function takeVersion(which) {
	if (!(await mayLeave('Le fichier va être remplacé ; tes modifications non enregistrées seront perdues.'))) return
	const path = fileRel(shown.skill, shown.file)
	const res = await fetch(`/api/skills/take?path=${encodeURIComponent(path)}&from=${which}`, { method: 'POST' }).catch(
		() => null,
	)
	const body = await res?.json().catch(() => ({}))
	if (!res?.ok) return failed(body)
	editor = null
	await refresh()
	showEditor()
	if (body.old) {
		const kept = el('p', 'skills-kept muted small', `Ta version est mise de côté : ${body.old}`)
		built.body.prepend(kept)
	}
}

/** Says, above the file, that the last action did not go through (the server's words when it gave some). */
function failed(body) {
	const line = el('p', 'skills-failed small', `Pas fait : ${body?.message || body?.error || 'erreur réseau'}.`)
	line.setAttribute('role', 'alert')
	built.body.querySelector('.skills-failed')?.remove()
	built.body.prepend(line)
}

/** Keeps the person's version and dismisses the waiting one. */
async function ignore() {
	const path = fileRel(shown.skill, shown.file)
	const res = await fetch(`/api/skills/ignore?path=${encodeURIComponent(path)}`, { method: 'POST' }).catch(() => null)
	if (res?.ok) await refresh()
	else failed(await res?.json().catch(() => null))
}

/** The list afresh from GET /api/skills ; the tab's skill (else the first) shown. */
export async function refresh() {
	try {
		const res = await fetch('/api/skills')
		if (res.ok) skills = (await res.json()).skills
	} catch {}
	// Unsaved text stays on screen, even when its skill left the list (Claude removed it).
	if (editor?.dirty()) return render()
	if (!skillOf(shown.skill)) shown = { skill: skills[0]?.name || null, file: 'SKILL.md' }
	if (!fileOf(skillOf(shown.skill), shown.file)) shown.file = 'SKILL.md'
	render()
	if (shown.skill) showEditor()
}

// A Skills tab shown : its skill, the list afresh.
document.addEventListener('anim:tab', (e) => {
	const { tab } = e.detail
	if (tab.kind !== 'skills') return
	const { skill, file } = tab.state || {}
	refresh().then(() => skill && skillOf(skill) && select(skill, file || 'SKILL.md'))
})
// Claude may have written a skill during its turn.
document.addEventListener('turn-end', () => built && !section.hidden && refresh())
