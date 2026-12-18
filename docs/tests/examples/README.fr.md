> English : [README.md](README.md)

# Exemples — les tests (`test/examples/`)

Ces tests protègent les exemples que reçoit chaque studio : livrés une fois, jamais remis après que
vous les avez supprimés, jamais écrits par-dessus vos modifications, et sans rien de la machine qui
les a faits. Des tests unitaires : `server/examples.mjs` sur des dossiers temporaires, et une
lecture du `template/examples/` livré.

Page de la fonctionnalité : [examples](../../features/examples/README.fr.md) · Le cahier : [README.fr.md](../README.fr.md)

## `test/examples/examples.test.mjs`

Unitaire : `deliverExamples` de `server/examples.mjs` sur un modèle temporaire (l'exemple de base,
deux animations de vitrine `un` et `deux`, les sessions A et B, le projet « Exemples »), un `work/`
et un dossier de Claude temporaires, avec une horloge qui avance de 60 s à chaque passage.

### `fresh studio : the sample, the showcase animations, their conversations and the project, once`

Un nouveau studio doit s'ouvrir avec les exemples, leurs conversations et le projet « Exemples » —
et une seule fois.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — le passage rend exactement les 3 animations, les 2 sessions et `projects/exemples` ;
  les fichiers contiennent `sample`, `un`, `a\n` ; le projet a le titre `Exemples`, les sessions
  `[A, B]`, les animations `[un, deux]`, le `CLAUDE.md` `# Projet` ; aucun `videos/` livré ; la
  session A est plus récente que B ; `delivered.json` a 6 clés ; un second passage rend `[]`.
- **Données** — le modèle du test ; `examples/videos/nitrites/PLAN.md` est là pour être écarté.
- **Limites** — « la plus récente en haut du rail » repose sur l'horloge injectée.
</details>

### `deleted by the person = never comes back : the sample, an animation, a session, the project`

Un exemple que vous avez supprimé doit le rester, sinon le studio remettrait sans cesse ce que vous
avez rangé.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — après suppression de `animations/exemple`, `animations/un`, du projet et de la session
  A, le passage suivant rend `[]` et aucun n'est revenu.
- **Données** — le modèle après un passage.
- **Limites** — la session B et `deux` restent : leur cas n'est pas montré.
</details>

### `a changed example is never overwritten, even when the image ships a new version of it`

Vos modifications d'un exemple doivent survivre à une mise à jour du studio qui en livre une nouvelle
version.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — avec `un` changé en `changed by the person` et la session A en `a\ncontinued\n`, et
  un modèle qui livre `un v2`, `a v2\n`, `sample v2`, le passage rend `[]`, vos textes restent,
  l'exemple de base reste `sample`.
- **Données** — le modèle après un passage, puis réécrit.
- **Limites** — un projet changé des deux côtés est dans un test suivant.
</details>

### `a later version with one more example delivers only that one, appended to the project as the person left it`

Une mise à jour avec un nouvel exemple doit l'ajouter sans défaire la façon dont vous avez renommé
ou réorganisé le projet.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — après que vous avez renommé le projet `Mes exemples`, gardé la seule session A,
  ajouté `perso` et supprimé `deux`, un modèle avec `trois` et la session C livre exactement
  `animations/trois` et `sessions/C` ; le projet a le titre `Mes exemples`, les sessions `[A, C]`,
  les animations `[un, deux, perso, trois]` ; `deux` n'est pas revenu.
- **Données** — le modèle, puis les nouveaux fichiers.
- **Limites** — le projet liste encore `deux` après la suppression de son dossier, et le test
  l'attend.
</details>

### `a deleted project is not made again when a later version ships one more example ; its session comes without project`

Supprimer le projet « Exemples » doit être définitif, même quand une mise à jour apporte une nouvelle
conversation.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — le projet supprimé, un modèle avec la session C livre exactement `sessions/C` ;
  aucun dossier de projet ne revient ; le fichier de la session C contient `c\n`.
- **Données** — le modèle après un passage.
- **Limites** — où la session C apparaît ensuite dans le rail n'est pas vérifié.
</details>

