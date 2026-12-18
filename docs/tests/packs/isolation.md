> Français : [isolation.fr.md](isolation.fr.md)

# `test/packs/isolation.test.mjs`

The pack store is Claude-writable : it must stay off every module path of the processes that hold
the token or start the server.
Chapter : [README.md](README.md)

## `test/packs/isolation.test.mjs`

Text checks of the compose files and the Dockerfile, Node's own module lookup for the image's
folders, and a child Node process that imports the real `server/gallery.mjs` and `server/server.mjs`.

### `compose : the packs volume is mounted read-write in the app at /packs, never in the gateway`

Claude installs packs into `/packs` ; the gateway, which writes updates, must never see that volume.

<details><summary>Checks, data, limits</summary>

- **Checks** — in both compose files the app mounts `- packs:/packs`, the gateway has no `packs`,
  the volume is declared ; `STORE` is `/packs` ; the Dockerfile creates `/out/packs` owned by
  `1000:1000` ; no `NODE_PATH` in the Dockerfile.
- **Data** — the repo's compose files and Dockerfile.
- **Limits** — text and patterns, no YAML parsing, no image built.
</details>

### `module paths : the store is on none of the server’s, the launcher’s or an updated app’s`

Code Claude drops in the store must never be picked up by an import of the server or the launcher.

<details><summary>Checks, data, limits</summary>

- **Checks** — for the server, core, runtime, an updated app's server and an animation folder,
  every entry of `Module._nodeModulePaths` stays outside `/packs` ; `/packs/` is under none of
  `/opt/anim-studio/`, `/node_modules/`, `/work/`.
- **Data** — the image's folder names, written in the test.
- **Limits** — Node's lookup list for those names, not a resolution inside the real image.
</details>

### `the server’s import of vite and ws never comes from the store, even one that holds them`

Even a store holding packages named like the server's own must not run code inside the server.

<details><summary>Checks, data, limits</summary>

- **Checks** — a child process in `server/` with `ANIM_PACKS_DIR` set imports the server, starts and
  closes the preview : the trap's marker file is never written, and `vite` and `ws` resolve outside
  the store.
- **Data** — a pack `trap` whose `vite` and `ws` write a marker file when loaded.
- **Limits** — the started preview gets no request ; other package names than these two are not
  tried.
</details>
