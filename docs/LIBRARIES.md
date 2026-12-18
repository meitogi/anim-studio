> Français : [LIBRARIES.fr.md](LIBRARIES.fr.md)

# The animation libraries

Which library Claude reaches for, why these ones, and what else exists. The versions and the
image are in [STACK.md](STACK.md#animation-toolkit) ; this page is the reasoning.

## 1. Simple

| To make… | Claude uses | Used by the shipped examples |
|---|---|---|
| any animation : the timeline, the easing | `gsap` | 13 of 13 |
| flat 2D : shapes, text, charts | the browser's Canvas 2D | 13 |
| 3D : objects, molecules, products | `three` (+ `postprocessing`, `troika-three-text`) | 7 |
| many sprites, glow, filters in 2D | `pixi.js` + `pixi-filters` | 0 |
| data, charts, maps | `d3`, `topojson-client`, `world-atlas`, `papaparse` | 2 |
| things that fall, bounce, stack | `matter-js` (2D), `cannon-es` (3D) | 1 |
| an After Effects / LottieFiles file | `lottie-web` | 0 |
| a transition between two scenes | `gl-transitions` | 0 |
| text as vector paths | `opentype.js` | 0 |
| colours, organic motion | `culori`, `simplex-noise`, `bezier-easing` | 0 |
| icons and brand logos | `lucide-static`, `@tabler/icons`, `simple-icons` | 0 |
| fonts | 10 `@fontsource` families | 3 of them |

Everything is installed in the image : nothing to download for these. Anything else, Claude
installs in the animation's own folder (`npm install`, through the gateway).

## 2. How it fits

### Why these ones

Sizes measured on 2026-12-18 by installing the toolkit's lockfile : on disk, then compressed as
an image layer (what an install downloads). The whole toolkit : **360 MB on disk, 122.7 MB
compressed, 35 068 files** — the 122 MB toolkit layer the core / app split measured.

| Library | Verdict | On disk / download |
|---|---|---|
| `gsap` | Kept : every example ; the only tween library whose paused timeline seeks natively. | 6.3 / 1.8 MB |
| `three` | Kept : 7 examples ; the reference for 3D on the web. | 21.0 / 4.7 MB |
| `postprocessing`, `troika-three-text` | Kept with three : tiny, and the guide's answer for bloom, depth of field, 3D text. Never used : the examples take `three/addons` instead. | 4.2 / 1.1 MB |
| `d3`, `topojson-client`, `world-atlas`, `papaparse` | Kept : the globe and the sugar-jar examples. | 12.3 / 3.3 MB |
| `matter-js`, `cannon-es` | Kept : one example, and cheap. `cannon-es` has not been released since 2022. | 1.7 / 0.4 MB |
| `opentype.js`, `culori`, `simplex-noise`, `bezier-easing` | Kept : never used yet, but the guide's recipes name them and they cost almost nothing. | 4.9 / 1.1 MB |
| `vite` | Kept : it is the preview's server and Claude's build check, not an animation library. | 33.7 / 13.2 MB |
| Latin fonts (8 `@fontsource`) | Kept : Montserrat, Bebas Neue and Roboto Mono are in the examples. | 14.2 / 13.6 MB |
| `pixi.js`, `pixi-filters` | **Never used by any example ; costs 91 MB.** Pack candidate. | 90.9 / 24.5 MB |
| `lucide-static`, `@tabler/icons`, `simple-icons` | **Never used ; 22 839 files, 65 % of the toolkit's files.** Pack candidate. | 88.7 / 16.7 MB |
| `lottie-web` | **Never used ; a dozen builds of the player, and a 10.5 MB test folder.** Pack candidate. | 25.4 / 4.7 MB |
| `gl-transitions` | **Never used ; the shaders in 5 variants (GLSL, GLSL ES 3, WGSL, SkSL, Metal), the GLSL is 1.6 MB of it.** Pack candidate. | 25.1 / 5.9 MB |
| `noto-color-emoji`, `noto-sans` | **Never used ; fonts do not compress.** Pack candidate. | 32.0 / 31.7 MB |

### Packs

A **pack** is a group of libraries that leaves the image and is installed on demand : Claude
installs it the first time an animation needs it, the studio remembers it, and it can be removed
in one click from a Storage view (size, last use). The core / app design gives packs their own
writable volume, next to the read-only toolkit ([core-split](features/core-split/README.md)).

The five candidates above together : **262 MB on disk, 83.5 MB to download, 30 942 files** —
73 % of the toolkit. What would stay : **98 MB on disk, 39 MB to download, 4 131 files**. Every
shipped example keeps working with what stays. For 0.2.0 everything stays in the image ;
leaving or not is decided with Kev.

Packs that do not exist today and would only ever be installed on demand :

- **dotLottie** (`@lottiefiles/dotlottie-web`) : plays the `.lottie` files LottieFiles serves
  today, and Lottie JSON ; released this month, where `lottie-web` was last released 2025-05.
- **Rapier** (`@dimforge/rapier3d-compat`, `rapier2d-compat`) : maintained physics, measured
  deterministic (three runs, the same 300 frames to the bit) ; 15 MB for 3D, 12 MB for 2D.
- **Rive** (`@rive-app/canvas`) : plays `.riv` files made in the Rive editor.

## 3. Technical

### What a library must do here

From [anim-runtime.js](../runtime/anim-runtime.js), [check.mjs](../runtime/check.mjs) and
Claude's guide ([template/.claude/CLAUDE.md](../template/.claude/CLAUDE.md)) :

1. **Seekable** : the export asks for frame `t` in any order, so a frame is a pure function of
   `t`. The runtime takes a GSAP timeline or any object with `seek(t)`, `pause()`, `play()`. A
   library with its own clock (a render loop, a simulation stepped in real time) fits only
   behind an adapter : stop its loop, draw from the timeline's `onUpdate`, and for anything
   stepped (physics, particles), **simulate once at load and play the stored frames back**.
2. **One canvas** : only the `<canvas>` is captured ; no DOM, CSS animation or `<video>` on
   top. A library that stacks several canvases (Konva's layers, Fabric's two) does not fit.
3. **WebGL** : `preserveDrawingBuffer: true` (otherwise the capture is blank) and `alpha: true`,
   cleared to transparent.
4. **Offline, bare import** : resolved from `/node_modules` by the preview's Vite, with no
   network. A library that fetches its WASM from a CDN at runtime (dotLottie, Rive) needs its
   URL pointed at the local file ; Rapier's `-compat` builds inline it.
5. **`build()` synchronous** : an async `build` that returns a GSAP timeline waits for the
   timeline's end (a GSAP timeline is a thenable). Async set-up (WASM, fonts) happens once,
   before `register()`.
6. **Licence** : the studio is MIT ; a library must allow redistribution in the image.
7. **Size** : what it adds to every install, against how often it is used.

### The wider inventory

Latest version and licence read on registry.npmjs.org on 2026-12-18 (`npm view`) ; « released »
is that version's date. Fit : **yes**, **adapter** (fits behind the pattern of constraint 1 or
4), **no**.

