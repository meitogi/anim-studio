> English : [tab-dom.md](tab-dom.md)

# `test/skills/tab-dom.test.mjs`

L'onglet Skills à l'écran. Chapitre : [README.fr.md](README.fr.md)

## `test/skills/tab-dom.test.mjs`

Écran dans jsdom : le vrai `index.html` avec `web/diff.js` et `web/skills.js` ; `fetch` répond à
l'API des skills depuis une liste fixe, l'éditeur de `files.js` et la boîte de confirmation sont des
doublures.

### `skills tab : the list with its chips, the first skill in the editor, its update notice`

Ouvrir Skills doit montrer l'état de chaque skill, ouvrir le premier, et dire quand une nouvelle
version attend.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — les éléments sont exactement `motion-design` « nouvelle version disponible » et
  `planifier-video` « d’origine », le premier courant ; l'éditeur est sur
  `.claude/skills/motion-design/SKILL.md`, l'infobulle de son indice dit `environ 4 s après un enregistrement` ;
  boutons de fichier `SKILL.md`, `recipes.md` ; « Version d’origine » affiché ; l'avis dit
  `Nouvelle version de motion-design … elle est gardée` avec les boutons `Comparer`,
  `Prendre la nouvelle`, `Ignorer`.
- **Données** — la liste `SKILLS` du test.
- **Limites** — l'éditeur est une doublure : le vrai éditeur et son enregistrement ne tournent pas
  ici.
</details>

### `skills tab : Comparer shows the lines that change ; Prendre la nouvelle calls take and says where theirs went`

« Comparer » doit montrer les vraies différences, et « Prendre la nouvelle » doit vous dire où votre
version a été gardée.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — Comparer appelle `GET /api/skills/compare?path=motion-design%2FSKILL.md&with=new` ;
  les lignes sont exactement `same| a`, `del|- v1 + mine`, `add|+ v2`, `same| b`, `add|+ c` ;
  Prendre la nouvelle appelle `POST …/take?…&from=new` ; la page dit
  `mise de côté : .anim-studio/old/`, cache l'avis, la pastille affiche « d’origine ».
- **Données** — les textes `a\nv1 + mine\nb` et `a\nv2\nb\nc` ; la fausse prise change la liste.
- **Limites** — le nouvel état vient de la doublure : on teste la réaction de la page, pas le
  serveur.
</details>

### `skills tab : Ignorer calls ignore ; picking a skill opens its file and the tab remembers it`

« Ignorer » doit atteindre le serveur, et l'onglet doit retenir le skill que vous avez choisi.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — Ignorer appelle `POST /api/skills/ignore?path=motion-design%2FSKILL.md` ; un clic
  sur `planifier-video` ouvre son `SKILL.md`, l'état de l'onglet vaut exactement
  `{ skill: 'planifier-video', file: 'SKILL.md' }` ; un skill intact à un seul fichier n'affiche ni
  bouton « Version d’origine » ni choix de fichier.
- **Données** — la même doublure.
- **Limites** — Ignorer est pris par sa position, pas par son libellé ; l'avis après Ignorer n'est
  pas vérifié.
</details>

### `skills tab : an action the server refuses says so above the file`

Quand une action échoue, l'onglet doit le dire au lieu d'avoir l'air d'avoir réussi.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — avec ignore qui répond 404 `{ error: 'no-version', message: '' }`, la page affiche
  exactement `Pas fait : no-version.`
- **Données** — la doublure, enveloppée pour la route ignore.
- **Limites** — le message est vide : la façon dont un vrai message s'affiche n'est pas essayée, ni qu'il soit au-dessus du fichier.
</details>
