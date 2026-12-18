> English : [README.md](README.md)

# Plans — les tests (`test/plans/`)

Ces tests gardent le `PLAN.md` d'une vidéo lisible par le studio : chaque séquence trouvée avec son
timecode, son dossier et son prompt, un plan cassé expliqué en français avec sa ligne, et la liste
servie à la page. Des tests unitaires sur `server/plans.mjs`, et un serveur dans le processus ;
l'exemple est le plan livré dans `template/examples/`.

Page de la fonctionnalité : [plans](../../features/plans/README.fr.md) · Le cahier : [README.fr.md](../README.fr.md)

## `test/plans/plans.test.mjs`

Unitaire et serveur dans le processus : `parsePlan` et `listPlans` de `server/plans.mjs` sur le
`template/examples/videos/nitrites/PLAN.md` livré et sur des textes en ligne, puis `GET /api/plans`
de `server/server.mjs` sur un `work/` temporaire.

### `the sample plan parses : every sequence with its id, timecode, title, folder and full prompt`

Le plan livré en exemple doit donner au studio ses cinq séquences, chacune avec le prompt entier que
Claude recevra.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — le titre est `Les nitrites dans la charcuterie`, les identifiants exactement
  `S01`…`S05` ; S04 a le timecode `02:30–02:50`, le titre `Dose journalière admissible`, le dossier
  `animations/nitrites-s04-dja` ; son prompt commence par
  `Crée l'animation de la séquence S04 du plan videos/nitrites/PLAN.md`, finit par
  `pose-moi la question avec AskUserQuestion plutôt que de deviner.`, garde un retour à la ligne dans
  `affiche « [À VÉRIFIER] » à la place de` / `chaque chiffre`, et ne contient aucune clôture de code.
- **Données** — le `template/examples/videos/nitrites/PLAN.md` livré.
- **Limites** — les textes attendus sont les mots de l'exemple : le reformuler casse le test ; seule
  S04 est vérifiée en entier.
</details>

### `format details : ~~~ fences, hyphen between times, H:MM:SS, CRLF, sections after the sequences`

Un plan écrit à la main ou sous Windows doit quand même se lire : autres clôtures, heures, CRLF,
notes après les séquences.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — exactement une séquence `{ id: 'S10', timecode: '1:02:03–1:02:30', title: 'Long',
  folder: 'animations/essai-long', prompt: 'Avec un bloc :\n```js\nx()\n```' }` : le trait d'union est
  devenu un tiret demi-cadratin, la clôture intérieure est gardée ; `### S99` sous `## Notes` n'est
  pas une séquence.
- **Données** — un plan en ligne joint par `\r\n`, son prompt dans une clôture `~~~` qui contient un
  bloc ```` ```js ````.
- **Limites** — une seule section après les séquences (`## Notes`) est essayée.
</details>

### `folder : the case is kept as written, « Dossier » and « Animations/ » included`

Un dossier écrit avec des majuscules dans le plan doit arriver tel quel à l'atelier, sans passer en minuscules, sinon son animation serait cherchée sous un autre nom.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — le dossier de la première séquence vaut exactement `Animations/Intro_V2` : l'étiquette `DOSSIER` en capitales est lue, les accents graves et la barre finale sont retirés, la casse est gardée.
- **Données** — un plan en ligne d'une séquence, `` - DOSSIER : `Animations/Intro_V2/` ``, un prompt `x`.
- **Limites** — seul le dossier est vérifié, pas les autres champs de la séquence ; une seule graphie de l'étiquette.
</details>

### `malformed plans : a readable French error naming the line`

Quand Claude écrit un plan que le studio ne sait pas lire, l'erreur doit dire en français quelle
ligne corriger.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — le titre de S02 sans timecode lève exactement
  `Ligne 13 : titre de séquence illisible, attendu « ### S01 · 00:00–00:12 · Titre ».` ; pas de
  `## Séquences`, aucune séquence, pas de `#### Prompt`, un prompt sans bloc de code, une clôture
  jamais fermée, un prompt vide et un `S01` répété lèvent chacun leur message, trois d'entre eux
  avec leur ligne.
- **Données** — `MALFORMED` et de courts plans en ligne.
- **Limites** — chaque cas ne fige que son propre message, certains par un fragment.
</details>

### `listPlans : a broken plan is listed with its error next to a good one ; done follows the folder`

La liste des plans doit montrer un plan cassé avec son erreur plutôt que le cacher, et marquer une
séquence faite dès que son animation existe.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — sans `videos/` → `[]` ; avec `nitrites` (bon), `e171` (cassé), `brouillon` (sans
  `PLAN.md`) et `.cache` (caché), les sujets sont exactement `e171`, `nitrites` ; `e171` a le titre
  `e171`, une erreur qui commence par `Ligne 13 :`, aucune séquence ; `nitrites` n'a pas d'erreur et
  `done` vaut exactement `[false, true, false, false, false]`.
- **Données** — un `work/` temporaire ; `animations/nitrites-s02-molecule/index.html` rend S02 faite.
- **Limites** — un dossier de séquence sans `index.html` n'est pas essayé.
</details>

### `GET /api/plans : Origin-checked, JSON from WORK_DIR`

La page doit recevoir les plans de votre `work/`, et un autre site non.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — même origine → 200, le sujet du premier plan `nitrites` avec 5 séquences ; origine
  `http://evil.example` → 403 ; hôte `evil.example` → 403.
- **Données** — `WORK_DIR` posé sur un dossier temporaire qui contient l'exemple ; `server.mjs`
  importé à neuf avec `?plans`.
- **Limites** — `WORK_DIR` n'est jamais remis ; seul le premier plan est lu.
</details>
