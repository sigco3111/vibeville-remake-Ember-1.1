# PROGRESS

## M0 — Style study (done)
Downloaded all 16 refs into `refs/`, studied each one, wrote STYLE.md
(palette, materials, lighting, inventories) and measured reference
colour stats (daylight S≈0.37/V≈0.60; night V≈0.36).

Decisions recorded for later trade-offs:
- Water reflections: three.js `Reflector` restricted by layers — only
  major objects (buildings, tree crowns, boat, terrain, characters) sit
  on layer 0; grass/flowers/clouds/smoke/birds sit on layer 1 (main
  camera only). Reflection target 768px, no MSAA on the target, shadow
  maps only refreshed on alternate frames. Fake mirrored clones were
  rejected: the opaque seabed hides them.
- Both scenes are built once and toggled by visibility. Scene/lighting
  switching therefore allocates nothing (soak-safe), at the cost of
  holding both scenes in memory (~2× geometry). Chosen deliberately.
- Tone mapping: Neutral (keeps saturation close to the references;
  ACES/AgX washed the middle distance out in tests).

## M1 — Foundation (done)
Vite + TypeScript + three (sole runtime dep). HTML UI (wordmark +
sunburst, cream panel with two dropdowns, serif scene name, hint line,
H to hide), OrbitControls + WASD traveler rig, `window.__VIBEVILLE__`
debug API (scene/lighting switch, 16+4 camera presets, stats incl.
`WEBGL_debug_renderer_info`, `measure()`), Playwright `pnpm shots`
(side-by-side ffmpeg comparisons, fails on zero draws/context loss),
`--perf` and `--soak` modes, dev server on 0.0.0.0:5288.
First-load blocker found and fixed: an infinite loop in the sheep
wool jitter (`v3pos` discarded its increment) froze DOMContentLoaded.

## M2 — Tern Inlet (done, then iterated in M4 passes)
River-bend heightfield with two banks, beach vertex colours and foam
ribbons; stilt house, cottage, barn, wheat patch, dock repositioned
into the river (first pass had it on dry grass), boat, sheep, flower
meadows. Pass-1 bug found via crops: layer-1 objects (grass, flowers,
wheat, clouds, smoke) were invisible because the camera never enabled
layer 1 — fixed; reflections still exclude them.

## M3 — Saffron Reach (done, then iterated in M4 passes)
All landmarks built: windmill, stilt house, workshop, tall red house,
fabric line (moved west + scaled so it reads in t03), dye pavilion,
spiral tower (rebuilt open-frame: thin pole + posts, wider helix
ribbons — v1 read as a striped barrel and didn't glow at night),
bridge (arch radius bug: semicircle taller than the bridge deck —
fixed by clamping radius and raising the bridge; deck now uses the
fine stone texture instead of per-slab full-texture blocks), stone
steps (added solid ramp under treads), wheat/veg fields, racks
(repositioned off the shoreline), rock arch (moved to the NW point;
still smoother/paler than the reference crag).

## M4 — Polish (done): five screenshot passes
1. **Layout too spread + flat**: compressed the village, scaled
   buildings/trees up, gentler building pads (wider blend), beach band
   widened in terrain colours, grass patch contrast raised.
2. **Mountains dominated** as crisp pyramids next to the village:
   pushed 100m+ away, lowered, elongated (scale x1.45/z0.85), ridged
   vertex noise, hazier colours, fog retuned (near 150/far 480 by
   day). Still smoother silhouettes than the refs' craggy ridges.
3. **Water**: white ripple dashes were scratch-like streaks — thinner,
   weaker, higher frequency; distortion 0.028→0.021; reflection mix
   lowered at dusk/night (sky glare washed the surface white in v1).
4. **Night lamps** pooled too hot/green: point intensity 60→24→16
   (dusk 10), window emissive balanced against them.
5. **Colour matching (numeric)**: refs vs ours, mean |ΔS| 0.125,
   mean |ΔV| 0.025 across all 16 frames. Daylight brightness is
   within ±0.06 everywhere; saturation runs +0.03…+0.17 by day
   (close-ups with more saturated ground coverage than the refs) and
   +0.16…+0.28 at night/dusk, where the reference frames are hazier
   and more desaturated than our clear night palette. Grass texture
   was made near-neutral so vertex colours drive hue instead of
   double-saturating; exposures: day 1.32, dusk 1.42, night 1.38.

## Performance (final measurements)
- Renderer: **ANGLE Metal Renderer: Apple M4** (real GPU via
  `WEBGL_debug_renderer_info`; **not** SwiftShader — performance is
  verified on this machine, at 1728×972 headless Chrome).
- `pnpm shots --perf`: every preset **60 fps** (16.6 ms, vsync-capped;
  3 s samples). Draw calls 246–729 and 53–80k triangles per
  `renderer.info` (note: the counter also accumulates the reflection
  pass rendered during the main pass).
- `pnpm shots --soak`: PASS — geometries 1630→1630, textures 27→27
  after 30 scene/lighting switches (baseline taken after a warm-up
  visit to both scenes, since first-render GPU buffer uploads are
  one-off, not leaks).
- `node scripts/walk-test.mjs`: traveler walked 10.19 m in 1.6 s of
  held W — movement + camera follow verified.
- `pnpm build`: passes (tsc + vite).

## Remaining differences vs the references
- Mountains are smoother, more regular pyramids; the refs have broken
  craggy ridgelines. The rock arch reads as a smooth pale tunnel
  rather than a jagged strata crag (its face is backlit opposite our
  sun; emissive lift was used instead of relighting the scene).
- Night/dusk saturation is still ~0.2 above the refs (see numbers
  above); our nights are clearer/darker-bluer, theirs mistier.
- The bridge deck and hill steps are chunkier slabs than the refs'
  fine stonework; the spiral tower's ribbons are wider bands.
- Clouds are merged-sphere clusters — volumetric and fluffy, but less
  hand-painted than the refs; birds are simple dark silhouettes.
- Layout is a compressed approximation: relative placement of e.g.
  the drying racks, wheat field and east cottages differs from any
  single reference frame, and the traveler/geese start positions only
  approximate their per-frame spots in the video stills.
- Water reflections are planar-projective with animated distortion;
  they ghost more softly than the refs' painted, broken reflections.
