> English : [files.md](files.md)

# `test/files/files.test.mjs`

Les routes de Fichiers contre le vrai serveur, sur un `work/` temporaire. Chapitre : [README.fr.md](README.fr.md)

## `test/files/files.test.mjs`

Serveur dans le processus : `server/server.mjs` avec `server/files.mjs`, sur un `work/` qui contient
`notes.txt`, `animations/intro/` et trois liens, dont deux vers l'extérieur, `outside/` et son `secret.txt` (`SECRET`).

### `files : every route refuses a foreign Origin and a foreign Host`

Un autre site ouvert dans le même navigateur ne doit pas pouvoir lister, lire, zipper ou envoyer vos fichiers.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — 403 pour : la liste avec `origin: http://evil.example`, la lecture brute sans la
  marque same-origin, le zip depuis `http://localhost:1`, l'envoi sans Origin et avec une Origin
  étrangère, la liste avec `host: evil.example` ; `x.txt` n'a pas été créé ; la liste same-origin
  normale répond 200.
- **Données** — le dossier ci-dessus ; les requêtes sont construites à la main avec `node:http`.
- **Limites** — le Host étranger n'est essayé que sur la route de liste ; la suppression et les
  routes de l'éditeur ont leurs propres tests.
</details>

### `files : traversal refused — "..", absolute, symlink out of /work`

Un chemin fabriqué ne doit jamais lire, zipper ou écrire un fichier hors de `work/`, que ce soit
par `..`, un chemin absolu ou un lien.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — pour `..`, `../outside`, `animations/../../outside/secret.txt`, `/etc/passwd`,
  `evil`, `evil/secret.txt`, `animations/intro/leak.txt` et `a\..\b`, les routes de liste, lecture
  brute, zip et envoi répondent 400 ou 403 et aucun corps ne contient `SECRET` ; les noms d'envoi
  `../planted.txt`, `..`, `a/b`, `.`, `x\0y` donnent 400 ; `outside/` ne contient toujours que
  `secret.txt`.
- **Données** — `evil` pointe vers `outside/`, `leak.txt` vers `outside/secret.txt`.
- **Limites** — 400 et 403 sont tous deux acceptés : une route qui passe de l'un à l'autre passe
  encore ; la fuite n'est cherchée que dans le texte du corps.
</details>

### `files : listing — dirs first, symlinks out of /work hidden, links inside shown as their target`

Fichiers doit montrer ce qui est vraiment dans le dossier : aucun lien vers l'extérieur, et un lien
intérieur montré comme le fichier qu'il désigne.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — le haut liste exactement `[animations, dir]`, `[notes.txt, file]` (pas `evil`) ;
  `animations/intro` liste `clip.bin`, `CREDITS.md`, `index.html`, `clip.bin` de taille 100000 avec
  un mtime numérique ; `animations` liste `[intro, dir]`, `[notes-link.txt, file]` ; `dir=nope`
  donne 404.
- **Données** — `clip.bin` fait 100000 octets de 7 ; `notes-link.txt` pointe vers `notes.txt`.
- **Limites** — « les dossiers d'abord » n'est pas démontré : dans chaque dossier, le dossier est
  aussi premier par son nom. Le lien intérieur n'est vérifié que par son type.
</details>

### `files : raw — inline vs download, HTML never served as HTML, ranges`

Ouvrir l'`index.html` d'une animation dans Fichiers doit montrer son texte, jamais lancer ses
scripts ; les téléchargements et l'avance dans une vidéo ont besoin des bons en-têtes.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `index.html` brut : `text/plain; charset=utf-8`, une CSP avec `sandbox`, `nosniff`,
  `inline; filename="index.html"` ; `download=1` : `application/octet-stream` et
  `attachment; filename="notes.txt"; filename*=UTF-8''notes.txt` ; `bytes=2-4` → 206, `234`,
  `bytes 2-4/10` ; `bytes=-3` → `789` ; `bytes=20-` → 416, `bytes */10` ; un dossier → 400 ; le lien
  intérieur → `0123456789` ; `parseRange` donne `[0, 4]`, `false` pour deux plages, `null` sans plage.
- **Données** — `index.html` contient `<script>alert(1)</script>` ; `notes.txt` vaut `0123456789`.
- **Limites** — « jamais en HTML » repose sur les en-têtes ; les noms de téléchargement non ASCII
  et `If-Range` ne sont pas essayés.
</details>

