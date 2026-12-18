> Français : [readmes.fr.md](readmes.fr.md)

# `test/version/readme.test.mjs`

The READMEs show the very commands the Aide gives, and the docs' links resolve. Chapter : [README.md](README.md)

## `test/version/readme.test.mjs`

Text check : `README.md`, `README.fr.md`, `CHANGELOG.md`, the top-level `docs/*.md`, compared with `COMMANDS` and `UNIX_COMMANDS` of `web/version.js`. The first three tests sit in a loop over `README.md` and `README.fr.md` : each runs twice, `${name}` being the file.

### `${name} : the install / update line is COMMANDS' own, alone on its line`

A README whose install line drifted from the Aide's would install from a wrong address, or not at all.

<details><summary>Checks, data, limits</summary>

- **Checks** — the PowerShell install command, as a whole line, appears at least twice (install, update).
- **Data** — `COMMANDS` ; the README read from the repo root.
- **Limits** — « at least twice » does not say which two places ; a trailing space fails it.
</details>

### `${name} : the macOS / Linux commands are UNIX_COMMANDS' text, verbatim`

The same promise for Mac and Linux : what the README shows is what the Aide shows.

<details><summary>Checks, data, limits</summary>

- **Checks** — the `install.sh` line, as a whole line, appears at least twice ; every other Unix command appears in backticks.
- **Data** — `UNIX_COMMANDS` ; the README.
- **Limits** — presence anywhere in the file, whatever the section.
</details>

### `${name} : every other command is COMMANDS' text, verbatim`

The open, folder, stop, logs and console lines a Windows user copies must be the ones that work.

<details><summary>Checks, data, limits</summary>

- **Checks** — every Windows command other than the install line appears in backticks.
- **Data** — `COMMANDS` ; the README.
- **Limits** — presence only, the section is not checked.
</details>

### `relative links of the READMEs and docs/*.md resolve`

A link to a moved doc is a dead end for the reader, and nothing else would notice it.

<details><summary>Checks, data, limits</summary>

- **Checks** — every inline `](target)` link with no scheme, in the two READMEs, `CHANGELOG.md` and each top-level `docs/*.md`, points at a file that exists (anchor dropped, decoded) ; the list of missing ones is `[]`.
- **Data** — the files as they are in the repo.
- **Limits** — anchors are not checked ; reference-style links and links holding a space are skipped ; `docs/` sub-folders are not read (the gate's doc-refs check covers them).
</details>

### `the English example files keep the French prompts of the French ones, verbatim and in order`

The prompts are given to Claude in French in both languages : a translated prompt would make another animation.

<details><summary>Checks, data, limits</summary>

- **Checks** — the plain ```` ``` ```` blocks of `docs/EXAMPLES`, `docs/EXAMPLES-SIX` and `docs/EXAMPLES-SHOWCASE` : 18 in the French files, the same 18, in order, in the English ones.
- **Data** — the six example pages.
- **Limits** — a block with a language tag is not collected ; 18 is written in the test.
</details>
