> English : [mentions.md](mentions.md)

# `test/chat/mentions.test.mjs`

La liste « @ » de la zone de saisie, les pastilles @chemin du chat, et les deux racines de Fichiers.

Chapitre : [README.fr.md](README.fr.md)

## `test/chat/mentions.test.mjs`

Écran dans jsdom, plus les fonctions pures de `messages.js` : le vrai `index.html` avec `copy.js`, `app.js`, `tabs.js` (par `test/tabs-dom.mjs`), `files.js`, `mentions.js` et `messages.js` ; fetch répond à partir d'une liste fixe de dossiers de `/work`, d'une table de recherche par requête, et du dossier de Claude (`root=claude`).

### `mentions : mentionText quotes a path with a space — the one form Claude Code attaches`

Claude Code ne joint un fichier que depuis `@chemin` ou `@"chemin avec espace"` ; toute autre graphie, et Claude ne voit jamais le fichier.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `mentionText('animations/nitrites-s01-titre/')` vaut `@animations/nitrites-s01-titre/` ; `mentionText('uploads/a b.png')` vaut `@"uploads/a b.png"`.
- **Données** — deux chemins écrits dans le test.
- **Limites** — aucun chemin contenant un guillemet ou un `@`.
</details>

### `mentions : splitMentions — start or after whitespace, @"…" for spaces, a trailing period is text`

Décide quelle partie d'un message est un fichier cité ; une adresse e-mail ou le point final d'une phrase ne doivent pas en devenir un.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `vois @a/b.png, et @"c d/e.txt".` se découpe en texte, mention `a/b.png`, texte, mention `c d/e.txt`, texte `.` ; `mail@example.com`, `(@a.png)`, `@`, `@.`, `rien` restent chacun un seul texte ; `a\n@b c` donne une mention `b` après un saut de ligne.
- **Données** — des chaînes écrites dans le test.
- **Limites** — le point est la seule ponctuation essayée après une mention.
</details>

### `mentions : « @ » at the start or after a space opens the list ; in a word, after « ( » or a closed quote it does not`

La liste doit s'ouvrir quand la personne cite un fichier, et rester discrète quand elle tape une adresse ou une parenthèse.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `@nitr` ouvre la liste (`aria-expanded` vrai), demande `/api/files/search?q=nitr&limit=12` et montre ses quatre chemins ; `mail@nitr`, `(@nitr`, `@"a b" `, `plain text` la laissent fermée ; `regarde @` demande `q=` ; `@"a b` montre `uploads/a b.png` ; `@zzz` affiche `Rien dans /work ne correspond à « zzz ».`
- **Données** — la table de recherche, par requête exacte ; une requête inconnue reçoit une liste vide.
- **Limites** — l'ordre des résultats est celui de la fixture, pas celui du serveur.
</details>

### `mentions : each row has its icon by kind, its path and a muted hint`

L'icône et l'indication permettent de distinguer une animation d'une page ou d'une image avant de choisir.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — les types des lignes sont `['animation','page','image','text']`, leurs indications `animation`, `page` et deux tailles ; chaque ligne a `role="option"` et une icône cachée aux lecteurs d'écran ; `pathType()` donne `animation`, `folder`, `page`, `video` (pour `.MP4`), `file`.
- **Données** — le résultat de la recherche `nitr`.
- **Limites** — les tailles attendues viennent du `humanSize()` de la page elle-même : une formule de taille fausse passe.
</details>

### `mentions : ↑ ↓ move (and wrap), Enter inserts a file with a space after it and does not send, the list closes`

Liste ouverte, Entrée doit choisir un fichier, pas envoyer un message à moitié écrit.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — la première ligne est choisie ; deux ↓ choisissent `img/nitrate.png` et `aria-activedescendant` suit ; trois ↑ reviennent à la dernière ligne ; Entrée rend la zone `vois @animations/nitrites-s01-titre/index.html `, ferme la liste, n'envoie rien ; une seconde Entrée envoie ce texte.
- **Données** — le résultat de la recherche `nitr`.
- **Limites** — le retour au bout n'est essayé que depuis la première ligne.
</details>

