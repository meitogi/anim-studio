> English : [router.md](router.md)

# `test/layout/router.test.mjs`

Les adresses du studio et le Précédent / Suivant du navigateur. Chapitre : [README.fr.md](README.fr.md)

## `test/layout/router.test.mjs`

Écran dans jsdom : le vrai `index.html` avec les scripts de la page `app.js`, `copy.js`, `tabs.js`, `files.js`, `pages.js`, `layout.js`, `gallery.js` et `router.js` lancés comme scripts classiques ; `fetch` répond 120 animations (`a-1` … `a-120`), une petite arborescence (`work`, `claude`) et une page `notes` ; Aperçu, `projects.js`, les vignettes et le WebSocket sont des doublures.

### `routes : every place has its readable path, and reads back the same`

Une adresse copiée ou mise en favori doit rouvrir le même endroit, et une adresse fausse ne rien ouvrir.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — 17 endroits : `format()` donne l'adresse et `parse()` rend l'endroit, clé par clé — par exemple `/galerie?session=<S1>&grand`, `/animation/logo%20anim%C3%A9`, `/fichiers/memory/?racine=claude`, `/editeur/projects/nitrites/CLAUDE.md`, `/videos/nitrites`, `/terminal` ; `/session/pas-un-uuid` et `?session=x` ne donnent pas de session, `/nimporte-quoi` et un `%E0%A4%A` cassé pas de vue.
- **Données** — deux identifiants de session en littéraux ; les valeurs par défaut d'un endroit (racine `work`, type `dir`).
- **Limites** — les deux fonctions seules : aucun état de page.
</details>

### `each panel move is one history entry ; Back / Forward restore it`

Précédent doit défaire un déplacement dans le panneau, comme sur n'importe quel site — pas sortir du studio ni sauter plusieurs étapes.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — galerie, une animation, « En grand » deux fois, une page, Fichiers, un dossier, fermeture : adresses `/galerie` … `/fichiers/animations/`, `/`, huit nouvelles entrées ; `#panel-newtab` pointe sur l'adresse courante en `_blank` ; `history.back()` pas à pas rend chaque adresse et chaque vue (Aperçu `a-5`, à côté puis en grand) ; le bouton ← et `history.forward()` n'ajoutent pas d'entrée.
- **Données** — les 120 animations, l'arborescence, la page ; `preview.open` qui enregistre le nom.
- **Limites** — l'historique de jsdom, pas celui d'un navigateur ; Aperçu est une doublure, l'animation elle-même n'est pas montrée.
</details>

### `Back to the gallery : at the card clicked, with its scroll ; the chat untouched`

En revenant d'une animation, la personne attend la galerie là où elle l'a laissée, pas en haut, et son brouillon intact.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — galerie défilée à 900, carte `a-70` ouverte, puis Précédent : le `scrollTop` de la galerie revaut 900, `a-70` est la seule carte `.selected`, le `scrollTop` du chat vaut 77 et la zone de saisie contient toujours `brouillon`.
- **Données** — les 120 animations ; défilements et brouillon posés par le test.
- **Limites** — sans mise en page rien ne borne le défilement : le test relit la valeur que le routeur a gardée.
</details>

### `a reload : the place and the history entry (scroll, card) come back`

Un rechargement au milieu de la galerie ne doit pas perdre la place dans une longue liste.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — ouvert sur `/galerie` avec l'entrée `{ n: 3, scroll: { panel: 640 }, card: 'a-90' }` : défilement 640, vue `gallery`, `a-90` sélectionnée, l'étape arrière active.
- **Données** — l'état d'historique écrit avant que `router.js` tourne.
- **Limites** — `n: 3` est posé mais pas vérifié.
</details>

### `loading each route opens its place, and pushes nothing`

