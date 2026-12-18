English · [Français](EXAMPLES-SHOWCASE.fr.md)

# The showcase

Back to [the example prompts](EXAMPLES.md).

## Showcase : how far it goes

Nine ambitious examples to see the range of what the studio can do : realistic 3D, product, human body, map, data, physics, particles, type. Each describes the look as you would to a motion designer : light, materials, camera, rhythm. The more the prompt says what it wants to see, the richer the result. Count several minutes of Claude's work per prompt.

These examples are already in your studio : the project « Exemples » in the rail keeps the nine conversations that made them (readable without a token), and the Galerie their animations. Delete them whenever you like : they do not come back.

The last one, V9, shows another way of working : several directions, a mix, then the final version, in one conversation.

### V1. The molecule, in studio light — 3D, 16:9, MP4

```
Crée une animation 3D de 12 s, 16:9, rendu de studio : l'ion nitrite NO₂⁻ (un azote central bleu, deux oxygènes rouges, molécule coudée à environ 115°) en boules et bâtonnets. Matières brillantes comme du verre coloré, avec reflets ; éclairage de studio avec une lumière principale, une lumière de contour bleutée et des ombres douces sur un sol invisible ; fond en dégradé bleu nuit ; profondeur de champ et léger bloom. La caméra tourne lentement autour de la molécule puis s'approche de l'azote ; les étiquettes N et O apparaissent avec un trait de rappel, jamais dans les sphères. À la fin, le titre « Nitrite (E250) » s'affiche en bas à gauche.
```

*In short* : The nitrite ion in balls and sticks, glossy coloured-glass materials, studio key + blue rim light, soft shadow on an invisible floor, night-blue gradient, depth of field, slight bloom ; a slow orbit then a push-in on nitrogen ; N / O labels with leader lines ; « Nitrite (E250) » at the end.

- **Look at** : the light (reflections, ground shadow), a camera that always moves, readable labels. Claude says the 3D could not be checked on its side : look at it in Aperçu.

### V2. Shrinkflation as a packshot — 3D product, 9:16, MP4

```
Crée un packshot 3D de 10 s en 9:16 : une barquette de jambon générique (sans marque) avec un film plastique transparent et des tranches roses visibles dessous, posée sur un sol clair qui reflète légèrement. Éclairage de studio produit, ombre douce. La barquette tourne un peu pour se montrer, puis rétrécit de 15 % en 2 s pendant qu'une étiquette « 500 g » descend à « 430 g » ; le prix « 4,20 € » reste fixe et s'allume en orange à la fin. Titre en haut : « Même prix, moins de jambon ». Valeurs d'exemple, à rendre modifiables dans les Réglages.
```

*In short* : A generic ham tray with a clear film and pink slices, on a slightly reflective floor, product lighting ; it turns, then shrinks 15 % while « 500 g » counts down to « 430 g » ; « 4,20 € » stays and lights up orange ; title « Même prix, moins de jambon » ; example values as settings.

- **Look at** : the film's transparency, the floor reflection, the weight counter in sync with the shrink.

### V3. A blood-sugar spike, inside a blood vessel — 3D, 16:9, MP4

```
Crée une animation 3D de 15 s, 16:9 : la caméra avance lentement dans un vaisseau sanguin (un tunnel rouge sombre, translucide, avec du brouillard pour la profondeur). Des globules rouges (disques creusés au centre) dérivent autour de la caméra. Après 3 s, un pictogramme de canette de soda apparaît en haut à gauche ; des molécules de glucose (petits hexagones lumineux dorés) arrivent alors dans le flux, de plus en plus nombreuses, puis diminuent à la fin. Une jauge discrète « glycémie » monte puis redescend, sans chiffre. Légende finale : « Un soda : un afflux rapide de sucre dans le sang ». Mouvement fluide et continu, aucune coupe.
```

*In short* : The camera moves slowly down a dark-red translucent vessel with fog ; red blood cells drift ; after 3 s a soda can pictogram appears and golden glowing glucose hexagons flood in, then fade ; a « glycémie » gauge rises and falls, no figure ; closing caption.

- **Look at** : the feeling of moving forward, molecule count following the gauge, no invented figure.

### V4. The shrimp's journey, on a globe — 3D map, 16:9, MP4

```
Crée une animation de 15 s, 16:9 : un globe terrestre stylisé en 3D (océans bleu nuit, continents gris clair légèrement en relief, atmosphère qui brille sur le bord). Un arc lumineux part du Viêt Nam (élevage), va aux Pays-Bas (décorticage), puis en France (vente) ; le globe tourne pour suivre l'arc, chaque étape s'allume avec son nom et ce qui s'y passe. Un compteur de kilomètres en bas à droite additionne les distances à vol d'oiseau, calculées à partir des coordonnées des villes (Hô Chi Minh-Ville, Rotterdam, Paris). Note la méthode de calcul dans CREDITS.md.
```

