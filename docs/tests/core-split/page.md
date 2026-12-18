> Français : [page.fr.md](page.fr.md)

# `test/core-split/page.test.mjs`

The version line in the header and the update panel.
Chapter : [README.md](README.md)

## `test/core-split/page.test.mjs`

Screen in jsdom : the real `web/index.html` with `web/update.js` and `web/version.js` ; `fetch` is a
stub answering `/api/info` (app 0.2.0, core 1.0.0), `/_gateway/version` and `/_gateway/update`, and
recording every request. The offer : 0.2.1, 899 013 bytes, two lines of notes.

### `header : « anim-studio 0.2.0 » on one line, core on hover, nothing under it ; a click leads to Aide › Lancer`

The header must show one short version line, with core's number on hover and both numbers copyable
from the Aide.

<details><summary>Checks, data, limits</summary>

- **Checks** — the brand reads `anim-studio 0.2.0` with one element beside the name ; `#version` is
  a button titled `anim-studio core 1.0.0` ; the note is hidden ; a click sends `anim:help` with
  `launch` ; the Aide's line reads `anim-studio 0.2.0 · anim-studio core 1.0.0` and « Copier » copies
  that text.
- **Data** — the fetch stub ; a recording clipboard.
- **Limits** — the Aide panel itself is not loaded, only its event is caught.
</details>

### `header : a gateway from another core shows the note, now engine ↔ gateway`

When the gateway and the engine come from different installs, the person must be told to run the
install again.

<details><summary>Checks, data, limits</summary>

- **Checks** — a gateway answering `0.1.4` shows the note `Le moteur et la passerelle ne viennent pas
  de la même version : relance l’installation.`.
- **Data** — the stub with gateway version `0.1.4`.
- **Limits** — one mismatch tried, the gateway older.
</details>

### `update : the chip opens the panel — version, size, « le moteur ne change pas », what changes ; « Plus tard » closes it`

The person must see what an update is before taking it : version, size, that the engine stays, the
notes.

<details><summary>Checks, data, limits</summary>

- **Checks** — the chip reads `Mise à jour disponible (0.2.1)` ; the panel title reads `anim-studio
  0.2.1 · 0,9 Mo · le moteur ne change pas`, the notes `· Recherche dans les skills.\n· Export
  corrigé.` ; the buttons are « Plus tard » and « Mettre à jour », both shown ; « Plus tard » closes
  it and nothing is POSTed ; GitHub's tags URL is not asked.
- **Data** — the 0.2.1 offer.
- **Limits** — the GitHub check looks for one exact URL : a call to another GitHub URL would pass.
</details>

### `update : while Claude works the update waits for the end of its answer, then asks the gateway`

An update restarts the server : it must not cut Claude off in the middle of an answer.

<details><summary>Checks, data, limits</summary>

- **Checks** — with a running session, « Mettre à jour » shows `Claude travaille : la mise à jour se
  fera à la fin de sa réponse.` and POSTs nothing ; once the session stops, `POST /_gateway/update`
  is sent and the line reads `anim-studio 0.2.1 installé. Redémarrage…`.
- **Data** — `anim:sessions` events sent by the test.
- **Limits** — one session ; the reload after the restart is the `waitRestart` test's.
</details>

### `update : a refusal says why in French, nothing else happens ; a release for another core shows no button`

A refused update must say why in plain French, and an update needing another engine must not be
offered.

<details><summary>Checks, data, limits</summary>

- **Checks** — a 422 `signature` shows the page's own `REFUSALS.signature` and the first button
  becomes « Fermer » ; an offer for core `^2.0.0` titles `anim-studio 0.2.1 · demande le moteur
  ^2.0.0`, hides « Mettre à jour » and shows `REFUSALS.core`.
- **Data** — the stubbed POST answer ; an incompatible offer.
- **Limits** — the expected texts are read from the page's `REFUSALS` : a wrong sentence there would
  pass ; two refusals of all the codes.
</details>

### `update : no newer signed release → no chip, the tags are not asked ; no key in core → GitHub tags as in 0.1`

No chip without a newer release ; and a core without a key still finds new versions the 0.1 way.

<details><summary>Checks, data, limits</summary>

- **Checks** — an offer at the installed version leaves the chip hidden ; `releaseFrom` gives `null`
  when 0.2.1 is installed, the offer when 0.2.0 is ; with `enabled: false`, a request to
  `api.github.com` is made.
- **Data** — variants of the offer.
- **Limits** — « the tags are not asked » is in the name, not asserted in the first case ; the
  GitHub request is started, never answered.
</details>

### `waitRestart : polls /api/info through the restart, reloads once the new app answers`

After an update the page must reload once, only when the new version answers, not on the old one.

<details><summary>Checks, data, limits</summary>

- **Checks** — over the answers error, error, 0.2.0, 0.2.1, `reload` runs once after 4 calls ;
  `sizeFr` gives `0,9 Mo` and `12,3 Mo`.
- **Data** — a scripted fetch.
- **Limits** — `reload` is a counter ; a new version that never answers (a timeout) is not tried.
</details>
