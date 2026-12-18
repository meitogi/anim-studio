> English : [README.md](README.md)

# Galerie — les tests (`test/gallery/`)

Ces tests gardent la galerie utilisable avec des centaines d'animations, et son côté serveur fermé : les réponses du runtime, la liste, l'envoi des exports, l'adresse de l'aperçu. Les écrans tournent dans jsdom avec un `fetch` simulé ; les routes, sur de vrais serveurs locaux et un `work/` temporaire.

Page de la fonctionnalité : [gallery](../../features/gallery/README.fr.md) · Le cahier : [README.fr.md](../README.fr.md)

## `test/gallery/gallery-scale.test.mjs`

Écran dans jsdom : le vrai `index.html` avec `web/gallery.js` et `web/projects.js` ; `fetch` répond 120 animations `a-1` … `a-120` (les vingt dernières titrées « Zèbre qui court ») et un projet `zoo` qui tient les impaires ; `thumbnail` est une doublure dans les premiers tests, le vrai `web/thumbs.js` sur une fausse IndexedDB dans les trois derniers.

### `« Afficher plus » : 48 cards, then 48 more per click ; the count says how many`

Une grande galerie s'ouvre vite et reste lisible : elle dessine 48 cartes, puis d'autres à la demande, jamais toutes d'un coup.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `PAGE` vaut 48 ; les 120 cartes sont dans la liste, 48 montrées (`a-1`, `a-2` d'abord) ; « 120 animations » ; « Afficher plus » visible ; un clic 96, un second 120 et le bouton caché ; aucun `iframe` dans la liste.
- **Données** — les 120 animations de la doublure.
- **Limites** — « montrée » veut dire sans les classes `hidden` / `beyond` : les cartes ne sont pas mises en page, une carte coupée par le CSS passe.
</details>

### `search and project box filter the whole list, not only the shown cards ; « 20 sur 120 »`

Chercher ou choisir un projet doit parcourir toutes les animations, pas seulement les 48 à l'écran, sinon des résultats restent cachés.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — avec « seulement ce projet » enregistré, chercher `zebre` montre exactement `a-101` … `a-120`, « 20 sur 120 », pas de « Afficher plus » ; champ vidé, « 120 animations » ; le projet `zoo` donne « 60 sur 120 », 48 montrées toutes du projet, un clic montre les 60.
- **Données** — `anim-studio.onlyProject.gallery` = `'1'` dans le localStorage ; le projet `zoo` de la doublure.
- **Limites** — seul un mot sans accent est cherché (`zebre` contre « Zèbre ») ; la liste du projet est celle de la doublure, jamais un vrai `project.json`.
</details>

### `sort : « Récentes » or « Nom » (numbers in order), remembered`

Trier par nom doit mettre `a-10` après `a-9`, et le choix doit survivre à un rechargement.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — options « Récentes », « Nom », juste après le champ de recherche ; « Nom » montre `a-1` … `a-4` d'abord et `a-10` en dixième ; `anim-studio.gallerySort` = `name` ; « Récentes » garde l'ordre du serveur ; une nouvelle page avec `name` enregistré, nourrie de la liste inversée, démarre triée par nom.
- **Données** — la liste de la doublure, puis la même inversée.
- **Limites** — seuls des noms `a-N` sont triés par nom ; majuscules et minuscules ne sont essayées que sous « Récentes ».
</details>

### `one live card at a time : hover or focus plays it, leaving stops it`

Seule la carte sous la souris ou le focus joue en direct : une galerie qui jouerait toutes les animations figerait la machine.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — survol de la carte 1 : un seul cadre vivant `a-1`, src `…/animations/a-1/` (sans `?thumb`) ; un `anim:ready` venu de la page elle-même ne le marque pas prêt, venu du cadre oui ; survol de la carte 2 → `a-2` seul ; focus sur la carte 1 → `a-1` ; en sortant → aucun.
- **Données** — les deux premières cartes de la doublure ; messages envoyés par le test avec la `source` qu'il choisit.
- **Limites** — le cadre est un cadre jsdom vide, aucune animation n'y tourne.
</details>

### `thumbnails : asked only for the shown cards, once per date ; the picture, the format, a clear failure`

Les vignettes fixes ne sont calculées que pour les cartes montrées, une fois par version de l'animation, et un échec est dit sur la carte.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — 48 vignettes demandées (pas 72) ; carte 1 `done`, `img` `blob:a-1`, ligne de format qui commence par `9:16 · ` ; carte 2 `error`, note « Pas de miniature », son titre contient « pas de canvas » ; après « Afficher plus » 96 ; `a-1` daté 5 s plus tard et rafraîchi → 97, dernière clé `a-1@<nouvelle date>`.
- **Données** — une doublure de `thumbnail` qui répond des images 1080×1920 et rejette `a-2` ; `thumbKey` remplacé par `name@mtime`.
- **Limites** — le cache de `thumbs.js` ne tourne pas ici (les tests suivants, si) ; la clé est la doublure du test.
</details>