Ouvrir une adresse directement (un favori, un lien depuis un plan) doit arriver à cet endroit sans ajouter d'historique.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `/animation/a-3?grand` (Aperçu `a-3`, en grand, rien rangé), `/page/notes` (son cadre), `/fichiers/animations/a-1/index.html` (le fichier affiché), `/fichiers/memory/?racine=claude`, `/editeur/CLAUDE.md?racine=claude` (un éditeur, onglet `CLAUDE.md`), `/videos/nitrites`, `/terminal`, `/pages`, `/galerie`, `/session/<S1>` ; un fichier disparu retombe sur son dossier ; `history.length` inchangé à chaque fois.
- **Données** — l'arborescence, `/api/files/text` qui répond `texte`, `/api/sessions` qui répond `[]`.
- **Limites** — surtout des vérifications de présence : une vue ouverte avec le mauvais contenu passe ; le texte de l'éditeur n'est pas lu.
</details>

### `a session in the URL is resumed for display : no message is sent ; opening one rewrites the entry`

Une adresse avec une session doit montrer cette conversation, sans rien envoyer à Claude, et suivre la session affichée.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `/galerie?session=<S1>` envoie exactement `[{ type: 'resume', sessionId: S1 }]` ; un état pour S2 réécrit l'adresse en `?session=<S2>` sans nouvelle entrée ; `reset` donne `/galerie` ; panneau fermé elle devient `/session/<S2>` ; jamais de `send` ; `/terminal` avec S2 comme session au repos du serveur donne `/terminal?session=<S2>`.
- **Données** — un WebSocket qui enregistre chaque message ; les messages du serveur passés par le `receive` de la page.
- **Limites** — le serveur est fait de messages écrits à la main ; l'affichage de la conversation n'est pas regardé.
</details>

### `Alt+← / Alt+→ : one panel step ; not inside a text field`

Alt+← saute un mot pendant la saisie : il ne doit pas faire perdre sa place au panneau depuis la zone de saisie.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — après avoir ouvert Pages (`/pages`) : Alt+← dans `#prompt` n'est pas bloqué et l'adresse reste ; sur la page il est bloqué et va à `/` ; sans rien avant il est laissé au navigateur ; Alt+→ revient à `/pages`.
- **Données** — des keydown sur `#prompt` et sur le corps de la page.
- **Limites** — « pris en charge » se lit dans `defaultPrevented` ; le saut de mot lui-même n'est pas vu.
</details>

### `« Voir le plan › » : /videos/<sujet> ; that Vidéos tab keeps its plan, a new one from the menu has none`

Le lien de la carte d'un plan doit ouvrir ce plan, et un second onglet Vidéos ne doit pas l'écraser.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `openVideos('nitrites')` donne `/videos/nitrites` ; Galerie puis cet onglet le redonnent ; le Vidéos du menu donne `/videos` et un second onglet Vidéos.
- **Données** — la page avec ses doublures.
- **Limites** — vérifié par les adresses et le nombre d'onglets ; le plan affiché n'est pas lu.
</details>

### `steps : Back reopens a closed tab at its place ; a closed terminal is skipped ; ← → name where they go ; the list of steps`

Précédent sert aussi à récupérer un onglet fermé par erreur ; son infobulle doit dire où il mène.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — infobulles `Retour : rien avant`, `Retour : a-5 (Alt+←)`, `Avance : rien après`, `Avance : Terminal (Alt+→)` ; clic droit sur Précédent : `Étapes précédentes` avec `a-5 — fermé, le rouvrir`, `Galerie`, `Chat` ; choisir la première rouvre `a-5` à sa place entre Galerie et Terminal ; un terminal fermé est sauté ; `history.go(-1)` arrive sur `/animation/a-5`.
- **Données** — les 120 animations ; clics et `contextmenu` envoyés.
- **Limites** — des textes français exacts : toute reformulation le fait échouer ; les touches Alt nommées dans les infobulles ne sont pas pressées ici.
</details>

### `an animation tab reads as its <title> (the folder in its tooltip), the folder name when it has none ; a tab opened before the list came gets it`

Un onglet nommé `a-7` ne dit rien ; c'est le titre de l'animation que la personne reconnaît.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `a-7` affiche `a-7` tout de suite, puis `Nitrites — S01 Titre`, infobulle `Nitrites — S01 Titre — animations/a-7/` ; `a-8`, sans titre, reste `a-8`.
- **Données** — la septième animation reçoit le titre `Nitrites — S01 Titre`.
- **Limites** — « plus tard » vaut dix ticks ; un titre qui arrive après la liste n'est pas essayé.
</details>
