# anim-studio

Claude Code in an isolated container, driven from a local web page, to
create 2D/3D animations that illustrate a video. Personal use, with your own
Claude Code token (`claude setup-token`).

_The full README (install in three PowerShell commands, security, limits)
comes with the first published image._

## Development

```
mkdir -p work
docker compose -p anim-studio up -d --build
```

The page is on http://localhost:26300, the Network page on
http://localhost:26302 (« Sites autorisés ») and the animation preview on
http://localhost:26301.
`ANIM_STUDIO_PORTS=27000-27002` moves the three ports together.

`./work` must exist before the first `up` : otherwise Docker creates it as
root and the app (uid 1000) cannot write in it.

### Docker in a sidecar (docker-in-docker)

When the Docker daemon is another machine or container (`DOCKER_HOST=tcp://…`),
the published ports live there, not on your localhost. Forward them :

```
node scripts/dev-forward.mjs
```

It listens on localhost:26300-26302 and carries each connection to the same
port on the Docker host through `docker exec -i <helper>` — a small Node
helper container on the Docker host's network that pipes one connection and
closes it when either side does — so it needs nothing but the Docker API. Bytes pass through untouched : the page still sees
`Origin: http://localhost:26300`. Ctrl-C (or SIGTERM) also removes the
helper.

### Tests

```
npm test
```

Unit and in-process integration tests (gateway, Origin checks, token
handling, chat relay with an SDK double). For the chat end to end without a
real token, `test/compose.mock.yaml` points Claude Code at a scripted mock of
the Messages API :

```
docker compose -p anim-studio -f compose.yaml -f test/compose.mock.yaml up -d
node test/ws-client.mjs '{"type":"send","text":"ASK"}'
docker compose -p anim-studio up -d --remove-orphans     # back to the real API
```

The mock understands `ASK` (an AskUserQuestion), `ENV` (a Bash call that
dumps the environment, `/proc/*/environ` and `ls /`), `RUN: <command>`,
`SLOW` (a long stream, to try Stop) ; anything else gets a short reply.
