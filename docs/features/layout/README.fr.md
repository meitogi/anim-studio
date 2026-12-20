> English : [README.md](README.md)

# Le cadre (`layout`)

![Le menu de l'en-tête et les touches ouvrent des onglets dans le panneau ; le panneau dit aux vues quel onglet est affiché et au routeur où en est la page, et range les onglets dans le navigateur ; Paramètres garde les touches et active ou coupe les notifications du bureau](schema.png)

Le cadre porte tout le reste : le chat à gauche, un panneau d'onglets à droite, le menu de
l'en-tête, les touches. Chaque lieu a sa propre adresse : Retour, Avance, un rechargement ou un
favori y ramènent. Paramètres change les touches et les notifications du bureau.

## Comment ça s'imbrique

Le schéma n'est pas une suite : chaque pièce dit aux autres ce qui a changé.

- **En-tête et touches** — le menu (« Galerie », « Vidéos », « Fichiers », « Pages », « Skills »,
  « Terminal »), ← → (Retour, Avance ; un clic droit ou un appui long liste les « Étapes
  précédentes » ou « Étapes suivantes »), et une touche par action hors des champs de texte : `N` nouvelle session,
  `C` écrire, `G` `F` `V` `P` les vues, `E` panneau en grand, `X` fermer le panneau, `W` fermer
  l'onglet, `/` chercher, `H` Aide, `,` Paramètres, `?` les touches ; `Alt+↓` / `Alt+↑` l'onglet
  suivant ou précédent ; Aperçu a les siennes (`preview`).
- **Panneau** — caché jusqu'à l'ouverture d'un onglet. Un onglet par animation, page ou fichier ;
  Galerie, Fichiers, Vidéos, Pages, Skills, Terminal autant qu'on veut. « + » en ouvre un
  (recherche, animations récentes d'abord), « Tous les onglets » les liste, « Afficher en grand »
  lui donne toute la largeur (le « Ouvrir à côté » d'une carte du chat en sort : chat à gauche, vue à droite), le séparateur règle sa largeur (25 à 75 %). Un panneau ouvert
  replie la colonne ; le fermer la rend comme tu l'avais laissée. Sous 820 px le panneau couvre la fenêtre, « ‹ Chat » le ferme.
- **Les vues** — le panneau envoie `anim:tab` à la vue affichée ; chaque vue (Aperçu, Fichiers…)
  se construit et garde son propre état dans son onglet.
- **Adresse et étapes** — chaque changement de lieu est une étape de l'historique du navigateur,
  avec son adresse (`/galerie`, `/animation/<nom>`, `/fichiers/…`, `/session/<id>`, `?grand`).
  Retour rouvre un onglet fermé ; un terminal fermé est sauté. Alt+← et Alt+→ sont réservés à ça.
- **Rangement** — les onglets et leur état, la largeur et le mode du panneau, la colonne, les
  touches et l'interrupteur des notifications restent dans le navigateur ; les étapes durent
  autant que l'onglet du navigateur.
- **Paramètres** — « Token » (`token-pin`), « Raccourcis » (clique une touche, appuie sur la
  nouvelle ; une touche prise propose « Échanger » ; « Tout remettre par défaut »),
  « Notifications ».
- **Notifications du bureau** — activées par défaut, demandées au premier « Exporter » ou au
  premier message : quand Claude a fini pendant que la fenêtre n'est pas devant (« Animation prête : <titre> »,
  « Plan prêt : <titre> », ou « Claude a fini »), et quand un export se termine.

### Les pièces

| Pièce | Où elle tourne | Ce qu'elle fait |
|---|---|---|
| Le panneau et ses onglets | la page | la rangée d'onglets, « + », « Tous les onglets », le séparateur, « Afficher en grand » |
| Le routeur | la page | adresses, étapes, Retour / Avance, défilement et carte choisie restaurés |
| Les touches | la page | la liste des actions, leur touche par défaut et les tiennes, les garde-fous |
| Paramètres | la page, une fenêtre | « Raccourcis », « Notifications » (et « Token ») |
| Les notifications | la page | la `Notification` du navigateur, quand la fenêtre n'est pas devant |

### Les données

Tout est dans le navigateur : aucun serveur ne garde quoi que ce soit du cadre. Formes : [DATA.md](DATA.md).

## Technique

<details>
<summary>Fichiers, fonctions, formats, tests</summary>

### Fichiers

- `web/layout.js` — `openKind()`, `showPanel()` / `closePanel()`, `changed()` (envoie
  `anim:moved`), `openAnimation()`, `openPage()`, `resultCard()` (les cartes du chat), le séparateur.
- `web/tabs.js` — `createTabs()` (ouvrir, fermer, étapes, `record()`, `go()`), la rangée, les
  listes « + » et « Tous les onglets ». `web/tabs.css` — leur allure.
- `web/router.js` — `parse()` / `format()` d'une adresse, `record()`, `settle()` sur `popstate`,
  `move()` (Retour / Avance), la liste des étapes.
- `web/shortcuts.js` — les actions et leurs touches, `keyOf()`, `assign()`, `swap()`, `reset()`,
  `dispatch()`.
- `web/settings.js` — la fenêtre Paramètres et « Raccourcis ». `web/settings.css` — son allure.
- `web/notify.js` — `notify()`, `turnTitle()`, l'interrupteur.
- `web/layout.css` — la grille de la page, la fenêtre étroite.
- Hors de la fonctionnalité : les modules des vues (`web/preview.js`, `web/files.js`…), les
  adresses de la page servies avec `index.html` dans `server/server.mjs`.

### Formats

- Les clés de rangement et les entrées d'historique : [DATA.md](DATA.md).
- Une touche : `Ctrl`, `Meta`, `Alt`, `Shift` et la touche, reliés par `+` (`Shift+E`, `Alt+ArrowLeft`).

### Tests

- Le cahier de tests, chaque test expliqué (pourquoi, ce qu'il vérifie, ses limites) : [tests/layout/](../../tests/layout/README.fr.md)
- `test/layout/tabs.test.mjs` — règles d'ouverture, numérotation, fermeture, rechargement, étapes et onglets fermés.
- `test/layout/router.test.mjs` — chaque adresse dans les deux sens, une étape par déplacement,
  Retour / Avance, rechargement, Alt+← / Alt+→, la liste des étapes.
- `test/layout/layout-views.test.mjs` — « Afficher en grand », la rangée d'onglets et ses touches,
  « + », « Tous les onglets », rechargement.
- `test/layout/shortcuts.test.mjs`, `settings.test.mjs` — les touches, conflits, « Échanger »,
  rangement, garde-fous ; Paramètres.
- `test/layout/notify.test.mjs` — activées par défaut, demandées une fois, la notification de fin de tour.
- Pas testé : le séparateur et sa largeur, le tiroir de la fenêtre
  étroite, `Alt+↑` / `Alt+↓`, l'appui long sur ← →.

### Invariants

- Aucune touche ne se déclenche pendant qu'on écrit dans un champ, ni quand une fenêtre est ouverte.
- Deux actions ne partagent jamais une touche ; Alt+← et Alt+→ ne peuvent pas être prises.
- Le même lieu deux fois fait une seule étape ; une nouvelle étape efface les étapes en avant.
- Pas de notification quand la fenêtre est devant, ni tant qu'un sous-agent travaille encore dans la session affichée.

</details>
