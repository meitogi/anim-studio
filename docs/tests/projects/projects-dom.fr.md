> English : [projects-dom.md](projects-dom.md)

# `test/projects/projects-dom.test.mjs`

Les projets dans la page : le rail groupé, « Déplacer vers… », le bandeau, l'éditeur du `CLAUDE.md`, les filtres, les suppressions.
Chapitre : [README.fr.md](README.fr.md)

## `test/projects/projects-dom.test.mjs`

Écran dans jsdom : `index.html` avec `projects.js`, `app.js`, `copy.js`, `files.js`, `layout.js` et `test/tabs-dom.mjs` (`confirm.js` seulement dans le dernier test ; ailleurs `confirmBox` est une doublure) ; `fetch` est un routeur en mémoire. Sessions « Titre + molécule », « Plan de la vidéo » (projet Nitrites), « Échelle de risque » (Ultra-transformés), « Essai export » (aucun).

### `rail : sessions grouped by project, « Sans projet » last, each project with « CLAUDE.md », « + » and its menu`

La personne trouve chaque session sous son projet, et peut en lancer une là en un clic.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — groupes `[['Nitrites', [2 titres]], ['Ultra-transformés', ['Échelle de risque']], ['Sans projet', ['Essai export']]]` ; « CLAUDE.md » sur les projets, pas sur « Sans projet » ; « + » envoie `{type:'new', project:'nitrites'}`, `#new-session` `{type:'new'}`, une ligne `{type:'resume', sessionId}` ; le menu contient « Renommer… », « Supprimer… ».
- **Données** — les sessions et projets du routeur.
- **Limites** — ce qui part est enregistré, aucun serveur n'y répond.
</details>

### `rail : folding a project hides its sessions and is remembered by the next load`

Un projet replié reste replié après un rechargement.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — le pli pose `data-folded`, cache les sessions, `aria-expanded` `false`, range `{"nitrites":true}` sous `anim-studio.projectsFolded` ; une page lancée avec cette valeur cache les sessions de nitrites, pas celles d'ultra.
- **Données** — une seconde fenêtre jsdom avec la valeur rangée.
- **Limites** — le « rechargement » est une seconde fenêtre.
</details>

### `rail : with no project, the flat list as before (no « Sans projet » heading)`

Qui n'a jamais créé de projet voit la liste simple, pas un regroupement vide.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — 0 groupe de projet, 4 lignes de session.
- **Données** — la liste des projets vidée.
- **Limites** — des nombres seulement, ni ordre ni titres.
</details>

### `« Déplacer vers… » : the projects and « Sans projet », the current one ticked ; a choice moves the session`

Déplacer une session d'un projet à l'autre tient en un menu, et le rail suit tout de suite.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — entrées `[['Nitrites','false'], ['Ultra-transformés','false'], ['Sans projet','true'], ['Supprimer…', null]]` ; choisir Ultra appelle `PUT /api/projects/ultra/sessions/<S4>` et regroupe ; le retour appelle `DELETE /api/projects/ultra/sessions/<S4>`.
- **Données** — le routeur met à jour les projets sur PUT et DELETE.
- **Limites** — le retour est choisi par sa position ; c'est le routeur, pas le serveur, qui donne le nouvel état.
</details>

### `band : shown for a session in a project, naming both CLAUDE.md ; its link opens the project's file in the editor view`

La personne sait que Claude lit un second `CLAUDE.md` dans un projet, et peut l'ouvrir de là.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — caché hors projet ; dans nitrites « Projet Nitrites — Claude lit aussi projects/nitrites/CLAUDE.md » ; le lien ouvre l'onglet éditeur à côté, texte `# Nitrites`, chemin `projects/nitrites/CLAUDE.md` ; les indications « Pris en compte à la prochaine session du projet. » et, pour un skill, « … au prochain message de chaque session, quelques secondes après l’enregistrement. ».
- **Données** — un fichier servi par le routeur.
- **Limites** — les « quelques secondes » sont mesurées ailleurs (`test/skills/measure-reload.mjs`), pas ici.
</details>

