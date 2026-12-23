import {MathUtils} from 'three'
import {shadowLayer} from './rendering.js'

// Nobody who lives here may hide Nyx. Whoever comes right up to the lens, or
// steps between the lens and him, melts away as one figure and comes back as
// softly. The plants do the same bit by bit (wind.js), but half a person is
// worse than none, so here one number speaks for the whole body.
const {clamp,smoothstep:smooth}=MathUtils

const whole={value:1}
// The same fine grain as in the leaves. It writes depth, needs no sorting and
// costs a comparison while nothing is melting.
export function grain(shader){
  if(shader.uniforms.presence)return
  shader.uniforms.presence=whole
  const marker='#include <clipping_planes_fragment>'
  shader.fragmentShader='uniform float presence;\n'+shader.fragmentShader.replace(marker,marker+`
    if(presence<1.&&presence<=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))))discard;
  `)
}
// Prepare a shared material, so that the first to melt has no shader to wait for.
export function meltable(material){
  const {onBeforeCompile}=material,key=material.customProgramCacheKey()
  material.onBeforeCompile=shader=>{onBeforeCompile.call(material,shader);grain(shader)}
  material.customProgramCacheKey=()=>key+'-melts'
  material.userData.melts=true
  return material
}
// One figure's own copy. It runs the same program and only has another number.
function borrowed(source,presence){
  const own=source.clone()
  own.onBeforeCompile=shader=>{source.onBeforeCompile(shader);shader.uniforms.presence=presence}
  own.customProgramCacheKey=()=>source.customProgramCacheKey()
  return own
}

// How it leaves and returns, in seconds.
const leaving=.26,returning=.62
// `radius` is how far the figure reaches to the sides, wings and all, `core`
// the solid part of it, and `low` and `high` where it begins and ends above
// the ground. Call it after the figure has moved.
export function presence(root,{radius,core=radius,low=0,high}){
  const own={value:1},out={value:1}
  let ease=1,blocked=false,close=false,known=false,ex=0,ey=0,ez=0
  let state=1,parts=null
  function dress(value){
    own.value=value
    const next=value>=1?1:value<=0?0:.5
    if(next!==state){
      // The branch may have grown or shed a part since the last time.
      if(parts)for(const part of parts){
        part.o.layers.mask=part.mask
        if(part.own){part.o.material=part.source;part.own.dispose()}
      }
      parts=null;state=next
      if(state<1){
        parts=[]
        root.traverse(o=>{
          if(!o.material||o.userData.stays)return
          const part={o,mask:o.layers.mask,source:o.material,own:null}
          // Once gone it still throws a shadow, and nothing else is drawn.
          if(!state)o.layers.set(shadowLayer)
          else if(o.material.userData.melts)o.material=part.own=borrowed(o.material,own)
          parts.push(part)
        })
      }
    }
    if(state===.5)for(const {o,mask,own:mine} of parts){
      if(o.isSprite)o.material.opacity*=value
      else if(!mine)o.layers.mask=value>.5?mask:0
    }
    return out.value=value
  }
  // `at` is where its feet are and `focus` who has to stay in sight. Somebody
  // `solid` only gives way to a lens that would go through him.
  function step(dt,s,at,solid=false,fresh=false,focus=s.p){
    const eye=s.lens
    if(!eye)return dress(1)
    const dx=eye.x-at.x,dz=eye.z-at.z,dy=eye.y-clamp(eye.y,at.y+low,at.y+high)
    const gap=Math.hypot(dx,dy,dz)
    // A photographer may stand as close as he likes, but not inside.
    if(s.photo)return dress(smooth(gap,core*.8,core+.3))
    const cut=!known||fresh||Math.hypot(eye.x-ex,eye.y-ey,eye.z-ez)>2.4
    known=true;ex=eye.x;ey=eye.y;ez=eye.z
    close=gap<core+(close?1.05:.7)
    let hides=false
    if(!solid){
      // Compare the two where Nyx stands, as the lens does.
      const fx=focus.x-eye.x,fz=focus.z-eye.z,far=Math.hypot(fx,fz)
      const along=-(dx*fx+dz*fz)/Math.max(1e-4,far*far),slack=blocked?.42:.12
      if(along>.05&&along<(blocked?.97:.94)){
        const aside=Math.abs(dx*fz-dz*fx)/Math.max(1e-4,far)/along
        const top=eye.y+(at.y+high-eye.y)/along-focus.y,foot=eye.y+(at.y+low-eye.y)/along-focus.y
        hides=aside<radius/along+.32+slack&&top>.6-slack&&foot<1.8+slack
      }
    }
    blocked=hides
    const goal=close||hides?0:1
    ease=cut?goal:clamp(ease+dt/(goal?returning:-leaving),0,1)
    // However fast the lens comes, it never sees the inside of anybody.
    const shown=Math.min(smooth(ease,0,1),smooth(gap,core*.8,core+.55))
    return dress(shown)
  }
  root.userData.presence=out
  return Object.assign(step,{out})
}
