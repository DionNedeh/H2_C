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
import {weather,reads} from './noise.js'
import {lawns} from './meadow.js'
import {clover,coins,mast,mower,mowing,wrack} from './turf.js'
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
        const id=i*(n+1)+j,du=j-vx,dv=i-vz
        field[id]=Math.min(field[id],Math.sqrt(du*du+dv*dv)/scale-size)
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
  // What grows and lies on the lawn waits until everything has its place.
  const survey={value:null},ward=new T.Vector3(c.x-w/2,c.z-w/2,w)
  floor.onBeforeCompile=shader=>{
    // As on Vesper's ground: polished slate would mirror the low sun as one
    // pale sheet, from the lens to the foot of the houses.
    groundLights(shader)
    inlaidStone(shader)
    // The relief of grass comes from its tufts instead of the joints of the
    // slate beneath. The inlay is smoothed and bevelled over either.
    pavingRelief(shader,{under:'slope=mix(slope,clarity*vec2(dFdx(nap),dFdy(nap)),herb);',shown:'herb<1.'})
    shader.uniforms.quayInk={value:weather()}
    shader.uniforms.threadColor={value:rgb(accent)}
    shader.uniforms.court={value:new T.Vector3(yard.x,yard.z,warm?1:0)}
    shader.uniforms.courtHour=time
    Object.assign(shader.uniforms,{sward:{value:sward},survey,ward:{value:ward},cover:{value:warm?clover():coins()},litter:{value:warm?mast():wrack()}})
    shader.vertexShader='attribute float street,lamp; varying float margin,drift,lampGlow; varying vec2 lane;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      margin=street;
      lane=position.xz;
      drift=.49+.27*sin(position.x*.73+sin(position.z))+.21*cos(position.z*1.42+.441*position.x);
      lampGlow=lamp;
    `)
    shader.fragmentShader='uniform sampler2D quayInk,survey,cover,litter;uniform vec3 threadColor,court,ward,sward[4];uniform float courtHour; varying float margin,drift,lampGlow; varying vec2 lane;\n'+reads+mowing+shader.fragmentShader.replace('#include <map_fragment>',`
      // Every slope is measured before anything branches.
      vec2 slabX=dFdx(vMapUv),slabY=dFdy(vMapUv),pageX=dFdx(lane),pageY=dFdy(lane);
      vec4 grain=texture2D(quayInk,lane*.21);
      vec4 fleck=texture2D(quayInk,lane*.56+.054*grain.rg);
      float range=length(vViewPosition),close=1.-smoothstep(9.,24.,range),brassy=court.z;
      // Long cells of the same field, combed across the low sun, are blades,
      // drawn only where the ground is turned toward the eye.
      vec4 combs=texture2D(quayInk,vec2(dot(lane,vec2(.9,1.16)),dot(lane,vec2(-.63,.49)))+.15*grain.gb);
      float stroke=.3*combs.r+.35*(combs.g+combs.b)+.013;
      float nearby=(1.-smoothstep(4.,12.,range))*smoothstep(.1,.3,dot(vNormal,vViewPosition)/range);
      // The lawn ends in a ragged lip over the stone outside the inlay.
      float lip=margin-.05+.24*(grain.r-.46)+.12*(stroke-.5);
      float lipWidth=.035+min(.6*fwidth(margin),.12);
      float herb=smoothstep(-lipWidth,lipWidth,lip);
      float eave=smoothstep(-lipWidth-.07,-lipWidth,lip)*(1.-herb);
      // A closed lawn hides the slate, and the slate hides what a lawn is made
      // of. Each is worked out only where it shows. The lawn begins a little
      // early, so that no slope is taken across its first pixel.
      vec4 sampledDiffuseColor=vec4(.5,.5,.5,1.);
      if(herb<1.)sampledDiffuseColor=textureGrad(map,vMapUv,slabX,slabY);
      diffuseColor*=sampledDiffuseColor;
      float clarity=1.-smoothstep(6.,22.,range);
      // The survey knows how high the grass may stand, where the copper beds
      // or the sand pockets lie, and what has come down.
      vec4 sown=texture2D(survey,(lane-ward.xy)/ward.z);
      float nap=.5,plot=0.,copper=0.,sand=0.,band=1.;
      vec3 dirt=vec3(0.);
      vec2 lean=vec2(0.);
      if(lip>-2.*lipWidth-.1){
        // The finest grain is drawn out one way, like the nap of a mown lawn.
        const mat2 mow=mat2(3.83,-.95,2.09,1.74);
        float thatch=readAt(quayInk,mow*lane+.23*fleck.rb,mow*pageX,mow*pageY).r;
        float tuft=smoothstep(.25,.75,.45*fleck.g+.35*fleck.b+.1*grain.b+.1*grain.r+.5*(thatch-.5));
        nap=.5*tuft+.5*thatch;
        float kerb=1.-smoothstep(.02,.34,margin+.1*(fleck.b-.5));
        float root=(.75+.18*tuft+.14*(grain.r-.5)+.36*(thatch-.5)*(.3+.7*clarity))*(1.-.3*kerb);
        dirt=mix(sward[0],sward[1],drift)*root*mix(sward[2],sward[3],.15+.7*tuft);
        // Brasswick is mown. A row that leans from the eye is the paler one,
        // so the bands change sides as Nyx walks round them.
        vec3 toEye=(vec4(vViewPosition,0.)*viewMatrix).xyz;
        float comb=brassy*mown(lane,margin)*(1.-smoothstep(34.,70.,range));
        band=1.+comb*(.03-.48*dot(normalize(toEye.xz+1e-4),vec2(${-mower[1]},${mower[0]})));
        // Standing blades shade the soil between them, close to the eye.
        dirt*=1.-.36*sown.r*(1.-smoothstep(4.,11.,range));
        dirt+=dirt*vec3(1.1,1.2,.8)*smoothstep(.57,.68,stroke)*nearby;
        plot=sown.b+.34*(grain.g-.5)+.16*(combs.r-.5);
        copper=brassy*smoothstep(.42,.62,plot)*herb;sand=(1.-brassy)*smoothstep(.4,.56,plot)*herb;
        // Between the sea-grasses the tide of air has drawn the sand in ripples.
        float crest=dot(lane,vec2(16.1,7.7))+6.*grain.r+3.*fleck.g;
        vec3 silt=mix(vec3(.12,.1,.19),vec3(.44,.37,.46),.1+.4*fleck.b+.42*(.5+.5*sin(crest))*clarity+.12*thatch);
        dirt=mix(mix(dirt,vec3(.1,.034,.022)*(.6+.8*tuft),copper*copper*.8),silt,sand*.86);
        lean=(combs.gb-.5)*(.35*nearby*herb*(1.-sand))+vec2(.9,.43)*(.2*cos(crest)*sand*clarity);
      }
      // Clover, copper leaves and coin-leaves creep between the blades, with
      // heads of clover or sea-pinks among them.
      vec3 sprig=vec3(0.);float sprigCover=0.,bloom=0.;
      if(range<24.&&herb>.1){
        float bed=max(brassy*smoothstep(.3,.62,plot)*1.05,smoothstep(.46,.66,fleck.b*.4+grain.b*.35+.32*fleck.g)*(1.-.8*sand))*step(.05,sown.r);
        float field=smoothstep(.5,.74,grain.g*.8+.26*grain.b)*(1.-.6*sand);
        vec4 leafy=vec4(.5,.914,.8,.974);
        if(range<17.&&bed+field>0.)leafy=readLong(cover,lane*.53,pageX*.53,pageY*.53);
        float blur=smoothstep(6.,17.,range),lit=mix(leafy.r,.5,blur);
        sprigCover=herb*close*mix(smoothstep(-.03,.03,bed*.9-leafy.g)*step(.02,leafy.r),.34*bed,blur);
        sprig=mix(mix(vec3(.022,.13,.13),vec3(.045,.14,.05),brassy),mix(vec3(.13,.38,.34),vec3(.2,.35,.12),brassy),lit);
        sprig=mix(sprig,mix(vec3(.12,.028,.03),mix(vec3(.5,.13,.075),vec3(.6,.3,.1),fract(leafy.g*9.3)),lit),brassy*smoothstep(.29,.36,plot));
        bloom=herb*close*mix(smoothstep(-.03,.03,field*.62-leafy.a)*step(.03,leafy.b),.08*field,blur);
        float shade=mix(leafy.b,.8,blur),kind=fract(leafy.a*7.7);
        vec3 petals=mix(mix(vec3(.9,.4,.62),vec3(.6,.52,.95),kind),mix(vec3(.92,.45,.5),vec3(.95,.84,.68),kind),brassy);
        sprig=mix(sprig,mix(vec3(.95,.62,.24),petals*(.4+.6*shade),smoothstep(.24,.4,shade)),bloom);
        sprigCover=max(sprigCover,bloom);
      }
      // Leaves and their winged keys, or shells and pearls, lie over it all
      // and are swept a little way over the kerb.
      vec3 drop=vec3(0.);float dropCover=0.;
      if(range<30.&&sown.g>.012){
        vec4 fell=vec4(.7,1.,.7,1.);
        if(range<19.)fell=readLong(litter,lane*.4,pageX*.4,pageY*.4);
        float blur=smoothstep(7.,19.,range),aloft=1.-smoothstep(20.,30.,range);
        float broad=mix(smoothstep(-.03,.03,sown.g*.95-fell.g)*step(.03,fell.r),sown.g*.34,blur)*aloft;
        float slight=mix(smoothstep(-.03,.03,sown.g*.85-fell.a)*step(.03,fell.b),sown.g*.09,blur)*aloft;
        float hue=mix(fract(fell.g*7.3),.5,blur);
        vec3 leafage=mix(vec3(.46,.045,.03),mix(vec3(.68,.18,.035),vec3(.82,.44,.09),smoothstep(.45,.95,hue)),smoothstep(.1,.6,hue));
        vec3 shell=mix(vec3(.84,.46,.45),mix(vec3(.86,.74,.62),vec3(.55,.48,.82),smoothstep(.5,.95,hue)),smoothstep(.15,.55,hue));
        drop=mix(shell,leafage,brassy)*(.2+.95*mix(fell.r,.7,blur));
        drop=mix(drop,mix(vec3(.86,.84,.9),vec3(.42,.22,.09),brassy)*(.25+.9*mix(fell.b,.7,blur)),slight/max(.001,max(broad,slight)));
        dropCover=max(broad,slight);
      }
      // The vertex colours carry pale stone a whole cell into the grass.
      // Divide them out here, and the lawn keeps its own colour to the kerb.
      // A sample off the edge of a triangle reads them below zero, so they
      // are held above it here and where they are multiplied back in.
      vec3 paint=max(vColor,vec3(.004));
      diffuseColor.rgb=mix(diffuseColor.rgb,dirt/paint,herb);
      diffuseColor.rgb*=1.-.35*eave;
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
      .replace('#include <color_fragment>',`
        diffuseColor.rgb*=paint;
        // Walls, boles and bed stones shade the turf at their feet. What lies
        // on it has its own colour and shares only that shade.
        float dim=1.-.6*sown.a;
        diffuseColor.rgb*=mix(1.,dim,herb);
        diffuseColor.rgb=mix(diffuseColor.rgb,sprig*dim*.86,sprigCover);
        diffuseColor.rgb*=mix(1.,band,herb*(1.-copper)*(1.-bloom));
        diffuseColor.rgb=mix(diffuseColor.rgb*(1.-.3*dropCover),drop*dim*.86,dropCover);
      `)
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        // Some way off the joints and dints of the slate are finer than a
        // pixel, and what they scatter counts as roughness there. Without it
        // a sunlit street seen end on is one white sheet.
        float afar=smoothstep(2.5,9.,range);
        roughnessFactor=mix(roughnessFactor,max(roughnessFactor,.9),afar);
        roughnessFactor=mix(roughnessFactor,.95,herb);
        roughnessFactor=mix(roughnessFactor,mix(.5,.84,brassy),dropCover);
        totalEmissiveRadiance+=diffuseColor.rgb*threadColor*lampGlow;
      `)
      .replace('#include <metalnessmap_fragment>',`
        #include <metalnessmap_fragment>
        metalnessFactor*=1.-herb;
        metalnessFactor*=(1.-dropCover)*(1.-afar);
      `)
      // The blades and the ripples tilt the finished normal.
      .replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        if(lean!=vec2(0.))normal=normalize(normal-mat3(viewMatrix)*vec3(lean.x,0.,lean.y));
        totalEmissiveRadiance+=diffuseColor.rgb*(vec3(.5,.46,.6)*(bloom*.8+dropCover*.2)+mix(vec3(.1,.17,.2),vec3(.16,.15,.1),brassy)*herb);
        // Dew stands on the turf. In Pearlveil every bead of it is a pearl.
        if(range<9.&&herb>.5){
          vec2 at=lane*8.7,cell=floor(at);
          vec3 lot=fract(sin(vec3(dot(cell,vec2(127.1,311.7)),dot(cell,vec2(269.5,183.3)),dot(cell,vec2(419.2,371.9))))*43758.5453);
          float size=.045+.04*lot.x,bead=(1.-smoothstep(.6*size,size,length(fract(at)-.5-.7*(lot.xy-.5))))*step(mix(.74,.94,brassy),lot.z);
          bead*=(.22+.78*pow(.5+.5*sin(courtHour*.7+lot.x*40.),5.))*(1.-smoothstep(5.,9.,range))*(1.-dropCover);
          totalEmissiveRadiance+=bead*mix(vec3(.55,.78,.86),vec3(.8,.6,.4),brassy);
        }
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
  // The surface as the lawn reads it, and the place for its survey.
  const soil={position,field,lamp:g.attributes.lamp,columns:n+1,x:ward.x,z:ward.y,w,survey}
  return {street,lampAt,routes,cullPavement,lamplight,soil}
}