### `mentions : Tab inserts too ; the rest of the word under the caret is replaced ; a path with a space is quoted`

Choisir un fichier au milieu d'une phrase ne doit remplacer que le mot en cours de frappe.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — avec `@nitr suite`, curseur après `@nitr`, Tab sur la troisième ligne donne `@img/nitrate.png suite`, curseur après l'espace insérée ; `@"a bxyz` avec le curseur en 5 donne `@"uploads/a b.png" `.
- **Données** — les résultats des recherches `nitr` et `a b`.
- **Limites** — Tab n'est essayé qu'une fois.
</details>

### `mentions : Escape closes and the same @ stays closed while typing ; a new @ opens again`

Échap doit vraiment écarter la liste, pour que la personne continue de taper et envoie.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — Échap ferme la liste ; continuer jusqu'à `@nitr` la garde fermée et Entrée envoie `@nitr` ; `x @nitr` la rouvre.
- **Données** — la table de recherche.
- **Limites** — seulement l'état ouvert ou fermé, pas les requêtes faites entre-temps.
</details>

### `mentions : a click inserts ; a folder inserts « folder/ » and keeps the list open on its content`

Choisir un dossier permet d'y descendre au lieu de citer tout le dossier par erreur.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — cliquer la ligne du dossier donne `@animations/nitrites-s01-titre/`, garde la liste ouverte et demande ce dossier (`q=animations%2Fnitrites-s01-titre%2F`) ; ↓ puis Entrée donnent `…/meta.json ` ; `@upl` puis un dossier avec espace donne `@"up loads/`, puis `@"up loads/x.txt" `.
- **Données** — les résultats de recherche pour `nitr`, le dossier, `upl`, `up loads/`.
- **Limites** — seule la première ligne est cliquée.
</details>

### `mentions : « @ » on a Fichiers row and a drop quote a name with a space`

Un fichier dont le nom a une espace, cité depuis Fichiers, doit quand même arriver à Claude.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — un événement `anim:mention` pour `uploads/a b.png` rend la zone `@"uploads/a b.png" `.
- **Données** — un événement envoyé à la main.
- **Limites** — malgré son nom, aucun dépôt n'est joué ici : seulement l'événement qu'envoient le « @ » d'une ligne et un dépôt (les dépôts sont dans `test/chat/mention.test.mjs`).
</details>

### `mentions : the @paths of a sent message that exist become chips ; an unknown one stays text`

Une pastille promet que le fichier existe ; une faute de frappe doit rester du texte.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — un message citant sept chemins donne sept pastilles, de types `animation`, `page`, `text`, `image`, `video`, `file`, `folder` ; `@inconnu.txt.` reste du texte ; chaque pastille est un bouton avec son icône, la première de titre `Ouvrir dans Aperçu : animations/nitrites-s01-titre` ; le dossier `img` n'est listé qu'une fois.
- **Données** — les listes fixes de `/work`.
- **Limites** — un seul chemin inconnu.
</details>

### `mentions : a chip opens what it names — Aperçu, the page tab, the editor, Fichiers at that place`

Une pastille est un raccourci : chaque sorte de fichier doit s'ouvrir là où on peut le voir.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — la pastille d'animation ouvre `nitrites-s01-titre`, celle de page `outil` ; `notes.md` envoie `anim:edit` puis ouvre l'éditeur ; l'image ouvre Fichiers sur `work/img` avec l'aperçu `/api/files/raw?path=img%2Fphoto.png` ; le dossier ouvre Fichiers sur `work/uploads`.
- **Données** — les listes ; des doublures qui notent quel panneau, quelle animation ou quelle page est demandé.
- **Limites** — Aperçu et l'éditeur sont des doublures : seule la demande est vérifiée.
</details>

### `mentions : in Claude's replies too, but not inside code ; a streamed reply keeps its chips`

