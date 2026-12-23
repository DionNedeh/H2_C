import {Color,ShaderChunk,Vector3,Vector4} from 'three'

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

// The sun's depth texture, set by light.js while High owns a shadow map.
export const sunDepth={value:null}
// Three's soft filter compares sixteen texels one at a time. Their weights
// are a 4 by 4 tent, which four hardware comparisons with linear filtering
// reproduce exactly. Past the solid part of the map the shadow eases out,
// so a long one never ends in a straight line across the ground.
export const solidShadow=.84
const sunFilter=`
#ifdef USE_SHADOWMAP
uniform highp sampler2DShadow sunDepth;
float sunShadow(vec4 p,float bias,float strength,vec2 size){
  p.xyz/=p.w;p.z+=bias;
  if(p.x<0.||p.x>1.||p.y<0.||p.y>1.||p.z>1.)return 1.;
  vec2 rim=smoothstep(${solidShadow},1.,abs(p.xy*2.-1.));
  float open=max(rim.x,rim.y);
  if(open>=1.)return 1.;
  vec2 texel=1./size,f=fract(p.xy*size+.5),base=p.xy-f*texel;
  vec2 wa=2.-f,wb=1.+f;
  vec2 a=base+(1./wa-1.)*texel,b=base+(f/wb+1.)*texel;
  float lit=wa.x*wa.y*textureLod(sunDepth,vec3(a.x,a.y,p.z),0.)
           +wb.x*wa.y*textureLod(sunDepth,vec3(b.x,a.y,p.z),0.)
           +wa.x*wb.y*textureLod(sunDepth,vec3(a.x,b.y,p.z),0.)
           +wb.x*wb.y*textureLod(sunDepth,vec3(b.x,b.y,p.z),0.);
  return mix(1.,mix(lit/9.,1.,open),strength);
}
#endif
`
const filtered=direct.replace(
  /getShadow\( directionalShadowMap[\s\S]*?vDirectionalShadowCoord\[ i \] \)/,
  'sunShadow( vDirectionalShadowCoord[ i ], directionalLightShadow.shadowBias, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowMapSize )')
// A thin edge of sky on whoever stands at the middle of the local lights,
// which is Nyx. It follows the view, not a lamp: strongest where a surface
// turns away from the lens and up to the sky. Set by light.js.
export const skyRim={value:new Color(0,0,0)}
const spots='#if ( NUM_SPOT_LIGHTS'
const rimmed=filtered.replace(spots,`
  vec3 fromHer=geometryPosition-localVolume.xyz,skyward=viewMatrix[1].xyz;
  float tall=dot(fromHer,skyward),wide=dot(fromHer,fromHer)-tall*tall;
  if(tall>.1&&tall<2.4&&wide<.8){
    float turned=1.-min(1.,abs(dot(geometryNormal,geometryViewDir)));
    float open=.3+.7*smoothstep(-.35,.75,dot(geometryNormal,skyward));
    reflectedLight.directDiffuse+=skyRim*(open*turned*turned*turned*smoothstep(.1,.3,tall)*(1.-smoothstep(.45,.8,wide)));
  }
`+spots)
// The low sun and a lantern mirrored in wet slate are several times brighter
// than the grade can show, and would clip to white. Ease the whole direct
// gleam over a knee in its green, the channel that washes a warm light out,
// by one factor for all three so that it keeps its hue. Polished metal is
// left its full glint.
const area='#if ( NUM_RECT_AREA_LIGHTS'
const softened=rimmed.replace(area,`
  float glint=reflectedLight.directSpecular.g;
  if(glint>.45)reflectedLight.directSpecular*=mix((.45+(glint-.45)/(1.+2.22*(glint-.45)))/glint,1.,smoothstep(.2,.5,metalnessFactor));
`+area)
function inject(shader,lights){
  const token='#include <lights_fragment_begin>'
  if(!shader.fragmentShader.includes(token))return
  shader.uniforms.localVolume=volume
  shader.uniforms.sunDepth=sunDepth
  shader.uniforms.skyRim=skyRim
  shader.fragmentShader='uniform vec4 localVolume;\nuniform vec3 skyRim;\n'+sunFilter+shader.fragmentShader.replace(token,lights)
}
// Three passes the renderer as a second argument to onBeforeCompile, so
// the variant is chosen by name and never by a parameter.
export function localLights(shader){inject(shader,rimmed)}
export function groundLights(shader){inject(shader,softened)}

// A bumped face seen exactly edge-on has no area on screen, and Three then
// normalizes a vector of length zero. The result is not a number, which the
// half-float picture keeps as 65504 and the bloom spreads over a third of
// the screen. Keep the plain normal for such a pixel. This is the one
// function behind every bump map, whichever material asks for it.
export function steadyRelief(code){
  return code
    .replace('normalize( dFdx( surf_pos.xyz ) )','dFdx( surf_pos.xyz )')
    .replace('normalize( dFdy( surf_pos.xyz ) )','dFdy( surf_pos.xyz )')
    .replace('vec3 vN = surf_norm;',`
      vSigmaX*=inversesqrt(max(dot(vSigmaX,vSigmaX),1e-20));
      vSigmaY*=inversesqrt(max(dot(vSigmaY,vSigmaY),1e-20));
      vec3 vN=surf_norm;`)
    .replace('return normalize( abs( fDet ) * surf_norm - vGrad );',`
      vec3 bent=abs(fDet)*surf_norm-vGrad;
      float size=dot(bent,bent);
      return size>1e-14?bent*inversesqrt(size):surf_norm;`)
}
ShaderChunk.bumpmap_pars_fragment=steadyRelief(ShaderChunk.bumpmap_pars_fragment)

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
