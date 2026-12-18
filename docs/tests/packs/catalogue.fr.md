> English : [catalogue.md](catalogue.md)

# `test/packs/catalogue.test.mjs`

Le catalogue des packs, `runtime/packs.json`, face à la boîte à outils et à core.
Chapitre : [README.fr.md](README.fr.md)

## `test/packs/catalogue.test.mjs`

Unitaire : `loadCatalogue`, `isBundled`, `PACK_NAME` de `runtime/packs.mjs` sur le vrai catalogue,
`template/toolkit/package.json`, et `coreInputs` de `scripts/core-inputs.mjs`.

### `catalogue : eight packs, valid names, exact versions, a label and a use each, no package twice`

Claude n'installe que depuis cette liste : chaque pack doit être nommé, décrit et fixé à une version
exacte.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — les packs sont exactement `dotlottie`, `gl-transitions`, `icons`, `lottie`, `noto`,
  `pixi`, `rapier`, `rive` ; chaque nom respecte `PACK_NAME`, a un `label` et un `for` ; chaque
  version est `x.y.z` ; aucun paquet n'est dans deux packs.
- **Données** — le vrai `runtime/packs.json`.
- **Limites** — les versions ne sont pas vérifiées auprès du registre npm.
</details>

### `catalogue : the five groups are bundled today, at the toolkit versions ; the three additions are not`

Un pack que la boîte à outils livre déjà doit le dire, à la même version, sinon Claude installerait
un doublon.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `pixi`, `icons`, `noto`, `lottie`, `gl-transitions` tiennent leurs paquets listés
  aux versions de la boîte à outils et sont fournis ; `dotlottie` (`@lottiefiles/dotlottie-web`
  0.84.0), `rapier` (deux paquets `@dimforge` 0.21.0) et `rive` (`@rive-app/canvas` 2.61.0) ne le
  sont pas.
- **Données** — le catalogue et le `package.json` de la boîte à outils ; les listes de groupes
  écrites dans le test.
- **Limites** — un nouveau pack fourni non écrit dans les listes du test passe inaperçu.
</details>

### `catalogue : outside the core inputs (a new pack is an app update, not a core one)`

Ajouter un pack doit rester une mise à jour de l'app, jamais une qui demande un nouveau moteur.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — aucun chemin de `coreInputs()` ne commence par `runtime/`.
- **Données** — la liste réelle des entrées de core.
- **Limites** — un contrôle de préfixe : le catalogue déplacé hors de `runtime/` y échapperait.
</details>
