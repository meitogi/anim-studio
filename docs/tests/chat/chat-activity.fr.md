> English : [chat-activity.md](chat-activity.md)

# `test/chat/chat-activity.test.mjs`

La jauge de contexte, la compaction, « Nouvelle session » et les lignes d'Activité, côté serveur.

Chapitre : [README.fr.md](README.fr.md)

## `test/chat/chat-activity.test.mjs`

Unitaire : `createChat()` de `server/chat.mjs` avec `scriptedQuery`, une doublure de la requête du SDK Agent (un itérateur asynchrone, `interrupt()`, `close()`, `getContextUsage()`), nourrie de messages de la forme de ceux du SDK ; un onglet en mémoire enregistre ce que le serveur envoie.

### `activity : two sub-agents, their last steps, then done and failed`

Sans lui, le panneau Activité pourrait laisser des sous-agents bloqués « en cours », ou mêler leurs étapes à la réponse principale.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — les deux premières lignes sont `['toolu_ag_1','agent','Premier agent','general-purpose','running']` et celle du second agent (`Explore`) ; la dernière étape d'une ligne se lit `Bash · sleep 2; echo sub` ou le texte du sous-agent, resserré et coupé ; à la fin la ligne 1 est `done`, la ligne 2 `failed`, `ended >= started` ; aucun `delta` n'atteint l'onglet ; les lignes d'outil sont `['Agent · Premier agent','Agent · Second agent']`.
- **Données** — le prompt `lance deux sous-agents` joue init, deux appels `Agent`, deux `task_started` (en fond), un appel Bash et un texte marqués du `parent_tool_use_id` des agents, le résultat, puis une `task_notification` réussie et une en échec.
- **Limites** — les messages du SDK sont faits à la main, pas tirés d'une vraie exécution du CLI ; `ended` n'est vérifié que par son type et son ordre ; l'absence du texte du sous-agent n'est vérifiée que dans les `delta`.
</details>

### `activity : a background Bash and a task the SDK alone reports ; ambient tasks are left out`

Garde le panneau Activité à ce que la personne a lancé : commandes en fond et surveillances, pas les commandes simples ni les tâches ambiantes de Claude Code.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — les dernières lignes sont exactement `['toolu_bg_1','task','Attente en fond','done','']` et `['mon1','task','Surveille le rendu','failed','3 images rendues']` ; le Bash au premier plan et la tâche `ambient` sont absents ; une notification `stopped` s'affiche `failed`.
- **Données** — le prompt `BG` : un appel Bash avec `run_in_background: true`, un `ls` simple, trois `task_started` (local_bash, monitor, ambient), un `task_progress` « 3 images rendues », puis des notifications réussie et arrêtée.
- **Limites** — seul l'état final des lignes est vérifié, pas les états intermédiaires.
</details>

### `activity : the next turn drops what ended and keeps what runs ; a late tab gets the list`

Sans lui, les tâches finies s'empileraient de tour en tour, et un onglet ouvert plus tard verrait un panneau Activité vide.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — après le tour `un` les états sont `['running','done']` ; un onglet attaché ensuite reçoit les ids `['toolu_a','toolu_b']` ; après le tour `deux` il ne reste que `['toolu_a','running']` ; après `new` les lignes sont `[]`.
- **Données** — le tour `un` : un appel `Agent` sans événement de tâche et un appel `Task` qui se termine ; tout autre prompt ne donne qu'un résultat.
- **Limites** — un agent qui ne se signale jamais reste « en cours » pour toujours, et le test fige ce comportement ; le cas `new` ne vérifie pas que la requête est fermée.
</details>

### `activity : an Agent call that fails at launch is marked failed`

Un sous-agent qui ne démarre jamais (un type inconnu) ne doit pas rester en cours dans Activité.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — les dernières lignes sont `[['toolu_x','failed','nope']]` (id, état, type de sous-agent).
- **Données** — un appel `Agent` avec `subagent_type: 'nope'`, auquel répond un `tool_result` avec `is_error: true` et `Agent type not found`.
- **Limites** — le texte de l'erreur n'est ni affiché dans la ligne ni vérifié.
</details>

