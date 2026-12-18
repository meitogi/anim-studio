> English : [WHERE.md](WHERE.md)

# Où sont les choses

La carte du dépôt pour qui le modifie : une ligne par dossier, puis « pour changer
X, ouvre Y ». Le mode d'emploi est le [README](../README.fr.md) ; les composants et
la raison de leur choix sont dans [STACK.md](STACK.md) (en anglais).

## Les dossiers

| Dossier | Ce qu'il contient |
|---|---|
| `server/` | Le serveur du studio, dans le conteneur `app` : la page, son `/api`, le WebSocket du chat. Un fichier par sujet (`chat.mjs`, `files.mjs`…) ; `server.mjs` est l'entrée et les routes. |
| `web/` | La page, sans framework ni build : `index.html`, un `.js` (et son `.css`) par vue. `app.js` est l'entrée. |
| `runtime/` | Ce qu'une animation ou une page de `work/` importe (`/anim-runtime.js`, `/pages-runtime.js`), et `check.mjs`, que Claude lance avant de dire « Animation prête ». |
| `gateway/` | Le second conteneur : la seule sortie vers internet (une liste de sites autorisés) et la page « Sites autorisés ». Aucune dépendance npm. |
| `template/` | Ce que reçoit un `work/` neuf : le guide et les skills de Claude (`.claude/`), l'animation et la page d'exemple, les exemples (`examples/`), la liste des paquets de la boîte à outils d'animation (`toolkit/`). |
| `test/` | Les tests (`node:test`), l'imitation de l'API Messages (`mock-api/`), les fixtures. Voir [TESTING.fr.md](TESTING.fr.md). |
| `scripts/` | Les outils lancés à la main : `dev-forward.mjs`, `clean-transcript.mjs`, `feature-map.mjs`. Hors de l'image. |
| `tools/gate/` | Le kit de règles : format, style et tests ciblés, lancé par `npm run gate` et par le hook de pré-commit. Ses règles : [dev/rules/](dev/rules/comments.fr.md). |
| `docs/` | Cette page, [TESTING.fr.md](TESTING.fr.md), [STACK.md](STACK.md), les formats ([PLAN-FORMAT.md](PLAN-FORMAT.md), [SECCOMP.fr.md](SECCOMP.fr.md)), les prompts d'exemple, `diagrams/`, `images/`. |
| `docs/features/` | Le studio par fonctionnalité : [la liste](features/README.md) (en anglais), [les mots des écrans](features/GLOSSARY.fr.md), un dossier par fonctionnalité. |
| `docs/atlas/` | L'atlas : chaque fonctionnalité sur l'écran du studio, sa page au clic ([plus bas](#par-fonctionnalité)). |
| la racine | `Dockerfile` (l'image de l'app), `compose.yaml` (construire en local), `compose.release.yaml` + `install.sh` / `install.ps1` (ce que lance un utilisateur), `seccomp.json`, `package.json` (le seul numéro de version), `.github/workflows/image.yml` (les images, sur un tag). |

Deux dossiers n'existent que sur une machine qui fait tourner le studio, tous deux
ignorés par git : `work/` et `claude/`
([plus bas](#les-deux-dossiers-à-lexécution)).

## Par fonctionnalité

[features/README.md](features/README.md) liste les fonctionnalités telles que
l'utilisateur les voit, avec les fichiers de chacune et les tests qui les nomment.
Tout ce qui concerne une fonctionnalité se trouve à partir de son nom :

```
docs/features/<feature>/README.md          ce que c'est : simple, comment ça s'emboîte, technique
docs/features/<feature>/schema.excalidraw  son schéma (et schema.png, son export)
docs/features/<feature>/DATA.md            ce qu'elle enregistre, et où
test/<feature>/*.test.mjs                  ses tests, lancés seuls : node --test test/<feature>/
```

Le code source reste où il est (`server/`, `web/`…) : chacun de ces dossiers est
une couche de l'image. Un nouveau fichier s'inscrit dans
[features.json](features/features.json), sous sa fonctionnalité ou sous
« shared » ; `node scripts/feature-map.mjs --check` (lancé par `npm test`) échoue
tant qu'un fichier n'est dans aucune.

**L'atlas** montre ces mêmes pages dessinées sur l'écran du studio : chaque
fonctionnalité là où elle vit, son résumé au survol, ses trois niveaux au clic.
Depuis le dossier de l'app, `wtf docs atlas` (ou `node scripts/atlas.mjs`) le sert
sur http://localhost:26304/ ; `node scripts/atlas.mjs --build` écrit
`docs/atlas/dist/atlas.html`, un seul fichier qui s'ouvre sans serveur. La place
d'une fonctionnalité, ce sont son `zone`, son `icon` et son `label` dans
features.json ; une fonctionnalité sans page s'affiche « à écrire », et `npm test`
échoue.

## Pour changer X, ouvre Y

| Pour changer… | Ouvre | Fonctionnalité |
|---|---|---|
| un site que Claude peut joindre dès l'installation | `gateway/allowlist.txt` (un hôte par ligne, avec sa raison) | [network](features/README.md#network) |
| le nombre de sessions qui travaillent en même temps | `MAX_RUNNING` dans `server/chat.mjs` | [chat](features/README.md#chat) |
| le niveau où « Conversation trop longue » s'affiche | `WARN_AT` dans `web/activity.js` | [session-gate](features/README.md#session-gate) |
| ce qu'on dit à Claude pour faire une animation | `template/.claude/CLAUDE.md` et `template/.claude/skills/` ; une installation garde les copies qu'elle a modifiées (`bootstrapWork` dans `server/server.mjs`) | [skills](features/README.md#skills) |
| un raccourci clavier, ou en ajouter un | `SHORTCUTS` dans `web/shortcuts.js` | [layout](features/README.md#layout) |
| un format d'export, un nombre d'images par seconde, un niveau de flou | les `<select>` de `web/index.html`, puis `web/export.js` (l'encodage) et `web/blur.js` | [export](features/README.md#export) |
| ce qu'un `PLAN.md` peut contenir | `server/plans.mjs`, [PLAN-FORMAT.md](PLAN-FORMAT.md) et `template/.claude/skills/planifier-video/SKILL.md`, ensemble | [plans](features/README.md#plans) |
| une commande affichée dans l'Aide et dans les README | `COMMANDS` / `UNIX_COMMANDS` dans `web/version.js` ; les deux README doivent porter le même texte (`test/version/readme.test.mjs`) | [version](features/README.md#version) |
| les fichiers que Fichiers masque ou refuse de supprimer | `server/files.mjs` (`STUBS` ; `deleteRefusal`, `claudeDeleteRefusal`) | [files](features/README.md#files) |
| ce qu'une page faite par Claude peut faire dans le studio | `server/page-guard.mjs` (les refus) et `web/page-bridge.js` (les appels offerts) | [pages](features/README.md#pages) |
| une bibliothèque de la boîte à outils d'animation | `template/toolkit/package.json` (version fixée), sa note dans `NOTES` de `web/help.js`, le tableau de [STACK.md](STACK.md#animation-toolkit) | shared |
| une route de `/api` | la chaîne de `if (path === …)` de `server/server.mjs`, puis le fichier du sujet | shared |

## Le lancer depuis les sources

```
mkdir -p work claude
echo ANIM_STUDIO_PORTS=26300-26302 > .env
docker compose -p anim-studio up -d --build
```

La ligne `.env` (ignorée par git) garde la pile de dev sur 26300-26302, à l'écart
d'un studio installé sur 24300-24302 : la page sur http://localhost:26300, l'aperçu
des animations sur 26301, « Sites autorisés » sur 26302.
`ANIM_STUDIO_PORTS=27000-27002` déplace les trois ensemble. `./work` et `./claude`
doivent exister avant le premier `up` : sinon Docker les crée en root et l'app
(uid 1000) ne peut pas y écrire.

### Les deux dossiers à l'exécution

- `work/` (`/work`) : uniquement les affaires de la personne — `animations/`,
  `videos/`, `pages/`, `projects/`, `exports/`, `uploads/`, `reference/` — et le
  dossier de travail de Claude. `work/.claude/` contient le guide du studio
  (`CLAUDE.md`, chargé par Claude Code comme mémoire de projet) et les skills. Le
  bac à sable des commandes de Claude Code laisse à chaque session des
  `package-lock.json`, `yarn.lock`, `pnpm-lock.yaml`, `bunfig.toml`, `.npmrc`,
  `.env*` et `node_modules/.bin` vides à sa racine (la page les masque) ;
  `package.json` est un petit fichier écrit par le serveur, puisque Node et Vite
  refusent un fichier vide.
- `claude/` (`/home/node/.claude`, `CLAUDE_CONFIG_DIR`) : le dossier personnel de
  Claude — l'historique (`projects/-work/*.jsonl`), la mémoire automatique
  (`memory/`, le réglage géré `autoMemoryDirectory`), le `CLAUDE.md` de la personne
  (un modèle est écrit s'il manque), les réglages. Claude ne peut y écrire que dans
  `memory/` (interdictions par chemin exact dans les réglages gérés du
  Dockerfile) ; ses commandes ne peuvent écrire nulle part dedans. La page le
  montre sous Fichiers › « Claude ».

Hors des deux, dans l'image : la boîte à outils dans `/node_modules` (un ancêtre de
chaque dossier de `/work`, donc les imports nus se résolvent sans copie), et les
runtimes dans `/opt/anim-studio/runtime/`, servis par l'aperçu sur
`/anim-runtime.js` et `/pages-runtime.js`.

Une installation d'avant les deux dossiers : au démarrage, le serveur retire de
`work/` la plomberie que les images précédentes y mettaient (guide, fichier de
verrouillage, runtimes, copie de `node_modules`) quand c'est exactement ce qu'elles
avaient écrit, et journalise ce qu'il a retiré ou laissé ; l'ancien volume nommé de
Claude, `claude-home`, est monté en lecture seule et copié une fois dans `claude/`,
quand `claude/projects` n'existe pas.

### Docker dans un conteneur voisin (docker-in-docker)

Quand le démon Docker est une autre machine ou un autre conteneur
(`DOCKER_HOST=tcp://…`), les ports publiés vivent là-bas, pas sur ton localhost.
Redirige-les :

```
node scripts/dev-forward.mjs
```

Il écoute sur localhost:26300-26302 et porte chaque connexion vers le même port de
l'hôte Docker par `docker exec -i <helper>` — un petit conteneur Node sur le réseau
de l'hôte Docker, qui relaie une connexion et la ferme quand l'un des deux côtés le
fait — il n'a donc besoin que de l'API Docker. Les octets passent tels quels : la
page voit toujours `Origin: http://localhost:26300`. Ctrl-C (ou SIGTERM) retire
aussi le helper.
