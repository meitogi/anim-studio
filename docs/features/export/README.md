> Français : [README.fr.md](README.fr.md)

# Export (`export`)

![Aperçu adds a job to the exports queue ; the queue opens the animation in a hidden frame, which gives one image per frame to the encoder in the browser ; the video goes to work/exports/ through the server, or to the Downloads folder](schema.png)

« Exporter » turns the animation on screen into a video file : MP4, or WebM that keeps
transparency. The browser computes every frame and encodes it — nothing is encoded on the
server. The video lands in `work/exports/`, or in your Downloads folder.

## How it fits

### The flow

The numbers are the schema's arrows.

1. **A job** — « Exporter » takes the animation, the format, the frame rate, the motion blur, the
   Réglages values on screen and the background, and adds a job to the exports queue. It returns
   at once : Aperçu stays free.
2. **Opens it** — the queue runs one job at a time. Each job opens the animation again in its own
   hidden frame, and applies the job's Réglages values when the animation has settings.
3. **One image per frame** — the queue asks the frame for each instant of the video ; the
   animation pauses there and sends back a picture. With motion blur, each video frame is the
   average of 4, 8 or 32 instants.
4. **Upload** — the encoder turns the pictures into H.264 (MP4) or VP9 with alpha (WebM), and the
   page sends the file to the studio server.
5. **Writes** — the server writes it in `work/exports/` and never overwrites : a taken name
   becomes `name-2.mp4`.
6. **Or download** — « Exporter et télécharger » encodes the same way, then skips the upload
   and the write : the browser saves the file in the Downloads folder, nothing is written in `work/`.

At the end a short notice appears (a desktop notification when the window is not in front and notifications are on), with
« Voir dans Exports ». The header's « Exports » button counts the jobs still to do.

### The parts

| Part | Where it runs | What it does |
|---|---|---|
| The export bar | the page, under Aperçu | format, frame rate, motion blur, « Exporter » and its menu |
| The exports queue | the page, the header's « Exports » | one job at a time, progress, cancel, result, download |
| The hidden frame | the page, on the preview's address | the animation itself, set at each instant by the runtime |
| The encoder | the page (WebCodecs + mediabunny) | pictures to a video file, the frame check |
| The server | the `app` container | receives the file, picks a free name, writes it |

### The data

A job lives in the page's memory only : reloading the page drops the jobs still to do (the
browser asks first). The one thing kept is the video file. Shapes : [DATA.md](DATA.md).

## Technical

<details>
<summary>Files, functions, formats, tests</summary>

### Files

- `web/export.js` — the export bar ; `encode()` (frames → video), `unsupported()` (can this
  browser encode the format), `warning()` (the frame check as a sentence), `fileName()`, `save()`.
- `web/queue.js` — the queue : `add()`, `cancel()`, `encodeJob()` (the hidden frame), the popover,
  the toasts and the counter. Listens to the `anim:export` event that export.js sends.
- `web/blur.js` — motion blur : `subTimes()` (instants over a 180° shutter), `blender()` (the
  average in linear light, alpha-weighted).
- `web/queue.css` — the popover, the flying chip, the hidden frame (on screen but invisible :
  Chrome slows a frame out of sight).
- Outside the feature : `frameAt()` and `animationUrl()` in `web/preview.js`, the seek protocol in
  `runtime/anim-runtime.js`, `saveExport()` in `server/gallery.mjs`.

### Formats

- MP4 : H.264, no transparency — transparent pixels go on black, or on green
  (`#00b140`) when the preview's background is green. WebM : VP9 with its alpha.
- Bitrate : about 0.12 bit per pixel per frame (7.5 Mbit/s at 1080p30), one key frame every 2 s.
- The frame protocol (postMessage to the hidden frame) and the upload : [DATA.md](DATA.md).
- Limits : 20 s for the frame to load or apply its Réglages, 10 s per picture, 8 GiB per file.

### Tests

- The test book, each test explained (why, what it checks, its limits) : [tests/export/](../../tests/export/README.md)
- `test/export/queue.test.mjs` — the export bar and the queue in jsdom against the real `index.html` :
  order, cancel, result lines, download, counter, notifications.
- `test/export/blur.test.mjs` — sub-frame times and the linear-light average.
- `test/export/export-preview.test.mjs` — Aperçu's « Comme la vidéo », stepped like an export.
- Not tested : WebCodecs and mediabunny themselves (jsdom has neither) — `encode()` is replaced by a
  recorder, and in most tests `encodeJob()` (the hidden frame and the encoder) by a promise the test
  settles ; one test runs the real `encodeJob()` and reads what it hands to `encode()`.

### Invariants

- Nothing is encoded on the server, and the server never overwrites an export.
- A job never touches Aperçu's own frame : the preview stays usable during an export.
- The frame check (all frames identical, all or most of them empty) warns ; it never blocks the file.

</details>
