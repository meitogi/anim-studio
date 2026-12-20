// A session's stored messages as getSessionMessages() answers them (the
// SDK's SessionMessage shape, sdk.d.ts) : prompts, edits under /work and
// elsewhere, a tool result, a sub-agent's write, the handoff ask, a slash
// command and an earlier recap — only the person's prompts and the main
// thread's /work edits reach the studio recap.

import { HANDOFF_PROMPT } from '../../server/chat.mjs'

/** A stored prompt (or tool result) of the main thread. */
const user = (content) => ({ type: 'user', message: { role: 'user', content }, parent_tool_use_id: null })
/** A stored assistant message of tool calls, each `[name, input]`. */
const tools = (...uses) => ({
	type: 'assistant',
	message: {
		role: 'assistant',
		content: uses.map(([name, input], i) => ({ type: 'tool_use', id: `toolu_${name}_${i}`, name, input })),
	},
	parent_tool_use_id: null,
})

/** The person's long prompt, 260 characters on several lines. */
export const LONG = `Fais une ouverture typographique pour « Le sel » :\n   les lettres tombent une à une, ${'avec un rebond '.repeat(14)}fin`

export const TRANSCRIPT = [
	user('Récap écrit par le studio pour reprendre la session « Avant ».\n\nAucun fichier de /work écrit ni modifié.'),
	user(LONG),
	tools(
		['Write', { file_path: '/work/anims/sel/index.html', content: '<!doctype html>' }],
		['Read', { file_path: '/work/anims/sel/scene.js' }],
	),
	user([{ type: 'tool_result', tool_use_id: 'toolu_Write_0', content: 'ok' }]),
	user('Plus lent.'),
	tools(
		['Edit', { file_path: '/work/anims/sel/scene.js', old_string: 'a', new_string: 'b' }],
		['Edit', { file_path: '/tmp/scratch.js' }],
	),
	{ ...tools(['Write', { file_path: '/work/anims/agent-only.js' }]), parent_tool_use_id: 'toolu_Agent_0' },
	user('<command-name>/compact</command-name>'),
	user([
		{ type: 'text', text: 'Ajoute un fondu de fin.' },
		{ type: 'image', source: { type: 'base64', data: 'AA' } },
	]),
	tools(
		['MultiEdit', { file_path: '/work/anims/sel/index.html', edits: [] }],
		['NotebookEdit', { notebook_path: '/work/notes/plan.ipynb' }],
	),
	user(HANDOFF_PROMPT),
	user('Et exporte en 1080p.'),
]

/** The recap of TRANSCRIPT, titled « Le sel ». */
export const RECAP = [
	'Récap écrit par le studio pour reprendre la session « Le sel ».',
	'',
	'Fichiers de /work écrits ou modifiés :',
	'- /work/anims/sel/scene.js',
	'- /work/anims/sel/index.html',
	'- /work/notes/plan.ipynb',
	'',
	'Ses derniers messages :',
	'- « Plus lent. »',
	'- « Ajoute un fondu de fin. »',
	'- « Et exporte en 1080p. »',
].join('\n')
