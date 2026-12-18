> English : [rail-order.md](rail-order.md)

# `test/projects/rail-order.test.mjs`

La place d'une session dans le rail est l'heure de son dernier message, pas la date du fichier.
Chapitre : [README.fr.md](README.fr.md)

## `test/projects/rail-order.test.mjs`

Unitaire, sur fichiers : `lastMessageTime` et `railSessions` de `server/sessions.mjs`, `deliverExamples` de `server/examples.mjs`, sur des dossiers temporaires et le vrai `template/`.

### `order : by the last message, not the mtime — a session opened (metadata after its last reply, newer mtime) stays in place`

Ouvrir simplement une session ne la jette pas en haut du rail ; seul un nouveau message le fait.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `lastMessageTime` de X vaut `t0 + 1000`, celui d'une session sans message et d'une absente `null` ; le rail vaut `[[Y, t0+6000], [Z, t0+3000], [X, t0+1000]]` ; un message de l'utilisateur dans X la met en tête.
- **Données** — trois transcriptions écrites par le test : X avec une ligne de pièce jointe de 100 000 octets (plus de 64 Ko, pour passer par la lecture de la fin) et des métadonnées dont le texte contient `"user"`, Y, Z.
- **Limites** — les lignes sont écrites dans la forme que le test suppose pour le CLI 2.1.337 ; une nouvelle forme du CLI n'est pas vue.
</details>

### `order : a fresh install shows the shipped examples in their order (V1 on top) ; opening one moves nothing, a message does`

Un nouvel utilisateur voit les exemples dans l'ordre où ils sont faits pour être lus.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — après `deliverExamples`, le rail suit l'ordre `sessions` de `template/examples/projects/exemples/project.json` ; ouvrir le cinquième ne change rien ; un message le met en tête.
- **Données** — le `template/` du dépôt ; le `delivered.json` du travail temporaire.
- **Limites** — l'ordre vient du modèle, il n'est pas écrit dans le test ; il faut au moins cinq sessions livrées.
</details>
