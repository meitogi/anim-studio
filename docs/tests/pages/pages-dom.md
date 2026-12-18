> Français : [pages-dom.fr.md](pages-dom.fr.md)

# `test/pages/pages-dom.test.mjs`

The studio side of pages : the card and the list. Chapter : [README.md](README.md)

## `test/pages/pages-dom.test.mjs`

Screen in jsdom : the real `index.html` at `http://127.0.0.1:26300/` with `copy.js`, `app.js`,
`layout.js`, `pages.js` and `messages.js` (tabs from `test/tabs-dom.mjs`), `/api/pages`, the
preview and the WebSocket stubbed.

### `« Page prête » card : no live thumbnail, opens the page in its own tab of the side panel`

When Claude finishes a page, its card must open it beside the chat, sandboxed, and say whether it is
open.

<details><summary>Checks, data, limits</summary>

- **Checks** — the card has no iframe, thumb `PAGE`, info `pages/notes/` ; its button reads
  `Ouvrir à côté ›` then `Ouvert à côté` ; the click makes `iframe.page-frame[data-page="notes"]`
  in the shown side panel, tab `page:notes` selected, src `http://127.0.0.1:26301/pages/notes/`,
  sandbox exactly `allow-scripts allow-same-origin allow-forms allow-downloads` ; closing the tab
  removes the frame and the button reads `Ouvrir à côté ›` again.
- **Data** — `resultCard({ type: 'page', title: 'Carnet', name: 'notes' })`.
- **Limits** — the frame never loads : it is compared by its `src` ; any added sandbox token fails
  the test, on purpose.
</details>

### `Pages tab : the list from /api/pages, a click opens the page`

The Pages tab must list what Claude made and open a page on click.

<details><summary>Checks, data, limits</summary>

- **Checks** — after `refresh()`, one `.page-item` with `Carnet` and `pages/notes/` ; the click
  makes `notes` the current page, the tab reads `Carnet`, the list stays shown.
- **Data** — `/api/pages` answering `[{ name: 'notes', title: 'Carnet' }]`.
- **Limits** — one page : order and a page with no title are not tried.
</details>
