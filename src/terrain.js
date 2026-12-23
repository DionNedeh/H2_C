import * as T from 'three'
import {groundLights} from './lamplight.js'
import {tidepools} from './tidepools.js'
import {tileGround} from './visibility.js'
import {weather,reads} from './noise.js'
import {plot,fallen,clover,groundSurvey,groundRelief,carpet} from './turf.js'
import {windy} from './wind.js'
import {tau,obstacles} from './motion.js'
import {paving,pavingRelief} from './grove.js'
import {inlaidStone} from './inlay.js'
import {elevation,here,plazas,roadPaths as paths,shore,tide,waterLevel} from './land.js'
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

// The last tide left water where the paving dips. A puddle needs a level bed
// and room between it and the next, and keeps off the doorsteps.
export function hollows(roadAt){
  const rnd=random(61420),found=[]
  for(const {width,route} of paths)for(let j=6;j<route.length-6;j+=3){
    const a=route[j],t=route[j+1].clone().sub(route[j-1]).normalize(),off=(2*rnd()-1)*(width-.5),r=.32+.5*rnd()**1.6,luck=rnd()
    const x=a.x+off*t.z,z=a.z-off*t.x,h=elevation(x,z),lie=(u,w)=>elevation(x+u,z+w)
    const steep=Math.hypot(lie(.5,0)-lie(-.5,0),lie(0,.5)-lie(0,-.5)),dip=lie(1.2,0)+lie(-1.2,0)+lie(0,1.2)+lie(0,-1.2)-4*h
    if(h<waterLevel(x,z)+.1||steep>.055||roadAt.fine(x,z)>-.42||luck>.34+dip*9)continue
    if(shops.some(s=>s.door.distanceToSquared(a)<5)||found.some(([u,w,q])=>Math.hypot(u-x,w-z)<1.6+q+r))continue
    found.push([x,z,r])
  }
  return found
}

