# Le moteur et l'app : deux parties, deux numéros de version

> Conception, pas encore construit. English : [README.md](README.md).

## 1. Simple

![Ce qui est dans le moteur, ce qui est dans l'app](boxes.png)

anim-studio est coupé en deux :

- **anim-studio core** — le moteur : Node, Claude Code, ffmpeg, les bibliothèques d'animation, la
  passerelle et les réglages verrouillés de Claude. Lourd (environ 570 Mo à télécharger), change
  rarement.
- **anim-studio** — l'app : la page, son serveur, le moteur de lecture des animations, le modèle.
  Légère (0,9 Mo), change à chaque version.

Chacun a son numéro de version. La page affiche « anim-studio 0.2.0 » ; le numéro du moteur
apparaît au survol. Mettre à jour l'app, c'est un bouton dans la page : 0,9 Mo, sans terminal.
Mettre à jour le moteur reste la commande d'installation, et c'est rare.

## 2. Comment ça s'emboîte

### Ce qu'une mise à jour télécharge aujourd'hui (mesuré)

`node tools/measure/update-download.mjs` lit les manifestes des images publiées sur ghcr.io
(tailles compressées : ce que `docker compose pull` transfère).

| Mise à jour (amd64 ; arm64 à 2 % près) | Fichiers de l'app modifiés | Téléchargé |
|---|---|---|
| 0.1.1 → 0.1.2 | 2 | 568 Mo sur 658 |
| 0.1.2 → 0.1.3 | **0** | 568 Mo sur 658 |
| 0.1.3 → 0.1.4 (ffmpeg remplacé) | 1 | 477 Mo sur 567 |

Seule la base Node (90 Mo) est réutilisée. La cause n'est pas le contenu : la construction d'une
version repart de zéro à chaque fois, et `npm ci` donne à chaque fichier la date de la
construction. Chaque couche lourde reçoit donc une nouvelle identité alors que ses octets sont les
mêmes. `bash tools/measure/repro.sh` le montre sur la couche des bibliothèques : 35 068 fichiers,
contenu identique entre deux constructions, deux identifiants de couche différents ; avec une date
fixe sur chaque fichier et la couche copiée par `COPY --link`, deux constructions depuis zéro
donnent **le même identifiant**.

Aujourd'hui, une faute corrigée dans la page coûte donc 477 Mo et un terminal. L'image de la
passerelle ne coûte rien (mêmes couches à chaque version).

### La conception : un moteur figé, et un bouton

![Ce que fait le bouton de mise à jour](update-flow.png)

1. **Le moteur est construit une fois par version du moteur**, dans sa propre image
   (`anim-studio-core:1.0.0`, et la passerelle au même numéro). Une version qui ne touche pas au
   moteur ne le reconstruit pas.
2. **L'image publiée, c'est le moteur plus l'app** dans une couche fine par-dessus
   (`anim-studio:0.2.0`, `FROM` le moteur par son empreinte). Une installation neuve, ou la
   commande d'installation relancée, donne un studio qui marche sans autre téléchargement.
3. **À partir de la 0.2.0, l'app voyage aussi seule** : une archive signée de `server/ web/
   runtime/ template/` (0,9 Mo) jointe à la Release GitHub. Le bouton « Mettre à jour » demande à
   la passerelle de la télécharger, de vérifier sa signature et de l'écrire dans un volume. Le
   conteneur de Claude monte ce volume en lecture seule, redémarre, et lance l'app la plus récente
   qu'il trouve — celle de son image ou celle du volume.

| Changement | Aujourd'hui | Avec cette conception | Geste |
|---|---|---|---|
| modification de `web/` ou `server/` | 477 Mo | **0,9 Mo** | 2 clics, sans terminal |
| nouvelle version du SDK / de Claude Code | 477 Mo | 227 Mo (estimé : cette couche seule) | commande d'installation |
| changement des bibliothèques | 477 Mo | 122 Mo (estimé) | commande d'installation |
| nouvelle base `node:26-slim` | 567 Mo | environ 130 Mo (estimé : base + apt) | commande d'installation |
| 0.1.4 → 0.2.0 | — | environ 480 Mo, une fois | commande d'installation, comme aujourd'hui |

« Estimé » : les tailles des couches sont mesurées, et le mécanisme (des couches indépendantes
qui gardent leur identifiant) est mesuré sur la couche des bibliothèques seulement.

### Qui peut remplacer le code que le navigateur exécute

Le code de la page (`web/`) et le serveur qui garde le token (`server/`) deviennent remplaçables
par le chemin de mise à jour. Ce que ce chemin accepte, et de qui :

| Qui | Peut remplacer l'app ? | Pourquoi |
|---|---|---|
| Le détenteur de la clé de signature des versions | oui | la passerelle n'installe qu'une archive signée par elle |
| Celui qui lance la commande d'installation sur le PC | oui | comme en 0.1 : une nouvelle image |
| Claude, ses outils, ses commandes | **non** | le volume est en lecture seule dans son conteneur ; la passerelle est hors de sa portée |
| Une page web ouverte dans le même navigateur | **non** | la demande ne porte aucun contenu, et la passerelle vérifie son origine |
| Quelqu'un sur le trajet réseau | **non** | signature vérifiée avant toute écriture |

`bash tools/measure/ro-volume.sh` lance l'image 0.1.4 avec les options de compose et tente
d'écrire dans un volume en lecture seule — comme le serveur, puis depuis de nouveaux espaces de
noms utilisateur et montage avec toutes les capacités (écrire, remonter en écriture, lier ailleurs
et remonter) : tout est refusé, le fichier inchangé ; le contrôle (monter un tmpfs dans cet espace)
réussit.

Par rapport à la 0.1 : c'est la même personne qu'aujourd'hui qui décide du code exécuté (celle qui
publie la version), mais une mise à jour publiée atteint maintenant un utilisateur à son prochain
clic, au lieu de sa prochaine commande d'installation. Personne à l'intérieur des conteneurs n'y
gagne quoi que ce soit.

La demande de mise à jour n'a besoin d'aucun secret : celui qui la fait ne choisit rien. La
passerelle prend l'archive à une adresse fixe, refuse une version plus ancienne que celle qui
tourne, et refuse une app qui demande un moteur qu'elle n'a pas (la page affiche alors la commande
d'installation).

### Les deux numéros

- **App** : `version` dans `package.json`, comme aujourd'hui. Tag `vX.Y.Z`.
- **Moteur** : `core/VERSION`, une ligne, à partir de `1.0.0`. Majeur : une app écrite pour le
  moteur précédent peut ne plus tourner (Node majeur, rupture du SDK, un outil retiré). Mineur :
  un ajout (nouvelle version du SDK, une bibliothèque). Correctif : une reconstruction (image de
  base, correctifs de sécurité).
- L'app dit de quel moteur elle a besoin (`"core": "^1.0.0"` dans `package.json`).
- La passerelle porte le numéro du moteur : elle en fait partie. La note « les deux conteneurs ne
  viennent pas de la même version » devient « le moteur et la passerelle n'ont pas le même numéro ».

### Les bibliothèques et les packs

Les bibliothèques restent dans le moteur pour la 0.2.0, dans leur propre couche indépendante : les
changer retélécharge 122 Mo, pas le reste. Les packs optionnels prennent la même forme que le
volume de l'app : un second volume, avec sa liste de ce qui est installé. La différence : Claude
installe les packs lui-même, donc ce volume est inscriptible depuis son conteneur — sans danger,
parce que les animations tournent sur l'origine de l'aperçu (un autre port), pas sur celle de la
page.

### L'arborescence

Un dossier s'ajoute, `core/` (la version, le lanceur, la clé de mise à jour). `server/ web/
runtime/ template/ gateway/` restent où ils sont : les déplacer change tous les chemins des tests
et des docs, sans rien apporter dont la séparation ait besoin.

## 3. Technique

### Fichiers

| Chemin | Rôle |
|---|---|
| `core/VERSION` | la version du moteur |
| `core/launch.mjs` | la commande du conteneur : choisit l'app valide la plus récente (image ou volume), lance son `server/server.mjs`, s'arrête quand le pointeur du volume change ; revient à l'app précédente quand une nouvelle meurt au démarrage |
| `core/update.pub` | clé publique Ed25519, dans les deux images |
| `gateway/update.mjs` | `GET /_gateway/update` (ce qui est disponible), `POST /_gateway/update` (télécharger, vérifier, écrire) |
| `Dockerfile` | étapes `deps`, `ffmpeg`, `toolkit` copiées par `COPY --link` avec des dates fixes → cible `core` ; puis `FROM ${CORE} AS app` avec les quatre dossiers de l'app |
| `compose.release.yaml` | volume `app-code` : en écriture dans la passerelle, en lecture seule dans app ; image de la passerelle au numéro du moteur |

### Le volume

```
app-code/
  current            la version à lancer, une ligne
  0.2.1/             server/ web/ runtime/ template/ package.json
  0.2.0/             la précédente, gardée pour le repli
```

Monté sur `/opt/anim-studio/apps` dans le conteneur app : `import 'ws'` depuis
`apps/0.2.1/server/` trouve `/opt/anim-studio/node_modules` du moteur par la recherche normale de
Node. `server/terminal.mjs` lit xterm dans `ROOT/node_modules` : il lui faut la racine du moteur.
`template/toolkit/package.json` décrit ce que le moteur a installé : le lanceur refuse une app dont
la copie diffère de celle du moteur.

### La publication

- Manifeste signé `app.json` (`version`, `core`, `size`, `sha256`) + `app.json.sig`, et l'archive,
  joints à la Release GitHub. La passerelle lit `releases/latest/download/app.json` : une version
  compte une fois publiée, pas tant qu'elle est en brouillon.
- `image.yml` sur le tag `vX.Y.Z` : construit le moteur seulement quand
  `anim-studio-core:<core/VERSION>` n'est pas encore dans le registre ; construit l'image de l'app
  dessus ; vérifie que chaque couche du moteur est inchangée dans le résultat ; construit, signe et
  joint l'archive à une Release en brouillon.
- Un test échoue quand une entrée du moteur (les étapes du moteur dans le Dockerfile, les
  dépendances, le manifeste des bibliothèques, `gateway/`, `seccomp.json`) a changé sans que
  `core/VERSION` change.
- La passerelle télécharge elle-même depuis github.com : rien ne s'ajoute à la liste des sites
  autorisés par laquelle passe le conteneur de Claude.

### Options pesées

| | Mo par mise à jour de l'app | Terminal | Pourquoi pas seule |
|---|---|---|---|
| Couches reproductibles, une image | environ 1 | oui | ne tient que si chaque construction reste reproductible ; un raté coûte 477 Mo à chaque utilisateur, sans bruit |
| Deux images, l'app `FROM` le moteur | environ 1 | oui | pas de bouton : un conteneur ne peut pas télécharger une image |
| L'archive seule, image sans app | 0,9 | non | une installation neuve a besoin d'un second téléchargement avant de marcher ; aucun repli |
| **Moteur figé + app dans l'image + archive** | 0,9 | non | — |

### Non mesuré

- Les identifiants de couches d'un moteur complet construit de la nouvelle façon (seule la couche
  des bibliothèques a été construite).
- Les constructions amd64 (les mesures sur images ont tourné en arm64 ; les chiffres du registre
  couvrent les deux).
- Le temps de redémarrage du conteneur app après une mise à jour.
