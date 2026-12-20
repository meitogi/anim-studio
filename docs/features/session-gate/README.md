> Français : [README.fr.md](README.fr.md)

# Session gate (`session-gate`)

![Three reasons lead to the notice, two clicks lead out](schema.png)

When going on in a session costs more or answers worse, the prompt box gives way to a short
notice : nothing is typed before one click. A new session takes a recap (the studio's, free,
or Claude's, one reread) and your unsent prompt ; « Continuer ici » gives the box back.

## How it fits

Three reasons, the first that holds wins :

- **Example** : a conversation shipped with the studio (project « Exemples »). The button is
  « Refaire cet exemple » : a new session opens with the example's first prompt in the box, as
  it is, not sent. The example is not touched.
- **Cold** : no reply from Claude for longer than the prompt cache lasts (5 min or 1 h, 1 h
  when the reply does not say). The next message would make Claude re-read the whole
  conversation, about twice the cost.
- **Long** : the context is 60 % full or more. The red band at 80 % stays as before.

For cold and long, two ways resume in a new session, the free one first :

- **« Récap du studio »** — free, no Claude call : the studio writes the recap
  itself from the stored conversation (the files of /work the session wrote or edited, at most
  15, the last 3 prompts, the session's title). The new session opens with it in the box.
- **« Résumé de Claude »** — in orange, its cost on hover, « ≈ une relecture de la
  conversation » : the old session writes one paragraph (what is done, what is left), the new
  session opens with it in the box. On a cold cache Claude rereads the whole conversation once to write
  it, the price of continuing ; on a long session whose cache the page knows is still warm, the
  hover says « surtout lue depuis le cache ».
- **« Continuer ici »** — gives this session's box back ; on a cold session the hover says the
  next message costs about twice as much.

The three buttons fit on one line, short labels ; each one's detail is its `title` (hover) and a hidden text it names with
`aria-describedby` (keyboard, screen readers) ; with a draft, the recap's detail ends « Ton
brouillon suit. ».

Either way the text is not sent : it waits in the new session's box, the caret at its end, for
you to edit and send — nothing is asked of Claude until you do. The box grows with it, up to 10
lines.

While the notice is up, « Joindre », dropping files and « Envoyer » are off.

**Drafts.** Every session keeps the prompt you started and did not send, in this browser : it
is back when you reopen the session or reload the page, and gone once sent. The notice shows
it with a small « Copier », and the new session opens with it in the box, not sent, after the
recap or the summary (a blank line between).

**The chips** under the box (context, 5 h, week, cache) : hovering shows the numbers, a click
opens Aide › « Contexte, limites, cache » at that chip's section.

## Technical

<details>
<summary>Files, functions, formats, tests</summary>

| File | Role |
|---|---|
| [web/gate-rule.js](../../../web/gate-rule.js) | `gateReason()` — `example`, `cold`, `long` or null ; `GATE_CONTEXT_AT` (60), `CACHE_TTL_DEFAULT` (60 min) |
| [web/gate.js](../../../web/gate.js) · [gate.css](../../../web/gate.css) | the notice in `#gate`, the composer's `.gated` state, the ways out (`anim:recap`, `anim:handoff`) |
| [web/drafts.js](../../../web/drafts.js) | drafts per session id, the `anim:carry` hand-over into the next session's box, the server's `compose` put before it |
| [web/usage-help.js](../../../web/usage-help.js) | the Aide's sections `help-context`, `help-limits`, `help-cache`, `help-gate` |
| [web/activity.js](../../../web/activity.js) | the chips ; a click sends `anim:help` « usage#<section> » |
| [server/sessions.mjs](../../../server/sessions.mjs) | `railSessions()` marks a delivered example `example: true` |
| [server/chat.mjs](../../../server/chat.mjs) | `studioRecap()` — the free recap from `getSessionMessages()` ; the `recap` and `handoff` messages open the new empty session and send its viewers `{ type: 'compose', text }` (`openWith()`) |

What the rule reads, all in the page : `state` (the session shown, busy), `context` (percent),
`cache` (last reply and its lifetime), `history` (the first user prompt, for a replay), and the
rail's list (`anim:sessions`, sent by app.js : `example`, and `lastModified` when no `cache`
message was seen, e.g. after a server restart). A running turn is never cold.
« Continuer ici » lasts for the page's life ; for a cold session, until the next
reply. The summary is app.js's existing `handoff`. The recap is the `recap` message : the
server reads the session's messages and its title (`getSessionInfo()` : custom title, else
summary), builds the text and opens the new session with it — the old session runs no turn.
Both end in `openWith()` : `reset`, `state`, `activity` of the new empty session, then
`compose` with the text, to the clients that showed the old one ; no `say()`, so no run starts
until the person sends. drafts.js writes `compose` at the start of the box, the carried draft
after a blank line, and puts the caret at the end.
The warm wording needs a `cache` message with a known lifetime, still within it.

Stored data : [DATA.md](DATA.md). Tests : `node --test test/session-gate/*.test.mjs` —
the rule's edges, drafts, the notice in jsdom, the studio recap, the Aide sections. The schema's source is
[schema.excalidraw](schema.excalidraw) (excalidraw.com or the app ; export dark, 2×).

The test book, each test explained (why, what it checks, its limits) : [tests/session-gate/](../../tests/session-gate/README.md)

</details>
