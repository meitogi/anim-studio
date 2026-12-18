[English](EXAMPLES-SHOWCASE.md) · Français

# La vitrine

Retour aux [exemples de prompts](EXAMPLES.fr.md).

## Vitrine : jusqu'où aller

Neuf exemples ambitieux, pour voir l'étendue de ce que le studio sait faire :
3D réaliste, produit, corps humain, carte, données, physique, particules,
typographie. Chacun décrit le rendu voulu comme on le ferait à un motion
designer : lumière, matières, caméra, rythme. Plus le prompt dit ce qu'il
veut voir, plus le résultat est riche. Compte plusieurs minutes de travail
de Claude par prompt.

Ces exemples sont déjà dans ton studio : le projet « Exemples » du rail
garde les neuf conversations qui les ont faits (lisibles sans token), et la
Galerie leurs animations. Supprime-les quand tu veux : ils ne reviennent
pas.

V9 montre une autre façon de travailler : plusieurs pistes, un mélange,
puis la version finale, dans la même conversation.

### V1. La molécule, en rendu de studio — 3D, 16:9, MP4

```
Crée une animation 3D de 12 s, 16:9, rendu de studio : l'ion nitrite NO₂⁻ (un azote central bleu, deux oxygènes rouges, molécule coudée à environ 115°) en boules et bâtonnets. Matières brillantes comme du verre coloré, avec reflets ; éclairage de studio avec une lumière principale, une lumière de contour bleutée et des ombres douces sur un sol invisible ; fond en dégradé bleu nuit ; profondeur de champ et léger bloom. La caméra tourne lentement autour de la molécule puis s'approche de l'azote ; les étiquettes N et O apparaissent avec un trait de rappel, jamais dans les sphères. À la fin, le titre « Nitrite (E250) » s'affiche en bas à gauche.
```

- **À regarder** : la lumière (reflets, ombre au sol), la caméra qui bouge
  tout le temps, les étiquettes lisibles. Claude dit que la 3D n'a pas pu
  être vérifiée chez lui : regarde-la dans l'Aperçu.

### V2. La réduflation en packshot — 3D produit, 9:16, MP4

```
Crée un packshot 3D de 10 s en 9:16 : une barquette de jambon générique (sans marque) avec un film plastique transparent et des tranches roses visibles dessous, posée sur un sol clair qui reflète légèrement. Éclairage de studio produit, ombre douce. La barquette tourne un peu pour se montrer, puis rétrécit de 15 % en 2 s pendant qu'une étiquette « 500 g » descend à « 430 g » ; le prix « 4,20 € » reste fixe et s'allume en orange à la fin. Titre en haut : « Même prix, moins de jambon ». Valeurs d'exemple, à rendre modifiables dans les Réglages.
```

- **À regarder** : la transparence du film, le reflet au sol, le compteur
  de poids synchronisé avec le rétrécissement.

### V3. Le pic de glycémie, dans un vaisseau sanguin — 3D, 16:9, MP4

```
Crée une animation 3D de 15 s, 16:9 : la caméra avance lentement dans un vaisseau sanguin (un tunnel rouge sombre, translucide, avec du brouillard pour la profondeur). Des globules rouges (disques creusés au centre) dérivent autour de la caméra. Après 3 s, un pictogramme de canette de soda apparaît en haut à gauche ; des molécules de glucose (petits hexagones lumineux dorés) arrivent alors dans le flux, de plus en plus nombreuses, puis diminuent à la fin. Une jauge discrète « glycémie » monte puis redescend, sans chiffre. Légende finale : « Un soda : un afflux rapide de sucre dans le sang ». Mouvement fluide et continu, aucune coupe.
```

- **À regarder** : la sensation d'avancer (profondeur, brouillard), le
  nombre de molécules qui suit la jauge, aucun chiffre inventé.

### V4. Le trajet des crevettes, sur un globe — carte 3D, 16:9, MP4

```
Crée une animation de 15 s, 16:9 : un globe terrestre stylisé en 3D (océans bleu nuit, continents gris clair légèrement en relief, atmosphère qui brille sur le bord). Un arc lumineux part du Viêt Nam (élevage), va aux Pays-Bas (décorticage), puis en France (vente) ; le globe tourne pour suivre l'arc, chaque étape s'allume avec son nom et ce qui s'y passe. Un compteur de kilomètres en bas à droite additionne les distances à vol d'oiseau, calculées à partir des coordonnées des villes (Hô Chi Minh-Ville, Rotterdam, Paris). Note la méthode de calcul dans CREDITS.md.
```

- **À regarder** : la rotation du globe qui garde l'arc au centre, les
  distances (calculées, pas inventées), la lueur de l'atmosphère.

### V5. Le sucre qui tombe vraiment — données et physique, 16:9, MP4

Dépose d'abord `examples/sucre-100g.csv` dans le chat.

```
À partir du CSV joint, crée une animation de 15 s, 16:9 : cinq bocaux en verre côte à côte, un par produit, avec son nom dessous. Des morceaux de sucre tombent du haut, rebondissent et s'empilent dans chaque bocal avec une vraie physique, un morceau pour 5 g de sucres pour 100 g (arrondi au morceau le plus proche) ; les bocaux se remplissent l'un après l'autre. Un compteur au-dessus de chaque bocal donne les grammes, exactement ceux du CSV. Ombres douces, lumière chaude, fond crème. Ligne de source en bas : le nom du fichier.
```

