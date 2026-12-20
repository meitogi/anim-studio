# Features

<!-- Written by `node scripts/feature-map.mjs --write` from features.json : edit the map, not this page. -->

anim-studio by feature, as its user sees it. Each file of `server/`, `web/`, `runtime/`,
`gateway/`, `template/` and `scripts/` belongs to one feature or to « shared » :
[features.json](features.json) is the map, `node scripts/feature-map.mjs --check` fails when a
file is in none. A feature keeps its page, schema and data model in `docs/features/<feature>/`,
and its tests in `test/<feature>/` ; the shape of a page : [PAGE-FORMAT.md](PAGE-FORMAT.md). Words of the
screens : [GLOSSARY.md](GLOSSARY.md). The same pages drawn on the studio's screen, three levels each :
the atlas, `wtf docs atlas` (or `node scripts/atlas.mjs`) from the app's folder.

| Feature | On screen | What it is |
|---|---|---|
| [chat](#chat) | Chat | Write to Claude, read its replies, answer its questions, stop it ; up to three sessions work at once. |
| [projects](#projects) | Sessions (the left rail), Projets | The list of sessions, grouped by project ; each project has its own CLAUDE.md ; move, rename, delete. |
| [session-gate](#session-gate) | The chips under the prompt box, « Conversation trop longue », the notice in place of the prompt box | How full the session is : context gauge, 5-hour and weekly limits, cache clock ; a cold, long or example session asks for one click before text, and every session keeps its draft. |
| [token-pin](#token-pin) | Paramètres › Token, the « Pas de token » badge, « Déverrouiller le studio » | The Claude Code token : pasted in the page, checked, held in the server's memory only ; kept encrypted in the browser behind a code when asked. |
| [gallery](#gallery) | Galerie | Every animation of work/animations as a still card : search, sort, open, delete. |
| [preview](#preview) | Aperçu, Réglages | One animation played beside the chat : timeline, background, format, and the settings it declares. |
| [export](#export) | Exporter, Exports | An animation encoded to MP4 or transparent WebM in the browser, with motion blur, through a queue. |
| [files](#files) | Fichiers | Browse, edit, upload, download and delete in work/ and in Claude's home. |
| [pages](#pages) | Pages | Small web tools Claude makes in work/pages, each in its own tab, with a guarded way into the studio. |
| [plans](#plans) | Vidéos | A video plan (PLAN.md) shown sequence by sequence, each with « Créer cette animation ». |
| [examples](#examples) | The « Exemples » project | The animations and conversations a fresh studio ships with, delivered once. |
| [skills](#skills) | Skills | Claude's skills in their own tab : list, editor, and a studio update's newer version to compare, take or ignore. |
| [network](#network) | Sites autorisés | The gateway : Claude's only way out, an allowlist of hosts, and the page where a refused site is allowed. |
| [terminal](#terminal) | Terminal | Claude Code itself in a terminal tab, on the same sessions as the chat. |
| [version](#version) | The version under the name, Aide | The version shown, the update check, and Aide : commands, installed libraries, links. |
| [core-split](#core-split) | The update chip in the header and its « Mettre à jour » panel | anim-studio core (the engine) and the app, two version numbers ; the app updated alone from the page : a signed archive the gateway checks and writes into a volume, the launcher runs the newest valid app. |
| [packs](#packs) | Paramètres › Stockage | Libraries Claude installs on demand into a store outside the image (one command), remembered, resolved by the preview and the build check after the toolkit ; the Storage view shows size and last use and removes one in a click. |
| [layout](#layout) | The panel and its tabs, Paramètres | The page's frame : side panel, tabs, « en grand », addresses and Back / Forward, shortcuts, notifications. |

## chat

Write to Claude, read its replies, answer its questions, stop it ; up to three sessions work at once.

- **Files** : [server/chat.mjs](../../server/chat.mjs) · [web/messages.js](../../web/messages.js) · [web/mentions.js](../../web/mentions.js) · [web/mentions.css](../../web/mentions.css)
- **Tests that name them** (27) : [test/chat/chat-activity.test.mjs](../../test/chat/chat-activity.test.mjs) · [test/chat/chat-background.test.mjs](../../test/chat/chat-background.test.mjs) · [test/chat/markdown-dom.test.mjs](../../test/chat/markdown-dom.test.mjs) · [test/chat/mention.test.mjs](../../test/chat/mention.test.mjs) · [test/chat/mentions.test.mjs](../../test/chat/mentions.test.mjs) · [test/chat/messages-pages.test.mjs](../../test/chat/messages-pages.test.mjs) · [test/chat/messages.test.mjs](../../test/chat/messages.test.mjs) · [test/layout/layout-views.test.mjs](../../test/layout/layout-views.test.mjs) · [test/layout/notify.test.mjs](../../test/layout/notify.test.mjs) · [test/layout/router.test.mjs](../../test/layout/router.test.mjs) · [test/layout/settings.test.mjs](../../test/layout/settings.test.mjs) · [test/pages/page-bridge.test.mjs](../../test/pages/page-bridge.test.mjs) · [test/pages/pages-dom.test.mjs](../../test/pages/pages-dom.test.mjs) · [test/preview/process.test.mjs](../../test/preview/process.test.mjs) · [test/projects/chat-projects.test.mjs](../../test/projects/chat-projects.test.mjs) · [test/projects/projects-dom.test.mjs](../../test/projects/projects-dom.test.mjs) · [test/projects/rail.test.mjs](../../test/projects/rail.test.mjs) · [test/projects/sessions.test.mjs](../../test/projects/sessions.test.mjs) · [test/session-gate/activity-page.test.mjs](../../test/session-gate/activity-page.test.mjs) · [test/session-gate/drafts.test.mjs](../../test/session-gate/drafts.test.mjs) · [test/session-gate/gate-page.test.mjs](../../test/session-gate/gate-page.test.mjs) · [test/session-gate/limits.test.mjs](../../test/session-gate/limits.test.mjs) · [test/session-gate/recap.test.mjs](../../test/session-gate/recap.test.mjs) · [test/shared/atlas.test.mjs](../../test/shared/atlas.test.mjs) · [test/shared/server.test.mjs](../../test/shared/server.test.mjs) · [test/token-pin/token.test.mjs](../../test/token-pin/token.test.mjs) · [test/token-pin/unlock-dom.test.mjs](../../test/token-pin/unlock-dom.test.mjs)
- **In the 0.1 docs** : [README.md#the-studio-in-short](../../README.md#the-studio-in-short) · [docs/STACK.md#claude-agent-sdk](../../docs/STACK.md#claude-agent-sdk) · [docs/STACK.md#from-a-chat-message-to-a-video](../../docs/STACK.md#from-a-chat-message-to-a-video)

## projects

The list of sessions, grouped by project ; each project has its own CLAUDE.md ; move, rename, delete.

- **Files** : [server/projects.mjs](../../server/projects.mjs) · [server/sessions.mjs](../../server/sessions.mjs) · [web/projects.js](../../web/projects.js) · [web/projects.css](../../web/projects.css)
- **Tests that name them** (8) : [test/gallery/gallery-scale.test.mjs](../../test/gallery/gallery-scale.test.mjs) · [test/projects/chat-projects.test.mjs](../../test/projects/chat-projects.test.mjs) · [test/projects/projects-dom.test.mjs](../../test/projects/projects-dom.test.mjs) · [test/projects/projects.test.mjs](../../test/projects/projects.test.mjs) · [test/projects/rail-order.test.mjs](../../test/projects/rail-order.test.mjs) · [test/projects/rail.test.mjs](../../test/projects/rail.test.mjs) · [test/projects/sessions.test.mjs](../../test/projects/sessions.test.mjs) · [test/session-gate/rule.test.mjs](../../test/session-gate/rule.test.mjs)
- **In the 0.1 docs** : [README.md#the-studio-in-short](../../README.md#the-studio-in-short)

## session-gate

How full the session is : context gauge, 5-hour and weekly limits, cache clock ; a cold, long or example session asks for one click before text, and every session keeps its draft.

- **Files** : [web/activity.js](../../web/activity.js) · [web/activity.css](../../web/activity.css) · [web/gate-rule.js](../../web/gate-rule.js) · [web/gate.js](../../web/gate.js) · [web/gate.css](../../web/gate.css) · [web/drafts.js](../../web/drafts.js) · [web/usage-help.js](../../web/usage-help.js)
- **Tests that name them** (7) : [test/pages/page-bridge.test.mjs](../../test/pages/page-bridge.test.mjs) · [test/session-gate/activity-page.test.mjs](../../test/session-gate/activity-page.test.mjs) · [test/session-gate/aide.test.mjs](../../test/session-gate/aide.test.mjs) · [test/session-gate/drafts.test.mjs](../../test/session-gate/drafts.test.mjs) · [test/session-gate/gate-page.test.mjs](../../test/session-gate/gate-page.test.mjs) · [test/session-gate/rule.test.mjs](../../test/session-gate/rule.test.mjs) · [test/version/help.test.mjs](../../test/version/help.test.mjs)
- **In the 0.1 docs** : [docs/features/session-gate/README.md](../../docs/features/session-gate/README.md) · [README.md#the-studio-in-short](../../README.md#the-studio-in-short)

## token-pin

The Claude Code token : pasted in the page, checked, held in the server's memory only ; kept encrypted in the browser behind a code when asked.

- **Files** : [server/token.mjs](../../server/token.mjs) · [web/vault.js](../../web/vault.js) · [web/unlock.js](../../web/unlock.js) · [web/unlock.css](../../web/unlock.css)
- **Tests that name them** (5) : [test/preview/process.test.mjs](../../test/preview/process.test.mjs) · [test/shared/server.test.mjs](../../test/shared/server.test.mjs) · [test/token-pin/token.test.mjs](../../test/token-pin/token.test.mjs) · [test/token-pin/unlock-dom.test.mjs](../../test/token-pin/unlock-dom.test.mjs) · [test/token-pin/vault.test.mjs](../../test/token-pin/vault.test.mjs)
- **In the 0.1 docs** : [docs/features/token-pin/README.md](../../docs/features/token-pin/README.md) · [docs/features/token-pin/SECURITY.md](../../docs/features/token-pin/SECURITY.md) · [README.md#first-run](../../README.md#first-run) · [README.md#security](../../README.md#security) · [README.md#if-you-think-your-token-leaked](../../README.md#if-you-think-your-token-leaked) · [docs/STACK.md#the-token](../../docs/STACK.md#the-token)

## gallery

Every animation of work/animations as a still card : search, sort, open, delete.

- **Files** : [server/gallery.mjs](../../server/gallery.mjs) · [web/gallery.js](../../web/gallery.js) · [web/gallery.css](../../web/gallery.css) · [web/thumbs.js](../../web/thumbs.js) · [template/animations/exemple/](../../template/animations/exemple/)
- **Tests that name them** (9) : [test/chat/mention.test.mjs](../../test/chat/mention.test.mjs) · [test/gallery/gallery-scale.test.mjs](../../test/gallery/gallery-scale.test.mjs) · [test/gallery/gallery.test.mjs](../../test/gallery/gallery.test.mjs) · [test/layout/router.test.mjs](../../test/layout/router.test.mjs) · [test/packs/isolation.test.mjs](../../test/packs/isolation.test.mjs) · [test/packs/resolve.test.mjs](../../test/packs/resolve.test.mjs) · [test/pages/pages.test.mjs](../../test/pages/pages.test.mjs) · [test/preview/params-api.test.mjs](../../test/preview/params-api.test.mjs) · [test/preview/postcss-config.test.mjs](../../test/preview/postcss-config.test.mjs)
- **In the 0.1 docs** : [README.md#the-studio-in-short](../../README.md#the-studio-in-short) · [docs/STACK.md#vite](../../docs/STACK.md#vite)

## preview

One animation played beside the chat : timeline, background, format, and the settings it declares.

- **Files** : [web/preview.js](../../web/preview.js) · [web/params.js](../../web/params.js) · [web/params.css](../../web/params.css) · [server/params.mjs](../../server/params.mjs) · [server/preview.mjs](../../server/preview.mjs) · [server/preview-child.mjs](../../server/preview-child.mjs) · [runtime/anim-runtime.js](../../runtime/anim-runtime.js) · [runtime/check.mjs](../../runtime/check.mjs) · [runtime/vite.config.mjs](../../runtime/vite.config.mjs)
- **Tests that name them** (13) : [test/chat/mention.test.mjs](../../test/chat/mention.test.mjs) · [test/export/export-preview.test.mjs](../../test/export/export-preview.test.mjs) · [test/gallery/gallery.test.mjs](../../test/gallery/gallery.test.mjs) · [test/layout/shortcuts.test.mjs](../../test/layout/shortcuts.test.mjs) · [test/packs/resolve.test.mjs](../../test/packs/resolve.test.mjs) · [test/preview/check-slow-build.test.mjs](../../test/preview/check-slow-build.test.mjs) · [test/preview/check.test.mjs](../../test/preview/check.test.mjs) · [test/preview/params-api.test.mjs](../../test/preview/params-api.test.mjs) · [test/preview/params-dom.test.mjs](../../test/preview/params-dom.test.mjs) · [test/preview/params-runtime.test.mjs](../../test/preview/params-runtime.test.mjs) · [test/preview/preview-goto.test.mjs](../../test/preview/preview-goto.test.mjs) · [test/preview/preview-tabs.test.mjs](../../test/preview/preview-tabs.test.mjs) · [test/preview/process.test.mjs](../../test/preview/process.test.mjs)
- **In the 0.1 docs** : [README.md#the-studio-in-short](../../README.md#the-studio-in-short) · [docs/STACK.md#runtimes](../../docs/STACK.md#runtimes)

## export

An animation encoded to MP4 or transparent WebM in the browser, with motion blur, through a queue.

- **Files** : [web/export.js](../../web/export.js) · [web/queue.js](../../web/queue.js) · [web/queue.css](../../web/queue.css) · [web/blur.js](../../web/blur.js)
- **Tests that name them** (3) : [test/export/blur.test.mjs](../../test/export/blur.test.mjs) · [test/export/export-preview.test.mjs](../../test/export/export-preview.test.mjs) · [test/export/queue.test.mjs](../../test/export/queue.test.mjs)
- **In the 0.1 docs** : [README.md#the-studio-in-short](../../README.md#the-studio-in-short) · [docs/STACK.md#mediabunny](../../docs/STACK.md#mediabunny) · [docs/STACK.md#ffmpeg](../../docs/STACK.md#ffmpeg)

## files

Browse, edit, upload, download and delete in work/ and in Claude's home.

- **Files** : [server/files.mjs](../../server/files.mjs) · [web/files.js](../../web/files.js) · [web/files.css](../../web/files.css)
- **Tests that name them** (11) : [test/chat/mention.test.mjs](../../test/chat/mention.test.mjs) · [test/chat/mentions.test.mjs](../../test/chat/mentions.test.mjs) · [test/files/files-roots.test.mjs](../../test/files/files-roots.test.mjs) · [test/files/files-search.test.mjs](../../test/files/files-search.test.mjs) · [test/files/files-text.test.mjs](../../test/files/files-text.test.mjs) · [test/files/files.test.mjs](../../test/files/files.test.mjs) · [test/files/protected-writes.test.mjs](../../test/files/protected-writes.test.mjs) · [test/files/upload-overwrite.test.mjs](../../test/files/upload-overwrite.test.mjs) · [test/layout/router.test.mjs](../../test/layout/router.test.mjs) · [test/pages/page-guard.test.mjs](../../test/pages/page-guard.test.mjs) · [test/projects/projects-dom.test.mjs](../../test/projects/projects-dom.test.mjs)
- **In the 0.1 docs** : [README.md#the-two-folders](../../README.md#the-two-folders) · [README.md#the-studio-in-short](../../README.md#the-studio-in-short)

## pages

Small web tools Claude makes in work/pages, each in its own tab, with a guarded way into the studio.

- **Files** : [server/pages.mjs](../../server/pages.mjs) · [server/page-guard.mjs](../../server/page-guard.mjs) · [web/pages.js](../../web/pages.js) · [web/pages.css](../../web/pages.css) · [web/page-bridge.js](../../web/page-bridge.js) · [runtime/pages-runtime.js](../../runtime/pages-runtime.js) · [template/pages/exemple/](../../template/pages/exemple/)
- **Tests that name them** (11) : [test/files/protected-writes.test.mjs](../../test/files/protected-writes.test.mjs) · [test/gallery/gallery.test.mjs](../../test/gallery/gallery.test.mjs) · [test/layout/layout-views.test.mjs](../../test/layout/layout-views.test.mjs) · [test/layout/router.test.mjs](../../test/layout/router.test.mjs) · [test/packs/api.test.mjs](../../test/packs/api.test.mjs) · [test/pages/page-bridge.test.mjs](../../test/pages/page-bridge.test.mjs) · [test/pages/page-guard.test.mjs](../../test/pages/page-guard.test.mjs) · [test/pages/pages-dom.test.mjs](../../test/pages/pages-dom.test.mjs) · [test/pages/pages.test.mjs](../../test/pages/pages.test.mjs) · [test/skills/api.test.mjs](../../test/skills/api.test.mjs) · [test/token-pin/unlock-dom.test.mjs](../../test/token-pin/unlock-dom.test.mjs)
- **In the 0.1 docs** : [README.md#the-studio-in-short](../../README.md#the-studio-in-short) · [README.md#security](../../README.md#security) · [docs/STACK.md#runtimes](../../docs/STACK.md#runtimes)

## plans

A video plan (PLAN.md) shown sequence by sequence, each with « Créer cette animation ».

- **Files** : [server/plans.mjs](../../server/plans.mjs) · [web/plans.js](../../web/plans.js) · [web/plans.css](../../web/plans.css)
- **Tests that name them** (2) : [test/chat/markdown-dom.test.mjs](../../test/chat/markdown-dom.test.mjs) · [test/plans/plans.test.mjs](../../test/plans/plans.test.mjs)
- **In the 0.1 docs** : [README.md#the-studio-in-short](../../README.md#the-studio-in-short) · [docs/PLAN-FORMAT.md](../../docs/PLAN-FORMAT.md)

## examples

The animations and conversations a fresh studio ships with, delivered once.

- **Files** : [server/examples.mjs](../../server/examples.mjs) · [template/examples/](../../template/examples/) · [scripts/clean-transcript.mjs](../../scripts/clean-transcript.mjs)
- **Tests that name them** (3) : [test/examples/examples-shipped.test.mjs](../../test/examples/examples-shipped.test.mjs) · [test/examples/examples.test.mjs](../../test/examples/examples.test.mjs) · [test/projects/rail-order.test.mjs](../../test/projects/rail-order.test.mjs)
- **In the 0.1 docs** : [docs/EXAMPLES.md](../../docs/EXAMPLES.md) · [docs/EXAMPLES-SIX.md](../../docs/EXAMPLES-SIX.md) · [docs/EXAMPLES-SHOWCASE.md](../../docs/EXAMPLES-SHOWCASE.md)

## skills

Claude's skills in their own tab : list, editor, and a studio update's newer version to compare, take or ignore.

- **Files** : [server/skills.mjs](../../server/skills.mjs) · [template/.claude/](../../template/.claude/) · [web/diff.js](../../web/diff.js) · [web/skills.css](../../web/skills.css) · [web/skills.js](../../web/skills.js)
- **Tests that name them** (6) : [test/files/protected-writes.test.mjs](../../test/files/protected-writes.test.mjs) · [test/preview/check-slow-build.test.mjs](../../test/preview/check-slow-build.test.mjs) · [test/preview/check.test.mjs](../../test/preview/check.test.mjs) · [test/skills/api.test.mjs](../../test/skills/api.test.mjs) · [test/skills/diff.test.mjs](../../test/skills/diff.test.mjs) · [test/skills/tab-dom.test.mjs](../../test/skills/tab-dom.test.mjs)
- **In the 0.1 docs** : [docs/features/skills/README.md](../../docs/features/skills/README.md) · [README.md#the-two-folders](../../README.md#the-two-folders)

## network

The gateway : Claude's only way out, an allowlist of hosts, and the page where a refused site is allowed.

- **Files** : [gateway/](../../gateway/)
- **Tests that name them** (7) : [test/core-split/archive.test.mjs](../../test/core-split/archive.test.mjs) · [test/core-split/core-inputs.test.mjs](../../test/core-split/core-inputs.test.mjs) · [test/core-split/release.test.mjs](../../test/core-split/release.test.mjs) · [test/core-split/update.test.mjs](../../test/core-split/update.test.mjs) · [test/network/gateway.test.mjs](../../test/network/gateway.test.mjs) · [test/packs/isolation.test.mjs](../../test/packs/isolation.test.mjs) · [test/version/version.test.mjs](../../test/version/version.test.mjs)
- **In the 0.1 docs** : [README.md#security](../../README.md#security) · [docs/STACK.md#the-two-containers](../../docs/STACK.md#the-two-containers) · [docs/STACK.md#gateway](../../docs/STACK.md#gateway) · [docs/SECCOMP.md](../../docs/SECCOMP.md)

## terminal

Claude Code itself in a terminal tab, on the same sessions as the chat.

- **Files** : [server/terminal.mjs](../../server/terminal.mjs) · [web/terminal.js](../../web/terminal.js) · [web/terminal.css](../../web/terminal.css)
- **Tests that name them** (2) : [test/layout/layout-views.test.mjs](../../test/layout/layout-views.test.mjs) · [test/terminal/terminal.test.mjs](../../test/terminal/terminal.test.mjs)
- **In the 0.1 docs** : [README.md#the-studio-in-short](../../README.md#the-studio-in-short) · [docs/STACK.md#xtermjs-and-node-pty](../../docs/STACK.md#xtermjs-and-node-pty)

## version

The version shown, the update check, and Aide : commands, installed libraries, links.

- **Files** : [web/version.js](../../web/version.js) · [web/version.css](../../web/version.css) · [web/help.js](../../web/help.js) · [web/help.css](../../web/help.css)
- **Tests that name them** (7) : [test/core-split/page.test.mjs](../../test/core-split/page.test.mjs) · [test/network/gateway.test.mjs](../../test/network/gateway.test.mjs) · [test/session-gate/aide.test.mjs](../../test/session-gate/aide.test.mjs) · [test/version/help.test.mjs](../../test/version/help.test.mjs) · [test/version/install.test.mjs](../../test/version/install.test.mjs) · [test/version/readme.test.mjs](../../test/version/readme.test.mjs) · [test/version/version.test.mjs](../../test/version/version.test.mjs)
- **In the 0.1 docs** : [README.md#install](../../README.md#install) · [README.md#update](../../README.md#update) · [README.md#stop-logs-console](../../README.md#stop-logs-console)

## core-split

anim-studio core (the engine) and the app, two version numbers ; the app updated alone from the page : a signed archive the gateway checks and writes into a volume, the launcher runs the newest valid app.

- **Files** : [web/update.js](../../web/update.js) · [scripts/app-archive.mjs](../../scripts/app-archive.mjs) · [scripts/core-inputs.mjs](../../scripts/core-inputs.mjs) · [scripts/core-layers.mjs](../../scripts/core-layers.mjs)
- **Tests that name them** (6) : [test/core-split/archive.test.mjs](../../test/core-split/archive.test.mjs) · [test/core-split/core-inputs.test.mjs](../../test/core-split/core-inputs.test.mjs) · [test/core-split/page.test.mjs](../../test/core-split/page.test.mjs) · [test/core-split/release.test.mjs](../../test/core-split/release.test.mjs) · [test/core-split/update.test.mjs](../../test/core-split/update.test.mjs) · [test/packs/catalogue.test.mjs](../../test/packs/catalogue.test.mjs)
- **In the 0.1 docs** : [docs/features/core-split/README.md](../../docs/features/core-split/README.md) · [docs/features/core-split/DATA.md](../../docs/features/core-split/DATA.md)

## packs

Libraries Claude installs on demand into a store outside the image (one command), remembered, resolved by the preview and the build check after the toolkit ; the Storage view shows size and last use and removes one in a click.

- **Files** : [runtime/packs.json](../../runtime/packs.json) · [runtime/packs.mjs](../../runtime/packs.mjs) · [runtime/anim-pack.mjs](../../runtime/anim-pack.mjs) · [server/packs.mjs](../../server/packs.mjs) · [web/storage.js](../../web/storage.js) · [web/storage.css](../../web/storage.css)
- **Tests that name them** (8) : [test/packs/api.test.mjs](../../test/packs/api.test.mjs) · [test/packs/catalogue.test.mjs](../../test/packs/catalogue.test.mjs) · [test/packs/command.test.mjs](../../test/packs/command.test.mjs) · [test/packs/isolation.test.mjs](../../test/packs/isolation.test.mjs) · [test/packs/record.test.mjs](../../test/packs/record.test.mjs) · [test/packs/resolve.test.mjs](../../test/packs/resolve.test.mjs) · [test/packs/storage-dom.test.mjs](../../test/packs/storage-dom.test.mjs) · [test/preview/process.test.mjs](../../test/preview/process.test.mjs)
- **In the 0.1 docs** : [docs/features/packs/README.md](../../docs/features/packs/README.md) · [docs/features/packs/DATA.md](../../docs/features/packs/DATA.md) · [docs/LIBRARIES.md#packs](../../docs/LIBRARIES.md#packs)

## layout

The page's frame : side panel, tabs, « en grand », addresses and Back / Forward, shortcuts, notifications.

- **Files** : [web/layout.js](../../web/layout.js) · [web/layout.css](../../web/layout.css) · [web/tabs.js](../../web/tabs.js) · [web/tabs.css](../../web/tabs.css) · [web/router.js](../../web/router.js) · [web/shortcuts.js](../../web/shortcuts.js) · [web/settings.js](../../web/settings.js) · [web/settings.css](../../web/settings.css) · [web/notify.js](../../web/notify.js)
- **Tests that name them** (16) : [test/chat/mention.test.mjs](../../test/chat/mention.test.mjs) · [test/chat/mentions.test.mjs](../../test/chat/mentions.test.mjs) · [test/layout/layout-views.test.mjs](../../test/layout/layout-views.test.mjs) · [test/layout/notify.test.mjs](../../test/layout/notify.test.mjs) · [test/layout/router.test.mjs](../../test/layout/router.test.mjs) · [test/layout/settings.test.mjs](../../test/layout/settings.test.mjs) · [test/layout/shortcuts.test.mjs](../../test/layout/shortcuts.test.mjs) · [test/layout/tabs.test.mjs](../../test/layout/tabs.test.mjs) · [test/pages/page-bridge.test.mjs](../../test/pages/page-bridge.test.mjs) · [test/pages/pages-dom.test.mjs](../../test/pages/pages-dom.test.mjs) · [test/preview/preview-goto.test.mjs](../../test/preview/preview-goto.test.mjs) · [test/projects/projects-dom.test.mjs](../../test/projects/projects-dom.test.mjs) · [test/session-gate/aide.test.mjs](../../test/session-gate/aide.test.mjs) · [test/shared/server-routes.test.mjs](../../test/shared/server-routes.test.mjs) · [test/token-pin/unlock-dom.test.mjs](../../test/token-pin/unlock-dom.test.mjs) · [test/version/help.test.mjs](../../test/version/help.test.mjs)
- **In the 0.1 docs** : [README.md#the-studio-in-short](../../README.md#the-studio-in-short)

## shared

What several features stand on : the server's entry and its request checks, the page's entry, the toolkit, dev scripts.

- **Files** : [server/server.mjs](../../server/server.mjs) · [server/origin.mjs](../../server/origin.mjs) · [web/index.html](../../web/index.html) · [web/app.js](../../web/app.js) · [web/style.css](../../web/style.css) · [web/confirm.js](../../web/confirm.js) · [web/copy.js](../../web/copy.js) · [template/package.json](../../template/package.json) · [template/toolkit/](../../template/toolkit/) · [scripts/dev-forward.mjs](../../scripts/dev-forward.mjs) · [scripts/feature-map.mjs](../../scripts/feature-map.mjs) · [scripts/atlas.mjs](../../scripts/atlas.mjs) · [scripts/test-book.mjs](../../scripts/test-book.mjs) · [scripts/release-gate.mjs](../../scripts/release-gate.mjs)
- **Tests that name them** (59) : [test/chat/markdown-dom.test.mjs](../../test/chat/markdown-dom.test.mjs) · [test/chat/mention.test.mjs](../../test/chat/mention.test.mjs) · [test/chat/mentions.test.mjs](../../test/chat/mentions.test.mjs) · [test/core-split/archive.test.mjs](../../test/core-split/archive.test.mjs) · [test/core-split/core-inputs.test.mjs](../../test/core-split/core-inputs.test.mjs) · [test/core-split/page.test.mjs](../../test/core-split/page.test.mjs) · [test/core-split/update.test.mjs](../../test/core-split/update.test.mjs) · [test/export/export-preview.test.mjs](../../test/export/export-preview.test.mjs) · [test/export/queue.test.mjs](../../test/export/queue.test.mjs) · [test/files/files-roots.test.mjs](../../test/files/files-roots.test.mjs) · [test/files/files-search.test.mjs](../../test/files/files-search.test.mjs) · [test/files/files-text.test.mjs](../../test/files/files-text.test.mjs) · [test/files/files.test.mjs](../../test/files/files.test.mjs) · [test/files/protected-writes.test.mjs](../../test/files/protected-writes.test.mjs) · [test/files/upload-overwrite.test.mjs](../../test/files/upload-overwrite.test.mjs) · [test/gallery/gallery-scale.test.mjs](../../test/gallery/gallery-scale.test.mjs) · [test/gallery/gallery.test.mjs](../../test/gallery/gallery.test.mjs) · [test/layout/layout-views.test.mjs](../../test/layout/layout-views.test.mjs) · [test/layout/notify.test.mjs](../../test/layout/notify.test.mjs) · [test/layout/router.test.mjs](../../test/layout/router.test.mjs) · [test/layout/settings.test.mjs](../../test/layout/settings.test.mjs) · [test/layout/shortcuts.test.mjs](../../test/layout/shortcuts.test.mjs) · [test/packs/api.test.mjs](../../test/packs/api.test.mjs) · [test/packs/catalogue.test.mjs](../../test/packs/catalogue.test.mjs) · [test/packs/isolation.test.mjs](../../test/packs/isolation.test.mjs) · [test/packs/storage-dom.test.mjs](../../test/packs/storage-dom.test.mjs) · [test/pages/page-bridge.test.mjs](../../test/pages/page-bridge.test.mjs) · [test/pages/page-guard.test.mjs](../../test/pages/page-guard.test.mjs) · [test/pages/pages-dom.test.mjs](../../test/pages/pages-dom.test.mjs) · [test/pages/pages.test.mjs](../../test/pages/pages.test.mjs) · [test/plans/plans.test.mjs](../../test/plans/plans.test.mjs) · [test/preview/params-api.test.mjs](../../test/preview/params-api.test.mjs) · [test/preview/params-dom.test.mjs](../../test/preview/params-dom.test.mjs) · [test/preview/preview-goto.test.mjs](../../test/preview/preview-goto.test.mjs) · [test/preview/preview-tabs.test.mjs](../../test/preview/preview-tabs.test.mjs) · [test/preview/process.test.mjs](../../test/preview/process.test.mjs) · [test/projects/projects-dom.test.mjs](../../test/projects/projects-dom.test.mjs) · [test/projects/projects.test.mjs](../../test/projects/projects.test.mjs) · [test/projects/rail.test.mjs](../../test/projects/rail.test.mjs) · [test/projects/sessions.test.mjs](../../test/projects/sessions.test.mjs) · [test/session-gate/activity-page.test.mjs](../../test/session-gate/activity-page.test.mjs) · [test/session-gate/aide.test.mjs](../../test/session-gate/aide.test.mjs) · [test/session-gate/drafts.test.mjs](../../test/session-gate/drafts.test.mjs) · [test/session-gate/gate-page.test.mjs](../../test/session-gate/gate-page.test.mjs) · [test/shared/atlas.test.mjs](../../test/shared/atlas.test.mjs) · [test/shared/feature-map.test.mjs](../../test/shared/feature-map.test.mjs) · [test/shared/release-gate.test.mjs](../../test/shared/release-gate.test.mjs) · [test/shared/server-routes.test.mjs](../../test/shared/server-routes.test.mjs) · [test/shared/server.test.mjs](../../test/shared/server.test.mjs) · [test/shared/test-book.test.mjs](../../test/shared/test-book.test.mjs) · [test/skills/api.test.mjs](../../test/skills/api.test.mjs) · [test/skills/bootstrap-work.test.mjs](../../test/skills/bootstrap-work.test.mjs) · [test/skills/bootstrap.test.mjs](../../test/skills/bootstrap.test.mjs) · [test/skills/tab-dom.test.mjs](../../test/skills/tab-dom.test.mjs) · [test/terminal/terminal.test.mjs](../../test/terminal/terminal.test.mjs) · [test/token-pin/unlock-dom.test.mjs](../../test/token-pin/unlock-dom.test.mjs) · [test/version/help.test.mjs](../../test/version/help.test.mjs) · [test/version/install.test.mjs](../../test/version/install.test.mjs) · [test/version/version.test.mjs](../../test/version/version.test.mjs)

## Not tested

Code files (`.js`, `.mjs`) no test names, and no named file imports :

- [scripts/clean-transcript.mjs](../../scripts/clean-transcript.mjs)
- [scripts/dev-forward.mjs](../../scripts/dev-forward.mjs)
- [server/preview-child.mjs](../../server/preview-child.mjs)
