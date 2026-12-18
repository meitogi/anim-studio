> English : [README.md](README.md)

# Le moteur et l'app (`core-split`)

![« Mettre à jour » dans la page demande à la passerelle, qui télécharge et vérifie l'app signée, puis l'écrit dans le volume app-code ; le lanceur du moteur la lit et redémarre le serveur de l'app ; la page se recharge](schema.png)

anim-studio est en deux parties, chacune son numéro : **anim-studio core**, le moteur (Node,
Claude Code, ffmpeg, les bibliothèques d'animation, la passerelle ; lourd, change rarement) et
**anim-studio**, l'app (la page, son serveur, le lecteur, le modèle ; moins de 1 Mo). L'en-tête
affiche « anim-studio 0.2.0 », le moteur au survol. Une nouvelle app s'installe depuis la page.

## Comment ça s'imbrique

### Le déroulé

Les numéros sont ceux des flèches du schéma.

1. **Clic** — la pastille « Mise à jour disponible (0.2.1) » ouvre un petit panneau : ce qui
   change, la taille, « le moteur ne change pas ». « Mettre à jour » s'adresse à la passerelle ;
   si Claude travaille, la mise à jour attend la fin de sa réponse. La demande ne choisit rien.
2. **Téléchargement et vérification** — la passerelle lit `app.json` et sa signature sur la
   dernière Release GitHub, vérifie la signature avec la clé du moteur, refuse une app qui demande
   un autre moteur ou qui n'est pas plus récente, puis télécharge l'archive et vérifie sa taille,
   son sha256 et chaque chemin.
3. **Écriture** — seulement alors, l'app est écrite dans le volume app-code sous `<version>/`, et
   `current` la nomme. La version d'avant reste à côté.
4. **Lecture** — le lanceur du moteur, dans le conteneur de l'app, voit `current` changer. Le
   volume y est en lecture seule : ni Claude ni ses commandes ne peuvent changer l'app.
5. **Redémarrage** — le lanceur arrête le serveur et lance l'app valide la plus récente : celle
   du volume ou celle de l'image. Une nouvelle app qui meurt au démarrage est remplacée par la
   précédente, et la page le dit.
6. **Rechargement** — la page attend le serveur, se recharge, et le studio demande à être
   déverrouillé de nouveau (l'accès à Claude vit dans la mémoire du serveur). Les sessions et
   `work/` restent.

Un nouveau moteur (Node, SDK, bibliothèques) passe toujours par la commande d'installation,
rarement ; le panneau le dit au lieu de proposer le bouton. La 0.1.4 → 0.2.0 aussi.

### Les pièces

| Pièce | Où elle tourne | Ce qu'elle fait |
|---|---|---|
| La pastille et le panneau | la page (`web/version.js`, `web/update.js`) | les numéros, l'offre, le clic, l'attente |
| La mise à jour | la passerelle (`gateway/update.mjs`) | télécharger, vérifier, écrire le volume |
| Le volume app-code | Docker | lecture-écriture dans la passerelle, lecture seule dans l'app |
| Le lanceur | le conteneur de l'app (`core/launch.mjs`) | lance l'app valide la plus récente, revient en arrière |
| Les images | ghcr.io | `anim-studio-core:1.0.0` une fois par version du moteur ; `anim-studio:0.2.0` = moteur + une fine couche d'app |

### Ce qu'une mise à jour télécharge

Mesuré sur les images publiées (chantier `core-split-design`) : de 0.1.1 à 0.1.4, chaque mise à
jour retéléchargeait 477 à 568 Mo, même sans fichier de l'app modifié. Chaque couche du moteur
est maintenant construite avec des dates fixes et `COPY --link` : deux constructions depuis zéro
donnent les mêmes couches, sauf celle des paquets système (apt, 40 Mo, qui date ses fichiers) —
`tools/measure/core-repro.sh`. Le moteur n'est de toute façon construit qu'une fois par version,
et une version de l'app le réutilise par empreinte.

| Changement | 0.1 | Maintenant | Geste |
|---|---|---|---|
| `web/` ou `server/` | 477 Mo | 0,9 Mo | 2 clics |
| SDK / Claude Code, bibliothèques, image de base | 477-567 Mo | cette couche (227, 122, ~130 Mo) | commande d'installation |

### Les données

Le volume garde `current` et deux dossiers d'app ; le moteur porte `core/VERSION`, la clé des
versions et la liste de ses bibliothèques ; la Release porte `app.json`, `app.json.sig` et
l'archive. Formes : [DATA.md](DATA.md).

## Technique

<details>
<summary>Fichiers, fonctions, formats, tests</summary>

### Fichiers

- `core/VERSION` — le numéro du moteur (1.0.0). `core/inputs.json` — l'empreinte de tout ce dont
  le moteur est fait ; `scripts/core-inputs.mjs` refuse une nouvelle empreinte sans nouveau numéro.
- `core/launch.mjs` — la commande du conteneur : `listApps()`, `pickApp()`, `launch()`.
- `core/semver.mjs`, `core/tar.mjs` (fichiers ordinaires seulement).
- `core/update.pub` — la clé publique des versions. **Pas encore dans le dépôt** : sans elle la
  passerelle répond `enabled: false` et la page vérifie les tags GitHub comme en 0.1.
- `gateway/update.mjs` — `createUpdater()`, `readManifest()`, `checkArchive()`, `writeApp()`,
  `handleUpdate()` ; branché dans `gateway/gateway.mjs` sur l'origine de la page.
- `scripts/app-archive.mjs` (archive signée ; `--keygen` pour une clé d'essai),
  `scripts/core-layers.mjs` (la vérification CI des couches du moteur).
- `Dockerfile` (cibles `core` et `app`), `gateway/Dockerfile`, `.github/workflows/image.yml`,
  `compose.yaml`, `compose.release.yaml` (volume `app-code`).
- `server/server.mjs` (`/api/info` : `core`, `fallback`), `server/terminal.mjs` (xterm trouvé par
  `require.resolve`).

### Formats

`app.json`, les codes de refus, le volume, l'environnement du lanceur : [DATA.md](DATA.md).

### Tests

- Le cahier de tests, chaque test expliqué (pourquoi, ce qu'il vérifie, ses limites) : [tests/core-split/](../../tests/core-split/README.fr.md)
`test/core-split/` : `archive`, `update` (clé d'essai créée dans le test : signature fausse,
sha256 faux, autre moteur, archive tronquée, chemin hors de l'app, rien d'écrit à chaque fois),
`launch` (fausses apps : retour en arrière), `core-inputs`, `release`, `page`. Pas testés ici :
la CI elle-même et amd64 ; `tools/measure/core-repro.sh` et un passage dind couvrent arm64.

### Invariants

- Rien n'est écrit dans le volume avant la fin des vérifications ; `current` est écrit en dernier.
- Le conteneur de l'app monte le volume en lecture seule ; seule la passerelle l'écrit.
- Une version de l'app ne change jamais le moteur : mêmes couches (CI), même empreinte (test).
- L'app de l'image reste le dernier recours : le studio démarre même avec un volume abîmé.

</details>
