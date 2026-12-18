> English : [README.md](README.md)

# Chat (`chat`)

![Le chat envoie les fichiers joints dans work/uploads/ et le message par un WebSocket au serveur du studio, qui le passe au processus Claude Code de la session ; Claude interroge le modèle par la passerelle, écrit la transcription dans claude/projects/, et la réponse revient au chat au fil de l'eau](schema.png)

Dans Chat, tu écris à Claude, tu joins des fichiers, et tu cites un fichier ou une animation avec
`@`. La réponse s'affiche à mesure qu'elle s'écrit ; ses questions arrivent en boutons, et
« Stop » l'interrompt. Trois sessions travaillent à la fois au plus ; chacune garde son
historique, on peut la reprendre plus tard.

## Comment ça s'imbrique

### Le déroulé

Les numéros sont ceux des flèches du schéma.

1. **« Joindre »** — un fichier joint ou déposé part tout de suite dans `work/uploads/` (un nom
   déjà pris devient `nom-2.ext`), et sa mention `@uploads/…` s'écrit dans la zone. Rien n'est
   encore envoyé.
2. **Message** — « Envoyer » (ou Entrée) envoie le texte par le WebSocket de la page. Le serveur
   le refuse sans token (la page en demande alors un), ou quand trois autres sessions travaillent
   déjà : ce texte revient alors dans la zone.
3. **query()** — le serveur garde un processus Claude Code par session, lancé par l'Agent SDK
   dans `/work`, et lui passe le message. Un message envoyé pendant que Claude répond rejoint la
   file du même tour.
4. **Interroge le modèle** — Claude Code appelle l'API d'Anthropic ; sa seule sortie est la passerelle.
5. **Écrit** — Claude Code écrit la conversation dans sa transcription,
   `claude/projects/-work/<id>.jsonl` : rouvrir une ancienne session la relit.
6. **La réponse** — le texte arrive au fil de l'eau dans chaque onglet qui montre cette session,
   avec une ligne par outil que Claude utilise. Une question (AskUserQuestion) ou un plan à
   approuver arrive en carte avec des boutons ; la réponse repart par le même chemin. « Stop »
   interrompt le tour de la session à l'écran.

Dans la réponse, une ligne « Animation prête : [titre](/animations/<nom>/) » devient une carte qui
l'ouvre ; pareil pour « Page prête » et « Plan prêt ». `@` suivi d'un chemin qui existe devient une
pastille qui l'ouvre : l'éditeur, Aperçu, la page, ou Fichiers.

### Les pièces

| Pièce | Où elle tourne | Ce qu'elle fait |
|---|---|---|
| La zone de saisie | la page | la zone, « Joindre », « Envoyer », « Stop », la liste `@` |
| Les messages | la page | le Markdown dessiné en texte (jamais en HTML), cartes, pastilles, cartes de question |
| Le serveur du chat | le conteneur `app` | une fiche par session, la limite de trois, les questions en attente |
| Claude Code | le conteneur `app`, un processus par session | le modèle, les outils, la transcription |

### Les données

L'état des sessions (laquelle travaille, quelle question attend) vit dans la mémoire du serveur
seulement : après un redémarrage du studio, aucune ne travaille. Ce qui dure, c'est la
transcription, écrite par Claude Code, et les fichiers de `work/uploads/`. Formes : [DATA.md](DATA.md).

## Technique

<details>
<summary>Fichiers, fonctions, formats, tests</summary>

### Fichiers

- `server/chat.mjs` — `createChat()` et son `handle()` (un message à la fois) ; `start()` (les
  options de `query()` : `cwd` `/work`, `bypassPermissions`, messages partiels, `canUseTool` pour
  les questions et les plans), `say()`, `refusal()`, `release()` (ferme une session que personne
  ne montre), `childEnv()` (le token ne va que dans l'environnement du processus enfant).
  `MAX_RUNNING = 3`.
- `web/messages.js` — sans DOM : `parseMessage()` (les lignes de carte, ignorées dans un bloc de
  code), `markdown()`, `mentionText()`, `splitMentions()`.
- `web/mentions.js` — la liste `@` (recherche dans `/work`, 12 lignes, plus « Tes consignes » et
  « Mémoire de Claude »), les pastilles dans les
  messages, ce qu'une pastille ouvre. `web/mentions.css` — son allure.
- Hors de la fonctionnalité : `web/app.js` (le client WebSocket, les cartes, « Stop »),
  `dropInChat()` dans `web/files.js` (« Joindre »), `upload()` et `search()` dans
  `server/files.mjs`, l'ouverture de `/ws` dans `server/server.mjs`. Le relais, « Résumer
  maintenant », les brouillons et les pastilles sous la zone relèvent de `session-gate`.

### Formats

- Les messages du WebSocket, dans les deux sens, et l'envoi de fichier : [DATA.md](DATA.md).
- Un message WebSocket fait 1 Mio au plus ; un fichier envoyé 4 Gio.
- Un nom de projet : `^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$` ; un id de session : un UUID.

### Tests

- Le cahier de tests, chaque test expliqué (pourquoi, ce qu'il vérifie, ses limites) : [tests/chat/](../../tests/chat/README.fr.md)
- `test/chat/chat-background.test.mjs` — une requête par session, « Stop » sur celle montrée
  seulement, la limite de trois avec le texte rendu, redémarrage, déplacement, oubli, changement
  de token, relais.
- `test/chat/chat-activity.test.mjs` — lignes des sous-agents, jauge de contexte, résumé et relais.
- `test/chat/messages.test.mjs`, `messages-pages.test.mjs` — lignes de carte, blocs de code ;
  `markdown-dom.test.mjs` — le Markdown dessiné dans la page.
- `test/chat/mentions.test.mjs`, `mention.test.mjs` — la liste `@`, les touches, les pastilles,
  une carte glissée.
- `test/shared/server.test.mjs` — sans token, une réponse au fil de l'eau, une réponse à
  AskUserQuestion, la reprise, le token dans l'environnement de l'enfant et jamais dans la page.
- Pas testé : les cartes de question et de plan dans la page (« Répondre », « Approuver »,
  « Refuser »), une réponse de plan par `handle()`, le vrai `/ws` avec un `send`, la limite de
  1 Mio, la liste des envois de « Joindre », la reconnexion.

### Invariants

- Sans token, pas de tour ; jamais plus de trois sessions au travail à la fois.
- Une seule `query()` par session ; « Stop » n'agit que sur la session que l'onglet montre.
- Une réponse n'est prise que pour une question encore en attente ; une question sans réponse est refusée.
- Une session qui travaille, ou fait tourner un sous-agent, n'est jamais fermée parce que personne ne la montre.
- Les envois du chat n'écrasent jamais rien, et ne vont jamais dans le dossier de Claude.

</details>