### `editor : unsaved mark, Ctrl+S saves with the mtime, a conflict offers Recharger / Écraser, leaving asks first`

Modifier un `CLAUDE.md` que Claude a changé entre-temps n'écrase jamais l'un ou l'autre en silence.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — « Non enregistré » après la frappe ; Ctrl+S envoie `PUT /api/files/text?path=CLAUDE.md&mtime=5` ; modifié ailleurs : la barre de conflit « Modifié ailleurs depuis l'ouverture — recharger… », le fichier intact ; « Écraser » ajoute `&force=1` ; ouvrir un autre fichier garde l'onglet non enregistré, `beforeunload` est empêché.
- **Données** — `CLAUDE.md` (mtime 5) et `notes.md` ; le routeur répond 409 sur un mtime périmé.
- **Limites** — « quitter demande » n'est que le `beforeunload` empêché.
</details>

### `« Uniquement du projet en cours » : hidden outside a project ; ticked, only the project's items ; remembered per view`

Dans un projet, la personne peut cacher tout ce qui n'en fait pas partie, vue par vue.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — caché hors projet ; coché, la galerie garde `['nitrites-titre']`, range `onlyProject.gallery` `'1'` et rien pour les pages ; un élément redessiné obéit ; Pages filtre aussi ; la case de Vidéos apparaît mais, décochée, ne cache rien ; dans un projet vide « Rien de « Ultra-transformés » ici… ».
- **Données** — de simples `li` et des panneaux Pages et Vidéos écrits à la main.
- **Limites** — pas les vraies cartes de la galerie ; l'attribut `hidden` est lu, pas la mise en page.
</details>

### `gallery card menu : « Ajouter à » / « Retirer de » each project, by what project.json says`

Une animation se range dans un projet depuis sa carte.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — entrées `[['Retirer de « Nitrites »','true'], ['Ajouter à « Ultra-transformés »','false']]` ; la seconde appelle `PUT /api/projects/ultra/animations/nitrites-titre`.
- **Données** — les projets du routeur.
- **Limites** — « Retirer de » n'est jamais cliqué.
</details>

### `search : accents and case ignored, on the folder name and the <title> ; Escape clears ; « Effacer » on an empty result`

La personne trouve une animation en tapant son nom à la va-vite, sans accents ni majuscules.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — un champ de recherche « Rechercher… » ; `NITRITE` → `nitrites-titre`, `echelle` et `risque éch` → `echelle-risque`, `zzz` → rien avec « Aucune animation ne correspond… » et « Effacer » ; Échap vide le champ ; rien n'est rangé.
- **Données** — des `li` avec `data-name` et `data-title`.
- **Limites** — les éléments sont faits par le test, pas des cartes de la galerie.
</details>

### `search : combined with « Uniquement du projet en cours » ; Pages and Vidéos (plan topics and sequence titles) too`

La recherche et le filtre de projet marchent ensemble, dans les trois listes.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — filtre actif + `autre` ne donne rien et « Aucune animation ne correspond dans « Nitrites » » ; sans filtre `nitrites-autre` apparaît ; pages `carnet` `[false, true]`, `rien` « Aucune page ne correspond » ; vidéos `ECHELLE` `[false, true]`, encore après que le panneau est redessiné, `sel` `[true, false]`.
- **Données** — éléments de galerie, pages et articles de plan écrits par le test.
- **Limites** — `plans.js` n'est pas chargé : les sujets de plan sont du HTML de test.
</details>

### `editor tab : one per file, its × shows the tab beside it ; unsaved, « Fermer sans enregistrer ? » with Enregistrer / Fermer sans enregistrer / Annuler`

Fermer un éditeur avec du texte non enregistré demande toujours, avec les trois réponses qu'on attend.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — un onglet éditeur par fichier, × nommé « Fermer l'onglet CLAUDE.md », la fermeture revient à Galerie ; non enregistré : un dialogue « Fermer sans enregistrer ? » avec `['Annuler', 'Fermer sans enregistrer', 'Enregistrer']` ; Annuler garde le texte ; Enregistrer écrit `# Nitrites\n- fond vert\n` ; le troisième n'écrit rien.
- **Données** — un fichier dans le routeur ; le panneau ouvert depuis Galerie, puis Fichiers.
- **Limites** — l'onglet montré après fermeture n'est essayé que pour ces deux origines.
</details>

