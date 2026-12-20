> English : [vault.md](vault.md)

# `test/token-pin/vault.test.mjs`

Le coffre qui garde le token dans le navigateur, scellé derrière un code ou une phrase.
Chapitre : [README.fr.md](README.fr.md)

## `test/token-pin/vault.test.mjs`

Unitaire : `web/vault.js` (`createVault`, `secretProblem`) sur le WebCrypto de Node ; IndexedDB
remplacé par un stockage en mémoire aux mêmes méthodes ; 1 000 itérations au lieu du nombre livré,
sauf dans le dernier test.

### `the shipped count is OWASP’s floor or more, and 5 tries`

Un nombre d'itérations abaissé rendrait un enregistrement volé vite cassable ; le nombre d'essais
est celui que promettent les écrans.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `ITERATIONS >= 600000`, `TRIES === 5`.
- **Données** — les deux constantes exportées.
- **Limites** — seulement les constantes : qu'un coffre par défaut utilise vraiment `ITERATIONS`
  n'est pas vérifié (voir le dernier test).
</details>

### `seal then unseal with the right code gives the token back, tries reset to 5`

Le bon code doit rendre le token exact, sinon chaque redémarrage finit en « Recolle ton accès ».

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — après `seal(TOKEN, '482913', 'pin')`, `info()` vaut `{ kind: 'pin', triesLeft: 5 }` ;
  `unseal('482913')` vaut `{ ok: true, token: TOKEN }` ; le `triesLeft` de l'enregistrement est 5.
- **Données** — un faux token `sk-ant-oat01-` + 40 « x » + `-fake` ; le code `482913`.
- **Limites** — stockage en mémoire et 1 000 itérations.
</details>

### `the stored record holds no token in clear, a 16-byte salt and a 12-byte IV, fresh at each seal`

Ce qui reste dans le stockage du navigateur doit être inutile sans le code : pas de token en clair,
un sel et un IV neufs à chaque fois.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — ni les octets chiffrés ni le JSON de l'enregistrement entier ne contiennent
  `sk-ant` ; `salt` fait 16 octets, `iv` 12, `iterations` 1000 ; un second scellement donne un autre
  sel et un autre IV.
- **Données** — le faux token, le code `482913`.
- **Limites** — seul le texte `sk-ant` est cherché : le reste du token en clair passerait.
</details>

### `a wrong code gives no token and spends one try ; the right one after it still works`

Un code faux doit coûter un essai et rien de plus : le bon code tapé ensuite ouvre toujours.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `unseal('000000')` vaut `{ ok: false, triesLeft: 4 }`, `info()` dit 4 ; puis
  `unseal('482913')` rend le token et `info()` redit 5.
- **Données** — le code `482913`, un code faux.
- **Limites** — un seul essai faux avant le bon.
</details>

### `5 wrong codes erase the record : the right code then finds nothing`

Après cinq codes faux le token scellé doit avoir disparu, pour que les essais au hasard s'arrêtent.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — les essais restants sur cinq codes faux sont `[4, 3, 2, 1, 0]` ; le stockage est
  vide ; `info()` vaut `null` ; `unseal('482913')` vaut `{ ok: false, absent: true }`.
- **Données** — les codes `000000` à `000004`.
- **Limites** — l'effacement passe par le `del` du stockage en mémoire, pas par IndexedDB.
</details>

### `the try is spent before the derivation : a check that never finishes still counts`

Fermer l'onglet pendant la vérification lente ne doit pas offrir un essai gratuit : le compteur
baisse d'abord.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — avec un `subtle.importKey` qui ne répond jamais, 20 ms après un `unseal('000000')`
  le `triesLeft` de l'enregistrement est 4.
- **Données** — un `crypto.subtle` dont `importKey` reste bloqué ; un enregistrement scellé avant
  avec le vrai.
- **Limites** — suppose que `importKey` est la première étape de la dérivation ; une attente fixe de
  20 ms.
</details>

### `a passphrase vault : the phrase opens it, typed with other spaces or composed accents too ; another phrase does not`

La phrase doit ouvrir le coffre quelle que soit la façon dont le clavier écrit espaces et accents,
et une phrase presque juste ne doit pas l'ouvrir.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — un coffre à phrase dit `{ kind: 'phrase', triesLeft: 5 }` ;
  `cheval correct pile agrafe ete` (sans accent) donne `{ ok: false, triesLeft: 4 }` ; la phrase
  avec des espaces en trop et des accents décomposés rend le token.
- **Données** — la phrase `cheval correct pile agrafe été`.
- **Limites** — l'« autre phrase » est la même sans son accent ; une seule phrase.
</details>

### `two checks at once spend two tries : the counter is read and lowered in one step`

Deux vérifications envoyées ensemble doivent coûter chacune un essai, sinon un script devinerait
deux fois pour le prix d'une.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — deux `unseal` faux en parallèle donnent les essais restants `[3, 4]` ;
  l'enregistrement dit 3.
- **Données** — les codes `000000` et `000001` en même temps.
- **Limites** — deux appels dans un même processus sur le stockage en mémoire, pas deux onglets sur
  IndexedDB.
</details>

### `a record whose kind was changed does not open, even with the right code`

Quelqu'un qui modifie l'enregistrement gardé (un code changé en phrase) ne doit ni l'ouvrir ni rien
apprendre.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — un enregistrement dont `kind` passe à `phrase` répond à `unseal('482913')` par
  `{ ok: false, triesLeft: 4 }`.
- **Données** — un enregistrement scellé, réécrit par le test.
- **Limites** — seul `kind` change ; le sel, l'IV et les données restent tels quels.
</details>

### `codes and phrases too weak are refused before anything is stored`

Un code ou une phrase trop faible doit être refusé avec la phrase qu'affiche l'écran, avant que rien
ne soit gardé.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `secretProblem` donne `Le code fait 6 chiffres.` pour `12345` et `12345a`, `''` pour
  `482913`, `Au moins 4 mots, séparés par des espaces.` pour trois mots, `Au moins 16 lettres…` pour
  `a b c d`, `''` pour `cheval correct pile agrafe` ; `seal` avec `123` est rejeté (`6 chiffres`) et
  rien n'est gardé.
- **Données** — des codes et des phrases écrits dans le test.
- **Limites** — la règle des 16 lettres est essayée avec une phrase courte, pas à sa limite.
</details>

### `forget erases the record`

« Oublier » dans Paramètres doit vraiment retirer le token scellé du navigateur.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — après `seal` puis `forget()`, `info()` vaut `null`.
- **Données** — le stockage en mémoire.
- **Limites** — `forget` sur un stockage vide n'est pas essayé.
</details>

### `the shipped count, measured here : one derivation of 600 000 iterations`

La vraie dérivation doit rester assez rapide pour déverrouiller le studio sans longue attente.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — un `seal` avec un coffre par défaut prend moins de 5 000 ms ; l'enregistrement rangé porte `iterations` égal à `ITERATIONS` et d'au moins 600 000.
- **Données** — le stockage en mémoire, le nombre d'itérations par défaut.
- **Limites** — un plafond qui dépend de la machine ; le nombre est relu dans l'enregistrement rangé, pas dans la dérivation elle-même.
</details>
