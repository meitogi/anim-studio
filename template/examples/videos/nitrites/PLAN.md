# Les nitrites dans la charcuterie

- Sujet : à quoi servent les nitrites dans le jambon, et pourquoi on en parle
- Public : grand public, curieux de ce qu'il mange
- Ton : pédagogique et calme, sans alarmisme
- Format : 16:9 · 1920×1080 · 30 images/s
- Durée : 6 min
- Voix off : à écrire (aucun script fourni)
- Vidéo tournée : non
- Sources : aucune pour l'instant : chiffres [À VÉRIFIER]

## Charte

- Palette : vert sauge #1f6f5c, ambre #f2b134, crème #f7f1e3, encre #1c1c21, rouge brique #b5432f (alertes seulement)
- Polices : Montserrat 700 (titres), Inter 400/600 (textes), Roboto Mono 500 (chiffres)
- Easings : entrées power3.out, sorties power2.in, déplacements power2.inOut
- Durées : entrée 0,5 s, sortie 0,35 s, tenue minimale 1 s + 0,3 s par mot
- Fond : transparent (calque) ; plein écran sur crème #f7f1e3
- Marges : zones de sécurité 90 % (titres) / 93 % (action)

## Séquences

### S01 · 00:00–00:12 · Titre d'ouverture

- Rôle : titre
- Texte à l'écran : « Les nitrites dans la charcuterie »
- Animation : bandeau vert qui glisse, titre qui se révèle mot par mot, tranche de jambon générique dessinée
- Mode : plein écran
- Données : aucune
- Dossier : animations/nitrites-s01-titre

#### Prompt

```text
Crée l'animation de la séquence S01 du plan videos/nitrites/PLAN.md (lis
d'abord sa charte et la skill motion-design) dans animations/nitrites-s01-titre/.
Durée 12 s, 30 images/s, 1920×1080, plein écran sur fond crème #f7f1e3.
À l'écran : « Les nitrites dans la charcuterie ».
Animation : un bandeau vert sauge glisse depuis la gauche, le titre se révèle
mot par mot, une tranche de jambon générique (sans marque) apparaît à droite.
Si un vrai choix se présente (variante de style), pose-moi la question avec
AskUserQuestion plutôt que de deviner.
```

### S02 · 00:40–01:05 · La molécule

- Rôle : explication
- Texte à l'écran : « Nitrite de sodium — E250 »
- Animation : recette « molécule 3D », ion nitrite en boules et bâtonnets qui tourne
- Mode : calque
- Données : formule NaNO₂ (code additif E250)
- Dossier : animations/nitrites-s02-molecule

#### Prompt

```text
Crée l'animation de la séquence S02 du plan videos/nitrites/PLAN.md (lis
d'abord sa charte et la skill motion-design) dans animations/nitrites-s02-molecule/.
Durée 25 s, 30 images/s, 1920×1080, fond transparent (calque).
À l'écran : « Nitrite de sodium — E250 ».
Animation : recette « molécule 3D » : l'ion nitrite NO₂⁻ en boules et
bâtonnets (un N, deux O) et un ion sodium à côté, qui apparaissent un à un
puis tournent lentement ; étiquettes des atomes ; précise dans le chat que
c'est un schéma.
Si un vrai choix se présente (variante de style), pose-moi la question avec
AskUserQuestion plutôt que de deviner.
```

### S03 · 01:30–01:50 · Décodeur d'étiquette

- Rôle : explication
- Texte à l'écran : liste d'ingrédients d'un jambon générique, E250 surligné
- Animation : recette « décodeur d'étiquette »
- Mode : calque
- Données : liste d'ingrédients d'exemple (générique)
- Dossier : animations/nitrites-s03-etiquette

#### Prompt

```text
Crée l'animation de la séquence S03 du plan videos/nitrites/PLAN.md (lis
d'abord sa charte et la skill motion-design) dans animations/nitrites-s03-etiquette/.
Durée 20 s, 30 images/s, 1920×1080, fond transparent (calque).
À l'écran : l'étiquette d'un « Jambon supérieur » générique, avec une liste
d'ingrédients d'exemple marquée « Exemple de liste », où « conservateur :
nitrite de sodium (E250) » est surligné en ambre puis légendé.
Animation : recette « décodeur d'étiquette ».
Aucune vraie marque. Si un vrai choix se présente, pose-moi la question avec
AskUserQuestion plutôt que de deviner.
```

### S04 · 02:30–02:50 · Dose journalière admissible

- Rôle : chiffre clé
- Texte à l'écran : « Dose journalière admissible : [À VÉRIFIER] mg/kg »
- Animation : recette « échelle de risque », curseur qui monte jusqu'à la DJA
- Mode : calque
- Données : DJA des nitrites — [À VÉRIFIER] (aucune source fournie)
- Dossier : animations/nitrites-s04-dja

#### Prompt

```text
Crée l'animation de la séquence S04 du plan videos/nitrites/PLAN.md (lis
d'abord sa charte et la skill motion-design) dans animations/nitrites-s04-dja/.
Durée 20 s, 30 images/s, 1920×1080, fond transparent (calque).
À l'écran : « Dose journalière admissible » et sa valeur en mg/kg de poids
corporel par jour.
Animation : recette « échelle de risque » : une jauge graduée, un curseur
qui monte jusqu'à la DJA, puis une ligne « pour une personne de 70 kg ».
Données : aucune source fournie : affiche « [À VÉRIFIER] » à la place de
chaque chiffre et dis-le moi. Si j'ai déposé une source dans uploads/,
utilise-la et note-la dans CREDITS.md. Si un vrai choix se présente,
pose-moi la question avec AskUserQuestion plutôt que de deviner.
```

### S05 · 05:40–06:00 · Ce qu'il faut retenir

- Rôle : titre
- Texte à l'écran : trois points à retenir (fournis par la voix off)
- Animation : trois lignes qui entrent l'une après l'autre avec une icône chacune
- Mode : plein écran
- Données : textes de la voix off
- Dossier : animations/nitrites-s05-retenir

#### Prompt

```text
Crée l'animation de la séquence S05 du plan videos/nitrites/PLAN.md (lis
d'abord sa charte et la skill motion-design) dans animations/nitrites-s05-retenir/.
Durée 20 s, 30 images/s, 1920×1080, plein écran sur fond crème #f7f1e3.
À l'écran : « Ce qu'il faut retenir » puis trois lignes ; demande-moi leur
texte avec AskUserQuestion si la voix off n'est pas dans le dossier du plan.
Animation : chaque ligne entre l'une après l'autre avec une icône
lucide-static (créditée), tenue finale de 4 s.
```

## Notes

Plan d'exemple livré avec anim-studio, pour essayer l'onglet Vidéos. Aucun
chiffre n'y est sourcé.