### `editor tab : unsaved text puts a dot on its tab (named in its label and tooltip, with the path) ; saved, it goes`

Un fichier non enregistré se voit depuis son onglet, lecteur d'écran compris.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — pas de point à l'ouverture, infobulle le chemin ; la frappe ajoute le point, libellé « CLAUDE.md, non enregistré », infobulle « projects/nitrites/CLAUDE.md — non enregistré » ; enregistrer retire le point et le libellé (l'infobulle n'est pas relue).
- **Données** — un fichier.
- **Limites** — un seul onglet éditeur.
</details>

### `« Supprimer… » in a session's menu : asks first (« définitif »), Annuler deletes nothing ; OK deletes it and the rail drops it`

Une session n'est jamais supprimée par erreur : la question dit que c'est définitif et ce qui reste.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — la question « Supprimer la session « Essai export » ? » avec « Son historique sera effacé, c'est définitif. Les animations, pages et plans restent. » ; non : aucun `DELETE` ; oui : `DELETE /api/sessions/<S4>`, la ligne disparaît.
- **Données** — doublure de `confirmBox` qui répond non puis oui.
- **Limites** — la doublure, pas `confirm.js`.
</details>

### `« Sélectionner » : a box per row and per project, Maj+clic ticks a range, the group box ticks its sessions, the bar counts ; Échap leaves`

Faire le ménage dans beaucoup de sessions à la fois marche comme dans un gestionnaire de fichiers.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — 4 cases de ligne, 3 cases de groupe ; « 0 sélectionnée », suppression inactive ; Maj+clic S1→S3 donne « 3 sélectionnées » ; une case de groupe coche les siennes, `indeterminate` quand c'est partiel ; un clic de ligne dans ce mode n'envoie pas de `resume` ; Échap et « Annuler » en sortent.
- **Données** — les sessions du routeur ; des clics avec `shiftKey`.
- **Limites** — pas de sélection au clavier au-delà des libellés des cases.
</details>

### `« Supprimer » in the bar : the count and the first three titles asked ; the ticked ones deleted in one call ; a refused one named`

Une suppression groupée dit ce qu'elle va enlever, et nomme celle qu'elle n'a pas pu.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — « Supprimer 4 sessions ? » avec les trois premiers titres « et 1 autre » ; annuler : aucun appel ; oui : un seul `POST /api/sessions/delete` `{ ids: [S1, S2, S3, S4] }`, S3 refusée reste, avis « 1 session gardée » — « « Échelle de risque » : Claude répond dans cette session. ».
- **Données** — le routeur refuse S3 avec une raison écrite d'avance.
- **Limites** — la raison est celle du routeur, pas du serveur.
</details>

### `a project's « Supprimer… » : a box « Supprimer aussi ses n sessions », off by default ; on, the sessions go with it`

Supprimer un projet garde ses sessions, sauf si la personne demande le contraire.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — le texte de la case « Supprimer aussi sa session (historique effacé) » ; décochée : `DELETE /api/projects/ultra`, S3 reste ; cochée pour nitrites : « … ses 2 sessions… », `?sessions=1`, S1 et S2 parties.
- **Données** — doublure de `confirmBox` avec sa case.
- **Limites** — la case décochée par défaut est le cas du test suivant.
</details>

### `confirmBox with a box : unticked by default, OK answers { checked } ; without one, true / false as before`

La case du dialogue de confirmation ne peut jamais supprimer plus par défaut.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — la case commence décochée ; cochée + Supprimer répond `{checked: true}`, décochée `{checked: false}`, Annuler `false` ; sans case, `true`.
- **Données** — une page nue avec `web/confirm.js`, `showModal` et `close` remplacés.
- **Limites** — dialogue simulé : Échap et la fermeture native ne sont pas essayés.
</details>
