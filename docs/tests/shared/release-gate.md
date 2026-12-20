> Français : [release-gate.fr.md](release-gate.fr.md)

# `test/shared/release-gate.test.mjs`

The release gate is what a version must pass before its tag ; it must run the right gate and never call a missing measure a pass. Chapter : [README.md](README.md)

## `test/shared/release-gate.test.mjs`

Unit, in-process : the functions of `scripts/release-gate.mjs`, with the two steps (the rule kit's gate, the image run) replaced by stand-ins — the real gate would run this suite inside itself. The missing-image and missing-docker cases call the real `docker`.

### `by default the gate runs in release mode since the last tag ; --full or no tag runs it all`

A release must be judged on what changed since the last published version, or on everything when asked or when there is none.

<details><summary>Checks, data, limits</summary>

- **Checks** — `gateArgs` gives `['--release', 'v0.1.4']` with the tag `v0.1.4`, `['--all']` with `--full`, and `['--all']` with no tag.
- **Data** — the tag as a string ; `git describe` is not called here.
- **Limits** — `lastTag()` itself is not tested (it is one `git describe --tags --abbrev=0`).

</details>

### `the gate gets the arguments chosen, then the image runs, one line each and a totals line`

The person reading the output must see each step's verdict and one total, and the gate must receive the arguments picked.

<details><summary>Checks, data, limits</summary>

- **Checks** — the gate stand-in receives exactly `['--release', 'v0.1.4']` ; exit code 0 ; four lines : the header naming `gate.mjs --release v0.1.4 (since v0.1.4)`, `gate` then `image` each `green`, and `release gate : green — 570 pass · 0 fail · 2 skip` (the two steps' counts summed).
- **Data** — stand-in steps answering 564 pass / 2 skip and 6 pass.
- **Limits** — the real gate's JSON report is not read here (`gateStep` runs only from the command).

</details>

### `--full hands the gate --all`

`--full` must judge the whole tree and the whole suite, whatever changed.

<details><summary>Checks, data, limits</summary>

- **Checks** — with `full: true` the gate stand-in receives `['--all']`.
- **Data** — stand-in steps.
- **Limits** — none beyond the stand-ins.

</details>

### `a missing image is « could not measure », exit 2, even with the gate green`

Without the app image the sandbox cases are not run : that must stop the release, never pass it.

<details><summary>Checks, data, limits</summary>

- **Checks** — `imageStep` on an image tag that does not exist returns code 2 and a line starting `could not measure : no image …` (or `no \`docker\`` where docker is absent) ; with a green gate the whole gate returns 2, its image line reads `NOT MEASURED  could not measure`, the totals line `release gate : NOT MEASURED`, and a last line says it `is not a pass`.
- **Data** — the real `docker`, asked for `anim-studio-app:no-such-tag-<pid>`.
- **Limits** — the real image run (6 cases in the image) is not run by `npm test` : `npm run gate:release` does it.

</details>

### `no docker program is « could not measure » too`

A machine without Docker cannot measure the sandbox, and must say so.

<details><summary>Checks, data, limits</summary>

- **Checks** — `imageStep` with a docker program that does not exist returns code 2 and names it with `ENOENT`.
- **Data** — the program name `no-such-docker-<pid>`.
- **Limits** — a docker that exists but cannot reach its daemon gives « no image », not tested apart.

</details>

### `a refusal wins over « not measured » ; all green is the only pass`

A red step must not hide behind a missing measure, and only all green may pass.

<details><summary>Checks, data, limits</summary>

- **Checks** — `verdict([1, 2])` is 1, `verdict([0, 2])` is 2, `verdict([0, 0])` is 0.
- **Data** — the codes only.
- **Limits** — none.

</details>

### `the image run is the app service's sandbox, with a linked node_modules mounted read-only at its real path`

The sandbox cases mean something only in the `app` service's conditions ; a worktree's linked `node_modules` must resolve inside the container.

<details><summary>Checks, data, limits</summary>

- **Checks** — the `docker run` arguments hold `--cap-drop ALL`, `--read-only`, `seccomp=<tree>/seccomp.json`, `--network none`, `-v <tree>:/src:ro`, and `-v /main/node_modules:/main/node_modules:ro` when given ; they end with `node <image> --test test/preview/process.test.mjs` ; without a linked `node_modules` no such mount is added.
- **Data** — made-up paths `/t` and `/main/node_modules`.
- **Limits** — the arguments are compared with `compose.yaml` by reading, not by a test.

</details>

### `the counts come from node:test’s summary ; a skipped case is counted`

A case skipped in the image (no bubblewrap) must be seen, or the run would look green.

<details><summary>Checks, data, limits</summary>

- **Checks** — `countsOf` reads `pass 5`, `fail 0`, `skipped 1` from a node:test summary ; a crash text with no summary gives zeros.
- **Data** — two short texts.
- **Limits** — only node:test's default reporter is read.

</details>