Claude cite aussi des fichiers ; le code doit rester du code, sinon une commande deviendrait des boutons.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — un `J'ai lu @notes.md` diffusé montre une pastille ; après d'autres deltas les pastilles sont `['notes.md','img/photo.png']`, tandis que `@img/photo.png` en code en ligne et `@notes.md` dans un bloc restent du code.
- **Données** — deux deltas écrits dans le test.
- **Limites** — les chemins des pastilles sont vérifiés, pas que la première pastille survit au redessin.
</details>

### `mentions : a path out of /work or with « .. » never becomes a chip`

Une pastille ne doit jamais pointer hors de l'espace de travail.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `resolveMention()` est nul pour `/etc/hostname`, `../x`, `img/../notes.md`, `a\b` et `notes.md/` ; `notes.md` donne `{path:'notes.md', kind:'file', size:10, type:'text'}`.
- **Données** — des appels directs.
- **Limites** — la remontée encodée (`%2e%2e`) n'est pas essayée.
</details>

### `mentions : « Tes consignes » and « Mémoire de Claude » are offered by name and insert their absolute path`

Permet de montrer à Claude ses propres consignes et sa mémoire, qui vivent hors de `/work`.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `@consig` propose `Tes consignes` (indication `claude/CLAUDE.md`) et insère `@/home/node/.claude/CLAUDE.md ` ; `@memoire` trouve `Mémoire de Claude` malgré l'accent ; un `@` seul finit par les deux ; `@animations/` ne propose ni l'un ni l'autre ; `claudeEntries('claude/memory')` donne `memory/MEMORY.md`.
- **Données** — la liste `root=claude` : `memory/`, `projects/`, `.claude.json`, `CLAUDE.md`.
- **Limites** — le dossier personnel est écrit en littéral des deux côtés.
</details>

### `mentions : their chips carry the name and open the editor on Claude's home ; any other path there stays text`

Seuls les deux fichiers destinés à la personne deviennent des pastilles dans le dossier de Claude ; ses réglages restent du texte.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — des deux chemins cités seul `Mémoire de Claude` est une pastille, de titre `Ouvrir dans l'éditeur : claude/memory/MEMORY.md` ; un clic envoie `{path:'memory/MEMORY.md', root:'claude'}`, l'éditeur affiche `claude/memory/MEMORY.md` et demande `/api/files/text?path=memory%2FMEMORY.md&root=claude` ; `settings.json` donne nul.
- **Données** — la liste `root=claude`.
- **Limites** — le contenu du fichier dans l'éditeur n'est pas vérifié.
</details>

### `Fichiers : « Mes fichiers » open, « Claude » folded ; dot entries and the sandbox stubs hidden until the toggle`

Fichiers montre d'abord les fichiers de la personne et cache le fouillis, tout en le gardant à un clic.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — « Mes fichiers » est ouvert, « Claude » replié et pas chargé ; la liste montre 6 noms, cachant `.claude`, `node_modules`, `.env`, `package.json`, `yarn.lock` ; la bascule les montre tous les 11 ; ouvrir « Claude » montre `CLAUDE.md`, `memory` épinglés en `tes consignes`, `sa mémoire`, et replie `projects`, `.claude.json` sous `Fichiers techniques de Claude (2)`.
- **Données** — les listes avec leurs noms cachés ; la liste `root=claude`.
- **Limites** — quels noms sont « techniques » est fixé par la fixture.
</details>

### `Fichiers : « Joindre », « + Ajouter des fichiers », « Envoyer des fichiers » are reached with Tab and open with Enter or Space`

Les trois boutons d'envoi de fichiers doivent marcher au clavier, pas seulement à la souris.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — pour `chat-pick`, `gallery-pick`, `files-pick`, l'étiquette a `tabIndex` 0 et `role="button"`, et Entrée comme Espace ouvrent chacune le choix de fichier une fois.
- **Données** — le vrai `index.html` ; les `click()` des champs comptés.
- **Limites** — les mots des étiquettes ne sont pas vérifiés, et Tab n'est pas pressé : seul `tabIndex` est lu.
</details>
