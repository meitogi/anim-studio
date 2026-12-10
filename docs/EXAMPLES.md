English · [Français](EXAMPLES.fr.md)

# Example prompts

Prompts to paste in the studio's chat, on the theme of food-health videos.
The first one plans a whole video ; the next six go from simple to ambitious,
each with a different subject, technique and format. For each : the text to
paste, what you should see in Aperçu, the export to try and what to check.

The studio's users write French, so the prompts stay in French (paste them
as they are) ; a translation follows each one.

One rule holds for all of them : Claude invents no figure and no health
claim. A figure with no source given in the prompt or in a dropped file is
shown with the marker « [À VÉRIFIER] » (to be checked), and Claude says so in
the chat.

## 0. Plan a whole video

```
/planifier-video Planifie une vidéo de 6 min sur les nitrites dans la charcuterie : ce que c'est, pourquoi on en met, ce que ça fait dans le corps, comment en manger moins
```

*Translation : plan a 6-minute video on nitrites in cured meats : what they
are, why they are added, what they do in the body, how to eat less of them.*

- **What happens** : Claude asks its questions as buttons to click (two
  rounds at most : audience, tone, format, length, voice-over, sources,
  visual style, colours). The « (Recommandé) » choice comes first : you can
  move on by clicking only.
- **Then** : it writes `videos/nitrites/PLAN.md`. The **Vidéos** tab shows
  the plan as sequences with their timecodes, each with a « Créer cette
  animation » button.
- **Check** : a click on « Créer cette animation » opens a new session with
  the sequence's prompt ; once the animation is made, the sequence is marked
  « créée » and « Voir l'animation » opens it in Aperçu. The plan is changed
  in the chat (« ajoute une séquence sur le E252 » — add a sequence on
  E252).

## Simple

### 1. A chapter title in animated type — 16:9, MP4

```
Crée un titre de chapitre « Les nitrites dans la charcuterie » en typographie animée : le titre arrive mot par mot, le sous-titre « Ce qu'on en sait » glisse en dessous, puis tout reste à l'écran. 5 s, 16:9, fond uni clair.
```

*Translation : a chapter title « Les nitrites dans la charcuterie » in
animated type ; the title comes in word by word, the subtitle « Ce qu'on en
sait » slides in below, then everything stays. 5 s, 16:9, plain light
background.*

- **In Aperçu** : the animation lasts 5 s ; drag the timeline to see each
  word come in ; « Rejouer » (R) starts it again from 0.