*In short* : A stylised 3D globe (night-blue oceans, light raised continents, glowing atmosphere) ; a glowing arc Vietnam → Netherlands → France, the globe turning to follow it, each stop lit with its name ; a kilometre counter adding great-circle distances computed from the cities' coordinates, the method in CREDITS.md.

- **Look at** : the globe keeping the arc centred, computed (not invented) distances, the atmosphere glow.

### V5. Sugar that really falls — data and physics, 16:9, MP4

```
À partir du CSV joint, crée une animation de 15 s, 16:9 : cinq bocaux en verre côte à côte, un par produit, avec son nom dessous. Des morceaux de sucre tombent du haut, rebondissent et s'empilent dans chaque bocal avec une vraie physique, un morceau pour 5 g de sucres pour 100 g (arrondi au morceau le plus proche) ; les bocaux se remplissent l'un après l'autre. Un compteur au-dessus de chaque bocal donne les grammes, exactement ceux du CSV. Ombres douces, lumière chaude, fond crème. Ligne de source en bas : le nom du fichier.
```

*In short* : Drop `examples/sucre-100g.csv` first. Five glass jars, one per product ; sugar cubes fall, bounce and stack with real physics, one cube per 5 g ; a counter per jar with the CSV's exact grams ; warm light, cream background, source line.

- **Look at** : believable physics, the cube rule, values identical to the CSV, and the same animation on every play (the physics is computed once, not at random).

### V6. Microplastics — particles, 9:16, MP4

```
Crée une animation de 12 s en 9:16 : une bouteille d'eau en plastique, dessinée en style épuré et translucide, sur fond bleu très sombre. Des milliers de particules minuscules se détachent de la paroi et dérivent dans l'eau en suivant un courant fluide, scintillent légèrement ; une loupe circulaire suit l'une d'elles et la grossit. Texte : « Des microplastiques dans l'eau en bouteille » puis « [À VÉRIFIER] particules par litre » (aucun chiffre sans source). Mouvement lent et hypnotique.
```

*In short* : A clean translucent plastic water bottle on very dark blue ; thousands of tiny particles leave the wall and drift on a fluid current, twinkling ; a circular magnifier follows one ; « [À VÉRIFIER] particules par litre » instead of a figure.

- **Look at** : fluid (not jittery) particle motion, the magnifier, the marker in place of a number.

### V7. An exploding ingredient list — kinetic type, 16:9, MP4

```
Crée une typographie cinétique de 8 s, 16:9 : les ingrédients d'un plat cuisiné ultra-transformé (« sirop de glucose-fructose », « amidon modifié », « E250 », « E452 », « arômes », « huile de palme », « dextrose », « E621 ») arrivent en rafale, de tailles et d'angles différents, sur un rythme rapide et sec. Puis tout se range en deux colonnes propres : « Ingrédients » en blanc et « Additifs » en orange, avec un trait qui les sépare. Fond noir, une police grasse condensée, micro-tremblement pendant la rafale.
```

*In short* : Ingredients of an ultra-processed ready meal burst in at different sizes and angles on a fast, dry rhythm, then settle into two clean columns, « Ingrédients » in white and « Additifs » in orange ; black background, bold condensed type, micro-jitter during the burst.

- **Look at** : the rhythm (fast, then still), final readability, the colour that tells additives apart.

### V8. The heart and salt — human body, 9:16, MP4

```
Crée un schéma animé de 15 s en 9:16, style planche d'anatomie moderne (traits fins clairs sur fond bleu nuit) : un cœur qui bat au centre, et une artère vue en coupe à côté. Une salière apparaît ; des grains de sel entrent dans le sang, l'artère se contracte légèrement et une onde de pression la traverse à chaque battement, plus forte. Étiquettes avec traits de rappel : « cœur », « artère », « pression ». Texte final : « Trop de sel : le cœur force davantage ». Aucun chiffre.
```

*In short* : A modern anatomy-plate style (thin light lines on night blue) : a beating heart and an artery in cross-section ; a salt shaker, salt grains enter the blood, the artery tightens slightly and a stronger pressure wave crosses it on each beat ; labels with leader lines ; « Trop de sel : le cœur force davantage » ; no figure.

- **Look at** : beats in sync with the wave, the fine line work, labels that overlap nothing.

### V9. Three directions, a mix, the final version — a video opening, 16:9, MP4

Three messages in the same session, sent one after the other, each after looking at the previous result in the Galerie.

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

- **Look at** : three really different directions in the Galerie, a mix that takes what is named from each, and the final version beside the four directions kept, with settings.
