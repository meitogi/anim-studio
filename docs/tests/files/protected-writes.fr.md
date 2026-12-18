> English : [protected-writes.md](protected-writes.md)

# `test/files/protected-writes.test.mjs`

Les fichiers qui décident de ce que `claude` exécute, que le studio n'écrit jamais. Chapitre : [README.fr.md](README.fr.md)

## `test/files/protected-writes.test.mjs`

Serveur dans le processus : `server/server.mjs` avec `createFiles` et `createSkills` sur un `work/`
temporaire (réglages, agents, `.mcp.json`, un skill, `.git`, un lien `raccourci` vers `.claude`) et
un dossier de Claude temporaire. Chaque requête part sans l'en-tête de page. Chaque cas relit les
octets sur le disque, et une fonction cherche la charge `MARKER-PROTECTED-WRITE` dans tous les
fichiers de l'arbre.

### `the editor refuses to write the settings, the agents and the MCP servers of /work, link or not`

Un fichier de réglages que `claude` charge peut lancer une commande hors de son bac à sable : l'éditeur
ne doit pas servir à en écrire un.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — un enregistrement (`PUT`, `force=1`) de `.claude/settings.json`,
  `settings.local.json`, `agents/revue.md`, `.mcp.json` et `raccourci/settings.json` (par le lien) →
  403, erreur `protected`, un message qui contient `ne s'écrit pas depuis le studio` ; les quatre
  fichiers gardent leur contenu ; aucun fichier de `work/` ne contient la charge ; aucun fichier
  temporaire `.edit-` ne reste dans `.claude`.
- **Données** — le dossier du test ; la charge est un fichier de réglages
  `{"MARKER-PROTECTED-WRITE":1}`.
- **Limites** — la route d'enregistrement de l'éditeur seulement (envois et suppressions sont aux
  tests suivants).

</details>

### `a file the editor does not yet have is refused too : the settings are not created either`

Ne refuser que les fichiers qui existent laisserait créer un nouveau fichier de réglages ou un
nouvel agent.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — un enregistrement de `.claude/settings.ci.json` et de `.claude/agents/nouveau.md` →
  403 ; `agents/` ne contient toujours que `revue.md` ; `settings.ci.json` n'est pas dans `.claude`.
- **Données** — le dossier du test ; la charge.
- **Limites** — deux noms ; pas d'autre nouveau fichier des dossiers protégés.

</details>

### `the editor refuses the settings of Claude's home (?root=claude), and an upload or a delete there`

Le dossier de Claude est un second endroit où vivent ses réglages : le même refus doit tenir là,
pour les trois façons d'écrire.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — avec `root=claude`, sur `settings.json` : un enregistrement → 403, erreur
  `protected` ; un envoi avec `overwrite=1` → 403 ; une suppression → 403 ; le fichier reste `{}`
  après chacun ; la charge n'est dans aucun fichier du dossier.
- **Données** — le `settings.json` du dossier de Claude, qui contient `{}`.
- **Limites** — un seul fichier ; les autres noms du dossier sont ceux du septième test.

</details>

### `an upload and a delete of /work are refused on the same files`

Les routes d'envoi et de suppression ont leur propre code : on les interroge, on ne le suppose pas.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — un envoi par-dessus `.claude/settings.json` → 403, erreur `protected` ; le même par
  le lien `raccourci` → 403 ; une suppression de `.mcp.json` → 403, erreur `protected`, fichier
  toujours `{}` ; une suppression de `agents/revue.md` → 403, fichier toujours là avec son texte ;
  aucun fichier de `work/` ne contient la charge.
- **Données** — le dossier du test ; la charge.
- **Limites** — une suppression refusée se constate par le fichier toujours là, pas par l'absence de
  trace ailleurs.

</details>

### `what the person and the Skills tab own keeps being written and read`

La règle doit rester étroite : votre guide, les skills et vos fichiers restent à vous, et lire les
réglages reste possible.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — un enregistrement de `.claude/CLAUDE.md`, de `.claude/skills/planifier-video/SKILL.md`
  et de `animations/notes.md` → 200, les deux premiers relus avec leur nouveau texte ; une lecture de
  `.claude/settings.json` et du `settings.json` de Claude (`root=claude`) → 200, texte `{}`.
- **Données** — le dossier du test ; textes neufs `# Guide\nune ligne\n`, `# planifier\nétape\n`,
  `nouveau\n`.
- **Limites** — le contenu de `animations/notes.md` n'est pas relu.

</details>

### ``the other folders `claude` reads in /work, and /work/.git, are refused the same way``

`claude` lit aussi des commandes, des hooks et des plugins, et lance `git` lui-même, dont la
configuration peut nommer un programme à exécuter.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — un enregistrement de `.claude/commands/x.md`, `.claude/hooks/x.json` et
  `.claude/plugins/x.json` → 403, erreur `protected` ; `commands/` reste vide ; un envoi par-dessus
  `.git/config` → 403, le fichier toujours `[core]` ; aucun fichier de `work/` ne contient la charge.
- **Données** — le dossier du test, avec un `.claude/commands/` vide et un `.git/config`.
- **Limites** — seul `commands/` est vérifié vide ; `rules/`, `output-styles/` et `workflows/` de la
  même liste ne sont pas joués ici (le test de page-guard les énumère).

</details>

### `in Claude's home the studio writes the guide and the memory, and nothing else`

Dans le dossier de Claude, un fichier que le studio n'a aucune raison d'écrire est fermé par défaut,
même s'il a été ajouté par une version ultérieure.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — un enregistrement de `keybindings.json` et de `settings.json` (`root=claude`) → 403,
  un message qui contient `ne s'écrit pas depuis le studio` ; `keybindings.json` reste `{}` ; un
  enregistrement de `CLAUDE.md` et de `memory/couleurs.md` → 200, relus avec leur nouveau texte ; la
  charge n'est dans aucun fichier du dossier.
- **Données** — le dossier de Claude avec `settings.json`, `keybindings.json`, `CLAUDE.md`,
  `memory/couleurs.md`.
- **Limites** — `keybindings.json` tient lieu de « tout autre nom » ; aucun nouveau fichier de
  `memory/` n'est essayé.

</details>

### `a linked skills/ folder does not turn a Skills tab write into an agent or a settings file`

L'onglet Skills a le droit d'écrire : un dossier `skills/` remplacé par un lien ne doit pas lui
faire écrire là où c'est interdit.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — avec `.claude/skills` remplacé par un lien vers `.claude/agents`, la création du
  skill `nouveau` (`POST /api/skills`) → 403 ; `agents/` ne contient toujours que `revue.md`, intact.
- **Données** — le dossier du test, `skills/` supprimé puis relié ; un dossier modèle avec un
  `skills/` vide.
- **Limites** — un lien vers les agents seulement ; la course vérifier-puis-écrire — le dossier
  devenu lien entre la première vérification et l'écriture — est fermée dans le code par une seconde
  vérification avant chaque renommage, et aucun test ne la couvre.

</details>
