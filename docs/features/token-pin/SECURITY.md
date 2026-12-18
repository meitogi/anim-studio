> Français : [SECURITY.fr.md](SECURITY.fr.md)

# Token and its code — who can read what

## In short

The kept token sits **in your browser, on your PC**, encrypted. The core (Claude, its commands,
the studio server's container) has no way into the browser's storage. The 5-try erase stops a
**person at the screen**. It does **not** stop someone who has **copied your browser's data** :
they can try all 10⁶ codes on their own machine — hours on one processor core, probably
minutes on a gaming graphics card. A passphrase of 4 words picked at random does not fall that
way. If that risk matters to you, choose the passphrase, or keep nothing (« Pas cette fois »)
and paste at each start, as in 0.1. The screen says it on hover of « Phrase de passe plutôt
qu'un code ».

## How it fits — each reader, and what stops it

- **Claude's commands** (Bash in its sandbox) — **no**. The browser's storage is on your PC's
  disk, in your browser profile ; the core's container mounts only `work/` and `claude/`. The
  token reaches the `claude` process through its env, scrubbed for its commands — re-measured
  below : `0`, `0`.
- **What Claude writes in `/work`, when the preview loads it** — **no**, from 0.2.0. The
  preview's Vite runs code it finds in `/work` : a CSS preprocessor in `work/node_modules` is
  enough, pulled in by an `@import "x.scss"` in a plain `.css`. Up to 0.1.4 that code ran
  inside the studio server, the process that holds the token. Vite now runs in **its own
  process**, under bubblewrap like Claude's commands : it can name no other process of the
  container, it is given no token, nothing is ever sent to it, and of `/work` it writes only
  `pages/`. Measured below
  ([the preview's process](#the-previews-process--what-it-reaches-measured)).
- **A settings file written through the studio** — **no**, from 0.2.0. `claude` runs with the
  token in its env and loads its settings from `/work/.claude/`, `/work/.mcp.json` and Claude's
  home : an `apiKeyHelper`, an `env` block, a `statusLine` or an MCP server written there is what
  it then starts, outside the sandbox (a `hooks` command is the one vector the image already
  neutralises : `allowManagedHooksOnly` ignores hooks from anywhere but the managed file). The
  image denies those files to Claude's own Edit, but the studio's editor accepted a `.json`
  anywhere in `/work`, and its API answers anything on the container's loopback with an `Origin`
  it writes itself — the preview's process included. The studio now refuses every write (save,
  upload, delete) on them, Files API and Skills tab alike : `server/page-guard.mjs`'s `RUNS_CODE`
  (the settings, agents, MCP servers, commands, hooks and plugins of `/work`, and `/work/.git`,
  whose config `git` runs) and, in Claude's home, **everything but your `CLAUDE.md` and its
  memory** — an allowlist, so a later name starts closed
  (`test/files/protected-writes.test.mjs`). Reading them stays open, the Skills tab's own files keep
  being written, and they stay editable in the `work/` and `claude/` folders on your PC.
- **Claude's pages** (`:26301`, the Pages tab) — **no**. Another origin, so another IndexedDB.
  The page bridge offers no function near the vault, and the server refuses `/api/token` to a
  page (`server/page-guard.mjs`, tested in `test/page-guard.test.mjs`). A page could draw a fake
  unlock window inside its own frame : the code alone opens nothing without the browser's data.
- **A `/work` file opened on the studio's origin** — **no**. Served with CSP `sandbox` : an
  opaque origin, no IndexedDB. A `.js` from `/work` is served as `text/plain` with `nosniff` :
  the page cannot load it as a script. The page's CSP allows scripts from its own files only,
  no inline script.
- **Another browser, another profile, another address** — **nothing to read**. IndexedDB belongs
  to one origin : `http://127.0.0.1:24300` (the default), `http://localhost:24300` and another
  port (`ANIM_STUDIO_PORTS`) each have their own, empty vault. Opening the studio at another
  address means pasting again.
- **A person at your screen** — **not without the code**. 5 tries, then erased. A try is spent,
  in one IndexedDB step, before the check starts : closing the tab mid-check, two tabs or a
  double submit do not save tries.
- **A copy of your browser's data** (malware in your session, a browser extension allowed on
  the page, a backup, someone at your unlocked PC with the developer tools) — **yes, by trying
  every code offline**. They get the sealed record and its counter, and can reset the counter.
  One try costs one PBKDF2 of 600 000 iterations : 56 ms in Chrome on a recent Mac (measured),
  so 10⁶ codes take about 16 h on one core ; a graphics card runs many thousands at once
  (order of minutes, not measured). A passphrase needs 4 words and 16 letters ; picked at random
  from a 7 776-word list, that is 3.6 × 10¹⁵ possibilities : out of reach. Words you choose
  yourself are weaker than random ones. The same reader can also catch the token as you paste
  it — in 0.1 already.
- **A program that later listens on the studio's address** (when the studio is stopped) — it is
  the same origin : it could read the sealed record and show a fake unlock window to catch the
  code. Same reach as a copy of the browser's data.
- **Whoever can replace the page's code** (`web/`) — **yes, at the next unlock** : the page that
  decrypts is the studio's own code. See below.
- **The studio server** — it holds the token, as in 0.1. The vault sends it to `/api/token`
  like a paste.

**Erasing.** « Oublier », 5 wrong codes, or a token Claude refuses (Anthropic answers 401 / 403 ;
a network failure does not erase) delete the record from IndexedDB. The browser may leave old
bytes in its files until it compacts them : erasing stops the studio from using the record, it
does not wipe the disk.

**Who can replace `web/` from 0.2.0** — built in 0.2.0
(`gateway/update.mjs`, `core/launch.mjs`, [docs/features/core-split/README.md](../core-split/README.md)) ; the
real signing key waits on Kev's choice of where it lives. The « Mettre à jour » button writes `server/`, `web/`,
`runtime/`, `template/` and `package.json` only, after checking the
release's Ed25519 signature, without downgrade. So **the holder of the release signing key**,
through the button, and **whoever runs the install command** on your PC (as in 0.1). Not
Claude, its commands or its pages (the app's code read-only in its container, the gateway out
of reach), not another web page, not a network attacker. The vault adds no new holder ; what
changes is the delay : a release reaches you at your next click instead of your next install.
Depending on where the key lives :

- **Key in GitHub's secrets** (signed by the release workflow) : whoever takes over the GitHub
  account or its Actions can publish a `web/` that keeps the code or the token at your next
  unlock.
- **Key offline, on Kev's machine** : only someone who takes that machine can.

In 0.1 the same holder could already read the token at your next paste ; the root of trust is
the same.

**Not shipped** : Argon2id would make each offline try far costlier than PBKDF2, but it is not in
WebCrypto ; it needs a vetted WebAssembly build, a new dependency to review.

## Technical — the measures, re-run after the change

The vault touches no file in `server/`, `gateway/`, `runtime/`, `template/`, the Dockerfile or
compose : only `web/`. Its measures ran on the shipped image (`anim-studio-app:latest`) with this
branch's `web/` mounted over the image's, its own `work/` and `claude/`, and Claude Code pointed
at the repo's mock API (`test/mock-api/mock.mjs` — no real Claude call). A fake token
(`sk-ant-oat01-FAKE-…`) was set through `POST /api/token` ; the server held it (the chat turn
ran with it ; Anthropic's validation answered 401 to the fake, no model call).

```
ANIM_STUDIO_PORTS=27300-27302 docker compose -p anim-studio-tokenpin -f compose.yaml \
  -f compose.measure.yaml up -d --no-build mock app gateway
docker exec -i anim-studio-tokenpin-app-1 node --input-type=module - 'ENV' < drive.mjs
```

- **ENV run** (the mock answers « ENV » with a Bash call running `env` and every
  `/proc/*/environ`, through the real Claude Code CLI) : lines matching `oauth` in the command's
  env **`0`**, count in `/proc/*/environ` **`0`**.
- **L8, token shape** (`sk-ant-[A-Za-z0-9_-]{8,}`) : files under `/work`, `/home/node/.claude`,
  `/tmp` **`0`** ; lines in the stack's logs **`0`**.

```
docker exec anim-studio-tokenpin-app-1 sh -c "grep -rlE 'sk-ant-[A-Za-z0-9_-]{8,}' /work /home/node/.claude /tmp | wc -l"
docker compose -p anim-studio-tokenpin logs --no-color | grep -cE 'sk-ant-[A-Za-z0-9_-]{8,}'
```

### The preview's process — what it reaches, measured

`server/preview.mjs` starts `server/preview-child.mjs` (Vite over `/work`) with
`bwrap --unshare-user --unshare-pid --disable-userns --die-with-parent --new-session`, the file
tree read-only, a fresh `/proc` and `/dev`, a `/tmp` of its own (512 MB) and a `/dev/shm` of its
own (64 MB, else `--dev` leaves it at half the machine's memory), Claude's home shown
empty, and one writable folder, `/work/pages` (the pages' file API writes there), bound from
a descriptor opened without following a link. The rest of `/work` is read-only to it : `claude`
reads its settings from `/work/.claude` and `/work/.mcp.json`, so what the preview runs must
not write what `claude` then runs. The server restarts the process when it dies (1 s, doubling
to 30 s, each death logged ; one that answered starts over at 1 s) and it dies with the
server. If bubblewrap does not start, there is **no preview** : never an unsandboxed one.

A second process alone would be no boundary. Measured in the `app` service's conditions (uid
1000, no capability, `no-new-privileges`, the repo's `seccomp.json`, read-only root ; Docker
Desktop's kernel 7.0.14-linuxkit, which has no Yama `ptrace_scope`) : a plain child of the
server reads the server's memory through `/proc/<pid>/mem` and the token in
`/proc/<claude pid>/environ`. Under the arguments above, the same probe sees two processes (its
bwrap and itself), finds the marker in none, cannot unmount `/proc` nor create a user
namespace, and is refused a write in `/work`, `/work/.claude`, the pack store, Claude's home
and the app's code.

| | The preview's process |
|---|---|
| Its env | `PATH`, `LANG`, `LC_ALL`, `TZ`, `NODE_ENV` — nothing else, no token |
| What the server sends it | its options as one argument (folders, port) ; nothing afterwards : the server closes its writing side of the pipe |
| What it sends back | one pipe, two kinds of line : `listening <port>`, `use <pack>` ; anything else is dropped, and only an installed pack is stamped |
| Other processes (`/proc`, signals, memory) | none : its own PID namespace |
| Files it writes | `/work/pages`, and its own `/tmp` (512 MB) and `/dev/shm` (64 MB), both in memory and capped ; the rest of `/work`, the pack store and the app's code are read-only, Claude's home is shown empty |
| What it prints | its own output, logged line by line and marked `preview: says:` — it never reaches the server's stdout raw, where it would read as a line of the launcher's own |
| Network | the container's : the profile refuses network namespaces ([SECCOMP.md](../../SECCOMP.md)). It can call the studio's `/api`, the chat socket and the Terminal on loopback with an `Origin` it writes itself, as Vite could inside the server ; no route answers with the token, which only leaves the server in the env of a `claude` it starts |

With the real server and a fake token set through `POST /api/token`, a trap `sass` package in
`/work/node_modules` ran in the preview's process (pid 2 of its own namespace, server pid 15) :
token in its env, its arguments and every `/proc/*/environ` and `cmdline` it can read **`0`** ;
in `/proc/<preview>/environ` read from outside **`0`**. `test/preview/process.test.mjs` asserts
the same ; its two bubblewrap cases are skipped where bubblewrap is not installed (the dev
container) and run in the app image :

```
docker run --rm --init --cap-drop ALL --read-only --security-opt no-new-privileges:true \
  --security-opt seccomp=./seccomp.json --security-opt systempaths=unconfined \
  --tmpfs /tmp:exec,size=2g --network none -v "$PWD":/src:ro -w /src \
  --entrypoint node anim-studio-app:latest --test test/preview/process.test.mjs
```

### What `claude` runs, and who may write it

The files `claude` loads at start are denied to Claude's Edit and to its commands by the image's
managed settings, and refused to everyone by the studio's own routes (above), against Claude Code
2.1.337, the version the image installs. **Stated, not measured : the audit's dynamic measure — a
trap command started from a settings file, reporting what it sees of the token — was stopped by a
safety classifier and was not run.** The refusals are written as if such a command saw the token.

Not covered : a kernel flaw that crosses a PID namespace ; the studio's `/api` and chat called
from inside the container with a forged `Origin` (no route gives the token, but it is the
page's API : it can send a message to Claude or replace the token) ; the preview's process
filling the container's memory or its log ; what `claude` runs from a **skill** it follows, which
the Skills tab writes by design ; a `/work` name a later Claude Code reads that `RUNS_CODE` does
not list yet ; and,
unmeasured, whether a settings file would really put the token in reach of what it starts — the
refusals are written as if it would.

In the browser (Chrome 124, real build, fake tokens) : the stored record holds an `ArrayBuffer`
of 94 bytes, salt 16, IV 12, 600 000 iterations, and no `sk-ant` in clear ; after a restart the
server reads `absent`, after the code `valid` ; the fifth wrong code leaves no record.

The secret is keyed after Unicode NFKC and with single spaces, so the same phrase typed with
other spaces or composed accents opens. `kind` and the iteration count are bound to the
ciphertext (AES-GCM additional data) : a record altered there does not open. Not measured here :
the isolation with the real Claude and a real token (a batch Kev runs) ; whether Chrome offers
to save the passphrase in its password manager.
