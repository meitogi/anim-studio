# The frame — data

Everything the frame keeps is in the browser ; it passes events between the page's modules, and
reads two lists. The page itself : [README.md](README.md).

## Kept

### `localStorage`

Every access is wrapped : a browser that refuses storage gets the defaults.

| Key | Value | Written by |
|---|---|---|
| `anim-studio.tabs` | `{ tabs: [{ id, kind, key, title, state, used, scroll }], active, seq }` ; a terminal's `state` is always `{}` | `save()` in `web/tabs.js`, at each change and on `pagehide` |
| `anim-studio.panelWidth` | the panel's share of the row, `"25"` to `"75"` (45 by default) | the splitter, `web/layout.js` |
| `anim-studio.panelMode` | `"wide"` or `"beside"` | « Afficher en grand » (`?grand` in an address does not write it) |
| `anim-studio.rail` | `"collapsed"` or `"open"` | the rail's fold button |
| `anim-studio.shortcuts` | your own keys only, `{ "<action>": "<key>" }` ; a key back to its default is removed | `web/shortcuts.js` |
| `anim-studio.notify` | `"on"` or `"off"` ; absent means on | the Notifications switch |

```json
{ "tabs": [{ "id": "t3", "kind": "animation", "key": "ouverture-3d", "title": "Ouverture 3D", "state": {}, "used": 5 }], "active": "t3", "seq": 3 }
```

### `sessionStorage` — `anim-studio.steps`

`{ steps: [{ id, kind, title, open, wide, sub }], cur, closed: { "<tab id>": { tab, index } } }` :
the steps of this browser tab (they survive a reload, not a new browser tab). `sub` is a
Fichiers place ; a step with the panel closed is titled « Chat ». A closed tab no step can reach
is forgotten.

### Browser history — `history.state`

`{ n, scroll, card }` : the step's index, the scroll positions of the panel, the Galerie card
selected.

## Passed

### Read

`GET /api/animations` and `GET /api/pages` for the « + » list (`name`, `title`, `mtime` ; a
failure gives an empty list).

### Addresses

`/galerie`, `/videos[/<sujet>]`, `/pages`, `/page/<nom>`, `/skills`, `/terminal`,
`/animation/<nom>`, `/fichiers/<chemin>` (a final `/` for a folder), `/editeur/<chemin>`,
`/session/<id>` ; `?racine=claude`, `?grand`, `?session=<uuid>`. The server answers each with
`index.html`.

### Events on `document`

| Event | Detail | From → to |
|---|---|---|
| `anim:tab` | `{ tab, keep }` | the panel → the shown view |
| `anim:tab-leave`, `anim:tab-close` | `{ tab }` | the panel → the view that held it |
| `anim:tabs-empty` | — | the panel → the frame (closes the panel) |
| `anim:open-tab` | `{ kind, key }` | « + », a Galerie card → the frame |
| `anim:moved` | — | the frame, Fichiers → the router (one step) |
| `anim:shortcut` | the action's id | the keys → Aperçu |
| `anim:settings` | the Paramètres tab to open | the token badge, the unlock → Paramètres |

From the preview origin, only `anim:ready` is read (`width`, `height`, `duration`), for the
format and length on a chat card.
