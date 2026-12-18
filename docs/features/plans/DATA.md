# Vidéos — data

What the tab reads (the plans, the animations' folders) and the one route it calls. It keeps
nothing of its own. The page itself : [README.md](README.md) ; the plan's full format :
`docs/PLAN-FORMAT.md`.

## Kept

### A plan — `work/videos/<sujet>/PLAN.md`

Written by Claude (skill `planifier-video`), or by hand ; read here, never written. Lives until
someone deletes it. 1 MiB at most to be read.

````markdown
# Les nitrites dans la charcuterie

## Séquences

### S01 · 00:00–00:12 · Ouverture
- Dossier : animations/nitrites-ouverture

#### Prompt
```
Crée une animation de 12 s, 16:9 : …
```
````

### What « créée » reads — `work/animations/<nom>/index.html`

Its existence only, at each request.

### In the browser

The « Uniquement du projet en cours » box of this tab : `localStorage`
`anim-studio.onlyProject.videos` (`'1'` or `'0'`), kept by `web/projects.js`.

## Passed

### `GET /api/plans`

| | |
|---|---|
| Request | no body, no query ; the page's Origin is checked (403 otherwise) |
| 200 | an array, sorted by topic |

| Field | Type | Meaning |
|---|---|---|
| `topic` | string | the folder name in `work/videos/` |
| `title` | string | the plan's `# ` title, else the topic |
| `sequences` | array | `{ id, timecode, title, prompt, folder, done }` ; `folder` may be null |
| `error` | string, when present | why the plan cannot be read, in French, with its line when it has one |

```json
[{ "topic": "nitrites", "title": "Les nitrites dans la charcuterie", "sequences": [{ "id": "S01", "timecode": "00:00–00:12", "title": "Ouverture", "prompt": "Crée une animation de 12 s, 16:9 : …", "folder": "animations/nitrites-ouverture", "done": false }] }]
```

### To the chat — the `anim:prompt` event

`{ text }` : the page's chat sends `{ type: 'new' }` then `{ type: 'send', text }` over its
WebSocket (shapes in the chat's DATA.md). When three sessions are at work the prompt goes back in the box ;
without a token the page asks for one and the prompt is not kept.
