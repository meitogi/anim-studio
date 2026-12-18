> Français : [projects-dom.fr.md](projects-dom.fr.md)

# `test/projects/projects-dom.test.mjs`

The projects in the page : the grouped rail, « Déplacer vers… », the band, the `CLAUDE.md` editor, the filters, the deletes.
Chapter : [README.md](README.md)

## `test/projects/projects-dom.test.mjs`

Screen in jsdom : `index.html` with `projects.js`, `app.js`, `copy.js`, `files.js`, `layout.js` and `test/tabs-dom.mjs` (`confirm.js` only in the last test ; elsewhere `confirmBox` is a stand-in) ; `fetch` is an in-memory router. Sessions « Titre + molécule », « Plan de la vidéo » (project Nitrites), « Échelle de risque » (Ultra-transformés), « Essai export » (none).

### `rail : sessions grouped by project, « Sans projet » last, each project with « CLAUDE.md », « + » and its menu`

The person finds each session under its project, and can start one there in one click.

<details><summary>Checks, data, limits</summary>

- **Checks** — groups `[['Nitrites', [2 titles]], ['Ultra-transformés', ['Échelle de risque']], ['Sans projet', ['Essai export']]]` ; « CLAUDE.md » on projects, not on « Sans projet » ; « + » sends `{type:'new', project:'nitrites'}`, `#new-session` `{type:'new'}`, a row `{type:'resume', sessionId}` ; the menu holds « Renommer… », « Supprimer… ».
- **Data** — the router's sessions and projects.
- **Limits** — what is sent is recorded, no server answers it.
</details>

### `rail : folding a project hides its sessions and is remembered by the next load`

A folded project stays folded after a reload.

<details><summary>Checks, data, limits</summary>

- **Checks** — the fold sets `data-folded`, hides the sessions, `aria-expanded` `false`, stores `{"nitrites":true}` under `anim-studio.projectsFolded` ; a page started with it hides nitrites' sessions, not ultra's.
- **Data** — a second jsdom window with the stored value.
- **Limits** — the « reload » is a second window.
</details>

### `rail : with no project, the flat list as before (no « Sans projet » heading)`

Someone who never made a project sees the plain list, not an empty grouping.

<details><summary>Checks, data, limits</summary>

- **Checks** — 0 project groups, 4 session rows.
- **Data** — the projects list emptied.
- **Limits** — counts only, not order or titles.
</details>

### `« Déplacer vers… » : the projects and « Sans projet », the current one ticked ; a choice moves the session`

Moving a session between projects is one menu, and the rail follows at once.

<details><summary>Checks, data, limits</summary>

- **Checks** — items `[['Nitrites','false'], ['Ultra-transformés','false'], ['Sans projet','true'], ['Supprimer…', null]]` ; picking Ultra calls `PUT /api/projects/ultra/sessions/<S4>` and regroups ; back calls `DELETE /api/projects/ultra/sessions/<S4>`.
- **Data** — the router updates the projects on PUT and DELETE.
- **Limits** — the way back is picked by position ; the router, not the server, gives the new state.
</details>

### `band : shown for a session in a project, naming both CLAUDE.md ; its link opens the project's file in the editor view`

The person knows Claude reads a second `CLAUDE.md` in a project, and can open it from there.

<details><summary>Checks, data, limits</summary>

- **Checks** — hidden outside a project ; in nitrites « Projet Nitrites — Claude lit aussi projects/nitrites/CLAUDE.md » ; the link opens the editor tab beside, text `# Nitrites`, path `projects/nitrites/CLAUDE.md` ; the hints « Pris en compte à la prochaine session du projet. » and, for a skill, « … au prochain message de chaque session, quelques secondes après l’enregistrement. ».
- **Data** — one file served by the router.
- **Limits** — the « quelques secondes » is measured elsewhere (`test/skills/measure-reload.mjs`), not here.
</details>

