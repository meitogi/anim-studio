> English : [limits.md](limits.md)

# `test/session-gate/limits.test.mjs`

Les fenêtres de 5 heures et de la semaine du compte, et l'horloge du cache, lues dans ce que rapporte l'Agent SDK.
Chapitre : [README.fr.md](README.fr.md)

## `test/session-gate/limits.test.mjs`

Unitaire pour les trois premiers (`windowsFromEvent`, `windowsFromUsage` de `server/chat.mjs`), puis le chat lui-même (`createChat` avec une doublure scriptée de la requête du SDK, sans HTTP).

### `rate_limit_event : every window the CLI read from the headers`

Les pastilles 5 h et semaine montrent les chiffres que Claude Code a vraiment reçus, sous la forme où il les envoie vraiment.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — l'événement enregistré donne `{ five_hour: { percent: 37, resetsAt: 1796742907000, status: 'allowed' }, seven_day: { percent: 12, resetsAt: 1797077707000, status: 'allowed' } }`.
- **Données** — `MEASURED`, un `rate_limit_event` enregistré depuis le CLI 2.1.337 livré, face à une API simulée (son champ `unifiedWindows`, absent des types du SDK).
- **Limites** — un seul événement enregistré ; un CLI plus récent pourrait changer le champ sans que ce test le sache.
</details>

### `rate_limit_event : only the declared fields name one window ; overage is not a window`

Un événement avec les seuls champs déclarés remplit quand même la bonne pastille, et un avis de dépassement n'invente jamais de fenêtre.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `seven_day`, `rejected`, utilisation 1 donne `{ seven_day: { percent: 100, resetsAt: 1797077707000, status: 'rejected' } }` ; `overage` donne `{}` ; `five_hour` sans utilisation donne `{}`.
- **Données** — événements en ligne.
- **Limites** — les autres valeurs de `rateLimitType` ne sont pas essayées.
</details>

### `usage_EXPERIMENTAL : the windows when available, null without the profile scope`

La seconde source des limites, le point d'accès d'usage, est lue quand le compte le permet et ignorée sinon.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `rate_limits_available: false` donne `null` ; un compte `max` à 41 % et 100 % donne `five_hour { percent: 41, status: 'allowed' }` et `seven_day { percent: 100, status: 'rejected' }`, les heures de remise à zéro lues en ISO.
- **Données** — objets d'usage en ligne.
- **Limites** — `utilization_precise` (99,8) est ignoré ; `rejected` ne vient que de 100 % ; un `seven_day_sonnet` non nul n'est pas essayé.
</details>

### `limits : sent from the stream, kept across sessions, sent to a tab that opens late`

Les limites valent pour tout le compte : une nouvelle session ou un onglet ouvert plus tard les montre tout de suite.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — après « bonjour », un message `limits` `{ five_hour 37 %, seven_day 12 %, source: 'headers' }` ; la fonction d'usage a été appelée deux fois avec `{ skipBehaviors: true }` ; après une nouvelle session, un onglet tardif reçoit five_hour 37 % et aucun message `cache`.
- **Données** — le chat avec `[init, MEASURED, result]` et une doublure d'usage qui répond « indisponible ».
- **Limites** — la source d'usage ne sert pas ici ; l'onglet tardif n'est vérifié que pour `limits` et l'absence de `cache`.
</details>

### `limits : the usage endpoint when it answers ; its failure never breaks the chat`

Quand le point d'accès d'usage échoue, la personne reçoit quand même la réponse de Claude et les limites du flux.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — usage qui répond : le dernier `limits` a `source: 'usage'`, five_hour `{ percent: 41, … }`, seven_day `{ percent: 18, resetsAt: null }` ; usage qui lève « missing profile scope » : un `result` `success`, five_hour 37 % venu du flux, aucun message `error`, une ligne de journal `usage: missing profile scope`.
- **Données** — doublures d'usage ; un compteur fait valoir 18 % à la seconde réponse.
- **Limites** — 18 % dépend de la doublure appelée deux fois ; un seul genre d'échec.
</details>

### `cache : after each reply, its lifetime from the usage, kept when a reply does not say it`

L'horloge du cache sait si le cache de Claude dure une heure ou cinq minutes, ce qui décide quand une session devient froide.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — une réponse avec un cache d'une heure, puis une qui ne dit rien, donnent `ttl` `[60, 60]`, `at` après le départ et `now ≥ at` ; une nouvelle session avec un cache de 5 minutes donne `ttl` `5` ; une autre nouvelle session dont la réponse ne dit rien donne `null`.
- **Données** — le `cache_creation` de chaque résultat : `{1h: 500}`, le zéro par défaut de l'aide, `{5m: 300}`, tout à zéro.
- **Limites** — « ne dit rien » est joué par des compteurs à zéro, jamais par un champ absent.
</details>
