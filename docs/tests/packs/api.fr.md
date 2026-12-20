> English : [api.md](api.md)

# `test/packs/api.test.mjs`

L'API derrière Paramètres › Stockage : la liste des packs, leur dernière utilisation, leur retrait.
Chapitre : [README.fr.md](README.fr.md)

## `test/packs/api.test.mjs`

Unitaire : `createPacks`, `animationsUsing` de `server/packs.mjs`, `readRecord` de
`runtime/packs.mjs`, `pageRefusal` de `server/page-guard.mjs` ; et le vrai `createServer` sur un port
local pour les routes HTTP. La réserve : `rapier` (27,1 Mo, servi il y a 41 jours), `rive` (6,7 Mo,
90 jours), `dotlottie` (25,6 Mo, installé il y a 2 jours), une installation en cours `.rive-123` ;
l'animation `des` importe rapier. Écrite avec `test/packs/store.mjs`, horloge fixée au 2026-12-18
12:00 UTC.

### `list : a pack unused 30 days and over 20 MB comes first, flagged ; size, last use and importers carried`

Stockage doit désigner le pack qui vaut la peine d'être retiré — gros et inutilisé — et dire qui
importe encore chacun.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — la liste est `rapier` (« Physique Rapier », proposé, 27 100 000, utilisé par `des`),
  `dotlottie` (non proposé, 25 600 000, utilisé par `lottie`), `rive` (non proposé, 6 700 000,
  aucun) ; les dates de dernière utilisation et d'installation de rapier et ses paquets suivent ;
  `PROPOSE_AFTER` vaut 30 jours.
- **Données** — la réserve ci-dessus ; trois libellés de catalogue.
- **Limites** — les seuils de 20 Mo et 30 jours ne sont pas essayés à leur bord.
</details>

### `animationsUsing : imports in the animation’s sources only, not its node_modules`

Un pack ne doit compter comme utilisé que si le code propre d'une animation l'importe, pas une
bibliothèque rangée dans son dossier.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — rive, importé seulement sous `animations/des/node_modules`, donne `{ rive: [] }` ; un
  import de `gsap` dans `autre/index.html` donne `{ x: ['autre'] }` ; un dossier de travail absent
  donne `{ x: [] }`.
- **Données** — le dossier de travail de la mise en place.
- **Limites** — le cas node_modules est montré avec un seul pack.
</details>

### `used : stamps the last use at most once a minute per pack, in the store’s stamps file`

« servi il y a … » doit être juste sans que l'aperçu réécrive un fichier à chaque requête.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `used('rapier')` écrit l'heure courante dans le fichier des tampons ; 30 s plus tard
  rien ne change, 90 s plus tard la nouvelle heure est écrite et la liste la montre ;
  l'enregistrement du pack garde sa date ; `used('absent')` n'ajoute rien à la réserve.
- **Données** — un pack et une horloge avancée par le test.
- **Limites** — la minute n'est essayée qu'à 30 s et 90 s.
</details>

### `links Claude leaves in the store never make the server read or write elsewhere`

Claude peut écrire dans la réserve : un lien posé là ne doit pas permettre au serveur d'écraser ou de
lire un fichier ailleurs.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — un lien au nom temporaire des tampons, puis le fichier des tampons lui-même devenu
  lien : le fichier visé garde `{"name":"rapier","secret":"untouched"}` et le fichier des tampons
  est un fichier ordinaire ; un `pack.json` qui est un lien, et un dossier de pack qui est un lien,
  se lisent tous deux `null` ; la liste est vide.
- **Données** — un fichier « victime » à côté de la réserve ; des liens créés par le test.
- **Limites** — une racine de réserve qui serait elle-même un lien n'est pas essayée.
</details>

### `GET and DELETE /api/packs : removing frees the folder and names the animations that import it`

Retirer un pack doit libérer son dossier, dire quelles animations s'en servaient, et refuser tout ce
qui n'est pas un pack installé.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — GET répond 200 avec `rapier`, `dotlottie`, `rive` ; DELETE de rapier répond 200
  `{ removed: 'rapier', size: 27100000, usedBy: ['des'] }` et le dossier a disparu ; de nouveau :
  404 ; `..` : 404 ; `.rive-123` : 404 et le dossier reste ; DELETE depuis `http://evil.test` : 403
  et `rive` reste.
- **Données** — le vrai serveur sur un port local, sur la réserve de la mise en place.
- **Limites** — les requêtes refusées sont vérifiées par leur statut, pas par leur corps.
</details>

### `a page (X-Anim-Page) reads the list but cannot remove a pack`

Une page de plan écrite par Claude peut montrer les packs, jamais en retirer un.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `pageRefusal` avec `x-anim-page` donne `''` pour `GET /api/packs` et un refus pour
  `DELETE /api/packs/rapier`.
- **Données** — des objets de requête écrits dans le test.
- **Limites** — la garde est appelée directement, pas par HTTP ; le texte du refus n'est pas
  vérifié.
</details>

### `the page’s origin never serves the store`

Du code de la réserve ne doit jamais être servi à l'adresse de la page du studio, où il tournerait à
côté du token.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `/@fs<store>/rapier/pack.json`, `/packs/rapier/pack.json` et
  `/node_modules/.vite/deps/x.js` répondent chacun 404.
- **Données** — le vrai serveur sur la réserve de la mise en place.
- **Limites** — trois chemins ; l'adresse de l'aperçu est le sujet de `resolve.test.mjs`.
</details>

### `fixed parts : sizes on disk, links not followed, a part with no path left out, measured once`

Stockage montre ce qu'on ne peut pas retirer, avec sa taille : le nombre doit être celui des fichiers sur le disque, jamais ce que vise un lien, et le parcours (≈ 3 s sur une vraie installation) ne doit tourner qu'une fois.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `diskSize` d'un dossier contenant un lien vers un fichier de 5 000 octets vaut 300 (lien non suivi), `null` pour un chemin absent ; `fixedParts` donne app, claude-code, toolkit, ffmpeg dans l'ordre ; `fixedSizes()` donne 152, 1 000, 300, 90 octets (ffmpeg : seulement les fichiers `ff*` et `libav*`, le lien `.so` ignoré), écarte une partie sans chemin, dit où il a mesuré, et rend la même promesse deux fois.
- **Données** — un arbre temporaire écrit par le test.
- **Limites** — les dossiers d'une vraie installation sont mesurés à la main (compte rendu du changement), pas ici.
</details>
