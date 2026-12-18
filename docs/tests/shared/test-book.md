> Français : [test-book.fr.md](test-book.fr.md)

# `test/shared/test-book.test.mjs`

This book, kept in step with the tests : a test with no entry, or an entry with no test, fails `npm test`. Chapter : [README.md](README.md)

## `test/shared/test-book.test.mjs`

`scripts/test-book.mjs` run as a child process, on this checkout and on small trees made up in a temporary folder.

### `the real book : every test and every browser suite has its entry, in both languages`

Without it the book would rot at the first new test, and nobody would see it.

<details><summary>Checks, data, limits</summary>

- **Checks** — `test-book.mjs --check` on the checkout exits 0 and prints exactly `missing, stale or empty entries : 0`.
- **Data** — this checkout : `test/` and `docs/tests/`.
- **Limits** — an entry is « filled » when it has a first line and a `<details>` : whether its text is true is the reader's job, and the fact-check's.
</details>

### `a whole made-up book has no problem ; the count names each folder`

Shows a book in the documented form passes, backticks in a test's name included.

<details><summary>Checks, data, limits</summary>

- **Checks** — on the made-up tree the script exits 0 and prints `browser : 1 files, one entry each`, `chat : 1 files, 2 tests`, and 0 problems.
- **Data** — a test file with `sends` and ``a `quoted` one's`` (written in double quotes), a browser suite, the runner, a fixture, and the six pages of a small book.
- **Limits** — one feature folder, one suite.
</details>

### `a missing, stale or empty entry, a page with no twin and unnamed data are each named`

Proves each kind of gap is caught, named with its page and line, so the real book's green means something.

<details><summary>Checks, data, limits</summary>

- **Checks** — exit 1 and exactly nine lines, in order : an entry for `test/browser/tabz.mjs`, which is no suite ; an entry for a test that is gone (line 14 of the made-up `chat.md`) ; `tabs.mjs` and `receives` with no English entry ; an entry with no `<details>` (line 3 of its `chat.fr.md`) ; `receives` with no French entry ; `extra.md` with no twin ; the French index not naming `test/browser/run.mjs` nor `test/fixtures/sample.md`.
- **Data** — the made-up book of the previous test, changed in five places.
- **Limits** — a second entry for the same test is not tried.
</details>

### `--skeleton prints the headings of a folder, and names an unknown one`

A new test file gets its headings printed, so writing its entries starts from the exact names.

<details><summary>Checks, data, limits</summary>

- **Checks** — `--skeleton chat` prints the file heading and both test headings, the backticked name in a double-backtick span ; `--skeleton chatt` exits 2 with `no such folder : chatt — the folders : browser, chat`.
- **Data** — the made-up test files.
- **Limits** — one folder.
</details>
