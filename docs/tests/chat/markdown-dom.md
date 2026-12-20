> Français : [markdown-dom.fr.md](markdown-dom.fr.md)

# `test/chat/markdown-dom.test.mjs`

Claude's replies as the page draws them : Markdown, copy icons, the « Session reprise » line, the working line.

Chapter : [README.md](README.md)

## `test/chat/markdown-dom.test.mjs`

Screen in jsdom : the real `index.html` with `copy.js` and `app.js` run as classic scripts, `messages.js` as it is, stand-ins for `layout.js` ; no server, messages fed through `app.js`'s own `receive()`, the clipboard a stub that records what it is given.

### `markdown dom : a streamed reply renders every construct while it streams, HTML stays text`

A reply must read well while it arrives, and HTML written by Claude must never run in the page.

<details><summary>Checks, data, limits</summary>

- **Checks** — a paragraph exists mid-stream (after 13 slices) ; at the end one bubble holding exactly the allowed elements and attributes, each heading, list, quote, table cell and alignment of the sample ; one result card `Nitrites`, while the card line inside a code block stays code ; no `img`, `script`, `a` or `iframe` ; the copy icon copies the exact code and its title becomes `Copié` ; inline `0.7` copies `0.7` without changing its text ; a delta after the end opens a second bubble with `npm test` as code.
- **Data** — `test/fixtures/markdown-sample.md` plus a fenced card line and a real card line, streamed in 37-character slices.
- **Limits** — jsdom : no layout, no scrolling, no real clipboard ; mid-stream is checked at one point.
</details>

### `markdown dom : a resumed session renders the assistant as Markdown and the user as plain text`

What the person typed must show exactly as typed, even when it looks like Markdown or HTML.

<details><summary>Checks, data, limits</summary>

- **Checks** — the user bubble's text is exactly `**pas du gras** <b>ni du HTML</b>` with no child element ; the assistant bubble passes the same full sample check as above.
- **Data** — a two-message `history` : that user text, and `test/fixtures/markdown-sample.md` as the reply.
- **Limits** — a history with a turn still running is not part of this test.
</details>

### `history : « Session reprise » after an idle session, none when it is opened mid-turn`

The « Session reprise » line says where an old conversation picks up ; it would be wrong inside an answer still being written.

<details><summary>Checks, data, limits</summary>

- **Checks** — an idle history shows `['Bonjour','Salut','Session reprise : la suite de la conversation continue ici.']` ; a running one shows `['Écris ALPHA','ALPHA-1']`, and the next delta extends the same bubble to `ALPHA-1 ALPHA-2`.
- **Data** — inline history objects and one delta.
- **Limits** — lines are compared by text, label and body together.
</details>

### `markdown dom : a 20 KB reply renders fast enough to re-render on every delta`

The page redraws the whole reply on each piece that arrives ; a slow renderer would freeze long answers.

<details><summary>Checks, data, limits</summary>

- **Checks** — the average of 20 one-space deltas after a reply of 20 000 characters or more is under 500 ms ; the time is printed as a diagnostic.
- **Data** — the sample repeated past 20 000 characters, sent as one delta.
- **Limits** — jsdom timing, not a browser's, and load-sensitive : re-run alone before calling it red ; nothing about the output is asserted.
</details>

### `markdown dom : a one-line code block gets its copy icon too`

A short command is the code people copy most ; it needs its icon like a long block.

<details><summary>Checks, data, limits</summary>

- **Checks** — clicking the icon copies exactly `['npm run build']`.
- **Data** — one delta holding a one-line fenced block.
- **Limits** — the icon's label and markup are not checked here.
</details>

### `copy : the « Vidéos » tab prompt has the same icon, which copies the exact prompt`

A video plan's prompt is meant to be pasted to Claude ; the copy must be the prompt, character for character.

<details><summary>Checks, data, limits</summary>

- **Checks** — the prompt box shows `Anime la molécule de nitrite :\n- rotation lente\n- fond <noir>`, its icon has the label `Copier`, and a click copies that exact text.
- **Data** — `plans.js` loaded on its own ; a fetch stub answering `/api/plans` with one plan ; the tab opened by an `anim:tab` event dispatched by hand.
- **Limits** — `tabs.js` is not loaded : the rest of the Vidéos tab is not checked.
</details>

### `copy : when the clipboard refuses, the icon says « Sélectionne et copie »`

When the browser refuses the clipboard, the person is told to copy by hand instead of believing it worked.

<details><summary>Checks, data, limits</summary>

- **Checks** — after the click, the icon's text is `Sélectionne et copie`.
- **Data** — a clipboard whose `writeText` rejects ; a one-line block `x`.
- **Limits** — the refusal path only.
</details>

### `working line : shown at the end of the chat while busy, with the tool in use, gone when idle`

The working line tells the person Claude is still at it, and with which tool ; it must not linger once done.

<details><summary>Checks, data, limits</summary>

- **Checks** — `busy: true` adds `.working`, its verb ending in `…` ; a tool `Write animations/titre/index.html` shows as its detail, the line staying last ; a following delta keeps it last with an empty detail ; `busy: false` removes it.
- **Data** — inline `state`, `tool` and `delta` messages.
- **Limits** — the verb itself is not checked, only its ellipsis.
</details>

### `history : a stopped turn (« [Request interrupted by user] ») is the quiet « Interrompu. » line, never a user bubble`

Claude Code writes a stopped turn into the session as a user message ; drawn as a bubble, it read as something the person typed.

<details><summary>Checks, data, limits</summary>

- **Checks** — a history with `[Request interrupted by user]` and `[Request interrupted by user for tool use]` between real messages renders `msg system` « Interrompu. » for both, the real user and assistant lines unchanged, in order.
- **Data** — inline history objects.
- **Limits** — only these two forms of the line ; a reworded line from a later CLI would show as a bubble again.
</details>
