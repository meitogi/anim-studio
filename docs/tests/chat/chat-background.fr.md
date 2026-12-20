> English : [chat-background.md](chat-background.md)

# `test/chat/chat-background.test.mjs`

Plusieurs sessions à la fois : une requête chacune, chaque onglet sur sa session, le plafond, et ce qui n'agit que sur une session.

Chapitre : [README.fr.md](README.fr.md)

## `test/chat/chat-background.test.mjs`

Unitaire : `createChat()` de `server/chat.mjs` avec `slowQuery`, une doublure de la requête du SDK qui diffuse des mots (`<id>-w0`, `<id>-w1`…) à quelques millisecondes d'écart, pour que les tours se chevauchent ; des onglets en mémoire enregistrent ce que chacun reçoit.

### `one query per session : opening another session cuts nothing ; Stop acts on the shown one only`

Passer à une autre session ne doit pas tuer la réponse en cours dans la première, et « Arrêter » ne doit arrêter que celle à l'écran.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — deux requêtes ; A n'est pas fermée quand B s'ouvre, B n'a pas de `resume` ; Arrêter n'interrompt que B et le dernier résultat de l'onglet est `{subtype:'error_during_execution', isError:true}` ; A finit ensuite avec un résultat et se ferme ; aucun mot `A-w` n'atteint l'onglet après le changement ; le statut ne liste plus A une fois fermée, B à l'arrêt.
- **Données** — `setup({words:60, delay:3})` ; chaque prompt joue init, un appel Bash `echo <tag>`, 60 mots à 3 ms d'écart, le texte complet, un résultat.
- **Limites** — dépend du temps (mots à 3 ms, attentes de 3 s) ; la recherche de fuite est une recherche de sous-chaîne dans le texte joint.
</details>

### `each client follows one session : X on A, Y on B, Z on A — no word, no tool of the other`

Deux onglets sur deux sessions ne doivent jamais voir les mots ni les outils l'un de l'autre, et le token n'atteint jamais un onglet.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — les deltas de X ne contiennent ni `B-w` ni `Bash · echo B`, ceux de Y ni `A-w` ni `Bash · echo A` ; ceux de Y finissent par `B-w39 `, ceux de X et Z par `A-w39 ` ; un résultat chacun pour X et Y ; l'env de chaque requête a `CLAUDE_CODE_OAUTH_TOKEN` = `fake-token`, et aucun message d'onglet ne contient `fake-token`.
- **Données** — un historique enregistré pour A (`A go`) ; Y ouvre une nouvelle session et envoie `B go` ; Z reprend A ; 40 mots par tour.
- **Limites** — la recherche du token ne vise que le littéral `fake-token` ; les lignes d'outil de Y sont filtrées par `endsWith('B')`.
</details>

### `status : ids and flags only, to every tab ; a running session opened mid-turn shows its history, the streaming text, its pending question`

Chaque onglet doit savoir quelles sessions tournent ou attendent une réponse, et ouvrir une session occupée doit la montrer telle quelle, en pleine réponse.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — une entrée de statut contient exactement `id`, `running`, `since`, `waiting` ; `waiting` est vrai et Y ne reçoit aucun `ask` de A ; quand Y ouvre A il reçoit l'historique `[A ASK, Avant la question.]`, `running: true` et la question en attente `Quel fond ?` ; la réponse `{'Quel fond ?':'Vert'}` arrive à l'outil dans `updatedInput.answers` ; un troisième onglet ouvert en plein message reçoit un `streaming` qui commence par `A-w0 A-w1 `, et ce texte plus les deltas suivants égalent le texte de X depuis `A-w0` — rien de perdu, rien en double.
- **Données** — l'historique enregistré de A ; la doublure appelle `canUseTool('AskUserQuestion', …)` avec une question proposant Noir et Vert.
- **Limites** — la question passe par le `canUseTool` de la doublure, pas par celui du SDK ; le moment « en plein message » dépend du temps.
</details>

### `cap : at most ${MAX_RUNNING} turns at once ; a 4th is refused with the text back ; a message into a running session is queued`

