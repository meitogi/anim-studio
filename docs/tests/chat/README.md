> Français : [README.fr.md](README.fr.md)

# Chat — the tests (`test/chat/`)

These tests protect the conversation with Claude : the server's relay between tabs and sessions,
the reply as drawn, the result cards, the « @ » citations. Units in Node (a scripted stand-in for
the Agent SDK) and screens in jsdom on the real `index.html`. Shared data :
`test/fixtures/markdown-sample.md`, `test/tabs-dom.mjs`.

Feature page : [chat](../../features/chat/README.md) · The book : [README.md](../README.md)

- [chat-activity](chat-activity.md) — unit, `server/chat.mjs` with a scripted SDK : the context gauge, compaction, « Nouvelle session », the Activité rows — 9 tests
- [chat-background](chat-background.md) — unit, `server/chat.mjs` with a streaming stand-in : several sessions at once, the cap, Stop, move, delete, token change — 9 tests
- [markdown-dom](markdown-dom.md) — screen in jsdom : a reply drawn as Markdown, copy icons, « Session reprise », the working line — 8 tests
- [mention](mention.md) — screen in jsdom : citing a file by dragging or « Ajouter au prompt », the Réglages request — 3 tests
- [mentions](mentions.md) — screen in jsdom and pure functions : the « @ » list, the chips, Fichiers' two roots — 17 tests
- [messages](messages.md) — unit, `web/messages.js` : the result cards and the Markdown parser — 12 tests
- [messages-pages](messages-pages.md) — unit, `web/messages.js` : the « Page prête » card — 2 tests
