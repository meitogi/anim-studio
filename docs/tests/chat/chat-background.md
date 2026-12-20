> Français : [chat-background.fr.md](chat-background.fr.md)

# `test/chat/chat-background.test.mjs`

Several sessions at once : one query each, each tab on its own session, the cap, and what acts on one session only.

Chapter : [README.md](README.md)

## `test/chat/chat-background.test.mjs`

Unit : `createChat()` of `server/chat.mjs` with `slowQuery`, a stand-in for the SDK's query that streams words (`<id>-w0`, `<id>-w1`…) a few milliseconds apart, so turns overlap ; in-memory tabs record what each receives.

### `one query per session : opening another session cuts nothing ; Stop acts on the shown one only`

Switching to another session must not kill the answer running in the first, and « Arrêter » must stop only the one on screen.

<details><summary>Checks, data, limits</summary>

- **Checks** — two queries ; A is not closed when B opens, B has no `resume` ; Stop interrupts B only and the tab's last result is `{subtype:'error_during_execution', isError:true}` ; A then ends with one result and is closed ; no `A-w` word reaches the tab after the switch ; the status lists no A once closed, B not running.
- **Data** — `setup({words:60, delay:3})` ; each prompt plays init, a Bash call `echo <tag>`, 60 word deltas 3 ms apart, the full text, a result.
- **Limits** — timing-based (3 ms words, 3 s waits) ; the leak check is a substring search on joined text.
</details>

### `each client follows one session : X on A, Y on B, Z on A — no word, no tool of the other`

Two browser tabs on two sessions must never see each other's words or tools, and the token never reaches a tab.

<details><summary>Checks, data, limits</summary>

- **Checks** — X's deltas hold no `B-w` nor `Bash · echo B`, Y's no `A-w` nor `Bash · echo A` ; Y's end with `B-w39 `, X's and Z's with `A-w39 ` ; one result each for X and Y ; every query's env has `CLAUDE_CODE_OAUTH_TOKEN` = `fake-token`, and no tab's messages contain `fake-token`.
- **Data** — a stored history for A (`A go`) ; Y opens a new session and sends `B go` ; Z resumes A ; 40 words per turn.
- **Limits** — the token check searches the literal `fake-token` only ; Y's tool lines are filtered by `endsWith('B')`.
</details>

### `status : ids and flags only, to every tab ; a running session opened mid-turn shows its history, the streaming text, its pending question`

Every tab must know which sessions run or wait for an answer, and opening a busy session must show it as it is, mid-answer.

<details><summary>Checks, data, limits</summary>

- **Checks** — a status entry holds exactly `id`, `running`, `since`, `waiting` ; `waiting` is true and Y gets no `ask` of A's ; when Y opens A it gets the history `[A ASK, Avant la question.]`, `running: true` and the pending question `Quel fond ?` ; the answer `{'Quel fond ?':'Vert'}` reaches the tool as `updatedInput.answers` ; a third tab opening mid-message gets `streaming` starting `A-w0 A-w1 `, and streaming plus later deltas equal X's text from `A-w0` — nothing lost, nothing twice.
- **Data** — the stored history for A ; the stand-in calls `canUseTool('AskUserQuestion', …)` with a question offering Noir and Vert.
- **Limits** — the question flow goes through the stand-in's `canUseTool`, not the SDK's ; the mid-message moment depends on timing.
</details>

### `cap : at most ${MAX_RUNNING} turns at once ; a 4th is refused with the text back ; a message into a running session is queued`

The machine and the subscription would choke on too many answers at once ; a refused message gives its text back so nothing typed is lost.

<details><summary>Checks, data, limits</summary>

- **Checks** — with A, B, C running, D's send starts no fourth query and D gets `{type:'error', message: CAP_MESSAGE, text:'D go'}`, with `CAP_MESSAGE` mentioning `3 sessions` ; `A encore` sent into running A gives no error and shows as A's last user message ; once B is stopped, D's send starts the fourth query.
- **Data** — `setup({words:200, delay:3})`, so the three turns are still running when D sends.
- **Limits** — the queued `A encore` is never seen running ; the regex `3 sessions` breaks if `MAX_RUNNING` changes.
</details>

### `server restart : a fresh chat has no session running`

After a restart nothing runs any more ; the page must not show a session as busy.

<details><summary>Checks, data, limits</summary>

- **Checks** — the first status is `[{id:null, running:false, since:null, waiting:false}]`, the first state has `busy: false`, `running(A)` is false.
- **Data** — a new `createChat()` with no traffic.
- **Limits** — « restart » is a new object in memory : nothing is read back from disk.
</details>

### `sessionMoved : the moved session's own record ; running → restarts after its turn, idle → at once`

Moving a session to a project changes its working folder ; doing it mid-answer must not cut the answer.

<details><summary>Checks, data, limits</summary>

- **Checks** — moving running A to `nitrites` leaves it open, X's state says `project: 'nitrites'`, Y's (on B) still `null` ; A finishes its turn (one result) then closes ; moving idle B closes it at once ; A's next message starts a query with `resume` A and `additionalDirectories` `['/work/projects/nitrites']`.
- **Data** — A plays 80 words, other prompts 5.
- **Limits** — B's new project is not checked ; the folder path is asserted as a literal.
</details>

### `forget : every running session among ids refused ; an idle shown one gives way to a new empty session for its tabs only`

Deleting sessions must never delete one that is answering, and a tab showing a deleted session falls back to an empty one.

<details><summary>Checks, data, limits</summary>

- **Checks** — `forget([A,B,C,D])` returns `[A,B]` (running, refused) ; stopped C is closed ; C's tab gets only `reset` then a state with `sessionId: null` ; A's tab gets no `reset` and A's query stays open.
- **Data** — three 200-word turns, C stopped first ; D never started.
- **Limits** — what happens to D is not asserted.
</details>

### `tokenChanged : idle sessions closed at once ; running ones finish their turn, then restart with the new token`

A new token must reach every session without cutting an answer in progress.

<details><summary>Checks, data, limits</summary>

- **Checks** — after the token becomes `new-token`, idle A is closed at once, running B is not ; B ends its turn uninterrupted (one result) then closes ; B's next message starts a query with `resume` B and `CLAUDE_CODE_OAUTH_TOKEN` = `new-token`.
- **Data** — `getToken` reads a box the test changes ; B plays 80 words.
- **Limits** — the old token in the first queries is not checked.
</details>

### `handoff : the new session opens for the tabs that showed the old one ; a tab on another session is untouched`

« Nouvelle session » in one tab moves every tab on that session along, and leaves the other sessions' tabs alone.

<details><summary>Checks, data, limits</summary>

- **Checks** — X and X2 (both on A) each get one `reset`, a last state with no id (the new session, not sent yet), the one `{ type: 'compose', text: 'Le logo est fait ; il reste le fondu.' }`, and the user lines `['avant']` ; no third query (nobody sent the paragraph) ; Y (on B) gets no `reset`, `user`, `delta` or `compose` ; A's query is closed.
- **Data** — a separate inline stand-in, no streaming : each prompt gives a text (`ok <id>`, or the paragraph for `HANDOFF_PROMPT`) and a result.
- **Limits** — this stand-in is not `slowQuery` : the handoff during a streamed answer is not covered here.
</details>
