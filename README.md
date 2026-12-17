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

All playable districts are connected by land or shallow water. Koi Leap is optional. A completed cast between districts leaves a two-way shortcut. Turn to steer the landing and bend the middle through a ring for a speed boost. A red preview marks a collision. Turn or bend until the route clears. A train or house crossing a route can interrupt the ride. Recast between those districts to replace the route.

## Views from the train

On the southern bend, turn toward the water to see the clock towers, hanging gardens and passing trams. Look west from the salt lake for the ringed planet and the sky whales. The outer harbors and airships are scenery beyond the wading boundary. The route, landing points and places Nyx can visit remain the same.

## Open doors

Open the map with **G**. Use the destination list to track any of the 18 striped shopfronts or the red inn. The first entry returns to the story. Press **T** to face the marker. Shops and the inn are available from the start.

- Press **E** near a shop door, or **B** beside the walking inn. At Orla’s feet, E still handles the story and festival. B opens the inn even while it is walking.
- Inside, walk to the keeper at the counter and press **E** to talk. Accept a request, follow the glowing workstations and bring the finished order to the guest. Ask the keeper to hear the request again.
- Choose ingredients with **A / S / D**, catch a needle in the gold band with **E**, turn an hour hand with **A / D**, or trace a constellation in order. **X** steps away. Mistakes can be retried.
- Walk back to the front door and press **E**, or press **B** from anywhere inside. Each address remembers unfinished work. A served guest gets a parcel and a star appears above the door. The inn and the outdoor trails wait while Nyx is inside.

### The Night Post

After serving a guest, press **P** inside their shop or inn to take their letter. Follow the folded swallow through five wind chimes, then reach the winged postbox by the garden pavilion. There are five regional routes. Run for a personal best or take your time. The map shows the remaining route. **X** outside a Koi preview returns the letter. Revisit the same address to try again.

## Controls

| Keys | Action |
|---|---|
| WASD, C | Move, hold C to walk |
| Click in the game, Esc | Capture the mouse for free look, release it |
| Arrow keys, wheel | Orbit, zoom |
| Space | Jump or leave a trail early. Hold for a higher jump |
| Hold Shift while moving | Sprint |
| E | Talk, enter a shop, use a device, board or catch a nearby trail |
| B, P | Enter the inn or leave a room, start the Night Post after serving a guest |
| T, F | Face the next marker, recenter behind Nyx |
| Hold Q, A / D, release Q | Aim, bend, cast |
| X | Leave the bells, exit the berth choice, or cancel a preview |
| R | Return to the last safe position |
| G, or Esc with the mouse already released | Pause, view the map and controls, change graphics or camera, return to the garden |
| H, M | Toggle interface, toggle sound |

If a browser blocks pointer lock, a click still enables mouse look within the window. Escape releases it. The Light detail setting skips bloom, dynamic shadows and the extra lake reflection pass. Steady camera disables the automatic tracking shot and speed-based field of view. Use T after landing when you want to turn toward the next destination.

## Development

Developed with Node 24 and npm. From the repository root, run `npm ci`, then `npm test` and `npm run build`. Building produces [docs/index.html](docs/index.html). Open it again or reload to see changes. The first dependency install requires npm access. The checked-in game runs without it.

- `src/motion.js` handles fixed-step movement and wake curves. `src/land.js` shares elevation, district positions and rail geometry between the simulation and renderer.
- `src/journey.js` tracks the story, bells, trail history and train. `src/atlas.js` draws the pause map from the world and player state.
- `src/places.js`, `src/visits.js` and `src/service-ui.js` share the address book, dialogue, indoor navigation, orders and map controls. `src/post.js` and `src/postbird.js` handle delivery routes, the swallow and the postbox.
- `src/interiors.js` caches rooms by trade. `src/parlour.js`, `src/furnishings.js`, `src/desktop.js`, `src/mobiles.js` and `src/workshop.js` build the architecture, fittings, ornaments and animated workstations.
- `src/nyx.js` animates the rig, solves paw placement and bends the coat and tail. `src/portrait.js` builds the face, eyes, hair and ears. `src/tailoring.js` builds the clothing and limbs. `src/groom.js` distributes strands over the skin and batches static detail per joint.
- `src/garden.js`, `src/terrain.js`, `src/herbarium.js`, `src/meadow.js` and `src/grove.js` build roads and vegetation. `src/distance.js` groups plants into districts and switches their level of detail.
- `src/world.js` defines the sea profile for the horizon, islands and reflections. `src/sky.js`, `src/firmament.js`, `src/clouds.js`, `src/outerlands.js`, `src/water.js` and `src/tidepools.js` draw the layered sky, ridges and water.
- `src/archipelago.js` and the `src/harbor-*.js` modules build the outer harbors and their traffic. `src/express.js` adds the moving wheelsets and painted carriage roofs. `src/sight.js` keeps the camera clear of nearby buildings.
- `src/town.js`, `src/shopfront.js`, `src/harbor.js` and `src/citizens.js` create buildings, walkers, rail cars, residents and festivals.
- `src/light.js`, `src/lanterns.js`, `src/finishes.js` and `src/art.js` handle lighting and materials. `src/creatures.js`, `src/skywhales.js` and `src/magic.js` animate the moon, sky whales, particles and koi.
- `src/main.js`, `src/look.js` and `src/page.html` handle keyboard and mouse input, the camera, generated sound cues and the interface.
- `tests/movement.test.mjs` exercises the movement simulation. `tests/rig.test.mjs` checks paw placement and coat deformation. `tests/visits.test.mjs` and `tests/post.test.mjs` cover the indoor activities, input and courier progression. The avatar, resident and horizon suites check model clearances, the curved sea, camera obstructions and foliage detail levels. All tests run without WebGL.
- The generated textures in `assets/` supply the panoramic sky (`vesper.png`), planting (`botanical.png`), paving (`slate.png`), twilight clouds (`dawn.png`), architectural surfaces (`gilt.png`) and interior fabrics, stained glass and artwork (`parlour.png`). Geometry, shaders, additional textures and sounds are constructed at runtime. Three.js is bundled under the MIT license. Its notice is included in the built file.

## Scope

This chapter spans the garden, pier, harbor streets, belfry, lagoon and western shallows. The red inn and 18 shopfronts lead into separate interior scenes. The shops share six trade designs with individual keepers, colors and orders. The two smaller walking houses, market stalls and towers remain exterior scenery. The overhead sea, distant skyline and aqueduct are scenery. Scenery collisions are approximate, so a cast, a moving building or the camera can intersect decorations. Leaving the playable shoreline returns Nyx to safety.

The game keeps the current adventure, orders and delivery records in memory until the page reloads or closes. Combat, controller and touch support and the remaining concept regions are outside this build.

The self-contained `docs/` directory is the proposed static publishing folder for GitHub Pages. Hosting and ChatGPT Sites compatibility need separate tests before release.
