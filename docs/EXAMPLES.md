English · [Français](EXAMPLES.fr.md)

# Example prompts

Prompts to paste in the studio's chat, on the theme of food-health videos.
The first one plans a whole video ; the next six go from simple to ambitious,
each with a different subject, technique and format. For each : the text to
paste, what you should see in Aperçu, the export to try and what to check.
The showcase after them goes further : nine ambitious examples (realistic
3D, human body, map, physics, particles, type) to see the range of what is
possible.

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

The rest is in two files :

- [The six examples](EXAMPLES-SIX.md), from simple to complex ;
- [The showcase](EXAMPLES-SHOWCASE.md), nine ambitious examples to see how far it goes.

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

