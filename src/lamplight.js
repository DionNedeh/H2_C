import {ShaderChunk,Vector3,Vector4} from 'three'

// Only the nearest fixtures and one extra distance for the handoff fade
// affect the light pool. Keep a fixed shortlist without sorting the world.
export function lampPool(size){
  const nearest=new Array(size+1),ranges=new Float64Array(size+1)
  return (sources,p)=>{
    ranges.fill(Infinity)
    nearest.fill(null)
    for(const lamp of sources){
      const d=lamp.distanceToSquared(p)
      if(d>=ranges[size])continue
      let i=size
      while(i&&ranges[i-1]>d){
        ranges[i]=ranges[i-1];nearest[i]=nearest[i-1]
        i--
      }
      ranges[i]=d;nearest[i]=lamp
    }
    return nearest
  }
}

// All local lights use the same view space as Three's geometryPosition.
// Enclose their finite ranges in one sphere. Outside it a fragment can
// skip the whole unrolled loop. A negative radius disables the shortcut.
const volume={value:new Vector4(0,0,0,-1)},center=new Vector3()
export function boundLights(lights,p,view){
  let radius=0
  for(const light of lights){
    if(light.intensity===0)continue
    if(light.distance<=0){radius=-1;break}
    radius=Math.max(radius,light.position.distanceTo(p)+light.distance+.01)
  }
  center.copy(p).applyMatrix4(view)
  return volume.value.set(center.x,center.y,center.z,radius)
}

// The Lambert and standard materials multiply their direct response by
// max(dot(N,L), 0). Reject unlit faces before doing the shadow taps. Leave
// a margin at grazing angles, and retain Three's entire clearcoat path.
const chunk=ShaderChunk.lights_fragment_begin
function guard(source,info,condition){
  const start=source.indexOf(info),response=source.indexOf('RE_Direct(',start),end=source.indexOf(';',response)
  if(start<0||response<=start||end<=response)return source
  return source.slice(0,start)+`
    if (${condition}) {
      ${source.slice(start,end+1)}
    }
  `+source.slice(end+1)
}
const point=guard(chunk,'getPointLightInfo( pointLight, geometryPosition, directLight );',`
  any(notEqual(pointLight.color, vec3(0.0))) &&
  (pointLight.distance <= 0.0 || dot(pointLight.position - geometryPosition, pointLight.position - geometryPosition)
      < pointLight.distance * pointLight.distance)
  #ifndef USE_CLEARCOAT
    && dot(geometryNormal,pointLight.position - geometryPosition) >= -0.0001
  #endif
`)
const begin=point.indexOf('PointLight pointLight;')
const end=point.indexOf('#pragma unroll_loop_end',begin)+'#pragma unroll_loop_end'.length
const bounded=begin<0||end<=begin?point:point.slice(0,begin)+`
  vec3 lightOffset=geometryPosition-localVolume.xyz;
  if(localVolume.w<0.0 || dot(lightOffset,lightOffset)<=localVolume.w*localVolume.w){
    ${point.slice(begin,end)}
  }
`+point.slice(end)
const direct=guard(bounded,'getDirectionalLightInfo( directionalLight, directLight );',`
  #ifdef USE_CLEARCOAT
    true
  #else
    dot(geometryNormal,directionalLight.direction)>=-0.0001
  #endif
`)
export function localLights(shader){
  const token='#include <lights_fragment_begin>'
  if(!shader.fragmentShader.includes(token))return
  shader.uniforms.localVolume=volume
  shader.fragmentShader='uniform vec4 localVolume;\n'+shader.fragmentShader.replace(token,direct)
}

// Paving uses the same slate texture and UVs for colour and height.
// Reuse the filtered centre sample for Three's forward bump gradient.
export function pavingRelief(shader){
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
    vec2 dx=dFdx(vMapUv),dy=dFdy(vMapUv);
    float h=bumpScale*sampledDiffuseColor.r;
    vec2 slope=bumpScale*vec2(texture2D(map,vMapUv+dx).r,texture2D(map,vMapUv+dy).r)-h;
    normal=perturbNormalArb(-vViewPosition,normal,slope,faceDirection);
  `)
}

export function luminousMap(shader){
  localLights(shader)
  shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',
    'totalEmissiveRadiance *= sampledDiffuseColor.rgb;')
}
