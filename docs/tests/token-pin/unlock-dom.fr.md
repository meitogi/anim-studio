> English : [unlock-dom.md](unlock-dom.md)

# `test/token-pin/unlock-dom.test.mjs`

Les écrans autour de l'accès gardé : « Garder », « Déverrouiller le studio », Paramètres › Token.
Chapitre : [README.fr.md](README.fr.md)

## `test/token-pin/unlock-dom.test.mjs`

Écran dans jsdom : le vrai `web/index.html` avec `settings.js`, `shortcuts.js`, `unlock.js`,
`copy.js`, `app.js`, et le vrai `vault.js` sur le WebCrypto de Node (1 000 itérations) ; seul
IndexedDB est un stockage en mémoire. `/api/token` est une doublure qui note chaque token envoyé
(`dead` reçoit un refus) ; le WebSocket ne se connecte jamais. Une seconde page sur le même stockage
tient lieu de redémarrage.

### `paste then choose a code : the window stays on « Garder », the store holds the sealed token, the next start unlocks`

Le parcours heureux en entier : coller une fois, choisir un code, et le démarrage suivant ne demande
que le code.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — le token est envoyé une fois ; Paramètres reste ouvert sur `Garder ton accès dans ce navigateur` ; taper `48a29b13` laisse `482913` dans le champ ; après « Garder » la fenêtre se ferme et le stockage tient `kind: 'pin'`, `triesLeft: 5` ; une nouvelle page ouvre « Déverrouiller le studio », et taper `482913` suffit à renvoyer le même token et à la fermer.
- **Données** — un faux token `sk-ant-oat01-` + 40 « a » + `-fake` ; un même stockage pour les deux pages.
- **Limites** — une nouvelle fenêtre jsdom sur le même objet, pas un vrai rechargement avec IndexedDB ; des attentes fixes de 60 à 150 ms.
</details>

### `« Choisis un code » shows the digit just typed for a moment, then a dot ; the other code fields never show it`

Taper un code sans le voir fait des erreurs ; le montrer en entier se lit par-dessus l'épaule. Comme sur un téléphone, seul le dernier chiffre s'affiche, un court instant.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `4` affiche `4` ; `48` affiche un point puis `8` ; après 900 ms, deux points ; effacer un chiffre n'affiche rien ; un `482913` collé affiche cinq points et `3` ; un chiffre tapé dans « Retape-le » et à l'écran de déverrouillage (après redémarrage) affiche tout de suite un point.
- **Données** — le faux token collé, le champ « Choisis un code ».
- **Limites** — le délai de 800 ms est attendu par une vraie pause de 900 ms, pas une fausse horloge ; le champ « Code actuel » de Paramètres › Token n'est pas essayé.
</details>

### `codes that differ, or too short, are refused and nothing is stored`

Un code mal tapé doit être repéré avant que le token ne soit scellé derrière un code que personne ne
connaît.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `123` affiche `Le code fait 6 chiffres` ; `123456` contre `123457` affiche `Les deux codes diffèrent` ; le stockage reste vide.
- **Données** — le faux token collé, un stockage vide.
- **Limites** — les messages sont cherchés comme texte dans la ligne, leur place à l'écran ne l'est pas.
</details>

### `« Pas cette fois » keeps nothing and closes the window`

Refuser de garder l'accès ne doit rien laisser dans le navigateur.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — après « Pas cette fois » le stockage est vide et Paramètres est fermé.
- **Données** — le faux token collé, un stockage vide.
- **Limites** — aucun accès n'existait avant : effacer un ancien relève du test « Code oublié ».
</details>

### `the passphrase option : 4 words at least, then the unlock screen asks for the phrase`

La phrase doit être un vrai choix : trop courte refusée, puis gardée, et le démarrage suivant
demande la phrase, pas un code.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — le bouton de bascule passe le champ en `type="password"` ; `trois mots seulement` affiche `Au moins 4 mots` ; `cheval correct pile agrafe` deux fois garde `kind: 'phrase'` ; la page suivante dit `Phrase oubliée ? Recolle ton accès.` et valider la phrase renvoie le token.
- **Données** — des phrases écrites dans le test, le faux token.
- **Limites** — la phrase est posée et validée par script (`requestSubmit`), pas tapée touche à touche.
</details>

### `wrong code ×5 : the tries counted down on screen, then the access erased and the token window opened`

La personne doit voir combien d'essais il reste, et après le cinquième code faux être renvoyée
recoller son accès.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — les messages disent, dans l'ordre, `Code faux. Encore 4 essais.`, `… 3 essais.`, `… 2 essais.`, `Code faux. Dernier essai.` ; puis l'écran de déverrouillage se ferme, Paramètres s'ouvre avec `5 essais faux : ton accès a été effacé de ce navigateur. Recolle-le.`, le stockage est vide, la ligne « gardé » est cachée et rien n'a atteint le serveur.
- **Données** — un enregistrement qui scelle le token derrière `482913` ; les codes `000000` à `000004`.
- **Limites** — une attente fixe de 100 ms par code ; le cinquième message n'est jamais lu, la fenêtre s'est fermée.
</details>

### `Enter on top of the 6-digit auto-submit runs one check : one try spent ; the field is empty once closed`

