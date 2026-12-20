> English : [queue.md](queue.md)

# `test/export/queue.test.mjs`

Export — une page du chapitre.

Chapitre : [README.fr.md](README.fr.md)

## `test/export/queue.test.mjs`

Écran dans jsdom : le vrai `index.html` avec `web/export.js` et `web/queue.js` ; `encodeJob` est une promesse par tâche que le test résout, rejette ou annule ; `save`, `notify`, `fileName`, `size`, `warning` et l'état de l'aperçu sont des doublures.

### `export bar : « Exporter » hands the job to the queue at once, with the values and background on screen`

« Exporter » doit rendre la main tout de suite et exporter exactement ce qui est à l'écran : format, cadence, valeurs des Réglages, fond.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — clic en WebM → tâche `{ name: 'exemple', format: 'webm', fps: 30, blur: 0, values: { title: 'Bonjour' }, fill: null, toDisk: false }`, statut « exemple.webm ajouté aux exports : tu peux continuer pendant l'encodage. », « Voir les exports » visible ; MP4 sur fond vert → fill `#00b140` ; 60 choisi → fps 60.
- **Données** — une doublure de l'aperçu : `exemple`, 2 s à 30 i/s, valeurs `{ title: 'Bonjour' }`.
- **Limites** — la tâche est saisie comme un évènement, jamais lancée.
</details>

### `export bar : « Flou de mouvement » says what it costs and goes with the job`

Le flou de mouvement multiplie le temps d'export ; la barre doit le dire avant qu'on attende, et la tâche doit porter le choix.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — options « Sans flou », « Flou léger ×4 », « Flou fort ×8 », « Flou film ×32 (lent) », titre qui cite 180° ; ×8 → « Flou de mouvement ×8 : l'export prend environ 8 fois plus de temps. » ; ×4 puis « Exporter » → tâche flou 4 et les deux phrases à la suite ; retour à sans flou vide le statut.
- **Données** — la doublure de l'aperçu.
- **Limites** — la phrase de coût est comparée comme texte ; le ralentissement réel n'est pas mesuré.
</details>

### `export bar : the arrow opens « Exporter et télécharger », Esc closes it, the choice queues a download`

« Exporter et télécharger », sous la flèche, doit s'atteindre au clavier et mettre en file un téléchargement au lieu d'un fichier dans `work/`.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — la flèche ouvre le menu (`aria-expanded="true"`, focus sur l'entrée) ; Échap le ferme et rend le focus ; le choisir en MP4 met en file `['mp4', true, '#000']` (format, sur disque, fond).
- **Données** — la doublure de l'aperçu, fond en damier par défaut.
- **Limites** — le fond noir n'est vérifié que pour le damier ; Échap est envoyé au document.
</details>

### `export bar : a format the browser cannot encode is said on the bar, nothing is queued`

Un navigateur qui ne sait pas encoder le format doit le dire sur la barre, plutôt que mettre en file une tâche qui échouera.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — en MP4, avec `unsupported()` qui rend « Ce navigateur ne sait pas encoder en H.264… », « Exporter » ne met rien en file et le statut dit « ne sait pas encoder en H.264 ».
- **Données** — la doublure `unsupported`.
- **Limites** — la vraie détection du codec ne tourne pas.
</details>

### `queue : jobs run one at a time in order ; each ends saved with its line, « Télécharger » and a notification`

Deux vidéos encodées à la fois étoufferaient le navigateur ; la file les fait dans l'ordre et dit où chacune a atterri.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — deux tâches : un seul encodage lancé, compteur `2` ; à 42 % les lignes (plus récente d'abord) `nitrites` « En attente », `exemple` « 42 % » ; fini : enregistré en `exemple.webm` `video/webm`, ligne « Terminé », texte `Enregistré dans /work/exports/exemple.webm · 2,0 s · 2 ko · en N,N s`, lien `/api/files/raw?path=exports%2Fexemple.webm&download=1`, compteur `1`, notification « Export terminé : exemple.webm » ; après la seconde le compteur se cache.
- **Données** — deux tâches ; un Blob d'un octet `video/webm` ; onglet pas au premier plan.
- **Limites** — l'encodeur est remplacé ; le 2,0 s vient de la durée de la doublure, pas du fichier.
</details>

### `queue : the end of a job shows a toast ; the desktop notification only when the tab is not in front`

Quand on regarde le studio, une petite notice suffit ; une notification de bureau seulement quand l'onglet est derrière.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — onglet devant : pas de notification, une notice « Export terminé : exemple.webm » dans une zone `role="status"` ; son lien ouvre la liste des exports et la retire ; une tâche échouée → « Export échoué : casse.webm », classe `failed`, fermée par son bouton.
- **Données** — `document.hasFocus()` vrai ; une seconde tâche rejetée avec `boom`.
- **Limites** — la durée d'affichage d'une notice n'est pas vérifiée.
</details>

### `queue : a taken name comes back from the server as name-2 : the row, the link and the toast say so`

Le serveur n'écrase jamais une vidéo ; quand il en renomme une, chaque ligne de la page doit donner le vrai nom.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — enregistrement demandé pour `exemple-flou4.mp4` `video/mp4` ; la ligne dit `Enregistré dans /work/exports/exemple-flou4-2.mp4 · `, le lien télécharge `exemple-flou4-2.mp4`, la notice dit « Export terminé : exemple-flou4-2.mp4 ».
- **Données** — une doublure `save` qui répond `exemple-flou4-2.mp4` ; flou 4.
- **Limites** — le renommage est celui de la doublure ; la règle du serveur est dans `test/gallery/gallery.test.mjs`.
</details>

