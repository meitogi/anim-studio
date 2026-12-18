> English : [notify.md](notify.md)

# `test/layout/notify.test.mjs`

Les notifications du bureau : quand le navigateur est sollicité, l'interrupteur, la fin d'un tour. Chapitre : [README.fr.md](README.fr.md)

## `test/layout/notify.test.mjs`

Écran dans jsdom : le vrai `index.html` et `web/notify.js` (imports retirés, `parseMessage` de `web/messages.js` fourni), avec une doublure de la classe `Notification` qui enregistre ce qui est affiché et répond à la demande d'autorisation comme le test le dit ; `document.hasFocus` et `localStorage` réglés par page.

### `on by default : the browser is asked at the first « Exporter » or message sent, once ; the switch turns them off, remembered`

Demander l'autorisation au chargement est refusé par les navigateurs et agace ; la demander au premier vrai geste, une fois, est ce qui garde les notifications utilisables.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `#notify-switch` est un `role="switch"`, allumé, rien demandé au chargement ni envoyé avant l'autorisation ; le premier message envoyé demande une fois, « Exporter » ensuite ne redemande pas ; `notify('Export terminé : exemple.webm', 'Enregistré dans /work/exports/exemple.webm')` affiche exactement ce titre et ce texte ; éteindre range `off` et n'envoie plus rien ; une page avec `off` rangé ne demande rien tant qu'on ne rallume pas.
- **Données** — la doublure de `Notification` qui répond `granted` ; trois pages : deux sans rien de rangé, une avec `off` rangé.
- **Limites** — `notify()` est appelé directement, pas via les événements de l'app ; seuls titre et texte sont enregistrés (ni clic, ni fermeture).
</details>

### `switch : a refusal shows « bloquées par le navigateur » and nothing is sent`

Quand le navigateur refuse, la personne doit voir pourquoi rien n'arrive, plutôt qu'un interrupteur qui a l'air allumé.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — la demande répondue `denied` : une demande, interrupteur éteint, `#notify-state` affiche exactement `bloquées par le navigateur`, rien envoyé ; rebasculer ne redemande rien et range `off` ; une page avec `denied` et `on` rangé montre l'interrupteur éteint et le même texte.
- **Données** — les options `permission` et `answer` de la doublure.
- **Limites** — les autres états d'un vrai navigateur (une demande ignorée) ne sont pas modélisés.
</details>

### `switch : no Notification API, or no localStorage`

Un navigateur sans notifications, ou au stockage bloqué, ne doit pas casser la page.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — sans l'API : interrupteur `disabled`, texte exactement `non prises en charge par ce navigateur` ; sans stockage : l'interrupteur est allumé par défaut, l'éteindre arrête l'envoi (0 envoyé), le rallumer en envoie 1.
- **Données** — `api: false` ; un `localStorage` dont l'accès lève `SecurityError`.
- **Limites** — l'appel `notify('x')` sans l'API n'a pas d'assertion : seulement qu'il ne lève pas d'erreur.
</details>

### `end of turn : not focused and nothing running → one notification titled from the card`

La personne passée sur une autre fenêtre doit apprendre que l'animation est prête, par son titre.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — message de l'utilisateur, morceaux de réponse, une question, un outil, une ligne d'Activité en cours puis finie : rien envoyé ; puis une réponse qui se termine par `Animation prête : [Titre des nitrites](/animations/nitrites-s01-titre/)` et un résultat `success` envoient exactement `{ title: 'Animation prête : Titre des nitrites', body: '' }`.
- **Données** — des événements `anim:server` écrits à la main ; page sans le focus, autorisation `granted`.
- **Limites** — un tour, une carte ; le texte est vérifié vide, rien de plus.
</details>

### `end of turn : focused, or a row still running → nothing ; no card → « Claude a fini » ; a plan`

Notifier pendant que la personne regarde, ou pendant qu'un sous-agent travaille encore, serait du bruit ; le titre dit ce qui est prêt.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — avec le focus : 0 envoyé ; une ligne `task` en cours : 0 envoyé ; ensuite `Corrigé.` donne `Claude a fini`, une carte `Plan prêt : [Les nitrites](/videos/nitrites/PLAN.md)` donne `Plan prêt : Les nitrites` ; avec `off` rangé : 0 envoyé.
- **Données** — deux pages au focus et au stockage différents ; la doublure de `document.hasFocus`.
- **Limites** — les titres seulement, pas les textes ; le focus est la valeur de la doublure, pas une vraie perte de focus de la fenêtre.
</details>

### `another session ends its turn : « Claude a fini » named by its rail title, tagged once per session ; not the session shown, not when focused`

Avec plusieurs sessions en cours, la personne doit savoir laquelle a fini, et recevoir une notification par session, pas une pile.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — les sessions A et B en cours, puis arrêtées pendant que A est affichée : exactement `{ title: 'Claude a fini', body: 'Logo animé', tag: 'turn-B' }` ; C qui s'arrête avec le focus n'envoie rien ; la session affichée A qui finit son tour envoie `{ title: 'Claude a fini', body: 'Titre des nitrites', tag: 'turn-A' }`.
- **Données** — deux `button.session-open` dans le rail, écrits par le test avec les `title` `Titre des nitrites` et `Logo animé` ; des messages `status`.
- **Limites** — les titres du rail viennent de boutons écrits par le test, pas du vrai rail ; C, qui n'a pas de bouton, n'est essayée qu'avec le focus.
</details>

### `turnTitle : the last card of the turn wins ; a card inside a code block is code`

Le titre doit nommer la bonne chose quand une réponse contient plusieurs cartes, ou montre une carte comme exemple dans du code.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — une carte d'animation puis une carte de plan donnent `Plan prêt : Suite` ; la carte dans un bloc de code donne `Claude a fini` ; une ligne en échec ne retient pas la notification : `Animation prête : Titre des nitrites`.
- **Données** — `turnTitle` pris dans la page, les textes en littéraux.
- **Limites** — les lignes ne portent que `state` ; un texte vide n'est pas essayé.
</details>
