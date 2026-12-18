> Français : [README.fr.md](README.fr.md)

# Export — the tests (`test/export/`)

These tests keep « Exporter » predictable : the job leaves at once, the queue runs one video at a time and says how each ended, and the motion blur mixes light correctly. All run in Node or jsdom ; the real encoder (WebCodecs, mediabunny) is replaced by promises the test settles.

Feature page : [export](../../features/export/README.md) · The book : [README.md](../README.md)

- [blur](blur.md) — Unit : the pure part of `web/blur.js` (`subTimes`, `accumulate`, `average`, `SHUTTER`) on inline pixel arrays · 3 tests
- [export-preview](export-preview.md) — Screen in jsdom : the real `index.html` with `web/preview.js` ; the animation's frame answers each `anim:seek`, the `blender` is a stand-in with one `frame()` method, and time is a virtual clock the test drives · 4 tests
- [queue](queue.md) — Screen in jsdom : the real `index.html` with `web/export.js` and `web/queue.js` ; `encodeJob` is a promise per job the test resolves, rejects or aborts ; `save`, `notify`, `fileName`, `size`, `warning` and the preview state are stubs · 14 tests
