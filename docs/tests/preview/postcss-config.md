> Français : [postcss-config.fr.md](postcss-config.fr.md)

# `test/preview/postcss-config.test.mjs`

Preview — one page of the chapter.

Chapter : [README.md](README.md)

## `test/preview/postcss-config.test.mjs`

In-process server : the preview server started over a temporary `work/` that holds a `postcss.config.mjs`.

### `the preview never runs a postcss.config from /work in the server process`

The preview server holds the token in memory ; a config file Claude writes in `/work` must never run in it.

<details><summary>Checks, data, limits</summary>

- **Checks** — `GET /animations/a/s.css` on host `localhost:26301` → 200 ; the marker file the config would write does not exist.
- **Data** — a temporary `work/` with `package.json` `{ "type": "module" }`, a `postcss.config.mjs` that writes a marker, `animations/a/s.css`.
- **Limits** — only the `.mjs` name is tried (not `.js`, `.cjs`, nor a `postcss` key in `package.json`) ; CSS preprocessors are not covered.
</details>
