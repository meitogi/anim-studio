> Français : [WHERE.fr.md](WHERE.fr.md)

# Where things are

The map of the repository for someone who changes it : one line per folder, then
« to change X, open Y ». The user manual is the [README](../README.md) ; the pieces
and why they were chosen are in [STACK.md](STACK.md).

## The folders

| Folder | What it holds |
|---|---|
| `server/` | The studio's server, in the `app` container : the page, its `/api`, the chat WebSocket. One file per subject (`chat.mjs`, `files.mjs`…) ; `server.mjs` is the entry and the routes. |
| `web/` | The page, no framework and no build : `index.html`, one `.js` (and its `.css`) per view. `app.js` is the entry. |
| `runtime/` | What an animation or a page of `work/` imports (`/anim-runtime.js`, `/pages-runtime.js`), and `check.mjs`, which Claude runs before saying « Animation prête ». |
| `gateway/` | The second container : the only way out to the internet (an allowlist) and the « Sites autorisés » page. No npm dependency. |
| `template/` | What a fresh `work/` receives : Claude's guide and skills (`.claude/`), the sample animation and page, the examples (`examples/`), the animation toolkit's package list (`toolkit/`). |
| `test/` | The tests (`node:test`), the mock of the Messages API (`mock-api/`), fixtures. See [TESTING.md](TESTING.md). |
| `scripts/` | Tools run by hand : `dev-forward.mjs`, `clean-transcript.mjs`, `feature-map.mjs`. Not in the image. |
| `tools/gate/` | The rule kit : format, style and scoped tests, run by `npm run gate` and the pre-commit hook. Its rules : [dev/rules/](dev/rules/comments.md). |
| `docs/` | This page, [TESTING.md](TESTING.md), [STACK.md](STACK.md), the formats ([PLAN-FORMAT.md](PLAN-FORMAT.md), [SECCOMP.md](SECCOMP.md)), the example prompts, `diagrams/`, `images/`. |
| `docs/features/` | The studio by feature : [the list](features/README.md), [the words of the screens](features/GLOSSARY.md), one folder per feature. |
| `docs/atlas/` | The atlas : every feature on the studio's screen, its page on a click ([below](#by-feature)). |
| the root | `Dockerfile` (the app image), `compose.yaml` (build locally), `compose.release.yaml` + `install.sh` / `install.ps1` (what a user runs), `seccomp.json`, `package.json` (the one version number), `.github/workflows/image.yml` (the images, on a tag). |

