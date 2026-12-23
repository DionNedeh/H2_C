// Two settings keep the game comfortable to look at. Everything that moves by
// itself asks here and nowhere else, at the moment it is about to move, so a
// change of either setting counts at once and in every place.
//
// Steady camera is a choice in the game's own settings. The picture belongs to
// the player: the camera moves only when they move it, and nothing sweeps or
// flares across the whole of it. The world seen through it holds back as well.
// Gusts are weaker, sparks and distant lights are slower and softer, fish stir
// the water without leaping and Luna leaves out her somersaults. Nothing stops.
//
// Reduced motion is a wish the player has told their system, for every page
// and program. A new player who has it starts with the steady camera. It calms
// the world and the interface even for somebody who then picks Flow, which only
// gives back the camera that turns to follow a ride or a view. Panels, cards,
// stars and letters change in their place where they would otherwise slide,
// fly, turn or grow.
const wish='(prefers-reduced-motion: reduce)'
let asked,answer=null,view=null
// For the interface. Asks the system once and reads its live answer after.
export function lessMotion(){
  if(globalThis.matchMedia!==asked){asked=globalThis.matchMedia;answer=asked?.(wish)??null}
  return !!answer?.matches
}
// For the camera, the world and whatever covers the whole picture.
export const calm=()=>!!view?.steady||lessMotion()
// The game hands over its own settings once, when it opens them.
export function follow(settings){view=settings}
// How far the air may push things about.
export const breath=()=>calm()?.45:1
