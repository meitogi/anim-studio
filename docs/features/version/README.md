> Français : [README.fr.md](README.fr.md)

# Version and Aide (`version`)

![The header reads the version from the server, asks the gateway for its version and a signed update, else reads GitHub's tags ; a click opens Aide, whose Bibliothèques tab reads the list from the server](schema.png)

Beside the name, the header shows the studio's version ; core's shows on hover. The studio looks
for a newer version on its own and says so with a chip. Aide gives both numbers to copy, the
install command, the installed libraries and useful links.

## How it fits

### The flow

The numbers are the schema's arrows.

1. **/api/info** — on load, the page asks the server for its version, core's, and the studio's
   folder when the install script gave it (at the same time as the gateway's version, step 2). The header shows « anim-studio 0.2.0 » ;
   « anim-studio core 1.0.0 » on hover.
2. **Version, update offer** — the page also asks the gateway for its version. The gateway is part
   of core : a number other than core's, or none, colours the version and adds a « relance
   l'installation » note. Once the app's version is known, the page asks the gateway
   (`/_gateway/update`) whether a newer signed release exists ; without it, no check at all.
3. **Else : tags** — when the gateway cannot answer, has no release key, or no release list, the
   browser reads the repository's tags on
   GitHub. A newer version shows the « Mise à jour disponible » chip. The check runs again every 6 hours.
4. **Click** — a click on the version, the Aide icon or the « H » key opens Aide on « Lancer /
   mettre à jour » : both numbers and « Copier », the install command, the check's state, the other
   commands (Windows or macOS / Linux, from the browser).
5. **/api/libraries** — the « Bibliothèques » tab reads the toolkit as installed from the server :
   name, version, licence, and a hand-written line for the main ones.

A click on the chip opens the « Mettre à jour » panel when the gateway has a signed release to
install (feature `core-split`), Aide and its install command otherwise.

### The parts

| Part | Where it runs | What it does |
|---|---|---|
| The header | the page | the version, core on hover, the warning, the chip |
| Aide | the page, a dialog | four tabs ; « Contexte, limites, cache » comes from `session-gate` |
| The server | the `app` container | its version (`package.json`), core's (`core/VERSION`), the library list |
| The gateway | the `gateway` container | its version, and the offer of a signed release |
| GitHub | the internet, from the browser | the repository's tags, when the gateway has no release to say |

### The data

Nothing is kept : the numbers are read again on each load, the check's state lives in the page's
memory. Shapes : [DATA.md](DATA.md).

## Technical

<details>
<summary>Files, functions, formats, tests</summary>

### Files

- `web/version.js` — the header and the « Lancer / mettre à jour » tab : `parseVersion()`,
  `compareVersions()`, `newestTag()`, `updateFrom()` (the tags), `releaseFrom()` (the gateway's
  offer), `versionsLine()`, `launchCommands()`. `COMMANDS` and `UNIX_COMMANDS` are the one table
  of commands : the root READMEs repeat it word for word.
- `web/help.js` — Aide : its tabs, `anim:help` (« tab#section »), `NOTES` (the hand-written line
  per library), `LINKS`, `libraryRows()`.
- `web/version.css`, `web/help.css` — their style.
- Outside the feature : `/api/info` and `listLibraries()` in `server/server.mjs`,
  `/_gateway/version` in `gateway/gateway.mjs`, `/_gateway/update` in `gateway/update.mjs`, the
  panel in `web/update.js`.

### Formats

- A version : `x.y.z`, with or without `v` ; a pre-release (`0.3.0-rc.1`) is ignored.
- The answers of the server, the gateway and GitHub : [DATA.md](DATA.md).

### Tests

- `test/version/version.test.mjs` — version comparison, published commands, the gateway's version,
  `/api/info`, the page's CSP.
- `test/version/help.test.mjs` — `listLibraries()`, `/api/libraries`, the notes, the links, Aide in
  jsdom (opening, tabs, macOS / Linux commands, the real folder).
- `test/version/readme.test.mjs` — the root READMEs carry the panel's commands verbatim ; the
  relative links of the READMEs and `docs/*.md` resolve.
- `test/version/install.test.mjs` — the install scripts fetch what the panel names ;
  `compose-release.test.mjs` — `compose.release.yaml` is the dev `compose.yaml` with images.
- `test/core-split/page.test.mjs` — the warning, the chip and `releaseFrom()`.
- Not tested : the switch from the gateway to GitHub's tags, the real check against GitHub (offline
  in tests), and its 6-hour interval.

### Invariants

- The page never reads a fake tag : `applyTags()` is called by hand only, from the console.
- Core and the gateway carry the same number ; two numbers mean two installs mixed.

</details>