Two folders exist only on a machine that runs the studio, both git-ignored : `work/`
and `claude/` ([below](#the-two-folders-at-run-time)).

## By feature

[features/README.md](features/README.md) lists the features as the user sees them,
with the files each one owns and the tests that name them. Everything about a
feature is found from its name :

```
docs/features/<feature>/README.md          what it is : simple, how it fits, technical
docs/features/<feature>/schema.excalidraw  its schema (and schema.png, its export)
docs/features/<feature>/DATA.md            what it stores, and where
test/<feature>/*.test.mjs                  its tests, run alone : node --test test/<feature>/
```

The source stays where it is (`server/`, `web/`…) : each of those folders is a layer
of the image. A new file goes in [features.json](features/features.json), under its
feature or under « shared » ; `node scripts/feature-map.mjs --check` (run by
`npm test`) fails while a file is in none.

**The atlas** shows the same pages drawn on the studio's screen : each feature where
it lives, its short text on hover, its three levels on a click. From the app's folder,
`wtf docs atlas` (or `node scripts/atlas.mjs`) serves it on http://localhost:26304/ ;
`node scripts/atlas.mjs --build` writes `docs/atlas/dist/atlas.html`, one file that
opens without a server. A feature's place is its `zone`, `icon` and `label` in
features.json ; a feature with no page shows « à écrire », and `npm test` fails.

## To change X, open Y

| To change… | Open | Feature |
|---|---|---|
| a site Claude may reach from a fresh install | `gateway/allowlist.txt` (one host per line, with its reason) | [network](features/README.md#network) |
| the number of sessions working at once | `MAX_RUNNING` in `server/chat.mjs` | [chat](features/README.md#chat) |
| the level at which « Conversation trop longue » shows | `WARN_AT` in `web/activity.js` | [session-gate](features/README.md#session-gate) |
| what Claude is told about making an animation | `template/.claude/CLAUDE.md` and `template/.claude/skills/` ; an install keeps the copies it edited (`bootstrapWork` in `server/server.mjs`) | [skills](features/README.md#skills) |
| a keyboard shortcut, or add one | `SHORTCUTS` in `web/shortcuts.js` | [layout](features/README.md#layout) |
| an export format, frame rate or blur level | the `<select>`s of `web/index.html`, then `web/export.js` (encoding) and `web/blur.js` | [export](features/README.md#export) |
| what a `PLAN.md` may contain | `server/plans.mjs`, [PLAN-FORMAT.md](PLAN-FORMAT.md) and `template/.claude/skills/planifier-video/SKILL.md`, together | [plans](features/README.md#plans) |
| a command shown in Aide and in the READMEs | `COMMANDS` / `UNIX_COMMANDS` in `web/version.js` ; both READMEs must carry the same text (`test/version/readme.test.mjs`) | [version](features/README.md#version) |
| which files Fichiers hides or refuses to delete | `server/files.mjs` (`STUBS` ; `deleteRefusal`, `claudeDeleteRefusal`) | [files](features/README.md#files) |
| what a page made by Claude may do in the studio | `server/page-guard.mjs` (refusals) and `web/page-bridge.js` (the calls offered) | [pages](features/README.md#pages) |
| a library of the animation toolkit | `template/toolkit/package.json` (pinned), its note in `NOTES` of `web/help.js`, the table of [STACK.md](STACK.md#animation-toolkit) | shared |
| a route of `/api` | the `if (path === …)` chain of `server/server.mjs`, then the subject's own file | shared |

## Run it from the source

```
mkdir -p work claude
echo ANIM_STUDIO_PORTS=26300-26302 > .env
docker compose -p anim-studio up -d --build
```

The `.env` line (git-ignored) keeps the dev stack on 26300-26302, apart from an
installed studio on 24300-24302 : the page on http://localhost:26300, the
animation preview on 26301, « Sites autorisés » on 26302.
`ANIM_STUDIO_PORTS=27000-27002` moves the three together. `./work` and `./claude`
must exist before the first `up` : otherwise Docker creates them as root and the
app (uid 1000) cannot write in them.

### The two folders at run time

- `work/` (`/work`) : the person's things only — `animations/`, `videos/`,
  `pages/`, `projects/`, `exports/`, `uploads/`, `reference/` — and Claude's
  working directory. `work/.claude/` holds the studio's guide (`CLAUDE.md`, loaded
  by Claude Code as project memory) and the skills. Claude Code's command sandbox
  leaves empty `package-lock.json`, `yarn.lock`, `pnpm-lock.yaml`, `bunfig.toml`,
  `.npmrc`, `.env*` and `node_modules/.bin` at its top at every session (the page
  hides them) ; `package.json` is a small one the server writes, since Node and
  Vite refuse an empty one.
- `claude/` (`/home/node/.claude`, `CLAUDE_CONFIG_DIR`) : Claude's home — history
  (`projects/-work/*.jsonl`), auto-memory (`memory/`, the managed setting
  `autoMemoryDirectory`), the person's own `CLAUDE.md` (a template is written when
  absent), settings. Claude may write only `memory/` there (exact-path denies in
  the Dockerfile's managed settings) ; its commands cannot write anywhere in it.
  The page shows it as Fichiers › « Claude ».

Outside both, in the image : the toolkit in `/node_modules` (an ancestor of every
`/work` folder, so bare imports resolve without a copy), and the runtimes in
`/opt/anim-studio/runtime/`, served by the preview at `/anim-runtime.js` and
`/pages-runtime.js`.

An install from before the two folders : at start, the server removes from `work/`
the plumbing earlier images put there (guide, lockfile, runtimes, `node_modules`
copy) when it is exactly what they wrote, and logs what it removed or left ;
Claude's old named volume `claude-home` is mounted read-only and copied into
`claude/` once, when `claude/projects` is absent.

### Docker in a sidecar (docker-in-docker)

When the Docker daemon is another machine or container (`DOCKER_HOST=tcp://…`),
the published ports live there, not on your localhost. Forward them :

```
node scripts/dev-forward.mjs
```

It listens on localhost:26300-26302 and carries each connection to the same port
on the Docker host through `docker exec -i <helper>` — a small Node helper
container on the Docker host's network that pipes one connection and closes it
when either side does — so it needs nothing but the Docker API. Bytes pass through
untouched : the page still sees `Origin: http://localhost:26300`. Ctrl-C (or
SIGTERM) also removes the helper.
