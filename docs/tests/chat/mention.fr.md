> English : [mention.md](mention.md)

# `test/chat/mention.test.mjs`

Citer un fichier de `/work` dans la zone de saisie en le glissant ou par un bouton, sans rien envoyer.

Chapitre : [README.fr.md](README.fr.md)

## `test/chat/mention.test.mjs`

Écran dans jsdom : le vrai `index.html` avec `copy.js`, `app.js`, `tabs.js` (par `test/tabs-dom.mjs`), `files.js`, `gallery.js`, `params.js` et `messages.js` ; fetch répond une galerie d'une animation et une petite liste de fichiers ; la doublure du WebSocket note ce qui serait envoyé.

### `mention : a gallery card dragged onto the chat types @animations/<name>/ in the composer, uploads nothing`

Glisser une animation sur le chat doit la citer, pas en envoyer une copie.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — la carte est déplaçable et ne porte que `{'application/x-anim-studio-path':'animations/nitrites-titre/'}` ; la survoler au-dessus du chat ajoute `dragging` ; la déposer rend la zone `Regarde @animations/nitrites-titre/ `, lui donne le focus, n'ajoute aucune pièce jointe et n'envoie rien ; un dépôt `Files` sans fichier ne change rien.
- **Données** — une animation `nitrites-titre` ; un `dataTransfer` fait à la main (jsdom n'en a pas).
- **Limites** — un vrai dépôt de fichier (un envoi) n'est pas exercé.
</details>

### `mention : « Ajouter au prompt » on a card and « @ » on a Fichiers row type the same text ; Fichiers rows drag their path, folders with /`

La galerie et Fichiers doivent citer un fichier de la même façon, pour que Claude reçoive le même chemin quel que soit le geste.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — « Ajouter au prompt » tape `@animations/nitrites-titre/ ` et donne le focus à la zone ; la ligne du dossier glisse `animations/`, celle du fichier `notes.txt` ; le `@` de la ligne (titre `Ajouter au prompt`) ajoute `@notes.txt ` ; déposer le dossier sur les messages ajoute `@animations/ ` ; rien n'est envoyé.
- **Données** — la liste de la racine : un dossier `animations`, un fichier `notes.txt`.
- **Limites** — ce dépôt se fait sur la liste des messages, pas sur la zone de saisie.
</details>

### `compose : « Demander à Claude d'ajouter des réglages » puts the request after what is typed, on its own line, not sent`

Le bouton des Réglages prépare une demande sans effacer ce que la personne écrivait, et lui laisse l'envoi.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — le bouton est caché tant que l'aperçu n'a pas répondu ; sans réglages l'état dit `Aucun pour cette animation.` ; avec `Fais-la plus lente.` tapé, la zone devient cette ligne, un saut de ligne, puis `Ajoute des réglages (le plus possible : textes, couleurs, durées, vitesse, options) à l'animation @animations/nitrites-titre/index.html, avec register({ params, build }).`, curseur à la fin ; une zone vide reçoit la demande seule ; rien n'est envoyé.
- **Données** — `preview-open` et `preview-params` (réglages vides) envoyés à la main.
- **Limites** — seulement l'état « aucun réglage » ; les espaces tapées en fin sont retirées, ce que le test fige.
</details>

### `composer : the box grows with its text, whoever writes it (typing, « Demander à Claude… », the send), and the CSS caps it at 10 lines`

Kev, en testant la 0.2.0 : une zone de 2 lignes cachait le prompt d'un exemple et un long prompt en cours ; elle grandit comme celle de l'extension VS Code.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — une écriture par le code, la frappe, `anim:compose` et l'envoi règlent chacun la hauteur de la zone sur son texte (60, 80, 120, puis 20 px) ; `style.css` donne à la zone `max-height: calc(10lh …)` et `overflow-y: auto`.
- **Données** — `scrollHeight` simulé à lignes × 20 px (jsdom ne met rien en page).
- **Limites** — le plafond de 10 lignes et le défilement sont lus dans le CSS, pas mesurés ; la vérification dans un vrai navigateur est dans le commit (captures), pas dans la suite.
</details>
