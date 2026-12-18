> English : [readmes.md](readmes.md)

# `test/version/readme.test.mjs`

Les README montrent les commandes mêmes que donne l'Aide, et les liens des docs mènent quelque part. Chapitre : [README.fr.md](README.fr.md)

## `test/version/readme.test.mjs`

Contrôle de texte : `README.md`, `README.fr.md`, `CHANGELOG.md`, les `docs/*.md` du premier niveau, comparés à `COMMANDS` et `UNIX_COMMANDS` de `web/version.js`. Les trois premiers tests sont dans une boucle sur `README.md` et `README.fr.md` : chacun tourne deux fois, `${name}` étant le fichier.

### `${name} : the install / update line is COMMANDS' own, alone on its line`

Un README dont la ligne d'installation a dérivé de celle de l'Aide installerait depuis une mauvaise adresse, ou pas du tout.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — la commande d'installation PowerShell, en ligne entière, apparaît au moins deux fois (installer, mettre à jour).
- **Données** — `COMMANDS` ; le README lu à la racine du dépôt.
- **Limites** — « au moins deux fois » ne dit pas à quels endroits ; une espace en fin de ligne le fait échouer.
</details>

### `${name} : the macOS / Linux commands are UNIX_COMMANDS' text, verbatim`

La même promesse pour Mac et Linux : ce que montre le README est ce que montre l'Aide.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — la ligne `install.sh`, en ligne entière, apparaît au moins deux fois ; chaque autre commande Unix apparaît entre accents graves.
- **Données** — `UNIX_COMMANDS` ; le README.
- **Limites** — présence n'importe où dans le fichier, quelle que soit la section.
</details>

### `${name} : every other command is COMMANDS' text, verbatim`

Les lignes d'ouverture, de dossier, d'arrêt, de journaux et de console qu'une personne sous Windows copie doivent être celles qui marchent.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — chaque commande Windows autre que l'installation apparaît entre accents graves.
- **Données** — `COMMANDS` ; le README.
- **Limites** — la présence seulement, la section n'est pas vérifiée.
</details>

### `relative links of the READMEs and docs/*.md resolve`

Un lien vers une doc déplacée est une impasse pour le lecteur, et rien d'autre ne le remarquerait.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — chaque lien en ligne `](cible)` sans schéma, dans les deux README, `CHANGELOG.md` et chaque `docs/*.md` du premier niveau, mène à un fichier qui existe (ancre retirée, décodé) ; la liste des manquants vaut `[]`.
- **Données** — les fichiers tels qu'ils sont dans le dépôt.
- **Limites** — les ancres ne sont pas vérifiées ; les liens par référence et ceux qui contiennent une espace sont sautés ; les sous-dossiers de `docs/` ne sont pas lus (le contrôle doc-refs du gate les couvre).
</details>

### `the English example files keep the French prompts of the French ones, verbatim and in order`

Les prompts sont donnés à Claude en français dans les deux langues : un prompt traduit ferait une autre animation.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — les blocs ```` ``` ```` nus de `docs/EXAMPLES`, `docs/EXAMPLES-SIX` et `docs/EXAMPLES-SHOWCASE` : 18 dans les fichiers français, les 18 mêmes, dans l'ordre, dans les anglais.
- **Données** — les six pages d'exemples.
- **Limites** — un bloc avec une étiquette de langage n'est pas relevé ; 18 est écrit dans le test.
</details>
