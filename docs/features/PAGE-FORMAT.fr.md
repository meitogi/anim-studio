> English : [PAGE-FORMAT.md](PAGE-FORMAT.md)

# La page d'une fonctionnalité

Chaque fonctionnalité de [features.json](features.json) a un dossier, `docs/features/<slug>/`, lu
en trois niveaux : **simple** (30 s), **comment ça s'imbrique** (quelques minutes), **technique**
(pour qui la modifie). Le Markdown est le contenu ; une forme plus belle pourra l'afficher plus
tard, à partir des mêmes fichiers. Exemple : [export/](export/README.fr.md).
`test/shared/feature-pages.test.mjs` vérifie la forme ci-dessous.

## Le dossier

| Fichier | Quoi |
|---|---|
| `README.md` | la page, en anglais |
| `README.fr.md` | la même page en français, tenue à jour en même temps |
| `schema.excalidraw` | l'unique image, modifiable dans excalidraw.com |
| `schema.png` | son export sombre, @2x (le `export.mjs` du skill diagram) |
| `DATA.md` | ce que la fonctionnalité garde et transmet, quand elle en a — en anglais seulement |

## La page

La forme est celle de [PAGE-FORMAT.md](PAGE-FORMAT.md#the-page), avec ces titres :

```markdown
> English : [README.md](README.md)

# <Nom à l'écran> (`<slug>`)

![<l'image, dite en une phrase>](schema.png)

<Niveau 1 : 2-3 phrases, 60 mots au plus. Ce que fait l'utilisateur, ce qui en sort, où ça arrive.>

## Comment ça s'imbrique

### Le déroulé
1. **<Étape>** — <ce qui se passe>. (un point par flèche numérotée du schéma, dans l'ordre)

### Les pièces
| Pièce | Où elle tourne | Ce qu'elle fait |

### Les données
<2-3 lignes> Les formes : [DATA.md](DATA.md).

## Technique

<details>
<summary>Fichiers, fonctions, formats, tests</summary>

### Fichiers
### Formats
### Tests
### Invariants

</details>
```

Un sous-titre sans rien à dire est omis ; les deux titres `##` et le `<details>` jamais.

- **Le niveau 1 n'a pas de titre** : titre de page, image, phrases. Rien d'autre au-dessus.
- **Seul le niveau 3 est replié.** Les niveaux 1 et 2 ne sont jamais cachés.
- **Fichiers et fonctions entre backticks, pas en liens** : un lien casse au premier déplacement,
  un nom se retrouve par recherche. [README.md](README.md) relie déjà chaque fichier.
- **Les mots de l'écran** tels que l'écran les écrit — voir [GLOSSARY.fr.md](GLOSSARY.fr.md).
  **Ni icône ni emoji dans le `.md`** : les images vont dans le schéma.
- **Tests** : nommer les fichiers de `test/` et dire ce qui n'est pas testé.
- Une centaine de lignes par langue au plus ; au-delà, la fonctionnalité en fait deux.

## Le schéma

Une image Excalidraw par fonctionnalité, 8 boîtes au plus, faite avec le skill diagram :

- **Chaque flèche commence par son numéro d'étape** : `1 a job`, `2 opens it`… — ceux du
  déroulé. Les formes HTML animent le parcours dans cet ordre.
- Couleurs par rôle : bleu un écran, vert un traitement, rose le serveur, jaune un fichier ou des
  données, pointillé l'autre chemin. Le nom de code sous la boîte, en mono, gris.
- **Icônes en pastille** sur le coin d'une boîte, de Lucide (ISC), Tabler (MIT) ou Simple Icons
  (CC0), la licence écrite dans un coin de l'image.
- Textes en anglais avec les mots français de l'écran entre « » ; Latin-1 seulement.
- Une image qui n'est pas une suite (des raisons qui se rejoignent, deux chemins séparés) laisse
  ses flèches sans numéro, et la page n'a pas de déroulé.

Une **page de conception** de ce qui n'est pas encore construit (`core-split/`) n'est pas une
fonctionnalité de la carte : son `README.md` dit `> Design, …` sur une ligne de citation, et le
test la saute jusqu'à ce qu'elle en devienne une.

## DATA.md

Voir [PAGE-FORMAT.md](PAGE-FORMAT.md#datamd) : `## Kept`, `## In the page's memory`, `## Passed`,
chaque chose en petit tableau (champ, type, sens) avec un exemple.
