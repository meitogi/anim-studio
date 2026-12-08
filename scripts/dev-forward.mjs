#!/usr/bin/env node
// Dev only : reach the stack from this machine's localhost when Docker runs
// in a sidecar daemon (docker-in-docker) whose published ports this machine
// cannot open directly — only the Docker API port is reachable.
//
// Each connection to localhost:26300-26302 here becomes a `docker exec -i
// <helper> nc 127.0.0.1 <port>` : the helper is a busybox container on the
// Docker host's own network, so it reaches the ports compose published on
// 127.0.0.1 there. Bytes pass through untouched, so the browser still talks
// to http://localhost:26300 and the Origin/Host checks see exactly what they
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

const running = spawnSync('docker', ['inspect', '-f', '{{.State.Running}}', HELPER], { encoding: 'utf8' })
if (running.stdout.trim() !== 'true') {
	spawnSync('docker', ['rm', '-f', HELPER], { stdio: 'ignore' })
	const run = spawnSync(
		'docker',
		['run', '-d', '--rm', '--name', HELPER, '--network', 'host', 'busybox:1.37', 'sleep', 'infinity'],
		{ stdio: ['ignore', 'ignore', 'inherit'] },
	)
	if (run.status !== 0) {
		console.error(`could not start the ${HELPER} helper container`)
		process.exit(1)
	}
}

for (let port = first; port <= (last || first); port++) {
	net
		.createServer(client => {
			const tunnel = spawn('docker', ['exec', '-i', HELPER, 'nc', '127.0.0.1', String(port)], {
				stdio: ['pipe', 'pipe', 'ignore'],
			})
			client.pipe(tunnel.stdin)
			tunnel.stdout.pipe(client)
			client.on('error', () => tunnel.kill())
			client.on('close', () => tunnel.kill())
			tunnel.stdin.on('error', () => {})
			tunnel.on('exit', () => client.destroy())
		})
		.on('error', e => {
			console.error(`localhost:${port} : ${e.message}`)
			process.exit(1)
		})
		.listen(port, '127.0.0.1', () => console.log(`localhost:${port} → ${HELPER} → 127.0.0.1:${port} on the Docker host`))
}

const quit = () => {
	spawnSync('docker', ['rm', '-f', HELPER], { stdio: 'ignore' })
	process.exit(0)
}
process.on('SIGINT', quit)
process.on('SIGTERM', quit)
