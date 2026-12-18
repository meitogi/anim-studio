> English : [api.md](api.md)

# `test/skills/api.test.mjs`

L'API de l'onglet Skills. Chapitre : [README.fr.md](README.fr.md)

## `test/skills/api.test.mjs`

Serveur dans le processus : `createSkills` de `server/skills.mjs` derrière un vrai serveur HTTP,
après que `bootstrapWork` (`server/server.mjs`) a copié un modèle temporaire avec `motion-design` et
`planifier-video` ; puis votre modification, une mise à jour du modèle en `v2` et un skill à vous,
`mon-style`.

### `skills : the list carries each skill, its description and the state of each of its files`

L'onglet Skills doit dire, pour chaque skill, s'il est à vous, intact, ou si une nouvelle version
attend.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `GET /api/skills` donne exactement `mon-style` (`Mon style.`, `added`, son `SKILL.md`
  ajouté), `motion-design` (`Motion rules.`, `update` : `SKILL.md` modifié avec une mise à jour et
  une origine, `recipes.md` d'origine) et `planifier-video` (`Plan a video.`, `origin`).
- **Données** — `SKILL.md` `v1` modifié en `v1 + mine`, le modèle passé en `v2`, deux démarrages.
- **Limites** — l'ordre est figé ; un skill sans description ou un fichier supprimé n'est pas dans
  le jeu de test.
</details>

### `skills : compare gives both texts ; take sets the person’s aside in old/ and writes the new one ; the state follows`

« Prendre la nouvelle » doit garder une copie de votre version, jamais simplement l'effacer.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — compare avec `new` donne `mine` `v1 + mine` et `theirs` `v2` ; take → 200, `old`
  sous `.anim-studio/old/<date>/.claude/skills/motion-design/SKILL.md` qui contient `v1 + mine` ; le
  skill vaut maintenant `v2`, `new/` est vide, le tampon garde le sha256 de `v2`, l'état est
  `origin` ; un modèle `v3` plus tard le met à jour.
- **Données** — le jeu de test ; `sha256` de `node:crypto`.
- **Limites** — la date du chemin est comparée par sa forme, pas à une horloge.
</details>

### `skills : « Version d’origine » compares with the template and takes it back ; an added file has none`

« Version d’origine » doit ramener le texte livré d'un fichier que vous avez changé, et ne pas
exister pour un skill que vous avez écrit.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — avec `recipes.md` changé en `recipes mine`, compare avec `origin` donne les deux
  textes, take garde `recipes mine` dans `old/` et écrit `recipes v1` ; `mon-style` avec `origin` →
  404 ; take depuis `new` sans mise à jour en attente → 404.
- **Données** — le jeu de test.
- **Limites** — les 404 ne sont vérifiés que par leur statut.
</details>

### `skills : ignore keeps the person’s version, empties new/, and the next boot does not offer that version again`

« Ignorer » doit faire taire cette version pour de bon, sans toucher à votre fichier.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — ignore → 200 ; le fichier reste `v1 + mine` ; `new/` est vide ; le `ignored` du
  tampon contient le sha256 de `v2` ; après un démarrage `new/` est toujours vide ; l'état est
  `edited`.
- **Données** — le jeu de test.
- **Limites** — l'état est lu par position (`skills[1]`), pas par nom.
</details>

### `skills : a new skill starts from the model ; a taken name is a 409, a bad one a 400`

« Nouveau skill » doit partir d'un fichier de skill valide, et refuser un nom pris ou dangereux.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — POST `{ name: 'mon-montage' }` → 201, exactement `{ name, path:
  '.claude/skills/mon-montage/SKILL.md' }`, le fichier vaut `skillModel('mon-montage')` avec son
  en-tête, sa description commence par `Quand Claude doit suivre ce skill` ; le même nom → 409 ;
  `../x`, `Mon`, `''`, `a/b`, `.cache`, 65 `x` → 400.
- **Données** — le jeu de test.
- **Limites** — la raison de chaque 400 n'est pas vérifiée.
</details>

### `skills : paths stay in /work/.claude/skills/ — no dot segment, no link followed out`

L'onglet Skills ne doit pas devenir un moyen de lire ou d'écrire hors du dossier des skills.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — compare sur `../stamp.json`, `motion-design/../../CLAUDE.md`, `.hidden/SKILL.md`,
  `SKILL.md`, `a\b/c` → 400 ; un dossier de skill qui est un lien vers l'extérieur n'est pas listé,
  take dessus → 403, le `SKILL.md` extérieur vaut toujours `outside`.
- **Données** — `planifier-video-link`, un lien vers un dossier extérieur, présent aussi dans le
  modèle.
- **Limites** — compare à travers le lien n'est pas essayé.
</details>

### `skills : a page (X-Anim-Page) reads the list but is refused every write`

Une page faite par Claude peut montrer vos skills, mais ne doit jamais les changer.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `pageRefusal` vaut `''` pour GET `/api/skills`, et un refus pour POST sur
  `/api/skills`, `take` et `ignore`.
- **Données** — des objets qui imitent une requête avec `x-anim-page: p`.
- **Limites** — la fonction seule : aucune requête avec l'en-tête de page n'atteint le serveur des
  skills.
</details>
