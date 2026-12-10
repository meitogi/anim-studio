[English](EXAMPLES.md) · Français

# Exemples de prompts

Des prompts à coller dans le chat du studio, sur le thème des vidéos de
santé alimentaire. Le premier planifie une vidéo entière ; les six suivants
vont du plus simple au plus ambitieux, chacun avec un sujet, une technique et
un format différents. Pour chacun : le texte à coller, ce que tu dois voir
dans l'Aperçu, l'export à essayer et ce qu'il faut vérifier.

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
