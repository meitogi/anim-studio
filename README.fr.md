[English](README.md) · Français

# anim-studio

anim-studio fait tourner Claude Code dans un conteneur Docker isolé et le
pilote depuis une page web sur ton ordinateur. Tu décris une animation dans
le chat (un titre, un bandeau de nom, une infographie, une molécule en 3D…) ;
Claude l'écrit sous forme d'une petite page web, le studio la joue à côté du
chat, et tu l'exportes en MP4 ou en WebM transparent pour la poser dans ton
logiciel de montage. C'est un outil à usage personnel, avec ton propre
abonnement Claude et ton propre token.

![Le studio : le chat à gauche, une animation qui joue dans l'Aperçu à droite](docs/images/studio.png)

Des prompts à essayer en premier : [docs/EXAMPLES.fr.md](docs/EXAMPLES.fr.md).
Un studio neuf contient déjà neuf animations d'exemple et les conversations
qui les ont faites, dans le projet « Exemples » (lisibles sans token,
supprimables).

## Ce qu'il faut

- **Docker, installé et démarré** :
  - Windows 10 ou 11 : Docker Desktop (sa fenêtre indique « Engine running ») ;
  - macOS : Docker Desktop ;
  - Linux : Docker Engine avec le plugin Compose (`docker compose version`
    répond), utilisable sans `sudo` (ton utilisateur dans le groupe `docker`).

  Un autre outil qui fournit les commandes `docker` et `docker compose`
  (OrbStack ou Colima sur macOS, par exemple) peut marcher aussi, mais il n'a
  pas été testé.
- **Un abonnement Claude** (Pro ou Max) et **un token Claude Code**, créé une
  fois avec `claude setup-token` sur n'importe quel ordinateur où Claude Code
  est installé. Le token commence par `sk-ant-oat01-` et dure environ un an.
- Un Chrome ou un Edge récent. L'export utilise l'encodeur vidéo du
  navigateur (WebCodecs).

## Installer

Windows, dans PowerShell :

```powershell
irm https://raw.githubusercontent.com/meitogi/anim-studio/main/install.ps1 | iex
```

macOS ou Linux, dans un terminal :

```sh
curl -fsSL https://raw.githubusercontent.com/meitogi/anim-studio/main/install.sh | bash
```

Le script demande d'abord où mettre le studio :

```
Où installer le studio ? [Entrée = /Users/toi/Documents/anim-studio]
```

Entrée garde le dossier proposé, `anim-studio` dans le dossier d'où tu lances
la ligne (ton dossier personnel à la place quand ce dossier est
`C:\Windows\System32` — là où démarre un PowerShell administrateur —, `/`, ou
un dossier où tu ne peux pas écrire). Ce que tu tapes sinon est le dossier du
studio lui-même (`~` est ton dossier personnel, un chemin relatif part du
dossier où tu es ; créé s'il manque). Sans terminal où poser la question, le
dossier proposé est pris. Pour ne pas avoir la question, donne le dossier
avant la ligne : `$env:ANIM_STUDIO_DIR="D:\Studio"` d'abord dans PowerShell,
`| ANIM_STUDIO_DIR=/chemin/du/studio bash` sous macOS et Linux.

Il vérifie ensuite que Docker répond, crée `work` (tes animations, exports,
pages, fichiers envoyés) et `claude` (la mémoire et les sessions de Claude)
dans ce dossier, y télécharge `compose.yaml` et `seccomp.json`, télécharge
les deux images, les démarre et ouvre la page. La première fois prend
quelques minutes (le temps de télécharger les images). Rien n'est écrit hors
de ce dossier : Docker note lui-même d'où viennent ses conteneurs, et les
mises à jour le lui demandent. À la fin, il affiche le dossier et la commande qui l'ouvre :
`explorer "<dossier>"` sous Windows, `open <dossier>` dans le Finder de macOS
(Linux : `xdg-open <dossier>`).

Sous Linux, le studio écrit dans `work` et `claude` en tant qu'uid 1000. Si
ton uid est un autre (`id -u`), le script le dit et donne la ligne `chown` à
lancer.

### Mode avancé : sans le script

Docker déjà réglé à ta façon, ou tu préfères ne pas lancer de script : les
mêmes étapes à la main (macOS ou Linux ; sous Windows, les mêmes fichiers
dans `$HOME\anim-studio`) :

```sh
mkdir -p ~/anim-studio/work ~/anim-studio/claude
cd ~/anim-studio
curl -fsSL -o compose.yaml https://raw.githubusercontent.com/meitogi/anim-studio/main/compose.release.yaml
curl -fsSL -o seccomp.json https://raw.githubusercontent.com/meitogi/anim-studio/main/seccomp.json
docker compose pull
docker compose up -d
```

Ouvre ensuite `http://127.0.0.1:24300`. Les deux fichiers restent l'un à côté
de l'autre, avec `work` et `claude` : `compose.yaml` les nomme par chemin
relatif. `ANIM_STUDIO_VERSION=0.1.0` devant `docker compose` fixe une version
au lieu de la dernière.

## Premier lancement

La page s'ouvre sur `http://127.0.0.1:24300`, avec la fenêtre du token :

![La fenêtre du token au premier lancement : la commande à lancer, puis le champ où coller le token](docs/images/first-run.png)

1. Lance `claude setup-token` (la fenêtre a un bouton Copier), connecte-toi
   dans la page qui s'ouvre, copie le token affiché.
2. Colle-le dans le champ et appuie sur « Valider ». Le badge en haut à
   droite passe au vert et indique combien de temps le token reste valable.

Le token n'est gardé qu'en mémoire : après une mise à jour ou un redémarrage
des conteneurs, la fenêtre le redemande. « Plus tard » ferme la fenêtre ; le
badge « Pas de token » la rouvre.

Écris ensuite dans le chat ce que tu veux, ou clique sur « Nouvelle session »
et essaie le prompt 0 des [exemples](docs/EXAMPLES.fr.md), qui planifie une
vidéo entière.

## Mettre à jour

La même ligne que pour installer :

```powershell
irm https://raw.githubusercontent.com/meitogi/anim-studio/main/install.ps1 | iex
```

```sh
curl -fsSL https://raw.githubusercontent.com/meitogi/anim-studio/main/install.sh | bash
```

Le script ne demande rien cette fois : il demande à Docker d'où viennent les
conteneurs du studio et affiche `Mise à jour du studio dans <dossier>`, d'où
que tu lances la ligne (une installation dans `anim-studio` de ton dossier
personnel est trouvée aussi). `ANIM_STUDIO_DIR` défini avant la ligne passe
toujours en premier. Pour repartir avec un studio neuf ailleurs, arrête
d'abord l'ancien (`down`, plus bas) : sans conteneurs, le script redemande.

Tu as déplacé, renommé ou supprimé le dossier du studio ? Le studio ne
démarre plus (Docker a pour consigne de ne jamais recréer `work` et `claude`
vides), et la page le dit au bout de 30 s, avec le dossier attendu. Remets le
dossier à sa place, ou relance la ligne d'installation — depuis le dossier
où tu l'as mis, ou de l'intérieur, il est trouvé tout de suite : elle dit que
le dossier retenu est introuvable, cherche le studio (un dossier avec
`compose.yaml` et `work/.anim-studio` : le dossier courant lui-même, puis deux
niveaux dans le dossier courant, ton dossier personnel, le Bureau, Documents,
Téléchargements — et OneDrive sous Windows),
demande `Trouvé : <dossier> — c'est ton studio ? [O/n]` (une liste numérotée
s'il y en a plusieurs), sinon pose la question du dossier — tape là le
nouveau chemin. Le studio trouvé ou tapé est mis à jour sur place, `work` et
`claude` tels quels.

Sans le script : retélécharge `compose.yaml` et `seccomp.json` comme plus
haut, puis `docker compose pull` et `docker compose up -d` dans le dossier.

`work\` et `claude\` restent tels quels ; `compose.yaml` et `seccomp.json`
sont remplacés, les images retéléchargées et les conteneurs recréés. La
version s'affiche sous le nom, en haut à gauche ; quand une plus récente
existe, un bouton le dit à cet endroit (la vérification est faite par ton
navigateur, à partir de la liste des tags sur GitHub, jamais par les
conteneurs).

## Arrêter, journaux, console

Depuis n'importe quel dossier, dans PowerShell. Les commandes ci-dessous
utilisent le dossier par défaut `$HOME\anim-studio` ; la page les montre avec
le dossier de ton studio dans Aide › « Lancer / mettre à jour », avec un
bouton Copier :

| Quoi | Commande |
|---|---|
| Ouvrir la page | `start http://127.0.0.1:24300` |
| Ouvrir le dossier du studio (work, claude) | `explorer "$HOME\anim-studio"` |
| Arrêter | `docker compose -f "$HOME\anim-studio\compose.yaml" down` |
| Voir les journaux | `docker compose -f "$HOME\anim-studio\compose.yaml" logs --tail 100` |
| Claude en console, si la page ne marche plus (demande le token) | `$env:CLAUDE_CODE_OAUTH_TOKEN = Read-Host "Token"; docker compose -f "$HOME\anim-studio\compose.yaml" exec -e CLAUDE_CODE_OAUTH_TOKEN -w /work app claude` |

Sous macOS ou Linux, dans un terminal (pareil, avec `~/anim-studio`) :

| Quoi | Commande |
|---|---|
| Ouvrir la page | `open http://127.0.0.1:24300` (Linux : `xdg-open`) |
| Ouvrir le dossier du studio (work, claude) | `open ~/anim-studio` (Linux : `xdg-open`) |
| Arrêter | `docker compose -f ~/anim-studio/compose.yaml down` |
| Voir les journaux | `docker compose -f ~/anim-studio/compose.yaml logs --tail 100` |
| Claude en console, si la page ne marche plus (demande le token) | `printf 'Token : '; read -rs CLAUDE_CODE_OAUTH_TOKEN; export CLAUDE_CODE_OAUTH_TOKEN; docker compose -f ~/anim-studio/compose.yaml exec -e CLAUDE_CODE_OAUTH_TOKEN -w /work app claude` |

Les conteneurs redémarrent d'eux-mêmes avec Docker tant que tu ne les
arrêtes pas. `ANIM_STUDIO_PORTS=27000-27002` (défini avant la ligne
d'installation) déplace les trois ports si 24300-24302 sont pris.

## Les deux dossiers

Ils sont tous deux dans le dossier du studio, à côté de `compose.yaml`, et
survivent à chaque mise à jour et réinstallation (rien ne
les supprime ; efface-les toi-même pour repartir de zéro).

- **`work\`** contient ton travail, et c'est le dossier de travail de Claude
  (`/work` dans le conteneur) : `animations\` (un dossier par animation),
  `exports\` (les vidéos exportées), `videos\` (les plans de vidéo,
  `PLAN.md`), `pages\` (les petits outils que Claude a faits pour toi),
  `projects\`, `uploads\` (les fichiers déposés dans le chat), `reference\`
  (des vidéos à passer derrière une animation dans l'Aperçu, à créer
  toi-même).
  `work\.claude\` contient le guide du studio pour Claude et ses skills.
- **`claude\`** est le dossier personnel de Claude (`/home/node/.claude`) :
  l'historique du chat (qui permet de reprendre une session), la mémoire de
  Claude (`memory\`), ton propre `CLAUDE.md` (des consignes que Claude lit à
  chaque session — modifie-le depuis Fichiers › « Claude »). Claude ne peut y
  écrire que dans `memory\`.

Les sites autorisés sur la page « Sites autorisés » sont gardés dans un
volume Docker (`gateway-data`), que `down` conserve aussi.

## Le studio en bref

- **Chat** (à gauche) : écris, dépose ou joins des fichiers (images, CSV,
  PDF, vidéo), tape `@` pour citer un fichier ou une animation. Les questions
  de Claude s'affichent en boutons à cliquer. Stop l'interrompt. La barre des
  sessions liste les sessions passées, rangées par **projet** (un projet a
  son propre `CLAUDE.md`). Claude continue de travailler dans une session
  pendant que tu en ouvres une autre : jusqu'à trois sessions travaillent en
  même temps, chacune marquée « en cours » dans la barre. Un redémarrage du
  studio arrête les sessions où Claude travaillait ; chacune garde ce qui
  était écrit, et aucune ne reste « en cours ». La jauge de contexte et les pastilles d'usage
  montrent le remplissage de la session et la part utilisée des limites de
  ton abonnement.
- **Panneau** (à droite) : des onglets, comme dans un éditeur — un par
  animation, dossier, page ou terminal ; « + » en ouvre un, « ⌄ » les liste
  tous, ⤢ met le panneau en pleine largeur.
- **Galerie** : chaque animation en image fixe, avec recherche, tri,
  « Ajouter au prompt » et suppression.

  ![La Galerie, en pleine largeur](docs/images/gallery.png)

- **Aperçu** (l'onglet d'une animation) : lecture, pause, rejouer, une
  timeline à faire glisser, image par image avec les flèches ; fond (damier,
  noir, vert, ou ta vidéo de référence) et format (16:9, 9:16, 1:1) ;
  « Comme la vidéo » la joue comme sera l'export, à sa cadence et avec son
  flou de mouvement. **Réglages** : les réglages que l'animation déclare
  (textes, couleurs, durées), modifiés en direct, enregistrés avec
  « Enregistrer ». **Export** : MP4 (H.264) ou WebM (transparent), cadence,
  flou de mouvement ; les exports font la queue et arrivent dans
  `work\exports\` (ou se téléchargent tout de suite avec « Exporter et
  télécharger »). « Exports », en haut, les liste avec leur avancement.
- **Fichiers** : parcourir, modifier, envoyer et télécharger (`.zip`) dans
  `work\` et dans le dossier de Claude.
- **Vidéos** : les plans écrits par le planificateur de vidéo — chaque
  séquence avec ses timecodes et un bouton « Créer cette animation » qui
  ouvre une session avec son prompt.

  ![Vidéos : un plan et ses séquences](docs/images/videos-plan.png)

- **Pages** : les petits outils web que Claude a faits pour toi (un
  sélecteur, un vérificateur…), chacun dans son onglet.
- **Terminal** : Claude Code lui-même, dans un terminal, sur les mêmes
  sessions que le chat.
- **Sites autorisés** (`http://127.0.0.1:24302`) : ce que Claude a essayé
  d'atteindre et qui a été refusé, avec « Autoriser » (pour la session ou
  toujours).
- **Aide** (?) : les commandes pour installer, arrêter, voir les journaux,
  les bibliothèques d'animation installées, des liens utiles.
  **Paramètres** (⚙) : le token, les raccourcis clavier (tous modifiables),
  les notifications du bureau.
- **Raccourcis** : une touche chacun, hors des champs de texte — `N` nouvelle
  session, `C` écrire, `G` Galerie, `F` Fichiers, `V` Vidéos, `P` Pages, `E`
  panneau en grand, `X` fermer le panneau, `W` fermer l'onglet, `/`
  chercher, `H` Aide, `,` Paramètres, `?` la liste ; dans l'Aperçu `Espace`
  lecture / pause, `R` rejouer, `Maj+E` exporter.
- **Précédent / Suivant** : les ← → en haut à gauche (et Alt+← / Alt+→, les
  boutons du navigateur, les boutons latéraux de la souris) reparcourent les
  endroits où tu es passé, onglets fermés compris. Chaque endroit a sa propre
  adresse : un rechargement ou un favori y ramène.

![Le même studio en mode sombre, qui suit le réglage de ton système](docs/images/studio-dark.png)

## Sécurité

Ce que fait le studio pour garder ton token et ton ordinateur hors de portée
de Claude, lu dans le code :

- **Le token n'est gardé que dans la mémoire du serveur.** Il n'est jamais
  écrit sur le disque, jamais mis dans l'environnement du serveur, jamais
  journalisé. Il est passé à chaque processus `claude` dans l'environnement
  de ce seul processus, et vérifié auprès de l'API d'Anthropic (validité,
  compte) en passant par le gateway.
- **Les commandes de Claude tournent dans un bac à sable sans le token.**
  Claude Code tourne avec `CLAUDE_CODE_SUBPROCESS_ENV_SCRUB=1` : chaque
  commande qu'il lance (Bash, scripts, `npm`) passe par un bac à sable
  bubblewrap, avec ses propres espaces de noms utilisateur et processus et un
  `/proc` neuf ; le token n'est donc ni dans l'environnement de la commande,
  ni lisible depuis le processus de Claude. Même chose dans l'onglet
  Terminal, qui ne lance que `claude` (pas de shell).
- **Un profil seccomp sur mesure** permet à ce bac à sable de démarrer sans
  donner de capability au conteneur : le profil par défaut de Docker, plus
  les seuls appels système dont bubblewrap a besoin. Le détail :
  [docs/SECCOMP.fr.md](docs/SECCOMP.fr.md).
- **Deux conteneurs, une seule sortie.** `app` (le serveur, Claude) est sur
  un réseau interne sans route vers internet ; sa seule sortie est le proxy
  du `gateway`, qui ne laisse passer que le port 443 vers une liste de sites
  autorisés (l'API d'Anthropic, npm, quelques bibliothèques de ressources
  libres) et refuse les adresses privées. Le reste est refusé et affiché sur
  la page « Sites autorisés », où tu peux l'autoriser. Cette page est servie
  par le gateway sur un port que Claude ne peut pas atteindre. Les deux
  conteneurs tournent sans capability, avec une racine en lecture seule et
  `no-new-privileges`.
- **Des ports sur 127.0.0.1 seulement, avec contrôle de l'Origin.** Les ports
  ne sont publiés que sur l'adresse locale de ton ordinateur. Toute requête
  qui modifie quelque chose, et le WebSocket du chat, doivent venir de la
  page du studio elle-même (`Origin`) sur une adresse locale (`Host`) : un
  autre site ouvert dans ton navigateur ne peut pas piloter le studio, et le
  DNS rebinding est refusé.
- **Claude ne peut pas changer ses propres règles.** Des réglages gérés dans
  l'image (`/etc/claude-code/managed-settings.json`) activent
  `allowManagedHooksOnly` (les hooks écrits par Claude sont ignorés) et
  interdisent aux outils de fichiers de Claude 76 chemins exacts :
  `work\.claude\settings*.json`, ses agents, `.mcp.json`, et chaque fichier et
  dossier de son dossier personnel sauf `memory\` (réglages, historique,
  skills, plugins, ton `CLAUDE.md`…). Sans eux, un fichier écrit par Claude
  pourrait lancer du code hors du bac à sable, là où le token est lisible. Une
  version plus récente de Claude Code peut ajouter des noms que la liste ne
  couvre pas encore : la liste et le rejeu des attaques sont revérifiés à
  chaque mise à jour de Claude Code.
- **Les fichiers vides du bac à sable.** À chaque session, le bac à sable de
  Claude Code crée des fichiers vides en haut de `work\`
  (`package-lock.json`, `yarn.lock`, `pnpm-lock.yaml`, `bunfig.toml`,
  `.npmrc`, `.env*`…) et les garde en lecture seule pour les commandes : une
  commande ne peut pas y déposer un fichier de verrouillage ou une
  configuration qu'un autre outil exécuterait. La page les masque.
- **Les animations et les pages tournent sur une origine à part** (port
  24301), sous une politique de sécurité du contenu qui ne leur laisse rien
  envoyer hors du navigateur. Une page ne peut écrire que dans son propre
  dossier `work\pages\<nom>\`, et ne peut toucher ni au token ni aux fichiers
  protégés ci-dessus.

Ce contre quoi il **ne** protège **pas** :

- **Ce que tu donnes à Claude, Claude peut l'envoyer** vers un site autorisé :
  un fichier de `work\` ou un texte du chat peut sortir par un site autorisé
  (npm, une bibliothèque de ressources, ou un site que tu as autorisé).
  N'autorise un site que quand tu en as besoin.
- **L'injection de prompt** : un texte dans un fichier déposé ou une page que
  Claude lit peut orienter Claude. Le bac à sable et la liste de sites
  limitent les dégâts ; ils ne font pas ignorer ce texte à Claude.
- **Les autres programmes de ton ordinateur** peuvent atteindre
  `127.0.0.1:24300` et envoyer des requêtes qu'un navigateur ne pourrait pas
  envoyer (le contrôle de l'Origin arrête les sites web, pas les programmes
  locaux). Tout ce qui tourne déjà sur ton ordinateur est considéré comme sûr.
- **Les pages peuvent se lire entre elles.** Toutes les animations et pages
  partagent l'origine de l'aperçu : une page peut agir sur une autre ; la
  limite au dossier ne vaut que pour les écritures.
- **Docker lui-même** : une faille de Docker Desktop, de WSL ou du noyau
  Linux qui laisserait un processus sortir de son conteneur échappe au
  studio. Garde Docker Desktop à jour.
- **Le token dans le serveur** : quiconque peut lancer des commandes dans le
  conteneur `app` en tant que serveur (pas en tant que commande de Claude)
  peut le lire — par exemple avec `docker exec` sur ton ordinateur.

### Si tu penses que ton token a fui

Un token `claude setup-token` vaut un an et permet à qui le détient
d'utiliser Claude Code sur ton abonnement (tes limites d'usage), pas de lire
tes conversations claude.ai. Anthropic ne propose aucun moyen de révoquer un
seul token (décembre 2026) : sur claude.ai, Paramètres › Compte › « Se
déconnecter de toutes les sessions » coupe toutes les sessions et tous les
tokens setup-token à la fois ; génère ensuite un nouveau token et colle-le
dans la page. Garde un token pour le studio seulement, généré au moment de le
coller, jamais enregistré ailleurs, et surveille ton usage sur claude.ai :
une consommation que tu ne reconnais pas est le signe d'une fuite.

## Limites

- **Trois sessions au travail en même temps, au plus.** Un message qui en
  lancerait une quatrième attend dans la boîte que l'une d'elles ait fini.
  Deux onglets sur la même session la montrent tous les deux ; un onglet sur
  une autre session n'en voit rien.
- **Les fichiers vides du bac à sable se voient dans l'Explorateur.** La page
  masque les fichiers vides que le bac à sable laisse en haut de `work\`,
  l'Explorateur Windows non. Laisse-les : ils reviennent à chaque session.
- **Le token se recolle après chaque mise à jour** (et après chaque
  redémarrage des conteneurs ou de Docker Desktop), puisqu'il n'est jamais
  enregistré.
- Pas de Remote Control : la page locale est le seul moyen d'utiliser le
  studio.
- L'interface n'existe qu'en français.

## Développement

```
mkdir -p work claude
echo ANIM_STUDIO_PORTS=26300-26302 > .env
docker compose -p anim-studio up -d --build
```

La ligne `.env` (ignorée par git) garde la pile de dev sur 26300-26302, les
ports que transfère le devcontainer, à l'écart d'un studio installé sur
24300-24302.
La page est sur http://localhost:26300, la page Réseau sur
http://localhost:26302 (« Sites autorisés ») et l'aperçu des animations sur
http://localhost:26301.
`ANIM_STUDIO_PORTS=27000-27002` déplace les trois ports ensemble.

`./work` et `./claude` doivent exister avant le premier `up` : sinon Docker
les crée en root et l'app (uid 1000) ne peut pas y écrire.

Les composants, leurs versions et la raison de leur choix :
[docs/STACK.md](docs/STACK.md) (en anglais). Notes de version :
[CHANGELOG.md](CHANGELOG.md).

### Les deux dossiers

- `work/` (`/work`) : uniquement les affaires de la personne —
  `animations/`, `videos/`, `pages/`, `projects/`, `exports/`, `uploads/`,
  `reference/` — et le dossier de travail de Claude. `work/.claude/` contient
  le guide du studio (`CLAUDE.md`, chargé par Claude Code comme mémoire de
  projet) et les skills. Le bac à sable des commandes de Claude Code laisse
  à chaque session des `package-lock.json`, `yarn.lock`, `pnpm-lock.yaml`,
  `bunfig.toml`, `.npmrc`, `.env*` et `node_modules/.bin` vides à sa racine
  (la page les masque) ; `package.json` est un petit fichier écrit par le
  serveur, puisque Node et Vite refusent un fichier vide.
- `claude/` (`/home/node/.claude`, `CLAUDE_CONFIG_DIR`) : le dossier
  personnel de Claude — l'historique (`projects/-work/*.jsonl`), la mémoire
  automatique (`memory/`, le réglage géré `autoMemoryDirectory`), le
  `CLAUDE.md` de la personne (un modèle est écrit s'il manque), les réglages.
  Claude ne peut y écrire que dans `memory/` (interdictions par chemin exact
  dans les réglages gérés du Dockerfile) ; ses commandes ne peuvent écrire
  nulle part dedans. La page le montre sous Fichiers › « Claude ».

Hors des deux, dans l'image : la boîte à outils dans `/node_modules` (un
ancêtre de chaque dossier de `/work`, donc les imports nus se résolvent sans
copie), les runtimes dans `/opt/anim-studio/runtime/`, servis par l'aperçu
sur `/anim-runtime.js` et `/pages-runtime.js`.

Une installation d'avant les deux dossiers : au démarrage, le serveur retire
de `work/` la plomberie que les images précédentes y mettaient (guide,
fichier de verrouillage, runtimes, copie de `node_modules`) quand c'est
exactement ce qu'elles avaient écrit, et journalise ce qu'il a retiré ou
laissé ; l'ancien volume nommé de Claude, `claude-home`, est monté en lecture
seule et copié une fois dans `claude/`, quand `claude/projects` n'existe pas.

### Docker dans un conteneur voisin (docker-in-docker)

Quand le démon Docker est une autre machine ou un autre conteneur
(`DOCKER_HOST=tcp://…`), les ports publiés vivent là-bas, pas sur ton
localhost. Redirige-les :

```
node scripts/dev-forward.mjs
```

Il écoute sur localhost:26300-26302 et porte chaque connexion vers le même
port de l'hôte Docker par `docker exec -i <helper>` — un petit conteneur Node
sur le réseau de l'hôte Docker, qui relaie une connexion et la ferme quand
l'un des deux côtés le fait — il n'a donc besoin que de l'API Docker. Les
octets passent tels quels : la page voit toujours
`Origin: http://localhost:26300`. Ctrl-C (ou SIGTERM) retire aussi le helper.

### Tests

```
npm test
```

Tests unitaires et d'intégration dans le processus (gateway, contrôles
d'Origin, gestion du token, relais du chat avec une doublure du SDK). Pour le
chat de bout en bout sans vrai token, `test/compose.mock.yaml` fait parler
Claude Code à une imitation scriptée de l'API Messages :

```
docker compose -p anim-studio -f compose.yaml -f test/compose.mock.yaml up -d
node test/ws-client.mjs '{"type":"send","text":"ASK"}'
docker compose -p anim-studio up -d --remove-orphans     # back to the real API
```

L'imitation comprend `ASK` (un AskUserQuestion), `ENV` (un appel Bash qui
affiche l'environnement, `/proc/*/environ` et `ls /`), `RUN: <commande>`,
`SLOW` (un long flux, pour essayer Stop) ; tout le reste reçoit une réponse
courte.

## Licence

[MIT](LICENSE) © 2026 meitogi.
