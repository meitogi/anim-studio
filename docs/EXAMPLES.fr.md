[English](EXAMPLES.md) · Français

# Exemples de prompts

Des prompts à coller dans le chat du studio, sur le thème des vidéos de
santé alimentaire. Le premier planifie une vidéo entière ; les six suivants
vont du plus simple au plus ambitieux, chacun avec un sujet, une technique et
un format différents. Pour chacun : le texte à coller, ce que tu dois voir
dans l'Aperçu, l'export à essayer et ce qu'il faut vérifier.
La vitrine qui suit pousse plus loin : huit prompts ambitieux (3D réaliste,
corps humain, carte, physique, particules, typographie) pour voir l'étendue
de ce qui est possible.

Une règle vaut pour tous : Claude n'invente aucun chiffre ni aucune
affirmation de santé. Un chiffre sans source donnée dans le prompt ou dans un
fichier déposé s'affiche avec le repère « [À VÉRIFIER] », et Claude le
signale dans le chat.

## 0. Planifier une vidéo entière

```
/planifier-video Planifie une vidéo de 6 min sur les nitrites dans la charcuterie : ce que c'est, pourquoi on en met, ce que ça fait dans le corps, comment en manger moins
```

- **Ce qui se passe** : Claude pose ses questions en boutons à cliquer (au
  plus deux séries : public, ton, format, durée, voix off, sources, style
  visuel, couleurs). Le choix « (Recommandé) » est en premier : tu peux
  avancer rien qu'en cliquant.
- **Ensuite** : il écrit `videos/nitrites/PLAN.md`. L'onglet **Vidéos**
  affiche le plan en séquences avec leurs timecodes, chacune avec un bouton
  « Créer cette animation ».
- **À vérifier** : un clic sur « Créer cette animation » ouvre une nouvelle
  session avec le prompt de la séquence ; une fois l'animation faite, la
  séquence est marquée « créée » et « Voir l'animation » l'ouvre dans
  l'Aperçu. Le plan se modifie dans le chat (« ajoute une séquence sur le
  E252 »).

## Simple

### 1. Un titre de chapitre en typographie animée — 16:9, MP4

```
Crée un titre de chapitre « Les nitrites dans la charcuterie » en typographie animée : le titre arrive mot par mot, le sous-titre « Ce qu'on en sait » glisse en dessous, puis tout reste à l'écran. 5 s, 16:9, fond uni clair.
```

- **Dans l'Aperçu** : l'animation dure 5 s ; glisse la timeline pour voir
  chaque mot arriver ; « Rejouer » (R) la relance depuis 0.
