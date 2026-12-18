> English : [pages.md](pages.md)

# `test/pages/pages.test.mjs`

Une page servie sur l'adresse de l'aperçu, avec son API de fichiers. Chapitre : [README.fr.md](README.fr.md)

## `test/pages/pages.test.mjs`

Serveurs dans le processus : `server/server.mjs` et le serveur de l'aperçu (`startPreview` de
`server/gallery.mjs`) sur un `work/` temporaire avec `pages/notes/`, des liens hors du dossier de la
page et hors de `work/` ; le dernier test importe `runtime/pages-runtime.js` avec de faux objets du
navigateur. Chaque refus vérifie son statut et que rien n'est apparu dans `work/`.

### `a page is served on the preview origin, under its CSP : no connection out, no form submission, framed by the page only`

Une page faite par Claude ne doit pas envoyer vos données sur internet, ni s'afficher dans un autre
site.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `/pages/notes/` → 200 avec `<p>notes</p>` ; la CSP contient `connect-src 'self';`,
  `default-src 'self';`, `form-action 'none'`, `frame-ancestors http://127.0.0.1:<port>;` et aucun
  autre hôte ; trois graphies de `..` → 404, jamais le texte de `CLAUDE.md`.
- **Données** — `pages/notes/index.html` (titre `Mes &amp; notes`), `work/CLAUDE.md` (`guide`).
- **Limites** — la CSP est comparée par morceaux : `script-src`, `img-src` et les autres ne sont pas
  vérifiés ; aucun fetch n'est réellement tenté.
</details>

### `file API : writes, reads, lists and deletes inside the page folder, temp file then rename`

Une page doit pouvoir garder ses propres données — un carnet enregistre ses notes — dans son dossier.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — PUT `data/notes.json` → 200, `{ path: 'data/notes.json', size }`, le fichier contient
  le corps et `data/` rien d'autre ; GET le rend en `application/octet-stream` avec une CSP
  `sandbox` ; la liste vaut exactement `dir:data`, `file:index.html` (pas de liens) ; un second PUT
  remplace ; DELETE `data` → 200, disparu.
- **Données** — le corps `{"notes":["a","b"]}` depuis l'origine de la page.
- **Limites** — `size` est comparé à la longueur du corps en caractères : un corps non ASCII n'est
  pas couvert ; l'écriture temporaire puis renommage ne se voit que par `data/` qui ne contient
  qu'un fichier.
</details>

### `file API : refuses climbing, absolute paths, links, another page, cross-origin and too large — and writes nothing`

Une page ne doit écrire que dans son dossier : pas dans une autre page, pas à travers un lien, pas
depuis un autre site, pas un fichier énorme.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — 27 requêtes, chacune avec son statut exact : 400 pour les graphies de `../`, les
  chemins absolus, une barre inverse, les noms de page `..` et `.anim-studio`, le dossier lui-même ;
  403 pour les liens, une autre origine (le studio, un site), sans Origin, cross-site, un hôte de
  rebinding, un lien hors de `work/` ; 404 pour une page qui est un lien ou qui n'existe pas ; 413
  pour un corps au-delà de `MAX_PAGE_FILE` ; 405 pour écrire dans `work/` et pour POST. Aucune
  réponse ne contient `guide` ni `outside` ; `work/` est inchangé.
- **Données** — les liens `notes/lien` et `pages/piege` vers `work/secret`, `notes/guide.md` vers
  `CLAUDE.md`, `work/dehors` vers un dossier extérieur.
- **Limites** — « trop gros » annonce la longueur mais n'envoie qu'un octet ; « rien d'écrit » est
  une liste récursive des noms de `work/`, le contenu de `secret/` et
  `outside/`, et le texte de `CLAUDE.md`.
</details>

### `file API : reads all of /work, read-only (a file, a folder listing)`

Une page peut lire votre travail — un vérificateur lit les animations — mais le test précédent
montre qu'elle ne peut pas y écrire.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `work/CLAUDE.md` → 200, `guide` ; la liste de `work/` contient `CLAUDE.md` et
  `pages`, pas le lien `dehors`.
- **Données** — le dossier du test.
- **Limites** — un fichier et la liste du haut.
</details>

### `GET /api/pages : name, title from <title>, date ; newest first ; Origin-checked`

La liste Pages doit montrer chaque page par son titre, la plus récente d'abord, et seulement au
studio.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — depuis l'origine du studio, exactement `[notes, Mes & notes]`, `[autre, autre]`,
  `notes` plus récente ; depuis l'origine de l'aperçu → 403 ; POST → 405.
- **Données** — `pages/autre/` sans `<title>` et avec une date ancienne ; `WORK_DIR` posé par le
  fichier.
- **Limites** — `WORK_DIR` reste posé pour la suite du fichier ; une seule entité décodée (`&amp;`).
</details>

### `pages-runtime.js against the real preview server : own folder read/write/list/delete, /work read, the two studio messages, the studio calls`

La petite bibliothèque qu'utilise une page doit marcher contre le vrai serveur, et ses appels au
studio ne doivent se conclure que sur la réponse du studio.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `pageName` vaut `notes` ; `sous dossier/état.json` et `brut.txt` font l'aller-retour,
  sont listés, supprimés ; `readWork('CLAUDE.md')` vaut `guide` ; `../autre/x.txt` et
  `../etc/passwd` échouent en 4xx ; `openAnimation` et `insertInPrompt` postent exactement leur
  message à l'origine du studio ; les appels portent les identifiants 1, 2, 3 ; seule une réponse de
  l'origine et de la fenêtre du studio conclut un appel ; `writeWork` échoue avec
  `La personne a annulé` ; hors du studio, `listPages` échoue avec `pas ouverte dans anim-studio`.
- **Données** — `location`, `parent`, `fetch` et `addEventListener` simulés sur `globalThis`.
- **Limites** — l'origine du studio est supposée être le port de l'aperçu moins 1 ; le côté studio
  (`page-bridge.js`) est simulé ici et testé dans son propre fichier.
</details>