### `Pages list : « Afficher plus » beyond 48 pages too`

Un projet avec beaucoup de pages de plan a le même « Afficher plus » que la galerie : la liste Pages reste courte.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — 50 boutons de page → 48 sans `beyond` et le bouton « plus » visible ; un clic → 0 `beyond`, bouton caché.
- **Données** — 50 `li` / `button` (`p0` … `p49`) ajoutés à `#pages-list` par le test.
- **Limites** — les pages sont le DOM du test, pas des pages lues dans un projet.
</details>

### `thumbs : key = name + date ; poster time = the declared poster, else 40 %`

La vignette est rangée sous nom et date, et prise au moment choisi par l'animation, sinon à 40 % de sa durée.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `thumbKey` de `titre` à `1765000000123` vaut `titre@1765000000123` ; `posterTime` : durée 10 → 4 ; poster 2.5 → 2.5 ; 0 → 0 ; 30 → 10 ; -1 → 4.
- **Données** — des objets simples ; le vrai `thumbs.js` dans jsdom avec une fausse IndexedDB.
- **Limites** — un poster écrit en texte n'est pas essayé.
</details>

### `thumbs : a stored picture of the same date is used as is ; another date is captured, at the poster, and stored`

Une vignette déjà rangée est reprise ; une animation modifiée est recapturée à son moment de poster et rangée.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — l'enregistrement `old@1` est rendu tel quel (1080×1080), sans cadre de capture ni seek ; pour la date 2, un cadre de capture `…/animations/old/` en sandbox `allow-scripts allow-same-origin`, après `anim:ready` (5 s, poster 1.25, 1920×1080) un seek à 1.25, résultat 1920×1080, rangé sous `old@2`, cadre retiré.
- **Données** — une fausse IndexedDB (`get` et `put` seulement) qui contient `old` ; `toBlob` simulé.
- **Limites** — pas de vraie IndexedDB : transactions et erreurs de stockage ne tournent pas.
</details>

### `thumbs : one capture at a time`

Les vignettes sont capturées l'une après l'autre : ouvrir la galerie ne lance jamais des dizaines d'animations cachées à la fois.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — deux vignettes demandées ensemble : un seul cadre de capture (`/a/`), `b` attend ; `a` prête (10 s) → le seul cadre est `/b/` ; `b` prête (2 s) → seeks `[4, 0.8]`.
- **Données** — la fausse IndexedDB et le cadre simulé des tests de vignettes.
- **Limites** — compte les cadres dans le DOM, pas l'ordre des captures elles-mêmes.
</details>

## `test/gallery/gallery.test.mjs`

Unitaire et serveur dans le processus : `runtime/anim-runtime.js` avec une timeline qui enregistre, `listAnimations` / `listReferences` de `server/gallery.mjs` sur un dossier temporaire, les routes de la galerie sur un serveur HTTP local, le serveur de la page et celui de l'aperçu lancés sur des ports libres.

### `runtime : describe fills defaults and refuses odd values`

Une animation qui ne déclare rien, ou des valeurs bizarres, a quand même une taille, une cadence et une durée utilisables.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `describe({})` vaut `{ duration: 5, fps: 30, width: 1920, height: 1080, background: 'transparent' }` ; des valeurs valides reviennent telles quelles ; fps 23 → 30 ; durée -1 → 5.
- **Données** — des objets en ligne.
- **Limites** — largeur, hauteur et fond ne reçoivent jamais de valeur fausse.
</details>

### `runtime : seek pauses, seeks (clamped), waits two frames, then returns the bitmap with its id`

Chaque image exportée et chaque vignette passent par ce seek : il doit mettre en pause, aller au temps, attendre le dessin, puis envoyer l'image.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — seek 1.5 id 7 → `{ type: 'anim:frame', t: 1.5, id: 7, bitmap }` ; appels pause puis seek 1.5 ; ordre `frame, frame, capture` ; seek 9 sur une animation de 2 s répond t 2.
- **Données** — une timeline qui enregistre, des doublures `capture` et `nextFrame`, une animation de 2 s.
- **Limites** — la timeline n'est pas GSAP ; un temps négatif n'est pas essayé.
</details>

### `runtime : info, play from t, pause, capture failure, unknown messages`