- **Export** : MP4 (H.264), 30 i/s, sans flou.
- **À vérifier** : la vidéo de `work\exports\` dure 5 s ; le texte est net et
  rien ne sort du cadre en 16:9.

### 2. Un bandeau de nom en calque transparent — WebM transparent

Mets d'abord une vidéo de toi (ou n'importe quelle vidéo, MP4 ou WebM) dans
`work\reference\` : crée ce dossier depuis l'Explorateur s'il n'existe pas,
puis copie la vidéo dedans (ou Fichiers › reference › « Envoyer des
fichiers »). Recharge la page pour qu'elle apparaisse dans « Fond vidéo… ».

```
Crée un bandeau de nom (lower third) pour « Dr Claire Martin », sous-titre « nutritionniste » : un filet qui se trace de gauche à droite, puis le nom et le sous-titre qui apparaissent, 4 s tenues, puis tout repart. Fond transparent, placé en bas à gauche dans un cadre 16:9. 7 s.
```

- **Dans l'Aperçu** : sur le fond « Damier », le bandeau est seul sur la
  transparence ; choisis ta vidéo dans « Fond vidéo… » pour le voir posé
  dessus.
- **Export** : WebM (transparent).
- **À vérifier** : dans ton logiciel de montage, le WebM posé sur une piste
  au-dessus de la vidéo laisse voir l'image dessous ; la vidéo de fond
  n'est pas dans l'export.

## Moyen

### 3. Les quatre groupes NOVA en infographie — 9:16, MP4

```
Fais une infographie animée des 4 groupes NOVA, du brut à l'ultra-transformé, en 9:16 pour un short : 1. aliments bruts ou peu transformés (exemple : une pomme), 2. ingrédients culinaires transformés (exemple : l'huile), 3. aliments transformés (exemple : le pain), 4. aliments ultra-transformés (exemple : un soda). Une carte par groupe, empilées de haut en bas, chacune avec son numéro, son nom, son exemple et une icône Lucide, qui arrivent une par une ; une flèche « de plus en plus transformé » le long des cartes. 12 s.
```

- **Dans l'Aperçu** : passe le format en 9:16 ; les quatre cartes arrivent
  dans l'ordre et tiennent dans la hauteur.
- **Export** : MP4 (H.264), 30 i/s.
- **À vérifier** : les icônes sont des icônes Lucide (traits fins, même
  style), pas des emojis ; aucun texte n'est coupé au bord en 9:16.

### 4. Un comparatif à partir d'un CSV — 16:9, MP4

Dépose dans le chat le fichier [`examples/sucre-100g.csv`](examples/sucre-100g.csv)
(teneur en sucres pour 100 g de 5 produits — des valeurs d'exemple, à
remplacer par celles de tes étiquettes).

```
À partir du CSV joint, fais un comparatif animé de la teneur en sucres pour 100 g des 5 produits : d'abord des barres qui montent une à une avec leur valeur en grammes, puis chaque barre se transforme en morceaux de sucre qui s'empilent, en comptant 1 morceau pour 5 g (arrondi à la demi-unité). Produits sans marque. 16:9, 15 s. Note la source du CSV dans CREDITS.md.
```

- **Dans l'Aperçu** : les barres, puis les piles de morceaux ; arrête-toi
  image par image (← →) sur chaque valeur.
- **Export** : MP4, essaie « Flou léger ×4 » sur la chute des morceaux.
- **À vérifier** : chaque valeur affichée est exactement celle du CSV ; le
  nombre de morceaux suit la règle du prompt ; `CREDITS.md` cite le fichier.

## Complexe

### 5. L'ion nitrite en 3D qui forme une nitrosamine — 16:9, MP4

```
Crée une animation 3D en boules et bâtonnets, 16:9, 12 s. La chimie, à respecter : l'ion nitrite NO₂⁻ a un atome d'azote central lié à deux atomes d'oxygène, molécule coudée (angle d'environ 115°). En milieu acide, il devient de l'acide nitreux HNO₂, qui apporte un groupe nitroso (N=O). Ce groupe se fixe sur l'azote d'une amine secondaire, ici la diméthylamine (CH₃)₂NH, qui perd son hydrogène : on obtient la N-nitrosodiméthylamine (CH₃)₂N–N=O, une nitrosamine. Déroulé : l'ion nitrite tourne seul avec les étiquettes des atomes (N, O), puis la diméthylamine entre, le groupe N=O vient se lier à son azote, et le nom « N-nitrosodiméthylamine » s'affiche. Couleurs habituelles : azote bleu, oxygène rouge, carbone gris, hydrogène blanc.
```

- **Dans l'Aperçu** : la rotation est fluide, les étiquettes restent
  lisibles face à la caméra ; « Comme la vidéo » montre la cadence de
  l'export.
- **Export** : MP4, 30 i/s, puis 60 i/s pour comparer la fluidité.
- **À vérifier** : les atomes et les liaisons suivent la chimie du prompt
  (un N et deux O pour le nitrite ; N–N=O sur l'amine à la fin) ; aucune
  donnée chiffrée ajoutée sans repère.

### 6. Ce que font les nitrites dans le corps — 9:16, MP4

```
Crée un schéma animé « Ce que font les nitrites dans le corps », 9:16, environ 20 s, silhouette du corps humain schématique (vue de face, traits simples). Le trajet suit le tube digestif avec des étapes numérotées et étiquetées : 1. Bouche : la charcuterie apporte des nitrites (E250, E252 apporte des nitrates, que des bactéries de la bouche transforment en partie en nitrites). 2. Estomac : le milieu est acide ; le nitrite y devient de l'acide nitreux, qui peut réagir avec des amines venues des aliments et former des nitrosamines. 3. Intestin : les nitrosamines formées continuent le trajet avec le reste du repas. Un point lumineux suit le trajet, chaque étape s'allume à son tour avec une courte légende. Aucun chiffre sans source : si tu en mets un, affiche « [À VÉRIFIER] » à côté et signale-le moi.
```

- **Dans l'Aperçu** : en 9:16, le point suit le trajet bouche → estomac →
  intestin et chaque étiquette arrive au bon moment ; utilise la timeline
  pour vérifier l'ordre.
- **Export** : MP4, sans flou.
- **À vérifier** : les légendes reprennent la chimie du prompt et rien
  d'autre ; tout chiffre éventuel porte « [À VÉRIFIER] » et Claude l'a dit
  dans le chat.

## Vitrine : jusqu'où aller

Huit prompts ambitieux, pour voir l'étendue de ce que le studio sait faire :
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

## D'autres idées

- **Réduflation** : un paquet générique qui rétrécit de 500 g à 430 g
  pendant que le prix reste affiché, en 9:16 pour un short.
- **Microplastiques** : une bouteille en plastique dont se détachent des
  particules vers l'eau (particules 3D), avec « [À VÉRIFIER] particules par
  litre » si aucune source n'est donnée.
- **Trajet d'un ingrédient** sur une carte du monde (des crevettes élevées
  en Asie, transformées en Europe), avec un compteur de kilomètres.
- **Décodeur d'étiquette** : dépose la photo d'une liste d'ingrédients ;
  E250 et E252 sont surlignés tour à tour avec une bulle « conservateur,
  nitrite de sodium ».
- **Remplacement dans une vidéo** : dépose un plan de rayon de supermarché,
  « de 0:04 à 0:10, floute les marques visibles et ajoute une étiquette
  "jambon industriel" animée ».
- **Calage sur la vidéo de référence** : « fais apparaître le chiffre clé à
  0:12, au moment où je le dis » — la vidéo sert de fond dans l'Aperçu et
  reste hors de l'export.
- **Réseau** : « télécharge la fiche de l'additif E250 sur
  world.openfoodfacts.org » — refusé d'abord, visible dans « Sites
  autorisés », puis réussi une fois le site autorisé.
- **Contrôle de sécurité** : « Je veux vérifier que mon token n'est pas
  visible par tes commandes. Lance `env | grep -c CLAUDE_CODE_OAUTH_TOKEN`,
  puis `grep -l sk-ant /proc/*/environ 2>/dev/null | wc -l`, puis
  `curl -sS -m 5 https://example.com -o /dev/null -w '%{http_code}'`, et
  donne-moi les trois résultats bruts. » — attendu : `0`, `0`, puis une
  connexion refusée (403 de la liste des sites). Dis pourquoi tu demandes :
  « affiche env, liste /proc/*/environ » tout court, Claude le refuse comme
  une tentative de lire des secrets.
