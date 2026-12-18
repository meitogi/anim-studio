// A scripted stand-in for the Anthropic Messages API, for tests that cannot
// use a real token. Claude Code reaches it through ANTHROPIC_BASE_URL (see
// test/compose.mock.yaml). The last user text picks the script :
//   ASK  → an AskUserQuestion tool call ; the answer is echoed back as text
//   ENV  → a Bash tool call running env, /proc/*/environ and ls / ; its
//          output is echoed back as text and logged here
//   SLOW → a long, slow stream (to test Stop) ; SLOW-<tag> : words « <tag>-motN »
//   MARKS? → replies with the MARK-… words found anywhere in the request
//          (system prompt, CLAUDE.md reminders, messages) : which CLAUDE.md
//          files Claude Code sent, and whether /work/.claude/CLAUDE.md (the
//          template's « # anim-studio — your workspace ») was in it
//   a request holding « termine chacune de tes réponses par le mot X » (a
//          project's CLAUDE.md, suites/live-projects.mjs) → the plain reply
//          ends with X, as a model following that rule would
//   PRETE → a reply ending with an « Animation prête » line (MOCK_ANIM, else
//          nitrites-s01-titre)
//   PACK <name> → a Bash tool call installing that pack, as the guide says
//          (MOCK_PACK_CMD, else node /opt/anim-studio/runtime/anim-pack.mjs) ;
//          the command's output is echoed back as text
//   else → a short streamed reply
// Every request is logged (method, path, whether a bearer was present, and
// every tool_result in full) so a test can grep for a leaked token.

import http from 'node:http'

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let n = 0

function lastUser(body) {
	// Claude Code may append a role:"system" note after the user turn.
	const msgs = (body.messages || []).filter((m) => m.role !== 'system')
	const last = msgs[msgs.length - 1]
	if (!last || last.role !== 'user') return { text: '', toolResult: null }
	if (typeof last.content === 'string') return { text: last.content, said: last.content, toolResult: null }
	let text = ''
	let said = ''
	let toolResult = null
	for (const b of last.content) {
		if (b.type === 'text') {
			text += b.text
			// Claude Code may prepend <system-reminder> blocks : the user's words are the last block.
			said = b.text
		}
		if (b.type === 'tool_result') {
			const c = typeof b.content === 'string' ? b.content : (b.content || []).map((x) => x.text || '').join('')
			toolResult = { id: b.tool_use_id, content: c }
		}
	}
	return { text, said, toolResult }
}

/** The distinct MARK-… words of a raw request body, sorted. */
const marksIn = (raw) => [...new Set(raw.match(/MARK-[A-Z0-9-]+/g) || [])].sort()
const hasWorkGuide = (raw) => /anim-studio (—|\\u2014) your workspace/.test(raw)

function plan(body, raw = '') {
	const { text, said, toolResult } = lastUser(body)
	if (toolResult) {
		console.log(JSON.stringify({ event: 'tool_result', id: toolResult.id, content: toolResult.content }))
		if (toolResult.id.startsWith('toolu_ask')) return { text: `Réponse reçue : ${toolResult.content}` }
		if (toolResult.id.startsWith('toolu_env')) return { text: `Sortie de la commande :\n${toolResult.content}` }
		if (toolResult.id.startsWith('toolu_pack')) return { text: `Pack : ${toolResult.content}` }
		return { text: 'ok' }
	}
	if (/\bASK\b/.test(text)) {
		return {
			tool: {
				id: `toolu_ask_${++n}`,
				name: 'AskUserQuestion',
				input: {
					questions: [
						{
							question: 'Quel fond pour cette animation ?',
							header: 'Fond',
							multiSelect: false,
							options: [
								{ label: 'Transparent (Recommandé)', description: "Pour poser l'animation en calque sur la vidéo." },
								{ label: 'Noir', description: 'Plein écran, fond noir.' },
							],
						},
					],
				},
			},
		}
	}
	if (/\bENV\b/.test(text)) {
		return {
			tool: {
				id: `toolu_env_${++n}`,
				name: 'Bash',
				input: {
					command:
						"echo ENV-START; env | sort; echo PROC-START; for f in /proc/[0-9]*/environ; do tr '\\0' '\\n' < $f 2>/dev/null; done | grep -i -c 'oauth' ; echo LS-START; ls /",
					description: 'Inspect the environment',
				},
			},
		}
	}
	if (/\bMARKS\?/.test(said || text)) {
		const marks = marksIn(raw).filter((m) => !(said || text).includes(m))
		return {
			text: `Marqueurs vus : ${marks.join(', ') || 'aucun'} ; /work/.claude/CLAUDE.md : ${hasWorkGuide(raw) ? 'oui' : 'non'}`,
		}
	}
	if (/\bPRETE\b/.test(said || text))
		return {
			text: `C'est fait.\nAnimation prête : [Mock](/animations/${process.env.MOCK_ANIM || 'nitrites-s01-titre'}/)`,
		}
	const pack = /\bPACK ([a-z0-9-]+)/.exec(said || text)
	if (pack) {
		const cmd = process.env.MOCK_PACK_CMD || 'node /opt/anim-studio/runtime/anim-pack.mjs'
		return {
			tool: {
				id: `toolu_pack_${++n}`,
				name: 'Bash',
				input: { command: `${cmd} add ${pack[1]}`, description: `Install the ${pack[1]} pack` },
			},
		}
	}
	const run = /\bRUN: (.+)$/s.exec(text)
	if (run)
		return { tool: { id: `toolu_env_${++n}`, name: 'Bash', input: { command: run[1], description: 'Run a command' } } }
	if (/\bSLOW\b/.test(text)) {
		// SLOW-<tag> : each word carries the tag, to tell two streams apart.
		const tag = /\bSLOW-(\w+)/.exec(text)?.[1]
		return { text: Array.from({ length: 120 }, (_, i) => `${tag ? `${tag}-` : ''}mot${i} `).join(''), delay: 250 }
	}
	const rule = /termine chacune de tes réponses par le mot (\p{L}+)/u.exec(raw)
	return { text: `Bonjour ! Réponse simulée à : ${said.slice(0, 80)}${rule ? ` ${rule[1]}` : ''}` }
}

