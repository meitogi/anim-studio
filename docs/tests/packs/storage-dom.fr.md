> English : [storage-dom.md](storage-dom.md)

# `test/packs/storage-dom.test.mjs`

Paramètres › Stockage, l'écran qui liste les packs installés et libère de la place.
Chapitre : [README.fr.md](README.fr.md)

## `test/packs/storage-dom.test.mjs`

Écran dans jsdom : le vrai `web/index.html` avec `web/storage.js` ; `fetch` est une doublure qui
liste deux packs et en retire un sur DELETE, `confirmBox` une doublure qui note la question. Les
packs : `rapier` (27,1 Mo, servi il y a 41 jours, importé par `des`, proposé) et `dotlottie`
(5,6 Mo, servi aujourd'hui, importé par aucune).

### `stockage : the tab, a line per pack, the proposed one first with « Libérer N Mo »`

La personne doit voir d'un coup d'œil ce qui prend de la place, ce qui vaut la peine d'être libéré,
et qui s'en sert au survol.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — l'onglet se lit `Stockage` et rien n'est demandé avant qu'il s'affiche ; les lignes
  sont `Physique Rapier · 27,1 Mo · servi il y a 41 j · Libérer 27,1 Mo` puis `dotLottie · 5,6 Mo ·
  servi aujourd’hui · Retirer` ; la première a la classe `propose` et un texte de survol `Installé le
  …`, ses deux paquets, `Importé par : des` ; la seconde dit `Aucune animation ne l’importe` ; le
  total se lit `2 packs · 32,7 Mo` ; chaque bouton de retrait est un `link` fin.
- **Données** — les deux packs ci-dessus, datés depuis la vraie horloge.
- **Limites** — jsdom : la classe `link` est vérifiée, pas l'allure du bouton.
</details>

### `stockage : an unused pack goes in one click ; one an animation imports asks first, naming it`

Retirer un pack que personne n'utilise doit être rapide ; retirer un pack dont une animation a
besoin doit prévenir d'abord.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — retirer dotLottie ne demande rien, envoie `DELETE /api/packs/dotlottie`, dit
  `dotLottie retiré : 5,6 Mo libérés.` ; retirer rapier demande `Retirer Physique Rapier ?` avec
  `des l’importe : Claude le réinstallera la prochaine fois qu’il y travaillera (quelques
  secondes).` et « Retirer », envoie son DELETE, et le total se lit `Aucun pack installé. Claude en
  installe un quand une animation en a besoin.`.
- **Données** — la doublure, sa question acceptée.
- **Limites** — le DELETE de la doublure ne touche aucun disque.
</details>

### `stockage : Annuler keeps the pack`

Répondre « Annuler » doit vraiment garder le pack.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — question refusée : aucun DELETE n'est envoyé et les deux lignes restent.
- **Données** — la doublure, sa question refusée.
- **Limites** — essayé sur le pack importé seulement.
</details>

### `stockage : sizes and last use in words`

Tailles et dates doivent se lire avec les mots français de l'écran, pas en nombres bruts.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `megabytes(27149000)` vaut `27,1 Mo` ; au 2026-12-18 12:00, `lastUseText` donne
  `servi aujourd’hui` (4 heures avant), `servi hier` (28 heures), `servi il y a 41 j`, et `jamais
  servi` sans date.
- **Données** — des dates écrites dans le test, un « maintenant » fixe.
- **Limites** — les bords de 24 h et 48 h ne sont pas essayés.
</details>

### `stockage : what the studio ships, under the packs : greyed lines, no button, its total, what and where on hover`

Kev a demandé à voir le stockage de ce qu'on ne peut pas retirer (le core…) : il doit se lire comme une part du studio, pas comme un pack de plus.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — trois lignes `fixed` sous les packs, `[nom, taille]` seulement (`anim-studio 0.2.0` 2,6 Mo, `Boîte à outils` 360,4 Mo, `Claude Code` 711,3 Mo), classe `fixed`, sans bouton ; le texte de survol complet de la première ; l'en-tête « Livré avec le studio, ne se retire pas · 1,07 Go » ; les packs et leur total inchangés.
- **Données** — une réponse `/api/packs` simulée avec `fixed`.
- **Limites** — le gris et les colonnes sont du CSS : une capture les montre.
</details>

### `stockage : the packs and « Livré avec le studio » are two lists of the same columns, none sized by its content (their sizes end in one column)`

À 1440 px, les tailles de « Livré avec le studio » finissaient 46 px à droite de celles des packs : la colonne du bouton prenait la taille de son contenu, et cette liste n'a pas de bouton.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `#storage-list` et `#storage-fixed` portent tous deux `.storage-list` ; ses colonnes larges sont `minmax(0, 1fr) 5.5rem 8.5rem 8rem`, aucune piste `auto` / `*-content` (l'ancien `auto` échoue) ; en étroit (≤ 640 px), la taille est la dernière colonne `auto`, alignée à droite dans les deux.
- **Données** — la réponse `/api/packs` simulée avec `fixed` ; `storage.css` lu comme texte.
- **Limites** — jsdom ne met rien en page : la règle est vérifiée, les pixels relèvent d'une capture. Un bouton de pack plus large que 8rem (« Libérer » au-delà d'environ 10 000 Mo) déborderait de sa colonne.
</details>

### `stockage : a server that measures nothing (or an older one) shows no « Livré avec le studio »`

Une réponse sans `fixed` (un serveur plus ancien, rien de mesuré) ne doit pas laisser un en-tête vide.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — l'en-tête reste caché et `#storage-fixed` n'a aucune ligne.
- **Données** — la réponse simulée avec `packs` seulement.
- **Limites** — un `fixed: []` vide prend le même chemin, pas essayé à part.
</details>