La page et l'animation parlent un petit protocole ; ces réponses sont celles dont dépendent Aperçu, la galerie et l'export.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `anim:info` → `{ type: 'anim:info', duration: 2, fps: 25, width: 1920, height: 1080, background: 'transparent', params: {}, values: {} }` ; play à 0 et pause répondent null, appels seek 0, play, pause ; une capture qui lève `tainted` → `{ type: 'anim:error', t: 1, id: 3, message: 'tainted' }` ; un message inconnu et `null` → null.
- **Données** — une timeline qui enregistre et une capture qui lève.
- **Limites** — une timeline dont le seek lève n'est pas essayée.
</details>

### `listAnimations : index.html required, meta.json read, CREDITS.md seen, its <title>, newest first`

La galerie ne liste que de vraies animations, avec titre et crédits, les plus récentes d'abord ; un `meta.json` cassé ne doit pas en cacher une.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — sans `animations/` → `[]` ; noms `new`, `broken-meta`, `old` ; `new` vaut `{ name: 'new', title: 'Nitrites & titre', mtime: 2000000, credits: true, duration: 3, fps: 60 }` ; `old` a le titre `''` ; `broken-meta` pas de durée ; références : `a.webm`, `b.mp4` seulement.
- **Données** — un `work/` temporaire : `old`, `new` (un `<title>` avec `&amp;` sur deux lignes, `meta.json`, `CREDITS.md`), `broken-meta` (`{nope`), `no-index`, `.hidden` ; un dossier de références avec `b.mp4`, `a.webm`, `notes.txt`, `.x.mp4`.
- **Limites** — un seul titre teste les entités et les retours à la ligne ; une durée non numérique dans `meta.json` n'est pas essayée.
</details>

### `page routes : Origin-checked listing, streamed exports, vendor build`

Seule la page du studio peut lister les animations ou écrire une vidéo, une vidéo n'en écrase jamais une autre, et la bibliothèque d'encodage est servie.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — liste : 200 depuis la page, 403 depuis l'adresse de l'aperçu ou sans Origin ; envoi de 300 000 octets → `{ path: 'exports/exemple.mp4', size: 300000 }`, octets identiques, un second → `exemple-2.mp4`, le premier intact ; refusés : `..%2Fevil.mp4`, `x.exe`, `.hidden.mp4` (400), mauvais type (415), Origin étrangère ou absente (403), GET (405) ; `/vendor/mediabunny.mjs` → 200, du JavaScript qui contient `VideoSampleSource`, 403 pour un autre hôte ; `/api/token` n'est pas servi ici.
- **Données** — un `work/` temporaire avec `animations/exemple/` ; `handleGallery` sur un serveur HTTP nu qui répond 418 quand il passe la main.
- **Limites** — les routes tournent sans le serveur de la page autour ; seules les combinaisons Origin, hôte et type listées sont essayées.
</details>

### `page CSP lets the preview origin in as frame and media, following the port block`

La politique de sécurité de la page doit laisser entrer l'adresse de l'aperçu comme cadre et comme média, quels que soient les ports du studio.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `previewOrigin` : `localhost:26300` → `http://localhost:26301`, `127.0.0.1:27000` → `http://127.0.0.1:27001` ; `pageCsp` finit par `frame-src http://localhost:27001; media-src 'self' http://localhost:27001` ; `GET /` sur le vrai serveur de la page : 200, l'en-tête contient `frame-src http://localhost:26301` et `frame-ancestors 'none'`, la page charge `gallery.js`.
- **Données** — des numéros de port dans des chaînes ; le vrai serveur de la page.
- **Limites** — la politique est comparée morceau par morceau, pas en entier.
</details>

### `preview origin : serves /work through Vite, read-only, no /api, no way out of /work`

L'adresse de l'aperçu exécute ce que Claude a écrit ; elle doit servir `/work` et le runtime, rien d'autre : pas d'API, aucun fichier dehors, aucun secret.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `/animations/exemple/` → 200 avec un `<canvas`, CSP `default-src 'self'` et `frame-ancestors http://localhost:26300`, aucun accès script ou connexion vers la page ; `/anim-runtime.js`, `/pages-runtime.js` servis ; un import de `/anim-runtime.js` résolu et servi ; `../etc/passwd` sous trois écritures, `/@fs/etc/passwd`, `/api/token`, `/api/animations` → ≥ 400 sans `root:` ; `/.env` sans `SECRET` ; POST → 405 ; hôte étranger → 403.
- **Données** — le `template/animations/exemple` du dépôt copié dans un `work/` temporaire, un `.env` qui contient `SECRET=1`.
- **Limites** — une sortie n'est repérée que par le texte `root:` ; les autres fichiers hors de `/work` ne sont pas sondés.
</details>
