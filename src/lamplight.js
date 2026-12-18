import {ShaderChunk} from 'three'

// Three evaluates the physical material response even when attenuation is
// exactly zero. Keep its own BRDF and shadow loop, but reject local lights
// at the cutoff first. Only opt in for materials using this fragment chunk.
const chunk=ShaderChunk.lights_fragment_begin
const start=chunk.indexOf('getPointLightInfo( pointLight, geometryPosition, directLight );')
const response=chunk.indexOf('RE_Direct(',start)
const end=chunk.indexOf(';',response)
const bounded=start<0||response<=start||end<=response?chunk:chunk.slice(0,start)+`
  if (any(notEqual(pointLight.color, vec3(0.0))) && (pointLight.distance <= 0.0 ||
      dot(pointLight.position - geometryPosition, pointLight.position - geometryPosition)
      < pointLight.distance * pointLight.distance)) {
    ${chunk.slice(start,end+1)}
  }
`+chunk.slice(end+1)

export function localLights(shader){
  shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_begin>',bounded)
}