### `editor : unsaved mark, Ctrl+S saves with the mtime, a conflict offers Recharger / Écraser, leaving asks first`

Editing a `CLAUDE.md` that Claude changed meanwhile never silently overwrites either side.

<details><summary>Checks, data, limits</summary>

- **Checks** — « Non enregistré » after typing ; Ctrl+S sends `PUT /api/files/text?path=CLAUDE.md&mtime=5` ; changed elsewhere : the conflict bar « Modifié ailleurs depuis l'ouverture — recharger… », the file untouched ; « Écraser » adds `&force=1` ; opening another file keeps the unsaved tab, `beforeunload` is prevented.
- **Data** — `CLAUDE.md` (mtime 5) and `notes.md` ; the router answers 409 on a stale mtime.
- **Limits** — « leaving asks » is only the prevented `beforeunload`.
</details>

### `« Uniquement du projet en cours » : hidden outside a project ; ticked, only the project's items ; remembered per view`

Inside a project the person can hide everything that does not belong to it, view by view.

<details><summary>Checks, data, limits</summary>

- **Checks** — hidden outside a project ; ticked, the gallery keeps `['nitrites-titre']`, stores `onlyProject.gallery` `'1'` and not pages ; a redrawn item obeys it ; pages filter too ; the Vidéos box appears but, unticked, hides nothing ; in an empty project « Rien de « Ultra-transformés » ici… ».
- **Data** — bare `li` items and hand-written pages and videos panels.
- **Limits** — not the real gallery cards ; the `hidden` flag is read, not the layout.
</details>

### `gallery card menu : « Ajouter à » / « Retirer de » each project, by what project.json says`

An animation can be filed in a project from its card.

<details><summary>Checks, data, limits</summary>

- **Checks** — items `[['Retirer de « Nitrites »','true'], ['Ajouter à « Ultra-transformés »','false']]` ; the second calls `PUT /api/projects/ultra/animations/nitrites-titre`.
- **Data** — the router's projects.
- **Limits** — « Retirer de » is never clicked.
</details>

### `search : accents and case ignored, on the folder name and the <title> ; Escape clears ; « Effacer » on an empty result`

The person finds an animation by typing its name the lazy way, without accents or capitals.

<details><summary>Checks, data, limits</summary>

- **Checks** — a search field « Rechercher… » ; `NITRITE` → `nitrites-titre`, `echelle` and `risque éch` → `echelle-risque`, `zzz` → none with « Aucune animation ne correspond… » and « Effacer » ; Escape clears ; nothing stored.
- **Data** — `li` items with `data-name` and `data-title`.
- **Limits** — the items are test-made, not gallery cards.
</details>

### `search : combined with « Uniquement du projet en cours » ; Pages and Vidéos (plan topics and sequence titles) too`

Search and the project filter work together, in all three lists.

<details><summary>Checks, data, limits</summary>

- **Checks** — filter on + `autre` gives none and « Aucune animation ne correspond dans « Nitrites » » ; off shows `nitrites-autre` ; pages `carnet` `[false, true]`, `rien` « Aucune page ne correspond » ; videos `ECHELLE` `[false, true]`, still so after the panel is redrawn, `sel` `[true, false]`.
- **Data** — gallery items, pages and plan articles written by the test.
- **Limits** — `plans.js` is not loaded : the plan topics are test HTML.
</details>

### `editor tab : one per file, its × shows the tab beside it ; unsaved, « Fermer sans enregistrer ? » with Enregistrer / Fermer sans enregistrer / Annuler`

Closing an editor with unsaved text always asks, with the three answers a person expects.

<details><summary>Checks, data, limits</summary>

- **Checks** — one editor tab per file, × labelled « Fermer l'onglet CLAUDE.md », closing returns to Galerie ; unsaved : a dialog « Fermer sans enregistrer ? » with `['Annuler', 'Fermer sans enregistrer', 'Enregistrer']` ; Annuler keeps the text ; Enregistrer writes `# Nitrites\n- fond vert\n` ; the third writes nothing.
- **Data** — one file in the router ; the panel opened from Galerie, then Fichiers.
- **Limits** — the tab shown after closing is tried for these two origins only.
</details>

