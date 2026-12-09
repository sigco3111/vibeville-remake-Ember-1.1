# VIBEVILLE — browser remake

A stylized 3D coastal village in the browser, rebuilt from the 16
reference frames in `refs/`: two explorable scenes (**Saffron Reach**,
the dyers' village, and **Tern Inlet**), each in **Daylight / Dusk /
Night**, with a walkable traveler (straw hat, red scarf, big backpack)
followed by four geese.

## Run

```bash
pnpm install
pnpm dev        # Vite on http://0.0.0.0:5288
```

Open http://localhost:5288 in Chrome. Production build: `pnpm build`.

## Controls

- **Drag** to orbit, **scroll** to zoom (camera follows the traveler)
- **WASD** (or arrows) to walk — arm swing, stride, scarf flutter animated
- **H** hides/restores the whole interface
- Top-right dropdowns switch scene and time of day

## What's inside

- **Saffron Reach**: hilltop windmill with turning red sails, dark-blue
  stilt house with sun emblem, red-tiled workshop + tall red house with
  smoking chimneys, fabric line, dye pavilion (yellow/red/blue vats),
  spiral fabric tower + drying racks, stone arch bridge + hill steps,
  wheat field, vegetable plots, sheep, dock with striped awning and
  sailboat, lamps/barrels/cart/pots, distant rock arch and mountains.
- **Tern Inlet**: river bend with sandy beach, dock + sailboat, blue
  stilt house, red cottage, barn, sheep, lavender/poppy/daisy meadows,
  V-formation bird flock, opposite grassy bank.
- **Night**: deep-blue palette, moon + stars, emissive windows, real
  point lights at lamps/lanterns, broken lamp reflections on the water,
  moonlit rims.
- **Brushwork**: procedural canvas gouache-stroke textures on every
  surface (grass, tiles, shingles, stone, thatch, foliage, strata) plus
  a world-space shader modulation so light/shadow transitions break up
  like paint. Faceted low-poly geometry throughout; instanced grass,
  flowers and wheat (wind-swayed in the vertex shader).
- **Water**: planar reflections (`Reflector`, 768px, distortion shader)
  restricted by layers to major objects only — buildings, trees, boat,
  characters, terrain. Grass/flowers/clouds/smoke are layer 1 and never
  enter the reflection pass. The reflection target uses no MSAA, and
  shadow maps refresh on alternate frames. Foam ribbons hug both shores.
- **Ambient animation**: sails turn, chimney smoke rises, birds cross
  the sky, the boat rocks, water ripples, fabric/grass sway, sheep
  graze, geese waddle after the traveler.

## Verification tools

```bash
pnpm shots           # 16 camera presets vs refs -> shots/compare_*.jpg
pnpm shots --perf    # fps per preset (single session) -> shots/perf.json
pnpm shots --soak    # 30 scene/lighting switches, resource-growth check
node scripts/walk-test.mjs   # WASD walk smoke test
```

`window.__VIBEVILLE__` exposes `setScene`, `setLighting`,
`setCameraPreset(name)`, `getCameraPresets()`, `getStats()` (fps, draw
calls, triangles, `renderer.info.memory`, context-lost, GPU renderer
string via `WEBGL_debug_renderer_info`) and `measure(seconds)`.

## Performance (measured)

Renderer (headless Chrome, this machine): **ANGLE Metal Renderer:
Apple M4** — a real GPU, not SwiftShader. At 1728×972 every preset
measured a vsync-capped **60 fps** (16.6 ms) over 3 s samples; see
`shots/perf.json` for per-preset numbers. Visible triangles per frame
are ~55–80k (`renderer.info`, which also counts the reflection pass),
well under the 1M budget. Soak: geometry/texture counts identical
before/after 30 switches (1630 / 27).

## Project layout

- `src/main.ts` — renderer, sky/lighting rigs, controls, traveler +
  geese following, camera presets, debug API
- `src/world.ts` — terrain heightfields + vertex colours, both scene
  assemblies, water reflection, foam, mountains, rock arch
- `src/builders.ts` — houses, windmill, spiral tower, trees, boat,
  dock, bridge, props, creatures, instanced scatter
- `src/textures.ts` / `src/materials.ts` — procedural gouache textures
  and the world-space brush shader injection
- `STYLE.md` — palette/materials study; `PROGRESS.md` — milestone log,
  pass-by-pass discrepancies and measured colour differences
