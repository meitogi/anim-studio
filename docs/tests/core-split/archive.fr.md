> English : [archive.md](archive.md)

# `test/core-split/archive.test.mjs`

Les règles de version que partagent core et l'app, le format tar d'une mise à jour, et ce que tient
une archive de l'app.
Chapitre : [README.fr.md](README.fr.md)

## `test/core-split/archive.test.mjs`

Unitaire : `core/semver.mjs`, `core/tar.mjs`, et `collectApp` / `notesFor` de
`scripts/app-archive.mjs` sur les fichiers du dépôt.

### `semver : ^ keeps the major (the minor under 1.0), an exact range one version, anything else refused`

Une app qui demande un core sur lequel elle ne peut pas tourner doit être refusée, et une qui
convient ne doit pas l'être.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `satisfies` est vrai pour `1.0.0`/`1.4.2` face à `^1.0.0`, `0.2.5` face à `^0.2.0`,
  `1.0.0` face à `1.0.0` ; faux pour `2.0.0` et `0.9.9` face à `^1.0.0`, `1.0.0` face à `^1.2.0`,
  `0.3.0` face à `^0.2.0`, `1.0.1` face à `1.0.0`, `>=1.0.0`, une plage ou une version absente ;
  `0.10.0` passe devant `0.9.9` ; `v1.0.0` ne se lit pas.
- **Données** — des numéros de version écrits dans le test.
- **Limites** — les suffixes de pré-version et de build (`-rc.1`, `+x`) ne sont pas essayés.
</details>

### `tar : what is packed comes back byte for byte ; the same files give the same bytes`

Une mise à jour doit se déballer exactement comme elle a été emballée, et les mêmes fichiers doivent
donner la même archive, pour que son empreinte signée soit stable.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — emballer les fichiers dans deux ordres donne les mêmes octets ; le déballage liste
  `package.json`, `server/empty.mjs`, le long chemin, `web/app.js`, dans cet ordre, chacun avec ses
  octets exacts.
- **Données** — quatre fichiers écrits dans le test, un vide, un à un chemin de plus de 100
  caractères, un de 1 300 octets ; un `mtime` fixe.
- **Limites** — aucun dossier, lien ni nom non ASCII emballé.
</details>

### `tar : a link, a cut archive or a bad header is refused`

Une archive fabriquée ne doit jamais écrire un lien ou un demi-fichier dans le dossier de l'app.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — une entrée de type `2` (lien symbolique) à la somme de contrôle recalculée lève
  `entry type "2" refused` ; 600 octets du tar lèvent `cut short` ; un premier octet changé lève
  `checksum` ; un gzip coupé de 10 octets lève une erreur.
- **Données** — un fichier emballé `web/a.js`, abîmé ensuite par le test.
- **Limites** — le lien physique (type `1`) n'est pas essayé ; le gzip coupé accepte n'importe
  quelle erreur.
</details>

### `app-archive : the four app folders and package.json, nothing else ; notes from the CHANGELOG section`

Une mise à jour ne doit jamais emporter core ni la passerelle, et ses notes doivent être les lignes
du CHANGELOG de sa propre version.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — les noms de premier niveau de `collectApp()` sont exactement `APP_PARTS`
  (`package.json`, `server`, `web`, `runtime`, `template`) ; `server/server.mjs` y est ; rien sous
  `core/` ni `gateway/` ; `notesFor` donne `- Une ligne.\n- Une autre.` pour `0.2.1` et `''` pour une
  version absente.
- **Données** — les fichiers du dépôt ; un CHANGELOG écrit dans le test, à deux sections.
- **Limites** — les noms sont comparés à la constante `APP_PARTS` elle-même : un dossier ajouté à
  tort à la constante passerait.
</details>
