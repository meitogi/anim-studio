> English : [README.md](README.md)

# Version et Aide (`version`)

![L'en-tête lit la version au serveur, demande à la passerelle sa version et une mise à jour signée, sinon lit les tags GitHub ; un clic ouvre l'Aide, dont l'onglet Bibliothèques lit la liste au serveur](schema.png)

À côté du nom, l'en-tête montre la version du studio ; celle du cœur s'affiche au survol. Le
studio cherche seul une version plus récente et le dit par une pastille. L'Aide donne les deux
numéros à copier, la commande d'installation, les bibliothèques installées et des liens utiles.

## Comment ça s'imbrique

### Le déroulé

Les numéros sont ceux des flèches du schéma.

1. **/api/info** — au chargement, la page demande au serveur sa version, celle du cœur, et le
   dossier du studio quand le script d'installation l'a donné (en même temps que la version de la
   passerelle, étape 2). L'en-tête affiche
   « anim-studio 0.2.0 » ; « anim-studio core 1.0.0 » au survol.
2. **Version, offre de mise à jour** — la page demande aussi sa version à la passerelle. La
   passerelle fait partie du cœur : un numéro différent de celui du cœur, ou aucun, colore la
   version et ajoute « relance l'installation ». Une fois la version de l'app connue, la page
   demande à la passerelle (`/_gateway/update`) si une version signée plus récente existe ; sans
   elle, aucune vérification.
3. **Sinon : les tags** — quand la passerelle ne répond pas, n'a pas de clé de version ou pas de
   liste de versions, le navigateur lit les tags du dépôt
   sur GitHub. Une version plus récente fait paraître la pastille « Mise à jour disponible ». La
   vérification se refait toutes les 6 heures.
4. **Clic** — un clic sur la version, l'icône Aide ou la touche « H » ouvre l'Aide sur
   « Lancer / mettre à jour » : les deux numéros et « Copier », la commande d'installation, l'état
   de la vérification, les autres commandes (Windows ou macOS / Linux, selon le navigateur).
5. **/api/libraries** — l'onglet « Bibliothèques » lit au serveur la boîte à outils telle
   qu'installée : nom, version, licence, et une ligne écrite à la main pour les principales.

Le clic sur la pastille ouvre le panneau « Mettre à jour » quand la passerelle a une version
signée à installer (fonctionnalité `core-split`), sinon l'Aide et sa commande d'installation.

### Les pièces

| Pièce | Où elle tourne | Ce qu'elle fait |
|---|---|---|
| L'en-tête | la page | la version, le cœur au survol, l'avertissement, la pastille |
| L'Aide | la page, une fenêtre | quatre onglets ; « Contexte, limites, cache » vient de `session-gate` |
| Le serveur | le conteneur `app` | sa version (`package.json`), celle du cœur (`core/VERSION`), la liste des bibliothèques |
| La passerelle | le conteneur `gateway` | sa version, et l'offre d'une version signée |
| GitHub | internet, depuis le navigateur | les tags du dépôt, quand la passerelle n'a pas de version à dire |

### Les données

Rien n'est gardé : les numéros sont relus à chaque chargement, l'état de la vérification vit dans
la mémoire de la page. Les formes : [DATA.md](DATA.md).

## Technique

<details>
<summary>Fichiers, fonctions, formats, tests</summary>

### Fichiers

- `web/version.js` — l'en-tête et l'onglet « Lancer / mettre à jour » : `parseVersion()`,
  `compareVersions()`, `newestTag()`, `updateFrom()` (les tags), `releaseFrom()` (l'offre de la
  passerelle), `versionsLine()`, `launchCommands()`. `COMMANDS` et `UNIX_COMMANDS` sont la seule
  table des commandes : les README de la racine la reprennent mot pour mot.
- `web/help.js` — l'Aide : ses onglets, `anim:help` (« onglet#section »), `NOTES` (la ligne écrite à
  la main par bibliothèque), `LINKS`, `libraryRows()`.
- `web/version.css`, `web/help.css` — leur style.
- Hors de la fonctionnalité : `/api/info` et `listLibraries()` dans `server/server.mjs`,
  `/_gateway/version` dans `gateway/gateway.mjs`, `/_gateway/update` dans `gateway/update.mjs`, le
  panneau dans `web/update.js`.

### Formats

- Une version : `x.y.z`, avec ou sans `v` ; une pré-version (`0.3.0-rc.1`) est ignorée.
- Les réponses du serveur, de la passerelle et de GitHub : [DATA.md](DATA.md).

### Tests

- `test/version/version.test.mjs` — comparaison des versions, commandes publiées, version de la
  passerelle, `/api/info`, CSP de la page.
- `test/version/help.test.mjs` — `listLibraries()`, `/api/libraries`, les notes, les liens, l'Aide
  dans jsdom (ouverture, onglets, commandes macOS / Linux, dossier réel).
- `test/version/readme.test.mjs` — les README de la racine portent les commandes du panneau mot
  pour mot ; les liens relatifs des README et de `docs/*.md` mènent quelque part.
- `test/version/install.test.mjs` — les scripts d'installation téléchargent ce que le panneau
  nomme ; `compose-release.test.mjs` — `compose.release.yaml` est le `compose.yaml` de dev, en images.
- `test/core-split/page.test.mjs` — l'avertissement, la pastille et `releaseFrom()`.
- Pas testé : le passage de la passerelle aux tags GitHub, la vérification réelle contre GitHub
  (hors ligne en test), et son intervalle de 6 heures.

### Invariants

- La page ne lit jamais un faux tag : `applyTags()` n'est appelé à la main que depuis la console.
- Le cœur et la passerelle ont le même numéro ; deux numéros veulent dire deux installations mêlées.

</details>