- **À regarder** : la physique (rebonds, empilement crédible), le nombre de
  morceaux qui suit la règle, des valeurs identiques au CSV, et
  l'animation identique d'une lecture à l'autre (la physique est calculée
  une fois, pas au hasard).

### V6. Les microplastiques — particules, 9:16, MP4

```
Crée une animation de 12 s en 9:16 : une bouteille d'eau en plastique, dessinée en style épuré et translucide, sur fond bleu très sombre. Des milliers de particules minuscules se détachent de la paroi et dérivent dans l'eau en suivant un courant fluide, scintillent légèrement ; une loupe circulaire suit l'une d'elles et la grossit. Texte : « Des microplastiques dans l'eau en bouteille » puis « [À VÉRIFIER] particules par litre » (aucun chiffre sans source). Mouvement lent et hypnotique.
```

- **À regarder** : le mouvement des particules (fluide, pas aléatoire
  saccadé), la loupe, le repère « [À VÉRIFIER] » à la place d'un chiffre.

### V7. La liste d'ingrédients qui explose — typographie cinétique, 16:9, MP4

```
Crée une typographie cinétique de 8 s, 16:9 : les ingrédients d'un plat cuisiné ultra-transformé (« sirop de glucose-fructose », « amidon modifié », « E250 », « E452 », « arômes », « huile de palme », « dextrose », « E621 ») arrivent en rafale, de tailles et d'angles différents, sur un rythme rapide et sec. Puis tout se range en deux colonnes propres : « Ingrédients » en blanc et « Additifs » en orange, avec un trait qui les sépare. Fond noir, une police grasse condensée, micro-tremblement pendant la rafale.
```

- **À regarder** : le rythme (rapide puis posé), la lisibilité finale des
  deux colonnes, la couleur qui distingue les additifs.

### V8. Le cœur et le sel — corps humain, 9:16, MP4

```
Crée un schéma animé de 15 s en 9:16, style planche d'anatomie moderne (traits fins clairs sur fond bleu nuit) : un cœur qui bat au centre, et une artère vue en coupe à côté. Une salière apparaît ; des grains de sel entrent dans le sang, l'artère se contracte légèrement et une onde de pression la traverse à chaque battement, plus forte. Étiquettes avec traits de rappel : « cœur », « artère », « pression ». Texte final : « Trop de sel : le cœur force davantage ». Aucun chiffre.
```

- **À regarder** : les battements synchronisés avec l'onde, la finesse du
  trait, des étiquettes qui ne chevauchent rien.

### V9. Trois pistes, un mélange, la version finale — une ouverture de vidéo, 16:9, MP4

Trois messages dans la même session, envoyés l'un après l'autre, chacun
après avoir regardé le résultat du précédent dans la Galerie.

```
Je prépare l'ouverture d'une vidéo YouTube sur les aliments ultra-transformés, titre « Ultra-transformé : ce qu'on mange vraiment ». Avant de choisir, propose-moi trois pistes vraiment différentes, chacune comme une animation séparée de 5 s en 16:9, avec ce même titre, toutes au niveau d'un générique pro :
- piste typographique : titre en police grasse condensée sur fond sombre, lettres qui arrivent par blocs avec un rythme sec, un mot souligné qui change de couleur, léger grain de film ;
- piste 3D : un paquet de biscuits générique (sans marque) en rendu studio — matière plastique brillante avec reflets, lumière principale et lumière de contour colorée, ombre douce au sol —, la caméra tourne lentement autour puis recule pour laisser la place au titre ;
- piste illustrée 2D : style flat moderne aux couleurs chaudes, une assiette vue de dessus dont les aliments se transforment en logos d'additifs génériques, puis le titre s'inscrit au centre.
Donne à chacune un nom court et dis-moi en une ligne son idée, pour que je puisse les comparer dans la Galerie.
```

```
Les trois sont réussies. Fais une 4e piste qui les mélange, 6 s, 16:9 : le paquet 3D de « Packshot » à gauche, en héros, avec sa lumière ; le titre à droite dans la police condensée de « Choc typo », qui arrive par blocs sur le même rythme sec, « TRANSFORMÉ » en jaune souligné ; et les pastilles d'additifs de « Assiette » qui jaillissent du paquet et viennent se poser autour du titre. Fond sombre de « Choc typo » avec son grain. Nomme-la « Mélange ».
```

```
C'est celle-là. Fais-en la version finale, dans une nouvelle animation « Ouverture — version finale » (garde les quatre pistes telles quelles) : 8 s ; le titre plus grand, à hauteur du paquet ; les pastilles ne se chevauchent jamais, ni en vol ni posées ; une lente poussée de caméra sur le paquet pendant toute la durée ; la dernière image tient 1,5 s pour la coupe au montage. Dans les Réglages : le titre, le sous-titre, la couleur d'accent et la durée.
```

- **À regarder** : trois pistes vraiment différentes dans la Galerie, un
  mélange qui reprend ce qui est nommé de chacune, et la version finale à
  côté des quatre pistes gardées, réglable.
