> Français : [SECURITY.fr.md](SECURITY.fr.md)

# Token and its code — who can read what

## In short

The kept token sits **in your browser, on your PC**, encrypted. The core (Claude, its commands,
the studio server's container) has no way into the browser's storage. The 5-try erase stops a
**person at the screen**. It does **not** stop someone who has **copied your browser profile** :
they can try all 10⁶ codes on their own machine, in hours. A passphrase of 4 random words
does not fall that way. If that risk matters to you, choose the passphrase, or keep nothing
(« Pas cette fois ») and paste at each start, as in 0.1.

## How it fits — each reader, and what stops it

| Who                                                                                                                          | Can it read the kept token ?          | Why not, or what it gets                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Claude's commands** (Bash in its sandbox)                                                                                  | No                                    | The browser's storage is on your PC's disk, in your browser profile ; the core's container mounts only `work/` and `claude/`. The token reaches the `claude` process through its env, scrubbed for its commands — re-measured below : `0`, `0`.                                                                                                                                                                                                                           |
| **Claude's pages** (`:26301`, Pages tab)                                                                                     | No                                    | Another origin : another IndexedDB. The page bridge offers no function near the vault, and the server refuses `/api/token` to a page (`server/page-guard.mjs`) — a test checks both.                                                                                                                                                                                                                                                                                      |
| **A `/work` file opened on `:26300`**                                                                                        | No                                    | Served with CSP `sandbox` : an opaque origin, no IndexedDB. A `.js` from `/work` is served as `application/octet-stream` with `nosniff` : the page cannot load it as a script. The page's CSP allows scripts from its own files only, no inline script.                                                                                                                                                                                                                   |
| **Another browser, another profile**                                                                                         | No                                    | Each profile has its own storage : nothing to read.                                                                                                                                                                                                                                                                                                                                                                                                                       |
| **A person at your screen**                                                                                                  | Not without the code                  | 5 tries, then erased. The try is counted before the check starts, so closing the tab mid-check does not save it.                                                                                                                                                                                                                                                                                                                                                          |
| **A copy of your browser profile** (malware in your session, a backup, someone at your unlocked PC with the developer tools) | **Yes, by trying every code offline** | They get the sealed record and its counter, and can reset the counter. One try costs one PBKDF2 of 600 000 iterations : 56 ms in Chrome on a recent Mac (measured), so 10⁶ codes take about 16 h on **one** core, far less on many cores or a GPU (not measured). A passphrase of 4 words picked at random from a 7 776-word list has 3.6 × 10¹⁵ possibilities : out of reach. Note that someone in your session can also read the token as you paste it, in 0.1 already. |
| **Whoever can replace the page's code** (`web/`)                                                                             | **Yes, at the next unlock**           | The page that decrypts is the studio's own code. See below.                                                                                                                                                                                                                                                                                                                                                                                                               |
| **The studio server**                                                                                                        | It holds the token, as in 0.1         | Unchanged : the vault sends the token to `/api/token` like a paste.                                                                                                                                                                                                                                                                                                                                                                                                       |

**Who can replace `web/` from 0.2.0** (the « Mettre à jour » button, feature core-split) : the
update writes `server/`, `web/`, `runtime/` and `template/` only, after checking the release's
Ed25519 signature, without downgrade. So **the holder of the release signing key**, through the
button, and **whoever runs the install command** on your PC (as in 0.1). Not Claude, its
commands or its pages (the app-code volume is read-only in its container, the gateway out of
its reach), not another web page, not a network attacker (signature checked before any write).
The vault adds no new holder ; what changes is the delay : a published release reaches you at
your next click instead of your next install. Depending on where the key lives :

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
Not measured here : the isolation with the real Claude and a real token (a batch Kev runs).
