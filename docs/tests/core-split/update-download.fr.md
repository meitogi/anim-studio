> English : [update-download.md](update-download.md)

# `test/core-split/update-download.test.mjs`

La mesure de ce qu'une mise à jour télécharge, version après version.
Chapitre : [README.fr.md](README.fr.md)

## `test/core-split/update-download.test.mjs`

Unitaire : `releases` et `compare` de `tools/measure/update-download.mjs`, les deux parties de la
mesure qui n'ont pas besoin du registre.

### `releases : only x.y.z tags, in release order`

La mesure doit comparer de vraies versions dans leur ordre, pas `latest` ni un tag de commit.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `latest`, `0.1.10`, `sha-967f6f2`, `0.1.2`, `0.2.0`, `0.1.4` donnent `0.1.2`, `0.1.4`,
  `0.1.10`, `0.2.0`.
- **Données** — une liste de tags écrite dans le test.
- **Limites** — aucun tag de pré-version (`0.2.0-rc.1`) essayé.
</details>

### `compare : an update downloads the layers the previous release did not have`

La taille de téléchargement annoncée pour une mise à jour ne doit compter que les couches que la
personne n'a pas encore.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — sur des couches de 90, 227 et 1 dont seule la première est déjà là, le résultat est
  `{ total: 318, fresh: 228 }` et les marques `kept` sont `[true, false, false]`.
- **Données** — trois couches écrites dans le test ; la version précédente avait `sha256:base` et `sha256:deps`,
  la nouvelle garde la première et a un `sha256:deps-rebuilt` reconstruit.
- **Limites** — trois couches ; les tailles sont de simples nombres.
</details>

### `compare : a first release downloads everything`

Sans version précédente, tout doit compter comme téléchargé.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — une couche de 5 face à rien donne `{ total: 5, fresh: 5 }`.
- **Données** — une couche écrite dans le test.
- **Limites** — la marque `kept` n'est pas vérifiée ici.
</details>
