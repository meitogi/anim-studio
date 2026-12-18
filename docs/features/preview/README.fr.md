> English : [README.md](README.md)

# Aperçu (`preview`)

![Aperçu ouvre l'animation dans un cadre sur l'origine d'aperçu, servie en lecture seule depuis work/ par Vite ; l'animation lit son params.json enregistré et dit à Aperçu qu'elle est prête ; « Enregistrer » dans Réglages envoie les valeurs au serveur du studio, qui écrit params.json](schema.png)

Aperçu joue une animation dans son onglet : lecture, pause, rejouer, une ligne de temps à
glisser, image par image, un fond (damier, noir, vert ou une vidéo de référence) et un format.
« Comme la vidéo » la joue comme l'export la rendra. Réglages change en direct les réglages que
l'animation déclare, et « Enregistrer » les garde.

## Comment ça s'imbrique

### Le déroulé

Les numéros sont ceux des flèches du schéma.

1. **Ouvre** — ouvrir une animation (une carte de la Galerie, une carte du chat, une adresse
   `/animation/<nom>`) lui donne un onglet ; Aperçu charge `/animations/<nom>/` dans un cadre sur
   l'origine d'aperçu. Chaque onglet garde son propre cadre : changer d'onglet ne recharge rien.
2. **Sert** — le serveur d'aperçu, Vite dans le conteneur `app`, sert `/work` en lecture seule,
   et le runtime `/anim-runtime.js` depuis l'image ; il recharge l'animation quand Claude la modifie.
3. **Valeurs enregistrées** — l'animation appelle `register({ params, build, … })` ; le runtime
   lit son `params.json`, garde les valeurs qui collent à ce que l'animation déclare, et la construit.
4. **anim:ready** — le runtime donne à Aperçu la durée, les images par seconde, la taille, les
   réglages et leurs valeurs. Aperçu la pilote ensuite par messages : lecture, pause, aller à un
   instant (elle répond avec l'image), nouvelles valeurs.
5. **« Enregistrer »** — Réglages montre un champ par réglage déclaré (texte, nombre, curseur,
   couleur, liste, case), groupés ; chaque changement part tout de suite à l'animation.
   « Enregistrer » envoie les valeurs au serveur du studio ; « Valeurs par défaut » remet celles
   déclarées.
6. **Écrit** — le serveur écrit `params.json` dans le dossier de l'animation. D'ici là,
   « Non enregistré » : un export prend les valeurs à l'écran.

« Comme la vidéo » demande à l'animation chaque image aux images par seconde de l'export, et avec
le flou de mouvement mélange plusieurs instants par image, comme l'export. Avant d'écrire
« Animation prête », Claude lance `runtime/check.mjs` : l'animation doit démarrer et se placer à
cinq instants.

### Les pièces

| Pièce | Où elle tourne | Ce qu'elle fait |
|---|---|---|
| Aperçu | la page | la barre, la ligne de temps, les touches, un cadre par onglet, « Comme la vidéo » |
| Réglages | la page, sous ou à côté d'Aperçu | le formulaire, les valeurs en direct, « Enregistrer » |
| Le runtime | dans le cadre de l'animation, sur l'origine d'aperçu | `register()`, les messages, la lecture de `params.json` |
| Le serveur d'aperçu | son propre processus dans le conteneur `app` (Vite sous bubblewrap), jamais celui du serveur du studio | sert `/work` en lecture seule sur le port de la page + 1 |
| La vérification | un processus Node que Claude lance | démarre l'animation sans navigateur, la place à 0, 25, 50, 75, 100 % |

### Les données

Le seul fichier est `params.json`, les valeurs de Réglages enregistrées. La position de chaque
onglet (instant, fond, format, valeurs non enregistrées) est gardée par le navigateur avec les
onglets. Formes : [DATA.md](DATA.md).

## Technique

<details>
<summary>Fichiers, fonctions, formats, tests</summary>

### Fichiers

- `web/preview.js` — `open(name)`, `frameAt(t)` (une image), `seekTo()`, `step()` (« Comme la
  vidéo »), `showTab()` / `hold()` (un cadre par onglet), `PREVIEW` (le port de la page + 1),
  `animationUrl()`.
- `web/params.js` — le formulaire de Réglages : `render()`, `read()`, `send()`, `refresh()`,
  l'enregistrement. `web/params.css` — son allure.
- `server/params.mjs` — `PUT /api/animations/<nom>/params` : `checkValues()`, `save()`.
- `runtime/anim-runtime.js` — `register()`, `describe()`, `describeParams()`, `coerceValue()`,
  `mergeValues()`, `applyValues()`, `handleMessage()`, `serialRebuild()` (les dernières valeurs gagnent). Première ligne :
  `anim-runtime 5`.
- `runtime/check.mjs` — `node /opt/anim-studio/runtime/check.mjs animations/<nom>` ; sortie 0
  bon, 1 échec, 2 non vérifiable sans navigateur (WebGL).
- `runtime/vite.config.mjs` — `runtimes(dir)`, le greffon qui sert les runtimes depuis l'image ;
  son export par défaut sert au `vite build` de Claude.
- `server/preview.mjs` — `startPreviewProcess()` lance l'aperçu dans son propre processus, en bac
  à sable, le relance s'il meurt et l'arrête avec le serveur ; `sandboxArgs()`, `previewEnv()`.
  `server/preview-child.mjs` — ce processus : Vite sur `/work`, un tuyau vers le serveur.
- Hors de la fonctionnalité : `startPreview()` dans `server/gallery.mjs`, le flou de mouvement
  dans `web/blur.js`, la barre d'export dans `web/export.js`, les touches dans `web/shortcuts.js`.

### Formats

- Les messages entre Aperçu et l'animation, la route, `params.json` : [DATA.md](DATA.md).
- Images par seconde qu'une animation peut déclarer : 24, 25, 30, 60 (sinon 30). Par défaut :
  5 s, 30 i/s, 1920 × 1080.
- Une image est attendue 10 s ; « Comme la vidéo » avance aux images par seconde de l'export.

### Tests

- Le cahier de tests, chaque test expliqué (pourquoi, ce qu'il vérifie, ses limites) : [tests/preview/](../../tests/preview/README.fr.md)
- `test/preview/params-runtime.test.mjs`, `params-dom.test.mjs`, `params-api.test.mjs` — les
  valeurs du runtime, le formulaire, la route et ses refus.
- `test/preview/preview-goto.test.mjs`, `preview-tabs.test.mjs` — « Aller à », les boutons
  image par image, un cadre par onglet, l'état après rechargement, la ligne de temps.
- `test/preview/check.test.mjs`, `check-slow-build.test.mjs` — la vérification sur des exemples de test.
- `test/preview/process.test.mjs`, `postcss-config.test.mjs` — le code de `/work` tourne dans le
  processus de l'aperçu, sans le token ; sous bubblewrap il ne voit aucun autre processus et n'écrit que `/work/pages` (sauté là
  où bubblewrap n'est pas installé, lancé dans l'image de l'app : [SECURITY.fr.md](../token-pin/SECURITY.fr.md)).
- `test/gallery/gallery.test.mjs` — le placement et les messages du runtime, l'origine d'aperçu.
- `test/export/export-preview.test.mjs` — « Comme la vidéo » avec et sans flou de mouvement.
- Pas testé : le rechargement par Vite quand Claude enregistre un fichier, la vérification sur une
  vraie animation dans un navigateur, « Enregistrer » qui échoue après qu'Aperçu a déjà pris les
  valeurs pour enregistrées.

### Invariants

- Vite ne tourne jamais dans le processus du serveur du studio. Le sien ne reçoit ni token ni
  moyen de nommer un autre processus, le serveur ne lui envoie rien, et il n'écrit que
  `/work/pages` : ce que Claude écrit dans `/work` s'exécute là.
- L'animation ne tourne jamais dans la page : seulement sur l'origine d'aperçu, qui sert `/work`
  en lecture seule et les runtimes (ni `/api`, ni `..` ; l'API de fichiers des pages à part).
- Aperçu n'accepte les messages que de cette origine ; le runtime que de sa fenêtre parente.
- `params.json` ne contient que des textes, nombres et booléens, écrit par un fichier temporaire renommé.
- Une valeur du mauvais type revient à la valeur par défaut du réglage ; un nombre hors bornes y
  est ramené.

</details>
