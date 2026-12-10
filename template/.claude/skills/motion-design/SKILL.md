---
name: motion-design
description: Motion-design recipes and rules for anim-studio animations — settings (params for the Réglages tab), easing, durations, safe areas, which library for what, free assets and crediting, ffmpeg limits, and ready recipes (3D molecule, label decoder, product comparison, risk scale, product-to-body diagram, shrinking pack, name band, counter, chart, map path, text reveal, screenshot highlight, transitions). Use before building or changing any animation in /work/animations.
---

# Motion design for anim-studio

Read `/work/.claude/CLAUDE.md` first : one `<canvas>`, a paused GSAP timeline made
by `build(values)` and registered with `register({ params, build })` from
`/anim-runtime.js`, every frame a pure function of time,
transparent background by default, `meta.json` and `CREDITS.md` in every
animation folder, the health content rules. This skill adds the craft.
The recipes are in [recipes.md](recipes.md) — open the one you need.

## Rhythm and easing

| Move | Duration | Ease (GSAP) |
|---|---|---|
| Element enters | 0.4–0.7 s | `power3.out` / `expo.out` |
| Element leaves | 0.3–0.5 s | `power2.in` |
| Move on screen | 0.6–1.2 s | `power2.inOut` / `sine.inOut` |
| Pop / emphasis | 0.25–0.4 s | `back.out(1.7)` |
| Counter / bar fill | 1–2 s | `power1.out` |
| Camera move (3D) | 2–4 s | `sine.inOut` |
| Stagger between items | 0.06–0.15 s | — |

- Entering is fast and decelerates ; leaving is faster than entering.
- One focus at a time : the next element moves when the eye has finished
  with the previous one.
- Hold the final state long enough to read it (1 s + 0.3 s per word), then
  leave cleanly — or end on a hold if the video cuts away.
- No linear ease except for constant motion (a rotating molecule, a
  scrolling ticker). `CustomEase` or `bezier-easing` for a brand curve
  defined once in the plan's style guide.
- Motion blur is rarely worth it ; a short overshoot (`back.out`) reads as
  energy, a long one as a cartoon.

## Quality bar : what makes it look professional

The person compares with what they see on YouTube and TV. « It works » is
not the bar ; these are.

