> English : [README.md](README.md)

# Verrou de session (`session-gate`)

![Trois raisons mènent à l'encart, deux clics en sortent](schema.png)

Quand continuer une session coûte plus cher ou donne de moins bonnes réponses, la zone de
saisie laisse place à un encart : rien ne s'écrit avant un clic. Une nouvelle session
part avec un récap (celui du studio, gratuit, ou celui de Claude, une relecture) et ton prompt
commencé ; « Continuer ici » rend la zone.

## Comment ça s'imbrique

Trois raisons, la première qui tient l'emporte :

- **Exemple** : une conversation livrée avec le studio (projet « Exemples »). Le bouton est
  « Refaire cet exemple » : une nouvelle session s'ouvre avec le premier prompt de l'exemple
  dans la zone, tel quel, pas envoyé. L'exemple n'est pas touché.
- **Cache froid** : pas de réponse de Claude depuis plus longtemps que la durée du cache
  (5 min ou 1 h, 1 h quand la réponse ne le dit pas). Le message suivant lui ferait tout
  relire, environ 2× plus cher.
- **Longue** : le contexte est plein à 60 % ou plus. Le bandeau rouge des 80 % reste.

Pour le cache froid et la session longue, deux façons de reprendre dans une nouvelle session,
la gratuite d'abord :

- **« Récap du studio »** — gratuit, aucun appel à Claude : le studio écrit
  le récap lui-même d'après la conversation enregistrée (les fichiers de /work que la session a
  écrits ou modifiés, 15 au plus, les 3 derniers prompts, le titre de la session). La nouvelle
  session s'ouvre avec lui dans la zone.
- **« Résumé de Claude »** — en orange, son coût au survol, « ≈ une relecture de la
  conversation » : l'ancienne session écrit un paragraphe (ce qui est fait, ce qu'il reste), la
  nouvelle s'ouvre avec lui dans la zone. Sur un cache froid, Claude relit toute la conversation une fois pour
  l'écrire, le prix de continuer ; sur une session longue dont la page sait le cache encore
  chaud, le survol dit « surtout lue depuis le cache ».
- **« Continuer ici »** — rend la zone de cette session ; sur un cache froid, le survol dit que
  le message suivant coûte environ 2× plus.

Les trois boutons tiennent sur une ligne, des libellés courts ; le détail de chacun est son `title` (survol) et un texte caché qu'il nomme par
`aria-describedby` (clavier, lecteurs d'écran) ; avec un brouillon, le détail du récap finit
par « Ton brouillon suit. ».

Dans les deux cas le texte n'est pas envoyé : il attend dans la zone de la nouvelle session, le
curseur à la fin, pour que tu le modifies et l'envoies — rien n'est demandé à Claude avant. La
zone grandit avec lui, jusqu'à 10 lignes.

Tant que l'encart est là, « Joindre », le glisser-déposer et « Envoyer » sont éteints.

**Brouillons.** Chaque session garde le prompt commencé et pas envoyé, dans ce navigateur : il
revient quand tu rouvres la session ou recharges la page, et part une fois envoyé. L'encart le
montre avec un petit « Copier », et la nouvelle session s'ouvre avec lui dans la zone, pas
envoyé, après le récap ou le résumé (une ligne vide entre les deux).

**Les pastilles** sous la zone (contexte, 5 h, semaine, cache) : le survol montre les nombres,
un clic ouvre Aide › « Contexte, limites, cache » à la section de la pastille.

## Technique

<details>
<summary>Fichiers, fonctions, formats, tests</summary>

Les fichiers, les messages lus et les tests : voir la partie Technical de
[README.md](README.md#technical). Données gardées : [DATA.md](DATA.md).

Le cahier de tests, chaque test expliqué (pourquoi, ce qu'il vérifie, ses limites) : [tests/session-gate/](../../tests/session-gate/README.fr.md)

</details>
