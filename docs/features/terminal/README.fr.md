> English : [README.md](README.md)

# Terminal (`terminal`)

![L'onglet Terminal ouvre un WebSocket vers le serveur du terminal, qui vérifie que Claude ne répond pas dans cette session du chat, lance claude dans un pseudo-terminal dans /work, et relaie l'écran et les touches ; claude écrit la même transcription de session que le chat](schema.png)

Terminal fait tourner Claude Code lui-même dans un onglet : « Lancer claude » démarre une nouvelle
session, « Reprendre la session choisie » ouvre celle choisie à gauche, la même session que le
chat montre. Seul `claude` y tourne, jamais un shell. Chaque onglet Terminal a son propre processus.

## Comment ça s'imbrique

### Le déroulé

Les numéros sont ceux des flèches du schéma.

1. **WebSocket** — l'onglet ouvre `/ws/terminal` avec sa taille, et `resume=<id>` pour prendre la
   session choisie dans la colonne. Sans token, l'onglet dit « Colle ton token d'abord (bouton « Pas de token » en
   haut à droite) : … » et ses boutons sont éteints ; le serveur refuse aussi.
2. **Occupée ?** — une session où Claude répond dans le chat n'est pas ouverte : le terminal écrit
   « Claude travaille dans cette session dans le chat : attends la fin de sa réponse (ou
   arrête-la), puis rouvre le terminal sur cette session. » et se ferme.
3. **Lance** — le serveur lance `claude` (ou `claude --resume <id>`) dans un pseudo-terminal, dans
   `/work`, avec le même environnement que le Claude du chat : le token dans son propre
   environnement seulement, retiré de ses commandes.
4. **Écran et touches** — la sortie part vers l'onglet en octets, dessinée par xterm.js ; les
   touches et la taille de l'onglet reviennent. Quand `claude` s'arrête, l'onglet dit « claude
   s'est arrêté (code N). ».
5. **Même session** — `claude` écrit la même transcription que celle que lit le chat : la
   conversation continue d'un côté comme de l'autre.

« Fermer le terminal », fermer l'onglet ou recharger la page ferme la connexion, et le serveur
arrête le processus. Un onglet Terminal rechargé revient vide, son titre gardé.

### Les pièces

| Pièce | Où elle tourne | Ce qu'elle fait |
|---|---|---|
| L'onglet Terminal | la page | xterm.js, la barre, une connexion par onglet, « Terminal 2 », « Terminal 3 »… |
| Le serveur du terminal | le conteneur `app` | `/ws/terminal`, les vérifications, le processus, les fichiers d'xterm |
| `claude` | le conteneur `app`, un par onglet ouvert | Claude Code, interactif, dans `/work` |

### Les données

Cette fonctionnalité ne garde rien : le processus et son écran vivent autant que la connexion.
La conversation est la transcription de Claude Code, celle du chat. Formes : [DATA.md](DATA.md).

## Technique

<details>
<summary>Fichiers, fonctions, formats, tests</summary>

### Fichiers

- `server/terminal.mjs` — `createTerminal({ getToken, version, cwd, running })` : `upgrade()`
  (chemin, origine, Host), `start()` (token, vérification d'occupation, `spawn('claude', …)` avec
  node-pty, le relais), `serve()` (`/vendor/xterm.mjs`, `/vendor/xterm.css`,
  `/vendor/addon-fit.mjs`, depuis les `node_modules` de l'app), `terminalEnv()`.
- `web/terminal.js` — `ensure()` (un xterm et sa boîte par onglet), `start()`, `refresh()` (l'avis
  du token), la barre. `web/terminal.css` — son allure.
- Hors de la fonctionnalité : `childEnv()` et `running()` dans `server/chat.mjs`, les sortes
  d'onglets et leur numérotation dans `web/tabs.js`, `originAllowed()` dans `server/origin.mjs`.

### Formats

- Les messages de la connexion : [DATA.md](DATA.md).
- Taille : 80 × 24 par défaut, 1000 × 500 au plus ; un message du client fait 64 Kio au plus.
- `@xterm/xterm` 6.0.0, `@xterm/addon-fit` 0.11.0, `node-pty` 1.1.0 (compilé dans son propre étage de l'image).

### Tests

- Le cahier de tests, chaque test expliqué (pourquoi, ce qu'il vérifie, ses limites) : [tests/terminal/](../../tests/terminal/README.fr.md)
- `test/terminal/terminal.test.mjs` — l'environnement (token, retrait, rien d'autre), origine et
  Host refusés, sans token, seulement `claude` avec `--resume`, taille et redimensionnement, fin
  relayée, la fermeture tue le processus, une session occupée refusée, et un vrai node-pty avec un
  faux `claude`.
- `test/layout/layout-views.test.mjs` — la numérotation de l'onglet, le titre de son ×, le focus, « Fermer le terminal ».
- `test/layout/tabs.test.mjs` — numérotation, un terminal rechargé revient vide.
- Pas testé : xterm dans un vrai navigateur, plusieurs onglets Terminal dans la page, un
  changement de token pendant qu'un terminal tourne, un lancement raté.

### Invariants

- Seul `claude` est lancé, sans autre argument que `--resume <uuid>`.
- Le token n'atteint que l'environnement de `claude`, jamais les commandes de Claude ni la page.
- Une session où Claude répond dans le chat n'est jamais ouverte ici.
- Un processus ne survit jamais à sa connexion.

</details>
