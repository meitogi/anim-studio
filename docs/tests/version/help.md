> Français : [help.fr.md](help.fr.md)

# `test/version/help.test.mjs`

The Aide : its « Lancer / mettre à jour » tab, « Bibliothèques » and « Liens utiles ». Chapter : [README.md](README.md)

## `test/version/help.test.mjs`

`web/help.js` and `server/server.mjs`'s `listLibraries` in Node, `/api/libraries` on the real server in-process, and the Aide in jsdom with `web/index.html` and the page scripts it needs.

### `listLibraries : every toolkit dependency, with the installed version, licence and web page`

« Bibliothèques » tells the person and Claude what the toolkit really holds ; a wrong version or a dangerous link would mislead both.

<details><summary>Checks, data, limits</summary>

- **Checks** — seven rows, in order, with name, installed version, licence and web page : `three` 0.187.0 MIT `https://threejs.org/` ; `gsap` 3.15.2 (the installed one, not the pinned 3.15.1) with its own licence text and a page from `git+https://…` ; `culori` from `git+ssh://…` ; `not-installed` with empty fields ; `odd` whose `javascript:alert(1)` page is dropped ; `scp` from `git@github.com:…` ; `@fontsource/inter` `OFL-1.1`.
- **Data** — a toolkit `package.json` and a fake `node_modules` written in a temporary folder.
- **Limits** — one unsafe scheme tried (`javascript:`).
</details>

### `listLibraries : the engines first (Three.js, GSAP, PixiJS, lottie, d3), then the rest by name, icon sets, fonts last`

The list is read top-down : the engines an animation is built on must come first, fonts last.

<details><summary>Checks, data, limits</summary>

- **Checks** — the names come out as `three, gsap, pixi.js, lottie-web, d3, bezier-easing, culori, vite, @tabler/icons, lucide-static, simple-icons, @fontsource/bebas-neue, @fontsource/inter`.
- **Data** — a toolkit of 13 dependencies, none installed.
- **Limits** — the order only ; three packages in the « rest by name » group.
</details>

### `/api/libraries : the list, read once, behind the Origin check`

Reading every installed package is slow, and another site must not list what the studio holds.

<details><summary>Checks, data, limits</summary>

- **Checks** — a same-origin GET answers `[{ name: 'three', version: '0.187.0', license: 'MIT', homepage: '' }]` ; a second GET does not read again (1 read) ; a cross-site GET from `https://evil.example` answers 403.
- **Data** — the server in-process with a `libraries` stand-in that counts its calls.
- **Limits** — a `libraries` that throws is not tried ; the 403 case sends a foreign Origin and `cross-site` together.
</details>

### `notes : the main libraries have a line and a docs link ; every note names a toolkit package ; no version kept by hand`

The French lines and docs links of « Bibliothèques » are written by hand : they must not point at a package that left the toolkit.

<details><summary>Checks, data, limits</summary>

- **Checks** — 15 main names (`three`, `gsap`, `pixi.js`, … `@fontsource/`, `simple-icons`) each have a line and an `https://` docs link ; every note's key is a toolkit dependency (a key ending in `/` by prefix) ; `web/help.js` holds no quoted `x.y.z` ; `libraryRows` gives a font its family line, `papaparse` its docs, an unknown package an empty line and its installed version.
- **Data** — the real `NOTES`, `template/toolkit/package.json`, three inline rows.
- **Limits** — what the lines say is not checked ; a version in a template string would not be seen.
</details>

### `liens utiles : the asked ones, https`

The useful links were asked for one by one ; losing one, or an `http://` link, would go unnoticed.

<details><summary>Checks, data, limits</summary>

- **Checks** — for each of `polyhaven.com`, `kenney.nl`, `openverse.org`, `github.com/KhronosGroup/glTF-Sample-Assets`, the WebCodecs page of `developer.mozilla.org`, `mediabunny.dev`, `code.claude.com/docs`, some link contains it ; every link starts with `https://`.
- **Data** — `LINKS` from `web/help.js`.
- **Limits** — a substring match : a link that only contains the host's text passes ; labels are not checked.
</details>

### `aide : the header icon opens « Lancer / mettre à jour » ; « H » too ; Bibliothèques reads /api/libraries once`

The Aide is where a stuck person finds the line that installs, updates, stops or opens the studio.

<details><summary>Checks, data, limits</summary>

- **Checks** — the header's icon opens the dialog on « Lancer / mettre à jour » : the versions line `anim-studio ? · anim-studio core ?` with « Copier », « Installer ou mettre à jour » with the PowerShell install line and « Copier », the five labels « Ouvrir la page » … « Claude en console, si la page ne marche plus (demande le token) » ; « Coller ou changer le token » closes it and clicks the token badge once ; `/api/libraries` is fetched only when « Bibliothèques » opens, once in all, rows `three 0.187.0 MIT` with its line and « Docs » ; every link opens in a new tab with `noopener` ; `#help-links-list` has one item per link ; the « h » key reopens it.
- **Data** — `web/index.html` in jsdom ; a `fetch` stand-in answering `/api/libraries` with two rows and never answering `/api/info`.
- **Limits** — `/api/info` never answers, so only the `?` placeholders are shown ; « Copier » is found by its label, the clipboard is not used ; the dialog's `close` is replaced.
</details>

### `aide : on macOS / Linux, « Lancer / mettre à jour » shows install.sh and the terminal commands`

A Mac or Linux user given a PowerShell line could not install or update the studio.

<details><summary>Checks, data, limits</summary>

- **Checks** — on `MacIntel` and `Linux x86_64` the install line is `curl -fsSL …/install.sh | bash`, said for a terminal, and the five other lines are `UNIX_COMMANDS`' ; no ports note at the default port ; at `http://127.0.0.1:27000/` the Mac note says to put `ANIM_STUDIO_PORTS=27000-27002` before `bash`, the Windows one starts « Tes ports sont décalés : dans la même fenêtre PowerShell ».
- **Data** — `navigator.platform` and the page's address set per case.
- **Limits** — two Unix platform strings, one moved port ; Linux at a moved port is not checked.
</details>

### `aide : a failed read says so and retries on the next visit ; anim:help opens a given tab`

An empty « Bibliothèques » with no word would look like a toolkit with nothing in it.

<details><summary>Checks, data, limits</summary>

- **Checks** — the `anim:help` event with `libraries` opens that tab ; an HTTP 500 shows « Liste indisponible (HTTP 500) » ; leaving and coming back fetches again (2 fetches).
- **Data** — a `fetch` stand-in answering 500.
- **Limits** — a rejected fetch (network down) is not tried ; what a successful retry shows is not read.
</details>

### `aide : the commands name the studio's real folder when /api/info knows it, the default ones otherwise`

A studio installed elsewhere than the default folder needs commands that point at its real folder.

<details><summary>Checks, data, limits</summary>

- **Checks** — with no folder the lines are `COMMANDS` (Windows) or `UNIX_COMMANDS` (Mac) ; with `D:\Studio Kévin\anim-studio` the folder, stop, logs and console lines name it, quoted, the install and open lines stay as they are ; with `/Users/kev/Documents/anim-studio` the same four Mac lines name it bare ; with `/home/kev/Mes animations/anim-studio` the Linux folder and stop lines quote it ; the dialog's parts are built once, not twice.
- **Data** — an `/api/info` stand-in answering `{ version: '0.1.2', dir }` ; an accented path, a path with a space.
- **Limits** — Linux checks two lines ; a folder holding `"` or `$` is not tried ; a fixed 10 ms wait.
</details>
