> English : [upload-overwrite.md](upload-overwrite.md)

# `test/files/upload-overwrite.test.mjs`

« Envoyer des fichiers » sur un nom que le dossier contient déjà. Chapitre : [README.fr.md](README.fr.md)

## `test/files/upload-overwrite.test.mjs`

Écran dans jsdom : le vrai `index.html` avec `web/confirm.js` et `web/files.js`, `fetch` qui répond
un dossier contenant `a.txt`, et un faux `XMLHttpRequest` qui enregistre chaque envoi.

### `an existing name opens the studio dialog, and « Annuler » sends nothing`

Envoyer un fichier dont le nom est pris doit d'abord demander, dans le dialogue du studio, et
« Annuler » doit laisser le dossier tel quel.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — après le choix de `a.txt`, un `dialog.confirm-dialog` est ouvert, dit
  `« a.txt » existe déjà dans ce dossier`, ses boutons sont exactement `Annuler`, `Remplacer` ;
  après Annuler le dialogue a disparu, rien n'est envoyé, aucune ligne de progression, le
  `confirm()` du navigateur appelé 0 fois.
- **Données** — la liste `{ name: 'a.txt', kind: 'file' }` ; le fichier choisi
  `File(['neuf'], 'a.txt')` ; `showModal` / `close` simulés.
- **Limites** — le dialogue de jsdom est une simulation, pas le natif ; le faux envoi finit tout de
  suite, la progression et l'échec ne sont pas exercés.
</details>

### `« Remplacer » sends the file with overwrite`

« Remplacer » doit vraiment remplacer le fichier, avec son contenu.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — exactement une requête : `POST`, `/api/files/upload?dir=&name=a.txt&overwrite=1`,
  corps `neuf`.
- **Données** — comme ci-dessus.
- **Limites** — le corps est comparé en texte, pas octet par octet ; le dossier racine seulement.
</details>

### `a new name is sent without asking, and without overwrite`

Un fichier au nom nouveau doit partir directement, sans question inutile et sans droit de remplacer.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — après le choix de `b.txt`, aucun dialogue ; l'URL de la première requête est
  exactement `/api/files/upload?dir=&name=b.txt`.
- **Données** — comme ci-dessus.
- **Limites** — le nombre de requêtes n'est pas vérifié.
</details>
