> Français : [feature-map.fr.md](feature-map.fr.md)

# `test/shared/feature-map.test.mjs`

Every source file belongs to one feature, so a feature's code, docs and tests can be found from its name. Chapter : [README.md](README.md)

## `test/shared/feature-map.test.mjs`

`scripts/feature-map.mjs` run as a child process, on this checkout and on small git trees made up in a temporary folder.

### `the real tree : no file outside the map, and docs/features/README.md is the page the map gives`

A new file no feature owns, or a map page out of date, would make the feature docs lie.

<details><summary>Checks, data, limits</summary>

- **Checks** — `feature-map.mjs --check` on the checkout exits 0 and prints exactly `leftovers and other problems : 0`.
- **Data** — this checkout.
- **Limits** — only what `--check` reports ; the next two tests prove it reports.
</details>

### `a complete map passes, and its page lists each feature with the tests that name its files`

Shows the page the script writes is right : each feature, its tests, its 0.1 docs, the files no test reaches.

<details><summary>Checks, data, limits</summary>

- **Checks** — `--write` exits 0 ; the page has the row `| [chat](#chat) | Chat | Write to Claude. |`, chat's tests `(1) : [test/chat/chat.test.mjs]` and docs `[README.md#the-chat-in-short]`, examples' test `test/examples.test.mjs`, and « Not tested » is exactly `scripts/feature-map.mjs` and `server/alone.mjs` ; `--check` then prints 0 problems.
- **Data** — ten made-up files (a test importing `server/talk.mjs`, a helper reading `talk.js` by name) and a map of two features plus `shared`, in a temporary git repo.
- **Limits** — one small import graph ; each feature names one test.
</details>

### `--check fails and names a forgotten file, a file claimed twice, a dead entry, a missing passage, a stale page`

Proves each kind of map error is caught and named, so the real tree's green means something.

<details><summary>Checks, data, limits</summary>

- **Checks** — after the map changes and `gateway/new.mjs` appears, `--check` exits 1 and prints, sorted : the page is stale, `README.md#no-such-heading` does not exist, `web/gone.js` matches no file, `web/talk.js` is in 2 features, `gateway/new.mjs` in none, and 5 problems.
- **Data** — the same made-up files plus `gateway/new.mjs`, in a fresh temporary repo ; the page written from the first map, then the map edited.
- **Limits** — lines compared sorted, so their order is not checked ; one case of each kind.
</details>
