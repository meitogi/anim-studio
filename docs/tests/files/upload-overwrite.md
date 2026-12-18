> Français : [upload-overwrite.fr.md](upload-overwrite.fr.md)

# `test/files/upload-overwrite.test.mjs`

« Envoyer des fichiers » on a name the folder already holds. Chapter : [README.md](README.md)

## `test/files/upload-overwrite.test.mjs`

Screen in jsdom : the real `index.html` with `web/confirm.js` and `web/files.js`, `fetch` answering
a folder that holds `a.txt`, and a fake `XMLHttpRequest` that records each upload.

### `an existing name opens the studio dialog, and « Annuler » sends nothing`

Sending a file whose name is taken must ask first, in the studio's own dialog, and « Annuler » must
leave the folder as it was.

<details><summary>Checks, data, limits</summary>

- **Checks** — after picking `a.txt`, a `dialog.confirm-dialog` is open, says
  `« a.txt » existe déjà dans ce dossier`, its buttons are exactly `Annuler`, `Remplacer` ; after
  Annuler the dialog is gone, nothing sent, no progress row, the browser's `confirm()` called 0 times.
- **Data** — the listing `{ name: 'a.txt', kind: 'file' }` ; the picked `File(['neuf'], 'a.txt')` ;
  `showModal` / `close` shimmed.
- **Limits** — jsdom's dialog is a shim, not the native one ; the fake upload finishes at once, so
  progress and failure are not exercised.
</details>

### `« Remplacer » sends the file with overwrite`

« Remplacer » must really replace the file, with its content.

<details><summary>Checks, data, limits</summary>

- **Checks** — exactly one request : `POST`, `/api/files/upload?dir=&name=a.txt&overwrite=1`, body
  `neuf`.
- **Data** — as above.
- **Limits** — the body is compared as text, not bytes ; the root folder only.
</details>

### `a new name is sent without asking, and without overwrite`

A file with a new name must go straight up, without a needless question and without the right to
replace.

<details><summary>Checks, data, limits</summary>

- **Checks** — after picking `b.txt` no dialog ; the first request's URL is exactly
  `/api/files/upload?dir=&name=b.txt`.
- **Data** — as above.
- **Limits** — the number of requests is not asserted.
</details>
