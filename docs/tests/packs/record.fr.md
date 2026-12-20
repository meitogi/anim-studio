> English : [record.md](record.md)

# `test/packs/record.test.mjs`

Ce que fait le serveur d'une fiche de pack ou d'un fichier d'usages qu'il ne peut pas lire sans risque.
Chapitre : [README.fr.md](README.fr.md)

## `test/packs/record.test.mjs`

Unitaire et le vrai serveur, dans un processus enfant : un FIFO sans
écrivain bloque qui l'ouvre, donc le test laisse 4 s à l'enfant et le tue plutôt que de rester
suspendu. La réserve : un bon pack `good` écrit avec `test/packs/store.mjs`, plus le fichier
étrange testé. Chaque test a un `{ timeout }` et son dossier temporaire, FIFO compris, est supprimé à
la fin.

### `a FIFO as pack.json : the pack is left out, other routes still answer, used() stamps nothing`

Un dossier de pack que Claude transforme en piège ne doit pas figer le studio.

<details><summary>Checks, data, limits</summary>

- **Contrôles** — `GET /api/packs` répond 200 avec seulement `good` ; une autre route
  (`/packs/good/pack.json`) répond 404 ; `DELETE /api/packs/fifo` répond `{ error: 'not-installed' }`
  sans rien retirer ; `used('fifo')` rend la main et n'écrit aucun fichier d'usages.
- **Données** — `fifo` : un pack dont `pack.json` est remplacé par un `mkfifo`.
- **Limites** — avec l'ancien lecteur la première requête ne répond jamais (montré par la borne de
  4 s) ; la boucle d'événements n'est prouvée libre que par la réponse de la seconde route.
</details>

### `a FIFO as .last-use.json : the list answers with the record’s date, used() replaces it by a regular file`

Le même piège sur le fichier d'usages partagé ne doit arrêter ni la liste ni l'usage noté par l'aperçu.

<details><summary>Checks, data, limits</summary>

- **Contrôles** — la liste répond avec `good` dont la dernière utilisation est sa date
  d'installation ; après `used('good')` le fichier d'usages est un fichier ordinaire contenant
  `{ good: '2026-12-18T12:00:00.000Z' }`.
- **Données** — la réserve avec `.last-use.json` en FIFO ; horloge fixée dans l'enfant.
- **Limites** — seuls la liste et `used()` sont essayés, pas la route DELETE.
</details>

### `pack.json a link to a valid record, or a folder : the pack is unreadable`

Un lien ou un dossier n'est pas une fiche, même si le lien mène à une fiche valide.

<details><summary>Checks, data, limits</summary>

- **Contrôles** — `readRecord` rend null dans les deux cas ; `installedPacks` ne contient que `good`.
- **Données** — `link` : `pack.json` est un lien vers une fiche valide hors de la réserve ;
  `folder` : `pack.json` est un dossier.
- **Limites** — ces deux cas étaient déjà refusés avant la correction du FIFO (`O_NOFOLLOW`, erreur
  de lecture d'un dossier) : le test les garde ainsi.
</details>

### `a record over the cap is unreadable, one at the cap is read`

Une fiche a une taille limite (64 Ko, `MAX_JSON_BYTES`) : un fichier énorme n'est jamais lu en entier.

<details><summary>Checks, data, limits</summary>

- **Contrôles** — une fiche valide d'exactement 64 Ko est lue ; à 64 Ko + 1 et à 1 Mo elle donne
  null ; un fichier creux de 2 Go donne null en moins d'une seconde.
- **Données** — la fiche `good` complétée d'une chaîne `pad` jusqu'à la taille voulue.
- **Limites** — le cas 2 Go donnerait aussi null avec l'ancien lecteur (chaîne trop longue) : ce
  sont les cas de taille qui distinguent les deux lecteurs.
</details>
