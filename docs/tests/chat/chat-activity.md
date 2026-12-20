> Français : [chat-activity.fr.md](chat-activity.fr.md)

# `test/chat/chat-activity.test.mjs`

The context gauge, compaction, « Nouvelle session » and the Activité rows, on the server side.

Chapter : [README.md](README.md)

## `test/chat/chat-activity.test.mjs`

Unit : `createChat()` of `server/chat.mjs` with `scriptedQuery`, a stand-in for the Agent SDK's query (an async iterator, `interrupt()`, `close()`, `getContextUsage()`), fed messages shaped like the SDK's own ; one in-memory tab records what the server sends.

### `activity : two sub-agents, their last steps, then done and failed`

Without it, the Activité panel could show sub-agents stuck « running », or mix their steps into the main reply.

<details><summary>Checks, data, limits</summary>

- **Checks** — the first two rows are `['toolu_ag_1','agent','Premier agent','general-purpose','running']` and the second agent's (`Explore`) ; a row's last step reads `Bash · sleep 2; echo sub` or the sub-agent's text collapsed and cut ; at the end row 1 is `done`, row 2 `failed`, `ended >= started` ; no `delta` reached the tab ; the tool lines are `['Agent · Premier agent','Agent · Second agent']`.
- **Data** — the prompt `lance deux sous-agents` plays init, two `Agent` tool calls, two `task_started` (backgrounded), a Bash call and a text tagged with the agents' `parent_tool_use_id`, the result, then one completed and one failed `task_notification`.
- **Limits** — the SDK messages are hand-built, not a real CLI run ; `ended` is checked by type and order only ; a sub-agent's text is checked absent from `delta` only.
</details>

### `activity : a background Bash and a task the SDK alone reports ; ambient tasks are left out`

Keeps the Activité panel to what the person launched : background commands and monitors, not the plain commands nor Claude Code's own ambient tasks.

<details><summary>Checks, data, limits</summary>

- **Checks** — the last rows are exactly `['toolu_bg_1','task','Attente en fond','done','']` and `['mon1','task','Surveille le rendu','failed','3 images rendues']` ; the foreground Bash and the `ambient` task are absent ; a `stopped` notification shows as `failed`.
- **Data** — the prompt `BG` : a Bash call with `run_in_background: true`, a plain `ls`, three `task_started` (local_bash, monitor, ambient), a `task_progress` « 3 images rendues », then completed and stopped notifications.
- **Limits** — only the final row set is asserted, not the rows in between.
</details>

### `activity : the next turn drops what ended and keeps what runs ; a late tab gets the list`

Without it, finished tasks would pile up turn after turn, and a tab opened later would see an empty Activité panel.

<details><summary>Checks, data, limits</summary>

- **Checks** — after turn `un` the states are `['running','done']` ; a tab attached afterwards gets the ids `['toolu_a','toolu_b']` ; after turn `deux` only `['toolu_a','running']` is left ; after `new` the rows are `[]`.
- **Data** — turn `un` : an `Agent` call with no task event and a `Task` call that completes ; any other prompt gives only a result.
- **Limits** — an agent that never reports stays « running » forever, and the test pins that ; the `new` case does not check the query was closed.
</details>

### `activity : an Agent call that fails at launch is marked failed`

A sub-agent that never starts (an unknown type) must not sit in Activité as running.

<details><summary>Checks, data, limits</summary>

- **Checks** — the last rows are `[['toolu_x','failed','nope']]` (id, state, sub-agent type).
- **Data** — an `Agent` call with `subagent_type: 'nope'`, answered by a `tool_result` with `is_error: true` and `Agent type not found`.
- **Limits** — the error text is not shown in the row nor asserted.
</details>

### `context : read after each turn, sent to a late tab, refreshed on compaction`

The context chip is how the person sees a session filling up ; this keeps its numbers true after a turn and after « Compacter ».

<details><summary>Checks, data, limits</summary>

- **Checks** — after `bonjour` the gauge is `{used:170000, max:200000, percent:85}`, and a late tab gets the same ; on `compact` the SDK receives `/compact`, the tab shows no extra user message, `compacted` carries `{trigger:'manual', preTokens:170000, postTokens:2923}`, the gauge becomes `{used:9000, percent:5}`, one query only.
- **Data** — the stand-in's `getContextUsage()` returns the run's `used` (170 000, or 9 000 after `/compact`) out of 200 000 ; `/compact` plays a `compact_boundary` message.
- **Limits** — the numbers come from the stand-in ; Claude Code's automatic compaction is not exercised.
</details>

### `compact and handoff wait for the end of the running answer`

Compacting or handing off in the middle of an answer would cut it ; the studio refuses and says why.

<details><summary>Checks, data, limits</summary>

- **Checks** — while turn `long` runs, `compact` and `handoff` send nothing to the SDK (prompts stay `['long']`) and the tab gets twice `Attends la fin de la réponse en cours.`
- **Data** — a script that yields only `init`, so the turn never ends.
- **Limits** — proves the refusal only : nothing is queued, and the case where the turn then ends is not run.
</details>

### `handoff : the session writes its paragraph, a new empty session gets it in its box, unsent`

« Nouvelle session » must carry the work over : the old session sums it up, the new one opens with that summary in its box, and Claude is asked nothing more until the person sends it.

<details><summary>Checks, data, limits</summary>

- **Checks** — the old query got `['avant', HANDOFF_PROMPT]` and is closed ; still one query (none gets the paragraph) ; after the one `reset` come `state` (id `null`), `activity`, then `{ type: 'compose', text: 'On a fait le logo animé dans /work/anims/logo ; il reste le fondu de fin.' }` (trimmed) ; the `user` lines are `['avant']` (neither the handoff prompt nor the paragraph) ; once the tab sends `<paragraph>\n\nla suite`, a second query starts with no `resume` and that text as its only prompt.
- **Data** — `HANDOFF_PROMPT` from `server/chat.mjs` ; the stand-in answers it with the paragraph padded with spaces and a newline.
- **Limits** — the new session's id is not asserted ; the box itself is the page's (`test/session-gate/gate-page.test.mjs`).
</details>

### `handoff : an empty reply keeps the session and says so`

If the summary cannot be written, the person keeps the session they had instead of landing in an empty one.

<details><summary>Checks, data, limits</summary>

- **Checks** — still one query, no `reset`, and the last error is `Le résumé pour la nouvelle session n'a pas pu être écrit.`
- **Data** — the handoff prompt answered by an error result with no text.
- **Limits** — a successful result with empty text is not tried, only the error result.
</details>

### `resume : the gauge is read from the resumed session before any turn`

Reopening a session should show how full it is right away, without sending Claude anything.

<details><summary>Checks, data, limits</summary>

- **Checks** — the query is opened with `resume` = the session id, no prompt is sent, and the tab gets `[{type:'context', used:40000, max:200000, percent:20}]`.
- **Data** — the session id `11111111-2222-3333-4444-555555555555` ; the stand-in's default 40 000 tokens ; an empty stored history.
- **Limits** — the resumed history itself is empty here, so its replay is not checked.
</details>
