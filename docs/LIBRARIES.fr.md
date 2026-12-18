> English : [LIBRARIES.md](LIBRARIES.md)

# Les bibliothèques d'animation

Quelle bibliothèque Claude prend, pourquoi celles-là, et ce qui existe d'autre. Les versions et
l'image sont dans [STACK.md](STACK.md#animation-toolkit) ; cette page donne les raisons.

## 1. Simple

| Pour faire… | Claude prend | Utilisé par les exemples livrés |
|---|---|---|
| toute animation : la ligne de temps, les courbes | `gsap` | 13 sur 13 |
| de la 2D à plat : formes, texte, graphiques | le Canvas 2D du navigateur | 13 |
| de la 3D : objets, molécules, produits | `three` (+ `postprocessing`, `troika-three-text`) | 7 |
| beaucoup de sprites, des lueurs, des filtres en 2D | `pixi.js` + `pixi-filters` | 0 |
| des données, des graphiques, des cartes | `d3`, `topojson-client`, `world-atlas`, `papaparse` | 2 |
| des objets qui tombent, rebondissent, s'empilent | `matter-js` (2D), `cannon-es` (3D) | 1 |
| un fichier After Effects / LottieFiles | `lottie-web` | 0 |
| une transition entre deux scènes | `gl-transitions` | 0 |
| du texte en tracés vectoriels | `opentype.js` | 0 |
| des couleurs, un mouvement organique | `culori`, `simplex-noise`, `bezier-easing` | 0 |
| des icônes et des logos de marques | `lucide-static`, `@tabler/icons`, `simple-icons` | 0 |
| des polices | 10 familles `@fontsource` | 3 d'entre elles |

Tout est installé dans l'image : rien à télécharger pour celles-là. Pour le reste, Claude
installe dans le dossier de l'animation (`npm install`, à travers la passerelle).

## 2. Comment ça s'emboîte

### Pourquoi celles-là

Tailles mesurées le 2026-12-18 en installant le fichier de verrouillage de la boîte à outils :
sur le disque, puis compressées comme une couche d'image (ce que télécharge une installation).
La boîte à outils entière : **360 Mo sur le disque, 122,7 Mo compressés, 35 068 fichiers** —
la couche de 122 Mo que mesure la séparation cœur / app.

| Bibliothèque | Verdict | Disque / téléchargement |
|---|---|---|
| `gsap` | Gardée : tous les exemples ; la seule bibliothèque d'interpolation dont la ligne de temps en pause se place à un instant nativement. | 6,3 / 1,8 Mo |
| `three` | Gardée : 7 exemples ; la référence de la 3D sur le web. | 21,0 / 4,7 Mo |
| `postprocessing`, `troika-three-text` | Gardées avec three : petites, et la réponse du guide pour le bloom, la profondeur de champ, le texte 3D. Jamais utilisées : les exemples prennent `three/addons`. | 4,2 / 1,1 Mo |
| `d3`, `topojson-client`, `world-atlas`, `papaparse` | Gardées : les exemples du globe et des bocaux de sucre. | 12,3 / 3,3 Mo |
| `matter-js`, `cannon-es` | Gardées : un exemple, et peu coûteuses. `cannon-es` n'a plus de version depuis 2022. | 1,7 / 0,4 Mo |
| `opentype.js`, `culori`, `simplex-noise`, `bezier-easing` | Gardées : jamais utilisées, mais les recettes du guide les citent et elles ne coûtent presque rien. | 4,9 / 1,1 Mo |
| `vite` | Gardé : c'est le serveur de l'Aperçu et la vérification de Claude, pas une bibliothèque d'animation. | 33,7 / 13,2 Mo |
| Polices latines (8 `@fontsource`) | Gardées : Montserrat, Bebas Neue et Roboto Mono sont dans les exemples. | 14,2 / 13,6 Mo |
| `pixi.js`, `pixi-filters` | **Aucun exemple ne s'en sert ; 91 Mo.** Candidat pack. | 90,9 / 24,5 Mo |
| `lucide-static`, `@tabler/icons`, `simple-icons` | **Jamais utilisées ; 22 839 fichiers, 65 % des fichiers de la boîte à outils.** Candidat pack. | 88,7 / 16,7 Mo |
| `lottie-web` | **Jamais utilisée ; une douzaine de versions du lecteur, et 10,5 Mo de tests.** Candidat pack. | 25,4 / 4,7 Mo |
| `gl-transitions` | **Jamais utilisée ; les shaders en 5 variantes (GLSL, GLSL ES 3, WGSL, SkSL, Metal), le GLSL en fait 1,6 Mo.** Candidat pack. | 25,1 / 5,9 Mo |
| `noto-color-emoji`, `noto-sans` | **Jamais utilisées ; une police ne se compresse pas.** Candidat pack. | 32,0 / 31,7 Mo |

