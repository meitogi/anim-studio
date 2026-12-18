> English : [page.md](page.md)

# `test/core-split/page.test.mjs`

La ligne de version dans l'en-tête et le panneau de mise à jour.
Chapitre : [README.fr.md](README.fr.md)

## `test/core-split/page.test.mjs`

Écran dans jsdom : le vrai `web/index.html` avec `web/update.js` et `web/version.js` ; `fetch` est
une doublure qui répond à `/api/info` (app 0.2.0, core 1.0.0), `/_gateway/version` et
`/_gateway/update`, et note chaque requête. L'offre : 0.2.1, 899 013 octets, deux lignes de notes.

### `header : « anim-studio 0.2.0 » on one line, core on hover, nothing under it ; a click leads to Aide › Lancer`

L'en-tête doit montrer une seule ligne de version courte, le numéro de core au survol et les deux
numéros copiables depuis l'Aide.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — la marque se lit `anim-studio 0.2.0`, un seul élément à côté du nom ; `#version` est
  un bouton au titre `anim-studio core 1.0.0` ; la note est cachée ; un clic envoie `anim:help` avec
  `launch` ; la ligne de l'Aide se lit `anim-studio 0.2.0 · anim-studio core 1.0.0` et « Copier »
  copie ce texte.
- **Données** — la doublure de fetch ; un presse-papiers qui note.
- **Limites** — le panneau Aide lui-même n'est pas chargé, seul son évènement est capté.
</details>

### `header : a gateway from another core shows the note, now engine ↔ gateway`

Quand la passerelle et le moteur viennent d'installations différentes, il faut dire à la personne de
relancer l'installation.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — une passerelle qui répond `0.1.4` affiche la note `Le moteur et la passerelle ne
  viennent pas de la même version : relance l’installation.`.
- **Données** — la doublure avec la version de passerelle `0.1.4`.
- **Limites** — un seul écart essayé, la passerelle plus ancienne.
</details>

### `update : the chip opens the panel — version, size, « le moteur ne change pas », what changes ; « Plus tard » closes it`

La personne doit voir ce qu'est une mise à jour avant de la prendre : version, taille, que le moteur
reste, les notes.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — la pastille se lit `Mise à jour disponible (0.2.1)` ; le titre du panneau se lit
  `anim-studio 0.2.1 · 0,9 Mo · le moteur ne change pas`, les notes `· Recherche dans les
  skills.\n· Export corrigé.` ; les boutons sont « Plus tard » et « Mettre à jour », tous deux
  visibles ; « Plus tard » le ferme et rien n'est envoyé ; l'URL des tags GitHub n'est pas demandée.
- **Données** — l'offre 0.2.1.
- **Limites** — le contrôle GitHub cherche une URL exacte : un appel à une autre URL GitHub
  passerait.
</details>

### `update : while Claude works the update waits for the end of its answer, then asks the gateway`

Une mise à jour redémarre le serveur : elle ne doit pas couper Claude au milieu d'une réponse.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — avec une session en cours, « Mettre à jour » affiche `Claude travaille : la mise à
  jour se fera à la fin de sa réponse.` et n'envoie rien ; une fois la session arrêtée,
  `POST /_gateway/update` part et la ligne se lit `anim-studio 0.2.1 installé. Redémarrage…`.
- **Données** — des évènements `anim:sessions` envoyés par le test.
- **Limites** — une seule session ; le rechargement après le redémarrage relève du test
  `waitRestart`.
</details>

### `update : a refusal says why in French, nothing else happens ; a release for another core shows no button`

Une mise à jour refusée doit dire pourquoi en français simple, et une mise à jour qui demande un
autre moteur ne doit pas être proposée.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — un 422 `signature` affiche le `REFUSALS.signature` de la page et le premier bouton
  devient « Fermer » ; une offre pour core `^2.0.0` titre `anim-studio 0.2.1 · demande le moteur
  ^2.0.0`, cache « Mettre à jour » et affiche `REFUSALS.core`.
- **Données** — la réponse de POST de la doublure ; une offre incompatible.
- **Limites** — les textes attendus sont lus dans les `REFUSALS` de la page : une phrase fausse
  là-dedans passerait ; deux refus parmi tous les codes.
</details>

### `update : no newer signed release → no chip, the tags are not asked ; no key in core → GitHub tags as in 0.1`

Pas de pastille sans version plus récente ; et un core sans clé trouve encore les nouvelles versions
à la manière de la 0.1.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — une offre à la version installée laisse la pastille cachée ; `releaseFrom` donne
  `null` quand 0.2.1 est installée, l'offre quand c'est 0.2.0 ; avec `enabled: false`, une requête
  vers `api.github.com` part.
- **Données** — des variantes de l'offre.
- **Limites** — « les tags ne sont pas demandés » est dans le nom, pas vérifié dans le premier cas ;
  la requête GitHub part mais ne reçoit jamais de réponse.
</details>

### `waitRestart : polls /api/info through the restart, reloads once the new app answers`

Après une mise à jour la page doit se recharger une fois, seulement quand la nouvelle version
répond, pas sur l'ancienne.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — sur les réponses erreur, erreur, 0.2.0, 0.2.1, `reload` est appelé une fois après 4
  appels ; `sizeFr` donne `0,9 Mo` et `12,3 Mo`.
- **Données** — un fetch scripté.
- **Limites** — `reload` est un compteur ; une nouvelle version qui ne répond jamais (un délai
  dépassé) n'est pas essayée.
</details>