| Kind | Library | Version, licence, released | Fit | Note |
|---|---|---|---|---|
| Timeline | GSAP | 3.15.1, Standard « no charge », 11-04 | yes | Ours. Not an open-source licence : see below. |
| | anime.js | 5.1.0, MIT, 12-16 | yes | `createTimeline({ autoplay: false })`, `seek(ms)`. The MIT replacement if GSAP had to go. |
| | Motion | 15.0.3, MIT, 12-15 | adapter | Built for the DOM and WAAPI ; plain values work through `onUpdate`. |
| | Theatre.js | 0.7.2, Apache-2.0 (studio AGPL), 2024-05 | no | A keyframe editor ; stale since 2024. |
| | popmotion, tween.js | 11.0.5 / 25.0.0, MIT, 2022 / 2024 | no | Superseded by Motion ; tween.js adds nothing over GSAP. |
| 2D | PixiJS | 8.23.0, MIT, 11-11 | yes | Ours. `autoStart: false`, `app.render()` in `onUpdate`. |
| | Paper.js | 0.17.0, MIT, 11-03 | yes | Vector boolean operations ; overlaps Canvas 2D. |
| | Two.js | 0.8.26, MIT, 12-08 | yes | Canvas renderer, `two.update()` from the timeline ; overlaps Canvas 2D. |
| | p5.js | 2.4.0, LGPL-2.1, 11-11 | adapter | `noLoop()` + `redraw()` ; owns its canvas ; LGPL. |
| | Konva, Fabric | 10.14.0 / 7.4.0, MIT | no | Several canvases ; built for editors. |
| 3D | three.js | 0.187.0, MIT, 10-30 | yes | Ours. |
| | Babylon.js | 9.40.0, Apache-2.0, 12-14 | yes | Full engine, 75.7 MB ; nothing three cannot do here. |
| | PlayCanvas | 2.25.0, MIT, 12-17 | adapter | Engine with its own loop, 54.6 MB. |
| | OGL, regl | 1.0.11 Unlicense / 2.1.1 MIT | yes | Minimal WebGL ; useful for one shader, not for scenes. |
| Files | lottie-web | 5.13.0, MIT, 2025-05 | yes | Ours. Canvas renderer, `goToAndStop(frame, true)`. |
| | dotLottie | 0.84.0, MIT, 12-15 | adapter | WASM from jsDelivr by default ; `setFrame()`. |
| | Rive | 2.61.0, MIT runtime, 12-17 | adapter | WASM from unpkg by default ; state machines advance, they do not seek : seek = replay from 0. Editor proprietary. |
| Text | opentype.js, troika | 2.0.2 / 0.54.0, MIT | yes | Ours. Troika lays text out asynchronously : wait for `sync()`. |
| | harfbuzzjs | 1.6.4, MIT, 10-22 | no need | Complex-script shaping ; Canvas 2D already shapes through the browser. |
| Physics | matter-js, cannon-es | 0.20.0, MIT, 2024 / 2022 | adapter | Ours ; simulate once, play back. |
| | Rapier 2D / 3D | 0.21.0, Apache-2.0, 09-25 | adapter | Maintained, deterministic (measured) ; 12 / 15 MB. |
| | planck.js | 1.5.1, MIT, 10-12 | adapter | Box2D for 2D. |
| Particles | tsParticles | 4.6.0, MIT, 11-13 | no | Own loop and canvas, DOM-oriented. |
| | three-nebula | 13.3.0, MIT, 09-19 | adapter | Stepped : simulate once, like physics. |
| Charts, maps | ECharts, Chart.js, Vega | 6.1.0 Apache-2.0 / 4.6.3 MIT / 6.4.3 BSD | adapter | Own animation engines : turn them off, tween the data from GSAP. ECharts 60 MB. |
| | MapLibre GL | 6.22.0, BSD-3, 12-10 | no | Tiles over the network, loaded asynchronously. `d3-geo` + `world-atlas` cover maps. |
| Video-first | Remotion | 4.0.550, own licence, 12-14 | no | Would replace runtime, preview and export ; a paid company licence from 4 people. |
| | Motion Canvas | 3.17.2, MIT, 2024-12 | no | Generator scenes, own editor ; dormant since early 2025. |
| | Revideo | 0.11.0, MIT, 2026-07 | no | Motion Canvas fork with headless render ; quiet since July 2026, telemetry on by default. |

