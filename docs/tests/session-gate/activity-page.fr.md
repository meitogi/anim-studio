> English : [activity-page.md](activity-page.md)

# `test/session-gate/activity-page.test.mjs`

Les pastilles sous la zone de saisie (contexte, limites, cache), l'avertissement rouge, et la bande Activité.
Chapitre : [README.fr.md](README.fr.md)

## `test/session-gate/activity-page.test.mjs`

Écran dans jsdom : `index.html` avec `gate-rule.js`, `activity.js`, `copy.js`, `app.js` et `drafts.js` ; `confirmBox` remplacé par une doublure, le WebSocket simulé.

### `gauge : a discreet percentage, red with a warning that cannot be closed from 80 %`

La personne voit à quel point la conversation est pleine, et dès 80 % un avertissement qu'on ne peut pas fermer lui dit de s'arrêter.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `WARN_AT` vaut 80 ; caché avant une mesure ; à 42 % : « 42 % », aria-label « Contexte : 42 %. Mémoire de la conversation… », le `stroke-dasharray` de l'anneau calculé sur 42 %, le clic envoie `usage#context`, infobulle « Mémoire de la conversation : 84 000 tokens sur 200 000. » + la ligne des 60 % / 80 % + « Clic : l’explication complète. » ; à 80 % : `danger`, l'avertissement « Conversation trop longue : arrête-toi ici » avec « Nouvelle session » (`primary`) et « Résumer maintenant », juste au-dessus de `#composer` ; après `compacted` et 3 % l'avertissement part et « Conversation résumée pour continuer. » est le dernier message ; `reset` cache la jauge.
- **Données** — messages `context` à 42, 80 et 3 % ; un message `compacted` 160 000 → 3 000.
- **Limites** — l'anneau est une chaîne, jamais dessiné ; le seuil n'est essayé qu'à 80 pile.
</details>

### `warning actions : confirmed, then sent ; refused while Claude answers`

Les deux boutons de l'avertissement demandent avant d'agir, et ne servent pas pendant que Claude répond encore.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — à 85 %, `#handoff` demande « Passer à une nouvelle session ? » (OK « Nouvelle session ») et envoie `[{type:'handoff'}]`, le dernier message dit « Claude prépare le passage à une nouvelle session… » ; `#compact-now` demande avec OK « Résumer » et envoie `[{type:'compact'}]` ; avec `busy: true` les deux boutons sont désactivés.
- **Données** — une doublure de `confirmBox` qui note `{ title, ok }` et répond oui.
- **Limites** — le vrai `confirm.js` n'est pas chargé ; aucun clic n'est tenté pendant que Claude travaille, seul l'état désactivé est lu.
</details>

### `warning actions : nothing is sent when the confirmation is cancelled`

Annuler la question annule vraiment : ni nouvelle session, ni résumé.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — la confirmation répondant non, cliquer les deux boutons n'envoie ni `handoff` ni `compact`.
- **Données** — `page({ confirm: false })`.
- **Limites** — l'état des boutons après l'annulation n'est pas lu.
</details>

### `Activité : a one-line count, the list on click, ended rows fade after the turn`

La personne voit ce que font les sous-agents et les tâches de fond de Claude sans que la liste prenne l'écran.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — caché sans ligne ; quatre lignes donnent « 2 agents en cours · 1 tâche » ; un clic ouvre la liste (`aria-expanded` `true`) avec les lignes `['Cherche les polices', 'en cours', 'Agent · general-purpose', 'Grep · font-family']`… et « terminé » pour celle finie, durées « 1 min 05 » et « 1 min 00 » ; après le `result` du tour seule la ligne finie s'estompe ; puis « Activité : 2 terminées », une ligne échouée « échoué » ; un nouveau message de l'utilisateur et un `activity` vide cachent tout.
- **Données** — l'aide `row()` du fichier ; commencé il y a 65 s, fini il y a 5 s.
- **Limites** — les durées dépendent de `Date.now()` avec des écarts fixes ; l'estompage suit le message `result`, pas une minuterie.
</details>

### `Activité : Escape and × close the list`

La liste ouverte se ferme toujours, au clavier ou par sa croix.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — Échap sur le document cache `#activity-list` ; rouverte, `#activity-close` la cache de nouveau.
- **Données** — une ligne en cours.
- **Limites** — `aria-expanded` n'est pas lu après la fermeture.
</details>

### `limits : nothing until a window is known, then only the windows known`