### `context : read after each turn, sent to a late tab, refreshed on compaction`

La pastille de contexte montre à la personne qu'une session se remplit ; ce test garde ses chiffres justes après un tour et après « Compacter ».

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — après `bonjour` la jauge vaut `{used:170000, max:200000, percent:85}`, et un onglet arrivé plus tard reçoit la même ; sur `compact` le SDK reçoit `/compact`, l'onglet n'affiche aucun message utilisateur de plus, `compacted` porte `{trigger:'manual', preTokens:170000, postTokens:2923}`, la jauge passe à `{used:9000, percent:5}`, une seule requête.
- **Données** — le `getContextUsage()` de la doublure renvoie le `used` de l'exécution (170 000, ou 9 000 après `/compact`) sur 200 000 ; `/compact` joue un message `compact_boundary`.
- **Limites** — les chiffres viennent de la doublure ; la compaction automatique de Claude Code n'est pas exercée.
</details>

### `compact and handoff wait for the end of the running answer`

Compacter ou passer la main au milieu d'une réponse la couperait ; le studio refuse et dit pourquoi.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — pendant le tour `long`, `compact` et `handoff` n'envoient rien au SDK (les prompts restent `['long']`) et l'onglet reçoit deux fois `Attends la fin de la réponse en cours.`
- **Données** — un script qui ne donne que `init`, donc le tour ne finit jamais.
- **Limites** — ne prouve que le refus : rien n'est mis en attente, et le cas où le tour finit ensuite n'est pas joué.
</details>

### `handoff : the session writes its paragraph, a new empty session gets it in its box, unsent`

« Nouvelle session » doit porter le travail : l'ancienne session le résume, la nouvelle s'ouvre avec ce résumé dans sa zone, et rien de plus n'est demandé à Claude tant que la personne ne l'a pas envoyé.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — l'ancienne requête a reçu `['avant', HANDOFF_PROMPT]` et est fermée ; toujours une seule requête (aucune ne reçoit le paragraphe) ; après l'unique `reset` viennent `state` (id `null`), `activity`, puis `{ type: 'compose', text: 'On a fait le logo animé dans /work/anims/logo ; il reste le fondu de fin.' }` (nettoyé) ; les lignes `user` sont `['avant']` (ni le prompt de passation, ni le paragraphe) ; quand l'onglet envoie `<paragraphe>\n\nla suite`, une seconde requête démarre sans `resume`, avec ce texte pour seul prompt.
- **Données** — `HANDOFF_PROMPT` de `server/chat.mjs` ; la doublure y répond par le paragraphe entouré d'espaces et d'un saut de ligne.
- **Limites** — l'id de la nouvelle session n'est pas vérifié ; la zone elle-même est le fait de la page (`test/session-gate/gate-page.test.mjs`).
</details>

### `handoff : an empty reply keeps the session and says so`

Si le résumé ne peut pas être écrit, la personne garde sa session au lieu d'atterrir dans une session vide.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — toujours une seule requête, aucun `reset`, et la dernière erreur est `Le résumé pour la nouvelle session n'a pas pu être écrit.`
- **Données** — le prompt de passation, auquel répond un résultat en erreur sans texte.
- **Limites** — un résultat réussi au texte vide n'est pas essayé, seulement le résultat en erreur.
</details>

### `resume : the gauge is read from the resumed session before any turn`

Rouvrir une session doit montrer tout de suite à quel point elle est pleine, sans rien envoyer à Claude.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — la requête s'ouvre avec `resume` = l'id de la session, aucun prompt n'est envoyé, et l'onglet reçoit `[{type:'context', used:40000, max:200000, percent:20}]`.
- **Données** — l'id `11111111-2222-3333-4444-555555555555` ; les 40 000 tokens par défaut de la doublure ; un historique enregistré vide.
- **Limites** — l'historique repris est vide ici, son rejeu n'est donc pas vérifié.
</details>