### `an install older than the list : what is there stays as it is and counts as delivered ; the person's own « exemples » project is merged into`

Un studio installé avant le suivi des exemples ne doit ni perdre ce qu'il a, ni le voir remplacé.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — avec `exemple` modifié, votre propre `un`, votre projet `À moi` (animations `[x]`)
  et son `CLAUDE.md` `mine`, un passage laisse les fichiers tels quels ; le projet devient titre
  `À moi`, sessions `[A, B]`, animations `[x, un, deux]` ; une fois `exemple` supprimé, le passage
  suivant rend `[]`.
- **Données** — les fichiers existants écrits avant le premier passage.
- **Limites** — fusion depuis une liste de sessions vide et une seule animation.
</details>

### `no Claude home : the conversations wait for one, the rest is delivered`

Quand le dossier de Claude n'est pas encore là, les conversations doivent l'attendre au lieu d'être
perdues.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — sans dossier de Claude, le passage rend les 3 animations et le projet, ses sessions
  `[]` ; le passage suivant avec un dossier rend les sessions A et B, et le projet liste `[A, B]`.
- **Données** — le modèle, passé une fois avec `claude: undefined`.
- **Limites** — les fichiers des sessions dans le dossier ne sont pas lus au second passage.
</details>

## `test/examples/examples-shipped.test.mjs`

Unitaire, une lecture de texte : chaque fichier du `template/examples/` du dépôt (animations,
conversations, le projet « Exemples »), aucun module chargé.

### `every shipped example file is free of the maker's token, name, e-mail, hosts and paths`

Les exemples partent chez tous ceux qui installent le studio : ils ne doivent porter ni token, ni
nom, ni détail de la machine de qui les a faits.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — des conversations (`.jsonl`) existent ; aucun fichier ne contient `sk-ant-`, les
  noms de l'auteur, une adresse e-mail, les noms de ses machines, `host.docker.internal`, ni un
  chemin sous `/workspace`, `/Users`, `/root`, `/home/…` (hors `/home/node/.claude`) ou un lecteur
  Windows ; aucun fichier de mémoire de la personne, sauf dans les deux conversations gardées
  exprès. La liste des trouvailles vaut `[]`.
- **Données** — le vrai `template/examples/`, chaque fichier lu comme du texte.
- **Limites** — les tokens qui ne commencent pas par `sk-ant-` ne sont pas cherchés ; les motifs
  listent des noms connus : un nouveau nom de machine demande un nouveau motif.
</details>

### `no file of the machine that made them : no check leftovers, no .claude folder, no export`

Les restes de la fabrication des exemples — fichiers de vérification, réglages de Claude, vidéos
rendues — ne doivent pas partir avec.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — aucun chemin sous `template/examples/` ne contient `.check-`, un dossier `.claude/`,
  ni ne finit par `.webm` ou `.mp4`.
- **Données** — le vrai dossier.
- **Limites** — les autres formats vidéo (`.mov`) ne sont pas dans le motif.
</details>

### `the conversations keep only user and assistant records, each one's parent in the file`

Une conversation livrée doit s'ouvrir dans le rail comme un chat propre, sans enregistrement cassé.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — chaque ligne de chaque session est du JSON ; son type est `user`, `assistant` ou un
  `system` `compact_boundary` ; son `parentUuid` est nul ou un enregistrement du même fichier ; son
  `sessionId` est le nom du fichier.
- **Données** — le vrai `template/examples/sessions/`.
- **Limites** — l'ordre des parents et le texte des messages ne sont pas vérifiés.
</details>

### `the project lists every shipped conversation and animation`

Le projet « Exemples » doit regrouper chaque exemple, sinon l'un flotterait hors de lui dans le rail.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — les `sessions` du projet, triées, égalent les noms des fichiers de session ; ses
  `animations` égalent les dossiers de `template/examples/animations/`.
- **Données** — le vrai `project.json` et les dossiers.
- **Limites** — le titre, les pages et les plans du projet ne sont pas vérifiés.
</details>
