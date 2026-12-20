// The chat : one Agent SDK query per session, several sessions at once (at
// most MAX_RUNNING running a turn). Each tab shows one session and gets only
// that session's stream ; the account's limits and a small status of every
// live session (ids and flags) go to every tab.
//
// A query is fed by a streaming input queue, so a message sent mid-turn is
// queued by Claude Code rather than lost ; Stop is `interrupt()`.
// AskUserQuestion and plan approval come through `canUseTool` and wait for
// the page's answer. The token lives only in the child's env.

// Variables a `claude` child may inherit from the server ; nothing else.
const PASS_ENV = [
	'PATH',
	'HOME',
	'LANG',
	'LC_ALL',
	'TZ',
	'TERM',
	'HTTPS_PROXY',
	'HTTP_PROXY',
	'NO_PROXY',
	'https_proxy',
	'http_proxy',
	'no_proxy',
	'CLAUDE_CONFIG_DIR',
	'DISABLE_AUTOUPDATER',
	'DISABLE_TELEMETRY',
	'DISABLE_ERROR_REPORTING',
	'CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC',
	// Test hook : the compose override in test/ points Claude at a mock API.
	'ANTHROPIC_BASE_URL',
]

export function childEnv(token, version, env = process.env) {
	const out = {}
	for (const key of PASS_ENV) if (env[key] !== undefined) out[key] = env[key]
	out.CLAUDE_CODE_OAUTH_TOKEN = token
	// Claude Code strips credentials from the env of the commands it runs.
	out.CLAUDE_CODE_SUBPROCESS_ENV_SCRUB = '1'
	out.CLAUDE_AGENT_SDK_CLIENT_APP = `anim-studio/${version}`
	return out
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function inputQueue() {
	const items = []
	let wake = null
	let closed = false
	return {
		push(item) {
			items.push(item)
			wake?.()
		},
		close() {
			closed = true
			wake?.()
		},
		async *[Symbol.asyncIterator]() {
			while (true) {
				while (items.length) yield items.shift()
				if (closed) return
				await new Promise((r) => (wake = r))
				wake = null
			}
		},
	}
}

/** One line per tool call, for the chat's tool chips. */
function toolSummary(name, input) {
	const v = input?.command ?? input?.file_path ?? input?.pattern ?? input?.url ?? input?.description ?? ''
	return `${name}${v ? ` · ${String(v).slice(0, 120)}` : ''}`
}

/** Sub-agent launchers ; `Task` is the tool's older name. */
const AGENT_TOOLS = { Agent: true, Task: true }

/** A sub-agent's last step : its last tool call, else the first words of its text. */
function stepOf(blocks) {
	for (let i = blocks.length - 1; i >= 0; i--) {
		const b = blocks[i]
		if (b.type === 'tool_use') return toolSummary(b.name, b.input)
		if (b.type === 'text' && b.text.trim()) return b.text.trim().replace(/\s+/g, ' ').slice(0, 80)
	}
	return ''
}

/**
 * Asked in the running session by « Nouvelle session » and « Reprendre avec
 * le résumé de Claude » ; its reply opens the next one.
 */
export const HANDOFF_PROMPT =
	"Écris, en un seul paragraphe et sans rien d'autre, le passage de relais pour une nouvelle session : " +
	"ce qui a été fait, quels fichiers de /work comptent, ce qu'il reste à faire. " +
	'Il sera le premier message de la nouvelle session.'

/**
 * The edit tools whose path the studio recap lists, and the input field
 * holding it.
 */
const EDIT_TOOLS = { Write: 'file_path', Edit: 'file_path', MultiEdit: 'file_path', NotebookEdit: 'notebook_path' }
/** The studio recap lists at most this many files, the last touched. */
const RECAP_FILES = 15
/** The studio recap's first words : never quoted as a prompt. */
const RECAP_HEAD = 'Récap écrit par le studio'

/** `text` on one line, cut at `max` characters. */
const oneLine = (text, max) => {
	const line = text.trim().replace(/\s+/g, ' ')
	return line.length > max ? `${line.slice(0, max).trimEnd()}…` : line
}

/**
 * The studio's recap of a session, no Claude call : the `work` files its
 * edit tools touched (deduped, the last RECAP_FILES), its last 3 prompts
 * (200 characters each) and its title ; the next session's first message.
 * @param {{ messages: { type: string, message: unknown, parent_tool_use_id?: string|null }[], title?: string, work?: string }} options `messages` : getSessionMessages()
 * @returns {string}
 */
export function studioRecap({ messages, title = '', work = '/work' }) {
	const files = []
	const prompts = []
	for (const m of messages) {
		if (m.parent_tool_use_id) continue
		const content = m.message?.content
		if (m.type === 'assistant' && Array.isArray(content)) {
			for (const b of content) {
				const path = b.type === 'tool_use' && b.input?.[EDIT_TOOLS[b.name]]
				if (typeof path !== 'string' || !path.startsWith(`${work}/`)) continue
				const at = files.indexOf(path)
				if (at !== -1) files.splice(at, 1)
				files.push(path)
			}
		} else if (m.type === 'user') {
			const text = textOf(m.message).trim()
			// Tool results have no text ; the handoff ask, slash commands and a recap are not the person's prompts.
			if (!text || text === HANDOFF_PROMPT || text.startsWith('<') || text.startsWith(RECAP_HEAD)) continue
			prompts.push(oneLine(text, 200))
		}
	}
	const name = oneLine(title, 80)
	const lines = [`${RECAP_HEAD} pour reprendre la session ${name ? `« ${name} »` : 'précédente'}.`, '']
	const shown = files.slice(-RECAP_FILES)
	if (shown.length) {
		lines.push(`Fichiers de ${work} écrits ou modifiés :`, ...shown.map((f) => `- ${f}`))
		if (files.length > shown.length) lines.push(`- … et ${files.length - shown.length} autres`)
	} else lines.push(`Aucun fichier de ${work} écrit ni modifié.`)
	if (prompts.length) lines.push('', 'Ses derniers messages :', ...prompts.slice(-3).map((p) => `- « ${p} »`))
	return lines.join('\n')
}

/** Text of a stored message, for the history shown on resume. */
function textOf(message) {
	const content = message?.content
	if (typeof content === 'string') return content
	if (!Array.isArray(content)) return ''
	let text = ''
	for (const block of content) if (block.type === 'text') text += block.text
	return text
}

/** The plan windows the page shows ; `overage` is spend, not a window. */
const WINDOWS = { five_hour: true, seven_day: true, seven_day_opus: true, seven_day_sonnet: true }

/**
 * The windows a `rate_limit_event` knows, as { key: { percent, resetsAt (ms), status } }.
 * The bundled CLI (2.1.337, measured against a mock API) sends every window
 * it read from the response headers in `unifiedWindows` (utilization 0-1,
 * resetsAt in seconds), a field sdk.d.ts does not declare ; without it, the
 * declared fields name one window.
 */
export function windowsFromEvent(info) {
	const out = {}
	const window = (utilization, resetsAt, status) => ({
		percent: Math.round(utilization * 100),
		resetsAt: resetsAt ? resetsAt * 1000 : null,
		status: status || 'allowed',
	})
	const all = info?.unifiedWindows
	if (all) {
		for (const key in all) {
			const w = all[key]
			if (WINDOWS[key] && typeof w?.utilization === 'number') out[key] = window(w.utilization, w.resetsAt, w.status)
		}
		return out
	}
	const type = info?.rateLimitType
	const utilization = info?.utilization
	if (WINDOWS[type] && typeof utilization === 'number') out[type] = window(utilization, info.resetsAt, info.status)
	return out
}

/** The windows `usage_EXPERIMENTAL…()` knows (utilization 0-100), or null when it has none. */
export function windowsFromUsage(usage) {
	const limits = usage?.rate_limits_available ? usage.rate_limits : null
	if (!limits) return null
	const out = {}
	for (const key in WINDOWS) {
		const w = limits[key]
		const utilization = w?.utilization
		if (typeof utilization !== 'number') continue
		const resetsAt = w.resets_at
		out[key] = {
			percent: Math.round(utilization),
			resetsAt: resetsAt ? Date.parse(resetsAt) : null,
			status: utilization >= 100 ? 'rejected' : 'allowed',
		}
	}
	return out
}

/** The prompt cache's lifetime in minutes, from a result's usage ; null when it does not say. */
function cacheTtl(usage) {
	const c = usage?.cache_creation
	if (c?.ephemeral_1h_input_tokens > 0) return 60
	if (c?.ephemeral_5m_input_tokens > 0) return 5
	return null
}

/** A project's sessions load its CLAUDE.md through additionalDirectories (bundled CLI 2.1.337, measured on the mock API). */
export const PROJECT_CLAUDE_MD_ENV = 'CLAUDE_CODE_ADDITIONAL_DIRECTORIES_CLAUDE_MD'
const NOM_RE = /^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/

/** No projects : every session is « Sans projet ». */
const NO_PROJECTS = { projectOf: async () => null, add: async () => {}, record: async () => {} }

/** At most this many sessions run a turn at once. */
export const MAX_RUNNING = 3
export const CAP_MESSAGE = `Claude travaille déjà dans ${MAX_RUNNING} sessions : envoie ce message quand l'une d'elles a fini (il reste dans la boîte).`

/**
 * The chat : `query` / `getSessionMessages` / `getSessionInfo` are the Agent
 * SDK's (tests hand in doubles), `getToken` the current token, `cwd` the
 * folder Claude works in.
 */
export function createChat({
	query,
	getSessionMessages,
	getSessionInfo = async () => undefined,
	getToken,
	version,
	cwd = '/work',
	projects = NO_PROJECTS,
	log = console.log,
}) {
	// One record per session, keyed by its id ; a new session not yet given
	// its id by `init` is keyed `new-<n>` and re-keyed at `init`.
	const sessions = {}
	// Each connected client and the key of the session it shows.
	const views = []
	// The session a tab that connects shows first : the last one opened.
	let lastKey = null
	let newKeys = 0
	let seq = 0
	let queue = Promise.resolve()
	// The account's 5-hour and weekly windows : kept across sessions, in memory only.
	let limits = null
	// True once usage_EXPERIMENTAL…() has answered with the plan's windows.
	let usageAnswered = false

	function record(key, sessionId, project) {
		const s = {
			key,
			sessionId,
			// The project (its folder name) the session runs in, or null.
			project,
			q: null,
			input: null,
			busy: false,
			// When the running turn started (ms), null when idle.
			since: null,
			streamed: false,
			// The text of the message streaming now, for a tab that opens the session mid-message.
			partial: '',
			pending: {},
			// Sub-agents and background tasks, keyed by the tool_use id that launched them.
			rows: {},
			taskKeys: {},
			// Last context reading, sent to a tab that opens late.
			context: null,
			// This session's last reply, for the cache timer ; ttl in minutes, null when unknown.
			cache: null,
			// « Nouvelle session » : the handoff turn's text, collected until its result.
			handoff: null,
			// The main thread's text of the running turn : its « … prête » lines tag the project.
			turnText: '',
			// The session changed project, or the token changed, during a turn : `claude` restarts once it ends.
			restartAfterTurn: false,
		}
		sessions[key] = s
		return s
	}
	const fresh = (project) => record(`new-${++newKeys}`, null, project)
	lastKey = fresh(null).key

	const reply = (client, msg) => client?.send(JSON.stringify(msg))
	/** To the clients showing session `s`. */
	const toSession = (s, msg) => {
		const text = JSON.stringify(msg)
		for (const v of views) if (v.key === s.key) v.client.send(text)
	}
	/** To every client : account-wide news only. */
	const broadcast = (msg) => {
		const text = JSON.stringify(msg)
		for (const v of views) v.client.send(text)
	}
	const viewed = (s) => views.some((v) => v.key === s.key)
	const runningCount = () => {
		let n = 0
		for (const key in sessions) if (sessions[key].busy) n++
		return n
	}

	const pendingList = (s) => {
		const out = []
		for (const id in s.pending) out.push({ type: s.pending[id].kind, id, ...s.pending[id].payload })
		return out
	}
	const state = (s) => ({
		type: 'state',
		busy: s.busy,
		sessionId: s.sessionId,
		project: s.project,
		pending: pendingList(s),
	})

	/** Every live session : ids and flags, no content. */
	function status() {
		const list = []
		for (const key in sessions) {
			const s = sessions[key]
			let waiting = false
			for (const id in s.pending) waiting = true
			list.push({ id: s.sessionId, running: s.busy, since: s.since, waiting })
		}
		return { type: 'status', now: Date.now(), sessions: list }
	}
	const sendStatus = () => broadcast(status())

	function setBusy(s, value) {
		if (s.busy === value) return
		s.busy = value
		s.since = value ? Date.now() : null
		toSession(s, state(s))
		sendStatus()
	}

	const activity = (s) => {
		const list = []
		for (const id in s.rows) list.push(s.rows[id])
		return { type: 'activity', rows: list }
	}
	const clearActivity = (s) => {
		s.rows = {}
		s.taskKeys = {}
		toSession(s, activity(s))
	}
	function addRow(s, id, kind, description, subagentType) {
		if (!s.rows[id])
			s.rows[id] = {
				id,
				kind,
				description: description || '',
				subagentType: subagentType || null,
				state: 'running',
				started: Date.now(),
				ended: null,
				lastStep: '',
			}
		return s.rows[id]
	}
	function endRow(s, row, state) {
		if (!row || row.state !== 'running') return
		row.state = state
		row.ended = Date.now()
		toSession(s, activity(s))
	}

	function refreshContext(s) {
		const current = s.q
		if (!current) return
		Promise.resolve()
			.then(() => current.getContextUsage({ detail: 'summary' }))
			.then((u) => {
				if (s.q !== current) return
				const max = u.maxTokens
				s.context = {
					type: 'context',
					used: u.totalTokens,
					max,
					percent: max ? Math.round((u.totalTokens * 100) / max) : 0,
				}
				toSession(s, s.context)
			})
			.catch((e) => log(`context: ${e.message}`))
	}

	function mergeLimits(windows) {
		let changed = false
		for (const key in windows) {
			const w = windows[key]
			const old = limits?.[key]
			if (old && old.percent === w.percent && old.resetsAt === w.resetsAt && old.status === w.status) continue
			limits = { ...limits, [key]: w }
			changed = true
		}
		if (changed) broadcast(limitsMessage())
	}
	const limitsMessage = () => ({ type: 'limits', ...limits, source: usageAnswered ? 'usage' : 'headers' })

	/** The claude.ai usage endpoint, through the CLI : null with a token that lacks user:profile. */
	function refreshUsage(s) {
		const current = s.q
		if (!current?.usage_EXPERIMENTAL_MAY_CHANGE_DO_NOT_RELY_ON_THIS_API_YET) return
		Promise.resolve()
			.then(() => current.usage_EXPERIMENTAL_MAY_CHANGE_DO_NOT_RELY_ON_THIS_API_YET({ skipBehaviors: true }))
			.then((u) => {
				const windows = windowsFromUsage(u)
				if (!windows) return
				usageAnswered = true
				mergeLimits(windows)
			})
			.catch((e) => log(`usage: ${e.message}`))
	}

	function onTask(s, m) {
		if (m.ambient || m.skip_transcript) return
		const rows = s.rows
		const key = m.tool_use_id || s.taskKeys[m.task_id] || m.task_id
		if (m.subtype === 'task_started') {
			const row =
				rows[key] || addRow(s, key, m.task_type === 'local_agent' ? 'agent' : 'task', m.description, m.subagent_type)
			if (m.subagent_type) row.subagentType = m.subagent_type
			s.taskKeys[m.task_id] = key
			toSession(s, activity(s))
		} else if (m.subtype === 'task_progress') {
			if (!rows[key] || !m.summary) return
			rows[key].lastStep = m.summary
			toSession(s, activity(s))
		} else if (m.subtype === 'task_notification') {
			endRow(s, rows[key], m.status === 'completed' ? 'done' : 'failed')
			release(s)
		}
	}

	function ask(s, kind, payload, signal) {
		const id = String(++seq)
		return new Promise((resolve) => {
			s.pending[id] = { kind, payload, resolve }
			toSession(s, { type: kind, id, ...payload })
			sendStatus()
			signal?.addEventListener('abort', () => {
				if (!s.pending[id]) return
				delete s.pending[id]
				toSession(s, { type: 'answered', id })
				sendStatus()
				resolve(null)
			})
		})
	}

	async function canUseTool(s, toolName, toolInput, { signal }) {
		if (toolName === 'AskUserQuestion') {
			const answers = await ask(s, 'ask', { questions: toolInput.questions }, signal)
			if (!answers) return { behavior: 'deny', message: 'The user did not answer.' }
			return { behavior: 'allow', updatedInput: { ...toolInput, answers } }
		}
		if (toolName === 'ExitPlanMode') {
			const reply = await ask(s, 'plan', { plan: toolInput.plan ?? '' }, signal)
			if (reply?.approve) return { behavior: 'allow', updatedInput: toolInput }
			return { behavior: 'deny', message: reply?.feedback || 'The user rejected this plan.' }
		}
		// bypassPermissions : the container is the boundary.
		return { behavior: 'allow', updatedInput: toolInput }
	}

	/** A new session got its id : its record, and the clients showing it, take that key. */
	function rekey(s, id) {
		if (s.key === id) return
		const old = s.key
		delete sessions[old]
		s.key = id
		sessions[id] = s
		for (const v of views) if (v.key === old) v.key = id
		if (lastKey === old) lastKey = id
	}

	function onMessage(s, m) {
		if (m.type === 'system' && m.subtype === 'init') {
			s.sessionId = m.session_id
			rekey(s, m.session_id)
			const project = s.project
			if (project)
				projects.add(project, 'sessions', s.sessionId).then(
					() => broadcast({ type: 'projects' }),
					(e) => log(`project ${project}: ${e.message}`),
				)
			toSession(s, state(s))
			sendStatus()
		} else if (m.type === 'system' && m.subtype === 'compact_boundary') {
			const meta = m.compact_metadata
			toSession(s, {
				type: 'compacted',
				trigger: meta.trigger,
				preTokens: meta.pre_tokens,
				postTokens: meta.post_tokens ?? null,
			})
			refreshContext(s)
		} else if (m.type === 'system' && m.subtype?.startsWith('task_')) {
			onTask(s, m)
		} else if (m.type === 'rate_limit_event') {
			mergeLimits(windowsFromEvent(m.rate_limit_info))
		} else if (m.type === 'stream_event') {
			if (m.parent_tool_use_id) return
			setBusy(s, true)
			const e = m.event
			if (e.type === 'content_block_delta' && e.delta?.type === 'text_delta') {
				s.streamed = true
				s.partial += e.delta.text
				toSession(s, { type: 'delta', text: e.delta.text })
			}
		} else if (m.type === 'assistant') {
			const blocks = m.message?.content || []
			if (m.parent_tool_use_id) {
				const row = s.rows[m.parent_tool_use_id]
				const step = stepOf(blocks)
				if (!row || !step) return
				row.lastStep = step
				return toSession(s, activity(s))
			}
			setBusy(s, true)
			// A message that was not streamed (an API error, say) still shows its text.
			if (!s.streamed) {
				let text = ''
				for (const b of blocks) if (b.type === 'text') text += b.text
				if (text) toSession(s, { type: 'delta', text })
			}
			s.streamed = false
			s.partial = ''
			toSession(s, { type: 'assistant-end', error: m.error || null })
			let launched = false
			for (const b of blocks) {
				if (b.type === 'text') s.turnText += `${b.text}\n`
				if (b.type === 'text' && s.handoff !== null) s.handoff += b.text
				if (b.type !== 'tool_use') continue
				if (b.name !== 'AskUserQuestion' && b.name !== 'ExitPlanMode') {
					toSession(s, { type: 'tool', name: b.name, summary: toolSummary(b.name, b.input) })
				}
				if (AGENT_TOOLS[b.name]) addRow(s, b.id, 'agent', b.input?.description, b.input?.subagent_type)
				else if (b.name === 'Bash' && b.input?.run_in_background)
					addRow(s, b.id, 'task', b.input.description || b.input.command)
				else continue
				launched = true
			}
			if (launched) toSession(s, activity(s))
		} else if (m.type === 'user' && !m.parent_tool_use_id && Array.isArray(m.message?.content)) {
			// A launch that failed outright never gets a task_notification.
			for (const b of m.message.content)
				if (b.type === 'tool_result' && b.is_error) endRow(s, s.rows[b.tool_use_id], 'failed')
		} else if (m.type === 'result') {
			s.streamed = false
			s.partial = ''
			const project = s.project
			if (project && s.turnText)
				projects.record(project, s.turnText).then(
					() => broadcast({ type: 'projects' }),
					(e) => log(`project ${project}: ${e.message}`),
				)
			s.turnText = ''
			toSession(s, { type: 'result', subtype: m.subtype, isError: m.is_error === true })
			setBusy(s, false)
			if (m.usage) {
				s.cache = { type: 'cache', at: Date.now(), ttl: cacheTtl(m.usage) ?? s.cache?.ttl ?? null }
				toSession(s, { ...s.cache, now: Date.now() })
			}
			refreshUsage(s)
			if (s.handoff !== null) finishHandoff(s, m.is_error ? '' : s.handoff.trim())
			else refreshContext(s)
			if (s.restartAfterTurn) {
				s.restartAfterTurn = false
				stopQuery(s)
				toSession(s, state(s))
			}
			release(s)
		}
	}

	/** Moves the clients showing `from` to `to` ; answers the clients moved. */
	function moveViewers(from, to) {
		const moved = []
		for (const v of views) {
			if (v.key !== from.key) continue
			v.key = to.key
			moved.push(v.client)
		}
		if (lastKey === from.key) lastKey = to.key
		return moved
	}

	/** Shows a new empty session to `clients`. */
	function showEmpty(s, clients) {
		const msgs = [{ type: 'reset' }, state(s), activity(s)]
		for (const c of clients) for (const msg of msgs) reply(c, msg)
	}

	/** Opens a new session with the handoff paragraph in its box, unsent, for the clients that showed `s`. */
	function finishHandoff(s, text) {
		s.handoff = null
		if (!text) {
			refreshContext(s)
			return toSession(s, { type: 'error', message: "Le résumé pour la nouvelle session n'a pas pu être écrit." })
		}
		openWith(s, text)
	}

	/**
	 * Opens a new empty session in `s`'s project for the clients that showed
	 * `s`, and puts `text` in their box (`compose`), unsent : nothing is asked
	 * of Claude until the person sends it.
	 */
	function openWith(s, text) {
		const next = fresh(s.project)
		const clients = moveViewers(s, next)
		showEmpty(next, clients)
		for (const c of clients) reply(c, { type: 'compose', text })
		sendStatus()
	}

	/**
	 * Closes session `s` when nobody shows it and it runs no turn (cheap to
	 * restart) ; the last session opened stays, for the next tab.
	 */
	function release(s) {
		if (!s || sessions[s.key] !== s || s.busy || s.key === lastKey || viewed(s)) return
		// A sub-agent or background task still at work lives in the CLI process.
		for (const id in s.rows) if (s.rows[id].state === 'running') return
		stopQuery(s)
		delete sessions[s.key]
		sendStatus()
	}

	async function pump(s, current) {
		try {
			for await (const m of current) onMessage(s, m)
		} catch (e) {
			if (s.q === current) toSession(s, { type: 'error', message: e.message })
		} finally {
			if (s.q === current) {
				s.q = null
				s.input = null
				dropPending(s)
				s.busy = false
				s.since = null
				s.handoff = null
				toSession(s, state(s))
				// Background tasks live in the CLI process : they ended with it.
				clearActivity(s)
				sendStatus()
				release(s)
			}
		}
	}

	function dropPending(s) {
		for (const id in s.pending) {
			s.pending[id].resolve(null)
			delete s.pending[id]
		}
	}

	function start(s) {
		s.input = inputQueue()
		const env = childEnv(getToken(), version)
		const options = {
			cwd,
			env,
			permissionMode: 'bypassPermissions',
			allowDangerouslySkipPermissions: true,
			includePartialMessages: true,
			settingSources: ['user', 'project', 'local'],
			canUseTool: (name, input, extra) => canUseTool(s, name, input, extra),
			stderr: (line) => log(`[claude] ${line.trimEnd()}`),
		}
		if (s.sessionId) options.resume = s.sessionId
		// A project's CLAUDE.md, loaded in addition to /work/.claude/CLAUDE.md and claude/CLAUDE.md.
		if (s.project) {
			options.additionalDirectories = [`${cwd}/projects/${s.project}`]
			env[PROJECT_CLAUDE_MD_ENV] = '1'
		}
		s.turnText = ''
		s.q = query({ prompt: s.input, options })
		pump(s, s.q)
		refreshUsage(s)
	}

	/** Ends session `s`'s query, if any ; its next message starts a new one. */
	function stopQuery(s) {
		if (!s.q) return
		const current = s.q
		s.q = null
		s.input?.close()
		s.input = null
		current.close()
		dropPending(s)
		s.restartAfterTurn = false
		const wasBusy = s.busy
		s.busy = false
		s.since = null
		s.handoff = null
		clearActivity(s)
		if (wasBusy) sendStatus()
	}

	/** Why a turn cannot start in `s` now (French), or '' when it can. */
	function refusal(s) {
		if (!getToken()) return 'no-token'
		if (!s.busy && runningCount() >= MAX_RUNNING) return CAP_MESSAGE
		return ''
	}

	/** The person's message `text` into session `s`. */
	function say(s, text) {
		if (!s.q) start(s)
		s.input.push({ type: 'user', message: { role: 'user', content: text }, parent_tool_use_id: null })
		toSession(s, { type: 'user', text })
		setBusy(s, true)
		// A new turn : what ended during the last one leaves the list.
		let ended = false
		for (const id in s.rows) {
			if (s.rows[id].state === 'running') continue
			delete s.rows[id]
			ended = true
		}
		if (ended) toSession(s, activity(s))
	}

	/** Sends `text` to Claude in `s` without showing it as the person's message. */
	function prompt(client, s, text) {
		if (!getToken()) return reply(client, { type: 'error', message: 'no-token' })
		if (s.busy) return reply(client, { type: 'error', message: 'Attends la fin de la réponse en cours.' })
		const why = refusal(s)
		if (why) return reply(client, { type: 'error', message: why })
		if (!s.q) start(s)
		s.input.push({ type: 'user', message: { role: 'user', content: text }, parent_tool_use_id: null })
		setBusy(s, true)
		return true
	}

	/**
	 * The client's view : { client, key }. A client not attached (the server
	 * itself, tests) acts on the last session opened, and its moves take
	 * every client showing that session along.
	 */
	function viewOf(client) {
		const v = client && views.find((x) => x.client === client)
		if (v) return v
		return { client: null, key: lastKey, server: true }
	}

	/** The session the client shows. */
	function shown(view) {
		return sessions[view.key] || sessions[(view.key = lastKey)] || sessions[(view.key = lastKey = fresh(null).key)]
	}

	/** Puts `view` on session `s` ; answers the clients that now show it and did not before. */
	function show(view, s) {
		const old = shown(view)
		if (old === s) {
			lastKey = s.key
			return view.server ? views.filter((v) => v.key === s.key).map((v) => v.client) : [view.client]
		}
		let moved
		if (view.server) moved = moveViewers(old, s)
		else {
			view.key = s.key
			moved = [view.client]
		}
		lastKey = s.key
		release(old)
		return moved
	}

	const handlers = {
		send(client, { text }) {
			if (typeof text !== 'string' || !text.trim()) return
			const s = shown(viewOf(client))
			const why = refusal(s)
			if (why)
				return reply(
					client,
					why === 'no-token' ? { type: 'error', message: why } : { type: 'error', message: why, text },
				)
			say(s, text)
		},
		/** « Résumer maintenant » : Claude Code's own /compact. */
		compact(client) {
			prompt(client, shown(viewOf(client)), '/compact')
		},
		/** « Nouvelle session » : a handoff paragraph from this session, then a new one. */
		handoff(client) {
			const s = shown(viewOf(client))
			if (!s.sessionId) return
			if (prompt(client, s, HANDOFF_PROMPT)) s.handoff = ''
		},
		/**
		 * « Reprendre avec le récap du studio » : a new session opened with
		 * studioRecap() in its box, unsent ; no turn in this one nor in it.
		 */
		async recap(client) {
			const s = shown(viewOf(client))
			if (!s.sessionId) return
			if (s.busy) return reply(client, { type: 'error', message: 'Attends la fin de la réponse en cours.' })
			const why = refusal(s)
			if (why) return reply(client, { type: 'error', message: why })
			let messages = []
			let info
			try {
				;[messages, info] = await Promise.all([
					getSessionMessages(s.sessionId, { dir: cwd }),
					getSessionInfo(s.sessionId, { dir: cwd }),
				])
			} catch (e) {
				log(`recap ${s.sessionId}: ${e.message}`)
			}
			if (s.busy || shown(viewOf(client)) !== s) return
			openWith(s, studioRecap({ messages, title: info?.customTitle || info?.summary || '', work: cwd }))
			release(s)
		},
		answer(client, { id, answers }) {
			const s = shown(viewOf(client))
			const p = s.pending[id]
			if (!p || p.kind !== 'ask' || !answers || typeof answers !== 'object') return
			delete s.pending[id]
			const clean = {}
			for (const k in answers) clean[k] = String(answers[k])
			toSession(s, { type: 'answered', id })
			sendStatus()
			p.resolve(clean)
		},
		plan(client, { id, approve, feedback }) {
			const s = shown(viewOf(client))
			const p = s.pending[id]
			if (!p || p.kind !== 'plan') return
			delete s.pending[id]
			toSession(s, { type: 'answered', id })
			sendStatus()
			p.resolve({ approve: approve === true, feedback: typeof feedback === 'string' ? feedback : '' })
		},
		async stop(client) {
			const s = shown(viewOf(client))
			if (s.q) await s.q.interrupt().catch((e) => toSession(s, { type: 'error', message: e.message }))
		},
		/** A new session ; `project` : the project it starts in (its folder name), else none. Nothing else stops. */
		new(client, msg) {
			const nom = msg?.project
			const s = fresh(typeof nom === 'string' && NOM_RE.test(nom) ? nom : null)
			showEmpty(s, show(viewOf(client), s))
			sendStatus()
		},
		/** Shows session `id` : its history so far, then its live stream when it runs. Nothing else stops. */
		async resume(client, { sessionId: id }) {
			if (typeof id !== 'string' || !UUID_RE.test(id)) return
			const view = viewOf(client)
			let s = sessions[id]
			if (!s) {
				const project = await projects.projectOf(id).catch(() => null)
				s = sessions[id] || record(id, id, project)
			}
			const clients = show(view, s)
			const messages = []
			try {
				for (const m of await getSessionMessages(id, { dir: cwd })) {
					if (m.parent_tool_use_id || (m.type !== 'user' && m.type !== 'assistant')) continue
					const text = textOf(m.message)
					if (text) messages.push({ role: m.type, text })
				}
			} catch (e) {
				log(`resume ${id}: ${e.message}`)
			}
			const out = [
				{ type: 'history', sessionId: id, messages, streaming: s.busy ? s.partial : '', running: s.busy },
				state(s),
				activity(s),
			]
			if (s.context) out.push(s.context)
			if (s.cache) out.push({ ...s.cache, now: Date.now() })
			for (const c of clients) for (const msg of out) reply(c, msg)
			sendStatus()
			// The gauge from the start : the CLI reads the session's size without a turn.
			if (!s.q && getToken()) {
				start(s)
				refreshContext(s)
			}
		},
	}

	return {
		attach(client) {
			const view = { client, key: lastKey }
			views.push(view)
			const s = shown(view)
			reply(client, state(s))
			if (s.context) reply(client, s.context)
			if (limits) reply(client, limitsMessage())
			if (s.cache) reply(client, { ...s.cache, now: Date.now() })
			reply(client, activity(s))
			reply(client, status())
		},
		detach(client) {
			const i = views.findIndex((v) => v.client === client)
			if (i === -1) return
			const [view] = views.splice(i, 1)
			release(sessions[view.key])
		},
		/** Messages are handled one at a time, in arrival order (resume reads a file). */
		handle(client, msg) {
			const h = handlers[msg?.type]
			if (!h) return Promise.resolve()
			queue = queue.then(() => h(client, msg)).catch((e) => log(`chat: ${e.message}`))
			return queue
		},
		/** True while session `id` runs a turn (the Terminal tab must not resume it then). */
		running(id) {
			return sessions[id]?.busy === true
		},
		/**
		 * Session `id` changed project : its next message restarts `claude`
		 * with the new project's CLAUDE.md (a running answer is not cut : it
		 * restarts when the turn ends).
		 */
		sessionMoved(id, nom) {
			const s = sessions[id]
			if (!s || s.project === nom) return
			s.project = nom
			if (s.busy) s.restartAfterTurn = true
			else stopQuery(s)
			toSession(s, state(s))
		},
		/**
		 * Sessions `ids` are being deleted : answers the ids of those running a
		 * turn (they are kept) ; an idle one shown somewhere gives way to a new
		 * empty session for the clients showing it.
		 */
		forget(ids) {
			const running = []
			let changed = false
			for (const id of ids) {
				const s = sessions[id]
				if (!s) continue
				if (s.busy) {
					running.push(id)
					continue
				}
				stopQuery(s)
				const next = fresh(null)
				showEmpty(next, moveViewers(s, next))
				delete sessions[id]
				release(next)
				changed = true
			}
			if (changed) sendStatus()
			return running
		},
		/** The token changed : idle sessions restart `claude` with it at their next message, running ones once their turn ends. */
		tokenChanged() {
			for (const key in sessions) {
				const s = sessions[key]
				if (s.busy) {
					s.restartAfterTurn = true
					continue
				}
				stopQuery(s)
				toSession(s, state(s))
			}
		},
	}
}
