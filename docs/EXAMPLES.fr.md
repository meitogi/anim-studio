[English](EXAMPLES.md) · Français

# Exemples de prompts

Des prompts à coller dans le chat du studio, sur le thème des vidéos de
santé alimentaire. Le premier planifie une vidéo entière ; les six suivants
vont du plus simple au plus ambitieux, chacun avec un sujet, une technique et
un format différents. Pour chacun : le texte à coller, ce que tu dois voir
dans l'Aperçu, l'export à essayer et ce qu'il faut vérifier.
La vitrine qui suit pousse plus loin : neuf exemples ambitieux (3D réaliste,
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

La suite est dans deux fichiers :

- [Les six exemples](EXAMPLES-SIX.fr.md), du plus simple au plus complexe ;
- [La vitrine](EXAMPLES-SHOWCASE.fr.md), neuf exemples ambitieux pour voir jusqu'où aller.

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

