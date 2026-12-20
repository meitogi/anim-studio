> English : [README.md](README.md)

# Packs (`packs`)

![La commande de Claude installe un pack dans le magasin ; une animation l'importe, l'aperçu et la vérification de build le trouvent après le dossier et la boîte à outils et notent son dernier usage ; Paramètres › Stockage liste les packs et en retire un](schema.png)

Quand une animation a besoin d'une bibliothèque absente de la boîte à outils (la physique
Rapier, un lecteur `.lottie` ou `.riv`), Claude installe son **pack** en une commande. Le pack
reste pour toutes les animations ; Paramètres › Stockage montre sa taille et son dernier usage,
et le retire en un clic.

## Comment ça s'imbrique

### Le déroulé

Les numéros sont les flèches du schéma.

1. **Installe** — Claude lance `node /opt/anim-studio/runtime/anim-pack.mjs add <pack>` : npm,
   avec `--ignore-scripts`, installe les paquets du pack, versions figées, dans un dossier caché
   de `/packs`, écrit sa fiche, puis le renomme à sa place. Un pack déjà dans la boîte à outils
   n'installe rien.
2. **Importe** — l'animation importe le paquet par son nom.
3. **Trouve** — l'aperçu, la vérification de build et `check.mjs` cherchent dans le dossier de
   l'animation, puis dans la boîte à outils (`/node_modules`), puis dans le magasin.
4. **Dernier usage** — quand l'aperçu trouve un import dans un pack, le serveur note la date
   dans le fichier des usages du magasin (une fois par minute au plus).
5. **Liste** — « Stockage » montre une ligne par pack : nom, taille, « servi il y a N j ». Un
   pack inutilisé depuis 30 jours et de plus de 20 Mo passe en tête, avec « Libérer N Mo ».
   Sous les packs, en gris et sans bouton, ce que le studio livre et que Stockage ne retire
   pas (l'app, Claude Code, la boîte à outils, ffmpeg) avec sa taille, mesurée une fois au
   démarrage du serveur.
6. **« Retirer »** — supprime le dossier du pack. Si une animation l'importe, le studio demande
   d'abord et la nomme : Claude le réinstallera la prochaine fois qu'il y travaillera.

### Les pièces

| Pièce | Où elle tourne | Ce qu'elle fait |
|---|---|---|
| Le catalogue | `runtime/packs.json`, dans l'app | les huit packs, leurs paquets en versions figées |
| `anim-pack.mjs` | le bac à sable de Claude | installe un pack, liste le catalogue |
| Le magasin | le volume `packs` sur `/packs`, conteneur app seulement | un dossier par pack |
| Les résolveurs | le Vite de l'aperçu (son propre processus), la vérification de build et `check.mjs` (bac à sable de Claude) | le magasin après le dossier et la boîte à outils |
| `/api/packs` | le serveur | la liste, le retrait, la date de dernier usage |
| « Stockage » | Paramètres | les lignes et leurs boutons |

### Les données

La fiche de chaque pack (`pack.json`) garde ses paquets, sa date d'installation et sa taille ;
un fichier des usages garde le dernier usage de chaque pack ; rien d'autre n'est gardé. Formes : [DATA.md](DATA.md).

## Technique

<details>
<summary>Fichiers, fonctions, formats, tests</summary>

### Fichiers

- `runtime/packs.json` — le catalogue : cinq groupes que la boîte à outils livre aujourd'hui
  (`pixi`, `icons`, `noto`, `lottie`, `gl-transitions`) et trois ajouts (`dotlottie`, `rapier`,
  `rive`).
- `runtime/packs.mjs` — `loadCatalogue()`, `isBundled()` (tous les paquets dans le manifeste de
  la boîte à outils), `readRecord()`, `writeRecord()`, `installedPacks()`, `packHolding()`,
  `folderSize()`, `packsResolver()` (Vite), `packsNodeResolve()` (hooks Node, `check.mjs`).
- `runtime/anim-pack.mjs` — `run(args)` : `list`, `add <pack>`.
- `server/packs.mjs` — `createPacks()` : `list()`, `used()`, `handle()` ; `animationsUsing()`.
- `web/storage.js`, `web/storage.css` — l'onglet Stockage.
- Hors de la fonction : `startPreview()` dans `server/gallery.mjs`, `runtime/vite.config.mjs`,
  `runtime/check.mjs` ; le volume `packs` dans `compose.yaml` et `compose.release.yaml`,
  `/packs` à l'uid 1000 dans le `Dockerfile` ; le paragraphe « Packs » du guide
  (`template/.claude/CLAUDE.md`).

### Formats

- La fiche et l'API : [DATA.md](DATA.md).
- Sortir les cinq groupes de l'image, c'est un changement de manifeste et une version du cœur :
  `tools/measure/toolkit-switch.mjs` le prépare et le mesure.

### Tests

- Le cahier de tests, chaque test expliqué (pourquoi, ce qu'il vérifie, ses limites) : [tests/packs/](../../tests/packs/README.fr.md)
- `test/packs/catalogue.test.mjs` — noms, versions figées, les cinq groupes aux versions de la
  boîte à outils, le catalogue hors des entrées du cœur.
- `test/packs/command.test.mjs` — `add` avec un faux npm : `--ignore-scripts`, la fiche, rien
  de laissé en cas d'échec ; `list`.
- `test/packs/resolve.test.mjs` — un vrai build Vite avec la config que lance Claude, l'aperçu
  qui sert un import de pack et le note, `check.mjs` sur la recette du guide.
- `test/packs/isolation.test.mjs` — le montage, les chemins de modules, le `vite` et le `ws` du
  serveur.
- `test/packs/api.test.mjs`, `storage-dom.test.mjs` — l'API et l'onglet dans jsdom.
- À la main : `test/packs/mock-install.mjs` — le vrai Claude Code face à l'API simulée et au
  vrai registre npm. Non testé : l'écriture du bac à sable dans `/packs` dans le conteneur.

### Invariants

- Le magasin n'est sur aucun chemin de modules du serveur ni du lanceur ; le code d'un pack
  tourne sur l'origine de l'aperçu ou dans le bac à sable de Claude, jamais sur celle de la page.
- npm ne lance jamais le script d'un paquet à l'installation.
- Un pack n'apparaît qu'entier : son dossier est renommé à sa place avec sa fiche.
- Le serveur ne suit aucun lien dans le magasin : fiches et usages sont ouverts avec
  `O_NOFOLLOW`, les usages écrits dans un nouveau fichier temporaire puis renommé.
- Le serveur n'attend jamais le magasin : fiches et usages sont ouverts en `O_NONBLOCK` (un FIFO
  sans écrivain bloquerait la boucle d'événements dans `open`) et seul un fichier ordinaire d'au
  plus 64 Ko (`MAX_JSON_BYTES`) est lu. Un FIFO, un lien, un dossier ou un fichier plus gros est
  illisible : le pack est absent de la liste, `used()` n'écrit rien, son retrait répond 404 (comme
  pour une fiche absente) ; un fichier d'usages illisible compte pour vide.

</details>
