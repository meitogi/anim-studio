> Français : [server-routes.fr.md](server-routes.fr.md)

# `test/shared/server-routes.test.mjs`

Every address the page shows in the bar can be reloaded or shared, and lands on the page. Chapter : [README.md](README.md)

## `test/shared/server-routes.test.mjs`

The real `server/server.mjs` started in-process on a free port, called by HTTP.

### `routes : each place answers index.html with the same headers as /`

A reload on `/galerie` or `/fichiers/…` must give the studio back, with the same protections as the home page.

<details><summary>Checks, data, limits</summary>

- **Checks** — 19 places (`/galerie`, `/animation/logo%20anim%C3%A9?grand`, `/fichiers/animations/a-1/index.html`, `/editeur/CLAUDE.md?racine=claude`, `/videos/nitrites`, `/terminal?session=…`, `/session/…`…) answer 200 with the body of `/` and its `content-type`, CSP, `x-content-type-options`, `referrer-policy`, `cache-control` ; `/galeries`, `/animation/a/b`, `/page`, `/session`, `/videos/a/b`, `/terminal/x`, `/nimporte-quoi`, `/../package.json` and `POST /galerie` answer 404 ; Host `evil.example` answers 403 ; `/app.js` is still JavaScript.
- **Data** — the 19 paths written in the test ; Host `localhost:26300`.
- **Limits** — a place added to `web/router.js` but not to this list is not covered.
</details>
