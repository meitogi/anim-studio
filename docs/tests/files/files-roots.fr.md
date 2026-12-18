> English : [files-roots.md](files-roots.md)

# `test/files/files-roots.test.mjs`

Les deux racines de Fichiers, « Mes fichiers » et « Claude ». Chapitre : [README.fr.md](README.fr.md)

## `test/files/files-roots.test.mjs`

Serveur dans le processus : `server/server.mjs` avec `createFiles({ work, claude })` sur un `work/`
temporaire et un dossier de Claude temporaire qui contient `CLAUDE.md`, `settings.json`, `memory/`
et un lien vers `work/`.

### `roots : /work by default, Claude's home with root=claude ; deletable only for its memory files ; an unknown root is refused`

La racine « Claude » doit montrer le dossier de Claude sans ouvrir de passage entre les deux
dossiers, et ne proposer « Supprimer » que sur les fichiers de mémoire.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — la racine par défaut est `work` et liste exactement `animations` ; `root=claude`
  liste `CLAUDE.md`, `memory`, `projects`, `settings.json`, tous `deletable: false`, et pas le lien
  `lien-vers-work` ; chaque entrée de `memory/` est supprimable ; les racines `constructor`,
  `__proto__`, `home`, `..` → 400 ; `../claude` depuis work, `../work` depuis claude et le lien → 403.
- **Données** — `memory/couleurs.md` (`vert sapin`), `projects/-work/s1.jsonl`, le lien
  `lien-vers-work` vers `work/animations`.
- **Limites** — `root=work` n'est jamais envoyé explicitement, seule la valeur par défaut l'est.
</details>

### `Claude's home : read, the editor writes (with its conflict check), raw download`

Modifier votre `CLAUDE.md` dans Fichiers doit l'enregistrer dans le dossier de Claude, et refuser
d'écraser une version changée depuis l'ouverture.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — la route texte donne `# Mes consignes\n` ; un PUT avec son mtime → 200 et le
  fichier devient `# Mes consignes\n- Toujours en français.\n`, aucun `CLAUDE.md` dans `work/` ; un
  second PUT avec le même ancien mtime → 409 ; la lecture brute de `memory/couleurs.md` → 200,
  `vert sapin\n`.
- **Données** — le dossier de Claude du test.
- **Limites** — le corps du 409 n'est pas vérifié ici (le test de l'éditeur le fait) ; pas
  d'enregistrement forcé dans le dossier de Claude.
</details>

### `Claude's home : a memory file is deleted ; anything else, and any upload, is refused`

Vous pouvez faire le ménage dans la mémoire de Claude, mais supprimer son guide, ses réglages ou ses
conversations, ou envoyer des fichiers chez lui, doit rester impossible.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — DELETE de `CLAUDE.md`, `settings.json`, `memory`, `projects/-work/s1.jsonl`,
  `projects` → 403, chacun toujours là, le message contenant `memory` pour `CLAUDE.md` et `memory`
  et `ne s'écrit pas depuis le studio` pour les autres ; `memory/couleurs.md` →
  200 et disparu ; un envoi dans `memory` → 403, rien d'écrit ; `claudeDeleteRefusal` vaut `''`
  pour `memory/a.md` et n'est pas vide pour les dossiers `memory` et `memory/sub`.
- **Données** — le dossier du test ; corps d'envoi `x`.
- **Limites** — un dossier dans `memory/` n'est refusé que par la fonction, pas en HTTP ; les messages
  sont comparés de façon lâche.
</details>

### `the @ search stays on /work, whatever the root asked`

Taper @ dans le chat ne doit proposer que des fichiers de `work/` — le dossier de Claude n'est
jamais proposé en pièce jointe.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `q=CLAUDE&root=claude` → `entries` `[]` (le `CLAUDE.md` du dossier de Claude n'est
  pas trouvé) ; `q=intro&root=claude` → exactement `animations/intro`, `animations/intro/index.html`.
- **Données** — le dossier du test : `CLAUDE.md` n'existe que chez Claude.
- **Limites** — deux requêtes seulement.
</details>

### `the @ search leaves out the sandbox's stubs at the top of /work, not the same names deeper`

Les `package.json` et fichiers de verrou vides que le bac à sable de Claude Code laisse en haut de
`work/` ne doivent pas encombrer la liste @ ; les mêmes noms dans une animation restent visibles.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — avec `package.json`, `package-lock.json`, `yarn.lock`, `pnpm-lock.yaml`,
  `bunfig.toml` vides en haut, `q=` donne exactement `animations` ; `q=package` donne exactement
  `animations/intro/package.json`.
- **Données** — les cinq fichiers vides, écrits par le test, gardés pour la suite du fichier.
- **Limites** — seuls des fichiers vides sont essayés : on ne sait pas si un `package.json` non vide
  en haut serait listé.
</details>
