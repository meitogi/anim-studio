> English : [files-text.md](files-text.md)

# `test/files/files-text.test.mjs`

Les routes de l'éditeur : lire un fichier texte, l'enregistrer. Chapitre : [README.fr.md](README.fr.md)

## `test/files/files-text.test.mjs`

Serveur dans le processus : `server/server.mjs` avec `server/files.mjs`, `GET` et
`PUT /api/files/text` sur un `work/` temporaire qui contient `CLAUDE.md`, le `CLAUDE.md` d'un
projet, `.claude/settings.json`, une image et un lien vers un fichier extérieur.

### `text : GET gives the text and the mtime ; not a text file, too big, outside /work refused`

L'éditeur ne doit ouvrir que des fichiers texte, d'une taille raisonnable, et jamais un fichier
qu'un lien désigne hors de `work/`.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `projects/nitrites/CLAUDE.md` → 200, texte `# Nitrites\n`, son chemin, un mtime
  numérique ; `image.png` → 415 ; `lien.md` (lien vers l'extérieur) → 403 ; `../dehors.md` → 403 ;
  un fichier de 1 Mio + 1 octet → 413.
- **Données** — `dehors.md` (`secret`) hors de `work/` ; `gros.txt` écrit par le test.
- **Limites** — la limite de taille est essayée juste au-dessus, pas à 1 Mio pile ; le corps du 403
  n'est pas fouillé pour `secret`.
</details>

### `text : PUT with the opening mtime saves (temp + rename) ; a file changed since is a 409 with its mtime ; force overwrites`

Quand Claude a changé un fichier pendant que vous le modifiiez, « Enregistrer » doit prévenir au
lieu d'effacer la modification de Claude.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — un PUT avec le mtime de l'ouverture → 200, fichier `# Guide\nligne ajoutée\n`,
  `size` égal à sa longueur en octets, aucun fichier `.edit-` restant ; après une écriture
  extérieure, l'ancien mtime → 409, `error: 'conflict'`, message
  `Modifié ailleurs depuis l'ouverture.`, un nouveau mtime, fichier toujours `écrit par Claude\n` ;
  sans mtime → 409 ; `force=1` → 200, fichier `mon texte\n`.
- **Données** — `work/CLAUDE.md` ; l'écriture extérieure est celle du test, son mtime avancé de 5 s.
- **Limites** — l'écriture temporaire puis renommage ne se voit que par l'absence de fichier `.edit-`
  après un succès.
</details>

### `text : PUT creates a new file in an existing folder ; refuses other types, folders out of /work and a person without Origin`

L'éditeur peut créer une note dans un dossier, mais jamais écrire une image, hors de `work/`, à
travers un lien ou depuis un autre site.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `projects/nitrites/notes.md` → 200, `nouveau\n` ; `absent/notes.md` → 404 ;
  `image.png` → 415, `../dehors.md` et `lien.md` → 403 même avec `force=1`, `dehors.md` toujours
  `secret` ; une Origin étrangère → 403 ; un `mtime=1` périmé sur le nouveau fichier → 409.
- **Données** — le dossier du test.
- **Limites** — le nom dit « sans Origin » mais le test envoie une Origin étrangère : l'absence
  d'Origin n'est pas essayée ici.
</details>

### `page-guard : a page may use the text route and the projects routes, never on Claude's protected files`

Une page faite par Claude peut modifier les notes d'un projet et gérer les projets, mais ne doit
jamais réécrire les réglages de Claude.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — avec `x-anim-page: outil` : PUT `.claude/settings.json` → 403, `page-refused`,
  fichier toujours `{}` ; PUT `projects/nitrites/CLAUDE.md` → 200 ; créer, renommer, y déplacer une
  session, y étiqueter et désétiqueter une animation → sous 300 ; un POST sur un projet →
  `page-refused` ; DELETE du projet → 200.
- **Données** — l'en-tête de page ; l'identifiant de session `11111111-1111-4111-8111-111111111111`.
- **Limites** — les routes des projets ne sont vérifiées que par leur statut ; la confirmation de la
  personne avant une suppression relève du pont, non essayée ici.
</details>
