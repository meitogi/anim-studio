> English : [command.md](command.md)

# `test/packs/command.test.mjs`

La commande de Claude, `anim-pack` : ce qu'elle demande à npm, ce qu'elle laisse dans la réserve, ce
qu'elle refuse.
Chapitre : [README.fr.md](README.fr.md)

## `test/packs/command.test.mjs`

Unitaire : `run` de `runtime/anim-pack.mjs` avec un npm de doublure — un petit exécutable qui note
ses arguments et écrit chaque dépendance comme un paquet de 1 000 octets — et un catalogue de deux
packs : `dice` (`dice-a` 1.2.3, `@x/dice-b` 0.1.0) et `bundled` (`gsap` 3.15.1). Le vrai npm : à la
main, avec `test/packs/mock-install.mjs`.

### `add : npm with --ignore-scripts in a dot folder, renamed into place with its record`

Les scripts d'installation d'un pack ne doivent jamais tourner, et une installation à moitié faite
ne doit jamais ressembler à un pack.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `add dice` sort avec 0 et `Installed dice : dice-a@1.2.3, @x/dice-b@0.1.0 (0.0 MB)` ;
  npm a reçu `install --ignore-scripts --no-audit --no-fund`, son cache dans `<tmpdir>/anim-pack-npm-cache` (la racine du conteneur, donc `~/.npm`, est en lecture seule) ; la réserve ne tient que `dice` ;
  l'enregistrement a les paquets du catalogue, `installedAt` = `lastUse` =
  `2026-12-18T10:00:00.000Z`, une taille de plus de 2 000 et 5 fichiers ; un second `add` dit
  `already installed` et npm n'a tourné qu'une fois.
- **Données** — le npm de doublure, une réserve temporaire, une horloge fixe.
- **Limites** — le dossier caché n'est vu que par son absence après coup.
</details>

### `add : a pack the toolkit ships installs nothing ; an unknown pack and a bad verb are refused`

Claude doit apprendre à importer directement une bibliothèque déjà fournie, et ne rien installer
hors de la liste.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `add bundled` sort avec 0 et `in the toolkit (/node_modules) : nothing to install.
  Import gsap by bare name` ; `add nope` sort avec 2 et `No pack "nope". Packs : dice, bundled.` ;
  `add __proto__` et `remove dice` sortent avec 2 ; npm n'a jamais tourné.
- **Données** — le npm de doublure.
- **Limites** — un seul mauvais verbe, un seul nom de prototype.
</details>

### `add : npm failing leaves nothing behind ; a missing store is said plainly`

Une installation ratée doit laisser la réserve propre, et un conteneur lancé sans son volume de
packs doit le dire.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — un npm qui échoue donne la sortie 1, `Could not install dice`, une réserve vide ; une
  réserve qui n'existe pas donne la sortie 1 et `started without its packs volume`.
- **Données** — le npm de doublure réglé pour échouer.
- **Limites** — la doublure échoue avant d'écrire quoi que ce soit : une installation à moitié écrite
  n'est pas essayée.
</details>

### `list : each pack with its state`

`anim-pack list` est la façon dont Claude apprend ce qu'il peut utiliser : chaque pack doit montrer
son état.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — après `add dice`, la liste a `dice  installed, 0.0 MB  Physics.` et `bundled  in the
  toolkit  Already there.`.
- **Données** — la réserve après une installation.
- **Limites** — un pack du catalogue ni installé ni fourni n'existe pas dans ce catalogue.
</details>