export function terrain(context){
  const {scene,foliage,put,lamp,plants,glow,tree,poppy,updates}=context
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
        const n=j*341+i,dx=p.getX(n)-x,dz=p.getZ(n)-z
        field[n]=Math.min(field[n],Math.sqrt(dx*dx+dz*dz)-width)
      }
    }
  }
  for(const {width,route} of paths)pave(route,width)
  for(const [i,shop] of shops.entries()){
    pave(shopWalks[i],1.04)
    pave([shop.door],1.32)
    pave([shop],2.18)
  }
  // Whoever plants a tree asks where its roots may run.
  const roadAt=context.roadAt=(x,z)=>field[Math.round((z+94)*2.5)*341+Math.round((x+70)*2.5)]
  // The same distance without its steps, for whatever is laid by the inch.
  function between(list,stride,first,x,z){
    const a=Math.min(339.99,Math.max(0,(x+70)*2.5)),b=Math.min(324.99,Math.max(0,(z+94)*2.5)),i=Math.floor(a),j=Math.floor(b)
    const n=(j*341+i)*stride+first,u=a-i,w=b-j,below=n+341*stride
    return (list[n]*(1-u)+list[n+stride]*u)*(1-w)+(list[below]*(1-u)+list[below+stride]*u)*w
  }
  roadAt.fine=(x,z)=>between(field,1,0,x,z)
  const colors=[],submerged=new Uint8Array(p.count)
  // Slate, the two greens of the lawns and the rose of the western heath.
  const [slate,shade,blade,heather]=[0xb5acc1,0x334453,0x587554,0x965672].map(c=>rgb(c))
  const grass=new T.Color(),col=new T.Color()
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),h=elevation(x,z)
    let d=field[i]
    for(let k=0;k<plazas.length;k++){const q=plazas[k];d=Math.min(d,Math.hypot(x-q[0],z-q[1])-q[2])}
    field[i]=d
    const f=fade(d,-.16,.29)
    const noise=.5+.25*Math.sin(x*1.3+Math.sin(z))+.25*Math.cos(.5*z+.38*x)
    grass.copy(shade).lerp(blade,noise).lerp(heather,fade(-x,11,38)*.49)
    col.copy(slate).lerp(grass,f).multiplyScalar(.95+.12*rnd())
    if(h<tide+.09)col.lerp(rgb(0x60758c),.6)
    colors.push(col.r,col.g,col.b)
    // Sink only the non-walkable skirt. It must stay below the curved sea
    // even in the corners of the rectangular height field.
    const y=h+f*fade(h,-.13,.02)*.054*noise-3*fade(shore(x,z),1.021,1.1)
    p.setY(i,y)
    // The opaque sea covers this skirt. Allow for curvature between the
    // sea mesh's rings and depth precision at the far side of the island.
    if(y<seaLevel(x,z)-.18)submerged[i]=1
    uv.setXY(i,x/6.9,z/6.9)
  }
  land.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  land.computeVertexNormals()
  // What lies on the ground is surveyed once the garden is laid out. Until
  // then the shader reads an empty page.
  const survey={value:null},wear=new Float32Array(p.count).fill(1)
  // Puddles mirror the painted sky itself, where there is one.
  const vault=scene.userData.firmament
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
    pavingRelief(shader,{over:'slope*=1.-turf;slope*=1.-.94*puddle;',shown:'slate'})
    windy(shader)
    Object.assign(shader.uniforms,vault?.common,{survey,fallen:{value:fallen()},clover:{value:clover()}})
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
    shader.fragmentShader=(vault?.dusk??reads)+'uniform sampler2D loam,survey,fallen,clover;uniform vec4 gale;varying vec3 verge,lawn;varying vec2 site;varying float lampGlow;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      vec4 tint=diffuseColor;
      // Every slope is measured before anything branches.
      vec2 slabX=dFdx(vMapUv),slabY=dFdy(vMapUv),pageX=dFdx(site),pageY=dFdy(site);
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
      // A closed lawn hides the slate, so read that only where it shows, or
      // where the pebbles below may push the grass aside.
      bool slate=turf<1.||verge.x<.42&&range<15.;
      vec4 sampledDiffuseColor=vec4(.5,.5,.5,1.);
      if(slate)sampledDiffuseColor=textureGrad(map,vMapUv,slabX,slabY);
      diffuseColor*=sampledDiffuseColor;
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
      // Feet have paled the crown of the road and rounded its slabs. Damp
      // has darkened others in broad stains, some violet and some rose.
      worn*=1.+.15*smoothstep(-.5,-1.5,verge.x)*loamMap.r;
      diffuseColor.rgb*=mix(vec3(.84,.88,1.06),vec3(1.12,1.03,.95),smoothstep(.25,.75,loamMap.b+.3*(motes.g-.5)));
      diffuseColor.rgb=mix(diffuseColor.rgb*worn*(1.-.35*eave),dirt,turf);
      diffuseColor.rgb+=vec3(.04,.031,.03)*(1.-turf)*pollen;
      // Read what has come down on the ground: petals, leaves and puddles.
      vec4 strewn=texture2D(survey,(site-vec2(${plot.x}.,${plot.z}.))/vec2(${plot.w}.,${plot.d}.));
      float close=1.-smoothstep(9.,24.,range);
      // The page knows a puddle to a hand's breadth. The slate decides the
      // rest: its hollows bend and fray the edge, which runs out to a film,
      // and only the middle is deep.
      vec2 bent=site+.42*(motes.rg-.5);
      float pool=texture2D(survey,(bent-vec2(${plot.x}.,${plot.z}.))/vec2(${plot.w}.,${plot.d}.)).a;
      pool+=(.36*(motes.r-.5)+.1*(motes.b-.5))*smoothstep(.04,.3,pool);
      float puddle=smoothstep(.42,.64,pool)*(1.-turf),brim=smoothstep(.5,.92,pool);
      float damp=smoothstep(.1,.5,strewn.a)*(1.-turf);
      // Moss fills the joints that are seldom trodden, and swells out of
      // them toward the grass.
      float shy=smoothstep(.34,.7,.62*loamMap.b+.2*motes.g+.42*smoothstep(-1.15,-.1,verge.x)+.12*damp);
      float cleft=1.-smoothstep(.1,.165+.075*shy+.03*motes.b,sampledDiffuseColor.r);
      float cushion=smoothstep(.6,.74,motes.r+.33*smoothstep(-.62,.04,verge.x)-.1*(1.-shy))*smoothstep(-.7,-.1,verge.x);
      float moss=max(cleft*shy,cushion*.9)*(1.-turf)*(1.-puddle)*smoothstep(.055,.12,bank);
      vec3 velvet=mix(vec3(.05,.14,.1),vec3(.2,.34,.14),motes.r*.7+.5*(stroke-.2));
      diffuseColor.rgb=mix(diffuseColor.rgb,velvet*1.35,moss*.86);
      matte=max(matte,moss);
      lean+=(blades.gb-.5)*.5*moss*nearby;
      // Pebbles are kicked to the edge of the road and lie there in grit.
      vec2 grit=vec2(0.);
      float strip=smoothstep(-.5,-.02,verge.x)*(1.-smoothstep(.06,.42,verge.x))*(1.-puddle);
      if(range<15.&&strip>.01)for(int k=0;k<2;k++){
        vec2 at=site*(k==0?7.3:15.1)+float(k)*3.7,cell=floor(at);
        vec3 roll=fract(sin(vec3(dot(cell,vec2(127.1,311.7)),dot(cell,vec2(269.5,183.3)),dot(cell,vec2(419.2,371.9))))*43758.5453);
        vec2 off=fract(at)-.5-.24*(roll.xy-.5);
        float size=.16+.19*roll.z,d=length(off*vec2(1.,1.+.5*roll.x))/size;
        float pebble=(1.-smoothstep(.86,1.02,d))*step(roll.y*1.08,strip*(.3+.7*motes.g))*(1.-smoothstep(9.,15.,range));
        vec3 shell=mix(mix(vec3(.3,.31,.42),vec3(.46,.36,.4),roll.x),vec3(.62,.58,.62),step(.86,roll.z));
        diffuseColor.rgb=mix(diffuseColor.rgb*(1.-.45*strip*(1.-smoothstep(.9,1.5,d))*step(roll.y*1.08,strip)*close),shell*(.75+.4*(1.-d*d)),pebble);
        grit=mix(grit,off/size*d*.85,pebble);
        moss*=1.-pebble;turf*=1.-.8*pebble;
      }
      // Clover and star-flowers fill the lawn between the beds.
      vec3 sprig=vec3(0.);float sprigCover=0.,bloom=0.;
      if(range<24.&&turf>.1){
        float bed=smoothstep(.46,.66,loamMap.b*.75+.32*motes.g)*(1.-.8*heath)*smoothstep(.07,.13,bank)*step(.05,strewn.r);
        float field=smoothstep(.5,.74,loamMap.g*.8+.26*motes.b)*(1.-.5*heath)*smoothstep(.07,.13,bank);
        float blur=smoothstep(6.,17.,range);
        // Where nothing grows, and from where all of it has melted into one
        // tone, the page has nothing to add.
        vec4 sown=vec4(.5,1.,.8,.974);
        if(range<17.&&bed+field>0.)sown=readLong(clover,site*.53,pageX*.53,pageY*.53);
        float trefoil=smoothstep(-.03,.03,bed*.9-sown.g)*step(.02,sown.r);
        float star=smoothstep(-.03,.03,field*.72-sown.a)*step(.03,sown.b);
        sprigCover=turf*close*mix(trefoil,.34*bed,blur);
        sprig=mix(vec3(.035,.13,.085),vec3(.13,.3,.17),mix(sown.r,.5,blur));
        bloom=turf*close*mix(star,.09*field,blur);
        sprig=mix(sprig,mix(vec3(.95,.62,.2),mix(vec3(.55,.5,.86),vec3(.86,.72,.84),fract(sown.a*7.7)),smoothstep(.3,.46,mix(sown.b,.8,blur))),bloom);
        sprigCover=max(sprigCover,bloom);
      }
      // Petals and leaves lie over everything, and float on the puddles.
      vec3 drop=vec3(0.);float dropCover=0.;
      if(range<30.&&strewn.g+strewn.b>.015){
        vec4 fell=vec4(.7,1.,.6,.98);
        if(range<19.)fell=readLong(fallen,site*.47,pageX*.47,pageY*.47);
        float blur=smoothstep(7.,19.,range),aloft=1.-smoothstep(20.,30.,range);
        float brown=mix(smoothstep(-.03,.03,strewn.b*.85-fell.a)*step(.03,fell.b),strewn.b*.3,blur)*aloft;
        float mauve=mix(smoothstep(-.03,.03,strewn.g*.95-fell.g)*step(.03,fell.r),strewn.g*.42,blur)*aloft;
        float kind=fract(fell.a*9.7),hue=fract(fell.g*7.3);
        drop=mix(vec3(.15,.075,.085),mix(vec3(.36,.15,.07),vec3(.3,.21,.09),kind),mix(fell.b,.6,blur))*(.5+.8*mix(fell.b,.6,blur));
        drop=mix(drop,mix(vec3(.4,.17,.56),vec3(.8,.44,.64),mix(hue,.5,blur))*(.3+.9*mix(fell.r,.7,blur)),mauve/max(.001,max(mauve,brown)));
        dropCover=max(mauve,brown)*smoothstep(-.02,.04,bank);
      }
      vec2 cuts=roadInlay(verge.x)+.24*(1.-verge.y);
      vec3 alloy=vec3(1.,.49,.174)*(.86+.26*loamMap.g);
      float gleam=.62;
    `)
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <color_fragment>',`
        diffuseColor.rgb*=paint;
        // Wet slate is darker, and more so under standing water.
        diffuseColor.rgb*=1.-.3*damp-puddle*(.12+.26*brim);
        // What has fallen keeps its own colour, and only the shade it lies in.
        float dim=clamp(dot(paint,vec3(.7,1.,.6))/mix(1.02,.17,smoothstep(-.16,.29,verge.x)),.35,1.12);
        diffuseColor.rgb=mix(diffuseColor.rgb,sprig*dim*.8,sprigCover);
        diffuseColor.rgb=mix(diffuseColor.rgb*(1.-.3*dropCover),drop*dim*.8,dropCover);
        matte=max(matte,dropCover);
        puddle*=1.-dropCover;
        // The moon reaches the lawn between the lamps.
        diffuseColor.rgb*=1.+.3*turf*(1.-dropCover);
      `)
      .replace('#include <roughnessmap_fragment>',`
        float roughnessFactor=roughness*sampledDiffuseColor.g;
        roughnessFactor=mix(clamp(roughnessFactor+.068*loamMap.g,.27,.65),.852,matte);
        roughnessFactor=mix(roughnessFactor,.33,wet*turf);
        roughnessFactor=mix(roughnessFactor,.3,.6*damp*(1.-dropCover));
        // A film takes its glint from the slate under it. A smooth mirror would
        // cut a black hole into the glare of the low sun.
        roughnessFactor=mix(roughnessFactor,mix(.24,.13,brim),puddle);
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
        if(grit!=vec2(0.))normal=normalize(normal+mat3(viewMatrix)*vec3(grit.x,0.,grit.y));
        totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.44,.13)*lampGlow*(1.2+.2*turf);
        totalEmissiveRadiance+=diffuseColor.rgb*(vec3(.5,.46,.6)*(bloom*.8+dropCover*.14)+vec3(.12,.17,.2)*turf);
        if(puddle>.01){
          // A puddle holds the evening: rose low down, violet overhead, the
          // glow of the sun to the west and a few stars. Wind rides over it.
          vec3 eye=normalize(vViewPosition);
          vec2 riffle=vec2(sin(site.x*19.+gale.x*2.3+3.*motes.g),cos(site.y*23.-gale.x*1.9+3.*motes.b))*(.006+.012*motes.a);
          vec3 surf=normalize(mat3(viewMatrix)*vec3(riffle.x,1.,riffle.y));
          vec3 ray=(vec4(reflect(-eye,surf),0.)*viewMatrix).xyz;
          // Still water is a window from above and a mirror from the side, so
          // the slate shows through at Nyx's feet. A thin rim stands up at
          // the edge and catches the low light.
          float sheen=(.045+.955*pow(1.-clamp(dot(eye,surf),0.,1.),4.2))*(.55+.45*brim);
          float meniscus=puddle*(1.-smoothstep(.0,.1,abs(pool-.54)))*close*smoothstep(.42,.72,motes.g);
          ray=normalize(vec3(ray.x,max(ray.y,.02),ray.z));
          vec3 evening=${vault?'heavens(ray,vec3(.002,0.,0.),vec3(0.,.002,.002))':'mix(vec3(.6,.3,.43),vec3(.085,.07,.24),smoothstep(-.02,.55,ray.y))'};
          vec2 vault=ray.xz/(ray.y+.35)*17.,cell=floor(vault);
          float lot=fract(sin(dot(cell,vec2(41.3,289.1)))*45758.5);
          float spark=(1.-smoothstep(.03,.16,length(fract(vault)-.5)))*step(.88,lot)*(.6+.4*sin(gale.x*1.7+lot*80.));
          totalEmissiveRadiance+=puddle*(evening*sheen+vec3(.7,.75,1.)*spark*.55*close*(.3+.7*brim));
          totalEmissiveRadiance+=(vec3(.2,.13,.2)*meniscus+vec3(1.,.5,.17)*lampGlow*puddle)*(.1+.9*sheen);
          normal=normalize(mix(normal,surf,puddle));
        }
      `)
  }
  ground.receiveShadow=true
  // Below the foliage and buildings that hide it, and before the water (9).
  ground.renderOrder=8
  updates.push(tileGround(ground,341,{mask:submerged,height:tide+.5}))
  const stones=[]
  // Stones are dealt by their middle and are up to three metres long. One
  // beside a path is pushed back until no corner of it reaches over the kerb,
  // and in a corner between two paths there is only room for a smaller one.
  const aside=(x,z,w,d,turn)=>{
    const c=Math.cos(turn),s=Math.sin(turn)
    for(let pass=0;pass<24;pass++){
      let least=.03,a,b
      for(let k=0;k<12;k++){
        const u=.9*w*Math.cos(k*tau/12),q=.9*d*Math.sin(k*tau/12)
        const px=x+u*c+q*s,pz=z-u*s+q*c,room=roadAt(px,pz)
        if(room<least){least=room;a=px;b=pz}
      }
      if(a===undefined)break
      const dx=roadAt(a+.1,b)-roadAt(a-.1,b),dz=roadAt(a,b+.1)-roadAt(a,b-.1),k=(.06-least)/(Math.hypot(dx,dz)||1)
      x+=k*dx;z+=k*dz
      if(pass%6===5){w*=.86;d*=.86}
    }
    return [x,z,w,d]
  }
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
          const [x,z,w,d]=aside(b.x,b.z,.35+rnd()*.54,.44,j)
          put('rock',[0x4f4b63,0x464f62,0x594e60][j/12%3],x,elevation(x,z)+.032,z,w,.08+rnd()*.28,d,.2,j,.11)
          stones.push({x,z,w,d,turn:j})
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
  Object.assign(roadAt,{clear,stones})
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
      const wide=.43+rnd(),t=.21+rnd()*.56,deep=.5+rnd(),turn=rnd()*tau
      const [u,q,w,d]=aside(x,z,wide,deep,turn)
      put('rock',[0x4b4e63,0x534d66,0x44525f,0x595164][i/5%4],u,elevation(u,q)-.084,q,w,t,d,.27,turn,.157)
      stones.push({x:u,z:q,w,d,turn})
      // Its own five blades go with it.
      for(const tuft of tufts.slice(-5))[tuft[0],tuft[1],tuft[2]]=[u,q,elevation(u,q)]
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
    const size=.44+rnd()*.67
    if(moved<0)continue
    poppy(x,y,z,size,a+i)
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
    const dim=(v,k)=>{
      color.setXYZ(v,color.getX(v)*k,color.getY(v)*k,color.getZ(v)*(.29+.71*k))
      wear[v]*=k
    }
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
  // Last of all, note where grass may grow and what has fallen, and lay the
  // lawn. It takes its height, shade and lamplight from the finished ground.
  roadAt.turf=(trees,laid=[])=>{
    survey.value=groundSurvey({height:(x,z)=>between(p.array,3,1,x,z),still:waterLevel,paths:roadAt.fine,stones,trees,
      solids:obstacles.filter(founded).concat(laid),puddles:hollows(roadAt)})
    const relief=groundRelief(p,land.getAttribute('edge'),land.getAttribute('lamp'),wear,341)
    return carpet(scene,{relief,survey:survey.value,tones:[shade,blade,heather],height:elevation})
  }
  return roadAt
}