### `files : upload — streamed, refuses an existing name unless overwrite=1, no temp file left`

Envoyer un fichier ne doit jamais en remplacer un par accident, et les dépôts du chat doivent
recevoir un nom libre au lieu d'écraser.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `photo été.txt` → 201 et exactement `{ path: 'animations/photo été.txt', size: 7 }` ;
  le même nom → 409, contenu gardé ; `overwrite=1` → 201, contenu `autre` ; par-dessus un dossier →
  409 ; `dir=missing` → 404 ; trois dépôts `unique=1` → `uploads/drop.png`, `drop-2.png`,
  `drop-3.png` ; `.env` deux fois → `uploads/.env`, `uploads/.env-2` ; un `MAX_UPLOAD + 1` annoncé →
  `413` avant tout corps, pas de `big.bin` ; aucun fichier `.part` restant.
- **Données** — de courts corps texte ; le 413 passe par une socket TCP brute ; `MAX_UPLOAD` vient
  de `server/files.mjs`.
- **Limites** — un fichier temporaire oublié qui ne finit pas par `.part` passerait ; le flux est
  mesuré par le test de 1 Go, pas ici.
</details>

### `files : zip — streamed, lists and extracts with unzip -t, symlinks out of /work left out`

« Télécharger le dossier » doit donner un zip valide de ce qui est dans le dossier, sans les
fichiers qu'un lien désigne à l'extérieur.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `check=1` → 200 ; le zip est `application/zip`,
  `attachment; filename="animations.zip"`, sans content-length ; `unzip -t` dit `No errors detected` ;
  ses noms sont exactement les trois fichiers d'intro, `notes-link.txt` et `photo été.txt` ;
  `CREDITS.md` et `clip.bin` s'extraient à l'octet près ; le zip de la racine s'appelle `work.zip`.
- **Données** — le dossier de test, plus `photo été.txt` laissé par le test d'envoi (ce test passe
  après lui).
- **Limites** — le zip est stocké, pas compressé : la recherche de `SECRET` lit les vrais octets et voit
  une fuite. Une fuite exige deux gardes cassées à la fois, le `isInside` du parcours et le contrôle
  `openInside` de chaque fichier : n'en retirer qu'une laisse le test vert (l'autre tient encore).
  Il faut `unzip` sur la machine.
</details>

### `files : 1 GB sparse upload is streamed — server memory stays flat`

Envoyer une grosse vidéo ne doit pas la charger dans la mémoire du serveur, sinon un gros fichier
ferait tomber le studio.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — l'envoi de 1 Gio → 201, le fichier fait exactement 1024³ octets ; le pic de mémoire
  du serveur (VmHWM) a grandi de moins de 32 Mo par rapport à son pic après un envoi de 64 Mo. Le
  temps est affiché, pas vérifié.
- **Données** — un fichier creux de 1 Gio fait par `ftruncate` ; `files.mjs` seul dans un processus
  enfant, sa mémoire lue dans `/proc/self/status`.
- **Limites** — l'enfant fait tourner `files.mjs` sans `server.mjs` ; Linux seulement (`/proc`) ;
  jusqu'à 180 s.
</details>

### `files : delete — Origin-checked, protected names and folders refused, links removed not followed`

« Supprimer » ne doit jamais retirer les fichiers du studio, les réglages de Claude ou quoi que ce
soit hors de `work/` ; un lien est retiré, jamais ce qu'il désigne.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — sans Origin ou avec une Origin étrangère → 403, fichier gardé ; 15 chemins protégés
  (la racine, `animations`, `uploads`, `CLAUDE.md`, `package.json`, `.claude/settings.json`,
  `node_modules/x/i.js`…) → 403 avec un message ; les sorties → 400 ou 403 ; `/etc/passwd`, `a\b` →
  400 ; un fichier absent → 404 ; `animations/gone` → 200, `{ deleted: 'animations/gone' }`, parti
  avec son contenu ; les deux liens → 200, `SECRET` intact ; les drapeaux `deletable` de la liste
  concordent (`notes.txt` vrai, les protégés faux, `animations/intro` vrai).
- **Données** — en plus : `animations/gone/sub/a.txt`, `scratch/keep`, `.claude/skills`, les noms
  protégés écrits avec `keep`, deux liens vers l'extérieur.
- **Limites** — la liste des protégés est recopiée dans le test : un nouveau nom protégé n'est
  vérifié qu'une fois ajouté ici.
</details>
