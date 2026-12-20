# CLAUDE.md — anim-studio

Claude Code in an isolated container (app + gateway), driven from a local web page, to make 2D/3D
animations for a video. User manual : [README.md](README.md) ; map of the repo :
[docs/WHERE.md](docs/WHERE.md) ; tests : [docs/TESTING.md](docs/TESTING.md) ; pieces : [docs/STACK.md](docs/STACK.md).

## Commands

- `npm test` — whole suite (`test/*.test.mjs test/*/*.test.mjs`), no token, ~20 s
- `npm run test:view` / `wtf test run` — same, watchable ; `wtf test watch` follows it (and commit runs) from another terminal
- `npm run test:feature -- <slug>` — one feature's folder `test/<slug>/`
- `npm run test:browser` — browser suites against the running studio (they write `work/` : throwaway stack only)
- `npm run gate -- --base main` — format, style, and only the tests the change reaches (the pre-commit hook runs it)
- `wtf test map` — what is tested, per feature ; `wtf docs atlas` (serves :26304) / `wtf docs atlas-file`
- Stack from source : `mkdir -p work claude && echo ANIM_STUDIO_PORTS=26300-26302 > .env && docker compose -p anim-studio up -d --build`, then `node scripts/dev-forward.mjs` (Docker is dind here)
- Studio in the agent browser (captures, e2e) : the same with `ANIM_STUDIO_PORTS=25003-25005` and `FORWARD_PORTS=25003-25005 node scripts/dev-forward.mjs` — the browser pool's ports ; never ask Kev for an install or a container recreate to reach 26300

## Layout

- `server/` — the studio server in `app` (`server.mjs` entry + routes, one file per subject)
- `web/` — the page, no framework, no build ; one `.js`/`.css` per view
- `runtime/` — what an animation / page imports, and `check.mjs`
- `gateway/` — second container : the allowlist proxy (`allowlist.txt`) and « Sites autorisés »
- `template/` — what a fresh `work/` receives (Claude's guide `.claude/CLAUDE.md`, skills, examples, toolkit)
- `core/` — core/app split (`core/VERSION`) ; `tools/gate/` — the rule kit
- `docs/features/` — one folder per feature, `features.json` the file→feature map ; `docs/tests/` the test book
- `work/`, `claude/` — run-time bind folders, git-ignored (`claude/CLAUDE.md` is the studio user's file, not this one)

## Gotchas

- `npm test` fails on bookkeeping, not only code : a new file under `server/ web/ runtime/ gateway/ template/ scripts/` goes in `docs/features/features.json` then `node scripts/feature-map.mjs --write` ; a new feature needs its page + `zone`/`icon`/`label` ; a new or renamed test needs its `docs/tests/<slug>/` entry EN + FR (`node scripts/test-book.mjs --skeleton <slug>`).
- Tests live in `test/<feature>/`, never flat ; `node --test <dir>/` fails on Node 24 — pass a glob ; `test:view` must list the same files as `test`.
- Screen tests strip imports with exactly `/^import\b[^'"]*['"][^'"]*['"]/gm` : the formatter wraps long imports over lines.
- `test/chat/markdown-dom.test.mjs` has a 500 ms budget : re-run it alone before calling main red.
- The server reads `web/` once at start : restart it after an edit.
- A core input changed without a new `core/VERSION` fails `npm test` (`scripts/core-inputs.mjs`).
- `template/` copies are seeded once with sha256 stamps (`bootstrapWork`) : an edited copy in an install is kept, never merged. Examples ship once too : a changed example must ship under a new name / session id.
- Never relax `allowManagedHooksOnly` or the Dockerfile's exact-path Edit denies (a hook Claude wrote once read the token) ; at every Agent SDK / CLI bump re-check the config dir for new names, they are writable until listed. Globs in deny rules may be ignored by the Linux sandbox : exact paths only. `server/page-guard.mjs` must cover every managed deny (parity test).
- `/work/package.json` must stay a small VALID file (an empty one breaks every bare import) ; the sandbox stubs locks / `.npmrc` / `.env*` in `/work` at each session.
- The pack store `/packs` is Claude-writable : never under `/opt/anim-studio` or `/node_modules`.
- Files must be world-readable before a build (a 0600 file crashed `app` with EACCES) : `find template web server gateway -type f ! -perm -o=r`.
- `up -d` does not recreate `app` when only `seccomp.json` changed : `--force-recreate`. Always `-p <project>` on compose.
- `dev-forward.mjs` uses one helper name (`anim-studio-devfwd`) for every range : stopping a second forwarder kills the 26300 one — restart it.
- Ports 26300–26304 are anim-studio's (page, preview, network, plan pages, atlas) ; an installed studio uses 24300–24302. Give Kev `127.0.0.1` links, not `localhost`.
- Use the Agent SDK, not raw `claude -p` (it loses permission prompts, interrupt, queued input). No Remote Control with a setup-token.
- A command shown in Aide is in `web/version.js` and both READMEs carry the same text (`test/version/readme.test.mjs`).
