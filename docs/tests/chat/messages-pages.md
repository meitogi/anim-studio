> Français : [messages-pages.fr.md](messages-pages.fr.md)

# `test/chat/messages-pages.test.mjs`

The « Page prête » line, the card that opens a page Claude made.

Chapter : [README.md](README.md)

## `test/chat/messages-pages.test.mjs`

Unit : `parseMessage()` of `web/messages.js`, called directly, no DOM.

### `messages : « Page prête » lines become page cards, in the variants Claude writes`

Without the card, a page Claude built is only a link the person has to find by hand.

<details><summary>Checks, data, limits</summary>

- **Checks** — `Voilà ton outil.` then the line give text and `{type:'page', title:'Carnet de tournage', name:'carnet'}` ; four variants (bold, no final slash, `index.html.` in lower case, `c%61rnet`) each give `{type:'page', title:'Carnet', name:'carnet'}`.
- **Data** — inline strings.
- **Limits** — one encoded character tried ; the card's look is not checked.
</details>

### `messages : a page link that leaves its folder, points elsewhere or sits in a sentence stays text`

A page card must only open a page of `/work/pages`, never a path climbing out of it.

<details><summary>Checks, data, limits</summary>

- **Checks** — seven inputs stay one text each : `/pages/../CLAUDE.md`, `/pages/%2e%2e/`, `/pages/a%2Fb/`, an outside host, `/pages/x/autre.html`, the line inside a sentence, the line inside a closed fence.
- **Data** — inline strings.
- **Limits** — an open fence and double encoding are not tried.
</details>
