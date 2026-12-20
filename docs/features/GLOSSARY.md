> Français : [GLOSSARY.fr.md](GLOSSARY.fr.md)

# The words of the studio

The words met in anim-studio's screens, docs and code : one line each, where it
shows, and the feature that carries it (the list : [README.md](README.md)). The
interface is in French, so the screen words are kept as the page writes them.

## The places

| Word | What it is | Where it shows | Feature |
|---|---|---|---|
| **`work/`** | The folder of your computer that Claude sees (`/work` in the container) : your animations, exports, plans, pages, projects, dropped files. | The Fichiers tab › « Mes fichiers ». | files |
| **`claude/`**, Claude's home | Claude's own folder : the chat history, its memory, your `CLAUDE.md`. Claude writes only its memory there. | Fichiers › « Claude ». | files |
| **`work/.claude/`** | The guide and the skills the studio gives Claude. A hidden folder (its name starts with a dot). | Fichiers, with « Afficher les fichiers cachés » ticked. | skills |
| **`template/`** | In the code : what the studio copies into a fresh `work/`. | Nowhere on screen. | skills, examples |
| **core**, the `app` container | The container where the studio's server, Claude and its commands run. No direct access to the internet. | The « isolation » schema of the docs. | shared |
| **gateway** (« passerelle ») | The second container : the only way out to the internet, letting through the allowed sites only. Claude cannot change it. | Hovering the version : « passerelle X ». | network |
| **preview origin** | A second address (the page's port + 1) where animations and pages run, so they cannot touch the studio's page. | Never named : it is the address of Aperçu's frames. | preview, pages |

## What the page shows

| Word | What it is | Where it shows | Feature |
|---|---|---|---|
| **session** | One conversation with Claude. Three can work at once. | The left column. | chat |
| **project** (« projet ») | A group of sessions sharing a `CLAUDE.md` of their own. « Sans projet » holds the rest. | The left column, « + Nouveau projet ». | projects |
| **rail** | In the code : the left column (sessions and projects). | Left of the chat. | projects |
| **panel**, **tabs** | The right part : one tab per animation, page, folder or terminal. « En grand » puts it full width. | Right of the chat. | layout |
| **Galerie** | Every animation of `work/animations/`, as still thumbnails. | The Galerie tab. | gallery |
| **Aperçu** | One animation played in its tab : playback, timeline, background, format. | An animation's tab. | preview |
| **Réglages** | The values an animation declares (texts, colours, durations), changed live. Not to be confused with Paramètres. | In Aperçu, beside or under the animation. | preview |
| **Paramètres** | The studio's own window : token, shortcuts, notifications. | The cog, top right. | layout |
| **Exports** | The queue of videos being encoded, and their results. | The « Exports » button, top right. | export |
| **« Comme la vidéo »** | Plays the animation as the export will render it : frame by frame, with its motion blur. | A button of Aperçu. | preview, export |
| **Vidéos**, **plan** | A video plan (`PLAN.md`) cut into sequences, each with « Créer cette animation ». | The Vidéos tab. | plans |
| **Pages** | Small web tools Claude makes for you (`work/pages/`). | The « Pages » button and its tabs. | pages |
| **Exemples** | The animations shipped with the studio and the conversations that made them, in a project « Exemples ». Delivered once. | The « Exemples » project, on the left ; the Galerie. | examples |
| **Sites autorisés** | The gateway's page : what Claude tried to reach and was refused, with « Autoriser ». | The « Sites autorisés » link, at the top ; a page of its own. | network |
| **Aide** | The commands (start, stop, update), the installed libraries, links. | The « ? », top right. | version |
| **« Animation prête » card** | The line Claude writes when an animation is done, turned into a button that opens it. Same for « Plan prêt » and « Page prête ». | In the chat. | chat |
| **`@` mention** | Typing `@` in the prompt box to name a file or an animation. | The chat's prompt box. | chat |

## Under the prompt box

| Word | What it is | Where it shows | Feature |
|---|---|---|---|
| **chips** | The four small indicators : context, 5-hour limit, weekly limit, cache clock. | At the bottom of the chat, beside « Envoyer ». | session-gate |
| **context gauge** (« jauge de contexte ») | The share of the conversation Claude keeps in mind. At 80 %, the band « Conversation trop longue » offers « Nouvelle session ». | The first chip. | session-gate |
| **limits** (5 h, week) | The share used of your Claude subscription's limits. | The next two chips. | session-gate |
| **cache**, **cache clock** | Claude keeps the conversation cached for 5 min or 1 h. Past that, the next message makes it read everything again : slower, and it counts for more against your limits. The clock counts the minutes since its last reply. | The last chip, red once the cache has expired. | session-gate |
| **handoff** (« Nouvelle session ») | Claude writes one handoff paragraph (what is done, what is left), and a new session opens with it in the box, unsent. | The « Nouvelle session » button of the red band. | session-gate |
| **activity strip** | The sub-agents and background tasks Claude started. | Above the prompt box. | session-gate |
| **token** | The key of your Claude subscription (`claude setup-token`), pasted in the page. The server holds it in memory only. | Paramètres › Token ; the « Pas de token » badge. | token-pin |

## Under the hood

| Word | What it is | Where it shows | Feature |
|---|---|---|---|
| **guide** | `work/.claude/CLAUDE.md` : what the studio tells Claude about making an animation. | Fichiers (hidden files). | skills |
| **skill** | A recipe Claude follows, one folder in `work/.claude/skills/` (`planifier-video`, for one). | The Skills tab ; also Fichiers (hidden files). | skills |
| **stamp** | The hash of each file the studio copied into `work/` (`work/.anim-studio/stamp.json`). At start, a file still equal to its stamp is updated ; an edited one is kept, and a newer studio version is put beside it (`work/.anim-studio/new/`). | The Skills tab : « nouvelle version disponible ». | skills |
| **`bootstrapWork`** | The server function that fills and updates `work/` at start. | In the code : `server/server.mjs`. | shared |
| **toolkit** | The animation libraries installed in the image (GSAP, three.js, PixiJS…), ready without a download. | Aide › Bibliothèques. | shared |
| **runtime** | The small file an animation imports (`/anim-runtime.js`) so the studio can play it, place it at a time and export it. Pages have their own. | Nowhere on screen. | preview, pages |
| **check** | What Claude runs before writing « Animation prête » : does the animation start, can it be placed at several times. | In the chat, when Claude runs it. | preview |
| **stubs** | Empty files Claude's sandbox leaves at the top of `work/`. The page hides them. | Your computer's file explorer. | files |
| **sandbox** | The envelope Claude's commands run in : without the token, without direct internet. | Nowhere on screen. | shared |
| **mock API** | A stand-in for Claude's API, to test the chat end to end without a token. | In the tests : [TESTING.md](../TESTING.md). | shared |
