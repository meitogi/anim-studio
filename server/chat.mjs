// The chat : one Agent SDK query at a time, shared by every open tab.
//
// A query is fed by a streaming input queue, so a message sent mid-turn is
// queued by Claude Code rather than lost ; Stop is `interrupt()`.
// AskUserQuestion and plan approval come through `canUseTool` and wait for
// the page's answer. The token lives only in the child's env.

// Variables a `claude` child may inherit from the server ; nothing else.
const PASS_ENV = [
	'PATH', 'HOME', 'LANG', 'LC_ALL', 'TZ', 'TERM',
	'HTTPS_PROXY', 'HTTP_PROXY', 'NO_PROXY', 'https_proxy', 'http_proxy', 'no_proxy',
	'CLAUDE_CONFIG_DIR', 'DISABLE_AUTOUPDATER', 'DISABLE_TELEMETRY', 'DISABLE_ERROR_REPORTING',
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
				await new Promise(r => (wake = r))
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

/** Asked in the running session by « Nouvelle session » ; its reply opens the next one. */
export const HANDOFF_PROMPT =
	'Écris, en un seul paragraphe et sans rien d\'autre, le passage de relais pour une nouvelle session : ' +
	'ce qui a été fait, quels fichiers de /work comptent, ce qu\'il reste à faire. ' +
	'Il sera le premier message de la nouvelle session.'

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
	const window = (utilization, resetsAt, status) => ({ percent: Math.round(utilization * 100), resetsAt: resetsAt ? resetsAt * 1000 : null, status: status || 'allowed' })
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
		out[key] = { percent: Math.round(utilization), resetsAt: resetsAt ? Date.parse(resetsAt) : null, status: utilization >= 100 ? 'rejected' : 'allowed' }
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

export function createChat({ query, getSessionMessages, getToken, version, cwd = '/work', projects = NO_PROJECTS, log = console.log }) {
	const clients = []
	const pending = {}
	let seq = 0
	let q = null
	let input = null
	let sessionId = null
	// The project (its folder name) the session runs in, or null.
	let project = null
	// The main thread's text of the running turn : its « … prête » lines tag the project.
	let turnText = ''
	// The session changed project during a turn : `claude` restarts once it ends.
	let restartAfterTurn = false
	let busy = false
	let streamed = false
	let queue = Promise.resolve()
	// Last context reading, sent to a tab that opens late.
	let context = null
	// Sub-agents and background tasks, keyed by the tool_use id that launched them.
	let rows = {}
	let taskKeys = {}
	// « Nouvelle session » : the handoff turn's text, collected until its result.
	let handoff = null
	// The account's 5-hour and weekly windows : kept across sessions, in memory only.
	let limits = null
	// True once usage_EXPERIMENTAL…() has answered with the plan's windows.
	let usageAnswered = false
	// This session's last reply, for the cache timer ; ttl in minutes, null when unknown.
	let cache = null

	const send = (client, msg) => client.send(JSON.stringify(msg))
	const broadcast = msg => {
		const text = JSON.stringify(msg)
		for (const c of clients) c.send(text)
	}
	const pendingList = () => {
		const out = []
		for (const id in pending) out.push({ type: pending[id].kind, id, ...pending[id].payload })
		return out
	}
	const state = () => ({ type: 'state', busy, sessionId, project, pending: pendingList() })
	const setBusy = value => {
		if (busy === value) return
		busy = value
		broadcast(state())
	}

	const activity = () => {
		const list = []
		for (const id in rows) list.push(rows[id])
		return { type: 'activity', rows: list }
	}
	const clearActivity = () => {
		rows = {}
		taskKeys = {}
		broadcast(activity())
	}
	function addRow(id, kind, description, subagentType) {
		if (!rows[id]) rows[id] = { id, kind, description: description || '', subagentType: subagentType || null, state: 'running', started: Date.now(), ended: null, lastStep: '' }
		return rows[id]
	}
	function endRow(row, state) {
		if (!row || row.state !== 'running') return
		row.state = state
		row.ended = Date.now()
		broadcast(activity())
	}

	function refreshContext() {
		const current = q
		if (!current) return
		Promise.resolve()
			.then(() => current.getContextUsage({ detail: 'summary' }))
			.then(u => {
				if (q !== current) return
				const max = u.maxTokens
				context = { type: 'context', used: u.totalTokens, max, percent: max ? Math.round((u.totalTokens * 100) / max) : 0 }
				broadcast(context)
			})
			.catch(e => log(`context: ${e.message}`))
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
	function refreshUsage() {
		const current = q
		if (!current?.usage_EXPERIMENTAL_MAY_CHANGE_DO_NOT_RELY_ON_THIS_API_YET) return
		Promise.resolve()
			.then(() => current.usage_EXPERIMENTAL_MAY_CHANGE_DO_NOT_RELY_ON_THIS_API_YET({ skipBehaviors: true }))
			.then(u => {
				const windows = windowsFromUsage(u)
				if (!windows) return
				usageAnswered = true
				mergeLimits(windows)
			})
			.catch(e => log(`usage: ${e.message}`))
	}

	function onTask(m) {
		if (m.ambient || m.skip_transcript) return
		const key = m.tool_use_id || taskKeys[m.task_id] || m.task_id
		if (m.subtype === 'task_started') {
			const row = rows[key] || addRow(key, m.task_type === 'local_agent' ? 'agent' : 'task', m.description, m.subagent_type)
			if (m.subagent_type) row.subagentType = m.subagent_type
			taskKeys[m.task_id] = key
			broadcast(activity())
		} else if (m.subtype === 'task_progress') {
			if (!rows[key] || !m.summary) return
			rows[key].lastStep = m.summary
			broadcast(activity())
		} else if (m.subtype === 'task_notification') {
			endRow(rows[key], m.status === 'completed' ? 'done' : 'failed')
		}
	}

	function ask(kind, payload, signal) {
		const id = String(++seq)
		return new Promise(resolve => {
			pending[id] = { kind, payload, resolve }
			broadcast({ type: kind, id, ...payload })
			signal?.addEventListener('abort', () => {
				if (!pending[id]) return
				delete pending[id]
				broadcast({ type: 'answered', id })
				resolve(null)
			})
		})
	}

	async function canUseTool(toolName, toolInput, { signal }) {
		if (toolName === 'AskUserQuestion') {
			const answers = await ask('ask', { questions: toolInput.questions }, signal)
			if (!answers) return { behavior: 'deny', message: 'The user did not answer.' }
			return { behavior: 'allow', updatedInput: { ...toolInput, answers } }
		}
		if (toolName === 'ExitPlanMode') {
			const reply = await ask('plan', { plan: toolInput.plan ?? '' }, signal)
			if (reply?.approve) return { behavior: 'allow', updatedInput: toolInput }
			return { behavior: 'deny', message: reply?.feedback || 'The user rejected this plan.' }
		}
		// bypassPermissions : the container is the boundary.
		return { behavior: 'allow', updatedInput: toolInput }
	}

	function onMessage(m) {
		if (m.type === 'system' && m.subtype === 'init') {
			sessionId = m.session_id
			if (project) projects.add(project, 'sessions', sessionId).then(() => broadcast({ type: 'projects' }), e => log(`project ${project}: ${e.message}`))
			broadcast(state())
		} else if (m.type === 'system' && m.subtype === 'compact_boundary') {
			const meta = m.compact_metadata
			broadcast({ type: 'compacted', trigger: meta.trigger, preTokens: meta.pre_tokens, postTokens: meta.post_tokens ?? null })
			refreshContext()
		} else if (m.type === 'system' && m.subtype?.startsWith('task_')) {
			onTask(m)
		} else if (m.type === 'rate_limit_event') {
			mergeLimits(windowsFromEvent(m.rate_limit_info))
		} else if (m.type === 'stream_event') {
			if (m.parent_tool_use_id) return
			setBusy(true)
			const e = m.event
			if (e.type === 'content_block_delta' && e.delta?.type === 'text_delta') {
				streamed = true
				broadcast({ type: 'delta', text: e.delta.text })
			}
		} else if (m.type === 'assistant') {
			const blocks = m.message?.content || []
			if (m.parent_tool_use_id) {
				const row = rows[m.parent_tool_use_id]
				const step = stepOf(blocks)
				if (!row || !step) return
				row.lastStep = step
				return broadcast(activity())
			}
			setBusy(true)
			// A message that was not streamed (an API error, say) still shows its text.
			if (!streamed) {
				let text = ''
				for (const b of blocks) if (b.type === 'text') text += b.text
				if (text) broadcast({ type: 'delta', text })
			}
			streamed = false
			broadcast({ type: 'assistant-end', error: m.error || null })
			let launched = false
			for (const b of blocks) {
				if (b.type === 'text') turnText += `${b.text}\n`
				if (b.type === 'text' && handoff !== null) handoff += b.text
				if (b.type !== 'tool_use') continue
				if (b.name !== 'AskUserQuestion' && b.name !== 'ExitPlanMode') {
					broadcast({ type: 'tool', name: b.name, summary: toolSummary(b.name, b.input) })
				}
				if (AGENT_TOOLS[b.name]) addRow(b.id, 'agent', b.input?.description, b.input?.subagent_type)
				else if (b.name === 'Bash' && b.input?.run_in_background) addRow(b.id, 'task', b.input.description || b.input.command)
				else continue
				launched = true
			}
			if (launched) broadcast(activity())
		} else if (m.type === 'user' && !m.parent_tool_use_id && Array.isArray(m.message?.content)) {
			// A launch that failed outright never gets a task_notification.
			for (const b of m.message.content) if (b.type === 'tool_result' && b.is_error) endRow(rows[b.tool_use_id], 'failed')
		} else if (m.type === 'result') {
			streamed = false
			if (project && turnText) projects.record(project, turnText).then(() => broadcast({ type: 'projects' }), e => log(`project ${project}: ${e.message}`))
			turnText = ''
			broadcast({ type: 'result', subtype: m.subtype, isError: m.is_error === true })
			setBusy(false)
			if (m.usage) {
				cache = { type: 'cache', at: Date.now(), ttl: cacheTtl(m.usage) ?? cache?.ttl ?? null }
				broadcast({ ...cache, now: Date.now() })
			}
			refreshUsage()
			if (handoff !== null) finishHandoff(m.is_error ? '' : handoff.trim())
			else refreshContext()
			if (restartAfterTurn) {
				restartAfterTurn = false
				stopQuery()
				broadcast(state())
			}
		}
	}

	/** Opens a new session whose first message is the handoff paragraph. */
	function finishHandoff(text) {
		handoff = null
		if (!text) {
			refreshContext()
			return broadcast({ type: 'error', message: 'Le résumé pour la nouvelle session n\'a pas pu être écrit.' })
		}
		// The next session stays in the same project.
		handlers.new(null, { project })
		handlers.send(null, { text })
	}

	async function pump(current) {
		try {
			for await (const m of current) onMessage(m)
		} catch (e) {
			if (q === current) broadcast({ type: 'error', message: e.message })
		} finally {
			if (q === current) {
				q = null
				input = null
				dropPending()
				busy = false
				handoff = null
				broadcast(state())
				// Background tasks live in the CLI process : they ended with it.
				clearActivity()
			}
		}
	}

	function dropPending() {
		for (const id in pending) {
			pending[id].resolve(null)
			delete pending[id]
		}
	}

	function start() {
		input = inputQueue()
		const env = childEnv(getToken(), version)
		const options = {
			cwd,
			env,
			permissionMode: 'bypassPermissions',
			allowDangerouslySkipPermissions: true,
			includePartialMessages: true,
			settingSources: ['user', 'project', 'local'],
			canUseTool,
			stderr: line => log(`[claude] ${line.trimEnd()}`),
		}
		if (sessionId) options.resume = sessionId
		// A project's CLAUDE.md, loaded in addition to /work/.claude/CLAUDE.md and claude/CLAUDE.md.
		if (project) {
			options.additionalDirectories = [`${cwd}/projects/${project}`]
			env[PROJECT_CLAUDE_MD_ENV] = '1'
		}
		turnText = ''
		q = query({ prompt: input, options })
		pump(q)
		refreshUsage()
	}

	/** Ends the running query, if any ; the next message starts a new one. */
	function stopQuery() {
		if (!q) return
		const current = q
		q = null
		input?.close()
		input = null
		current.close()
		dropPending()
		restartAfterTurn = false
		busy = false
		handoff = null
		clearActivity()
	}

	/** Sends `text` to Claude without showing it as the person's message. */
	function prompt(client, text) {
		if (!getToken()) return send(client, { type: 'error', message: 'no-token' })
		if (busy) return send(client, { type: 'error', message: 'Attends la fin de la réponse en cours.' })
		if (!q) start()
		input.push({ type: 'user', message: { role: 'user', content: text }, parent_tool_use_id: null })
		setBusy(true)
		return true
	}

	const handlers = {
		send(client, { text }) {
			if (typeof text !== 'string' || !text.trim()) return
			if (!getToken()) return send(client, { type: 'error', message: 'no-token' })
			if (!q) start()
			input.push({ type: 'user', message: { role: 'user', content: text }, parent_tool_use_id: null })
			broadcast({ type: 'user', text })
			setBusy(true)
			// A new turn : what ended during the last one leaves the list.
			let ended = false
			for (const id in rows) {
				if (rows[id].state === 'running') continue
				delete rows[id]
				ended = true
			}
			if (ended) broadcast(activity())
		},
		/** « Résumer maintenant » : Claude Code's own /compact. */
		compact(client) {
			prompt(client, '/compact')
		},
		/** « Nouvelle session » : a handoff paragraph from this session, then a new one. */
		handoff(client) {
			if (!sessionId) return
			if (prompt(client, HANDOFF_PROMPT)) handoff = ''
		},
		answer(client, { id, answers }) {
			const p = pending[id]
			if (!p || p.kind !== 'ask' || !answers || typeof answers !== 'object') return
			delete pending[id]
			const clean = {}
			for (const k in answers) clean[k] = String(answers[k])
			broadcast({ type: 'answered', id })
			p.resolve(clean)
		},
		plan(client, { id, approve, feedback }) {
			const p = pending[id]
			if (!p || p.kind !== 'plan') return
			delete pending[id]
			broadcast({ type: 'answered', id })
			p.resolve({ approve: approve === true, feedback: typeof feedback === 'string' ? feedback : '' })
		},
		async stop() {
			if (q) await q.interrupt().catch(e => broadcast({ type: 'error', message: e.message }))
		},
		/** A new session ; `project` : the project it starts in (its folder name), else none. */
		new(client, msg) {
			const nom = msg?.project
			stopQuery()
			project = typeof nom === 'string' && NOM_RE.test(nom) ? nom : null
			sessionId = null
			context = null
			cache = null
			broadcast({ type: 'reset' })
			broadcast(state())
		},
		async resume(client, { sessionId: id }) {
			if (typeof id !== 'string' || !UUID_RE.test(id)) return
			stopQuery()
			sessionId = id
			project = await projects.projectOf(id).catch(() => null)
			cache = null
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
			broadcast({ type: 'history', sessionId: id, messages })
			broadcast(state())
			// The gauge from the start : the CLI reads the session's size without a turn.
			context = null
			if (getToken()) {
				start()
				refreshContext()
			}
		},
	}

	return {
		attach(client) {
			clients.push(client)
			send(client, state())
			if (context) send(client, context)
			if (limits) send(client, limitsMessage())
			if (cache) send(client, { ...cache, now: Date.now() })
			send(client, activity())
		},
		detach(client) {
			const i = clients.indexOf(client)
			if (i !== -1) clients.splice(i, 1)
		},
		/** Messages are handled one at a time, in arrival order (resume reads a file). */
		handle(client, msg) {
			const h = handlers[msg?.type]
			if (!h) return Promise.resolve()
			queue = queue.then(() => h(client, msg)).catch(e => log(`chat: ${e.message}`))
			return queue
		},
		/**
		 * Session `id` changed project : when it is the open one, the next
		 * message restarts `claude` with the new project's CLAUDE.md (a running
		 * answer is not cut : it restarts when the turn ends).
		 */
		sessionMoved(id, nom) {
			if (id !== sessionId || project === nom) return
			project = nom
			if (busy) restartAfterTurn = true
			else stopQuery()
			broadcast(state())
		},
		/**
		 * Sessions `ids` are being deleted : answers the open one's id when it
		 * runs a turn (it is kept), else null ; the open idle one gives way to
		 * a new empty session.
		 */
		forget(ids) {
			if (!sessionId || !ids.includes(sessionId)) return null
			if (busy) return sessionId
			handlers.new(null, {})
			return null
		},
		/** The token changed : the next message restarts `claude` with it, same session. */
		tokenChanged() {
			stopQuery()
			broadcast(state())
		},
	}
}
