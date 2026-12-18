> English : [README.md](README.md)

# Verrou de session (`session-gate`)

![Trois raisons mènent à l'encart, deux clics en sortent](schema.png)

Quand continuer une session coûte plus cher ou donne de moins bonnes réponses, la zone de
saisie laisse place à un court encart : rien ne s'écrit avant un clic. Une nouvelle session
part avec un résumé et le prompt que tu avais commencé ; « Continuer ici quand même » rend la
zone de saisie.

## Comment ça s'imbrique

Trois raisons, la première qui tient l'emporte :

- **Exemple** : une conversation livrée avec le studio (projet « Exemples »). Le bouton est
  « Refaire cet exemple » : une nouvelle session s'ouvre avec le premier prompt de l'exemple
  dans la zone, tel quel, pas envoyé. L'exemple n'est pas touché.
- **Cache froid** : pas de réponse de Claude depuis plus longtemps que la durée du cache
  (5 min ou 1 h, 1 h quand la réponse ne le dit pas). Le message suivant lui ferait tout
  relire, environ 2× plus cher.
- **Longue** : le contexte est plein à 60 % ou plus. Le bandeau rouge des 80 % reste.

Pour le cache froid et la session longue, la sortie est « Nouvelle session avec un résumé » :
l'ancienne session écrit un paragraphe (ce qui est fait, ce qu'il reste), la nouvelle démarre
avec. Tant que l'encart est là, « Joindre », le glisser-déposer et « Envoyer » sont éteints.

**Brouillons.** Chaque session garde le prompt commencé et pas envoyé, dans ce navigateur : il
revient quand tu rouvres la session ou recharges la page, et part une fois envoyé. L'encart le
montre avec un petit « Copier », et la nouvelle session s'ouvre avec lui dans la zone, pas
envoyé.

**Les pastilles** sous la zone (contexte, 5 h, semaine, cache) : le survol montre les nombres,
un clic ouvre Aide › « Contexte, limites, cache » à la section de la pastille.

## Technique

<details>
<summary>Fichiers, fonctions, formats, tests</summary>

Les fichiers, les messages lus et les tests : voir la partie Technical de
[README.md](README.md#technical). Données gardées : [DATA.md](DATA.md).

Le cahier de tests, chaque test expliqué (pourquoi, ce qu'il vérifie, ses limites) : [tests/session-gate/](../../tests/session-gate/README.fr.md)

</details>
