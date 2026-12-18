> English : [bootstrap-work.md](bootstrap-work.md)

# `test/skills/bootstrap-work.test.mjs`

La copie de démarrage de `template/` dans `work/`, et le dossier et la config de Claude. Chapitre : [README.fr.md](README.fr.md)

## `test/skills/bootstrap-work.test.mjs`

Unitaire : `bootstrapWork`, `prepareClaudeHome` et `prepareClaudeConfig` de `server/server.mjs` sur
des dossiers temporaires — un modèle (guide, `motion-design`, `package.json`, l'exemple), les deux
runtimes, une boîte à outils qui tient lieu de `node_modules` ; le dernier test copie le vrai
`template/`.

### `fresh /work : the guide in .claude/, the skills, the sample ; no plumbing at the top ; the second boot writes nothing`

Un `work/` neuf doit contenir vos fichiers et le guide de Claude, pas la tuyauterie du studio, et un
redémarrage ne doit rien réécrire.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — le premier démarrage écrit exactement `.claude/CLAUDE.md`, le skill et
  `package.json`, ne déplace rien ; le guide vaut `guide v1`, l'exemple `<canvas>` ; le haut de
  `work/` est exactement `.anim-studio`, `.claude`, `animations`, `package.json` ; le second
  démarrage rend `{ files: [], moved: [] }`.
- **Données** — le jeu de test.
- **Limites** — runtimes et boîte à outils sont des doublures, pas les vrais.
</details>

### `an update replaces what anim-studio wrote, never what the person changed or deleted`

Une mise à jour du studio doit apporter les nouveaux skills et corriger ceux qui sont intacts, jamais
défaire vos modifications ni vos suppressions.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — avec votre skill `my own skill` et le guide supprimé, un modèle en `v2` avec un
  nouveau `planifier-video` écrit exactement ce nouveau skill ; le guide reste supprimé, votre skill
  reste ; le nouveau skill intact suit ensuite son modèle jusqu'à `new skill v2`.
- **Données** — le jeu de test après un démarrage.
- **Limites** — la copie en attente dans `new/` est vérifiée dans `bootstrap.test.mjs`, pas ici.
</details>

### `Claude Code's 0-byte stubs count as absent ; a guide there before anim-studio is the person's`

Les fichiers vides que laisse le bac à sable de Claude Code ne doivent pas bloquer ceux du studio, et
un guide que vous avez écrit doit être gardé.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — avec `.claude/CLAUDE.md`, `package.json` et `yarn.lock` vides, le démarrage écrit le
  guide, le skill et `package.json` (`{"private":true}`), laisse `yarn.lock` vide ; un guide écrit
  ensuite à la main survit au démarrage suivant.
- **Données** — des fichiers de 0 octet écrits par le test.
- **Limites** — le guide écrit à la main arrive après le premier démarrage : un guide non vide déjà
  là avant le tout premier, comme le dit le nom, n'est pas essayé.
</details>

### `an existing /work : what earlier images put at its top goes when it is exactly theirs ; the rest stays`

Passer d'un ancien studio doit vider le haut de `work/` de ce qu'il y avait laissé, sans toucher à
vos animations.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — le démarrage déplace exactement `CLAUDE.md`, `anim-runtime.js`, `node_modules`,
  `package-lock.json`, `pages-runtime.js`, réécrit `package.json` en `{"private":true}` ; après
  100 ms le haut est exactement `.anim-studio`, `.claude`, `animations`, `package.json` ; le guide est
  dans `.claude/` ; votre animation inchangée ; le tampon oublie `CLAUDE.md` ; le journal liste les
  cinq ; un second démarrage ne déplace rien.
- **Données** — un ancien `work/` avec ces fichiers, leurs empreintes dans le tampon, une copie de
  la boîte à outils dans `node_modules`.
- **Limites** — `node_modules` part en arrière-plan et le test attend 100 ms fixes : une machine
  lente peut le faire échouer.
</details>

### `an existing /work : a changed guide, a changed runtime, a package the person added — all stay, logged`

Ce que vous avez changé ou installé vous-même dans un ancien `work/` doit rester, et le journal doit
dire pourquoi.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — avec le guide changé, un runtime changé et `node_modules/their-lib` ajouté, le
  démarrage ne déplace que `package-lock.json` et `pages-runtime.js` ; le guide, le runtime,
  `their-lib` et `gsap` restent ; le journal dit `left in … CLAUDE.md, anim-runtime.js, node_modules
  (their-lib not from the toolkit)`.
- **Données** — l'ancien `work/` ci-dessus, avec les trois changements.
- **Limites** — `gsap` reste parce que tout le dossier est gardé, pas pour lui-même.
</details>

### `Claude's home : the old volume copied once when projects/ is absent ; memory/ and the person's CLAUDE.md created, never overwritten`

Vos conversations passées doivent vous suivre depuis l'ancien volume une fois, et votre `CLAUDE.md`
personnel ne doit jamais être remplacé.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — sur un dossier vide avec un ancien volume, `projects/-work/s1.jsonl` et
  `.claude.json` sont copiés, `CLAUDE.md` vaut `PERSONAL_CLAUDE_MD`, `memory/` existe, le journal dit
  `copied from the old volume` ; après que vous avez écrit `mes consignes`, un second appel le garde
  et ne copie pas un nouveau `s2.jsonl` ; un dossier neuf contient exactement `CLAUDE.md`, `memory`.
- **Données** — des dossiers temporaires `claude`, `legacy` et `fresh`.
- **Limites** — « une fois » se voit à `s2` qui ne vient pas ; un `projects/` vide n'est pas essayé.
</details>

### `claude config : first-run screens answered, existing settings kept, broken file left alone`

Claude Code doit démarrer sans ses questions de premier lancement, en gardant vos réglages, et un
fichier abîmé ne doit pas être effacé.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — un `.claude.json` neuf a `hasCompletedOnboarding` vrai, `theme` `dark`, la confiance
  de `/work` acceptée ; un existant garde `userID` `u1`, `theme` `light`, reçoit exactement
  `{ allowedTools: ['x'], hasTrustDialogAccepted: true }` pour `/work` ; `{broken` est laissé à
  l'octet près.
- **Données** — un dossier temporaire.
- **Limites** — le cas abîmé vérifie seulement que le fichier est laissé ; son journal n'est pas lu.
</details>

### `the real template : the guide lands in /work/.claude/CLAUDE.md and names where the runtimes are`

Le guide que lit Claude doit arriver là où Claude Code le trouve, et lui indiquer le vrai runtime.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — avec le `template/` du dépôt, le démarrage écrit `.claude/CLAUDE.md`, aucun
  `CLAUDE.md` en haut ; le guide nomme `/opt/anim-studio/runtime/anim-runtime.js` et contient
  `register({ params, build`.
- **Données** — le vrai `template/` ; runtimes et boîte à outils de test.
- **Limites** — deux chaînes du vrai guide sont vérifiées, rien d'autre de son texte.
</details>
