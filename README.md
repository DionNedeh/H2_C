# Nyx & the Borrowed Sky

An offline third-person 3D movement prototype set in Vesper. Play as Nyx, borrow the leap of a golden koi, and make paths between five islands.

## Play

Open [docs/index.html](docs/index.html) from disk in a desktop browser with WebGL 2 and hardware acceleration. The HTML file contains the game, its rendering library, and all textures. It needs no server, account, install, or network connection. Use a keyboard and mouse.

1. Walk toward the golden koi. Press **E** near its trail. Stay on until you reach Tideglass Pier to learn Koi Leap.
2. Press **T** to face the suggested destination. Hold **Q** to see a new arc. Turn with the arrow keys or drag. Use **A** or **D** to bend the arc through a sky ring for an optional speed boost. Release **Q** to ride.
3. Touch the stars at Lotus Lagoon, the High Belfry and Bellwater Market in any order. Return to the start in Celestial Garden. The pier links the farther islands.
4. A completed cast from one island to another leaves a two-way shortcut. Cast again between that pair to replace it. Routes and stars last until you close or reload the page. Keep exploring after the return.

| Keys | Action |
|---|---|
| WASD, C | Move, hold C to walk |
| Drag or arrow keys, wheel | Orbit, zoom |
| Space | Jump or leave a trail early. Hold for a higher jump |
| Shift | Dash, including one in the air |
| E | Catch a nearby trail |
| T, F | Face the next marker, recenter behind Nyx |
| Hold Q, A / D, release Q | Aim, bend, cast |
| X | Cancel a preview |
| R | Return to the last safe island position |
| Esc | Pause, see controls, change graphics or camera, return to the garden |
| H, M | Toggle interface, toggle sound |

The Light detail setting skips bloom and dynamic shadows. Steady camera disables the automatic tracking shot and speed-based field of view. Use T after landing when you want to turn toward the next destination.

## Development

Developed with Node 24 and npm. From the repository root, run `npm ci`, then `npm test` and `npm run build`. Building produces [docs/index.html](docs/index.html). Open it again or reload to see changes. The first dependency install requires npm access. The checked-in game runs without it.

- `src/motion.js` defines island geometry, guidance, fixed-step movement, wake curves, and star progression.
- `src/nyx.js` animates the rig, solves paw placement and bends the coat and tail. `src/portrait.js` builds the face, eyes, hair and ears. `src/tailoring.js` builds the clothing and limbs. `src/groom.js` distributes strands over the skin and batches static detail per joint.
- `src/garden.js`, `src/grove.js` and `src/harbor.js` build the landscape, planting and harbor architecture.
- `src/light.js`, `src/art.js`, `src/creatures.js` and `src/magic.js` handle lighting, materials, the moon, sky whales, particles and koi.
- `src/main.js` and `src/page.html` handle keyboard and mouse input, the camera, generated sound cues and the interface.
- `tests/movement.test.mjs` exercises the movement simulation. `tests/rig.test.mjs` checks paw placement and coat deformation. These tests run without WebGL or scenery.
- The generated textures in `assets/` supply the panoramic sky (`vesper.png`), planting (`botanical.png`) and paving (`slate.png`). Geometry, shaders, additional textures and sounds are constructed at runtime. Three.js is bundled under the MIT license. Its notice is included in the built file.

## Scope

The explorable area is a first slice of the garden and harbor. Distant skyline buildings, the aqueduct, and the overhead sea are scenery. The prototype uses simple collisions for obstacles and landings. A wake can pass through decorative geometry. It does not include combat, saved games, controller or touch support, or the rest of the world.

The self-contained `docs/` directory is the proposed static publishing folder for GitHub Pages. Hosting and ChatGPT Sites compatibility need separate tests before release.
