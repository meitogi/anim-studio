> Français : [command.fr.md](command.fr.md)

# `test/packs/command.test.mjs`

Claude's command, `anim-pack` : what it asks npm, what it leaves in the store, what it refuses.
Chapter : [README.md](README.md)

## `test/packs/command.test.mjs`

Unit : `run` of `runtime/anim-pack.mjs` with a stand-in npm — a small executable that logs its
arguments and writes each dependency as a 1 000-byte package — and a two-pack catalogue : `dice`
(`dice-a` 1.2.3, `@x/dice-b` 0.1.0) and `bundled` (`gsap` 3.15.1). The real npm : by hand, with
`test/packs/mock-install.mjs`.

### `add : npm with --ignore-scripts in a dot folder, renamed into place with its record`

A pack's install scripts must never run, and a half-done install must never look like a pack.

<details><summary>Checks, data, limits</summary>

- **Checks** — `add dice` exits 0 with `Installed dice : dice-a@1.2.3, @x/dice-b@0.1.0 (0.0 MB)` ;
  npm got `install --ignore-scripts --no-audit --no-fund`, its cache set to `<tmpdir>/anim-pack-npm-cache` (the container's root, so `~/.npm`, is read-only) ; the store holds only `dice` ; the record
  has the catalogue's packages, `installedAt` = `lastUse` = `2026-12-18T10:00:00.000Z`, a size over
  2 000 and 5 files ; a second `add` says `already installed` and npm ran once.
- **Data** — the stand-in npm, a temporary store, a fixed clock.
- **Limits** — the dot folder is seen only by its absence afterwards.
</details>

### `add : a pack the toolkit ships installs nothing ; an unknown pack and a bad verb are refused`

Claude must be told to import a bundled library directly, and must not install anything off the
list.

<details><summary>Checks, data, limits</summary>

- **Checks** — `add bundled` exits 0 with `in the toolkit (/node_modules) : nothing to install. Import
  gsap by bare name` ; `add nope` exits 2 with `No pack "nope". Packs : dice, bundled.` ; `add
  __proto__` and `remove dice` exit 2 ; npm never ran.
- **Data** — the stand-in npm.
- **Limits** — one bad verb, one prototype name.
</details>

### `add : npm failing leaves nothing behind ; a missing store is said plainly`

A failed install must leave the store clean, and a container started without its packs volume must
say so.

<details><summary>Checks, data, limits</summary>

- **Checks** — a failing npm gives exit 1, `Could not install dice`, an empty store ; a store that
  does not exist gives exit 1 and `started without its packs volume`.
- **Data** — the stand-in npm told to fail.
- **Limits** — the stand-in fails before writing anything : a half-written install is not tried.
</details>

### `list : each pack with its state`

`anim-pack list` is how Claude learns what it can use : each pack must show its state.

<details><summary>Checks, data, limits</summary>

- **Checks** — after `add dice`, the list has `dice  installed, 0.0 MB  Physics.` and `bundled  in
  the toolkit  Already there.`.
- **Data** — the store after one install.
- **Limits** — a catalogue pack neither installed nor bundled is not in this catalogue.
</details>
