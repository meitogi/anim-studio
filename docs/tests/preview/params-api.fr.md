> English : [params-api.md](params-api.md)

# `test/preview/params-api.test.mjs`

Aperçu — une page du chapitre.

Chapitre : [README.fr.md](README.fr.md)

## `test/preview/params-api.test.mjs`

Serveur dans le processus : le vrai serveur de la page sur un port libre, `PUT /api/animations/<nom>/params` en HTTP sur un `work/` temporaire ; le serveur d'aperçu pour la lecture.

### `params API : saves the values as sent, in params.json only, and replaces them on the next save`

« Enregistrer » dans Réglages doit écrire les valeurs telles qu'envoyées, dans `params.json` seulement, et jamais à travers un lien vers un autre fichier.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — 200 et `{ path: 'animations/titre/params.json' }` ; le fichier contient les valeurs envoyées ; le dossier vaut `index.html`, `params.json` ; un second envoi `{ "titre": "Gras" }` le remplace ; si `params.json` est un lien vers `CLAUDE.md`, l'envoi laisse `CLAUDE.md` à `guide` et `params.json` redevient un fichier.
- **Données** — `{ titre: 'Sel', taille: 120, point: false, couleur: '#ff0000', zero: 0 }` ; un `work/` temporaire avec `animations/titre/`.
- **Limites** — la vérification du dossier compare des noms, pas des contenus ; un lien vers un dossier ou hors de `work/` n'est pas essayé.
</details>

### `params API : refuses a foreign or missing Origin, other methods, bad names, non-JSON, non-scalars, too large`

Cette route écrit dans `/work` ; toute autre page, chemin ou forme de corps doit être refusé avant qu'un octet soit écrit.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — origine de l'aperçu, sans Origin, hôte étranger → 403 ; GET, POST → 405 ; `..`, `%2e%2e`, un `/` encodé, une barre oblique inverse, un échappement cassé → 400 ; chemin imbriqué, animation absente, dossier lié → 404 ; `text/plain` → 415 ; JSON cassé, un tableau, une valeur objet, `null` → 400 ; au-delà de `MAX_PARAMS` → 413 ; ensuite `work/` liste les mêmes noms et le dossier `secret` est vide.
- **Données** — `{ "a": 1 }` comme corps valide ; `MAX_PARAMS` de `server/params.mjs` ; un dossier `secret` et un lien `animations/lien` vers lui.
- **Limites** — « rien d'écrit » compare les noms seulement ; la limite de taille est essayée juste au-dessus, pas pile ; les textes de refus ne sont pas lus.
</details>

### `preview origin : serves params.json to the animation as it is`

L'animation lit ses Réglages enregistrés depuis l'adresse de l'aperçu ; le fichier doit revenir tel qu'écrit.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `GET /animations/titre/params.json` sur l'hôte `127.0.0.1:26301` → 200, lu `{ titre: 'Sel' }`.
- **Données** — un `params.json` écrit par le test, indenté par des tabulations.
- **Limites** — compare le JSON lu, pas les octets ; le fichier n'est pas celui d'un enregistrement.
</details>
