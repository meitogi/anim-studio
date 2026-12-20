> English : [gate-page.md](gate-page.md)

# `test/session-gate/gate-page.test.mjs`

L'encart à la place de la zone de saisie quand une session est froide, longue ou un exemple livré ; ses sorties (le récap du studio, le résumé de Claude et son coût, rester) ; les pastilles.
Chapitre : [README.fr.md](README.fr.md)

## `test/session-gate/gate-page.test.mjs`

Écran dans jsdom : la page de `test/session-gate/page.mjs` (le vrai `index.html` avec `app.js`, `activity.js`, `drafts.js`, `gate.js`, le WebSocket simulé et ce que la page envoie enregistré).

### `cold : the gate replaces the box past the cache lifetime ; Joindre, drop and Envoyer off ; the 80 % band stays`

Rien ne peut être tapé, joint ou déposé dans une session au cache expiré tant que la personne n'a pas choisi une sortie.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — cache de 59 min (durée 60) : zone, Joindre et Envoyer ouverts ; 72 min : raison `'cold'`, les trois fermés, texte « Cette session dort depuis 72 min. Continuer ici fait tout relire à Claude : environ 2× plus cher. », boutons, texte, classe, bulle (`title`) et texte caché nommé par `aria-describedby` (le même) : « Récap du studio » (`primary gate-go`, « Gratuit : le studio écrit le récap lui-même, sans appel à Claude — … »), « Résumé de Claude » (`gate-summary`, « ≈ une relecture de la conversation : Claude la relit toute une fois … »), « Continuer ici » (`gate-stay`, « … environ 2× plus cher. ») ; chaque `.gate-detail` est caché ; `#composer` a `gated`, Joindre `aria-disabled="true"`, l'encart est juste avant `#prompt` ; un dépôt sur `#messages` est empêché et n'atteint jamais l'écouteur du chat ; à 85 % le bandeau rouge s'affiche et la raison reste `'cold'` ; « Continuer ici » ouvre la zone, le focus sur `#prompt` ; un cache neuf de 5 minutes donne `'long'`, puis à 6 min `'cold'`.
- **Données** — messages `cache` et `context`, heures relatives à `Date.now()`.
- **Limites** — `files.js` n'est pas chargé : le dépôt n'est vérifié que face à l'écouteur du chat ; Envoyer n'est lu que sur `#send`.
</details>

### `cold without a reply seen : the rail’s last message time ; a new session is never gated`

Une session rouverte des jours plus tard reçoit l'encart avant même qu'une réponse ait renseigné la page sur son cache.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — une entrée du rail modifiée il y a 61 × 24 minutes donne `'cold'` et « dort depuis 24 h. » ; après une nouvelle session la zone est ouverte.
- **Données** — `rail([{ id: A, title: 'Vieille', lastModified: now - 1464 min, example: false }])`, aucun message `cache`.
- **Limites** — la raison « froid » vient du seul `lastModified` ; un seul contrôle pour la nouvelle session.
</details>

### `long : 59 % open, 60 % gated, its own words`

Une conversation qui remplit le contexte est arrêtée avec des mots qui disent pourquoi, avant que Claude en oublie le début.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — 59 % (118 000 / 200 000) ouvert ; 60 % fermé `'long'`, texte « Cette conversation remplit 60 % du contexte. Plus elle est longue, plus Claude oublie le début. Une nouvelle session repart légère, avec un résumé. » ; le bandeau rouge caché à 60 %.
- **Données** — deux messages `context`.
- **Limites** — aucun message de cache, froid et long ne sont pas combinés ; le bandeau de 80 % n'est pas essayé ici.
</details>

### `« Résumé de Claude » : the handoff, the summary then the draft in the new box unsent, Copier copies it`

La sortie payante d'une session longue met le résumé de Claude dans la zone de la nouvelle session, le texte non envoyé de la personne après, et n'envoie ni l'un ni l'autre toute seule.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — à 65 % le brouillon s'affiche coupé, « « Ajoute un rebond sur le titre et un léger flou de mouvement… » », avec le texte entier en `title` ; le bouton du récap dit « Récap du studio », sa bulle et son texte décrit finissent par « Ton brouillon suit. » ; « Copier » copie le texte entier et devient « Copié » ; un clic sur « Résumé de Claude » envoie exactement `[{type:'handoff'}]`, le bouton « Claude écrit » et celui du récap sont désactivés ; après le tour du résumé, la nouvelle session et son `compose` « Résumé : le titre est animé… », la zone est ouverte et contient ce résumé, une ligne vide, puis le brouillon entier ; avec le focus, curseur à la fin ; aucun `send` n'est parti ; le brouillon de A est `''` ; un envoi part ensuite avec exactement ce texte.
- **Données** — un brouillon tapé en français ; `context` 130 000 / 200 000 ; `navigator.clipboard.writeText` remplacé par un enregistreur.
- **Limites** — le tour du résumé est joué par des messages envoyés à la main, pas par Claude ; le presse-papiers est une doublure ; jsdom n'a pas de mise en page : la zone qui grandit jusqu'à 10 lignes n'est pas mesurée.
</details>

