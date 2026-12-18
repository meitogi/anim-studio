// Tiny chat client for the integration checks : node test/ws-client.mjs
// Sends JSON lines from argv as messages, prints every server message.
// Usage : node test/ws-client.mjs '{"type":"send","text":"hello"}' [...]
// Env : URL (default http://localhost:26300), WAIT_MS (default 8000).
import WebSocket from 'ws'

const base = process.env.URL || 'http://localhost:26300'
const ws = new WebSocket(`${base.replace(/^http/, 'ws')}/ws`, { origin: base })
ws.on('open', () => {
	for (const a of process.argv.slice(2)) ws.send(a)
})
ws.on('message', (d) => console.log(String(d)))
ws.on('error', (e) => console.log(`error ${e.message}`))
ws.on('unexpected-response', (req, res) => console.log(`refused ${res.statusCode}`))
setTimeout(() => process.exit(0), Number(process.env.WAIT_MS || 8000))
