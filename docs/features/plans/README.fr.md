> English : [README.md](README.md)

# Vidéos (`plans`)

![Claude écrit un plan de vidéo, work/videos/<sujet>/PLAN.md ; le serveur des plans le lit et l'onglet Vidéos le montre ; « Créer cette animation » ouvre une nouvelle session avec le prompt de la séquence, qui écrit l'animation ; dès que son index.html existe, la séquence affiche « créée »](schema.png)

Demande à Claude de planifier une vidéo : il écrit un plan, découpé en séquences avec leurs
timecodes. Vidéos montre chaque plan, chaque séquence avec son prompt et un bouton « Créer cette
animation » qui lance une nouvelle session avec ce prompt. Une séquence dont l'animation existe
est marquée « créée ».

## Comment ça s'imbrique

### Le déroulé

Les numéros sont ceux des flèches du schéma.

1. **Écrit** — dans une session du chat, Claude suit son skill `planifier-video` : quelques
   questions à cliquer, puis `work/videos/<sujet>/PLAN.md`, et la ligne « Plan prêt : [sujet](/videos/<sujet>/PLAN.md) ».
2. **Lu** — le serveur lit chaque `videos/*/PLAN.md` à chaque demande : le titre, puis sous
   `## Séquences` un `### S01 · 00:00–00:12 · Titre` par séquence, son `Dossier`
   (`animations/<nom>`) et son `#### Prompt` dans un bloc de code. Un plan illisible reste dans la
   liste, avec la raison (et sa ligne, quand elle en a une).
3. **GET /api/plans** — l'onglet Vidéos demande la liste quand il s'affiche, puis toutes les
   10 s tant qu'il reste visible dans un onglet du navigateur affiché ; il ne redessine que si quelque chose a changé. « Rafraîchir »
   la redemande tout de suite.
4. **Une nouvelle session** — « Créer cette animation » ouvre une nouvelle session, hors de tout
   projet, et envoie le prompt de la séquence comme premier message. Pendant que Claude répond
   dans la session à l'écran, le bouton dit d'attendre à la place.
5. **Écrit** — cette session fabrique l'animation dans le dossier de la séquence.
6. **Existe : « créée »** — à la lecture suivante, une séquence dont
   `animations/<nom>/index.html` existe affiche « créée » et « Voir l'animation › ». Rien n'est
   enregistré : c'est lu sur le disque à chaque fois.

### Les pièces

| Pièce | Où elle tourne | Ce qu'elle fait |
|---|---|---|
| Le skill `planifier-video` | Claude, dans une session du chat | pose les questions, écrit et modifie `PLAN.md` |
| Le serveur des plans | le conteneur `app` | lit les plans, vérifie quelles animations existent ; lecture seule |
| L'onglet Vidéos | la page | les cartes, les comptes, les prompts à copier, le bouton |
| Le chat | la page et le serveur | ouvre la nouvelle session et envoie le prompt |

### Les données

Le plan est un fichier Markdown que Claude écrit et que chacun peut modifier. Le studio ne garde
rien d'autre : « créée » se lit dans les dossiers. Formes : [DATA.md](DATA.md), et le format
complet de `PLAN.md` dans `docs/PLAN-FORMAT.md`.

## Technique

<details>
<summary>Fichiers, fonctions, formats, tests</summary>

### Fichiers

- `server/plans.mjs` — `parsePlan(text)` (lève un message en français, avec le numéro de ligne quand il y en a un),
  `listPlans(work)` (une entrée par `videos/<sujet>/PLAN.md`, dossiers commençant par `.`
  ignorés, triés par sujet, `done` par séquence).
- `web/plans.js` — l'onglet : `refresh()`, `planCard()`, la vérification de `#stop`, l'événement
  `anim:prompt`. `web/plans.css` — son allure.
- Hors de la fonctionnalité : l'écoute de `anim:prompt` dans `web/app.js` (envoie `new`, puis le
  prompt), le skill `template/.claude/skills/planifier-video/SKILL.md`, la case « Uniquement du
  projet en cours » dans `web/projects.js`, `listPlans` pour les pages dans `web/page-bridge.js`.

### Formats

- Un titre de séquence : `### S<2-3 chiffres> · <début>–<fin> · <titre>` ; heures de `m:ss` à
  `hh:mm:ss`, `–` ou `-` entre les deux (affiché `–`). Les ids sont uniques dans un plan.
- Le dossier : `- Dossier : animations/<nom>`, `<nom>` en lettres (majuscules ou minuscules, gardées telles quelles), chiffres, `-` et `_` ; `-` ou
  `*`, accents graves et `/` final acceptés. Une ligne qui ne correspond pas est ignorée : pas de dossier.
- Le prompt : le premier bloc de code (``` ou ~~~) après `#### Prompt`, non vide.
- Un `PLAN.md` de plus de 1 Mio est listé avec une erreur, sans être lu.

### Tests

- Le cahier de tests, chaque test expliqué (pourquoi, ce qu'il vérifie, ses limites) : [tests/plans/](../../tests/plans/README.fr.md)
- `test/plans/plans.test.mjs` — le plan d'exemple livré, `~~~`, CRLF, `-` dans les heures, les
  messages d'erreur avec leur ligne, `listPlans` (sans dossier, un plan cassé à côté d'un bon,
  `done`), `GET /api/plans` avec une bonne et une mauvaise origine.
- `test/chat/markdown-dom.test.mjs` — le bouton de copie du prompt copie le prompt exact.
- `test/session-gate/drafts.test.mjs` — `anim:prompt` envoie `new` puis le prompt (l'événement
  est lancé par le test, pas par l'onglet).
- Pas testé : le dessin de l'onglet (comptes, « créée », « Voir l'animation › », « Rafraîchir »,
  les textes vide et d'erreur, les 10 s), l'avis « attends », la limite de 1 Mio, deux
  `#### Prompt` dans une séquence (le second gagne sans rien dire).

### Invariants

- Le studio n'écrit jamais un plan : aucune route d'écriture, le serveur ne fait que lire.
- Un plan cassé ne cache jamais les autres.
- « créée » n'est jamais enregistré : c'est l'existence d'`index.html`, lue à chaque demande.

</details>
