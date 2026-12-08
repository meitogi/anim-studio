# Recipes

Each recipe : what it shows, how it is built, the timeline beats, the
traps. Durations are for 30 fps, 1920×1080 ; scale them with the plan's
style guide. Every figure on screen follows the health rules (source or
« [À VÉRIFIER] »).

## Settings : a worked example

A bar chart comparing salt in three products, with everything the person
may tune in `params` (Réglages tab) and read from `values` in `build`.
The figures are placeholders : the real ones come from the person's source,
and the « [À VÉRIFIER] » mark stays until they do.

```js
import { gsap } from 'gsap'
import { register } from '/anim-runtime.js'
import '@fontsource/inter/600.css'

const canvas = document.querySelector('canvas')
const g = canvas.getContext('2d')

const params = {
  titre:     { type: 'text',   label: 'Titre', value: 'Sel pour 100 g', group: 'Texte' },
  unite:     { type: 'text',   label: 'Unité', value: 'g', group: 'Texte' },
  nomA:      { type: 'text',   label: 'Produit 1', value: 'Jambon supérieur', group: 'Données' },
  valeurA:   { type: 'number', label: 'Valeur 1', value: 1.8, min: 0, max: 10, step: 0.1, group: 'Données' },
  nomB:      { type: 'text',   label: 'Produit 2', value: 'Saucisson sec', group: 'Données' },
  valeurB:   { type: 'number', label: 'Valeur 2', value: 4.5, min: 0, max: 10, step: 0.1, group: 'Données' },
  nomC:      { type: 'text',   label: 'Produit 3', value: 'Blanc de poulet', group: 'Données' },
  valeurC:   { type: 'number', label: 'Valeur 3', value: 1.2, min: 0, max: 10, step: 0.1, group: 'Données' },
  echelle:   { type: 'number', label: "Maximum de l'échelle", value: 5, min: 1, max: 20, step: 0.5, group: 'Données' },
  couleur:   { type: 'color',  label: 'Couleur des barres', value: '#1f6f5c', group: 'Couleurs' },
  accent:    { type: 'color',  label: 'Couleur de la plus haute', value: '#f2b134', group: 'Couleurs' },
  texte:     { type: 'color',  label: 'Couleur du texte', value: '#ffffff', group: 'Couleurs' },
  pousse:    { type: 'range',  label: 'Durée de la pousse (s)', value: 1.2, min: 0.3, max: 3, step: 0.1, group: 'Rythme' },
  decalage:  { type: 'range',  label: 'Délai entre les barres (s)', value: 0.15, min: 0, max: 0.6, step: 0.05, group: 'Rythme' },
  courbe:    { type: 'select', label: 'Courbe', value: 'power1.out', group: 'Rythme',
               options: [{ value: 'power1.out', label: 'Douce' }, { value: 'back.out(1.4)', label: 'Rebond' }, { value: 'none', label: 'Linéaire' }] },
  tenue:     { type: 'number', label: "Temps à l'écran (s)", value: 2.5, min: 0.5, max: 10, step: 0.5, group: 'Rythme' },
  taille:    { type: 'range',  label: 'Taille du texte (px)', value: 56, min: 40, max: 96, step: 2, group: 'Texte' },
  surligner: { type: 'boolean', label: 'Surligner la plus haute', value: true, group: 'Éléments' },
  valeurs:   { type: 'boolean', label: 'Afficher les valeurs', value: true, group: 'Éléments' },
}

await document.fonts.load('600 56px Inter')            // once, outside build

function build(v) {
  const bars = [[v.nomA, v.valeurA], [v.nomB, v.valeurB], [v.nomC, v.valeurC]]
    .map(([name, value]) => ({ name, value, k: 0 }))   // fresh state per build
  const top = Math.max(...bars.map(b => b.value))
  const title = { a: 0 }

  function draw() {
    const W = canvas.width, H = canvas.height
    g.clearRect(0, 0, W, H)
    g.font = `600 ${v.taille}px Inter`
    g.fillStyle = v.texte
    g.globalAlpha = title.a
    g.fillText(v.titre, W * 0.1, H * 0.16)
    g.globalAlpha = 1
    bars.forEach((b, i) => {
      const y = H * (0.3 + i * 0.2), full = W * 0.5 * Math.min(b.value / v.echelle, 1)
      g.fillStyle = v.surligner && b.value === top ? v.accent : v.couleur
      g.fillRect(W * 0.38, y, full * b.k, H * 0.12)
      g.fillStyle = v.texte
      g.fillText(b.name, W * 0.1, y + H * 0.08)
      if (v.valeurs && b.k > 0) g.fillText(`${(b.value * b.k).toFixed(1).replace('.', ',')} ${v.unite}`, W * 0.38 + full * b.k + 24, y + H * 0.08)
    })
    g.font = '600 36px Inter'                          // the mark is not a setting
    g.fillText('[À VÉRIFIER]', W * 0.1, H * 0.92)
  }

  const timeline = gsap.timeline({ paused: true, onUpdate: draw })
  timeline.to(title, { a: 1, duration: 0.4, ease: 'power2.out' })
          .to(bars, { k: 1, duration: v.pousse, ease: v.courbe, stagger: v.decalage })
          .to({}, { duration: v.tenue })
  draw()
  return timeline
}

// No `duration` : the timeline's own, which follows the Rythme settings.
register({ params, build, fps: 30, width: 1920, height: 1080 })
```