### GSAP's licence

Since 3.13 (2025-04) GSAP and all its plugins are free, commercial use included, under Webflow's
« Standard No Charge » licence. It is not an open-source licence : it forbids using GSAP in a
tool that competes with Webflow's visual animation building. Explainers agree that code written
by an AI is covered and that a product built with GSAP is fine. anim-studio generates code, but
it is also a tool for making animations : a borderline case to decide, not to assume. The
runtime does not depend on GSAP (any `seek(t)` object), and anime.js is the MIT replacement.

### Measuring again

`npm ci` of [template/toolkit](../template/toolkit/package.json) in an empty folder ; for each
group, the packages reached only from it (dependencies, optional ones and peers) in
`package-lock.json`, their files summed (on disk), then `tar | gzip -6` (download). The totals
match the image's toolkit layer : 122 MB, 35 068 files.

### Sources

- Versions, licences, dates, unpacked sizes : registry.npmjs.org, `npm view`, 2026-12-18.
- GSAP licence : [gsap.com/standard-license](https://gsap.com/standard-license) (not reachable
  from the container) ; read through [enrichr.dev](https://enrichr.dev/blog/is-gsap-free.html),
  [cloudspress.com](https://www.cloudspress.com/gsap-is-free-for-commercial-use-with-one-important-license-exception/),
  [zumkai.com](https://zumkai.com/en/post/gsap-free-license).
- Remotion : [LICENSE.md](https://github.com/remotion-dev/remotion/blob/main/LICENSE.md),
  [remotion.dev/pricing](https://www.remotion.dev/pricing).
- Motion Canvas, Revideo, Theatre.js status :
  [vanja.io](https://vanja.io/motion-graphics-claude-code/),
  [moonjar.ai](https://moonjar.ai/blog/remotion-alternatives),
  [Hacker News](https://news.ycombinator.com/item?id=47121188).
- Rive : [exodeui.com](https://www.exodeui.com/questions/is-rive-free-for-commercial-use/),
  [softwr.com](https://www.softwr.com/software/rive-animation).
- WASM URLs : read in the published packages (`dotlottie-web` 0.84.0, `@rive-app/canvas` 2.61.0).