### Les packs

Un **pack** est un groupe de bibliothèques qui sort de l'image et s'installe à la demande :
Claude l'installe la première fois qu'une animation en a besoin, le studio s'en souvient, et on
le retire en un clic depuis une vue Stockage (taille, dernière utilisation). Le découpage cœur /
app donne aux packs leur propre volume, modifiable, à côté de la boîte à outils en lecture seule
([core-split](features/core-split/README.fr.md)).

Les cinq candidats ci-dessus ensemble : **262 Mo sur le disque, 83,5 Mo à télécharger, 30 942
fichiers** — 73 % de la boîte à outils. Ce qui resterait : **98 Mo sur le disque, 39 Mo à
télécharger, 4 131 fichiers**. Tous les exemples livrés marchent avec ce qui reste. En 0.2.0,
tout reste dans l'image ; sortir ou non se décide avec Kev.

Des packs qui n'existent pas aujourd'hui, et ne seraient jamais installés qu'à la demande :

- **dotLottie** (`@lottiefiles/dotlottie-web`) : lit les fichiers `.lottie` que sert
  LottieFiles aujourd'hui, et le Lottie JSON ; une version ce mois-ci, quand `lottie-web` n'en a
  plus eu depuis 2025-05.
- **Rapier** (`@dimforge/rapier3d-compat`, `rapier2d-compat`) : une physique maintenue, mesurée
  déterministe (trois lancements, les mêmes 300 images au bit près) ; 15 Mo en 3D, 12 Mo en 2D.
- **Rive** (`@rive-app/canvas`) : lit les fichiers `.riv` faits dans l'éditeur Rive.

## 3. Technique

### Ce qu'une bibliothèque doit faire ici

D'après [anim-runtime.js](../runtime/anim-runtime.js), [check.mjs](../runtime/check.mjs) et le
guide de Claude ([template/.claude/CLAUDE.md](../template/.claude/CLAUDE.md)) :

1. **Se placer à un instant** : l'export demande l'image `t` dans n'importe quel ordre, donc une
   image est une fonction pure de `t`. Le runtime prend une timeline GSAP ou tout objet qui a
   `seek(t)`, `pause()`, `play()`. Une bibliothèque qui a sa propre horloge (une boucle de rendu,
   une simulation avancée en temps réel) n'entre que derrière un adaptateur : arrêter sa boucle,
   dessiner depuis le `onUpdate` de la timeline, et pour tout ce qui avance pas à pas (physique,
   particules), **simuler une fois au chargement et rejouer les images gardées**.
2. **Un seul canvas** : seul le `<canvas>` est capturé ; pas de DOM, d'animation CSS ni de
   `<video>` par-dessus. Une bibliothèque qui empile plusieurs canvas (les calques de Konva, les
   deux de Fabric) n'entre pas.
3. **WebGL** : `preserveDrawingBuffer: true` (sinon la capture est vide) et `alpha: true`, effacé
   en transparent.
4. **Hors ligne, import par nom** : résolu depuis `/node_modules` par le Vite de l'Aperçu, sans
   réseau. Une bibliothèque qui va chercher son WASM sur un CDN (dotLottie, Rive) doit être
   pointée vers le fichier local ; les versions `-compat` de Rapier l'embarquent.
