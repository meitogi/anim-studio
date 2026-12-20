> Français : [chat-and-sessions.fr.md](chat-and-sessions.fr.md)

# Chat and sessions

The chat, the sessions rail, the projects, Claude's own files and the token badge, in a real browser.
Chapter : [README.md](README.md)

## `test/browser/activity-page.mjs`

Shows the activity strip, the context warning and the usage chips as they look, so a layout regression is seen in the pictures.

<details><summary>Checks, data, limits</summary>

- **Drives** — `/` with no token : user, reply, context and activity messages fed through the page's `receive` (nothing reaches a server) ; the strip opened ; context at 84 % with a compaction, « Nouvelle session » clicked ; the context, limit and cache chips opened at four sizes, then an expired cache.
- **Checks** — the strip `#activity` is shown, and the warning `#context-warning` at 84 %. The rest is pictures, judged by eye.
- **Data** — the running studio ; fake messages only, nothing written.
- **Limits** — a strip with the wrong number of rows, or a gauge that does not read 46 %, passes ; the chips' bubbles are not read at all.
</details>

## `test/browser/background.mjs`

Keeps three sessions working at once : each streams into its own chat, a question waits, a fourth is refused with the text kept.

<details><summary>Checks, data, limits</summary>

- **Drives** — `/` on the mock stack : sessions A and B stream (`SLOW-<tag>`), the view switches between them ; `ASK` in a third ; `SLOW-E` once three run ; the question answered ; a reply moves a row to the top.
- **Checks** — A's row is `running` while B runs ; A's words grow while shown and no `B-` word lands in A's chat, and the reverse ; the question row reads `waiting` ; the cap message `Claude travaille déjà dans 3 sessions`, the box still holds `SLOW-E`, no fourth session in the URL ; opening a row moves nothing in the rail, and the replied row is first.
- **Data** — the stack with `test/compose.mock.yaml` (the scripted mock API) ; a fake token posted when the server has none ; the sessions it starts stay as transcripts.
- **Limits** — words are counted, a reply that never ends is not seen ; the recorded video is not asserted ; the cap is checked once.
</details>

## `test/browser/delete-sessions.mjs`

Proves a deleted session is really gone from disk — one, several by selection, or a project with its sessions — and nothing else is.

<details><summary>Checks, data, limits</summary>