### `queue : « Annuler » drops a waiting job, stops the running one ; the next starts, no notification`

« Annuler » doit vraiment arrêter le travail : une tâche en attente ne démarre jamais, une tâche en cours est interrompue, la suivante part.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — tâches `a`, `b`, `c` : annuler `b` affiche « Annulé » ; annuler `a` déclenche son signal d'abandon ; lignes `c` en cours, `b` et `a` annulées ; encodages lancés : `a`, `c` seulement ; aucune notification ; « Retirer de la liste » sur `a` laisse `c`, `b`.
- **Données** — trois tâches ; `encodeJob` rejette sur son signal d'abandon.
- **Limites** — l'abandon atteint la doublure, pas un vrai encodeur.
</details>

### `queue : « Exporter et télécharger » downloads when done ; a failure says it and notifies`

Une tâche de téléchargement doit finir en fichier dans Téléchargements ; un échec doit dire pourquoi, et un enregistrement raté doit laisser la vidéo téléchargeable.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — tâche à télécharger → un téléchargement `exemple.mp4` depuis `blob:http://127.0.0.1:26300/1`, rien d'enregistré, ligne « exemple.mp4 téléchargé · 2,0 s · … » ; `casse` rejetée → ligne « Échoué », « L'export a échoué : boom », notification « Export échoué : casse.webm » ; enregistrement en échec → « L'enregistrement dans /work a échoué (HTTP 500) : la vidéo reste téléchargeable. » avec le lien visible.
- **Données** — une doublure d'URL d'objet ; le clic du lien enregistré.
- **Limites** — l'enregistrement du navigateur ne tourne pas ; l'échec est l'`Error('boom')` de la doublure.
</details>

### `queue : a blurred job says « flou ×N » on its line and hands its blur to the encoder`

Chaque ligne de la file doit dire comment sa vidéo est faite, et le flou choisi doit atteindre l'encodeur.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — lignes « MP4 · 60 i/s · à télécharger » et « WebM · 30 i/s · flou ×4 » ; le flou de la tâche vaut 4.
- **Données** — deux tâches.
- **Limites** — `encodeJob()` est remplacé ici ; l'entrée suivante exécute le vrai.
</details>

### `queue : the page's own encodeJob() hands the job's blur, fill and frame rate to encode()`

Le flou choisi dans la barre doit atteindre l'encodeur : une tâche qui l'oublierait exporterait des images nettes sous une ligne « flou ×4 ».

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — le vrai `encodeJob()` de la page fabrique son cadre caché (`iframe.export-frame`, `…/animations/nitrites/`) ; quand le cadre dit `anim:ready`, `encode()` est appelé une fois avec le format `webm`, l'info `{ duration: 2, fps: 30, width: 1920, height: 1080 }` (les 30 i/s de la tâche sur les 60 du cadre), le fond `#00b140`, le flou 4 et une fonction `frame`.
- **Données** — une tâche à 30 i/s, flou 4, fond `#00b140` ; `encode()` est un enregistreur ; le `anim:ready` du cadre est un message envoyé depuis l'origine de l'aperçu.
- **Limites** — le cadre est un iframe jsdom vide et `encode()` un enregistreur : rien n'est encodé, `frameAt` n'est pas appelé.
</details>

### `queue : the header popover opens and closes (button, Esc, a click outside)`

La liste des exports doit s'ouvrir depuis l'en-tête et depuis Aperçu, et se fermer de la façon habituelle.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — le bouton de l'en-tête l'ouvre (`aria-expanded="true"`) ; Échap la ferme ; un clic dans les messages la ferme ; « Voir les exports » dans Aperçu l'ouvre ; le bouton n'est pas dans le menu.
- **Données** — une file vide.
- **Limites** — « dehors » est un clic dans les messages ; la place est vérifiée dans le DOM, pas la mise en page.
</details>

### `export : the frame check sentences`

Une vidéo aux images identiques ou vides est souvent une animation cassée ; l'avertissement doit le dire en mots, et seulement alors.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `warning(check, 60)` : rien pour un clip normal ; « toutes les images sont identiques » pour un clip figé ; « toutes les images sont vides » ; exactement « Attention : 40 images sur 60 sont vides (image vide à 1,0 s). » ; rien pour 10 vides sur 60.
- **Données** — des objets de vérification écrits en ligne, 60 images.
- **Limites** — la vérification qui fabrique ces objets ne tourne pas ; le seuil entre 10 et 40 n'est pas situé.
</details>

### `« Exporter » : the job is queued whatever the motion setting ; the chip flies only without reduced motion, the counter pulses`

Qui a demandé moins d'animations à l'écran ne doit pas voir la pastille voler, et la tâche doit partir dans les deux cas.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — mouvement réduit éteint puis allumé : la ligne `exemple` et un encodage ; animations `['export-flight', 'export-pulse']`, ou seulement `['export-pulse']` si réduit ; la pastille volante a disparu ensuite.
- **Données** — doublures de `matchMedia` et `Element.animate` ; rectangles des boutons posés à la main.
- **Limites** — la tâche vient de l'évènement, pas d'un clic ; le trajet de la pastille n'est pas vérifié.
</details>

### `queue : leaving the page while a video encodes gets the browser's warning, not once it is done`

Fermer l'onglet en plein encodage perd la vidéo ; le navigateur doit demander d'abord, et seulement pendant un encodage.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `beforeunload` pas empêché sans tâche ; empêché pendant une tâche ; pas empêché une fois finie.
- **Données** — une tâche.
- **Limites** — jsdom n'affiche pas de boîte : seul `defaultPrevented` est lu.
</details>
