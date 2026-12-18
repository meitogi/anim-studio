> English : [README.md](README.md)

# Export — les tests (`test/export/`)

Ces tests gardent « Exporter » prévisible : la tâche part tout de suite, la file fait une vidéo à la fois et dit comment chacune a fini, et le flou de mouvement mélange la lumière correctement. Tout tourne dans Node ou jsdom ; le vrai encodeur (WebCodecs, mediabunny) est remplacé par des promesses que le test règle.

Page de la fonctionnalité : [export](../../features/export/README.fr.md) · Le cahier : [README.fr.md](../README.fr.md)

- [blur](blur.fr.md) — Unitaire : la partie pure de `web/blur.js` (`subTimes`, `accumulate`, `average`, `SHUTTER`) sur des tableaux de pixels en ligne · 3 tests
- [export-preview](export-preview.fr.md) — Écran dans jsdom : le vrai `index.html` avec `web/preview.js` ; le cadre de l'animation répond à chaque `anim:seek`, le `blender` est une doublure avec une seule méthode `frame()`, et le temps est une horloge virtuelle menée par le test · 4 tests
- [queue](queue.fr.md) — Écran dans jsdom : le vrai `index.html` avec `web/export.js` et `web/queue.js` ; `encodeJob` est une promesse par tâche que le test résout, rejette ou annule ; `save`, `notify`, `fileName`, `size`, `warning` et l'état de l'aperçu sont des doublures · 14 tests