### `editor tab : unsaved text puts a dot on its tab (named in its label and tooltip, with the path) ; saved, it goes`

An unsaved file is visible from its tab, also to a screen reader.

<details><summary>Checks, data, limits</summary>

- **Checks** — no dot at open, tooltip the path ; typing adds the dot, label « CLAUDE.md, non enregistré », tooltip « projects/nitrites/CLAUDE.md — non enregistré » ; saving removes the dot and the label (the tooltip is not read back).
- **Data** — one file.
- **Limits** — one editor tab only.
</details>

### `« Supprimer… » in a session's menu : asks first (« définitif »), Annuler deletes nothing ; OK deletes it and the rail drops it`

A session is never deleted by a slip : the question says it is final and what stays.

<details><summary>Checks, data, limits</summary>

- **Checks** — the question « Supprimer la session « Essai export » ? » with « Son historique sera effacé, c'est définitif. Les animations, pages et plans restent. » ; no : no `DELETE` ; yes : `DELETE /api/sessions/<S4>`, the row gone.
- **Data** — `confirmBox` stand-in answering no then yes.
- **Limits** — the stand-in, not `confirm.js`.
</details>

### `« Sélectionner » : a box per row and per project, Maj+clic ticks a range, the group box ticks its sessions, the bar counts ; Échap leaves`

Cleaning up many sessions at once works as in a file manager.

<details><summary>Checks, data, limits</summary>

- **Checks** — 4 row boxes, 3 group boxes ; « 0 sélectionnée », delete off ; Maj+clic S1→S3 gives « 3 sélectionnées » ; a group box ticks its own, `indeterminate` when partial ; a row click in this mode sends no `resume` ; Échap and « Annuler » leave.
- **Data** — the router's sessions ; `shiftKey` clicks.
- **Limits** — no keyboard selection beyond the inputs' labels.
</details>

### `« Supprimer » in the bar : the count and the first three titles asked ; the ticked ones deleted in one call ; a refused one named`

A batch delete says what it will remove, and names the one it could not.

<details><summary>Checks, data, limits</summary>

- **Checks** — « Supprimer 4 sessions ? » with the first three titles « et 1 autre » ; cancel : no call ; yes : one `POST /api/sessions/delete` `{ ids: [S1, S2, S3, S4] }`, S3 refused stays, notice « 1 session gardée » — « « Échelle de risque » : Claude répond dans cette session. ».
- **Data** — the router refuses S3 with a canned reason.
- **Limits** — the reason is the router's, not the server's.
</details>

### `a project's « Supprimer… » : a box « Supprimer aussi ses n sessions », off by default ; on, the sessions go with it`

Deleting a project keeps its sessions unless the person asks otherwise.

<details><summary>Checks, data, limits</summary>

- **Checks** — the box text « Supprimer aussi sa session (historique effacé) » ; unticked : `DELETE /api/projects/ultra`, S3 stays ; ticked for nitrites : « … ses 2 sessions… », `?sessions=1`, S1 and S2 gone.
- **Data** — `confirmBox` stand-in with its tick.
- **Limits** — the unticked default is the next test's.
</details>

### `confirmBox with a box : unticked by default, OK answers { checked } ; without one, true / false as before`

The confirmation dialog's tick box can never delete more by default.

<details><summary>Checks, data, limits</summary>

- **Checks** — the box starts unticked ; ticked + Supprimer answers `{checked: true}`, unticked `{checked: false}`, Annuler `false` ; without a box, `true`.
- **Data** — a bare page with `web/confirm.js`, `showModal` and `close` stubbed.
- **Limits** — stubbed dialog : Escape and the native close are not tried.
</details>
