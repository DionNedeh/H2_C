# Nyx & the Borrowed Sky

An offline third-person adventure set in Vesper. The moon missed the midnight train. Without its light, a wandering inn has lost its way across the salt lake. As Nyx, teach a school of koi a new route and bring Orla’s inn home.

## Play

Open [docs/index.html](docs/index.html) from disk in a desktop browser with WebGL 2 and hardware acceleration. The HTML file contains the game, its rendering library, and all textures. It needs no server, account, install, or network connection. Use a keyboard and mouse.

## The Wandering Inn

1. Walk up to Pip, the otter carrying a lantern by the garden pond. Press **E** to talk. Press **T** whenever you want to face the next objective.
2. Lead the fry to the bells at Tideglass Pier. Walk along the road or press **E** beside the golden wake for a ride. The school remembers your route and swims it again. Arriving at the pier teaches Koi Leap.
3. At the bells, press **E** to hear the inn’s call. Echo both phrases with **A**, **S** and **D**. The letters light in order so you can play with sound off. Press **E** to listen again or **X** to leave.
4. Watch the red inn walk to shore. Talk to Orla near its feet. Choose **A** for the lantern market at Bellwater or **D** for the moth dance at Poppy Cove. Confirm with **E**.
5. Walk your own route through the western shallows. The inn follows your footprints. At the gold mooring circle, press **E** to open the festival. You can speak to Orla again to move it.
6. After docking, visit Cato at the High Belfry for a trip on the midnight express. Stay aboard for a full circuit or jump off at any time after boarding. Nell at Lotus Lagoon can change the tide overhead.

All districts are connected by land or shallow water. Koi Leap is optional. A completed cast between districts leaves a two-way shortcut. Bend the preview through a ring for a speed boost. Recast between those districts to replace that route.

| Keys | Action |
|---|---|
| WASD, C | Move, hold C to walk |
| Drag or arrow keys, wheel | Orbit, zoom |
| Space | Jump or leave a trail early. Hold for a higher jump |
| Shift | Dash, including one in the air |
| E | Talk, use a device, board, or catch a nearby trail |
| T, F | Face the next marker, recenter behind Nyx |
| Hold Q, A / D, release Q | Aim, bend, cast |
| X | Leave the bells, exit the berth choice, or cancel a preview |
| R | Return to the last safe position |
| G or Esc | Pause, view the map and controls, change graphics or camera, return to the garden |
| H, M | Toggle interface, toggle sound |

The Light detail setting skips bloom, dynamic shadows and the extra lake reflection pass. Steady camera disables the automatic tracking shot and speed-based field of view. Use T after landing when you want to turn toward the next destination.

## Development

Developed with Node 24 and npm. From the repository root, run `npm ci`, then `npm test` and `npm run build`. Building produces [docs/index.html](docs/index.html). Open it again or reload to see changes. The first dependency install requires npm access. The checked-in game runs without it.

- `src/motion.js` handles fixed-step movement and wake curves. `src/land.js` shares elevation, district positions and rail geometry between the simulation and renderer.
- `src/journey.js` tracks the story, bells, trail history and train. `src/atlas.js` draws the pause map from the world and player state.
- `src/nyx.js` animates the rig, solves paw placement and bends the coat and tail. `src/portrait.js` builds the face, eyes, hair and ears. `src/tailoring.js` builds the clothing and limbs. `src/groom.js` distributes strands over the skin and batches static detail per joint.
- `src/garden.js`, `src/terrain.js`, `src/meadow.js` and `src/grove.js` build roads and vegetation. `src/sky.js` renders the sky, pools and lake.
- `src/town.js`, `src/harbor.js` and `src/citizens.js` create buildings, walkers, rail cars, residents and festivals.
- `src/light.js`, `src/art.js`, `src/creatures.js` and `src/magic.js` handle lighting, materials, the moon, sky whales, particles and koi.
- `src/main.js` and `src/page.html` handle keyboard and mouse input, the camera, generated sound cues and the interface.
- `tests/movement.test.mjs` exercises the movement simulation. `tests/rig.test.mjs` checks paw placement and coat deformation. These tests run without WebGL or scenery.
- The generated textures in `assets/` supply the panoramic sky (`vesper.png`), planting (`botanical.png`) and paving (`slate.png`). Geometry, shaders, additional textures and sounds are constructed at runtime. Three.js is bundled under the MIT license. Its notice is included in the built file.

## Scope

This chapter spans the garden, pier, harbor streets, belfry, lagoon and western shallows. Buildings have exterior facades. The overhead sea, distant skyline and aqueduct are scenery. Scenery collisions are approximate, so a cast, a moving building or the camera can intersect decorations. Leaving the playable shoreline returns Nyx to safety.

The game keeps the current adventure in memory until the page reloads or closes. Combat, controller and touch support and the remaining concept regions are outside this build.

The self-contained `docs/` directory is the proposed static publishing folder for GitHub Pages. Hosting and ChatGPT Sites compatibility need separate tests before release.