`meta.json` gets the duration with the default settings (here 0.4 + 1.2 +
2 × 0.15 + 2.5 = 4.4 s).

In three.js / pixi : the renderer, the camera, loaded models and textures
are created once outside `build` ; inside it, remove and `dispose()` the
meshes the previous build added (keep them in an array), then create the
ones that depend on the values.

## Food and health recipes

### 3D molecule (balls and sticks)

Shows a compound (nitrite NO₂⁻, nitrosamine, E250, glucose…).

- `three` : one `SphereGeometry` per atom (CPK colours : C #333, H #fff,
  O #e33, N #36f, S #ee3, Na #a5f, Cl #3c3), one `CylinderGeometry` per bond
  oriented with `quaternion.setFromUnitVectors(up, direction)` ; a double
  bond = two thin cylinders offset sideways.
- Coordinates : from the person's source, or a simple, plausible layout
  (VSEPR angles : 120° trigonal, 109.5° tetrahedral) — say it is a
  schematic, not a crystallographic structure.
- Light : `RoomEnvironment` (`three/addons/environments/RoomEnvironment.js`)
  through `PMREMGenerator`, or a Poly Haven studio HDRI (credited) ;
  `MeshPhysicalMaterial` with `clearcoat: 0.6`, `roughness: 0.25`.
- Labels : `troika-three-text` facing the camera (`text.quaternion.copy(camera.quaternion)` in `onUpdate`).
- Beats : atoms pop in with stagger (0.08 s, `back.out(1.7)`), bonds grow
  (`scale.y` 0 → 1, 0.3 s), slow turn (`rotation.y` over the whole
  duration, `none` ease), optional zoom on the reactive group.
- Renderer : `new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true })`,
  `renderer.setClearColor(0x000000, 0)`, render in the timeline's `onUpdate`.

### Label decoder (ingredient list with highlighted additives)

Shows a pack's ingredient list and lights up the additives.

- Canvas 2D. Lay the text out yourself : measure words with
  `g.measureText`, wrap to the column width, keep each word's box.
- Additives (E-numbers, « nitrite de sodium », « sirop de glucose ») are
  matched by a list given in the plan ; each gets a highlighter rectangle
  drawn behind it, its width animated 0 → 1 (`power2.out`, 0.35 s,
  stagger 0.25 s), then a callout (line + tag « E250 — conservateur »).
- Optional magnifier : clip a circle and redraw the text at 1.6×.
- The list text comes from the person (photo, paste) — never invent a real
  product's list ; a generic one is labelled « Exemple de liste ».

### Product comparison (2–4 products side by side)

- Columns of generic packs (see « shrinking pack » for drawing them),
  under each one the compared values as bars or big numbers.
- `d3.scaleLinear` for bar lengths, common scale for all products ; units
  always visible ; the winner highlighted only if the source says so.
- Beats : packs slide up (stagger 0.12 s), bars fill (1.2 s, `power1.out`)
  with a counting number (see « counter »), then a one-line takeaway.
- Missing value → an empty dashed bar with « [À VÉRIFIER] ».

### Risk scale (graduated gauge)

Shows where an exposure sits on a scale (IARC groups, a Nutri-Score-like
A–E, « dose journalière admissible » steps).

- A horizontal or semicircular gauge split into the source's categories,
  colours from a `culori` OKLCH ramp (green → amber → red, perceptually
  even). A cursor moves to the value with a small overshoot
  (`back.out(1.2)`, 1 s) ; the category label grows when reached.
- Never invent the thresholds : they come from the source, or the gauge
  carries « [À VÉRIFIER] ».
- IARC groups are hazard levels (strength of evidence), not risk sizes :
  if the person's script mixes them up, point it out once.

### Product-to-body diagram (path through the organism)

Shows a substance going from the plate to an organ (stomach → intestine →
blood → liver, nitrites → nitrosamines…).

- A simplified body outline (draw it as paths, or an open-licensed SVG
  credited) ; organs as soft shapes ; a dot or particle stream follows a
  path with GSAP `MotionPathPlugin` on an object (`motionPath: { path:
  [{x,y},…], curviness: 1.2 }`) and you draw the dot at the object's x/y.
- Stops at each step with a label ; transformation shown as a colour /
  shape change of the particles (`culori` interpolation).
- Keep it schematic and say so in the chat ; no anatomy claims beyond the
  source.

### Shrinking pack (shrinkflation)

A pack that gets smaller while its price stays or rises.

- Draw the generic pack in Canvas 2D : rounded rectangle, a band, the
  generic name (« Jambon supérieur »), a weight label ; or a 3D box in
  `three` with a canvas texture for the faces.
- Beats : pack at full size with weight, price tag swings in ; the pack
  scales down (`scale` 1 → 0.85, 0.8 s, `power2.inOut`) while the weight
  label counts down ; the price counts up or stays, highlighted.
- Ghost outline of the old size stays (dashed) for comparison.
- Weights and prices come from the source ; otherwise « [À VÉRIFIER] ».

## Common recipes

### Name band (lower third)

Band slides from the left (`power3.out`, 0.5 s), name then role fade/slide
in with 0.1 s stagger, hold, leave to the left faster (0.3 s,
`power2.in`). Left edge on the title-safe line, bottom third.

### Animated typography / text reveal

Word by word or letter by letter : lay out words yourself, animate each
word's `opacity` and `y` (stagger 0.05–0.1 s). Mask reveal : clip a
rectangle that grows over the text. Letters as paths (morph, draw-on
stroke) : `opentype.js` loads the TTF/WOFF from `@fontsource/*/files/`,
`font.getPath(text, x, y, size)` → draw with `Path2D(path.toPathData())`,
stroke-dash trick for the draw-on effect.

### Counter

An object `{ v: 0 }` tweened to the target (1–2 s, `power1.out`), drawn
with `Intl.NumberFormat('fr-FR')` and the unit. So the digits do not
jitter : Roboto Mono, or draw each digit centred in a fixed-width cell.

### Chart (bars, lines, pie)

`d3` scales + shapes drawn on the canvas (`d3.line().context(g)`,
`d3.arc().context(g)`). Animate the data (heights 0 → value, line drawn
by a growing `t`), not the pixels. Axis labels ≥ 36 px, source line at the
bottom (« Source : … » or « [À VÉRIFIER] »). CSV from the person :
`papaparse` with `header: true, dynamicTyping: true`.

### Map path

`d3.geoNaturalEarth1()` or `geoMercator().fitExtent(...)`, countries from
`world-atlas/countries-50m.json` through `topojson-client` `feature()`,
drawn with `d3.geoPath(projection, g)`. A route = `d3.geoInterpolate`
between points, drawn up to the timeline's `t` ; a camera zoom = animate
the projection's scale and centre.

### 3D logo / object

`three` + `GLTFLoader` (a model from Kenney, Khronos samples or Poly Haven,
credited) or an extruded SVG (`SVGLoader` + `ExtrudeGeometry`). Turn on a
turntable, studio lighting (RoomEnvironment), `postprocessing` bloom kept
subtle. Real brand logos only on request (health rules).

### Screenshot highlight

The person's screenshot in `assets/` drawn as an image ; everything but
the focus area darkened (draw the image, then a 60 % black layer with a
rounded-rect hole via `evenodd` fill), the hole moves/zooms between areas
(`power2.inOut`, 0.8 s), optional arrow and label.

### Scene transitions

Simple : wipes and slides in Canvas 2D (clip rect animated). Shader :
`gl-transitions` — each transition is a GLSL function
`transition(vec2 uv)` using `getFromColor` / `getToColor` and `progress` ;
render the two scenes to textures and drive `progress` from the timeline
(three.js `ShaderMaterial` on a full-screen quad).

### Lottie

`lottie.loadAnimation({ container, renderer: 'canvas', autoplay: false,
animationData })` draws in its own canvas : copy it into yours with
`g.drawImage(lottieCanvas, …)` in `onUpdate`, after
`anim.goToAndStop(t * anim.frameRate, true)`. Credit the file (LottieFiles
licence is per animation).
