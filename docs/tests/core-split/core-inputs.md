> Français : [core-inputs.fr.md](core-inputs.fr.md)

# `test/core-split/core-inputs.test.mjs`

The files that make core, and the hash recorded for its version.
Chapter : [README.md](README.md)

## `test/core-split/core-inputs.test.mjs`

Unit : `coreState`, `coreInputs`, `inputsHash`, `writeRecord` of `scripts/core-inputs.mjs`, on the
live repo and on temporary copies of the files core is built from.

### `core inputs : core/inputs.json matches the tree (else : bump core/VERSION, then node scripts/core-inputs.mjs --write)`

An app release that changes core without a new core version must fail here, before anyone ships it.

<details><summary>Checks, data, limits</summary>

- **Checks** — the state's version is `core/VERSION` ; the recorded `{ version, sha256 }` equals the
  tree's ; the inputs include `seccomp.json`, `template/toolkit/package.json`,
  `gateway/gateway.mjs`, `core/launch.mjs`, `core/VERSION`, and not `core/inputs.json`.
- **Data** — the working tree as it is at the run.
- **Limits** — five inputs named ; the hash is compared with the recorded one, not with a literal.
</details>

### `core inputs : each kind of core change moves the hash ; an app change does not`

Each part of core must be counted as core, and an app-only change must not force a new core.

<details><summary>Checks, data, limits</summary>

- **Checks** — six edits each give another hash : a Dockerfile core stage (`procps` → `procps
  less`), a dependency (`ws` 8.23.1 → 8.24.0), the toolkit (`gsap` renamed), the gateway's
  allowlist (`example.com` added), `seccomp.json` (`SCMP_ACT_ERRNO` → `SCMP_ACT_LOG`), the launcher
  (a newline) ; the app version `9.9.9` in `package.json` and its lock plus a comment after the app
  marker of the Dockerfile keep the hash.
- **Data** — temporary copies of Dockerfile, package files, `seccomp.json`, `gateway/`, `core/`, the
  toolkit's package files.
- **Limits** — one edit per kind ; the app side changes only its version and a comment, not app
  code ; the copies are not removed after the run.
</details>

### `core inputs : a new record is refused at the same core version, written after the bump`

Recording a changed core under its old version number must be impossible.

<details><summary>Checks, data, limits</summary>

- **Checks** — after changing `core/launch.mjs`, `current` is false and `writeRecord` answers
  `bump it first` without writing ; after `core/VERSION` = `1.0.1`, it answers `{ written: true }`
  and `current` is true.
- **Data** — a temporary copy.
- **Limits** — the script's CLI and the CI that runs it are not exercised.
</details>
