> English : [README.md](README.md)

# Déverrouiller le studio (`token-pin`)

![Ton code ouvre une clé dans la page, la clé ouvre le token scellé dans le navigateur, le token part dans la mémoire du serveur et le processus claude ; les pages et les commandes de Claude ne l'atteignent jamais](schema.png)

Après avoir collé ton token Claude, tu peux le garder dans ce navigateur, chiffré derrière un
code à 6 chiffres ou une phrase de passe. Au démarrage suivant, « Déverrouiller le studio »
demande le code au lieu du token. Cinq codes faux l'effacent.

## Comment ça s'imbrique

### Le déroulé

Garder : une fois le token collé accepté par le serveur, Paramètres › Token demande « Garder ton
accès dans ce navigateur ? » — un code tapé deux fois, ou « Phrase de passe plutôt qu'un code ».
Déverrouiller, à un démarrage où le serveur n'a pas de token et où ce navigateur en garde un
(les numéros sont les flèches du schéma) :

1. **Code + sel** — « Déverrouiller le studio » prend les six chiffres (ils valident seuls) ou
   la phrase ; PBKDF2 en fait une clé, avec le sel de l'enregistrement. Un essai est compté
   avant.
2. **Token scellé** — l'enregistrement vient de l'IndexedDB de la page.
3. **Déchiffrer** — la clé l'ouvre. Un code faux dit combien d'essais restent ; le cinquième
   efface l'enregistrement et ouvre Paramètres › Token pour recoller.
4. **POST /api/token** — la page envoie le token exactement comme un token collé, puis l'oublie.
   Un token que Claude n'accepte plus est effacé, avec la raison.
5. **Environnement du processus** — le serveur le garde en mémoire et le donne au processus
   `claude`, dont les commandes ne le voient jamais.

« Code oublié ? Recolle ton accès. » ouvre Paramètres › Token ; un token gardé là remplace
l'ancien, « Pas cette fois » l'efface. Avec un accès gardé, Paramètres › Token commence par lui
(« Déverrouiller » tant que le serveur n'en a pas, « Changer le code », « Oublier ») ; les étapes
pour coller se replient derrière « Coller un nouveau token ». Qui peut lire quoi : [SECURITY.fr.md](SECURITY.fr.md).

### Les pièces

| Pièce                       | Où elle tourne              | Ce qu'elle fait                                            |
| --------------------------- | --------------------------- | ---------------------------------------------------------- |
| Le coffre                   | la page                     | dérive la clé, scelle et ouvre le token, compte les essais |
| « Déverrouiller le studio » | la page, au démarrage       | les 6 cases ou la phrase, les essais restants              |
| La ligne « gardé »          | la page, Paramètres › Token | garder après un collage, changer le code, oublier          |
| Le serveur                  | le conteneur `app`          | garde le token en mémoire, inchangé depuis la 0.1          |

### Les données

Un enregistrement dans l'IndexedDB du navigateur, à l'adresse de la page du studio : le token
scellé, son sel et son IV, le nombre d'itérations, le type (code ou phrase) et les essais
restants. Ni le code ni la clé ne sont gardés. Formes : [DATA.md](DATA.md).

## Technique

<details>
<summary>Fichiers, fonctions, formats, tests</summary>

### Fichiers

- `web/vault.js` — `createVault()` : `info`, `seal`, `unseal`, `forget` ; `idbStore()` (avec
  `spend`, l'essai en une transaction) ; `secretProblem()`, `normalize()` ; `ITERATIONS`,
  `TRIES`.
- `web/unlock.js`, `web/unlock.css` — la fenêtre `#unlock`, l'étape et la ligne `#keep`, les
  cases du code (dans « Choisis un code », le chiffre tapé s’affiche 800 ms, puis un point).
- `web/app.js` — le formulaire du token ; envoie `anim:token-missing` et `anim:token-accepted`
  (annulables), écoute `anim:token-changed`. Il ne sait rien du coffre.
- `server/token.mjs` — le token dans la mémoire du serveur.

### Formats

- PBKDF2-SHA-256, 600 000 itérations, sel de 16 octets ; AES-256-GCM, IV de 12 octets, sel et IV
  neufs à chaque scellement, clé non extractible ; `kind` et les itérations liés en données
  additionnelles.
- Le secret est pris après normalisation Unicode NFKC, sans espaces autour, un seul espace entre
  les mots. Un code fait 6 chiffres ; une phrase au moins 4 mots et 16 lettres.

### Tests

- Le cahier de tests, chaque test expliqué (pourquoi, ce qu'il vérifie, ses limites) : [tests/token-pin/](../../tests/token-pin/README.fr.md)
- `test/token-pin/vault.test.mjs` — WebCrypto de Node : aller-retour, code faux, effacement à 5,
  l'essai compté d'abord, deux vérifications en même temps, un enregistrement modifié, pas de
  token en clair dans l'enregistrement.
- `test/token-pin/unlock-dom.test.mjs` — jsdom sur le vrai `index.html` : ce qui part vers
  `/api/token`, le décompte, l'effacement, un double envoi, changer, oublier, pas de « token »
  sur l'écran de déverrouillage.
- Pas testé sous Node : IndexedDB lui-même (`idbStore`) ; il a tourné dans Chrome avant l'ajout
  de la transaction de `spend`.

### Invariants

- Le token en clair n'est jamais gardé ; il ne vit dans la page qu'entre un collage et
  « Garder », ou entre le déchiffrement et le POST.
- Un essai est compté avant toute dérivation ; 0 essai restant, plus d'enregistrement.
- Rien n'a changé côté serveur : le coffre finit par le même `POST /api/token` qu'un collage.

</details>
