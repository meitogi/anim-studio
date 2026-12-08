# Plan de l'animation

Voici ce que je propose pour la **molécule de nitrite**, avec une *rotation lente* et le fichier `scene.js`.
Une deuxième ligne du même paragraphe, et la source : [fiche ANSES](https://www.anses.fr/fr/content/nitrites).

## Étapes

1. Poser la molécule au centre
2. Ajouter les liaisons
   - simple N–O
   - double N=O
3. Lancer la rotation

- Durée : **8 s**
- Format : 1920 × 1080

### Le code

```js
const molecule = new Group()
molecule.rotation.y += 0.01 // une très longue ligne de commentaire pour vérifier que le bloc défile horizontalement au lieu de couper la ligne
```

> Astuce : garde la caméra fixe,
> seule la molécule tourne.

---

| Atome | Couleur | Rayon |
|:------|:-------:|------:|
| N | bleu | `0.7` |
| O | rouge | 0.6 |

Le HTML reste du texte : <img src=x onerror=alert(1)> et <script>alert(1)</script>.
