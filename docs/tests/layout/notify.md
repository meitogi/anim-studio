> Français : [notify.fr.md](notify.fr.md)

# `test/layout/notify.test.mjs`

The desktop notifications : when the browser is asked, the switch, the end of a turn. Chapter : [README.md](README.md)

## `test/layout/notify.test.mjs`

Screen in jsdom : the real `index.html` and `web/notify.js` (imports dropped, `parseMessage` from `web/messages.js` given), with a stand-in `Notification` class that records what is shown and answers the permission request as the test says ; `document.hasFocus` and `localStorage` set per page.

### `on by default : the browser is asked at the first « Exporter » or message sent, once ; the switch turns them off, remembered`

Asking for permission at load is refused by browsers and annoys people ; asking at the first real action, once, is what keeps notifications usable.

<details><summary>Checks, data, limits</summary>

- **Checks** — `#notify-switch` is a `role="switch"`, on, nothing asked at load and nothing sent before permission ; the first message sent asks once, « Exporter » after it does not ask again ; `notify('Export terminé : exemple.webm', 'Enregistré dans /work/exports/exemple.webm')` shows exactly that title and body ; switching off stores `off` and sends nothing more ; a page with `off` stored asks nothing until switched on.
- **Data** — the stand-in `Notification` answering `granted` ; three pages : two with nothing stored, one with `off` stored.
- **Limits** — `notify()` is called directly, not through the app's events ; only title and body are recorded (no click, no close).
</details>

### `switch : a refusal shows « bloquées par le navigateur » and nothing is sent`

When the browser refuses, the person must see why nothing arrives, instead of a switch that looks on.

<details><summary>Checks, data, limits</summary>

- **Checks** — the request answered `denied` : asked once, switch off, `#notify-state` reads exactly `bloquées par le navigateur`, nothing sent ; switching again asks nothing and stores `off` ; a page with `denied` and `on` stored shows the switch off and the same text.
- **Data** — the stand-in's `permission` and `answer` options.
- **Limits** — a real browser's other states (a dismissed prompt) are not modelled.
</details>

### `switch : no Notification API, or no localStorage`

A browser without notifications, or with storage blocked, must not break the page.

<details><summary>Checks, data, limits</summary>

- **Checks** — without the API : switch `disabled`, text exactly `non prises en charge par ce navigateur` ; without storage : the switch is on by default, switching off stops sending (0 sent), on again sends 1.
- **Data** — `api: false` ; `localStorage` whose getter throws `SecurityError`.
- **Limits** — the `notify('x')` call without the API has no assertion : only that it does not throw.
</details>

### `end of turn : not focused and nothing running → one notification titled from the card`

The person who switched to another window must learn that the animation is ready, by its title.

<details><summary>Checks, data, limits</summary>

- **Checks** — user, deltas, a question, a tool, an Activité row running then done : nothing sent ; then a reply ending with `Animation prête : [Titre des nitrites](/animations/nitrites-s01-titre/)` and a `success` result send exactly `{ title: 'Animation prête : Titre des nitrites', body: '' }`.
- **Data** — `anim:server` events built by hand ; page not focused, permission `granted`.
- **Limits** — one turn, one card ; the body is checked empty, nothing more.
</details>

### `end of turn : focused, or a row still running → nothing ; no card → « Claude a fini » ; a plan`

Notifying while the person is looking, or while a sub-agent still works, would be noise ; the title says what is ready.

<details><summary>Checks, data, limits</summary>

- **Checks** — focused : 0 sent ; a `task` row running : 0 sent ; then `Corrigé.` gives `Claude a fini`, a `Plan prêt : [Les nitrites](/videos/nitrites/PLAN.md)` card gives `Plan prêt : Les nitrites` ; with `off` stored : 0 sent.
- **Data** — two pages with different focus and storage ; the `document.hasFocus` stub.
- **Limits** — titles only, not bodies ; the focus is the stub's value, not a real window blur.
</details>

### `another session ends its turn : « Claude a fini » named by its rail title, tagged once per session ; not the session shown, not when focused`

With several sessions running, the person must know which one finished, and get one notification per session, not a pile.

<details><summary>Checks, data, limits</summary>

- **Checks** — sessions A and B running, then stopped while A is shown : exactly `{ title: 'Claude a fini', body: 'Logo animé', tag: 'turn-B' }` ; C stopping while focused sends nothing ; the shown session A finishing its turn sends `{ title: 'Claude a fini', body: 'Titre des nitrites', tag: 'turn-A' }`.
- **Data** — two `button.session-open` in the rail, made by the test with `title` `Titre des nitrites` and `Logo animé` ; `status` messages.
- **Limits** — the rail titles come from buttons the test writes, not from the real rail ; C, which has no button, is only tried while focused.
</details>

### `turnTitle : the last card of the turn wins ; a card inside a code block is code`

The title must name the right thing when a reply holds several cards, or shows a card as an example in code.

<details><summary>Checks, data, limits</summary>

- **Checks** — an animation card then a plan card gives `Plan prêt : Suite` ; the card inside a code fence gives `Claude a fini` ; a failed row does not hold the notification back : `Animation prête : Titre des nitrites`.
- **Data** — `turnTitle` from the page, texts as literals.
- **Limits** — rows carry only `state` ; empty text is not tried.
</details>
