import {BufferGeometry,Float32BufferAttribute,Color,MeshStandardMaterial} from 'three'
import {localLights} from './lamplight.js'

// The chimes and needles carry their own light as puzzle cues. Keep
// their colours readable in shadow while the facets pick up highlights.
export const opal=new MeshStandardMaterial({vertexColors:true,roughness:.24,metalness:.22})
opal.onBeforeCompile=shader=>{
  localLights(shader)
  shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`
    #include <emissivemap_fragment>
    totalEmissiveRadiance+=.68*diffuseColor.rgb;
  `)
}

// Turn a banded profile around the Y axis. Each row gives height, radius
// and the colour of the band up to the next row. A repeated height forms
// a square shoulder. Leave the facets split for crisp catches of light.
export function turned(rows,sides){
  const position=[],color=[],tint=new Color()
  const ring=Array.from({length:sides},(_,i)=>{
    const a=i*Math.PI*2/sides
    return [Math.sin(a),Math.cos(a)]
  })
  function corner([y,r],[x,z]){
    position.push(r*x,y,r*z)
    color.push(tint.r,tint.g,tint.b)
  }
  for(let j=1;j<rows.length;j++){
    const low=rows[j-1],high=rows[j]
    tint.set(low[2])
    for(let i=0;i<sides;i++){
      const a=ring[i],b=ring[(i+1)%sides]
      if(low[1]){corner(low,a);corner(low,b);corner(high,a)}
      if(high[1]){corner(low,b);corner(high,b);corner(high,a)}
    }
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(position,3))
  g.setAttribute('color',new Float32BufferAttribute(color,3))
  g.computeVertexNormals()
  return g
}