5. **`build()` synchrone** : un `build` async qui rend une timeline GSAP attend la fin de la
   timeline (une timeline GSAP est un « thenable »). Ce qui est async (WASM, polices) se fait une
   fois, avant `register()`.
6. **Licence** : le studio est MIT ; une bibliothèque doit permettre d'être redistribuée dans
   l'image.
7. **Taille** : ce qu'elle ajoute à chaque installation, face à la fréquence de son usage.

### Le reste de l'inventaire

Dernière version et licence lues sur registry.npmjs.org le 2026-12-18 (`npm view`) ; la date est
celle de cette version. Verdict : **oui**, **adaptateur** (entre avec le schéma du point 1 ou 4),
**non**.

| Genre | Bibliothèque | Version, licence, date | Verdict | Note |
|---|---|---|---|---|
| Timeline | GSAP | 3.15.1, Standard « no charge », 11-04 | oui | La nôtre. Pas une licence libre : voir plus bas. |
| | anime.js | 5.1.0, MIT, 12-16 | oui | `createTimeline({ autoplay: false })`, `seek(ms)`. Le remplaçant MIT si GSAP devait partir. |
| | Motion | 15.0.3, MIT, 12-15 | adaptateur | Faite pour le DOM et WAAPI ; les valeurs simples passent par `onUpdate`. |
| | Theatre.js | 0.7.2, Apache-2.0 (studio AGPL), 2024-05 | non | Un éditeur d'images clés ; à l'arrêt depuis 2024. |
| | popmotion, tween.js | 11.0.5 / 25.0.0, MIT, 2022 / 2024 | non | Remplacée par Motion ; tween.js n'apporte rien de plus que GSAP. |
| 2D | PixiJS | 8.23.0, MIT, 11-11 | oui | La nôtre. `autoStart: false`, `app.render()` dans `onUpdate`. |
| | Paper.js | 0.17.0, MIT, 11-03 | oui | Opérations booléennes sur les tracés ; recoupe le Canvas 2D. |
| | Two.js | 0.8.26, MIT, 12-08 | oui | Rendu canvas, `two.update()` depuis la timeline ; recoupe le Canvas 2D. |
| | p5.js | 2.4.0, LGPL-2.1, 11-11 | adaptateur | `noLoop()` + `redraw()` ; a son propre canvas ; LGPL. |
| | Konva, Fabric | 10.14.0 / 7.4.0, MIT | non | Plusieurs canvas ; faites pour des éditeurs. |
| 3D | three.js | 0.187.0, MIT, 10-30 | oui | La nôtre. |
| | Babylon.js | 9.40.0, Apache-2.0, 12-14 | oui | Moteur complet, 75,7 Mo ; rien que three ne fasse ici. |
| | PlayCanvas | 2.25.0, MIT, 12-17 | adaptateur | Moteur avec sa propre boucle, 54,6 Mo. |
| | OGL, regl | 1.0.11 Unlicense / 2.1.1 MIT | oui | WebGL minimal ; utile pour un shader, pas pour une scène. |
| Fichiers | lottie-web | 5.13.0, MIT, 2025-05 | oui | La nôtre. Rendu canvas, `goToAndStop(image, true)`. |
| | dotLottie | 0.84.0, MIT, 12-15 | adaptateur | WASM depuis jsDelivr par défaut ; `setFrame()`. |
| | Rive | 2.61.0, runtime MIT, 12-17 | adaptateur | WASM depuis unpkg par défaut ; les machines à états avancent, elles ne se placent pas : se placer = rejouer depuis 0. Éditeur propriétaire. |
| Texte | opentype.js, troika | 2.0.2 / 0.54.0, MIT | oui | Les nôtres. Troika met le texte en page en async : attendre `sync()`. |
| | harfbuzzjs | 1.6.4, MIT, 10-22 | inutile | Mise en forme des écritures complexes ; le Canvas 2D le fait déjà via le navigateur. |
| Physique | matter-js, cannon-es | 0.20.0, MIT, 2024 / 2022 | adaptateur | Les nôtres ; simuler une fois, rejouer. |
| | Rapier 2D / 3D | 0.21.0, Apache-2.0, 09-25 | adaptateur | Maintenue, déterministe (mesuré) ; 12 / 15 Mo. |
| | planck.js | 1.5.1, MIT, 10-12 | adaptateur | Box2D pour la 2D. |
| Particules | tsParticles | 4.6.0, MIT, 11-13 | non | Sa boucle et son canvas, pensée pour le DOM. |
| | three-nebula | 13.3.0, MIT, 09-19 | adaptateur | Pas à pas : simuler une fois, comme la physique. |
| Graphiques, cartes | ECharts, Chart.js, Vega | 6.1.0 Apache-2.0 / 4.6.3 MIT / 6.4.3 BSD | adaptateur | Leurs propres animations : les couper, interpoler les données depuis GSAP. ECharts 60 Mo. |
| | MapLibre GL | 6.22.0, BSD-3, 12-10 | non | Tuiles par le réseau, chargées en async. `d3-geo` + `world-atlas` couvrent les cartes. |
| Vidéo d'abord | Remotion | 4.0.550, licence propre, 12-14 | non | Remplacerait runtime, Aperçu et export ; licence entreprise payante dès 4 personnes. |
| | Motion Canvas | 3.17.2, MIT, 2024-12 | non | Scènes en générateurs, son éditeur ; en sommeil depuis début 2025. |
| | Revideo | 0.11.0, MIT, 2026-07 | non | Fork de Motion Canvas avec rendu sans écran ; calme depuis juillet 2026, télémétrie active par défaut. |

