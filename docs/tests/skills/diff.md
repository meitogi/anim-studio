> Français : [diff.fr.md](diff.fr.md)

# `test/skills/diff.test.mjs`

The line diff of the Skills tab's « Comparer ». Chapter : [README.md](README.md)

## `test/skills/diff.test.mjs`

Unit : `lineDiff`, `foldKept` and `DIFF_CELLS_MAX` of `web/diff.js`, on inline texts.

### `lineDiff : kept, removed and added lines in reading order`

« Comparer » must show what changed between your skill and the new one, line by line, in order.

<details><summary>Checks, data, limits</summary>

- **Checks** — `a b c` against `a B c d` gives exactly ` a`, `-b`, `+B`, ` c`, `+d` ; `''` against
  `x` → `+x` ; `x` against `''` → `-x` ; the same text → ` same`.
- **Data** — inline strings.
- **Limits** — no CRLF and no trailing-newline case.
</details>

### `lineDiff : texts too big for the table are all removed then all added`

A huge skill must not freeze the page while comparing : past a size the diff gives up and shows
old then new.

<details><summary>Checks, data, limits</summary>

- **Checks** — for a text of `ceil(√DIFF_CELLS_MAX) + 1` lines against the same plus `more`, the
  first line is a removal and the last reads `more`.
- **Data** — generated lines `l0`… ; `DIFF_CELLS_MAX` from `web/diff.js`.
- **Limits** — only the first and last lines are checked, not that all are removed then added.
</details>

### `foldKept : long kept runs fold to a count, two lines of context around each change`

A one-line change in a long skill must show that line with a little context, not the whole file.

<details><summary>Checks, data, limits</summary>

- **Checks** — 20 lines with `l10` changed to `L10` fold to exactly `… 8`, ` l8`, ` l9`, `-l10`,
  `+L10`, ` l11`, ` l12`, `… 7`.
- **Data** — generated lines.
- **Limits** — one change in the middle : two close changes, or one at the start or end, are not
  tried.
</details>
