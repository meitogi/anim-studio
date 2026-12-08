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

/** Text of a stored message, for the history shown on resume. */
function textOf(message) {
	const content = message?.content
	if (typeof content === 'string') return content
	if (!Array.isArray(content)) return ''
	let text = ''
	for (const block of content) if (block.type === 'text') text += block.text
	return text
}

export function createChat({ query, getSessionMessages, getToken, version, cwd = '/work', log = console.log }) {
	const clients = []
	const pending = {}
	let seq = 0
	let q = null
	let input = null
	let sessionId = null
	let busy = false
	let streamed = false
	let queue = Promise.resolve()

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
	const state = () => ({ type: 'state', busy, sessionId, pending: pendingList() })
	const setBusy = value => {
		if (busy === value) return
		busy = value
		broadcast(state())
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
			broadcast(state())
		} else if (m.type === 'stream_event') {
			if (m.parent_tool_use_id) return
			setBusy(true)
			const e = m.event
			if (e.type === 'content_block_delta' && e.delta?.type === 'text_delta') {
				streamed = true
				broadcast({ type: 'delta', text: e.delta.text })
			}
		} else if (m.type === 'assistant') {
			if (m.parent_tool_use_id) return
			setBusy(true)
			const blocks = m.message?.content || []
			// A message that was not streamed (an API error, say) still shows its text.
			if (!streamed) {
				let text = ''
				for (const b of blocks) if (b.type === 'text') text += b.text
				if (text) broadcast({ type: 'delta', text })
			}
			streamed = false
			broadcast({ type: 'assistant-end', error: m.error || null })
			for (const b of blocks) {
				if (b.type === 'tool_use' && b.name !== 'AskUserQuestion' && b.name !== 'ExitPlanMode') {
					broadcast({ type: 'tool', name: b.name, summary: toolSummary(b.name, b.input) })
				}
			}
		} else if (m.type === 'result') {
			streamed = false
			broadcast({ type: 'result', subtype: m.subtype, isError: m.is_error === true })
			setBusy(false)
		}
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
				broadcast(state())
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
		const options = {
			cwd,
			env: childEnv(getToken(), version),
			permissionMode: 'bypassPermissions',
			allowDangerouslySkipPermissions: true,
			includePartialMessages: true,
			settingSources: ['user', 'project', 'local'],
			canUseTool,
			stderr: line => log(`[claude] ${line.trimEnd()}`),
		}
		if (sessionId) options.resume = sessionId
		q = query({ prompt: input, options })
		pump(q)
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
		busy = false
	}

	const handlers = {
		send(client, { text }) {
			if (typeof text !== 'string' || !text.trim()) return
			if (!getToken()) return send(client, { type: 'error', message: 'no-token' })
			if (!q) start()
			input.push({ type: 'user', message: { role: 'user', content: text }, parent_tool_use_id: null })
			broadcast({ type: 'user', text })
			setBusy(true)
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
		new() {
			stopQuery()
			sessionId = null
			broadcast({ type: 'reset' })
			broadcast(state())
		},
		async resume(client, { sessionId: id }) {
			if (typeof id !== 'string' || !UUID_RE.test(id)) return
			stopQuery()
			sessionId = id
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
		},
	}

	return {
		attach(client) {
			clients.push(client)
			send(client, state())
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
		/** The token changed : the next message restarts `claude` with it, same session. */
		tokenChanged() {
			stopQuery()
			broadcast(state())
		},
	}
}