La machine et l'abonnement satureraient avec trop de réponses à la fois ; un message refusé rend son texte, rien de ce qui a été tapé n'est perdu.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — avec A, B, C en cours, l'envoi de D ne lance pas de quatrième requête et D reçoit `{type:'error', message: CAP_MESSAGE, text:'D go'}`, `CAP_MESSAGE` citant `3 sessions` ; `A encore` envoyé dans A en cours ne donne pas d'erreur et s'affiche comme dernier message utilisateur de A ; une fois B arrêtée, l'envoi de D lance la quatrième requête.
- **Données** — `setup({words:200, delay:3})`, pour que les trois tours tournent encore quand D envoie.
- **Limites** — `A encore`, mis en attente, n'est jamais vu s'exécuter ; l'expression `3 sessions` casse si `MAX_RUNNING` change.
</details>

### `server restart : a fresh chat has no session running`

Après un redémarrage plus rien ne tourne ; la page ne doit montrer aucune session occupée.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — le premier statut est `[{id:null, running:false, since:null, waiting:false}]`, le premier état a `busy: false`, `running(A)` est faux.
- **Données** — un nouveau `createChat()` sans trafic.
- **Limites** — le « redémarrage » est un nouvel objet en mémoire : rien n'est relu sur le disque.
</details>

### `sessionMoved : the moved session's own record ; running → restarts after its turn, idle → at once`

Déplacer une session dans un projet change son dossier de travail ; le faire en pleine réponse ne doit pas couper la réponse.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — déplacer A en cours vers `nitrites` la laisse ouverte, l'état de X dit `project: 'nitrites'`, celui de Y (sur B) reste `null` ; A finit son tour (un résultat) puis se ferme ; déplacer B, au repos, la ferme aussitôt ; le message suivant de A lance une requête avec `resume` A et `additionalDirectories` `['/work/projects/nitrites']`.
- **Données** — A joue 80 mots, les autres prompts 5.
- **Limites** — le nouveau projet de B n'est pas vérifié ; le chemin du dossier est vérifié comme un littéral.
</details>

### `forget : every running session among ids refused ; an idle shown one gives way to a new empty session for its tabs only`

Supprimer des sessions ne doit jamais supprimer une session qui répond, et un onglet qui montrait une session supprimée retombe sur une session vide.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `forget([A,B,C,D])` renvoie `[A,B]` (en cours, refusées) ; C, arrêtée, est fermée ; l'onglet de C ne reçoit qu'un `reset` puis un état avec `sessionId: null` ; l'onglet de A ne reçoit aucun `reset` et la requête de A reste ouverte.
- **Données** — trois tours de 200 mots, C arrêtée d'abord ; D jamais lancée.
- **Limites** — ce qu'il advient de D n'est pas vérifié.
</details>

### `tokenChanged : idle sessions closed at once ; running ones finish their turn, then restart with the new token`

Un nouveau token doit atteindre chaque session sans couper une réponse en cours.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — une fois le token passé à `new-token`, A au repos est fermée aussitôt, B en cours ne l'est pas ; B finit son tour sans interruption (un résultat) puis se ferme ; le message suivant de B lance une requête avec `resume` B et `CLAUDE_CODE_OAUTH_TOKEN` = `new-token`.
- **Données** — `getToken` lit une boîte que le test change ; B joue 80 mots.
- **Limites** — l'ancien token des premières requêtes n'est pas vérifié.
</details>

### `handoff : the new session opens for the tabs that showed the old one ; a tab on another session is untouched`

« Nouvelle session » dans un onglet emmène tous les onglets de cette session, et laisse tranquilles ceux des autres sessions.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — X et X2 (tous deux sur A) reçoivent chacun un `reset`, un dernier état sans id (la nouvelle session, pas encore envoyée), l'unique `{ type: 'compose', text: 'Le logo est fait ; il reste le fondu.' }`, et les lignes utilisateur `['avant']` ; pas de troisième requête (personne n'a envoyé le paragraphe) ; Y (sur B) ne reçoit ni `reset`, ni `user`, ni `delta`, ni `compose` ; la requête de A est fermée.
- **Données** — une doublure à part, écrite dans le test, sans diffusion : chaque prompt donne un texte (`ok <id>`, ou le paragraphe pour `HANDOFF_PROMPT`) et un résultat.
- **Limites** — cette doublure n'est pas `slowQuery` : la passation pendant une réponse diffusée n'est pas couverte ici.
</details>