### `« Récap du studio » : one `recap` message, no handoff ; the recap then the draft in the new box unsent`

La sortie gratuite ne demande rien à Claude depuis la page ; le récap arrive dans la zone de la nouvelle session, le texte non envoyé de la personne après.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — à 65 % avec un brouillon, le clic envoie exactement `[{type:'recap'}]` ; les trois boutons de `.gate-actions` sont alors désactivés, textes inchangés ; après la nouvelle session et son `compose`, la zone contient « Récap écrit par le studio pour reprendre la session « Logo ». », une ligne vide, « Ajoute un fondu de fin », avec le focus, curseur à la fin ; le brouillon de A est `''` ; aucun `send` ni `handoff` n'est parti.
- **Données** — un brouillon tapé, `context` 130 000 / 200 000, la première ligne du récap comme texte du `compose`.
- **Limites** — le côté serveur (le récap construit, la nouvelle session ouverte, `compose` envoyé) est dans `recap.test.mjs` ; ici il est joué par des messages envoyés à la main.
</details>

### `the recap with no draft : the recap alone in the box, no blank line`

Sans brouillon, la zone contient le récap et rien d'autre : pas de ligne vide en trop à effacer.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — rien de tapé, clic sur le récap, puis une nouvelle session et `compose` « Récap écrit par le studio. » : la zone contient exactement ce texte, avec le focus, curseur à la fin (rien de porté : seul `compose` lui donne le focus).
- **Données** — `context` à 65 %, un texte de récap en ligne.
- **Limites** — la hauteur de la zone n'est pas mesurée (jsdom).
</details>

### `the summary’s cost : « surtout lue depuis le cache » on a long session the server says is warm, one wording otherwise`

Le prix affiché à côté du résumé de Claude ne dit la vérité moins chère que quand la page sait que le cache est encore chaud.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — à 65 % sans message `cache` : le libellé est « Résumé de Claude » seul, la bulle la formulation simple « ≈ une relecture de la conversation : … » ; un `cache` de 2 min, durée 5 : la bulle commence par « ≈ une relecture de la conversation, surtout lue depuis le cache : » et contient « le cache est encore chaud », le texte décrit est le même ; « Continuer ici » dit « Claude en oublie plus le début » (session longue) ; le même avec une durée `null` : retour à la formulation simple.
- **Données** — un `context`, deux messages `cache`.
- **Limites** — une session froide a toujours la formulation simple (vérifié dans le test `cold` par sa liste de boutons seulement).
</details>

### `a failed summary : the gate comes back, the draft stays where it was`

Quand Claude ne peut pas écrire le résumé, la personne peut réessayer et le brouillon n'est pas perdu.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — après le clic et une `error` (« Le résumé pour la nouvelle session n'a pas pu être écrit. »), « Résumé de Claude » est de nouveau actif ; une nouvelle session s'ouvre vide et le brouillon de A est toujours « Change la couleur ».
- **Données** — texte en ligne, contexte à 65 %.
- **Limites** — la visibilité de l'encart après l'erreur n'est pas vérifiée, seulement le bouton ; le texte de l'erreur à l'écran n'est pas lu.
</details>

### `example : « Refaire cet exemple » opens a new session with its first prompt as is, unsent ; the example untouched`

Un exemple livré se rejoue dans une session neuve au lieu d'être modifié, avec son prompt prêt à retoucher.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — un historique de 3 messages et une entrée du rail `example: true` donnent `'example'`, texte « C’est un exemple livré avec le studio. Pour essayer, refais-le dans une nouvelle session : le prompt sera prêt, tu pourras le modifier. », boutons « Refaire cet exemple » / « Continuer ici » ; le premier envoie exactement `[{type:'new'}]` ; la nouvelle zone contient « Fais une ouverture typographique pour « Le sel », 9:16. », avec le focus, rien d'envoyé, le brouillon de A `''` ; rouvrir A remet l'encart ; « Continuer ici » l'ouvre.
- **Données** — `show(A, [3 messages d'historique])`, `rail([{ id: A, example: true, … }])`.
- **Limites** — pas de cas où l'historique n'a aucun message de l'utilisateur ; la marque d'exemple ne vient que du rail.
</details>

### `chips : hover is a short detail, a click opens the Aide at the chip’s section`

Chaque pastille en dit un peu au survol et mène à l'explication complète au clic.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — les clics sur `#context-gauge`, `#limit-5h`, `#cache-chip` envoient `anim:help` avec `usage#context`, `usage#limits`, `usage#cache` ; chaque infobulle a 4 lignes au plus et finit par « Clic : l’explication complète. » ; `aria-haspopup` vaut `dialog`.
- **Données** — `context` à 1 %, `limits` avec une fenêtre de 5 heures à 10 %, `cache` de 3 min.
- **Limites** — l'infobulle est lue comme du texte, aucun survol n'est affiché ; `#limit-week` n'est pas cliqué.
</details>
