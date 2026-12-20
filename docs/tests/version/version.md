> Français : [version.fr.md](version.fr.md)

# `test/version/version.test.mjs`

The version line, the update check and the commands the Aide publishes. Chapter : [README.md](README.md)

## `test/version/version.test.mjs`

`web/version.js` in Node, the gateway's reverse proxy and the real `server/server.mjs` started in-process on free ports.

### `semver : numeric per part, v prefix accepted, pre-releases ignored`

A text comparison would call 0.9.1 newer than 0.10.0 and offer an update backwards, or a pre-release.

<details><summary>Checks, data, limits</summary>

- **Checks** — `0.10.0` > `0.9.1`, `v1.0.0` > `0.99.99`, `v0.2.0` = `0.2.0` ; `0.3.0-rc.1` and `latest` parse to `null` ; `newestTag` of `v0.9.1, v0.10.0, v0.11.0-beta, sha-abc` is `0.10.0`, of nothing `null` ; `updateFrom` offers `0.10.0` over `0.9.1`, and nothing for the same, an older or a pre-release tag.
- **Data** — inline tag lists.
- **Limits** — no build metadata (`+…`), no two-part version.
</details>

### `commands : the published install and update commands, word for word`

These lines are published to people ; changing one must be a deliberate act, done here too.

<details><summary>Checks, data, limits</summary>

- **Checks** — `COMMANDS` maps, in this order, `install`, `open`, `folder`, `stop`, `logs`, `console` to the exact lines (`irm …/install.ps1 | iex`, `start http://127.0.0.1:24300`, `explorer "$HOME\anim-studio"`, the three `docker compose -f "$HOME\anim-studio\compose.yaml"` lines) ; each has a label.
- **Data** — a hand copy of the published lines, in the test.
- **Limits** — a hand copy : both places change together ; labels only need to exist.
</details>

### `gateway : answers its baked version (core's : the gateway is part of core) on the page origin only`

The page reads core's version from the gateway ; the preview's address must not answer it, it belongs to the app.

<details><summary>Checks, data, limits</summary>

- **Checks** — `GATEWAY_VERSION` is `core/VERSION` ; on the page's proxy `/_gateway/version` answers `{ version: <core> }` with `cache-control: no-store` ; on a proxy without allowlist state (the preview's) the path reaches the app (`app /_gateway/version`).
- **Data** — `core/VERSION` ; a small app on a free port ; a state in a temporary folder.
- **Limits** — « page origin » is told apart only by the state given to the proxy.
</details>

### `page : CSP lets the browser reach api.github.com only ; header and panel wired`

The update check calls GitHub from the browser : the page's policy must allow that host and nothing else.

<details><summary>Checks, data, limits</summary>

- **Checks** — the CSP holds `connect-src 'self' https://api.github.com;` and `default-src 'self';` ; the page loads `/version.js`, `/version.css`, `/help.js` and has `#version`, `#version-note`, `#update-available`, `#help-launch` ; `/version.js` and `/version.css` answer 200 ; `/api/info` answers `{ version: <package.json>, core: <core/VERSION>, fallback: null, dir: null }`.
- **Data** — the server in-process ; `package.json`, `core/VERSION`.
- **Limits** — the CSP is matched by two regexes, the HTML by substrings.
</details>

### `/api/info : dir, the folder the install script wrote to .env (ANIM_STUDIO_DIR), as given`

The Aide's commands name the studio's folder ; an altered path (accents, backslashes) would point them elsewhere.

<details><summary>Checks, data, limits</summary>

- **Checks** — `/api/info` answers `dir` exactly `C:\Users\Kévin\Documents\anim-studio`.
- **Data** — the path given straight to `createServer`.
- **Limits** — the reading of `.env` is not covered here : the folder is handed to the server by the test (the next entry covers the environment variable).
</details>

### `/api/info : with no dir handed in, dir comes from the ANIM_STUDIO_DIR environment variable`

The install script's folder reaches the studio through the environment of its container ; if the server stopped reading it, the Aide commands would name no folder.

<details><summary>Checks, data, limits</summary>

- **Checks** — with `ANIM_STUDIO_DIR` set and no `dir` given to `createServer`, `/api/info` answers that path in `dir`.
- **Data** — `process.env.ANIM_STUDIO_DIR` set for the test and restored after it.
- **Limits** — the variable is set by the test ; that compose passes it to the container is not checked here.
</details>