Les pastilles de limite ne montrent jamais un faux 0 % : chacune n'apparaît qu'une fois sa fenêtre connue, avec l'heure de remise à zéro.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — les deux cachées au début et après un `limits` sans fenêtre ; 5 h à 34 % : « 34 % », une icône, aria-label « 5 h : 34 %. Les limites de ton abonnement Claude… », infobulle « 5 heures glissantes : 34 % utilisés, se réinitialise demain à 15 h 20. » et « Ces valeurs se mettent à jour après chaque réponse de Claude. » ; depuis `usage` : la pastille semaine « 12 % », « 7 jours : 12 % utilisés, se réinitialise <jour> à 9 h. », la ligne Opus, pas de « après chaque réponse » ; après `reset` la pastille 5 h reste ; une heure de remise passée la cache.
- **Données** — les aides `at(days, h, m)` (heure locale) et `win(percent, resetsAt)` du fichier ; le jour de la semaine par `toLocaleDateString('fr-FR')`.
- **Limites** — l'horloge de la page est figée juste après minuit (`w.Date.now`) : une fenêtre posée à aujourd'hui 23 h 59 est toujours à venir, quelle que soit l'heure réelle ; seule l'horloge de la page est figée, le `at()` du test lit la vraie date.
</details>

### `limits : orange from 80 %, red when the window is rejected`

Une limite qui approche passe à l'orange, puis au rouge une fois atteinte : la personne le sait avant que Claude cesse de répondre.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — 79 % sans classe ; 80 % `warn` ; 100 % `rejected` `danger` avec « 5 heures glissantes : 100 % utilisés (limite atteinte), se réinitialise demain à 10 h. » ; 95 % `allowed_warning` `warn`.
- **Données** — quatre valeurs `win()`.
- **Limites** — aucune fenêtre `rejected` sous 100 %.
</details>

### `cache : hidden before the first reply, minutes since it, red past its lifetime, reset on new session`

L'horloge du cache dit depuis combien de temps Claude a répondu, et passe au rouge quand continuer coûterait plus.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — cachée au début ; 12 min 5 s après, durée 60 : « 12 min », aria-label exactement « Cache : 12 min. Dernière réponse de Claude il y a 12 min ; le cache dure 60 min. » + « Clic : l’explication complète. », pas de `danger`, `#cache-resume` caché ; 61 min, durée inconnue : `danger`, « expiré », « (Durée du cache non indiquée par les réponses : 60 min supposées.) », `#cache-resume` visible ; 6 min pour une durée de 5 : `danger` ; `reset` ou un `history` vide cache la pastille.
- **Données** — messages `cache`, heures fixes et relatives à `Date.now()`.
- **Limites** — le clic sur le bouton de reprise est le cas des tests suivants.
</details>

### `« Reprendre en nouvelle session » : a new session, the composer pre-filled with the last card, not sent`

Après un cache froid, la personne repart à bas coût dans une nouvelle session qui nomme déjà ce sur quoi elle travaillait.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — cache de 70 min : le bouton « Reprendre en nouvelle session » s'affiche ; son clic envoie exactement `[{type:'new'}]` ; après `reset` la zone contient « Reprends : Nitrites — titre (animations/nitrites-s01-titre/) » et un saut de ligne, curseur après lui à la fin, avec le focus.
- **Données** — une carte de plan et une carte d'animation ajoutées à `#messages` par l'aide `card()` du fichier.
- **Limites** — « pas envoyé » n'est lu que sur ce que la page a envoyé, juste après le clic, avant `reset`.
</details>

### `« Reprendre en nouvelle session » : a plan card, else the session title`

Sans carte d'animation, le prompt de reprise nomme quand même le plan, ou au moins la session.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — une seule carte de plan donne « Reprends : Plan nitrites (videos/nitrites/PLAN.md) » + saut de ligne ; sans carte, avec une session en cours nommée « Nitrites, la vidéo » : « Reprends : Nitrites, la vidéo » + saut de ligne.
- **Données** — `card()` ; une entrée courante écrite à la main dans `#session-list`.
- **Limites** — ni carte ni session courante n'est pas essayé.
</details>

### `bubbles : hung from the action row, never wider than it (no overflow at 400 px)`

Les infobulles des pastilles restent dans une fenêtre étroite au lieu de déborder de l'écran.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — dans `web/activity.css` : `#composer .composer-actions` a `position: relative`, `.usage-chip` n'a pas de `position`, la bulle au survol a `right: 0;`, `width: min(20rem, 100%);` et `box-sizing: border-box` ; les quatre pastilles sont dans `.composer-actions` avec la classe `usage-chip`.
- **Données** — le texte du fichier CSS.
- **Limites** — comparaison de texte seulement : pas de mise en page, aucune fenêtre de 400 px n'est rendue ; une règle plus loin qui annule celles-ci passe.
</details>