Six chiffres valident d'eux-mêmes ; appuyer aussi sur Entrée ne doit pas coûter un second essai.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — taper `000000` puis valider le formulaire laisse `triesLeft: 4` et `Code faux. Encore 4 essais.` ; un `482` à moitié tapé est vidé quand la fenêtre se ferme.
- **Données** — l'enregistrement scellé.
- **Limites** — le formulaire est validé par script, pas par une vraie touche Entrée.
</details>

### `a wrong code after a reload still counts : the count lives with the record`

Recharger la page ne doit pas rendre les essais déjà dépensés.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — un code faux sur une page, un autre sur une seconde page du même stockage, affiche `Code faux. Encore 3 essais.`.
- **Données** — un stockage scellé partagé par deux fenêtres jsdom.
- **Limites** — le « rechargement » est une seconde fenêtre sur le même objet, pas un IndexedDB gardé par un navigateur.
</details>

### `« Code oublié » : the token window ; a new token pasted replaces the old access, « Pas cette fois » erases it`

Un code oublié doit mener à recoller l'accès, en disant que le nouveau remplace l'ancien.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — le lien ferme l'écran de déverrouillage et ouvre Paramètres ; coller un autre token affiche `Il remplace l’accès gardé avant` ; « Pas cette fois » vide le stockage ; seul le nouveau token a été envoyé.
- **Données** — l'enregistrement scellé ; un second faux token (`b` au lieu de `a`).
- **Limites** — « Garder » n'est pas cliqué ici : que le nouveau token remplace vraiment l'ancien enregistrement n'est pas vérifié.
</details>

### `an access Claude no longer accepts is erased after unlocking, with the reason`

Un token gardé qui a expiré ou été révoqué ne doit pas être reproposé à chaque démarrage.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — déverrouiller un enregistrement qui scelle `dead` envoie `dead`, la doublure répond refusé, le stockage est vidé et Paramètres dit `Claude n’accepte plus ton accès gardé`.
- **Données** — un enregistrement qui scelle le texte `dead` derrière `482913`.
- **Limites** — le refus est la réponse fixe de la doublure, le vrai contrôle du serveur ne tourne pas.
</details>

### `Paramètres › Token : the kept line, change the code (old one spends a try when wrong), forget`

Changer le code doit demander l'ancien (et compter un ancien faux), et « Oublier » doit vraiment
effacer.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — le serveur tient déjà le token : pas d'écran de déverrouillage ; la ligne dit `protégé par un code à 6 chiffres` ; « Changer le code » avec l'ancien `111111` affiche `Code faux. Encore 4 essais.`, avec `482913` affiche `Nouveau code enregistré` ; un coffre neuf ouvre alors avec `135790` et refuse `482913` (`triesLeft: 4`) ; « Oublier » vide le stockage et la ligne dit `il faudra recoller ton accès`.
- **Données** — l'enregistrement scellé ; la doublure répond `valid`.
- **Limites** — le nouveau code est vérifié par un second coffre sur le stockage, pas par la page.
</details>

### `the unlock screen never says « token »`

L'écran de déverrouillage parle de « ton accès », jamais de token (un choix de mots fait pour la
personne qui utilise le studio).

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — le texte de `#unlock` ne contient pas `/token/i`, avant et après un code faux.
- **Données** — l'enregistrement scellé.
- **Limites** — un seul écran ; le texte caché est lu aussi.
</details>

### `page-bridge.js names nothing of the vault ; page-guard.mjs still refuses /api/token (its behaviour : test/page-guard.test.mjs)`

Une page de plan ne doit avoir aucun moyen d'atteindre le coffre ni la route du token.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — le texte de `web/page-bridge.js` ne contient ni `vault`, ni `unlock`, ni `indexedDB` ; le texte de `server/page-guard.mjs` contient `path === '/api/token'`.
- **Données** — les deux fichiers source.
- **Limites** — une recherche dans le source, rien ne tourne ; le nom renvoie à `test/page-guard.test.mjs`, qui vit maintenant dans `test/pages/`.
</details>

### `Paramètres › Token with an access kept : the kept line first, the paste steps folded behind « Coller un nouveau token »`

Avec un accès gardé, l'onglet commençait encore par « Colle ton token… pour commencer » et le champ au-dessus de la ligne gardée.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — avec un accès scellé et le serveur qui l'a, le badge ouvre l'onglet : `#keep` est le premier enfant de la section et visible, `#token-paste` caché, un bouton `paste` « Coller un nouveau token » ; son clic montre les étapes, se retire et met le focus dans le champ ; un nouveau token collé replie les étapes et propose de le garder (« Il remplace l'accès gardé avant ») ; fermé puis rouvert, replié à nouveau ; un seul POST, le nouveau token.
- **Données** — le magasin en mémoire scellé avec le code 482913 ; le serveur répond `valid`.
- **Limites** — jsdom : l'allure de l'ordre relève d'une capture.
</details>

### `no access kept, or « Code oublié » : the paste steps shown, no « Coller un nouveau token »`

Replier les étapes ne doit jamais les cacher à qui n'a rien de gardé, ou a oublié son code.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — sans accès : `#keep` caché, `#token-paste` visible ; avec un accès puis « Code oublié ? » : les étapes visibles et pas de bouton `paste`.
- **Données** — un magasin vide, puis un scellé avec 482913.
- **Limites** — l'accès effacé passe par le même `askToken`, essayé par le test « wrong code ×5 ».
</details>
