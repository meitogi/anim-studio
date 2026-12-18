> English : [files-search.md](files-search.md)

# `test/files/files-search.test.mjs`

La recherche derrière la liste @ du chat. Chapitre : [README.fr.md](README.fr.md)

## `test/files/files-search.test.mjs`

Serveur dans le processus : `server/server.mjs` avec `server/files.mjs`, `GET /api/files/search` sur
un `work/` temporaire avec des dossiers datés, un nom accentué, des entrées cachées, `node_modules`,
un lien vers l'extérieur et un lien intérieur.

### `files search : refuses a foreign Origin, and a GET without the same-origin mark`

Un autre site ne doit pas pouvoir sonder les noms de vos fichiers par la recherche.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `q=nitr` avec `origin: http://evil.example` → 403 ; sans la marque same-origin →
  403 ; avec la marque → 200.
- **Données** — le dossier du test ; une connexion par requête.
- **Limites** — un Host étranger n'est pas essayé sur cette route (le test de la liste le fait).
</details>

### `files search : « nitr » : names holding it first, then paths holding it, each most recent first`

Le fichier que vous cherchez doit venir en premier dans la liste @ : son nom passe avant un dossier
parent, et le travail récent avant l'ancien.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — les trois premiers sont exactement `pages/réglages-nitro`,
  `animations/nitrites-s01-titre`, `Énergie Nitrée.md`, puis exactement les deux `index.html` et le
  `meta.json` qu'ils contiennent ; l'entrée dossier a le type `dir`, la taille `null`, le mtime
  `1000000` ; l'entrée fichier le type `file`, la taille 1 ; `truncated` faux.
- **Données** — dates des dossiers et fichiers posées par `utimesSync` (1000 s, 4000 s…).
- **Limites** — l'ordre repose sur les dates que pose le test ; le mtime d'un seul dossier est
  vérifié.
</details>

### `files search : case- and accent-insensitive, segments in order`

Taper sans majuscules ni accents, ou quelques lettres de chaque dossier, doit quand même trouver le
fichier.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `ENERGIE` → `Énergie Nitrée.md` ; `reglages` → le dossier et son `index.html` ;
  `anim/nitr/meta` → `animations/nitrites-s01-titre/meta.json` ; `meta/anim` → `[]`.
- **Données** — le dossier du test.
- **Limites** — la requête ne contient jamais d'accent : le repli des accents côté requête n'est pas
  essayé.
</details>

### `files search : dot entries, node_modules and symlinks out of /work are never offered ; a link inside is`

La liste @ ne doit proposer ni fichiers cachés, ni paquets installés, ni rien de ce qu'un lien
désigne hors de `work/`.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — les 50 résultats de `nitr` ne contiennent ni `node_modules`, ni `.claude`, ni
  `.nitro`, ni `evil`, ni `secret` ; `lien` donne exactement `lien-titre`, `lien-titre/index.html`.
- **Données** — `.nitro-hidden.txt`, `node_modules/nitro`, `.claude/nitro`, le lien `evil` vers un
  dossier qui contient `nitrate-secret.txt`, le lien intérieur `lien-titre`.
- **Limites** — la vérification négative ne vaut que pour ce que `nitr` trouverait ; `evil/` est
  interrogé au test suivant.
</details>

### `files search : « dir/ » lists that folder, most recent first ; « » lists /work`

Taper un nom de dossier suivi d'une barre doit lister ce dossier, et une sortie ou un lien vers
l'extérieur doit être refusé.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `animations/` → exactement `nitrites-s01-titre` puis `ecran-titre` ; le dossier avec
  une barre → son `index.html`, `meta.json` ; `''` contient `animations`, `pages`,
  `Énergie Nitrée.md` et pas `node_modules`, `.claude`, `evil` ; `../` → 403, `evil/` → 403, `nope/`
  → 404, un fichier suivi d'une barre → 400.
- **Données** — le dossier du test.
- **Limites** — la liste du haut n'est pas figée exactement.
</details>

### `files search : limit : 12 by default, 50 at most`

La liste @ doit rester courte, et une page qui en demande plus ne doit pas recevoir tout l'arbre.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — 60 fichiers `clip-0.txt`…`clip-59.txt` : `q=clip` → 12 ; `limit=3` → 3 ;
  `limit=500` → 50.
- **Données** — `work/many/`, écrit puis retiré par le test.
- **Limites** — une limite de 0 ou négative n'est pas envoyée.
</details>

### `files search : stops after SEARCH_VISIT_MAX entries and says so`

Un `work/` énorme ne doit pas bloquer le serveur à chaque touche tapée ; la liste dit qu'elle s'est
arrêtée tôt.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — avec `SEARCH_VISIT_MAX + 1` fichiers, une requête qui ne trouve rien → 200,
  `truncated` vrai, `entries` `[]` ; une fois retirés, `truncated` faux.
- **Données** — `work/bulk/`, retiré même quand le test échoue ; `SEARCH_VISIT_MAX` vient de
  `server/files.mjs`.
- **Limites** — la valeur de la limite n'est pas vérifiée ; les résultats trouvés avant la coupure
  non plus.
</details>

### `files search : a folder ranks before a newer file sharing its name (an animation before its export)`

Taper le nom d'une animation doit proposer l'animation avant la vidéo qui en a été exportée.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — pour `nitrites-s01`, `animations/nitrites-s01-titre` vient avant
  `exports/nitrites-s01-titre.webm`, bien que l'export soit plus récent.
- **Données** — `exports/` et le `.webm` au mtime 2000000000, retirés dans `finally`.
- **Limites** — seul l'ordre de ces deux entrées est vérifié.
</details>
