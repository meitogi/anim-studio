> English : [feature-pages.md](feature-pages.md)

# `test/shared/feature-pages.test.mjs`

Les pages de fonctionnalité gardent une forme, le simple d'abord, pour qu'elles se lisent toutes de la même façon. Chapitre : [README.fr.md](README.fr.md)

## `test/shared/feature-pages.test.mjs`

Contrôle de texte : chaque dossier de `docs/features/` (ses deux README, son schéma) face à `docs/features/PAGE-FORMAT.md`.

### `every feature folder of docs/features follows PAGE-FORMAT.md`

Une page sans image, au niveau 1 trop long ou dont le schéma numérote ses flèches autrement que ses étapes se lirait de travers.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `docs/features/export/` existe, et aucun dossier n'a de problème : slug dans la carte, lien vers la jumelle, titre qui nomme le slug, les deux titres `##` dans l'ordre, l'image au-dessus, niveau 1 de 60 mots au plus, niveau 3 replié, pas d'emoji, étapes du déroulé égales aux numéros des flèches du schéma.
- **Données** — le vrai `docs/features/` et `features.json`.
- **Limites** — une fonctionnalité sans dossier n'est pas vérifiée ; ce que disent les mots n'est pas jugé.
</details>

### `a page off the format is named, with what is off`

Prouve que chaque règle ci-dessus peut échouer, et dit quelle page et quelle règle.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — un dossier `export` inventé (un schéma aux flèches `1 go`, `2 back`, un README avec seulement `## Technical`) donne exactement huit problèmes, dans l'ordre : pas de `schema.png`, pas de lien vers la jumelle, pas de slug dans le titre, titres « Technical », pas d'image, niveau 3 non replié, déroulé vide ≠ flèches 1,2, pas de `README.fr.md` ; `exports` n'est pas une fonctionnalité ; une page « > Design » hors de la carte est sautée, dans la carte elle est vérifiée.
- **Données** — un dossier temporaire écrit par le test.
- **Limites** — les règles des 60 mots et des emoji ne sont jamais mises en échec.
</details>

### `every feature of features.json has its page`

Une fonctionnalité de la carte sans page afficherait « à écrire » dans l'atlas ; ce test garde cela pour une fonctionnalité pas encore rédigée.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — la liste des slugs de `features.json` dont `docs/features/<slug>/README.md` n'existe pas est exactement vide.
- **Données** — le vrai `docs/features/` et `features.json`.
- **Limites** — seul le `README.md` anglais est cherché, ni `README.fr.md` ni son contenu ; la forme d'une page est l'affaire du premier test.
</details>
