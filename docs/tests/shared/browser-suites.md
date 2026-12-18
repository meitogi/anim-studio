> Français : [browser-suites.fr.md](browser-suites.fr.md)

# `test/shared/browser-suites.test.mjs`

The browser suites never run in `npm test` ; this keeps them loadable so they still run on the day they are needed. Chapter : [README.md](README.md)

## `test/shared/browser-suites.test.mjs`

`test/browser/env.mjs` imported, `test/browser/run.mjs` run as a child process ; no browser.

### `env.mjs : the paths are those of this checkout`

A suite pointing at another checkout's `work/` would test, and change, the wrong studio.

<details><summary>Checks, data, limits</summary>

- **Checks** — `REPO/package.json` and `TEMPLATE/examples` exist ; `WORK`, `CLAUDE_DIR` and `proofsOf('tabs')` are the variable when set, else `work/`, `claude/` and `.tmp/proofs/tabs` of this checkout.
- **Data** — the real checkout and the inherited environment.
- **Limits** — with the variables set, the test only reads them back.
</details>

### `--check : every suite loads, with an address and a scenario`

A suite that broke on import would only be found the day someone runs the browser suites.

<details><summary>Checks, data, limits</summary>

- **Checks** — `run.mjs --check` exits 0 and prints `[1/32] activity-page : se charge`, `[17/32] page-jsdom : se charge` and `32 suites · 32 ok · 0 échec · 0 non lancées`.
- **Data** — the 32 suites of `test/browser/`.
- **Limits** — « an address and a scenario » is what `--check` itself verifies, not asserted line by line here ; 32 is written in the test, so a new suite changes it.
</details>

### `a suite that does not exist is named, with the list, before anything runs`

A mistyped suite name must stop at once with the real names, not run nothing in silence.

<details><summary>Checks, data, limits</summary>

- **Checks** — `run.mjs tabz` exits 2 and prints `no such suite : tabz — the suites : activity-page, …tabs…, walk-fixes`.
- **Data** — the unknown name `tabz`.
- **Limits** — the middle of the list is a `.*` ; that nothing ran is not checked.
</details>