- **Drives** — a fresh `/` : a row's `⋯` › `Supprimer…` ; `Sélectionner`, a box, Maj+clic, the bar's `Supprimer` ; a project `Jetable projet` with two sessions, deleted with its box ticked. OK each time.
- **Checks** — the confirm reads `Supprimer la session « Jetable 1 » ?` with « définitif » ; the row and its `<id>.jsonl` are gone, « Jetable 2 » stays ; the bar reads `3 sélectionnées`, then `4 sélectionnées` once « Jetable 2 » is ticked, and the confirm reads `Supprimer 4 sessions ?` with « définitif » and « Jetable 3 » ; the project box is unticked by default and reads `Supprimer aussi ses 2 sessions (historique effacé)` ; the project leaves `/api/projects`.
- **Data** — `claude/projects/-work` with one real transcript at least ; writes copies of it named `Jetable n` and a project `Jetable projet` (through the page's API), and deletes them.
- **Limits** — only `-work` is searched for leftovers ; a failed run leaves `Jetable n` sessions behind ; the selection step deletes « Jetable 2 » (4 selected) only if the first step ran in the same process, else 3.
</details>

## `test/browser/mentions.mjs`

Keeps `@` mentions working in the real page : the list finds folders first, drills into them, and chips in the chat open what they name.

<details><summary>Checks, data, limits</summary>

- **Drives** — `/` with no token : an upload seeded ; `Reprends le titre de @nitr` typed, ArrowDown ; the animation's folder row clicked ; a user message with four `@` paths (one unknown) and a reply with two paths and one in code, fed through `receive`, the animation chip clicked.
- **Checks** — the search finds `animations/nitrites-s01-titre` ; the first row is a folder, and its folder comes before `exports/nitrites-s01-titre.webm` (if listed) ; the narrow list stays inside the window ; the prompt ends with `@animations/nitrites-s01-titre/` and the list shows `animations/nitrites-s01-titre/index…` ; three user chips and two reply chips, `@inconnu/rien.png` stays plain text and the code is non-empty ; the chip opens Aperçu (side panel shown, tab `preview`).
- **Data** — `work/animations/nitrites-s01-titre/` ; writes `uploads/note de tournage.txt`, which stays.
- **Limits** — chips are counted, their paths are not compared ; the list's length is not checked.
</details>

## `test/browser/projects.mjs`

Keeps projects whole in the page : groups in the rail, the project's `CLAUDE.md` edited beside, a conflict when the file changes on disk, the « only this project » filter.

<details><summary>Checks, data, limits</summary>

- **Drives** — seeds two projects and moves three sessions ; the rail and the project band ; the `CLAUDE.md` editor, the file rewritten behind it, « Recharger » ; the editor closed unsaved ; « Déplacer vers… » ; a refused project delete ; Galerie's `Uniquement du projet en cours` ; searches in Galerie, Pages, Vidéos.
- **Checks** — the groups read `Nitrites (2) | Ultra-transformés (1) | Sans projet…` ; the editor holds `vert sapin` ; the unsaved dot, the conflict bar, then `sous-titres` after Recharger ; « Fermer sans enregistrer ? » and the disk without `Musique` ; the folded rail hides the list and « Nouveau projet », and the refused delete leaves the project ; one card with the filter ; searching `nitrite` shows exactly the cards that contain it ; `zzz` gives « Aucune animation ne correspond » and « Aucun plan ne correspond ».
- **Data** — `work/` (`videos/nitrites/PLAN.md` expected, for the Vidéos picture) ; creates the two projects, moves sessions into them, writes `projects/nitrites/CLAUDE.md` (rewritten, then restored) and tags `nitrites-s01-titre` ; they stay.
- **Limits** — the move menu is returned, not compared ; the one-card count holds only for this seed ; the refusal text, the Pages and Vidéos search results are not asserted ; a failure mid-conflict leaves the `sous-titres` line in the file.
</details>

## `test/browser/folders.mjs`

Keeps Fichiers' two roots right : « Mes fichiers » without the plumbing, Claude's home with its memory, and `@` reaching « Tes consignes ».

<details><summary>Checks, data, limits</summary>

- **Drives** — `/` then Fichiers : the hidden-files switch, `Claude` unfolded, `memory/MEMORY.md` and `CLAUDE.md` opened ; `Relis @consig` and a bare `@` typed.
- **Checks** — the roots `Mes fichiers / Claude`, the first open ; `.claude`, `.env`, `package.json`, `node_modules`, `.anim-studio` and the lock files hidden while `animations`, `exports`, `pages`, `uploads`, `videos` show, `.claude` shown with the switch ; no delete and no `@` at Claude's top level, delete on the memory files ; `MEMORY.md` holds `vert sapin` under `claude/memory/MEMORY.md` ; `CLAUDE.md` holds `Mes consignes` ; `@` lists « Tes consignes » and « Mémoire de Claude ».
- **Data** — writes (overwrites) two memory notes, `MEMORY.md` and `couleurs.md`, in `claude/memory/` (they stay) ; reads `claude/CLAUDE.md`.
- **Limits** — the hidden list is a list of known names : a new internal file that leaks into « Mes fichiers » passes ; the editor is never saved and nothing is deleted.
</details>

## `test/browser/page-jsdom.mjs`

Runs the page against the real stack and the mock API, with no browser : token refused, a reply streamed, a question answered, Stop, a refused site counted.

<details><summary>Checks, data, limits</summary>

- **Drives** — jsdom loads `/` of the running stack and runs `app.js` : a fake token submitted, the token's expiry text computed, a message streamed, `ASK fond` answered « Noir », `SLOW` stopped, a second session reopened, a `curl` to a refused host run through `docker compose exec`.
- **Checks** — the Network link ends in `:26302/` ; the fake token gives `refused`, an empty field, no token in the DOM ; no expiry gives an estimation with `01/12/2027`, seven days left gives `warn` and `7 j` ; `Réponse simulée` ; « Noir » echoed and the card locked ; `Interrompu.` and nothing after ; `Session reprise` ; the Network counter above 0.
- **Data** — the stack with `test/compose.mock.yaml` ; the fake token is posted to the stack's `/api/token`, and the sessions started stay ; `jsdom` from the `JSDOM` variable ; the `docker` command.
- **Limits** — no CSS, no layout, no pixels ; without docker the last step fails only after 15 s, its error swallowed ; the expiry text is computed by calling the page's function, not through the token API.
</details>

## `test/browser/core-page.mjs`

Checks the first screen a person meets : the token badge telling the truth, the menu, no sideways scroll, and the « Sites autorisés » page's buttons.

<details><summary>Checks, data, limits</summary>

- **Drives** — a fresh `/` : the badge and the menu read, width checked at 1440 and 400, the rail folded, the drawer at 400 ; the « Sites autorisés » link followed to port 26302, its back link, each site row measured. The token window closed with « Plus tard », never filled.
- **Checks** — the badge's state equals `/api/token`'s and its text starts with the expected label ; the menu holds Galerie, Fichiers, Sites autorisés, Vidéos, Terminal, and the header has its Aide button ; no sideways overflow at 1440 or at 400 ; the link goes to `http://localhost:26302/` (`target` `_blank`), the back link goes to `http://localhost:26300/` and reads « Retour au studio » ; each row's buttons on the name line within 1 px.
- **Data** — the stack, the token absent or valid (read only) ; no chat turn, no « Autoriser » click.
- **Limits** — not run since the menu line was fixed (the agent browser cannot open the studio origin) ; « Lancer / mettre à jour » lives in the Aide, which this suite only checks by its button ; the ports are written in the suite ; the cut session titles are counted, not asserted.
</details>
