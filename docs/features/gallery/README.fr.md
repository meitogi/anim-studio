> English : [README.md](README.md)

# Galerie (`gallery`)

![Le serveur du studio lit les dossiers de work/animations/ et donne la liste à la Galerie ; pour chaque carte, la Galerie ouvre l'animation dans un cadre caché, en reçoit une image à son instant d'affiche et la garde dans le cache du navigateur ; « Ouvrir » ouvre Aperçu, « Ajouter au prompt » cite l'animation dans le chat](schema.png)

La Galerie montre chaque animation de `work/animations/` en carte fixe, la plus récente d'abord :
chercher, trier, l'ouvrir, la citer dans le chat avec « Ajouter au prompt », ou la supprimer.
Survoler une carte joue l'animation. Les vignettes sont faites dans ton navigateur et gardées là.

## Comment ça s'imbrique

### Le déroulé

Les numéros sont ceux des flèches du schéma.

1. **Lit** — le serveur liste les dossiers de `work/animations/` qui ont un `index.html` : le
   `<title>` de la page, la `duration` et les `fps` de `meta.json`, la présence de `CREDITS.md`,
   et la date du fichier le plus récent à la racine du dossier.
2. **La liste** — la Galerie la demande au chargement de la page, après chaque tour de Claude, et
   sur son bouton d'actualisation. Elle montre 48 cartes, puis 48 de plus avec « Afficher plus » (ou quand ce bouton arrive à l'écran).
3. **Ouvre** — pour une carte qui arrive à l'écran, la Galerie ouvre l'animation dans un cadre
   caché, sur l'origine d'aperçu, une animation à la fois.
4. **Une image** — l'animation se place à son instant `poster` déclaré (sinon à 40 % de sa durée)
   et renvoie cette image ; elle est réduite à 480 px de large. En cas d'échec, la carte affiche
   « Pas de miniature ».
5. **Gardée par date** — la vignette est rangée dans le navigateur avec la date du dossier : elle
   n'est reprise que quand l'animation change.
6. **« Ouvrir »** — le bouton, ou un clic sur la vignette, ouvre l'animation dans son propre onglet Aperçu.
7. **« Ajouter au prompt »** — écrit `@animations/<nom>/` dans la zone du chat ; glisser la carte
   sur le chat fait pareil. Rien n'est envoyé ni téléversé.

Supprimer demande d'abord (« Supprimer « nom » ? »), puis efface le dossier de `/work` ; ça ne
s'annule pas. « + Ajouter des fichiers », ou des fichiers déposés sur la Galerie, vont dans
`work/uploads/`. La recherche et « Uniquement du projet en cours » viennent de `projects`.

### Les pièces

| Pièce | Où elle tourne | Ce qu'elle fait |
|---|---|---|
| La Galerie | la page | cartes, « Afficher plus », tri, lecture au survol, ajout de fichiers, suppression |
| Les vignettes | la page, un cadre caché sur l'origine d'aperçu | une capture à la fois, le cache du navigateur |
| La liste | le conteneur `app` | `/api/animations`, lue dans les dossiers à chaque demande |
| L'origine d'aperçu | son propre processus dans le conteneur `app` (Vite) | sert `/work` en lecture seule aux cadres (l'API de fichiers des pages à part), sur le port de la page + 1 |

### Les données

Les animations sont des dossiers de `work/` ; le serveur ne garde rien sur elles. Le navigateur
garde une vignette par animation et le tri choisi. Formes : [DATA.md](DATA.md).

## Technique

<details>
<summary>Fichiers, fonctions, formats, tests</summary>

### Fichiers

- `server/gallery.mjs` — `listAnimations(work)`, `listReferences(work)` (les vidéos de référence
  d'Aperçu), `handleGallery()` (les routes), `startPreview()` (l'origine d'aperçu : Vite en mode
  middleware, ses en-têtes et sa politique de sécurité du contenu ; lancé par `server/preview-child.mjs`). `saveExport()` et les routes
  `/vendor/mediabunny` qui s'y trouvent relèvent d'`export`.
- `web/gallery.js` — `refresh()`, les cartes, `pager()`, `sorted()`, `play()` / `stop()` (un seul
  cadre vivant), `remove()`, `addFiles()`. `formatLabel()` donne `16:9`, `9:16`, `1:1`, `4:3`, `3:4`.
- `web/thumbs.js` — `thumbnail(anim)`, `capture(name)`, `shrink()` (WebP, 480 px), la file et le
  rangement IndexedDB.
- `web/gallery.css` — la grille et les cartes (il porte aussi les styles d'Aperçu et de la barre d'export).
- `template/animations/exemple/` — l'animation d'exemple (livrée par `examples`).
- Hors de la fonctionnalité : `frameAt()` et `animationUrl()` dans `web/preview.js`, le
  `anim:seek` du runtime, `upload()` et `remove()` dans `server/files.mjs`, `deletePath()` et
  `confirmBox()` dans `web/confirm.js`, `tagMenu()` et la recherche dans `web/projects.js`.

### Formats

- La liste, la vignette rangée, les routes : [DATA.md](DATA.md).
- Une vignette : l'image à l'instant `poster` de l'animation, sinon à 40 % de sa durée ; 480 px de
  large au plus, en WebP.
- Limites : 20 s pour charger le cadre, 10 s pour l'image ; 4 Gio par fichier ajouté.

### Tests

- Le cahier de tests, chaque test expliqué (pourquoi, ce qu'il vérifie, ses limites) : [tests/gallery/](../../tests/gallery/README.fr.md)
- `test/gallery/gallery.test.mjs` — `listAnimations` (index.html obligatoire, meta.json, un
  meta.json cassé ignoré, CREDITS.md, titre, ordre, dossiers à point), les routes et le contrôle
  d'origine, la politique de sécurité de la page, l'origine d'aperçu en lecture seule, sans
  `/api` et sans sortie de `/work`.
- `test/gallery/gallery-scale.test.mjs` — 48 puis 48, recherche et case du projet sur toute la
  liste, tri retenu, une seule carte vivante, vignettes demandées pour les cartes visibles et une
  fois par date, un échec affiché, une capture à la fois.
- `test/chat/mention.test.mjs` — une carte glissée sur le chat, et « Ajouter au prompt ».
- `test/files/files.test.mjs` — les noms libres de l'envoi et la suppression de dossier qu'utilise la Galerie.
- Pas testé : le bouton supprimer avec son dialogue et ses messages, « + Ajouter des fichiers » et
  ses messages, « Ouvrir », l'actualisation après un tour, `formatLabel()` avec de vraies tailles.

### Invariants

- Une animation est un dossier de `work/animations/` avec un `index.html` ; les dossiers à point sont ignorés.
- Les animations ne tournent que sur l'origine d'aperçu, jamais dans la page : la Galerie n'écoute
  que les fenêtres de ses propres cadres.
- Ajouter des fichiers n'écrase jamais : un nom pris devient `nom-2.ext`.
- Une vignette n'est jamais utilisée pour une date plus récente de son animation.

</details>
