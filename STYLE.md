# VIBEVILLE — style study (M0)

Studied all 16 reference frames in `refs/` (saffron_t00…t24, tern_t00…t12).
Measured reference colour stats (HSV, PIL, downscaled):

- Daylight frames: mean saturation 0.35–0.40, mean value 0.58–0.64
- Dusk (saffron_t15): S 0.49, V 0.56 (peach sky dominates)
- Night (saffron_t18/21/24): S 0.36–0.38, V 0.35–0.37

## Palette (hex)

| Role | Colour |
|---|---|
| Sky daylight top / horizon | `#9fd8dd` / `#e6f3da` |
| Sky dusk | `#f2a56f` top → `#f8c489` horizon, pink `#e88ca0` band |
| Sky night | `#1b2f5e` top → `#3a4f7d` horizon |
| Sea turquoise (shallow / deep) | `#3ec6c9` / `#1d8fa8` |
| Grass lit / shade | `#74c24a` / `#4c9a3d` |
| Sand | `#ecd3a0` |
| Autumn orange crowns | `#e08a26`, `#cf6717`, `#efa03c` |
| Cypress dark green | `#1e5636` / `#2a6b42` |
| Umbrella pine | `#3d7d3a` flat discs |
| Roof red tiles | `#c53d2a` tiles, `#e0653f` highlights |
| Roof teal shingles | `#2e7d78`, `#3f9a92` |
| Timber house blue | `#26507e` planks, trim gold `#e8b64c` |
| Plaster cream | `#f3ead6` |
| Stone | `#b8bcb0` / `#9aa294`, mortar `#6f766a` |
| Fabric red / yellow / blue | `#c1273f` / `#f2b705` / `#24479e` |
| Dye vat yellow / red / blue | `#e9a812` / `#b3123f` / `#1b3fae` |
| Wood dock / dark timber | `#9a7a56` / `#6e4a2f` |
| Mountains far (atmospheric) | `#b3a4c4` purple-grey, near hills `#7fae6d` |
| Rock arch | `#c9cdc2` pale strata |
| Night window glow | `#ffb84d` emissive, `#ffd88a` hotspots |
| UI forest green | `#14351f`, cream panel `#faf5e6` |

## Brushwork

Short directional gouache strokes on every surface: canvas-generated
stroke textures (grass, tiles, shingles, planks, stone, thatch, foliage,
strata) plus a world-space triplanar-ish noise modulation injected into
the standard material shader so light/shadow breaks follow the strokes,
not the UVs. Faceted low-poly geometry (flat shading, displaced cones /
icosahedra) under the paint. Saturation kept high; fog deliberately
sparse (only far mountains) so the middle distance never goes grey.
Water: turquoise planar reflection with animated distortion and painted
white ripple streaks, foam band at the shore.

## Lighting

- Daylight: warm sun from WNW-high, sky/ground hemisphere, Neutral tone
  mapping, exposure tuned so daylight frames land near S 0.37 / V 0.60.
- Dusk: low orange sun in the west, peach sky, lamps + windows coming on.
- Night: deep-blue ambient, cool moon directional (rim on roofs/trees),
  warm point lights at street lamps / pavilion / spiral tower, emissive
  windows, broken lamp streaks on the water, moon disc + painted clouds.

## Inventories

### Saffron Reach
Hilltop windmill (turning red sails), dark-blue stilt house with sun
emblem + arched windows, red-tiled workshop + tall red house (teal
roof) with smoking chimneys, fabric line (red/yellow/blue lengths),
market pavilion with 3 dye vats (yellow/red/blue), spiral fabric tower
+ sloped drying racks, stone arch bridge, stone steps to the windmill,
wheat field, vegetable plots, sheep + geese, dock with striped awning +
sailboat, lamps/barrels/handcart/orange baskets/clay pots, huge pale
rock arch NW, mountains behind.

### Tern Inlet
River bend with sandy beach, dock + striped awning + sailboat, blue
stilt house, red-tiled cottage, open barn, sheep, lavender/poppies/
wildflowers meadows, distant V bird flock, opposite grassy bank with
poppies in the foreground of wide shots.

### Shared
Traveler (straw hat, red scarf, big backpack, arm-swing/stride walk),
4 follower geese, orange broadleaf + cypress + umbrella pine trees,
cumulus clouds with sunlit tops and blue-grey undersides, smoke,
rocking boat, swaying grass/fabric, idle sheep/geese.