### La licence de GSAP

Depuis la 3.13 (2025-04), GSAP et tous ses plugins sont gratuits, usage commercial compris, sous
la licence « Standard No Charge » de Webflow. Ce n'est pas une licence libre : elle interdit
d'utiliser GSAP dans un outil qui concurrence la création d'animations visuelle de Webflow. Les
explications publiées s'accordent : du code écrit par une IA est couvert, et un produit fait
avec GSAP aussi. anim-studio génère du code, mais c'est aussi un outil pour faire des
animations : un cas limite à trancher, pas à supposer. Le runtime ne dépend pas de GSAP (tout
objet qui a `seek(t)`), et anime.js est le remplaçant MIT.

### Mesurer à nouveau

`npm ci` de [template/toolkit](../template/toolkit/package.json) dans un dossier vide ; pour
chaque groupe, les paquets atteints seulement depuis lui (dépendances, optionnelles et pairs)
dans `package-lock.json`, leurs fichiers additionnés (disque), puis `tar | gzip -6`
(téléchargement). Les totaux retombent sur la couche de l'image : 122 Mo, 35 068 fichiers.

### Sources

- Versions, licences, dates, tailles décompressées : registry.npmjs.org, `npm view`, 2026-12-18.
- Licence GSAP : [gsap.com/standard-license](https://gsap.com/standard-license) (injoignable
  depuis le conteneur) ; lue via [enrichr.dev](https://enrichr.dev/blog/is-gsap-free.html),
  [cloudspress.com](https://www.cloudspress.com/gsap-is-free-for-commercial-use-with-one-important-license-exception/),
  [zumkai.com](https://zumkai.com/en/post/gsap-free-license).
- Remotion : [LICENSE.md](https://github.com/remotion-dev/remotion/blob/main/LICENSE.md),
  [remotion.dev/pricing](https://www.remotion.dev/pricing).
- État de Motion Canvas, Revideo, Theatre.js :
  [vanja.io](https://vanja.io/motion-graphics-claude-code/),
  [moonjar.ai](https://moonjar.ai/blog/remotion-alternatives),
  [Hacker News](https://news.ycombinator.com/item?id=47121188).
- Rive : [exodeui.com](https://www.exodeui.com/questions/is-rive-free-for-commercial-use/),
  [softwr.com](https://www.softwr.com/software/rive-animation).
- URLs des WASM : lues dans les paquets publiés (`dotlottie-web` 0.84.0, `@rive-app/canvas` 2.61.0).
