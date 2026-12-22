# Implementation plan: visual and performance pass

This plan merges four rounds of review findings, 40 items in all, into one ordered list of work. Several
findings edit the same function or even the same line. Here each piece of code has exactly one owner, so nothing is
written twice or undone by a later step.

Starting point: commit `7fdd1d8`, 275 tests passing, `check:scenery` High average 199 meshes and 705,480 triangles.

## Ground rules

- **Same picture, less work** comes first. Deliberate visual changes are marked *visual* below.
- Existing tests keep their meaning. A test changes only when it asserts the very thing being replaced, and the new
  version must check the same promise.
- `docs/index.html` is rebuilt and committed with the source, because the Pages workflow compares them.
- Playthroughs and judgements of feel belong to the player. Graphics checks here stay short and focused.
- No smaller HDR format, texture compression, reduced antialiasing, automatic resolution scaling or Three.js upgrade.

## Where the findings overlapped

| Shared code | Findings | Resolution |
|---|---|---|
| The sun shadow lookup line | A1, D1 | One `sunShadow()` shader function does the 4-read filter and the soft rim |
| `prepareSun()` | B1, I1 | One block snaps to the shadow grid and slides toward the view |
| `resize()` in `main.js` | F1, F2, I2, B5, A6, G2, F3 | Rewritten once. One place decides canvas size, scene scale and point scale |
| The `onLoad` sequence | C1, C2, J1 | One order: characters, shaders, textures, first shop, first frame |
| Texture upload helper | C2, J1, G2 | One `uploadTextures()`, used at load and after a Detail switch |
| Scenery packing in `distance.js` | A2, A3, A4, D3, F4 | One edit to the packer and its detail table |
| `ports.js` street layer | A3, H1, H2, H3, H4 | One edit to the city update |
| Koi and spark code in `magic.js` | C3, E2, F6, B5, F2 | One edit |
| Resident distances | F5, H4, C1 | Edited together, since H4 makes characters build earlier and C1 makes that cheap |
| Point sprites | B5, F2 | One shared scale, taken from the scene buffer rather than the canvas |

## Problems found while combining them

These come from reading the fixes against each other and against the code, and are handled in the packages below.

1. **The wider selection camera needs a much deeper far plane.** With only a small allowance, a corner of the real view
   leaves it after about 0.2° of turning instead of the intended 3°.
2. **The padded sun view must also tolerate the sun's own swing** west of Vesper, or it would repack every step there.
3. **Near-to-far sorting must skip buildings.** Coplanar pieces in one batch could otherwise swap order and flicker.
4. **The lake's reflection reads last frame's shadow map with this frame's matrix.** Harmless while the map barely
   moves, visible once it slides with the camera. The reflection has to use the matrix the map was drawn with.
5. **A redraw behind the pause menu must also refresh the scenery.** After a switch to High, the packed batches still
   hold Light's detail and no shadow casters.
6. **Two overlapping shader warm-ups would clear each other's busy flag.** They run as one sequence.
7. **The sharper stretch costs 13 reads per pixel**, so it is skipped when the scene already matches the canvas.
8. **Sliding the shadow map could carry Nyx into its new soft rim.** With the camera pushed close, Nyx's own shadow
   would have faded away. The slide now stops at the part of the map that is not fading.
9. **Rocks had no other entry in the distance table.** Removing theirs also stopped them being culled, so large groups
   of rocks are now culled at full detail.
10. **Residents who stay with the streets would all be dressed in one frame** on arrival. They are now dressed one a
    frame.
11. **A change of Detail prepares only what is attached.** The streets of a sleeping city are handed over separately,
    or their images would still be uploaded on arrival.
12. **The exact pixel count arrives after a frame is drawn and before it is shown.** Resizing the canvas right then
    showed an empty one. The count is now noted, and used at the start of the next frame.

## Work packages

They are done in this order. Each one ends with `npm test`, and with `npm run check:scenery` when it touches scenery.

### 1. Sunlight: `lamplight.js`, `light.js`

- [x] **A1 + D1** `sunShadow()`: four hardware comparisons in place of sixteen reads, then a fade over the last 16% of
      the map (*visual*). The map gains a depth texture and keeps its colour output for materials that use Three's
      own lookup.
- [x] **B1 + I1** Snap the light to its own shadow grid, then slide the map sideways toward the view, never past the
      edge of what the camera sees (*visual*). Rooms do not slide.
- [x] The reflection pass uses the matrix that belongs to the map it reads (problem 4).