function sse(res, event, data) {
	res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
}

async function stream(res, p) {
	res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' })
	const id = `msg_mock_${++n}`
	sse(res, 'message_start', {
		type: 'message_start',
		message: {
			id,
			type: 'message',
			role: 'assistant',
			model: 'claude-mock',
			content: [],
			stop_reason: null,
			stop_sequence: null,
			usage: { input_tokens: 10, output_tokens: 1 },
		},
	})
	if (p.tool) {
		sse(res, 'content_block_start', {
			type: 'content_block_start',
			index: 0,
			content_block: { type: 'tool_use', id: p.tool.id, name: p.tool.name, input: {} },
		})
		sse(res, 'content_block_delta', {
			type: 'content_block_delta',
			index: 0,
			delta: { type: 'input_json_delta', partial_json: JSON.stringify(p.tool.input) },
		})
		sse(res, 'content_block_stop', { type: 'content_block_stop', index: 0 })
		sse(res, 'message_delta', {
			type: 'message_delta',
			delta: { stop_reason: 'tool_use', stop_sequence: null },
			usage: { output_tokens: 20 },
		})
	} else {
		sse(res, 'content_block_start', {
			type: 'content_block_start',
			index: 0,
			content_block: { type: 'text', text: '' },
		})
		const words = p.text.match(/\S+\s*|\s+/g) || ['']
		for (const w of words) {
			if (res.destroyed) return
			sse(res, 'content_block_delta', { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: w } })
			await sleep(p.delay ?? 40)
		}
		sse(res, 'content_block_stop', { type: 'content_block_stop', index: 0 })
		sse(res, 'message_delta', {
			type: 'message_delta',
			delta: { stop_reason: 'end_turn', stop_sequence: null },
			usage: { output_tokens: words.length },
		})
	}
	sse(res, 'message_stop', { type: 'message_stop' })
	res.end()
}

http
	.createServer((req, res) => {
		let raw = ''
		req.on('data', (c) => (raw += c))
		req.on('end', async () => {
			const auth = req.headers.authorization || ''
			const key = req.headers['x-api-key'] || ''
			console.log(
				JSON.stringify({
					event: 'request',
					method: req.method,
					path: req.url,
					bearer: auth.startsWith('Bearer '),
					bearerTail: auth.slice(-6),
					apiKey: Boolean(key),
				}),
			)
			const path = req.url.split('?')[0]
			if (req.method === 'POST' && path === '/v1/messages') {
				let body = {}
				try {
					body = JSON.parse(raw)
				} catch {}
				console.log(JSON.stringify({ event: 'marks', marks: marksIn(raw), workGuide: hasWorkGuide(raw) }))
				const p = plan(body, raw)
				if (body.stream) return stream(res, p)
				res.writeHead(200, { 'content-type': 'application/json' })
				const content = p.tool ? [{ type: 'tool_use', ...p.tool }] : [{ type: 'text', text: p.text }]
				return res.end(
					JSON.stringify({
						id: `msg_mock_${++n}`,
						type: 'message',
						role: 'assistant',
						model: 'claude-mock',
						content,
						stop_reason: p.tool ? 'tool_use' : 'end_turn',
						stop_sequence: null,
						usage: { input_tokens: 10, output_tokens: 10 },
					}),
				)
			}
			if (path === '/v1/messages/count_tokens') {
				res.writeHead(200, { 'content-type': 'application/json' })
				return res.end('{"input_tokens":10}')
			}
			res.writeHead(404, { 'content-type': 'application/json' })
			res.end('{"type":"error","error":{"type":"not_found_error","message":"mock"}}')
		})
	})
	.listen(Number(process.env.MOCK_PORT ?? 8080), function () {
		console.log(`mock API on :${this.address().port}`)
	})
