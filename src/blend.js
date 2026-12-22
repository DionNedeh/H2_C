import {v} from './motion.js'

// The simulation takes 120 steps a second and the screen shows whatever
// moment falls between two of them. Nyx and the camera are blended to that
// moment. Do the same for everything else that a step moves, or the train
// would jitter beneath a steady view on any screen that is not 60 or 120 Hz.
// A large jump is a reset or a new ride. Never blend across it.
const mix=(a,b,f,limit)=>Math.abs(b-a)>limit?b:a+(b-a)*f

export function sceneBlend(player,pose){
  const held={engine:0,metres:0,steps:0,u:0,inn:v()},innAt=v()
  // Views read through to the live objects, apart from the blended values.
  const view=Object.create(pose),copies={}
  function through(name,source){
    if(!copies[name]||copies[name].source!==source)copies[name]={source,copy:source?Object.create(source):source}
    return copies[name].copy
  }
  function hold(){
    const {quest:q,ride}=player
    held.engine=q.engine;held.steps=q.steps;held.inn.copy(q.inn)
    // Only a trip to a city counts in metres. The loop uses the engine.
    held.metres=q.trip?.metres??0;held.u=ride?.u??0
  }
  function blend(f){
    const {quest:q,ride}=player,quest=view.quest=through('quest',q)
    // The loop runs from 0 to 1 and starts again.
    const engine=q.engine<held.engine-.5?q.engine+1:q.engine
    quest.engine=mix(held.engine,engine,f,.02)%1
    quest.steps=mix(held.steps,q.steps,f,1)
    quest.inn=held.inn.distanceToSquared(q.inn)>1?innAt.copy(q.inn):innAt.lerpVectors(held.inn,q.inn,f)
    quest.trip=through('trip',q.trip)
    if(q.trip?.metres!==undefined)quest.trip.metres=mix(held.metres,q.trip.metres,f,1)
    view.ride=through('ride',ride)
    if(ride)view.ride.u=mix(held.u,ride.u,f,.1)
  }
  hold();blend(1)
  return {view,hold,blend}
}
