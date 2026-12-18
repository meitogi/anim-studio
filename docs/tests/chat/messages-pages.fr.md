> English : [messages-pages.md](messages-pages.md)

# `test/chat/messages-pages.test.mjs`

La ligne « Page prête », la carte qui ouvre une page faite par Claude.

Chapitre : [README.fr.md](README.fr.md)

## `test/chat/messages-pages.test.mjs`

Unitaire : `parseMessage()` de `web/messages.js`, appelée directement, sans DOM.

### `messages : « Page prête » lines become page cards, in the variants Claude writes`

Sans la carte, une page construite par Claude n'est qu'un lien que la personne doit retrouver à la main.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `Voilà ton outil.` puis la ligne donnent du texte et `{type:'page', title:'Carnet de tournage', name:'carnet'}` ; quatre variantes (gras, sans barre finale, `index.html.` en minuscules, `c%61rnet`) donnent chacune `{type:'page', title:'Carnet', name:'carnet'}`.
- **Données** — des chaînes écrites dans le test.
- **Limites** — un seul caractère encodé essayé ; l'apparence de la carte n'est pas vérifiée.
</details>

### `messages : a page link that leaves its folder, points elsewhere or sits in a sentence stays text`

Une carte de page ne doit ouvrir qu'une page de `/work/pages`, jamais un chemin qui en sort.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — sept entrées restent chacune un seul texte : `/pages/../CLAUDE.md`, `/pages/%2e%2e/`, `/pages/a%2Fb/`, un hôte extérieur, `/pages/x/autre.html`, la ligne au milieu d'une phrase, la ligne dans un bloc de code fermé.
- **Données** — des chaînes écrites dans le test.
- **Limites** — un bloc non fermé et le double encodage ne sont pas essayés.
</details>
