> Français : [README.fr.md](README.fr.md)

# Session gate (`session-gate`)

![Three reasons lead to the notice, two clicks lead out](schema.png)

When going on in a session costs more or answers worse, the prompt box gives way to a short
notice : nothing is typed before one click. A new session takes a summary and the prompt you
had started ; « Continuer ici quand même » gives the box back.

## How it fits

Three reasons, the first that holds wins :

- **Example** : a conversation shipped with the studio (project « Exemples »). The button is
  « Refaire cet exemple » : a new session opens with the example's first prompt in the box, as
  it is, not sent. The example is not touched.
- **Cold** : no reply from Claude for longer than the prompt cache lasts (5 min or 1 h, 1 h
  when the reply does not say). The next message would make Claude re-read the whole
  conversation, about twice the cost.
- **Long** : the context is 60 % full or more. The red band at 80 % stays as before.

The way out for cold and long is « Nouvelle session avec un résumé » : the old session writes
one paragraph (what is done, what is left), the new session starts with it. While the notice
is up, « Joindre », dropping files and « Envoyer » are off.

**Drafts.** Every session keeps the prompt you started and did not send, in this browser : it
is back when you reopen the session or reload the page, and gone once sent. The notice shows
it with a small « Copier », and the new session opens with it in the box, not sent.

**The chips** under the box (context, 5 h, week, cache) : hovering shows the numbers, a click
opens Aide › « Contexte, limites, cache » at that chip's section.

## Technical

<details>
<summary>Files, functions, formats, tests</summary>

| File | Role |
|---|---|
| [web/gate-rule.js](../../../web/gate-rule.js) | `gateReason()` — `example`, `cold`, `long` or null ; `GATE_CONTEXT_AT` (60), `CACHE_TTL_DEFAULT` (60 min) |
| [web/gate.js](../../../web/gate.js) · [gate.css](../../../web/gate.css) | the notice in `#gate`, the composer's `.gated` state, the two ways out |
| [web/drafts.js](../../../web/drafts.js) | drafts per session id, the `anim:carry` hand-over into the next session's box |
| [web/usage-help.js](../../../web/usage-help.js) | the Aide's sections `help-context`, `help-limits`, `help-cache`, `help-gate` |
| [web/activity.js](../../../web/activity.js) | the chips ; a click sends `anim:help` « usage#<section> » |
| [server/sessions.mjs](../../../server/sessions.mjs) | `railSessions()` marks a delivered example `example: true` |

What the rule reads, all in the page : `state` (the session shown, busy), `context` (percent),
`cache` (last reply and its lifetime), `history` (the first user prompt, for a replay), and the
rail's list (`anim:sessions`, sent by app.js : `example`, and `lastModified` when no `cache`
message was seen, e.g. after a server restart). A running turn is never cold.
« Continuer ici quand même » lasts for the page's life ; for a cold session, until the next
reply. The summary is app.js's existing `handoff`.

Stored data : [DATA.md](DATA.md). Tests : `node --test test/session-gate/*.test.mjs` —
the rule's edges, drafts, the notice in jsdom, the Aide sections. The schema's source is
[schema.excalidraw](schema.excalidraw) (excalidraw.com or the app ; export dark, 2×).

The test book, each test explained (why, what it checks, its limits) : [tests/session-gate/](../../tests/session-gate/README.md)

</details>
