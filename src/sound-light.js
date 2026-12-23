import {ShaderChunk} from 'three'

// Edges are smoothed by testing four points of a pixel, but its colour is
// worked out only once, in the middle. Where a shape is thinner than a pixel
// that middle can lie outside it, and whatever runs from corner to corner is
// then carried on past them. A gilt rail across the lagoon came out forty
// times darker than black, and now and then endlessly dark. One such pixel
// went through every blur of the glow and blacked out half the picture.
//
// So paint and haze are always taken from a point within the shape.
export const within=code=>code.replace(/\bvarying\b/g,'centroid varying')
for(const name of ['color_pars_vertex','color_pars_fragment'])ShaderChunk[name]=within(ShaderChunk[name])

// No surface gives off less than nothing, nor more than a gilt lantern right
// beside its flame, which comes to about fifty. Everything Three lights
// passes through this one line, and the glow keeps to the same measure.
export const brightest=64
ShaderChunk.opaque_fragment=ShaderChunk.opaque_fragment
  .replace('vec4( outgoingLight,',`vec4(clamp(outgoingLight,0.,${brightest}.),`)

// True for a colour that is endless or no number at all. A comparison cannot
// be trusted with that: a compiler may turn "not less" into "greater or
// equal", which is false for no number, and minus infinity passes for small.
// So look at the bits themselves.
export const unsound=`
bool unsound(vec3 c){
  const uint endless=0x7f800000u;
  uvec3 bits=floatBitsToUint(c)&endless;
  return bits.x==endless||bits.y==endless||bits.z==endless;
}
`
ShaderChunk.common+=unsound

// A lamp right against fur or cloth, or a bump map seen edge on, can come out
// as no number, or far too bright. Such a pixel keeps its plain dye.
export const sane='if(unsound(outgoingLight)||dot(outgoingLight,vec3(1.))>60.)outgoingLight=diffuseColor.rgb*.4;'
