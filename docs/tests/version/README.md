> Français : [README.fr.md](README.fr.md)

# Version — the tests (`test/version/`)

These tests guard how the studio is installed, updated and named : the install scripts, the
release compose file, the commands the Aide and the READMEs show, the version line and the
gateway's version. Most read files as text and compare them with `web/version.js` ; a few start
the real server or load the Aide in jsdom.

The book : [README.md](../README.md) (this feature has no page of its own yet)

- [compose-release.md](compose-release.md) — `compose.release.yaml` against `compose.yaml`, text check — 3 tests
- [help.md](help.md) — the Aide in jsdom, `listLibraries` and `/api/libraries` on the real server — 9 tests
- [install.md](install.md) — `install.ps1` and `install.sh` read as text — 12 tests
- [readmes.md](readmes.md) — `readme.test.mjs` : the READMEs' commands and links, the example prompts, text check — 5 tests
- [version.md](version.md) — semver, the commands, the gateway's and the server's version answers — 5 tests
