#!/usr/bin/env node
// Dev only : reach the stack from this machine's localhost when Docker runs
// in a sidecar daemon (docker-in-docker) whose published ports this machine
// cannot open directly — only the Docker API port is reachable.
//
// Each connection to localhost:26300-26302 here becomes a `docker exec -i
// <helper> node -e <pipe> <port>` : the helper is a node container on the
// Docker host's own network, so it reaches the ports compose published on
// 127.0.0.1 there. Not busybox nc : it ignores the server closing an idle
// keep-alive connection (it only exits when its stdin closes), so the browser
// kept reusing a dead socket and its next request hung forever. Bytes pass
// through untouched, so the browser still talks to http://localhost:26300 and the Origin/Host checks see exactly what they
// would in production.
//
//   docker compose -p anim-studio up -d
//   node scripts/dev-forward.mjs        # Ctrl-C (or SIGTERM) also removes the helper
//
// Env : FORWARD_PORTS (default 26300-26302). Zero dependencies ; needs the
// docker CLI and its DOCKER_HOST.

import net from 'node:net'
import { spawn, spawnSync } from 'node:child_process'

const HELPER = 'anim-studio-devfwd'
const [first, last] = (process.env.FORWARD_PORTS || '26300-26302').split('-').map(Number)

const IMAGE = 'node:26-slim'
// Ends as soon as either side ends : server close → stdout ends → we exit.
const PIPE =
	"const s=require('net').connect(+process.argv[1],'127.0.0.1');" +
	'process.stdin.pipe(s);s.pipe(process.stdout);' +
	"s.on('close',()=>process.exit(0));s.on('error',()=>process.exit(1))"

const running = spawnSync('docker', ['inspect', '-f', '{{.State.Running}} {{.Config.Image}}', HELPER], {
	encoding: 'utf8',
})
if (running.stdout.trim() !== `true ${IMAGE}`) {
	spawnSync('docker', ['rm', '-f', HELPER], { stdio: 'ignore' })
	const run = spawnSync(
		'docker',
		['run', '-d', '--rm', '--name', HELPER, '--network', 'host', IMAGE, 'sleep', 'infinity'],
		{ stdio: ['ignore', 'ignore', 'inherit'] },
	)
	if (run.status !== 0) {
		console.error(`could not start the ${HELPER} helper container`)
		process.exit(1)
	}
}

for (let port = first; port <= (last || first); port++) {
	net
		.createServer((client) => {
			const tunnel = spawn('docker', ['exec', '-i', HELPER, 'node', '-e', PIPE, String(port)], {
				stdio: ['pipe', 'pipe', 'ignore'],
			})
			client.pipe(tunnel.stdin)
			tunnel.stdout.pipe(client)
			client.on('error', () => tunnel.kill())
			client.on('close', () => tunnel.kill())
			tunnel.stdin.on('error', () => {})
			tunnel.on('close', () => client.end())
		})
		.on('error', (e) => {
			console.error(`localhost:${port} : ${e.message}`)
			process.exit(1)
		})
		.listen(port, '127.0.0.1', () =>
			console.log(`localhost:${port} → ${HELPER} → 127.0.0.1:${port} on the Docker host`),
		)
}

const quit = () => {
	spawnSync('docker', ['rm', '-f', HELPER], { stdio: 'ignore' })
	process.exit(0)
}
process.on('SIGINT', quit)
process.on('SIGTERM', quit)
