> Français : [storage-dom.fr.md](storage-dom.fr.md)

# `test/packs/storage-dom.test.mjs`

Paramètres › Stockage, the screen that lists the installed packs and frees space.
Chapter : [README.md](README.md)

## `test/packs/storage-dom.test.mjs`

Screen in jsdom : the real `web/index.html` with `web/storage.js` ; `fetch` is a stub that lists two
packs and drops one on DELETE, `confirmBox` a stub that records the question. The packs : `rapier`
(27.1 MB, last used 41 days ago, imported by `des`, proposed) and `dotlottie` (5.6 MB, used today,
imported by none).

### `stockage : the tab, a line per pack, the proposed one first with « Libérer N Mo »`

The person must see at a glance what takes space, what is worth freeing, and who uses it on hover.

<details><summary>Checks, data, limits</summary>

- **Checks** — the tab reads `Stockage` and nothing is fetched before it shows ; the lines are
  `Physique Rapier · 27,1 Mo · servi il y a 41 j · Libérer 27,1 Mo` then `dotLottie · 5,6 Mo · servi
  aujourd’hui · Retirer` ; the first has class `propose` and a hover text `Installé le …`, its two
  packages, `Importé par : des` ; the second says `Aucune animation ne l’importe` ; the total reads
  `2 packs · 32,7 Mo` ; every remove button is a thin `link`.
- **Data** — the two packs above, dated from the real clock.
- **Limits** — jsdom : the class `link` is checked, not how the button looks.
</details>

### `stockage : an unused pack goes in one click ; one an animation imports asks first, naming it`

Removing a pack nobody uses must be quick ; removing one an animation needs must warn first.

<details><summary>Checks, data, limits</summary>

- **Checks** — removing dotLottie asks nothing, sends `DELETE /api/packs/dotlottie`, says `dotLottie
  retiré : 5,6 Mo libérés.` ; removing rapier asks `Retirer Physique Rapier ?` with `des l’importe :
  Claude le réinstallera la prochaine fois qu’il y travaillera (quelques secondes).` and « Retirer »,
  sends its DELETE, and the total reads `Aucun pack installé. Claude en installe un quand une
  animation en a besoin.`.
- **Data** — the stub, its question answered yes.
- **Limits** — the stub's DELETE touches no disk.
</details>

### `stockage : Annuler keeps the pack`

Answering « Annuler » must really keep the pack.

<details><summary>Checks, data, limits</summary>

- **Checks** — with the question answered no, no DELETE is sent and both lines stay.
- **Data** — the stub, its question answered no.
- **Limits** — tried on the imported pack only.
</details>

### `stockage : sizes and last use in words`

Sizes and dates must read as the screen's French words, not raw numbers.

<details><summary>Checks, data, limits</summary>

- **Checks** — `megabytes(27149000)` is `27,1 Mo` ; at 2026-12-18 12:00, `lastUseText` gives `servi
  aujourd’hui` (4 hours before), `servi hier` (28 hours), `servi il y a 41 j`, and `jamais servi`
  for no date.
- **Data** — inline dates, a fixed « now ».
- **Limits** — the 24 h and 48 h edges are not tried.
</details>

### `stockage : what the studio ships, under the packs : greyed lines, no button, its total, what and where on hover`

Kev asked to see the storage of what cannot be removed (the core…) : it must read as part of the studio, not as one more pack.

<details><summary>Checks, data, limits</summary>

- **Checks** — three `fixed` lines under the packs, `[name, size]` only (`anim-studio 0.2.0` 2,6 Mo, `Boîte à outils` 360,4 Mo, `Claude Code` 711,3 Mo), class `fixed`, no button ; the first line's full hover text ; the head « Livré avec le studio, ne se retire pas · 1,07 Go » ; the packs and their total unchanged.
- **Data** — a faked `/api/packs` answer with `fixed`.
- **Limits** — the grey and the columns are CSS : a capture shows them.
</details>

### `stockage : the packs and « Livré avec le studio » are two lists of the same columns, none sized by its content (their sizes end in one column)`

At 1440 px the sizes of « Livré avec le studio » ended 46 px right of the packs' : the button column was sized by its content, and that list has no button.

<details><summary>Checks, data, limits</summary>

- **Checks** — `#storage-list` and `#storage-fixed` both carry `.storage-list` ; its wide columns are `minmax(0, 1fr) 5.5rem 8.5rem 8rem`, no `auto` / `*-content` track (the old `auto` fails it) ; narrow (≤ 640 px), the size is the last column `auto`, right-aligned in both.
- **Data** — the faked `/api/packs` answer with `fixed` ; `storage.css` read as text.
- **Limits** — jsdom lays nothing out : the rule is checked, the pixels are for a capture. A pack button wider than 8rem (« Libérer » over about 10 000 Mo) would spill past its column.
</details>

### `stockage : a server that measures nothing (or an older one) shows no « Livré avec le studio »`

An answer without `fixed` (an older server, nothing measured) must not leave an empty heading.

<details><summary>Checks, data, limits</summary>

- **Checks** — the head stays hidden and `#storage-fixed` has no line.
- **Data** — the faked answer with `packs` only.
- **Limits** — an empty `fixed: []` takes the same path, not tried apart.
</details>
