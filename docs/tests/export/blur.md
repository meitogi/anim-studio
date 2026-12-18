> Français : [blur.fr.md](blur.fr.md)

# `test/export/blur.test.mjs`

Export — one page of the chapter.

Chapter : [README.md](README.md)

## `test/export/blur.test.mjs`

Unit : the pure part of `web/blur.js` (`subTimes`, `accumulate`, `average`, `SHUTTER`) on inline pixel arrays.

### `sub-frame times : t + (k + 0.5) / n × shutter / fps, inside the first half of the frame interval`

Motion blur samples each video frame at several instants ; wrong instants would smear the motion forward or backward.

<details><summary>Checks, data, limits</summary>

- **Checks** — `SHUTTER` is 0.5 ; `subTimes(1, 30, 4)` gives 4 values, each `1 + (k + 0.5) / 4 / 60` within 1e-12 ; `subTimes(0, 60, 8)` : 8 values, evenly `1/8/120` apart, the last before `0.5/60` ; `subTimes(2, 24, 1)` is `[2 + 0.25/24]`.
- **Data** — inline numbers.
- **Limits** — the expected values are written from the same formula : the test pins the formula, not a reference picture.
</details>

### `average : opaque pixels mix in linear light, not in sRGB numbers`

Averaging colours as plain numbers makes blurred edges too dark ; the blur must mix in linear light.

<details><summary>Checks, data, limits</summary>

- **Checks** — black + white → `[188, 188, 188, 255]` (not 128) ; for every byte v, four identical pixels `[v, 255-v, v, 255]` come back unchanged ; four sub-frames (red, red, black, black) over two pixels, the second pixel blue in all → `[188, 0, 0, 255, 0, 0, 255, 255]`.
- **Data** — inline RGBA arrays, and a loop over the 256 byte values.
- **Limits** — opaque pixels only ; two different non-black colours are not mixed.
</details>

### `average : alpha-weighted — a transparent sub-frame lowers the opacity, never darkens the colour`

On a transparent video (WebM), a moving shape must fade at its edges, not turn black.

<details><summary>Checks, data, limits</summary>

- **Checks** — red then three transparent → `[255, 0, 0, 64]` ; green + a transparent pixel with colour bytes → `[0, 255, 0, 128]` (those bytes ignored) ; two transparent → `[0, 0, 0, 0]` ; half-transparent red + blue → `[188, 0, 188, 128]` ; white + black at alpha 85 → alpha 170, red 225.
- **Data** — inline RGBA arrays.
- **Limits** — two or four sub-frames only ; 225 is a rounded value the test's own comment derives.
</details>
