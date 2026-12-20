> English : [README.md](README.md)

# Le cahier de tests

Chaque test du studio, expliqué : pourquoi il existe en une ligne, puis — replié — ce qu'il
vérifie vraiment, les données sur lesquelles il tourne, et ce qu'il ne voit pas. Une page par
fonctionnalité, nommée comme dans [features/](../features/README.md) ; les couches et la liste
« Non testé » sont dans [TESTING.fr.md](../TESTING.fr.md).

## Comment se lit une entrée

```markdown
## `test/chat/messages.test.mjs`            le fichier de test, et ce qu'il charge

### `<le nom du test, tel que le source l'écrit>`

<Pourquoi il existe : une phrase, lisible en quelques secondes.>

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — ce que comparent les assertions, avec les valeurs.
- **Données** — les entrées : valeurs en ligne, ou la fixture, le mock ou l'aide par son chemin.
- **Limites** — ce qui pourrait être cassé alors qu'il passe, ce qu'il ne couvre pas.
</details>
```

Les noms des tests restent ceux du source, en anglais : c'est par eux qu'on retrouve un test qui
échoue. Lire les premières lignes d'une page dit pourquoi ses tests existent ; ouvrir un bloc
quand l'un d'eux échoue, ou avant de changer ce qu'il protège.

## Les chapitres

| Chapitre | Ce que protègent ses tests |
|---|---|
| [chat](chat/README.fr.md) | la conversation avec Claude : le relais, les messages, les mentions, les tours en fond |
| [projects](projects/README.fr.md) | le rail des sessions, les projets et leur `CLAUDE.md` |
| [session-gate](session-gate/README.fr.md) | les pastilles sous la zone de saisie, la porte, les brouillons |
| [token-pin](token-pin/README.fr.md) | le token : rangé, déverrouillé par le code, tenu hors de portée de Claude |
| [gallery](gallery/README.fr.md) | la liste des animations, le seek du runtime, les vignettes |
| [preview](preview/README.fr.md) | Aperçu : la vérification du build, les Réglages, l'adresse de l'aperçu |
| [export](export/README.fr.md) | la barre d'export, la file, le flou de mouvement |
| [files](files/README.fr.md) | l'onglet Fichiers : l'arbre, l'envoi, la recherche, l'API des fichiers |
| [pages](pages/README.fr.md) | les pages que Claude fait : leur enclos, l'onglet Pages, le pont de page |
| [plans](plans/README.fr.md) | le format des plans et leur liste |
| [examples](examples/README.fr.md) | les exemples livrés : livrés une fois, jamais écrasés, relus pour les fuites |
| [skills](skills/README.fr.md) | l'onglet Skills, les skills livrés dans l'espace de travail |
| [network](network/README.fr.md) | la passerelle : le proxy à liste blanche, « Sites autorisés » |
| [terminal](terminal/README.fr.md) | l'onglet terminal et son processus |
| [version](version/README.fr.md) | la ligne de version, les commandes d'installation et de mise à jour, l'Aide |
| [core-split](core-split/README.fr.md) | la séparation core / app, la mise à jour signée |
| [packs](packs/README.fr.md) | les packs que Claude ajoute à une animation |
| [layout](layout/README.fr.md) | les onglets, le routeur, les raccourcis, les Paramètres, les notifications |
| [shared](shared/README.fr.md) | les contrôles du serveur, la carte des fonctionnalités, seccomp, ce cahier |
| [browser](browser/README.fr.md) | les suites navigateur, lancées à la main contre le studio qui tourne |

`node scripts/test-book.mjs` affiche combien de fichiers et de tests couvre chaque chapitre.

## Les données de test

Ce que lisent les tests en plus de leur propre texte :

- `test/fixtures/markdown-sample.md` — une réponse de Claude en Markdown (titres, emphase, code,
  lien), pour le test du rendu du chat.
- `test/fixtures/seccomp-default-v27.5.1.json` — le profil seccomp par défaut de Docker, la base
  à laquelle `seccomp.json` est comparé.
- `test/tabs-dom.mjs` — charge `web/tabs.js` dans une fenêtre jsdom, pour les tests d'écran qui
  ont besoin des onglets.
- `test/session-gate/page.mjs` — le vrai `index.html` avec `app.js`, `activity.js`, `drafts.js` et
  `gate.js` dans jsdom, le WebSocket simulé et ce que la page envoie enregistré.
- `test/session-gate/recap-transcript.mjs` — les messages enregistrés d'une session (prompts,
  modifications sous `/work` et ailleurs, l'écriture d'un sous-agent) et le récap du studio qu'ils donnent.
- `test/preview/check-run.mjs` — lance `runtime/check.mjs` sur une animation écrite dans un
  dossier temporaire.
- `test/packs/store.mjs` — une réserve de packs sur disque sans npm, telle que
  `runtime/anim-pack.mjs` la laisse.
- `test/mock-api/mock.mjs` — une doublure scriptée de l'API Messages : le dernier texte de
  l'utilisateur choisit le script (`ASK`, `ENV`, `SLOW`, `MARKS?`…).
- `test/compose.mock.yaml` — pointe le Claude Code de la pile sur ce mock, pour la couche mock-API.
- `test/ws-client.mjs` — un petit client de chat pour cette couche, à la main.
- `test/packs/mock-install.mjs`, `test/skills/measure-reload.mjs` — des mesures, pas des tests :
  Claude Code face au mock installe un pack, voit un skill modifié. Lancées à la main.
- `test/browser/run.mjs`, `test/browser/env.mjs`, `test/browser/gen-animations.mjs` — le lanceur
  des suites navigateur, leurs chemins, et le générateur que `gallery-scale` demande d'abord.

## Tenu à jour

`test/shared/test-book.test.mjs`, dans `npm test`, échoue quand un fichier de test, un test ou une
suite navigateur n'a pas d'entrée ici, quand une entrée nomme un test disparu, quand une entrée n'a
pas sa ligne « pourquoi » ou son bloc replié, quand une page n'a pas sa jumelle française, ou quand
cette page ne nomme pas un fichier des données de test. Un nouveau test :
`node scripts/test-book.mjs --skeleton <dossier>` affiche les titres.
