> English : [server-routes.md](server-routes.md)

# `test/shared/server-routes.test.mjs`

Chaque adresse que la page affiche dans la barre peut être rechargée ou partagée, et retombe sur la page. Chapitre : [README.fr.md](README.fr.md)

## `test/shared/server-routes.test.mjs`

Le vrai `server/server.mjs` lancé dans le processus du test sur un port libre, appelé en HTTP.

### `routes : each place answers index.html with the same headers as /`

Recharger `/galerie` ou `/fichiers/…` doit rendre le studio, avec les mêmes protections que la page d'accueil.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — 19 emplacements (`/galerie`, `/animation/logo%20anim%C3%A9?grand`, `/fichiers/animations/a-1/index.html`, `/editeur/CLAUDE.md?racine=claude`, `/videos/nitrites`, `/terminal?session=…`, `/session/…`…) répondent 200 avec le corps de `/` et ses `content-type`, CSP, `x-content-type-options`, `referrer-policy`, `cache-control` ; `/galeries`, `/animation/a/b`, `/page`, `/session`, `/videos/a/b`, `/terminal/x`, `/nimporte-quoi`, `/../package.json` et `POST /galerie` répondent 404 ; l'hôte `evil.example` reçoit 403 ; `/app.js` reste du JavaScript.
- **Données** — les 19 chemins écrits dans le test ; l'hôte `localhost:26300`.
- **Limites** — un emplacement ajouté à `web/router.js` mais pas à cette liste n'est pas couvert.
</details>