### 2. Final image: `light.js`, `bloom.js`, `water.js`, `main.js`, `wayfinding.css`

- [x] **F1** Draw at full resolution when the limit is within 9% of it (*visual*).
- [x] **F2** High keeps its canvas at the screen's resolution, and the colour pass stretches the scene with a sharper
      filter when needed (*visual*).
- [x] **I2** Match the canvas to the browser's exact pixel count, with today's behaviour as the fallback.
- [x] **B5** One `pointScale` for all custom point sprites, and the koi strand follows the scene scale (*visual*).
- [x] **F3 + G2** Redraw behind the pause menu after a settings change, and prepare shaders and textures there after a
      Detail switch.
- [x] **B2** Four-sample bright pass (*visual*).
- [x] **B3** Correct blending of the lake reflection, with an antialiased target (*visual*).
- [x] **A5, A6** Drop the invisible HUD blur, and move the goal marker without layout.

### 3. Draw order and transforms: `grove.js`, `terrain.js`, `quays.js`, `outerlands.js`, `garden.js`, `main.js`

- [x] **A2** Draw foliage, ground, quays and distant ridges after what covers them.
- [x] **A7** Stop early where the high tide is fully transparent.
- [x] **A8** Drop leaf-card cells with no visible leaf, keeping a 16-texel margin.
- [x] **A9** The scene and the outdoor group never move, so stop recomputing them.

### 4. Scenery packing: `distance.js`, `sun-view.js`, `garden.js`, `ports.js`

- [x] **A3** Select with a margin and repack only when the view or the light leaves it. Off by default, on for Vesper
      and both cities (problems 1 and 2).
- [x] **A4** Pack foliage from near to far on each repack (problem 3).
- [x] **D3, F4** Keep small plants to about 100 m, and stop rocks and nearby treetops changing shape (*visual*).

### 5. Cities, residents and wildlife: `ports.js`, `lanterns.js`, `keepsakes.js`, `nightlife.js`, `citizens.js`

- [x] **H1, H2, H3** Lantern glows stay lit from afar, and street detail follows Nyx with the line at 88 m (*visual*).
- [x] **H4** Pocket doors, wildlife and city residents appear from farther away (*visual*).
- [x] **F5** Characters swap to their simple stand-in at 30 m (*visual*).

### 6. Freezes and loading: `main.js`, `citizens.js`, `art.js`, `postbird.js`, `images.js`, `magic.js`

- [x] **C1, C2, J1** Build the remaining characters, the nearest shop and every outdoor texture behind the cover.
- [x] **C3** One koi model shared by every trail.
- [x] **C4** Remember converted colours.
- [x] **C5** Build the Night Post swallow at load.
- [x] **G3** Use the browser's own base64 decoder when it has one.

### 7. Motion and particles: `main.js`, `magic.js`, `parlour.js`

- [x] **E1** Blend the train, the walking inn and the ridden koi between simulation steps, as Nyx already is.
- [x] **E2** The same number of sparks at every refresh rate.
- [x] **F6** Correct particle colours in Light (*visual*).

### 8. Nyx's shadow, signs and defaults: `rig-batches.js`, `nyx.js`, `tradesigns.js`, `shopfront.js`, `settings.js`

- [x] **G1** A simpler model for Nyx's shadow pass only.
- [x] **D2** Shop signs at twice the detail, without the empty rows (*visual*).
- [x] **B4** Smooth gradients on by default for new players. Saved settings are kept (*visual*).

### 9. Finish

- [ ] Review the whole diff independently and fix what is confirmed.
- [x] Short browser check of High and Light, pausing, resizing and switching Detail.
- [ ] Update `README.md`, rebuild `docs/index.html`, and confirm the build is reproducible.

## Coverage

| Findings | Package |
|---|---|
| A1, B1, D1, I1 | 1 |
| A5, A6, B2, B3, B5, F1, F2, F3, G2, I2 | 2 |
| A2, A7, A8, A9 | 3 |
| A3, A4, D3, F4 | 4 |
| F5, H1, H2, H3, H4 | 5 |
| C1, C2, C3, C4, C5, G3, J1 | 6 |
| E1, E2, F6 | 7 |
| B4, D2, G1 | 8 |

## What still needs a real machine

A container without a graphics card can confirm that shaders compile, that states change correctly and that pictures
match. It cannot judge these:

- Frame rate and GPU time, especially 1440p after F1 and 4K after F2.
- Whether I2 lines up exactly at 125% and 150% display scaling.
- Smoothness of the train at 75, 144, 165 and 240 Hz.
- How the *visual* items look and feel in play.
