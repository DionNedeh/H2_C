import * as T from 'three'
import {fixed} from './rendering.js'
import {groundLights} from './lamplight.js'
import {brass,cityRoutes,nearestStreet,quaySurvey,terrace,wards} from './isles.js'
import {guestHouses} from './places.js'
import {clock,shell,keepers,wildlife,doors,prisms,chase,floats,chapter} from './almanac.js'
import {courses} from './structure.js'
import {quayArcades} from './quay-arcades.js'
import {quayside} from './quayside.js'
import {tileSurface} from './visibility.js'
import {paving,pavingRelief} from './grove.js'
import {inlaidStone} from './inlay.js'
import {weather} from './noise.js'
import {lawns} from './meadow.js'
import {mesh,rgb} from './art.js'

// Stamp the districts into a single continuous, walkable stone surface.
// A signed distance channel lets copper and opal inlay follow curved streets
// without drawing stacked polygons or casting a ray for each footstep.
const quayStone=new T.MeshLambertMaterial({vertexColors:true}),quayLight=new T.MeshBasicMaterial({vertexColors:true})
export function quays(ctx){
  const {city:c,main,far,rnd,lamps,foliage,accent,metal,roof}=ctx
  const warm=c===brass,n=180,w=c.r*2+2,scale=n/w
  const g=new T.PlaneGeometry(w,w,n,n)
  g.rotateX(-Math.PI/2);g.translate(c.x,0,c.z)
  const {position,uv}=g.attributes
  const field=new Float32Array(position.count).fill(28),colors=[]
  function stamp(p,size){
    const vx=(p.x-c.x)*scale+n/2,vz=(p.z-c.z)*scale+n/2,r=Math.ceil((size+3)*scale)
    for(let i=Math.max(0,Math.floor(vz-r));i<=Math.min(n,vz+r);i++){
      for(let j=Math.max(0,Math.floor(vx-r));j<=Math.min(n,vx+r);j++){
        const id=i*(n+1)+j
        field[id]=Math.min(field[id],Math.hypot(i-vz,j-vx)/scale-size)
      }
    }
  }
  const routes=cityRoutes[c.id-1]
  for(const [i,road] of routes.entries())for(const p of road)stamp(p,i?1.43:2.04)
  const yard=warm?clock:shell
  stamp(yard,6.15)
  for(const area of wards)if(area.city===c)stamp(area.p,3.65)
  for(const {door} of guestHouses.filter(shop=>shop.city===c)){
    const nearest=nearestStreet(c,door)
    for(let j=0;j<=20;j++)stamp(door.clone().lerp(nearest,j/20),1.21)
    stamp(door,2.04)
  }
  for(const p of [...keepers,...prisms,...wildlife,...doors,chapter[8]])if(Math.abs(p.p.x-c.x)<36&&Math.abs(p.p.z-c.z)<36)stamp(p.p,1.34)
  // The shader gives the lawn its own colour, so this ink and moss show
  // only as a faint band where the grass thins along each kerb.
  const ink=rgb(warm?0x563e5e:0x203b60),moss=rgb(warm?0x74844f:0x427a85),stone=rgb(warm?0xe7bcad:0xaebce1)
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),z=position.getZ(i),d=Math.hypot(x-c.x,z-c.z)
    const y=terrace(c,x,z)
    const rim=34-d
    field[i]=Math.min(field[i],rim-1.25)
    const turf=T.MathUtils.smoothstep(field[i],-.03,.35)
    const variation=.49+.27*Math.sin(x*.73+Math.sin(z))+.21*Math.cos(z*1.42+.441*x)
    const col=stone.clone().lerp(ink.clone().lerp(moss,variation),turf).multiplyScalar(.94+.11*rnd())
    colors.push(col.r,col.g,col.b)
    position.setY(i,y-.75*T.MathUtils.smoothstep(d,34.88,35.6))
    uv.setXY(i,x/5.13,z/5.13)
  }
  const indices=[]
  for(let i=0;i<g.index.count;i+=3){
    const ids=[g.index.getX(i),g.index.getX(i+1),g.index.getX(i+2)]
    if(ids.some(id=>Math.hypot(position.getX(id)-c.x,position.getZ(id)-c.z)<35.09))indices.push(...ids)
  }
  g.setIndex(indices)
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setAttribute('street',new T.BufferAttribute(field,1))
  // Lamplight is kept in the surface as well, so it follows every terrace
  // and reaches Vesper's view of the island. It is filled in below.
  const shine=new Uint8Array(position.count)
  g.setAttribute('lamp',new T.BufferAttribute(shine,1,true))
  g.computeVertexNormals()
  const map=paving()
  const floor=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.055,vertexColors:true,roughness:.57,metalness:.14})
  const time={value:0}
  ctx.updates.push(t=>time.value=t)
  // Deep and pale turf for the drifts of the lawn, then the casts of its
  // shaded roots and sunlit tips, from the record its blades are sown by.
  const {deep,pale,shaded,sunlit}=lawns[c.id-1]
  const sward=[rgb(deep),rgb(pale),new T.Vector3(...shaded),new T.Vector3(...sunlit)]
  floor.onBeforeCompile=shader=>{
    // As on Vesper's ground: polished slate would mirror the low sun as one
    // pale sheet, from the lens to the foot of the houses.
    groundLights(shader)
    inlaidStone(shader)
    // The relief of grass comes from its tufts instead of the joints of the
    // slate beneath. The inlay is smoothed and bevelled over either.
    pavingRelief(shader,{under:'slope=mix(slope,clarity*vec2(dFdx(nap),dFdy(nap)),herb);'})
    shader.uniforms.quayInk={value:weather()}
    shader.uniforms.threadColor={value:rgb(accent)}
    shader.uniforms.court={value:new T.Vector3(yard.x,yard.z,warm?1:0)}
    shader.uniforms.courtHour=time
    shader.uniforms.sward={value:sward}
    shader.vertexShader='attribute float street,lamp; varying float margin,drift,lampGlow; varying vec2 lane;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      margin=street;
      lane=position.xz;
      drift=.49+.27*sin(position.x*.73+sin(position.z))+.21*cos(position.z*1.42+.441*position.x);
      lampGlow=lamp;
    `)
    shader.fragmentShader='uniform sampler2D quayInk;uniform vec3 threadColor,court,sward[4];uniform float courtHour; varying float margin,drift,lampGlow; varying vec2 lane;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec4 grain=texture2D(quayInk,lane*.21);
      vec4 fleck=texture2D(quayInk,lane*.56+.054*grain.rg);
      float herb=smoothstep(-.08,.22,margin+.24*(grain.g-.5));
      // The finest grain is drawn out one way, like the nap of a mown lawn.
      float thatch=texture2D(quayInk,mat2(3.83,-.95,2.09,1.74)*lane+.23*fleck.rb).r;
      float clarity=1.-smoothstep(6.,22.,length(vViewPosition));
      float tuft=smoothstep(.25,.75,.45*fleck.g+.35*fleck.b+.1*grain.b+.1*grain.r+.5*(thatch-.5));
      float nap=.5*tuft+.5*thatch;
      float kerb=1.-smoothstep(.02,.34,margin+.1*(fleck.b-.5));
      float root=(.75+.18*tuft+.14*(grain.r-.5)+.36*(thatch-.5)*(.3+.7*clarity))*(1.-.3*kerb);
      vec3 dirt=mix(sward[0],sward[1],drift)*root*mix(sward[2],sward[3],.15+.7*tuft);
      // The vertex colours carry pale stone a whole cell into the grass.
      // Divide them out here, and the lawn keeps its own colour to the kerb.
      // A sample off the edge of a triangle reads them below zero, so they
      // are held above it here and where they are multiplied back in.
      vec3 paint=max(vColor,vec3(.004));
      diffuseColor.rgb=mix(diffuseColor.rgb,dirt/paint,herb);
      vec2 cuts=roadInlay(margin);
      vec3 alloy=threadColor*(.82+.32*fleck.g);
      float gleam=.36;
      // A brass dial and a mother-of-pearl compass rose. The grooves stay
      // in the surface as the streets climb, without a floating decal.
      vec2 delta=lane-court.xy;
      float r=length(delta);
      if(r>2.94&&r<5.94){
        float a=atan(delta.x,delta.y);
        // Measure along the arc in world units. Each clock hour or compass
        // bearing has a long index, four short ticks and an enamel setting.
        float sectors=mix(8.,12.,court.z);
        float phase=a*sectors/(2.*PI);
        float span=2.*PI*r/sectors;
        float indexGap=abs(fract(phase+.5)-.5)*span;
        float tickGap=abs(fract(5.*phase+.5)-.5)*span*.2;
        float band=abs(r-5.48);
        float rim=min(abs(band-.314)-.032,abs(r-3.21)-.034);
        float lip=min(abs(band-.233),abs(r-3.31))-.011;
        float marks=min(max(indexGap-.076,band-.234),max(tickGap-.024,abs(r-5.56)-.095));
        float line=min(rim,min(lip,marks));
        diffuseColor.rgb*=.27+.73*smoothstep(.29,.34,band);

        // Loop the wire through twelve roundels, or fold it into eight
        // sharp rays. Set a gilt lozenge into each glazed centre.
        float offset=abs(r-4.176);
        float wave=mix(2.*indexGap/span,abs(sin(.5*sectors*a)),court.z);
        float wire=.68*abs(offset-.789*wave)-.022;
        float bezel=length(vec2(indexGap,offset));
        float glaze=1.-smoothstep(.19,.22,bezel);
        vec3 enamel=mix(vec3(.27,.13,.54),vec3(.026,.21,.21),court.z);
        diffuseColor.rgb=mix(diffuseColor.rgb,enamel*(.72+.56*grain.r),glaze);
        float gem=min(abs(bezel-.214)-.021,offset+1.57*indexGap-.145);
        float engraving=min(line,min(gem,max(wire,.208-bezel)));
        cuts=min(cuts,vec2(engraving,engraving-.029));
        gleam=(.45+.108*cos(a*4.+r*3.-courtHour*1.42))*(1.-.33*smoothstep(.0,.038,line));
      }
    `)
    // Grass is matte, and lamps warm whatever the surface has become.
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <color_fragment>','diffuseColor.rgb*=paint;')
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=mix(roughnessFactor,.95,herb);
        totalEmissiveRadiance+=diffuseColor.rgb*threadColor*lampGlow;
      `)
      .replace('#include <metalnessmap_fragment>',`
        #include <metalnessmap_fragment>
        metalnessFactor*=1.-herb;
      `)
  }
  const pavement=mesh(main,g,floor)
  pavement.receiveShadow=true
  // As with the ground, after everything that stands on it.
  pavement.renderOrder=8
  const cullPavement=tileSurface(pavement,8)
  const nearest=(x,z)=>Math.round((z-c.z)*scale+n/2)*(n+1)+Math.round((x-c.x)*scale+n/2)
  const street=(x,z)=>field[nearest(x,z)]??-1
  // The lamplight in the surface, from none to full, for what grows on it.
  const lampAt=(x,z)=>(shine[nearest(x,z)]??0)/255
  // A tall lamp spreads a wider, thinner pool than a low one, and a light
  // hung above the lamp posts is lost in the air. The pale lagoon glass is
  // held back until its pools on the grass are no brighter than the amber.
  const tint=rgb(accent),level=1.03*Math.min(1,.72/(.2126*tint.r+.7152*tint.g+.0722*tint.b))
  function lamplight(lanterns){
    for(const p of lanterns){
      if(Math.hypot(p.x-c.x,p.z-c.z)>c.r)continue
      const h=Math.max(1,p.y-terrace(c,p.x,p.z)),r=1.6+.7*h
      if(h>4)continue
      const vx=(p.x-c.x)*scale+n/2,vz=(p.z-c.z)*scale+n/2,reach=r*scale
      for(let i=Math.max(0,Math.ceil(vz-reach));i<=Math.min(n,vz+reach);i++){
        for(let j=Math.max(0,Math.ceil(vx-reach));j<=Math.min(n,vx+reach);j++){
          const d=((i-vz)**2+(j-vx)**2)/scale**2
          if(d>=r*r)continue
          const id=i*(n+1)+j
          shine[id]=Math.min(255,shine[id]+255*level/Math.sqrt(h)*(h*h/(h*h+d))**1.5*(1-d/(r*r))**2)
        }
      }
    }
    g.attributes.lamp.needsUpdate=true
  }
  // One closed survey for the coping, fence, lanterns and masonry below.
  // Radius increases outwards, so the right-hand normal points inland.
  const rim=quaySurvey(c)
  quayArcades(ctx,rim)
  quayside(ctx,rim)
  const masonry=courses(rim,[
    [roof,-.46,1.44,-.58,.038],[metal,-.46,1.5,-.629,-.545],
    [roof,0,.165,-.034,.194],[metal,0,.112,.169,.226],[metal,0,.083,.589,.664]
  ],true)
  fixed(mesh(main,masonry,quayStone)).receiveShadow=true
  const strip=courses(rim,[[accent,-1.19,.042,-.423,-.377]],true)
  fixed(mesh(main,strip,quayLight))
  for(const [i,p] of rim.entries()){
    const {x:u,y,z:w,nx,nz}=p,dx=-nx,dz=-nz,a=Math.atan2(dx,dz)
    far('gilt',metal,u,y+.347,w,.074,.693,.09,0,a)
    if(i%4===0){
      far('copper',metal,u,y+.33,w,.123,1.06,.123)
      far('giltPost',metal,u,y+.714,w,.193,.11,.193)
      far('bud',accent,u,y+.907,w,.153,.213,.153,0,0,0,true)
      lamps.light(u,y+.91,w,1.91,accent,.45)
      const reach=i%8?1.177:1.862
      foliage.vine(u+dx*reach,y-.61,w+dz*reach,a,1+rnd())
    }
  }
  return {street,lampAt,routes,cullPavement,lamplight}
}
