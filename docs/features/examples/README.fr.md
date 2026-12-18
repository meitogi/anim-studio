> English : [README.md](README.md)

# Exemples (`examples`)

![À chaque démarrage, le studio lit les exemples livrés dans son image, saute ce que delivered.json liste déjà, copie les animations dans work/animations/, les conversations dans claude/projects/-work/ et le projet « Exemples » dans work/projects/exemples/, puis note ce qu'il a copié](schema.png)

Un studio neuf contient déjà une animation d'exemple, treize animations vitrines dans la Galerie,
et les neuf conversations qui les ont faites, dans le projet « Exemples » de la colonne. On les
lit sans token. Chacune n'est livrée qu'une fois : supprimée, elle ne revient pas.

## Comment ça s'imbrique

### Le déroulé

Les numéros sont ceux des flèches du schéma. Tout se passe au démarrage du studio, avant que la page s'ouvre.

1. **Lit** — le serveur lit ce que l'image livre : l'animation `exemple`, la vitrine de
   `template/examples/` (animations, conversations, le projet « Exemples »).
2. **Saute ce qu'il liste** — `work/.anim-studio/delivered.json` liste chaque exemple déjà livré
   une fois. Ceux-là ne sont jamais recopiés, que tu les aies gardés, modifiés ou supprimés.
3. **Animations** — chaque nouvelle est copiée dans `work/animations/<nom>/`, seulement si aucun
   dossier ne porte ce nom : une animation à toi n'est jamais écrasée.
4. **Conversations** — chaque nouvelle est copiée dans le dossier de Claude comme transcription.
   Sa date est réglée pour que la colonne les montre dans l'ordre de la vitrine, V1 en haut. Sans
   dossier de Claude, elles attendent un prochain démarrage.
5. **Le projet** — la première fois, `work/projects/exemples/` est créé avec son titre
   « Exemples », sauf si un dossier de ce nom existe (il est alors gardé tel quel) ; ensuite, les conversations et animations nouvellement livrées s'ajoutent à ses
   listes. Un projet que tu as supprimé n'est pas recréé : ses nouvelles conversations arrivent
   « Sans projet ».
6. **Note ce qu'il a copié** — les nouvelles clés vont dans `delivered.json`, avec leur heure.

Ouvrir l'une de ces conversations affiche « C’est un exemple livré avec le studio. » à la place
de la zone de saisie, avec « Refaire cet exemple » : une nouvelle session démarre avec le même
premier prompt, prêt à modifier (cet avis relève de `session-gate`).

### Les pièces

| Pièce | Où elle tourne | Ce qu'elle fait |
|---|---|---|
| Les exemples de l'image | `template/examples/`, `template/animations/exemple/` | ce qui peut être livré |
| La livraison | le conteneur `app`, au démarrage | copie ce qui n'a jamais été livré, le note |
| La colonne | la page | marque ces sessions `example`, d'après `delivered.json` |
| Le nettoyeur de transcriptions | la machine du mainteneur, à la main | ne garde que les messages d'une vraie conversation avant livraison |

### Les données

Le seul registre est `delivered.json` : une clé par animation, conversation et projet livrés,
avec son heure. Tout le reste est une copie qui t'appartient. Formes : [DATA.md](DATA.md).

## Technique

<details>
<summary>Fichiers, fonctions, formats, tests</summary>

### Fichiers

- `server/examples.mjs` — `deliverExamples({ work, template, claude, log })` : son `take()` ne
  copie une clé que si `delivered.json` ne la liste pas et que la destination n'existe pas ; range
  les conversations d'après le `project.json` livré ; écrit `bootstrap : examples delivered (…)`
  dans le journal.
- `template/examples/` — `animations/` (13 dossiers, chacun avec `index.html`, `meta.json`,
  `CREDITS.md`), `sessions/` (9 transcriptions), `projects/exemples/` (`project.json`,
  `CLAUDE.md`), `videos/nitrites/PLAN.md` (dans l'image, mais pas livré : aucun code ne le copie).
- `scripts/clean-transcript.mjs` — lancé à la main : garde les enregistrements `user` et
  `assistant` et les marques de résumé d'une transcription, et relie chaque enregistrement gardé
  à son plus proche parent gardé.
- Hors de la fonctionnalité : `bootstrapWork()` dans `server/server.mjs` lance la livraison au
  démarrage ; `railSessions()` dans `server/sessions.mjs` pose le drapeau `example` ;
  `web/gate.js` affiche l'avis.

### Formats

- `delivered.json`, les copies et leurs dates : [DATA.md](DATA.md).

### Tests

- Le cahier de tests, chaque test expliqué (pourquoi, ce qu'il vérifie, ses limites) : [tests/examples/](../../tests/examples/README.fr.md)
- `test/examples/examples.test.mjs` — un studio neuf reçoit tout une fois ; supprimé reste
  supprimé ; un exemple modifié n'est jamais écrasé ; une image plus récente ne livre que le
  nouveau ; un projet supprimé n'est pas recréé ; une ancienne installation est complétée ; sans
  dossier de Claude.
- `test/examples/examples-shipped.test.mjs` — le contenu livré : ni token, ni nom, ni e-mail, ni
  hôte, ni chemin ; transcriptions nettoyées ; le projet liste chaque conversation et animation.
- `test/projects/rail-order.test.mjs` — l'ordre de la vitrine dans la colonne, V1 en haut.
- `test/session-gate/rule.test.mjs`, `gate-page.test.mjs` — le drapeau `example` et « Refaire cet exemple ».
- Pas testé : `scripts/clean-transcript.mjs` ; une livraison des 13 vrais dossiers avec leurs
  fichiers (les tests utilisent un modèle de test).

### Invariants

- Une clé de `delivered.json` n'est jamais recopiée ; une destination qui existe n'est jamais écrasée.
- Après l'avoir créé, la livraison ne fait qu'ajouter de nouveaux éléments aux listes du projet : son titre, ses déplacements et étiquettes restent les tiens.
- `delivered.json` n'est écrit que si quelque chose a été livré.

</details>
