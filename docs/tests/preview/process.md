> Français : [process.fr.md](process.fr.md)

# `test/preview/process.test.mjs`

Preview — one page of the chapter.

Chapter : [README.md](README.md)

## `test/preview/process.test.mjs`

In-process server and child process : the real preview process (`startPreviewProcess` of `server/preview.mjs`) over a temporary `work/` whose `node_modules/sass` is a trap that reports where it ran and what it could see ; a fake token is set through the real `POST /api/token`, and a stand-in `claude` carries it in its env.

### `what /work makes Vite load runs in the preview’s process, which is given no token`

Vite loads what Claude writes in `/work` ; that code must run in a process that holds no token and cannot be talked to.

<details><summary>Checks, data, limits</summary>

- **Checks** — the trap ran in the preview's process, not the test's ; its env holds only `PASS_ENV` keys, and neither its env, its arguments nor `/proc` seen from outside contain the token or a `CLAUDE` variable ; no `process.send`, no IPC channel, and reading the pipe it is given ends at once with nothing ; the pack names it writes back, `dice` and `not-installed`, are the ones passed to `onPackUse`, and only `dice` is stamped in the store ; the forged `listening` lines are dropped (one start only) ; its forged server-shaped log line comes back as `says: …` and never bare ; after a `SIGKILL` the preview starts again with another pid, logs `stopped (SIGKILL) ; starting again in 0 ms` and answers `main.js` with 200 ; after `stop()` its process is gone.
- **Data** — a temporary `work/` with the trap, `animations/a/s.css` importing a `.scss`, `main.js` importing from the pack `dice` ; a fake token ; a stand-in `claude` process ; run with `sandbox: false`.
- **Limits** — no sandbox here : the test asserts that a process of the same user can read the token in `claude`'s env, which is why the server always uses bubblewrap ; it fails on a machine that hides `/proc` from the same user.

</details>

### `under bubblewrap, the preview’s process can name no other process and write only /work/pages`

With bubblewrap, the code from `/work` must see no other process, no token and no folder it may write.

<details><summary>Checks, data, limits</summary>

- **Checks** — the token is nowhere in the trap's record ; every process it lists is a `bwrap` or `preview-child.mjs` and it lists itself ; the server's and `claude`'s pids name nothing (or one of its own threads) ; it can write `work/pages` but not `work`, `work/.claude`, the pack store or the home, and `/tmp` only when the test's folders sit under `/tmp/` ; the home it sees is empty ; the token is not in the outside env or command line ; the pack names written back are `dice` and `not-installed`.
- **Data** — the same `work/` and trap, run with `sandbox: true`.
- **Limits** — skipped where bubblewrap is not installed (the devcontainer) : it runs in the app image only ; timeout 60 s.

</details>

### `a pages folder that is a link is not followed : nothing behind it becomes writable`

Claude could turn `work/pages` into a link ; the folder behind it must not become writable.

<details><summary>Checks, data, limits</summary>

- **Checks** — the trap's request is still answered with 200 ; the folder behind the link stays empty (`[]`) ; the log matches `pages is not a folder ; pages cannot write their files`.
- **Data** — `work/pages` replaced by a link to a folder `behind` beside `work/`, then the sandboxed start.
- **Limits** — skipped where bubblewrap is not installed (the devcontainer) ; one kind of link, a symbolic one.

</details>

### `without bubblewrap there is no preview, never an unsandboxed one`

A machine without bubblewrap must give no preview rather than one that runs `/work` code unprotected.

<details><summary>Checks, data, limits</summary>

- **Checks** — the first failed start is counted 0 ; the only log line is `bwrap did not start (ENOENT) ; starting again in 1073741824 ms` ; `ready` does not resolve ; `stop()` returns.
- **Data** — a `work/` and an env whose `PATH` is a folder that does not exist ; `retry` returns a very long delay.
- **Limits** — runs everywhere, with no bubblewrap needed ; only the case of a missing program, not one that starts and fails.

</details>

### `the sandbox : own user and PID namespaces, a fresh /proc, read-only but the pages, Claude’s home hidden`

The arguments given to bubblewrap are what keep the preview in its box ; a missing one would open it.

<details><summary>Checks, data, limits</summary>

- **Checks** — the arguments contain `--unshare-user`, `--unshare-pid`, `--disable-userns`, `--die-with-parent`, `--proc /proc` ; `--ro-bind / /` comes before `--tmpfs /tmp` and the line ends with `--bind-fd 4 /work/pages` ; `/tmp` and `/dev/shm` each have a `--size` before them ; the home is bound read-only then hidden by a `--tmpfs` remounted read-only, and an absent folder is not named ; apart from the pages' descriptor there is no `--bind`, `--bind-fd` or `--bind-try`, and none at all without a descriptor.
- **Data** — `sandboxArgs` called with a temporary home, an absent folder and `pages: 4`, then with `work` only.
- **Limits** — the list of arguments only : bubblewrap is not run, so the effect is the job of the two sandboxed tests above.

</details>

### `the server never runs the preview in its own process`

If the server started Vite itself, `/work` code would run next to the token.

<details><summary>Checks, data, limits</summary>

- **Checks** — `server/server.mjs` matches `startPreviewProcess({` ; it has no `sandbox :` option ; it names no bare `startPreview`, no `from 'vite'` and no `import('vite')`.
- **Data** — the text of `server/server.mjs`.
- **Limits** — a text check : another way to load Vite, or a renamed import, would not be seen.

</details>
