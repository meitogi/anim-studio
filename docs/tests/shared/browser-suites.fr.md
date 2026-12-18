> English : [browser-suites.md](browser-suites.md)

# `test/shared/browser-suites.test.mjs`

Les suites navigateur ne tournent jamais dans `npm test` ; ce fichier les garde chargeables pour qu'elles tournent encore le jour où on en a besoin. Chapitre : [README.fr.md](README.fr.md)

## `test/shared/browser-suites.test.mjs`

`test/browser/env.mjs` importé, `test/browser/run.mjs` lancé en processus enfant ; aucun navigateur.

### `env.mjs : the paths are those of this checkout`

Une suite pointée sur le `work/` d'une autre copie testerait, et modifierait, le mauvais studio.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `REPO/package.json` et `TEMPLATE/examples` existent ; `WORK`, `CLAUDE_DIR` et `proofsOf('tabs')` valent la variable quand elle est posée, sinon `work/`, `claude/` et `.tmp/proofs/tabs` de cette copie.
- **Données** — la vraie copie et l'environnement hérité.
- **Limites** — variables posées, le test ne fait que les relire.
</details>

### `--check : every suite loads, with an address and a scenario`

Une suite cassée à l'import ne se verrait que le jour où quelqu'un lance les suites navigateur.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `run.mjs --check` sort avec 0 et affiche `[1/32] activity-page : se charge`, `[17/32] page-jsdom : se charge` et `32 suites · 32 ok · 0 échec · 0 non lancées`.
- **Données** — les 32 suites de `test/browser/`.
- **Limites** — « une adresse et un scénario », c'est `--check` lui-même qui le vérifie, pas ce test ligne par ligne ; 32 est écrit dans le test : une nouvelle suite le change.
</details>

### `a suite that does not exist is named, with the list, before anything runs`

Un nom de suite mal tapé doit s'arrêter tout de suite avec les vrais noms, pas ne rien lancer en silence.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `run.mjs tabz` sort avec 2 et affiche `no such suite : tabz — the suites : activity-page, …tabs…, walk-fixes`.
- **Données** — le nom inconnu `tabz`.
- **Limites** — le milieu de la liste est un `.*` ; que rien n'ait tourné n'est pas vérifié.
</details>
