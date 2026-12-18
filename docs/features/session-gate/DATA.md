# Session gate — data

One thing is stored, in the browser only (never on the server, never in `work/`).

| Where | Key | Shape |
|---|---|---|
| `localStorage` | `anim-studio.drafts` | `{ "<sessionId>": { "text": string, "at": number } }` |

- `text` : the prompt typed in that session and not sent ; `at` : when it was last saved (ms).
- Written on every keystroke and on `pagehide` ; an empty text removes the entry ; sending
  removes it when the text sent is the draft (a plan's « Créer cette animation » does not).
- At most 50 entries (`DRAFTS_MAX`) : past that, the oldest `at` goes.
- A session that has no id yet (new, nothing sent) has no entry : its text stays in the box
  and is saved once the session gets its id.
- When the gate's way out carries a draft into a new session, the old session's entry is
  removed (the draft moved).

Not stored : « Continuer ici quand même » (memory of the page only, a reload gates again) and
the gate's reason (computed from the server's messages each time).

The server adds one field to `GET /api/sessions` rows : `example: true` for a conversation
delivered from `template/examples/` (its key is in `work/.anim-studio/delivered.json`).
