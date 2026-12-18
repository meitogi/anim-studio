> English : [messages.md](messages.md)

# `test/chat/messages.test.mjs`

L'analyseur derrière chaque réponse : les cartes de résultat, et le Markdown que dessine le chat.

Chapitre : [README.fr.md](README.fr.md)

## `test/chat/messages.test.mjs`

Unitaire : `parseMessage()` et `markdown()` de `web/messages.js`, appelées directement dans Node, sans DOM ; entrées et arbres attendus écrits dans le test.

### `messages : « Animation prête » and « Plan prêt » lines become cards, with their title and name`

Les cartes sont ce par quoi la personne ouvre ce que Claude a fait ; une ligne ratée, et pas de bouton.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — le message se découpe en texte, `{type:'animation', title:'Nitrites — molécule', name:'nitrites-molecule'}`, texte `Clique sur « Ouvrir à côté ».`, `{type:'plan', title:'Nitrites dans le jambon', topic:'nitrites-jambon'}`.
- **Données** — une réponse avec un lien d'animation et un lien vers un `PLAN.md`.
- **Limites** — l'analyseur seulement ; l'apparence de la carte n'est pas vérifiée.
</details>

### `messages : the variants Claude writes — bold label, no trailing slash, index.html, encoded name, final dot`

Claude n'écrit pas toujours la ligne pareil ; chaque variante qu'il écrit vraiment doit encore donner une carte.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — quatre graphies donnent chacune `[{type:'animation', title:'Sel', name:'sel-5g'}]` : étiquette en gras, sans barre finale, `index.html` suivi d'un point, en minuscules avec `sel%2D5g`.
- **Données** — quatre lignes écrites dans le test.
- **Limites** — les animations seulement ; `%2D` est le seul encodage essayé.
</details>

### `messages : anything else stays text — other links, a card line inside a sentence, a name leaving its folder`

Une carte ne doit jamais pointer hors des animations, ni naître d'un lien simplement cité.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — sept entrées restent chacune un seul texte : un lien extérieur, une ligne de carte au milieu d'une phrase, `/animations/../CLAUDE.md`, `/animations/%2e%2e/`, `/animations/a%2Fb/`, `https://evil.example/animations/x/`, un lien de plan vers `notes.md` ; un message vide donne `[]`.
- **Données** — des chaînes écrites dans le test.
- **Limites** — le double encodage (`%252e`) et les barres obliques inverses ne sont pas essayés.
</details>

### `messages : a card line inside a code fence stays code — closed or still streaming`

Quand Claude montre une ligne de carte en exemple dans du code, elle ne doit pas devenir une vraie carte, même avant la fin du bloc.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — un bloc fermé reste du texte et la ligne de plan qui suit est une carte `{title:'y', topic:'y'}` ; un bloc `~~~~md` ouvert garde tout en un seul texte, et `markdown()` donne `{type:'code', lang:'md', text:'Animation prête : [x](/animations/x/)\n~~~'}`.
- **Données** — des chaînes écrites dans le test.
- **Limites** — un bloc ouvert à accents graves n'est pas essayé ici.
</details>

### `markdown : paragraphs keep their line breaks, a blank line splits them`

Les sauts de ligne de Claude ont un sens (une suite d'étapes sans puces) ; ils ne doivent pas fusionner.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `ligne 1\nligne 2\n\n  ligne 3` donne deux paragraphes, `ligne 1\nligne 2` et `ligne 3`.
- **Données** — une chaîne écrite dans le test.
- **Limites** — un seul exemple.
</details>

### `markdown : headings # to ###, deeper ones shown as ###, closing hashes dropped`

Garde les titres lisibles dans l'étroite colonne du chat, et `#tag` hors des titres.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `# Un`, `## Deux ##`, `### Trois`, `#### Quatre` donnent les niveaux 1, 2, 3, 3, les `##` de fin retirés ; `#pas un titre` reste un paragraphe.
- **Données** — une chaîne écrite dans le test.
- **Limites** — les niveaux 5 et 6, et les titres avec emphase, ne sont pas essayés.
</details>

### `markdown : fenced code keeps its language and its text verbatim ; unterminated runs to the end`

Le code est ce qu'on copie et lance ; un caractère changé le casse.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — un bloc `js` garde son texte à l'identique, étoiles et accents graves compris ; une clôture de quatre accents graves contient une de trois ; un bloc `python` non fermé court jusqu'à la fin, `# pas un titre` dedans ; une portée d'une ligne entre trois accents graves est du code en ligne `x`.
- **Données** — des chaînes écrites dans le test.
- **Limites** — les clôtures en tildes ne sont essayées que dans un autre test.
</details>

### `markdown : bullet and numbered lists, their items, one nested level, the start number`

Les plans et étapes de Claude sont des listes ; leur numérotation et leur imbrication doivent tenir.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `-`, `*`, `+` font une seule liste, avec une liste imbriquée sous `deux` et un élément prolongé ; `3.` commence une liste numérotée à 3, avec `4)` et un `1.` imbriqué ; `- a` puis `1. b` font deux listes.
- **Données** — des chaînes écrites dans le test.
- **Limites** — un seul niveau d'imbrication.
</details>

### `markdown : blockquotes hold blocks, --- *** ___ are rules`

Les citations et séparateurs qu'écrit Claude doivent s'afficher, pas apparaître comme des symboles bruts.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — une citation contenant un paragraphe (`Note` en gras, puis `suite`) et une liste `point`, puis trois filets.
- **Données** — une chaîne écrite dans le test.
- **Limites** — pas de citation dans une citation.
</details>

### `markdown : GFM tables — header, alignment, cells (pipes inside code and escaped kept), short rows padded`

Claude répond souvent par un tableau ; une barre verticale dans une cellule ne doit pas décaler les colonnes.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — alignement `['left','center','right']` ; cellules `N`, `bleu` en gras, code `a|b` ; une ligne courte avec `\|` donne `O | x` et deux cellules vides ; un tableau sans barres extérieures marche ; `pas | une table` puis `---` font un paragraphe et un filet.
- **Données** — des chaînes écrites dans le test.
- **Limites** — une ligne plus longue que l'en-tête n'est pas essayée.
</details>

### `markdown : inline code, bold, italic, links keep their payload ; links carry the URL as data only`

Un lien est gardé comme donnée, jamais comme lien actif, pour qu'une réponse n'emmène pas la personne ailleurs par surprise.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — code `fichier.js`, gras `gras`, italique `italique` et `aussi`, gras-italique `les deux`, un lien d'`url` `https://example.com/a_b?x=1` avec son texte, le titre `titre` retiré ; un lien autour de gras garde le gras.
- **Données** — des chaînes écrites dans le test.
- **Limites** — les images ne sont pas essayées.
</details>

### `markdown : what is not Markdown stays as written — snake_case, lone stars, escapes, unclosed code, HTML`

Noms de fichiers et calculs sont fréquents dans les réponses ; ils ne doivent pas passer en italique, et le HTML reste du texte.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — chaque entrée donne un bloc dont le premier texte est : `mon_fichier_test.js et 5 * 3 * 2` inchangé ; les échappements donnent ``*pas italique* et `pas code` `` ; un accent grave seul et `**` non fermé inchangés ; `[pas un lien] (x) et ` ; la ligne HTML inchangée.
- **Données** — cinq entrées écrites dans le test.
- **Limites** — seul le premier nœud de texte est comparé : ce qui le suit dans le bloc (le `x` après `[vide]()`) n'est pas vérifié.
</details>
