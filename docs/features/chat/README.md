> Français : [README.fr.md](README.fr.md)

# Chat (`chat`)

![The chat uploads attached files to work/uploads/ and sends the message over a WebSocket to the studio server, which feeds it to the session's Claude Code process ; Claude asks the model through the gateway, writes the transcript in claude/projects/, and the reply streams back to the chat](schema.png)

In Chat you write to Claude, attach files, and name a file or an animation with `@`. Claude's
reply appears as it is written ; its questions come as buttons, and « Stop » interrupts it. Up to
three sessions work at once ; each keeps its history, so it can be resumed later.

## How it fits

### The flow

The numbers are the schema's arrows.

1. **« Joindre »** — an attached or dropped file is uploaded to `work/uploads/` at once (a taken
   name becomes `name-2.ext`), and its `@uploads/…` mention is typed in the box. Nothing is sent yet.
2. **Message** — « Envoyer » (or Enter) sends the text over the page's WebSocket. The server
   refuses it when there is no token (the page then asks for one), or when three other sessions are
   already working : that text then goes back in the box.
3. **query()** — the server keeps one Claude Code process per session, started through the Agent
   SDK in `/work`, and feeds it the message. A message sent while Claude is still answering joins
   the same turn's queue.
4. **Asks the model** — Claude Code calls Anthropic's API ; its only way out is the gateway.
5. **Writes** — Claude Code writes the conversation to its transcript, `claude/projects/-work/<id>.jsonl` :
   opening a past session reads it back.
6. **The reply** — the text streams to every tab that shows this session, with one line per tool
   Claude uses. A question (AskUserQuestion) or a plan to approve comes as a card with buttons ; the
   answer goes back the same way. « Stop » interrupts the turn of the session on screen.

In the reply, a line « Animation prête : [titre](/animations/<nom>/) » becomes a card that opens it ;
« Page prête » and « Plan prêt » the same. `@` followed by an existing path becomes a chip that opens it : the editor, Aperçu, the page, or Fichiers.

### The parts

| Part | Where it runs | What it does |
|---|---|---|
| The composer | the page | the box, « Joindre », « Envoyer », « Stop », the `@` list |
| The messages | the page | Markdown drawn as text (never as HTML), cards, chips, question cards |
| The chat server | the `app` container | one record per session, the three-at-once limit, the questions waiting for an answer |
| Claude Code | the `app` container, one process per session | the model, the tools, the transcript |

### The data

The sessions' state (which is working, which question waits) lives in the server's memory only :
a restart of the studio starts with none working. What lasts is the transcript, written by Claude
Code, and the files in `work/uploads/`. Shapes : [DATA.md](DATA.md).

## Technical

<details>
<summary>Files, functions, formats, tests</summary>

### Files

- `server/chat.mjs` — `createChat()` and its `handle()` (one message at a time) ; `start()` (the
  `query()` options : `cwd` `/work`, `bypassPermissions`, partial messages, `canUseTool` for the
  questions and plans), `say()`, `refusal()`, `release()` (closes a session nobody shows),
  `childEnv()` (the token goes only into the child's environment). `MAX_RUNNING = 3`.
- `web/messages.js` — no DOM : `parseMessage()` (the card lines, ignored inside a code fence),
  `markdown()`, `mentionText()`, `splitMentions()`.
- `web/mentions.js` — the `@` list (search in `/work`, 12 rows, plus « Tes consignes » and « Mémoire de
  Claude »), the chips in messages, what a
  chip opens. `web/mentions.css` — its look.
- Outside the feature : `web/app.js` (the WebSocket client, the cards, « Stop »), `dropInChat()`
  in `web/files.js` (« Joindre »), `upload()` and `search()` in `server/files.mjs`, the `/ws`
  upgrade in `server/server.mjs`. Handoff, « Résumer maintenant », drafts and the chips under the
  box belong to `session-gate`.

### Formats

- The WebSocket messages, both ways, and the upload : [DATA.md](DATA.md).
- A WebSocket message is 1 MiB at most ; an upload 4 GiB.
- A project name : `^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$` ; a session id : a UUID.

### Tests

- The test book, each test explained (why, what it checks, its limits) : [tests/chat/](../../tests/chat/README.md)
- `test/chat/chat-background.test.mjs` — one query per session, « Stop » on the shown one only,
  the cap of three with the text given back, restart, move, forget, token change, handoff.
- `test/chat/chat-activity.test.mjs` — sub-agent rows, the context gauge, compact and handoff.
- `test/chat/messages.test.mjs`, `messages-pages.test.mjs` — card lines, fences ;
  `markdown-dom.test.mjs` — the Markdown drawn in the page.
- `test/chat/mentions.test.mjs`, `mention.test.mjs` — the `@` list, keys, chips, a dragged card.
- `test/shared/server.test.mjs` — no token, a streamed answer, an AskUserQuestion answer, resume,
  the token in the child's environment and never in the page.
- Not tested : the question and plan cards in the page (« Répondre », « Approuver », « Refuser »),
  a plan reply through `handle()`, the real `/ws` with a `send`, the 1 MiB limit, « Joindre »'s
  tray, the reconnect.

### Invariants

- No token, no turn ; never more than three sessions working at once.
- One `query()` per session ; « Stop » acts only on the session the tab shows.
- An answer is taken only for a question still waiting ; a question nobody answers is refused.
- A session that works, or runs a sub-agent, is never closed because nobody shows it.
- Chat uploads never overwrite, and never go into Claude's home.

</details>
