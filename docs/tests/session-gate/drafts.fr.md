> English : [drafts.md](drafts.md)

# `test/session-gate/drafts.test.mjs`

Chaque session garde ce qui a été tapé dans sa zone de saisie : par session, au rechargement, effacé à l'envoi.
Chapitre : [README.fr.md](README.fr.md)

## `test/session-gate/drafts.test.mjs`

Écran dans jsdom : la page de `test/session-gate/page.mjs` (le vrai `index.html`, `app.js`, `drafts.js`, `gate.js`…, le WebSocket simulé) ; les brouillons vivent dans `localStorage`.

### `each session keeps its own draft ; a new session opens empty`

Changer de session ne perd ni ne mélange jamais ce que la personne était en train d'écrire.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — « Pour A » tapé dans A, B montre `''` ; « Pour B » tapé dans B, A remontre « Pour A » ; une nouvelle session montre `''` ; B montre « Pour B » ; les brouillons rangés ont les clés `[A, B]`, le `text` de A est « Pour A » et son `at` un nombre.
- **Données** — les identifiants A et B de l'aide ; taper est un événement `input` sur `#prompt`.
- **Limites** — le `localStorage` de jsdom ; la nouvelle session est un message serveur envoyé à la main.
</details>

### `a reload brings the shown session’s draft back`

Recharger la page, ou un onglet qui plante, ne jette pas un message à moitié écrit.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — une seconde page, lancée avec le `anim-studio.drafts` rangé, montre « Commencé avant de recharger » dès l'arrivée du `state` de A.
- **Données** — la valeur rangée par la première page, recopiée dans `page({ stored })`.
- **Limites** — le rechargement est une seconde fenêtre jsdom, pas un vrai rechargement ; aucun message `history` n'arrive avant le `state`.
</details>

### `sent : the draft is gone ; a message the cap refuses stays one`

Un message envoyé ne revient pas comme brouillon, et celui que le plafond refuse (trois sessions déjà en cours) n'est pas perdu.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — « Envoie-moi » part et le brouillon de A vaut `''` ; avec trois sessions en cours, « Retiens-moi » reste dans la zone et dans le brouillon de A.
- **Données** — un message `status` avec B, `c`, `d` en cours.
- **Limites** — rien ne vérifie que le second message n'est pas parti ; le texte du refus n'est pas lu.
</details>

### `text typed in a new session stays when it gets its id or opens another one`

Écrire avant que le serveur ait nommé la nouvelle session ne doit pas perdre le texte quand le nom arrive.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — après une nouvelle session et « Pas encore envoyé », un `state` qui nomme A garde la zone et le brouillon de A sur ce texte.
- **Données** — texte en ligne.
- **Limites** — seul « reçoit son identifiant » est essayé ; « en ouvre une autre » est le cas d'un test plus bas.
</details>

### `at most 50 drafts : the oldest goes`

Les brouillons ne peuvent pas remplir le stockage du navigateur sans fin : au-delà de 50, le plus ancien part.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — avec 50 brouillons rangés `s0`…`s49`, taper « Le 51e » dans A en laisse 50, `s0` parti, le texte de A « Le 51e ».
- **Données** — 50 brouillons inventés (`text` `t<i>`, `at` `1000 + i`).
- **Limites** — seul `s0` est vérifié parti, pas lesquels des 49 restent ; le premier `page()` du test ne sert pas.
</details>

### `text typed in a new session, then a session with a draft opened : both kept, the draft first`

Ouvrir une session qui a déjà un brouillon n'efface pas ce qu'on vient de taper dans la nouvelle.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — « Pour B » dans B, « Pas envoyé » dans une nouvelle session, puis B : la zone contient `'Pour B\nPas envoyé'`.
- **Données** — texte en ligne.
- **Limites** — une seule combinaison ; B sans brouillon n'est pas essayé.
</details>

### `a plan’s « Créer cette animation » (anim:prompt) leaves the session’s draft alone`

Lancer une animation depuis une carte de plan n'écrase pas le brouillon de la session où était la personne.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `anim:prompt` avec « Crée la séquence 2 » envoie `[{type:'new'}, {type:'send', text:'Crée la séquence 2'}]` ; le brouillon de A est toujours « Mon brouillon ».
- **Données** — un `CustomEvent` envoyé sur le document, aucune carte de plan dans la page.
- **Limites** — le contenu de la zone après la nouvelle session n'est pas lu.
</details>
