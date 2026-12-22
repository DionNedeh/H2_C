import {Color,DataTexture,LinearFilter,LinearMipMapLinearFilter,MathUtils,MeshLambertMaterial,RedFormat,RepeatWrapping,Vector3,Vector4} from 'three'
import {localLights} from './lamplight.js'
import {geo,random} from './art.js'
import {tau} from './motion.js'

// In a jump the camera can pass right through the flowers. Open a narrow,
// feathered sightline to the shoulders without moving the boom. Both the sun
// and the Koi Leap still see the complete tree, as does the view beyond Nyx.
const ray={value:new Vector4(0,0,1,0)},target=new Vector3()
export function aimThroughBranches(t,camera,player){
  target.copy(player.p)
  target.y+=1.15
  target.applyMatrix4(camera.matrixWorldInverse).negate()
  const range=target.length()
  target.normalize()
  ray.value.set(target.x,target.y,target.z,Math.max(0,range-.38))
}
export function canopyLight(shader){
  localLights(shader)
  shader.uniforms.branchView=ray
  shader.fragmentShader='uniform vec4 branchView;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
    #include <clipping_planes_fragment>
    float depthOnRay=dot(vViewPosition,branchView.xyz);
    if (depthOnRay < branchView.w) {
      vec3 offset=vViewPosition-depthOnRay*branchView.xyz;
      float width=0.82+0.33*min(1.0,depthOnRay*.4);
      float coverage=max(smoothstep(width*.68,width,length(offset)),
                         smoothstep(branchView.w-.5,branchView.w,depthOnRay));
      float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
      if (coverage<=grain) discard;
    }
  `)
}

// One page of overlapping leaves covers every crown. Each leaf pales from
// stem to tip and shades the ones beneath it. Mipmaps let the page settle
// into the plain colour of the mass as a tree recedes.
let page
export function leafPage(){
  if(page)return page
  const rnd=random(5417),size=128,tone=new Float32Array(size*size).fill(.3),ease=MathUtils.smoothstep
  for(let n=0;n<150;n++){
    const cx=rnd()*size,cy=rnd()*size,a=rnd()*1.6,l=(.085+.06*rnd())*size,w=l*(.4+.2*rnd())
    // Neighbours share a little of their tone, so the mass keeps soft clumps.
    const light=.78+.44*rnd()+.09*(Math.sin(tau*(cx+cy)/size+1.3)+Math.sin(tau*(2*cx-cy)/size+4))
    const ax=Math.cos(a),ay=Math.sin(a),reach=Math.ceil(l*1.4)
    for(let j=-reach;j<=reach;j++)for(let i=-reach;i<=reach;i++){
      const x=Math.floor(cx)+i,y=Math.floor(cy)+j,dx=x+.5-cx,dy=y+.5-cy
      const s=(dx*ax+dy*ay)/l,q=((dy*ax-dx*ay)/w)**2,at=(y&size-1)*size+(x&size-1)
      // The shade reaches a little past the tip.
      const t=(s-.18)/1.18
      if(Math.abs(t)<1)tone[at]*=.72+.28*ease(q/(1-t*t)/(1-.45*t),.5,1.6)
      if(Math.abs(s)<1)tone[at]+=(light*(.725+.275*s)*(.84+.16*ease(q,0,.06))-tone[at])*(1-ease(q/(1-s*s)/(1-.45*s),.72,1))
    }
  }
  // The average leaf leaves a crown's colour as it was.
  const mean=tone.reduce((a,b)=>a+b)/tone.length
  page=new DataTexture(Uint8Array.from(tone,v=>Math.min(255,102*v/mean)),size,size,RedFormat)
  page.magFilter=LinearFilter;page.minFilter=LinearMipMapLinearFilter
  page.wrapS=page.wrapT=RepeatWrapping
  page.generateMipmaps=page.needsUpdate=true
  return page
}

// A crown is a plain ellipsoid. Spread the page over it from the belly, so
// the side seen from the paths keeps whole leaves. That spread would pinch
// them into pleats round the top, so the cap takes a second layer laid
// flat from above, and the two dissolve into each other on the shoulder.
// Edge-on the leaves would smear into streaks, so they fade where the mass
// turns away from the eye. Shade the mass from its lit top to its
// underside, and let a lamp hung beneath warm the leaves above it.
export function leafMass(tip,lamp=0){
  const material=new MeshLambertMaterial(),tint={value:new Color(tip)},glow={value:new Color(lamp)}
  material.onBeforeCompile=shader=>{
    canopyLight(shader)
    Object.assign(shader.uniforms,{leafPage:{value:leafPage()},leafTip:tint,leafLamp:glow})
    shader.vertexShader='varying vec3 leafAt; varying vec2 leafBed;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      mat4 leafFrame=mat4(1.);
      #ifdef USE_INSTANCING
        leafFrame=instanceMatrix;
      #endif
      leafAt=vec3(position.xz*(.85*length(leafFrame[0].xyz)),position.y);
      leafBed=fract(leafFrame[3].xz*.37);
    `)
    shader.fragmentShader='uniform sampler2D leafPage; uniform vec3 leafTip,leafLamp; varying vec3 leafAt; varying vec2 leafBed;\n'+
      shader.fragmentShader.replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      float sky=dot(normal,viewMatrix[1].xyz),lit=smoothstep(-.4,.7,sky);
      float leaf=2.5*mix(texture2D(leafPage,leafAt.xy*pow(1.01-leafAt.z,-.75)+leafBed).r,
                         texture2D(leafPage,leafAt.xy*1.3+leafBed+.5).r,smoothstep(.3,.55,leafAt.z));
      float face=.55*smoothstep(.15,.5,dot(normal,normalize(vViewPosition)));
      diffuseColor.rgb*=mix(.7,1.1,lit)*mix(1.,leaf,face);
      totalEmissiveRadiance+=leafTip*(.07*face*(.5+.5*lit)*smoothstep(1.,1.6,leaf))+leafLamp*diffuseColor.rgb*(.5*sky*min(sky,0.));
    `)
  }
  return material
}

// Only overhead foliage opens a sightline: the crowns, and with them Vesper's
// twigs or a city's hanging shards. Other batches keep the standard matte
// surface. Dress a canopy before its scenery is packed, since every level
// of detail copies the material it finds.
const branch=new MeshLambertMaterial()
branch.onBeforeCompile=canopyLight
export function dressCanopy(batches,tip,lamp,loose='twig'){
  const crown=leafMass(tip,lamp)
  for(const o of batches){
    if(o.geometry===geo.crown)o.material=crown
    else if(o.geometry===geo[loose]&&o.material.isMeshLambertMaterial)o.material=branch
  }
}
