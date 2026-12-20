> English : [markdown-dom.md](markdown-dom.md)

# `test/chat/markdown-dom.test.mjs`

Les réponses de Claude telles que la page les dessine : le Markdown, les icônes de copie, la ligne « Session reprise », la ligne de travail.

Chapitre : [README.fr.md](README.fr.md)

## `test/chat/markdown-dom.test.mjs`

Écran dans jsdom : le vrai `index.html` avec `copy.js` et `app.js` lancés comme scripts classiques, `messages.js` tel quel, des doublures pour `layout.js` ; pas de serveur, les messages passent par le `receive()` d'`app.js`, le presse-papiers est une doublure qui note ce qu'on lui donne.

### `markdown dom : a streamed reply renders every construct while it streams, HTML stays text`

Une réponse doit se lire correctement pendant qu'elle arrive, et le HTML écrit par Claude ne doit jamais s'exécuter dans la page.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — un paragraphe existe en cours de diffusion (après 13 tranches) ; à la fin une seule bulle, qui ne contient que les éléments et attributs permis, chaque titre, liste, citation, cellule et alignement de l'échantillon ; une carte de résultat `Nitrites`, tandis que la ligne de carte dans un bloc de code reste du code ; aucun `img`, `script`, `a` ni `iframe` ; l'icône de copie copie le code exact et son titre devient `Copié` ; le `0.7` en ligne copie `0.7` sans changer son texte ; un delta après la fin ouvre une seconde bulle avec `npm test` en code.
- **Données** — `test/fixtures/markdown-sample.md` plus une ligne de carte dans un bloc et une vraie ligne de carte, diffusés par tranches de 37 caractères.
- **Limites** — jsdom : pas de mise en page, pas de défilement, pas de vrai presse-papiers ; le milieu de la diffusion n'est vérifié qu'en un point.
</details>

### `markdown dom : a resumed session renders the assistant as Markdown and the user as plain text`

Ce que la personne a tapé doit s'afficher tel quel, même quand ça ressemble à du Markdown ou du HTML.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — le texte de la bulle utilisateur est exactement `**pas du gras** <b>ni du HTML</b>`, sans élément enfant ; la bulle de l'assistant passe la même vérification complète de l'échantillon que ci-dessus.
- **Données** — un `history` de deux messages : ce texte utilisateur, et `test/fixtures/markdown-sample.md` en réponse.
- **Limites** — un historique avec un tour encore en cours ne fait pas partie de ce test.
</details>

### `history : « Session reprise » after an idle session, none when it is opened mid-turn`

La ligne « Session reprise » dit où reprend une ancienne conversation ; elle serait fausse au milieu d'une réponse encore en écriture.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — un historique au repos affiche `['Bonjour','Salut','Session reprise : la suite de la conversation continue ici.']` ; un historique en cours affiche `['Écris ALPHA','ALPHA-1']`, et le delta suivant prolonge la même bulle en `ALPHA-1 ALPHA-2`.
- **Données** — des objets d'historique écrits dans le test et un delta.
- **Limites** — les lignes sont comparées par leur texte, étiquette et corps ensemble.
</details>

### `markdown dom : a 20 KB reply renders fast enough to re-render on every delta`

La page redessine toute la réponse à chaque morceau reçu ; un rendu lent figerait les longues réponses.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — la moyenne de 20 deltas d'une espace, après une réponse d'au moins 20 000 caractères, reste sous 500 ms ; le temps est affiché en diagnostic.
- **Données** — l'échantillon répété au-delà de 20 000 caractères, envoyé en un seul delta.
- **Limites** — un temps mesuré dans jsdom, pas dans un navigateur, et sensible à la charge : le relancer seul avant de le déclarer rouge ; rien n'est vérifié sur le rendu lui-même.
</details>

### `markdown dom : a one-line code block gets its copy icon too`

Une commande courte est le code qu'on copie le plus ; elle a besoin de son icône comme un long bloc.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — un clic sur l'icône copie exactement `['npm run build']`.
- **Données** — un delta contenant un bloc d'une ligne.
- **Limites** — l'étiquette et le balisage de l'icône ne sont pas vérifiés ici.
</details>

### `copy : the « Vidéos » tab prompt has the same icon, which copies the exact prompt`

Le prompt d'un plan vidéo est fait pour être collé à Claude ; la copie doit être ce prompt, au caractère près.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — la boîte du prompt affiche `Anime la molécule de nitrite :\n- rotation lente\n- fond <noir>`, son icône a l'étiquette `Copier`, et un clic copie ce texte exact.
- **Données** — `plans.js` chargé seul ; une doublure de fetch qui répond à `/api/plans` avec un plan ; l'onglet ouvert par un événement `anim:tab` envoyé à la main.
- **Limites** — `tabs.js` n'est pas chargé : le reste de l'onglet Vidéos n'est pas vérifié.
</details>

### `copy : when the clipboard refuses, the icon says « Sélectionne et copie »`

Quand le navigateur refuse le presse-papiers, la personne est invitée à copier à la main au lieu de croire que ça a marché.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — après le clic, le texte de l'icône est `Sélectionne et copie`.
- **Données** — un presse-papiers dont `writeText` refuse ; un bloc d'une ligne `x`.
- **Limites** — le chemin du refus seulement.
</details>

### `working line : shown at the end of the chat while busy, with the tool in use, gone when idle`

La ligne de travail dit à la personne que Claude est encore dessus, et avec quel outil ; elle ne doit pas rester une fois fini.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `busy: true` ajoute `.working`, son verbe finissant par `…` ; un outil `Write animations/titre/index.html` s'affiche en détail, la ligne restant la dernière ; un delta suivant la garde dernière avec un détail vide ; `busy: false` la retire.
- **Données** — des messages `state`, `tool` et `delta` écrits dans le test.
- **Limites** — le verbe lui-même n'est pas vérifié, seulement ses points de suspension.
</details>

### `history : a stopped turn (« [Request interrupted by user] ») is the quiet « Interrompu. » line, never a user bubble`

Claude Code écrit un tour arrêté dans la session comme un message de la personne ; dessiné en bulle, il se lisait comme un texte tapé par elle.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — un historique avec `[Request interrupted by user]` et `[Request interrupted by user for tool use]` entre de vrais messages affiche `msg system` « Interrompu. » pour les deux, les vraies lignes inchangées, dans l'ordre.
- **Données** — des objets d'historique écrits dans le test.
- **Limites** — ces deux formes seulement ; une ligne reformulée par une future CLI redeviendrait une bulle.
</details>
