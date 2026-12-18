> English : [README.md](README.md)

# Fichiers (`files`)

![Fichiers et « Joindre » du chat appellent le serveur des fichiers, qui lit et écrit dans work/ et dans le dossier de Claude claude/ sans jamais en sortir, et envoie un fichier ou un dossier en .zip dans le dossier Téléchargements](schema.png)

Fichiers parcourt deux dossiers : « Mes fichiers » (`work/`) et « Claude » (le dossier de
Claude, avec ton `CLAUDE.md` et sa mémoire). Clique un fichier pour le voir, modifie un fichier
texte, envoie des fichiers dans le dossier ouvert, télécharge un fichier ou tout un dossier en
`.zip`, supprime ce qui peut l'être.

## Comment ça s'imbrique

Le schéma n'est pas une suite : chaque flèche est une action à part.

- **Parcourir** — la page liste un dossier, dossiers d'abord ; les fichiers cachés et, à la racine de
  `work/`, les noms des fichiers fantômes du bac à sable (`package.json`, les fichiers de
  verrouillage, `node_modules`) sont masqués jusqu'à « Afficher
  les fichiers cachés ». Dans « Claude », `CLAUDE.md` (« tes consignes ») et `memory` (« sa
  mémoire ») viennent d'abord, le reste replié dans « Fichiers techniques de Claude ».
- **Voir, modifier** — un clic montre une image, une vidéo ou un texte ; `.md`, `.txt`, `.json`,
  `.csv`, `.js`, `.css`, `.html`, `.yaml`, `.yml` jusqu'à 1 Mio s'ouvrent dans l'éditeur. « Enregistrer »
  (ou Ctrl+S) n'enregistre que si personne n'a changé le fichier entre-temps : sinon
  « Recharger » ou « Écraser ». Sous certains fichiers, une ligne dit quand Claude les lit.
  Certains fichiers sont en lecture seule ici, quel que soit le
  demandeur : ceux qui décident de ce que `claude` lance — ses réglages, agents, serveurs MCP,
  commandes, hooks et plugins dans `work/.claude/`, et le dossier `work/.git/` — et, dans le
  dossier de Claude, tout sauf ton `CLAUDE.md` et sa mémoire. Ils tournent avec le token à
  portée : aucune requête du studio ne les écrit, ils se modifient dans les dossiers `work/` et
  `claude/` du PC. Les fichiers de l'onglet Skills restent modifiables.
- **Envoyer** — « Envoyer des fichiers », ou des fichiers déposés sur l'onglet, vont dans le
  dossier ouvert de `work/` ; un nom déjà présent demande avant de remplacer. « Joindre » du chat
  envoie dans `work/uploads/` et ne remplace jamais. Le dossier de Claude ne reçoit aucun
  fichier ; 4 Gio par fichier au plus.
- **Télécharger** — « Télécharger » sur un fichier ; « Tout télécharger (.zip) » ou « Télécharger
  ce dossier (.zip) » envoie le dossier de `work/` en zip, après avoir vérifié qu'il n'est pas trop gros.
- **Supprimer** — demande d'abord, ne s'annule pas. Dans `work/`, un fichier se supprime partout,
  un dossier seulement dans `animations`, `uploads`, `exports`, `reference` ou `videos` ;
  `.claude`, `node_modules`, tout `CLAUDE.md`, et `package*.json` ou `anim-runtime.js` à la racine jamais. Dans le dossier de Claude, seulement les
  fichiers de `memory/`.

Chaque onglet Fichiers garde sa propre position, qui est aussi l'adresse (`/fichiers/…`,
`/editeur/…`, `?racine=claude`).

### Les pièces

| Pièce | Où elle tourne | Ce qu'elle fait |
|---|---|---|
| L'onglet Fichiers | la page | les deux racines, l'aperçu, l'éditeur, l'envoi, le bouton zip |
| Le dépôt du chat | la page | « Joindre » et les fichiers déposés sur le chat, vers `uploads/` |
| Le serveur des fichiers | le conteneur `app` | `/api/files…` : lister, lire, modifier, envoyer, zipper, supprimer, chercher |

### Les données

Rien à elle : les fichiers sont les tiens, dans `work/` et `claude/`. Le serveur écrit par un
fichier temporaire renommé, et ne garde aucun état. Formes : [DATA.md](DATA.md).

## Technique

<details>
<summary>Fichiers, fonctions, formats, tests</summary>

### Fichiers

- `server/files.mjs` — `createFiles({ work, claude })` et sa table de routes : `list()`, `raw()`
  (plages, téléchargement), `zip()`, `search()` (la liste `@` du chat), `upload()`, `freeName()`,
  `remove()`, `deleteRefusal()`, `claudeDeleteRefusal()`, `readText()`, `writeText()` ;
  `resolveInside()` garde chaque chemin dans sa racine.
- `web/files.js` — l'onglet (`openDir()`, `preview()`, `remove()`, `uploadAll()`), l'éditeur
  (`textEditor()`, `hintFor()`), le dépôt du chat (`dropInChat()`, `sendFile()`), le glisser d'un
  chemin (`dragsPath()`). `web/files.css` — son allure.
- Hors de la fonctionnalité : `deletePath()` et `confirmBox()` dans `web/confirm.js`, l'adresse
  dans `web/router.js`, la liste `@` dans `web/mentions.js`, `originAllowed()` dans `server/origin.mjs`.

### Formats

- Les routes et leurs réponses : [DATA.md](DATA.md).
- Limites : 4 Gio par envoi, 1 Mio dans l'éditeur, un zip de 65 535 fichiers et 4 Gio au plus ;
  un nom de 255 octets, sans `/`, `\` ni NUL.

### Tests

- Le cahier de tests, chaque test expliqué (pourquoi, ce qu'il vérifie, ses limites) : [tests/files/](../../tests/files/README.fr.md)
- `test/files/files.test.mjs` — Origin et Host, `..` et liens vers l'extérieur, la liste, la
  lecture et les plages, les envois (en flux, 409, `unique`, plus de 4 Gio), le zip, les règles de suppression.
- `test/files/files-roots.test.mjs` — le dossier de Claude : lecture, modification, seul
  `memory/` supprimable, pas d'envoi.
- `test/files/files-text.test.mjs` — la lecture et l'enregistrement de l'éditeur, les conflits, `force`.
- `test/files/protected-writes.test.mjs` — chaque route d'écriture refusée sur les fichiers qui
  décident de ce que `claude` lance, lien ou pas, page ou personne, les octets du disque vérifiés ;
  le guide, les skills et la mémoire toujours écrits.
- `test/files/files-search.test.mjs` — le classement de la recherche, les limites, la troncature.
- `test/chat/mentions.test.mjs`, `test/projects/projects-dom.test.mjs` — les fichiers cachés de
  l'onglet, la marque non enregistré de l'éditeur, Ctrl+S, les conflits, la fermeture.
- `test/files/upload-overwrite.test.mjs` — la question de remplacement : une boîte, Annuler n'envoie
  rien, Remplacer envoie avec `overwrite`.
- Pas testé : le zip au-delà de ses limites, les pastilles du dépôt du chat, un dossier déposé
  refusé.

### Invariants

- Aucun chemin ne sort de sa racine : `..`, chemins absolus et liens vers l'extérieur sont
  refusés ; un fichier est revérifié une fois ouvert.
- Une suppression enlève un lien, jamais ce vers quoi il pointe.
- Un envoi ou un enregistrement n'écrit jamais à moitié : un fichier temporaire, puis un
  renommage ; un envoi ne remplace jamais sans qu'on le demande.
- Chaque changement exige l'origine de la page elle-même.

</details>
