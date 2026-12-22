import * as T from 'three'
import {groundLights} from './lamplight.js'
import {tidepools} from './tidepools.js'
import {tileSurface} from './visibility.js'
import {weather} from './noise.js'
import {tau,obstacles} from './motion.js'
import {paving,pavingRelief} from './grove.js'
import {inlaidStone} from './inlay.js'
import {elevation,here,plazas,roadPaths as paths,shore,tide} from './land.js'
import {seaLevel} from './world.js'
import {shops,shopWalks} from './places.js'
import {mesh,random,rgb} from './art.js'
import {freeForLamp,moorings,berthDial,lanterns as pierLamps} from './vesper.js'

const fade=T.MathUtils.smoothstep
// A static foundation shades the ground at its foot, and the blades that
// grow beside it. These say which obstacles stand on the ground, how far
// from one of radius r its shade reaches, and the light left at a distance.
export const founded=o=>!o.koiOnly&&o.h>=.54&&o.y<=elevation(o.x,o.z)+.44
export const contactReach=r=>r+Math.min(1.17,.34+r*.56)
export const contactShade=(d,r)=>.412+.588*fade(d,r*.62,contactReach(r))

export function terrain({scene,foliage,put,lamp,plants,glow,tree,updates}){
  const rnd=random(437)
  const map=paving()
  const land=new T.PlaneGeometry(136,130,340,325)
  land.rotateX(-Math.PI/2);land.translate(-2,0,-29)
  const {position:p,uv}=land.attributes
  const field=new Float32Array(p.count).fill(30)
  // Signed distance to a road edge. Stamp only the narrow strip along each path.
  function pave(route,width){
    for(const {x,z} of route){
      const cx=Math.round((x+70)*2.5),cz=Math.round((z+94)*2.5)
      for(let j=cz-12;j<=cz+12;j++)for(let i=cx-12;i<=cx+12;i++){
        const n=j*341+i
        field[n]=Math.min(field[n],Math.hypot(p.getX(n)-x,p.getZ(n)-z)-width)
      }
    }
  }
  for(const {width,route} of paths)pave(route,width)
  for(const [i,shop] of shops.entries()){
    pave(shopWalks[i],1.04)
    pave([shop.door],1.32)
    pave([shop],2.18)
  }
  const roadAt=(x,z)=>field[Math.round((z+94)*2.5)*341+Math.round((x+70)*2.5)]
  const colors=[],depth=new Uint8Array(p.count),submerged=new Uint8Array(p.count)
  // Slate, the two greens of the lawns and the rose of the western heath.
  const [slate,shade,blade,heather]=[0xb5acc1,0x334453,0x587554,0x965672].map(c=>rgb(c))
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),h=elevation(x,z)
    let d=field[i]
    for(const [a,b,r] of plazas)d=Math.min(d,Math.hypot(x-a,z-b)-r)
    field[i]=d
    const f=fade(d,-.16,.29)
    const noise=.5+.25*Math.sin(x*1.3+Math.sin(z))+.25*Math.cos(.5*z+.38*x)
    const grass=shade.clone().lerp(blade,noise).lerp(heather,fade(-x,11,38)*.49)
    const col=slate.clone().lerp(grass,f).multiplyScalar(.95+.12*rnd())
    if(h<tide+.09)col.lerp(rgb(0x60758c),.6)
    colors.push(col.r,col.g,col.b)
    // Sink only the non-walkable skirt. It must stay below the curved sea
    // even in the corners of the rectangular height field.
    const y=h+f*fade(h,-.13,.02)*.054*noise-3*fade(shore(x,z),1.021,1.1)
    p.setY(i,y)
    // The opaque sea covers this skirt. Allow for curvature between the
    // sea mesh's rings and depth precision at the far side of the island.
    if(y<seaLevel(x,z)-.18)submerged[i]=1
    const water=(x-27)**2+(z+11)**2<4.15**2?.934:tide
    depth[i]=255*T.MathUtils.clamp((water-y+.09)/.58,0,1)
    uv.setXY(i,x/6.9,z/6.9)
  }
  const contour=new T.DataTexture(depth,341,326,T.RedFormat)
  contour.magFilter=contour.minFilter=T.LinearFilter
  contour.needsUpdate=true
  scene.userData.contour=contour
  land.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  land.computeVertexNormals()
  const ground=mesh(scene,land,new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.071,vertexColors:true,
    roughness:.77,metalness:.14}))
  // Share the unfiltered distance so the inlay follows the paving through
  // junctions, shop walks and sloping squares, stopping at the waterline.
  land.setAttribute('edge',new T.BufferAttribute(field,1))
  // Lamplight on the ground, filled in once every lantern has its place.
  const shine=new Uint8Array(p.count)
  land.setAttribute('lamp',new T.BufferAttribute(shine,1,true))
  ground.material.onBeforeCompile=shader=>{
    groundLights(shader)
    inlaidStone(shader)
    // The slate's joints stop at the grass.
    pavingRelief(shader,{over:'slope*=1.-turf;'})
    shader.uniforms.loam={value:weather()}
    shader.uniforms.waterline={value:tide}
    const tone=c=>`vec3(${c.toArray()})`
    // The third distance is the height over still water. A level shore is
    // steepened to a one-in-five bank, so its tide line stays as narrow.
    // The vertex colours fade to slate beside a road, and lawn is what each
    // would be without one, so that the grass keeps its colour to its edge.
    shader.vertexShader='attribute float edge,lamp;uniform float waterline;varying vec3 verge,lawn;varying vec2 site;varying float lampGlow;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float lift=position.y-waterline,fall=length(normal.xz)/max(normal.y,.05);
      verge=vec3(edge,smoothstep(.025,.11,lift),lift*clamp(.2/max(fall,.001),1.,8.));site=position.xz;lampGlow=lamp;
      float drift=.5+.25*sin(position.x*1.3+sin(position.z))+.25*cos(.5*position.z+.38*position.x);
      vec3 sod=mix(mix(${tone(shade)},${tone(blade)},drift),${tone(heather)},.49*smoothstep(11.,38.,-position.x));
      lawn=color*sod/mix(${tone(slate)},sod,smoothstep(-.16,.29,edge));
    `)
    shader.fragmentShader='uniform sampler2D loam;varying vec3 verge,lawn;varying vec2 site;varying float lampGlow;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      vec4 tint=diffuseColor;
      #include <map_fragment>
      vec4 motes=texture2D(loam,site*.27);
      vec4 loamMap=texture2D(loam,site*.067+.031*motes.gb);
      float range=length(vViewPosition);
      float clarity=1.-smoothstep(5.,18.,range);
      // Long cells of the same field, combed across the low sun, are blades.
      vec4 blades=texture2D(loam,vec2(dot(site,vec2(.9,1.16)),dot(site,vec2(-.63,.49)))+.15*loamMap.gb);
      float stroke=.3*blades.r+.35*(blades.g+blades.b)+.013;
      // A soaked rim at the water, then the pale line the last tide left.
      float bank=verge.z+.02*(motes.g-.5);
      float wet=1.-smoothstep(.012,.055,bank);
      float strand=smoothstep(.04,.062,bank)*(1.-smoothstep(.078,.1,bank));
      // The heath of the western shore is cropped closer than the lawns.
      float heath=smoothstep(11.,38.,-site.x);
      // Seen along a slope the blades would run together into streaks, so
      // they are drawn only where the ground is turned toward the eye.
      float nearby=(1.-smoothstep(4.,12.,range))*smoothstep(.1,.3,dot(vNormal,vViewPosition)/range)*smoothstep(.055,.1,bank)*(1.-.85*heath);
      // The grass ends in a ragged lip over the slate outside the inlay.
      float lip=verge.x-.05+.24*(motes.r-.46)+.12*(stroke-.5);
      float lipWidth=.035+min(.6*fwidth(verge.x),.12);
      float turf=smoothstep(-lipWidth,lipWidth,lip);
      float eave=smoothstep(-lipWidth-.07,-lipWidth,lip)*(1.-turf);
      // The kerb dulls toward the grass, and never mirrors the sky as the
      // paving does.
      float matte=max(turf,smoothstep(-.16,.29,verge.x));
      float pollen=smoothstep(.836,.96,motes.a)*clarity;
      float tuft=smoothstep(.35,.74,loamMap.r+.126*motes.g-.071*motes.b);
      float lush=smoothstep(.3,.68,motes.r+.2*(motes.g-.5)+.25*(loamMap.b-.5));
      float dab=smoothstep(.57,.68,stroke)*nearby;
      float value=.21+.212*tuft+.306*motes.r+.134*(motes.b-.5)+.1*lush+.2*(stroke-.5)*nearby;
      vec3 dirt=tint.rgb*mix(vec3(1.065,.812,1.02),vec3(.79,1.18,1.14),tuft)*value;
      dirt*=mix(vec3(.93,.97,1.1),vec3(1.05,1.08,.92),.7*lush);
      dirt+=vec3(.1,.17,.11)*dab+vec3(.047,.075,.054)*pollen;
      dirt=dirt*mix(vec3(1.),vec3(.62,.68,.78),wet)+vec3(.38,.34,.3)*strand*(.55+.9*motes.r);
      // The vertex colour is applied to all of this afterwards. Trade the
      // slate in it for the lawn. A sample off the edge of a triangle can
      // read that colour at zero or below, so it is held above it here and
      // where it is applied.
      vec3 paint=max(vColor,vec3(.004));
      dirt*=lawn/paint;
      // Blades lean every way, and each catches the light on one side.
      vec2 lean=(blades.gb-.5)*(.35*nearby*turf);
      float worn=1.-.135*loamMap.g+.104*motes.b;
      diffuseColor.rgb=mix(diffuseColor.rgb*worn*(1.-.35*eave),dirt,turf);
      diffuseColor.rgb+=vec3(.04,.031,.03)*(1.-turf)*pollen;
      vec2 cuts=roadInlay(verge.x)+.24*(1.-verge.y);
      vec3 alloy=vec3(1.,.49,.174)*(.86+.26*loamMap.g);
      float gleam=.62;
    `)
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <color_fragment>','diffuseColor.rgb*=paint;')
      .replace('#include <roughnessmap_fragment>',`
        float roughnessFactor=roughness*sampledDiffuseColor.g;
        roughnessFactor=mix(clamp(roughnessFactor+.068*loamMap.g,.27,.65),.852,matte);
        roughnessFactor=mix(roughnessFactor,.33,wet*turf);
      `)
      .replace('#include <metalnessmap_fragment>',`
        #include <metalnessmap_fragment>
        metalnessFactor*=1.-matte;
      `)
      // The blades tilt the finished normal. Baked lamplight takes the colour
      // of whatever it falls on, and dark grass needs a little more of it
      // than pale slate to show a pool.
      .replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        if(lean!=vec2(0.))normal=normalize(normal+mat3(viewMatrix)*vec3(-.61*lean.x-.79*lean.y,0.,.61*lean.y-.79*lean.x));
        totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.44,.13)*lampGlow*(1.2+.2*turf);
      `)
  }
  ground.receiveShadow=true
  // Below the foliage and buildings that hide it, and before the water (9).
  ground.renderOrder=8
  updates.push(tileSurface(ground,8,0,{mask:submerged,height:tide+.5}))
  const stones=[]
  for(const {width,route} of paths){
    for(const s of [-1,1]){
      for(let j=0;j<route.length;j+=4){
        const q=route[j],t=route[Math.min(j+1,route.length-1)].clone().sub(route[Math.max(0,j-1)]).normalize()
        const d=s*(width+.57+rnd()*.58)
        const b=here(q.x+d*t.z,q.z-d*t.x)
        if(b.y<tide+.05||roadAt(b.x,b.z)<.13||shops.some(s=>s.door.distanceToSquared(b)<4.4))continue
        if(j%40===0){
          const size=.81+.41*rnd()
          if(freeForLamp(b.x,b.z))lamp(b.x,b.y,b.z,size)
        }
        else if(rnd()<.69)foliage.bush(b.x,b.y,b.z,.75+rnd()*.75)
        if(j%12===0){
          const w=.35+rnd()*.54
          put('rock',[0x4f4b63,0x464f62,0x594e60][j/12%3],b.x,b.y+.032,b.z,w,.08+rnd()*.28,.44,.2,j,.11)
          stones.push({x:b.x,z:b.z,w,d:.44,turn:j})
        }
      }
    }
  }
  // Step a plant out of any stone it stands in, to where a line from the
  // middle of the stone leaves its foot, or to the far side when that spot
  // is on a path. Stones overlap in places, so it can take a few moves.
  const clear=(u,w,a)=>{
    let moved=0,busy=true
    for(let pass=0;busy;pass++){
      busy=false
      for(let n=0;n<stones.length;n++){
        const o=stones[n],dx=u-o.x,dz=w-o.z
        if(dx*dx+dz*dz>2)continue
        let t=Math.atan2(dx,dz)||a
        const r=.86/Math.hypot(Math.sin(t-o.turn)/o.w,Math.cos(t-o.turn)/o.d)
        if(Math.hypot(dx,dz)>r)continue
        // Still inside a stone after four rounds: crowded stones left no room.
        if(pass>3)return [u,w,a,-1]
        if(roadAt(o.x+(r+.05)*Math.sin(t),o.z+(r+.05)*Math.cos(t))<.1)t+=Math.PI
        u=o.x+(r+.05)*Math.sin(t);w=o.z+(r+.05)*Math.cos(t);a=t;busy=true;moved=1
      }
    }
    // Report a move, or that the only free spot was on a path.
    return [u,w,a,moved&&roadAt(u,w)<.1?-1:moved]
  }
  // Different districts share the road network, but the banks change palette.
  const tufts=[],shrubs=[]
  for(let i=0;i<2550;i++){
    const x=rnd()*103-54,z=rnd()*92-74,h=elevation(x,z)
    if(shore(x,z)>.98||roadAt(x,z)<.38||h<-.14)continue
    const patch=Math.cos(.58*x+.4*Math.sin(z))+Math.sin(.64*z)
    if(patch<-.45)continue
    if(i%7===0&&h>-.07)shrubs.push([x,z,.56+.86*rnd()])
    for(let j=0;j<5;j++)tufts.push([x,z,h,rnd()*tau,.15+.27*rnd(),j])
    if(i%5===0){
      const w=.43+rnd(),t=.21+rnd()*.56,d=.5+rnd(),turn=rnd()*tau
      put('rock',[0x4b4e63,0x534d66,0x44525f,0x595164][i/5%4],x,h-.084,z,w,t,d,.27,turn,.157)
      stones.push({x,z,w,d,turn})
    }
  }
  // Shrubs and grass gather around the foot of a stone instead of growing
  // through it. A plant with no room there is left out. A shrub still takes
  // its hand of sprays, so that every planting after it keeps its own.
  for(const [x,z,s] of shrubs){
    const [u,w,,moved]=clear(x,z,s*tau)
    if(moved>=0)foliage.bush(u,elevation(u,w),w,s)
    else foliage.pass()
  }
  for(const [x,z,h,a,sz,j] of tufts){
    const [u,w,lean,moved]=clear(x+.25*Math.sin(a),z+.25*Math.cos(a),a)
    if(moved>=0)put('leaf',j%2?0x427a70:0x2e6157,u,(moved?elevation(u,w):h)+sz*.47,w,.058,sz,.034,.59,lean)
  }
  for(const [x,z,s] of [[-3,-17,1.53],[8,-14,1.11],[10,-20,1.42],[16,-14,1.09],[26,-2,1.4],[36.9,-15.6,1.28],
    [1.45,-41.55,1.45],[9,-48,1.33],[20,-46,1.22],[-11,-61,1.45],[-27,-49.8,1.07],[-8,-4,1.16],[11,5,1.35]]){
    tree(x,elevation(x,z),z,s,x>3?-1:1)
  }
  // Poppies along the salt line. Curving stepping stones sit flush with the
  // surface. The entire lake bed supports wading between them.
  for(let i=0;i<390;i++){
    const a=rnd()*tau
    const u=i<177?-36+Math.sin(a)*(3.4+rnd()*2.3):-9-rnd()*6
    const w=i<177?-10+Math.cos(a)*(3.4+rnd()*2.3):-4-rnd()*39
    if(roadAt(u,w)<-.58||elevation(u,w)<-.24||Math.abs(w+29)<2.4)continue
    // A poppy that came up under a stone flowers at its foot. One with no
    // room still takes its size, so the plants after it keep theirs.
    const [x,z,,moved]=clear(u,w,a),y=elevation(x,z)
    const size=.44+rnd()*.67,h=y+size*.49
    if(moved<0)continue
    put('pole',0x385e41,x,(h+y)/2,z,.012,h-y,.012)
    for(let j=0;j<2;j++){
      const b=a+2.6*j+i
      put('leaf',j?0x4f8f66:0x437f63,x+.06*size*Math.sin(b),y+.075*size,z+.06*size*Math.cos(b),.06*size,.15*size,.014,1,b)
    }
    for(let j=0;j<5;j++){
      const f=j*tau/5
      put('leaf',j%2?0xff5332:0xd72840,x+.065*size*Math.sin(f),h,z+.065*size*Math.cos(f),.084*size,.103*size,.04,.93,f)
    }
    put('bud',0x4e1d34,x,h+.025,z,.049*size)
    glow('bud',0xffc432,x,h+.061,z,.025*size)
  }
  const fringe=tidepools({scene,put,glow})
  for(const i of [2,4]){
    const route=paths[i].route
    for(let j=0;j<route.length;j+=8){
      const {x,z}=route[j],y=elevation(x,z)
      if(y<-.115)fringe.ford(x,z,rnd()*tau,j/8)
    }
  }
  roadAt.foam=fringe
  for(const [x,z,a,r] of moorings){
    const y=elevation(x,z)
    for(const s of [-1,1]){
      const u=x+r*s*Math.cos(a),w=z+r*s*Math.sin(a)
      lamp(u,elevation(u,w),w,1.31)
      const b=u+.76*s*Math.cos(a+.16),d=w+.76*s*Math.sin(a+.16)
      plants(b,elevation(b,d),d,1.01)
    }
    berthDial({put,glow},x,y,z,x===-36)
    put('ring',0xf8d295,x,y+.042,z,2.63,2.63,1.17,Math.PI/2)
    glow('ring',0xffdb93,x,y+.059,z,2.45,2.45,.73,Math.PI/2)
  }
  // Each vertex of the ground within range of a point, with its distance
  // from that point over the level grid.
  const around=(x,z,range,visit)=>{
    const a=(x+70)*2.5,b=(z+94)*2.5,w=range*2.5
    for(let i=Math.max(0,Math.floor(a-w));i<=Math.min(340,a+w);i++){
      for(let j=Math.max(0,Math.floor(b-w));j<=Math.min(325,b+w);j++)visit(j*341+i,Math.hypot(i-a,j-b)*.4)
    }
  }
  // Apply a small diffuse contact shadow around static foundations, even
  // outside the live shadow map and in the light graphics preset.
  roadAt.groundContacts=()=>{
    const color=land.getAttribute('color'),lit=new Float32Array(color.count).fill(1),seat=lit.slice()
    const dim=(v,k)=>color.setXYZ(v,color.getX(v)*k,color.getY(v)*k,color.getZ(v)*(.29+.71*k))
    for(const {x,z,r} of obstacles.filter(founded)){
      around(x,z,contactReach(r),(v,d)=>{
        const k=contactShade(d,r)
        if(k<1){dim(v,k);lit[v]*=k}
      })
    }
    // A lighter shade seats each loose stone in its turf. Where a stone
    // reaches the road, the slate and its inlay keep their own colour.
    for(const o of stones){
      const r=.8*Math.max(o.w,o.d)
      around(o.x,o.z,r+.55,(v,d)=>{
        if(field[v]>=0)seat[v]=Math.min(seat[v],.66+.34*fade(d,r*.7,r+.55))
      })
    }
    // Crowded stones share the deepest of their shades, and turf already
    // darkened by a foundation gets none on top.
    for(const [v,k] of seat.entries())if(k<lit[v])dim(v,k/lit[v])
    color.needsUpdate=true
  }
  // Each lantern lights the ground around its foot at any distance and on
  // either preset. A post is that foot and the lantern's size. The tall pier
  // lamps cast a wider and fainter pool.
  roadAt.lamplight=posts=>{
    const sites=[...posts.map(([x,y,z,s])=>[x,y,z,2.6*s,1]),
      ...pierLamps.map(([x,z])=>[x,elevation(x,z),z,3.8,.55])]
    // A pool is measured from the lantern's foot, down a slope as along it.
    for(const [x,y,z,r,gain] of sites){
      around(x,z,r,v=>{
        const d=Math.hypot(p.getX(v)-x,p.getY(v)-y,p.getZ(v)-z)/r
        if(d<1)shine[v]=Math.min(255,shine[v]+255*gain*(1-d*d)**2)
      })
    }
    land.getAttribute('lamp').needsUpdate=true
  }
  return roadAt
}