**3D (three.js)**
- Renderer : `antialias: true`, `preserveDrawingBuffer: true`,
  `outputColorSpace = THREE.SRGBColorSpace`,
  `toneMapping = THREE.ACESFilmicToneMapping` (exposure 0.9–1.2),
  `setPixelRatio(1)` (the canvas has the video's size).
- Light : an environment map for reflections (`RoomEnvironment` through
  `PMREMGenerator`, or a credited Poly Haven HDRI) **plus** a key light
  casting soft shadows (`PCFSoftShadowMap`, `shadow.mapSize` 2048,
  `shadow.radius` 4–8) and a coloured rim light behind the subject. Ground
  the object : a `ShadowMaterial` plane (opacity 0.2–0.35) so it does not
  float, or contact shadows.
- Materials : `MeshPhysicalMaterial` (roughness 0.2–0.5, `clearcoat` for
  glossy, `transmission` for glass / liquid, `sheen` for fabric). Never
  `MeshBasicMaterial` / flat colours for a hero object.
- Depth and finish : `postprocessing` `EffectComposer` with SMAA, a subtle
  bloom (intensity 0.3–0.6, threshold ≥ 0.8), depth of field focused on the
  subject when there is a background, a light vignette, noise 0.02 against
  banding. `composer.render()` in the timeline's `onUpdate`.
- Camera : never fully still — a slow eased orbit, dolly or push-in (5–15°
  or 5–10 % over the shot, `sine.inOut`) ; FOV 30–40 for objects (less
  distortion) ; the subject on a third, headroom kept.
- Background (when not transparent) : a soft gradient or studio backdrop,
  `fog` for depth ; colour palette from the plan or 1 accent + neutrals.
- Labels : `troika-three-text`, or project the 3D point to 2D and draw the
  label on a second canvas layer ; leader lines, never text inside the mesh.
- `check.mjs` cannot run WebGL : say in your message that the 3D was not
  checked here and ask the person to look at it in Aperçu.

**2D (canvas, d3, pixi)**
- Layers : background, middle, foreground ; soft shadows (`shadowBlur`
  10–30, 20–35 % black) give depth ; rounded corners consistent (one radius).
- Type : one family, two weights, a size ratio near 1.6 between levels ;
  numbers in tabular figures (`font-variant-numeric` or a mono for
  counters) ; align to a grid (8 px at 1080p).
- Colour : one accent and neutrals ; contrast ≥ 4.5:1 for text over its
  background ; the person's series colour (memory) when they have one.
- Motion : overlap and stagger, follow-through, and a little secondary
  motion during holds (a slow drift, a breathing scale 1 → 1.02) so the
  frame is never dead ; nothing appears without an entrance.
- Data : d3 scales and nice ticks, the value written next to the mark, the
  source line at the bottom (small, 60 % opacity).

**Physics and particles** — every frame must stay a pure function of time
(the export seeks frame by frame) :
- simulate once inside `build` with a fixed step (1/120 s) for the whole
  duration and store the states ; `onUpdate` draws the state at `t`
  (interpolate between two stored steps). `matter-js` :
  `Engine.update(engine, 1000 / 120)` in that loop, never `Runner`.
- random : a seeded generator (mulberry32, or `simplex-noise` built from
  one), never `Math.random()` while drawing ; the seed in `params`.
- up to ~5 000 particles in canvas 2D ; beyond, three.js `Points` with a
  soft sprite and additive blending.

## Settings (Réglages)

Every animation declares its settings in `params` (CLAUDE.md lists the
types) — **as many as make sense** : the person tunes them live in the
Réglages tab instead of asking you for each change. Go through the
animation and make a setting of :

- every text on screen (titles, labels, units, the source line) ;
- each colour of the palette (background band, text, accent, highlight) ;
- the rhythm : entry duration, delays, hold time, stagger, an overall
  speed factor ; the main ease as a `select` (« Douce » `power3.out`,
  « Rebond » `back.out(1.7)`, « Vive » `expo.out`, « Linéaire » `none`) ;
- sizes : text size, shape size, margins, line width ;
- data : each figure, percentage, bar value, the scale's maximum ;
- a `boolean` per optional element (logo, arrow, dot, grid, shadow).

French labels with the unit (« Délai entre les barres (s) »), grouped
(`Texte`, `Couleurs`, `Rythme`, `Données`, `Éléments`), sensible `min` /
`max` / `step` (a slider that can make the text unreadable is too wide).
Every value is read from `values` inside `build` ; nothing is typed twice.
A worked example is at the top of [recipes.md](recipes.md).

## Layout

- Safe areas at 1920×1080 : title safe = 96 px margin left/right, 54 px
  top/bottom (90 %) ; action safe = 67 / 38 px (93 %). In 9:16
  (1080×1920) : nothing important in the top 230 px nor the bottom 380 px.
- Lower thirds sit in the bottom third, left-aligned on the title-safe
  line. Full-screen sequences centre on the golden lines, not the middle.
- Text sizes at 1080p : titles 90–140 px, body 48–64 px, labels ≥ 36 px.
  Contrast ≥ 4.5:1 ; on a transparent layer add a band, a shadow or an
  outline, the footage behind is unknown.
- Colours from the plan's style guide ; `culori` to build ramps and
  interpolate in OKLCH (no muddy middle).

## Which library for what

| Need | Use |
|---|---|
| Timing of everything | `gsap` timeline (paused, seekable) |
| Flat shapes, text, charts | Canvas 2D + `d3` (scales, shapes with `.context(g)`) |
| Many sprites, filters, glow on 2D | `pixi.js` v8 + `pixi-filters` (`preserveDrawingBuffer: true`) |
| 3D objects, molecules, packs | `three` (+ `three/addons/`), `postprocessing` for bloom / depth of field / grain |
| Text in 3D | `troika-three-text` |
| Letters as paths, morphing text | `opentype.js` (`font.getPath(...).toPathData()`), GSAP |
| Cutting text into words/letters | Draw word by word yourself (SplitText works on the DOM, not a canvas) |
| Maps | `d3-geo` + `topojson-client` + `world-atlas` (countries-50m) |
| CSV data | `papaparse` |
| Organic motion | `simplex-noise` (seeded, sampled at the timeline's time) |
| Falling / bouncing objects | `matter-js` (2D), `cannon-es` (3D) : **simulate once at load, store positions per frame, play them back from the timeline** |
| Scene transitions | `gl-transitions` (GLSL, drive `progress` from the timeline) |
| After Effects / LottieFiles | `lottie-web`, renderer `canvas`, `goToAndStop(t * fps, true)` in `onUpdate` |
| Icons | `lucide-static/icons/<name>.svg`, `@tabler/icons/icons/outline/<name>.svg`, `simple-icons/icons/<name>.svg` — import with `?raw`, draw through an `Image` from a Blob URL |

Load a toolkit font with `import '@fontsource/<family>/<weight>.css'`
then `await document.fonts.load('<weight> 64px <Family>')` before drawing.

## Free assets and credits

- Toolkit fonts (OFL / Apache) and icons (ISC / MIT / CC0) : credit them in
  `CREDITS.md` like any asset.
- Online, through the gateway : Poly Haven (CC0 : HDRIs for 3D lighting,
  textures, models — `https://api.polyhaven.com/assets?type=hdris`, files
  from `dl.polyhaven.org`), Khronos glTF Sample Assets (licence per model,
  in its folder's README), Kenney (CC0), Openverse (CC images : keep only
  `license` in cc0 / by / by-sa, copy `creator`, `license`,
  `foreign_landing_url` into `CREDITS.md`).
- A blocked host : tell the person to allow it in the Sites autorisés page (see
  CLAUDE.md) ; never route around it.
- `CREDITS.md` shape :

```markdown
# Crédits — <animation>

| Élément | Source | Auteur | Licence | Utilisé pour |
|---|---|---|---|---|
| HDRI « studio_small_08 » | https://polyhaven.com/a/studio_small_08 | Sergej Majboroda | CC0 | éclairage du flacon |
| Police Montserrat | @fontsource/montserrat | Julieta Ulanovsky | OFL-1.1 | titres |

## Sources des chiffres
- DJA nitrite de sodium : <titre, auteur, date, URL ou fichier, page> — ou « [À VÉRIFIER] : aucune source fournie »
```

## Health videos : the non-negotiables

- A figure or claim without a source the person gave → visible
  « [À VÉRIFIER] » in the frame (small, high contrast, near the figure) and
  a line in the chat listing every such figure.
- Generic packs (« Jambon supérieur ») ; a real brand only on request, with
  a one-line legal-risk reminder. `simple-icons` brand logos follow the
  same rule.
- Neutral visual language : no skulls, no red flashes, unless the source
  and the person's tone call for it.

## Video edits : what ffmpeg can and cannot do

Fixed region and fixed interval : yes (overlay, delogo / boxblur, insert or
replace a passage, colour keying) — recipes in `/work/.claude/CLAUDE.md`. An
object that **moves**, or a region to track : **no**. Say it plainly :
« Effacer ou suivre un objet qui bouge demande des modèles d'IA avec un
GPU, que ce conteneur n'a pas. Je peux plutôt le couvrir avec un calque
animé, couper ce passage, recadrer ou flouter toute la zone. » Then offer
those options with AskUserQuestion.

## Before saying it is done

1. `meta.json` matches `register()` (duration with the default settings,
   fps, size).
   `poster` in `register()` names the second whose frame says what the animation is (the Galerie's thumbnail ; 40 % of the duration otherwise).
2. Seek check : the animation looks right when paused at 0, at the middle
   and at the end (no state that depends on having played) — and still
   does after a setting changes mid-play (`build` starts from a fresh
   state, nothing drawn by the previous build stays).
3. Settings : every text, colour, timing, size, data value and optional
   element is in `params`, read from `values`, and its default is what the
   person asked for.
4. `npx vite build animations/<name> --outDir /tmp/<name>` passes.
   Then `node /opt/anim-studio/runtime/check.mjs animations/<name>` says
   `OK` (the animation really starts and can be placed at five times) ;
   on `ÉCHEC`, fix and run it again.
5. `CREDITS.md` lists every asset and source ; « [À VÉRIFIER] » marks are
   listed in your reply.
6. End your message with `Animation prête : [<titre>](/animations/<name>/)`
   (see CLAUDE.md).
