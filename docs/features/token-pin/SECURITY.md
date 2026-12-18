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

The change touches no file in `server/`, `gateway/`, `runtime/`, `template/`, the Dockerfile or
compose : only `web/`. The measures ran on the shipped image (`anim-studio-app:latest`) with this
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

In the browser (Chrome 124, real build, fake tokens) : the stored record holds an `ArrayBuffer`
of 94 bytes, salt 16, IV 12, 600 000 iterations, and no `sk-ant` in clear ; after a restart the
server reads `absent`, after the code `valid` ; the fifth wrong code leaves no record.

The secret is keyed after Unicode NFKC and with single spaces, so the same phrase typed with
other spaces or composed accents opens. `kind` and the iteration count are bound to the
ciphertext (AES-GCM additional data) : a record altered there does not open. Not measured here :
the isolation with the real Claude and a real token (a batch Kev runs) ; whether Chrome offers
to save the passphrase in its password manager.
