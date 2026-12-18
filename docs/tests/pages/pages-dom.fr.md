> English : [pages-dom.md](pages-dom.md)

# `test/pages/pages-dom.test.mjs`

Le côté studio des pages : la carte et la liste. Chapitre : [README.fr.md](README.fr.md)

## `test/pages/pages-dom.test.mjs`

Écran dans jsdom : le vrai `index.html` à `http://127.0.0.1:26300/` avec `copy.js`, `app.js`,
`layout.js`, `pages.js` et `messages.js` (onglets par `test/tabs-dom.mjs`), `/api/pages`, l'aperçu et
le WebSocket simulés.

### `« Page prête » card : no live thumbnail, opens the page in its own tab of the side panel`

Quand Claude finit une page, sa carte doit l'ouvrir à côté du chat, dans un bac à sable, et dire si
elle est ouverte.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — la carte n'a pas d'iframe, vignette `PAGE`, info `pages/notes/` ; son bouton affiche
  `Ouvrir à côté ›` puis `Ouvert à côté` ; le clic crée `iframe.page-frame[data-page="notes"]` dans
  le panneau latéral affiché, onglet `page:notes` sélectionné, src
  `http://127.0.0.1:26301/pages/notes/`, sandbox exactement
  `allow-scripts allow-same-origin allow-forms allow-downloads` ; fermer l'onglet retire le cadre et
  le bouton redevient `Ouvrir à côté ›`.
- **Données** — `resultCard({ type: 'page', title: 'Carnet', name: 'notes' })`.
- **Limites** — le cadre ne se charge jamais : il est comparé par son `src` ; tout jeton de sandbox
  ajouté fait échouer le test, exprès.
</details>

### `Pages tab : the list from /api/pages, a click opens the page`

L'onglet Pages doit lister ce que Claude a fait et ouvrir une page au clic.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — après `refresh()`, un `.page-item` avec `Carnet` et `pages/notes/` ; le clic fait de
  `notes` la page courante, l'onglet affiche `Carnet`, la liste reste affichée.
- **Données** — `/api/pages` qui répond `[{ name: 'notes', title: 'Carnet' }]`.
- **Limites** — une seule page : l'ordre et une page sans titre ne sont pas essayés.
</details>
