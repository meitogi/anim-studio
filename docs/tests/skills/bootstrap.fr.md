> English : [bootstrap.md](bootstrap.md)

# `test/skills/bootstrap.test.mjs`

Les versions d'un skill au démarrage. Chapitre : [README.fr.md](README.fr.md)

## `test/skills/bootstrap.test.mjs`

Unitaire : `bootstrapWork` de `server/server.mjs` sur un modèle temporaire (`motion-design`,
`planifier-video`, l'animation d'exemple) et un `work/` temporaire, ses lignes de journal recueillies.

### `bootstrap : a changed skill stays and its new version waits in new/ ; an added one stays ; an untouched one is updated`

Une mise à jour ne doit jamais effacer un skill que vous avez changé : la nouvelle version attend à
côté que vous choisissiez.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — votre `motion v1 + my recipe` reste, `.anim-studio/new/…` contient `motion v2`,
  votre `mon-style` reste, le `planifier-video` intact devient `plan v2` ; un journal dit
  `new version of 1 file(s)` avec le chemin ; le tampon garde le sha256 de `motion v1` ; un second
  démarrage ne journalise aucune ligne `new version` ; `v3` remplace la copie en attente ; un skill supprimé
  n'est pas ramené.
- **Données** — le jeu de test.
- **Limites** — le journal est comparé par ses mots ; un seul skill modifié.
</details>

### `bootstrap : a version dismissed (stamp « ignored ») is not offered again, the next one is ; a file back to the template drops the waiting one`

« Ignorer » doit faire taire une version, pas toutes les suivantes ; et une copie en attente doit
partir dès qu'elle ne sert plus.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — avec `ignored` qui contient le sha256 de `motion v2`, aucune copie n'attend ;
  `ignored` survit à un autre démarrage ; `motion v3` attend ; le modèle revenu à `motion v1` la
  retire ; `v3` de nouveau attend ; votre fichier mis à `motion v3` la retire.
- **Données** — le tampon écrit à la main par le test.
- **Limites** — `ignored` est écrit par le test, pas par l'API des skills (`api.test.mjs` le fait).
</details>

### `bootstrap : a .anim-studio/new linked out of /work is never written through`

Un lien posé à la place du dossier d'attente ne doit pas laisser le démarrage écrire hors de `work/`.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — avec `.anim-studio/new` en lien vers un dossier extérieur, après un démarrage ce
  dossier est toujours vide et votre skill vaut toujours `mine`.
- **Données** — un lien vers un dossier vide à côté du jeu de test.
- **Limites** — le journal du démarrage dans ce cas n'est pas vérifié.
</details>
