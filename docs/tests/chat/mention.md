> Français : [mention.fr.md](mention.fr.md)

# `test/chat/mention.test.mjs`

Citing a file of `/work` in the prompt box by dragging or by a button, without sending anything.

Chapter : [README.md](README.md)

## `test/chat/mention.test.mjs`

Screen in jsdom : the real `index.html` with `copy.js`, `app.js`, `tabs.js` (through `test/tabs-dom.mjs`), `files.js`, `gallery.js`, `params.js` and `messages.js` ; fetch answers a one-animation gallery and a small listing ; the WebSocket stub records what would be sent.

### `mention : a gallery card dragged onto the chat types @animations/<name>/ in the composer, uploads nothing`

Dragging an animation onto the chat must cite it, not upload a copy of it.

<details><summary>Checks, data, limits</summary>

- **Checks** — the card is draggable and carries only `{'application/x-anim-studio-path':'animations/nitrites-titre/'}` ; dragging over the chat adds `dragging` ; the drop makes the prompt `Regarde @animations/nitrites-titre/ `, focuses it, adds no attachment and sends nothing ; a drop of `Files` with no file changes nothing.
- **Data** — one animation `nitrites-titre` ; a hand-built `dataTransfer` (jsdom has none).
- **Limits** — a real file drop (an upload) is not exercised.
</details>

### `mention : « Ajouter au prompt » on a card and « @ » on a Fichiers row type the same text ; Fichiers rows drag their path, folders with /`

The gallery and Fichiers must cite a file the same way, so Claude gets the same path whichever was used.

<details><summary>Checks, data, limits</summary>

- **Checks** — « Ajouter au prompt » types `@animations/nitrites-titre/ ` and focuses the prompt ; the folder row drags `animations/`, the file row `notes.txt` ; the row's `@` (title `Ajouter au prompt`) appends `@notes.txt ` ; dropping the folder on the messages appends `@animations/ ` ; nothing is sent.
- **Data** — the root listing : a folder `animations`, a file `notes.txt`.
- **Limits** — this drop lands on the messages list, not on the prompt box.
</details>

### `compose : « Demander à Claude d'ajouter des réglages » puts the request after what is typed, on its own line, not sent`

The Réglages button prepares a request without wiping what the person was writing, and leaves the sending to them.

<details><summary>Checks, data, limits</summary>

- **Checks** — the button is hidden until the preview answers ; with no params the state reads `Aucun pour cette animation.` ; with `Fais-la plus lente.` typed, the prompt becomes that line, a line break, then `Ajoute des réglages (le plus possible : textes, couleurs, durées, vitesse, options) à l'animation @animations/nitrites-titre/index.html, avec register({ params, build }).`, caret at the end ; an empty prompt gets the request alone ; nothing is sent.
- **Data** — `preview-open` and `preview-params` (empty params) dispatched by hand.
- **Limits** — only the « no params » state ; trailing spaces typed are dropped, which the test pins.
</details>
