> Français : [README.fr.md](README.fr.md)

# Token — the tests (`test/token-pin/`)

These tests guard the Claude Code token : checked without leaking it, handed to Claude Code's
process only, and kept in the browser behind a 6-digit code or a passphrase. Two unit files run
the server's checks and the vault on Node's own WebCrypto ; one screen file drives the real page in
jsdom. No real token, no network.

Feature page : [token-pin](../../features/token-pin/README.md) · The book : [README.md](../README.md)

- [token.md](token.md) — `test/token-pin/token.test.mjs` : unit, the server's token checks and the
  child process's environment ; 4 tests.
- [unlock-dom.md](unlock-dom.md) — `test/token-pin/unlock-dom.test.mjs` : screen in jsdom, the
  « Garder », « Déverrouiller le studio » and Paramètres › Token screens ; 12 tests.
- [vault.md](vault.md) — `test/token-pin/vault.test.mjs` : unit, the vault that seals the token
  behind the code ; 12 tests.