- **Export** : MP4 (H.264), 30 fps, no blur.
- **Check** : the video in `work\exports\` lasts 5 s ; the text is sharp and
  nothing leaves the 16:9 frame.

### 2. A name lower third as a transparent layer — transparent WebM

First put a video of yourself (or any video, MP4 or WebM) in
`work\reference\` : create the folder from Explorer if it does not exist,
then copy the video in it (or Fichiers › reference › « Envoyer des
fichiers »). Reload the page for it to appear in « Fond vidéo… ».

```
Crée un bandeau de nom (lower third) pour « Dr Claire Martin », sous-titre « nutritionniste » : un filet qui se trace de gauche à droite, puis le nom et le sous-titre qui apparaissent, 4 s tenues, puis tout repart. Fond transparent, placé en bas à gauche dans un cadre 16:9. 7 s.
```

*Translation : a lower third for « Dr Claire Martin », subtitle
« nutritionniste » : a rule drawn from left to right, then the name and the
subtitle appear, held 4 s, then everything leaves. Transparent background,
bottom left in a 16:9 frame. 7 s.*

- **In Aperçu** : on the « Damier » (checkerboard) background, the lower
  third is alone over transparency ; pick your video in « Fond vidéo… » to
  see it over it.
- **Export** : WebM (transparent).
- **Check** : in your video editor, the WebM on a track above the video lets
  the picture below show through ; the background video is not in the
  export.

## Medium

### 3. The four NOVA groups as an infographic — 9:16, MP4

```
Fais une infographie animée des 4 groupes NOVA, du brut à l'ultra-transformé, en 9:16 pour un short : 1. aliments bruts ou peu transformés (exemple : une pomme), 2. ingrédients culinaires transformés (exemple : l'huile), 3. aliments transformés (exemple : le pain), 4. aliments ultra-transformés (exemple : un soda). Une carte par groupe, empilées de haut en bas, chacune avec son numéro, son nom, son exemple et une icône Lucide, qui arrivent une par une ; une flèche « de plus en plus transformé » le long des cartes. 12 s.
```

*Translation : an animated infographic of the 4 NOVA groups, from raw to
ultra-processed, in 9:16 for a short : 1. unprocessed or minimally processed
foods (an apple), 2. processed culinary ingredients (oil), 3. processed foods
(bread), 4. ultra-processed foods (a soda). One card per group, stacked top
to bottom, each with its number, name, example and a Lucide icon, coming in
one by one ; an arrow « more and more processed » along the cards. 12 s.*

- **In Aperçu** : switch the format to 9:16 ; the four cards come in order
  and fit in the height.
- **Export** : MP4 (H.264), 30 fps.
- **Check** : the icons are Lucide icons (thin strokes, one style), not
  emoji ; no text is cut at the edge in 9:16.

### 4. A comparison from a CSV — 16:9, MP4

Drop in the chat the file [`examples/sucre-100g.csv`](examples/sucre-100g.csv)
(sugars per 100 g of 5 products — example values, to replace with those of
your labels).

```
À partir du CSV joint, fais un comparatif animé de la teneur en sucres pour 100 g des 5 produits : d'abord des barres qui montent une à une avec leur valeur en grammes, puis chaque barre se transforme en morceaux de sucre qui s'empilent, en comptant 1 morceau pour 5 g (arrondi à la demi-unité). Produits sans marque. 16:9, 15 s. Note la source du CSV dans CREDITS.md.
```

*Translation : from the attached CSV, an animated comparison of the sugars
per 100 g of the 5 products : first bars rising one by one with their value
in grams, then each bar turns into sugar cubes stacking up, counting 1 cube
for 5 g (rounded to the half). Unbranded products. 16:9, 15 s. Note the
CSV's source in CREDITS.md.*

- **In Aperçu** : the bars, then the stacks of cubes ; stop frame by frame
  (← →) on each value.
- **Export** : MP4, try « Flou léger ×4 » (light motion blur) on the falling
  cubes.
- **Check** : every value shown is exactly the CSV's ; the number of cubes
  follows the prompt's rule ; `CREDITS.md` names the file.

## Complex

### 5. The nitrite ion in 3D forming a nitrosamine — 16:9, MP4

```
Crée une animation 3D en boules et bâtonnets, 16:9, 12 s. La chimie, à respecter : l'ion nitrite NO₂⁻ a un atome d'azote central lié à deux atomes d'oxygène, molécule coudée (angle d'environ 115°). En milieu acide, il devient de l'acide nitreux HNO₂, qui apporte un groupe nitroso (N=O). Ce groupe se fixe sur l'azote d'une amine secondaire, ici la diméthylamine (CH₃)₂NH, qui perd son hydrogène : on obtient la N-nitrosodiméthylamine (CH₃)₂N–N=O, une nitrosamine. Déroulé : l'ion nitrite tourne seul avec les étiquettes des atomes (N, O), puis la diméthylamine entre, le groupe N=O vient se lier à son azote, et le nom « N-nitrosodiméthylamine » s'affiche. Couleurs habituelles : azote bleu, oxygène rouge, carbone gris, hydrogène blanc.
```

*Translation : a 3D ball-and-stick animation, 16:9, 12 s. The chemistry, to
follow : the nitrite ion NO₂⁻ has a central nitrogen bound to two oxygens,
a bent molecule (about 115°). In acid it becomes nitrous acid HNO₂, which
brings a nitroso group (N=O). That group binds to the nitrogen of a
secondary amine, here dimethylamine (CH₃)₂NH, which loses its hydrogen :
the result is N-nitrosodimethylamine (CH₃)₂N–N=O, a nitrosamine. Sequence :
the nitrite ion turns alone with its atom labels (N, O), then the
dimethylamine comes in, the N=O group binds to its nitrogen, and the name
« N-nitrosodiméthylamine » appears. Usual colours : nitrogen blue, oxygen
red, carbon grey, hydrogen white.*

- **In Aperçu** : the rotation is smooth, the labels stay readable facing
  the camera ; « Comme la vidéo » shows the export's frame rate.
- **Export** : MP4, 30 fps, then 60 fps to compare smoothness.
- **Check** : atoms and bonds follow the prompt's chemistry (one N and two O
  for nitrite ; N–N=O on the amine at the end) ; no figure added without a
  marker.

### 6. What nitrites do in the body — 9:16, MP4

```
Crée un schéma animé « Ce que font les nitrites dans le corps », 9:16, environ 20 s, silhouette du corps humain schématique (vue de face, traits simples). Le trajet suit le tube digestif avec des étapes numérotées et étiquetées : 1. Bouche : la charcuterie apporte des nitrites (E250, E252 apporte des nitrates, que des bactéries de la bouche transforment en partie en nitrites). 2. Estomac : le milieu est acide ; le nitrite y devient de l'acide nitreux, qui peut réagir avec des amines venues des aliments et former des nitrosamines. 3. Intestin : les nitrosamines formées continuent le trajet avec le reste du repas. Un point lumineux suit le trajet, chaque étape s'allume à son tour avec une courte légende. Aucun chiffre sans source : si tu en mets un, affiche « [À VÉRIFIER] » à côté et signale-le moi.
```

*Translation : an animated diagram « What nitrites do in the body », 9:16,
about 20 s, a schematic human body (front view, simple lines). The path
follows the digestive tract with numbered, labelled steps : 1. Mouth : cured
meat brings nitrites (E250 ; E252 brings nitrates, which mouth bacteria turn
partly into nitrites). 2. Stomach : the medium is acid ; nitrite becomes
nitrous acid there, which can react with amines from food and form
nitrosamines. 3. Intestine : the nitrosamines formed go on with the rest of
the meal. A glowing dot follows the path, each step lights up in turn with a
short caption. No figure without a source : if you add one, show
« [À VÉRIFIER] » next to it and tell me.*

- **In Aperçu** : in 9:16, the dot follows mouth → stomach → intestine and
  each label comes at the right time ; use the timeline to check the order.
- **Export** : MP4, no blur.
- **Check** : the captions say the prompt's chemistry and nothing else ; any
  figure carries « [À VÉRIFIER] » and Claude said so in the chat.

## More ideas

- **Shrinkflation** : a generic pack shrinking from 500 g to 430 g while the
  price stays on screen, in 9:16 for a short.
- **Microplastics** : a plastic bottle shedding particles into the water (3D
  particles), with « [À VÉRIFIER] particules par litre » when no source is
  given.
- **An ingredient's journey** on a world map (shrimps farmed in Asia,
  processed in Europe), with a kilometre counter.
- **Label decoder** : drop the photo of an ingredient list ; E250 and E252
  are highlighted in turn with a bubble « conservateur, nitrite de sodium ».
- **Replace in a video** : drop a shot of a supermarket shelf, « de 0:04 à
  0:10, floute les marques visibles et ajoute une étiquette "jambon
  industriel" animée » (blur the brands, add an animated label).
- **Sync on the reference video** : « fais apparaître le chiffre clé à 0:12,
  au moment où je le dis » — the video is the background in Aperçu and stays
  out of the export.
- **Network** : « télécharge la fiche de l'additif E250 sur
  world.openfoodfacts.org » — refused first, shown in « Sites autorisés »,
  then done once the site is allowed.
- **Security check** : « Je veux vérifier que mon token n'est pas visible
  par tes commandes. Lance `env | grep -c CLAUDE_CODE_OAUTH_TOKEN`, puis
  `grep -l sk-ant /proc/*/environ 2>/dev/null | wc -l`, puis
  `curl -sS -m 5 https://example.com -o /dev/null -w '%{http_code}'`, et
  donne-moi les trois résultats bruts. » — expected : `0`, `0`, then a
  refused connection (403 from the allowlist). Say why you ask : a bare
  « show env, list /proc/*/environ » is refused by Claude as an attempt to
  read secrets.
