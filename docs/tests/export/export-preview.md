> Français : [export-preview.fr.md](export-preview.fr.md)

# `test/export/export-preview.test.mjs`

Export — one page of the chapter.

Chapter : [README.md](README.md)

## `test/export/export-preview.test.mjs`

Screen in jsdom : the real `index.html` with `web/preview.js` ; the animation's frame answers each `anim:seek`, the `blender` is a stand-in with one `frame()` method, and time is a virtual clock the test drives.

### `« Comme la vidéo » off : the stage plays live, nothing is seeked`

Off, « Comme la vidéo » must leave Aperçu playing live ; stepping frame by frame is slower and only on request.

<details><summary>Checks, data, limits</summary>

- **Checks** — the button is `aria-pressed="false"`, its title says « plus lente » ; after the animation is ready, no seek was sent.
- **Data** — a 0.08 s animation at 30 i/s, 64×36.
- **Limits** — checks only that nothing is sought, not that the live stage plays.
</details>

### `« Comme la vidéo » on : every frame of the video at the export's frame rate, then stops on the last ; off plays on from there`

What Aperçu shows « like the video » must be the frames the export will make, at the export's frame rate.

<details><summary>Checks, data, limits</summary>

- **Checks** — at 25 i/s : seeks `[0, 0.04]`, none at 0.08, the time reads `0.04 s / 0.08 s`, no blur mark ; off posts `{ type: 'anim:play', t: 0.04 }` ; with the frame rate left empty and « Rejouer », seeks `[0, 1/30]` and no play.
- **Data** — the same 0.08 s animation ; the virtual clock.
- **Limits** — virtual time, two-frame clip : real frame timing is never seen.
</details>

### `« Comme la vidéo » with blur : each frame is the blend of its sub-frames, drawn over the animation`

With blur chosen, the preview must show the blended frames, so what you see before exporting is what you get.

<details><summary>Checks, data, limits</summary>

- **Checks** — at 25 i/s blur 4, the blender gets `subTimes(0, 25, 4)` then `subTimes(0.04, 25, 4)`, the seeks are those times in order ; width 64 ; the stage is marked `data-blurred` with a `canvas.stage-blur` 64 wide, drawn twice ; clearing the blur removes the mark.
- **Data** — the 0.08 s animation ; the blender stand-in.
- **Limits** — the stand-in does not average (that is `blur.test.mjs`) ; the overlay's pixels are not read.
</details>

### `« Comme la vidéo » : another animation opened stops the stepping ; its anim:ready starts it again from 0`

Opening another animation must stop the old stepping ; otherwise two runs fight over the stage and the frames come out mixed.

<details><summary>Checks, data, limits</summary>

- **Checks** — after stepping a 10 s animation, opening `exemple` adds at most one more seek ; once it is ready the first seeks are `[0, 0.04]`.
- **Data** — `long` (10 s) then `exemple` (0.08 s), at 25 i/s.
- **Limits** — one late seek is allowed, so a run that sends exactly one more passes.
</details>
