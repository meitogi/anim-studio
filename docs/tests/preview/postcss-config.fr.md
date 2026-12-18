> English : [postcss-config.md](postcss-config.md)

# `test/preview/postcss-config.test.mjs`

Aperçu — une page du chapitre.

Chapitre : [README.fr.md](README.fr.md)

## `test/preview/postcss-config.test.mjs`

Serveur dans le processus : le serveur d'aperçu lancé sur un `work/` temporaire qui contient un `postcss.config.mjs`.

### `the preview never runs a postcss.config from /work in the server process`

Le serveur d'aperçu garde le token en mémoire ; un fichier de configuration que Claude écrit dans `/work` ne doit jamais s'y exécuter.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `GET /animations/a/s.css` sur l'hôte `localhost:26301` → 200 ; le fichier témoin que la config écrirait n'existe pas.
- **Données** — un `work/` temporaire avec `package.json` `{ "type": "module" }`, un `postcss.config.mjs` qui écrit un témoin, `animations/a/s.css`.
- **Limites** — seul le nom `.mjs` est essayé (ni `.js`, ni `.cjs`, ni une clé `postcss` dans `package.json`) ; les préprocesseurs CSS ne sont pas couverts.
</details>
