import * as T from 'three'
import {showBranch,prepareDraws} from './rendering.js'
import {localLights} from './lamplight.js'
import {dressCanopy} from './canopy.js'
import {medallion} from './inlay.js'
import {v,tau,obstacles} from './motion.js'
import {here,elevation} from './land.js'
import {brass,cities,spot,postRuns,wards} from './isles.js'
import {branches} from './crossing.js'
import {chase,chapter,clock,shell,keepers,prisms,doors,wildlife,floats} from './almanac.js'
import {guestHouses,ramblers} from './places.js'
import {townhouse} from './town.js'
import {highStreet} from './shopfront.js'
import {clocktower,nacreCourt,dial,wardSeals} from './landmarks.js'
import {quays} from './quays.js'
import {borders,teaTables,paperFlights} from './streets.js'
import {brassworks} from './brass-works.js'
import {makeRoom,inGarden} from './brass-garden.js'
import {resident} from './citizens.js'
import {stroll} from './resident-motion.js'
import {geo,lit,joint,mesh,batcher,random,texture,sweep,rgb} from './art.js'
import {masonry} from './harbor-mesh.js'
import {harborMaterial,tile,fronts,columns,straps} from './harbor-atlas.js'
import {frontage} from './frontage.js'
import {lanternField} from './lanterns.js'
import {weatherStone} from './herbarium.js'
import {coarsePatch,prepareFixtures,prepareScenery} from './distance.js'
import {tileSurface} from './visibility.js'
import {lawn} from './meadow.js'
import {commons} from './commons.js'
import {seats} from './strays.js'
import {reefCity,coralBough} from './pearl-details.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const honey=0xffdb8b,half=Math.PI/2
const themes=[
  {metal:0xd1974e,accent:0xffbc63,roof:0x234a57,wall:0xbe6854,flowers:[0xffb872,0xffedb0,0xe67171,0xffa295]},
  {metal:0xe4b899,accent:0x91ffee,roof:0x39366f,wall:0x736cb0,flowers:[0x90fbff,0x9c99ff,0xf59de4,0xa7dfff]}
]
// Tall residential crescents are a single textured mesh. Keep an open sea
// view between groups, particularly on the approaches to the two stations.
function crescent({city:c,main,metal,roof,rnd,solid,lamps,foliage,free,street,works,dwellings}){
  const m=masonry(main,frontage(),0,null,true),warm=c===brass,sprigRnd=random(6151+c.id)
  for(let j=0;j<38;j++){
    const a=j*tau/38,dx=Math.sin(a),dz=Math.cos(a)
    if(j%7===0||j%7===1||warm&&dx<-.72&&dz>-.12||!warm&&dz>.81)continue
    const {x,y,z}=spot(c,31.3*dx,31.3*dz)
    if(!free(x,z,2.18)||street(x,z)<.62)continue
    const w=3.46+rnd()*.85,h=4.46+rnd()*4.63,angle=a+Math.PI
    const col=warm?[0xffc1a6,0xf59783,0xc68f8e][j%3]:[0xc6b2ff,0x8acbd6,0xedc0e1][j%3]
    const style=warm?[tile.ochre,tile.rose,tile.ochre]:[tile.lilac,tile.slate,tile.lilac]
    // Sink the basement past the lowest corner of the sloping plot.
    let base=y-.73
    for(const s of [-1,1])for(const t of [-1,1]){
      base=Math.min(base,elevation(x+s*dz*w*.5+t*dx*1.74,z-s*dx*w*.5+t*dz*1.74)-.16)
    }
    m.block(x,base,z,w,y+.26-base,3.48,angle,tile.panel,col)
    // Every other house of the clock city keeps a workshop, with its door
    // beside it. The rest have theirs in the middle, at the top of two steps.
    const front=warm&&works.fronts.length%2===0?fronts.workshop:fronts.door
    m.block(x,y+.21,z,w,h,3.19,angle,style[j%3],col,roof,1,front)
    // The steps stay inside the ring that keeps Nyx off the wall.
    const porch=front===fronts.workshop?(columns[0]-.5)*w:0
    for(const [rise,wide,reach] of porch?[[.1,1.16,1.74]]:[[.2,1.3,1.86],[.08,1.62,2.08]]){
      m.block(x-dx*reach-dz*porch,base-.3,z-dz*reach+dx*porch,wide,y+rise-base+.3,.44,angle,tile.panel,col)
    }
    m.block(x,y+.15+h,z,w+.3,.17,3.62,angle,tile.panel,metal)
    for(const l of straps(h,warm))m.block(x,y+.21+l,z,w+.18,.13,3.32,angle,0,metal)
    if(!warm)dwellings.push({x,y,z,w,h,angle,j})
    let tip=y+h+.28
    // Bays, workshops, hoists and stacks make each house of the clock city
    // its own. They only add to the walls and leave the plot as it was.
    works?.house(m,{x,y,z,w,h,angle,j,top:tip,domed:j%3===0,col})
    if(!warm||j%3===0){
      const dome=[[1.721,0],[1.59,.56],[1.31,1.29],[.938,1.83],[.18,2.38],[0,2.51]]
      m.drum(x,tip,z,1.48,1.94,16,tile.gallery,col,1.32,4)
      tip+=1.94
      if(works)works.cap(m,x,tip,z,dome,11,j)
      else m.turn(x,tip,z,dome,20,tile.dome,0x9e8adf,1.39,4)
      tip+=2.47
    }else{
      tip=m.roof(x,tip,z,w+.23,2.97,3.64,angle,0x93bfba,j%3)-.047
    }
    m.turn(x,tip,z,[[.16,0],[.05,1.22],[.19,1.35],[0,1.58]],7,0,metal,2)
    lamps.light(x,tip+1.34,z,1.95,warm?0xffab55:0xff92d9)
    if(works)works.fronts.at(-1).tip=tip+1.58
    foliage.vine(x-dx*1.71,y+h+.16,z-dz*1.71,angle,1.33)
    // A wall needs shade at its foot to sit on the plot. Two small pools
    // follow the slope where one would lift off it, and neither is laid
    // where the ground bends along the wall. Plant what turf is there, from
    // a stream apart, so that every other spray keeps the hand it was dealt.
    for(const side of [-1,1]){
      const u=x-dx*1.7-dz*.95*side,q=z-dz*1.7+dx*.95*side,floor=elevation(u,q)
      if(Math.abs(elevation(u-dz*.7,q+dx*.7)+elevation(u+dz*.7,q-dx*.7)-2*floor)<.03)lamps.pool(u,floor,q,2.8,2.8)
      // A door beside a workshop sends the bush in front of it to the corner.
      const off=porch&&side<0?w*.5+.2:.9
      const p=here(x-dx*1.95-dz*off*side,z-dz*1.95+dx*off*side)
      if(street(p.x,p.z)>.2&&free(p.x,p.z,.1))foliage.bush(p.x,p.y,p.z,.8,sprigRnd)
    }
    solid(x,y-.74,z,2.19,tip-y+2.51)
  }
  m.flush(c.name+' · Sea wall residences')
}
function highRoad(ctx){
  const {city:c,main,close,updates,fine,solid,foliage,lamps,roof,wall,metal,accent,works}=ctx
  const houses=guestHouses.filter(r=>r.city===c),signs=highStreet(close,updates,houses)
  const skyline=masonry(main,ctx.material)
  for(const r of houses){
    const {x,z,angle,variant}=r,y=elevation(x,z)
    const g=new T.Object3D()
    g.position.set(x,y-.09,z)
    g.rotation.y=angle;g.scale.set(1,1+.089*variant,1);g.updateMatrix()
    const put=fine.inFrame(g.matrix)
    const color=rgb(wall).lerp(rgb(r.tint),.23+variant*.124)
    const top=variant===2?0x533858:roof
    // Vesper sees all six mansards and their warm windows in one draw.
    // Use the full fabric and glasswork as the train approaches.
    const far=skyline.branch(g,angle)
    far.block(0,0,0,3.46,4.96,2.87,0,c===brass?tile.rose:tile.lilac,color.getHex())
    const ridge=far.roof(0,4.96,0,3.78,2.58,3.34,0,top,1)
    if(c===brass)far.turn(0,ridge-.076,0,[[.122,0],[.53,.45],[.04,1.23]],8,0,metal)
    else far.turn(0,6.06,0,[[1.17,0],[1.19,1.17],[.07,2.63]],12,tile.dome,0x8e80c1)
    townhouse(g,color,top,false,{put,flush(){},stripe:c===brass?0xac3437:0x4a3c85})
    signs.hang(r,g,put,foliage)
    works?.shop(g,variant)
    solid(x,y-.43,z,2.01,8.41*g.scale.y,{x,y:y-.09,z,angle,scale:1,stretch:g.scale.y})
    // A hanging brass conservatory or a pearly observatory above the attic.
    if(c===brass){
      put('giltPost',metal,0,7.382,0,.224,.171,.224)
      for(let j=0;j<4;j++){
        const a=j*Math.PI/4
        put('ring',metal,0,8.142,0,.81,.814,1.27,0,a)
      }
      put('gem',accent,0,8.12,0,.291,.651,.291,0,0,0,true)
      put('gilt',metal,0,9,0,.066,1.05,.066)
    }else{
      put('lustre',roof,0,7.09,0,1.19,1.31,1.18)
      put('bud',accent,0,8.51,0,.142,.242,.142,0,0,0,true)
    }
    for(const k of [-1,1]){
      const u=x+1.72*k*Math.cos(angle)+1.71*Math.sin(angle),w=z-1.72*k*Math.sin(angle)+1.71*Math.cos(angle)
      foliage.vine(u,g.position.y+4.92*g.scale.y,w,angle,1.04)
      foliage.bush(u,elevation(u,w),w,1.22)
      for(let i=0;i<5;i++)put('bud',k<0?0xffbd92:0xf8a1db,1.81*k,1+i*.39,1.41,.13,.14,.127)
    }
    lamps.light(r.door.x,y+2,r.door.z,3.28,accent,.39)
    lamps.pool(x,y,z,6.17,5.72,.81)
    ctx.source(r.door.x,y+2.48,r.door.z,accent,5)
    if(r.trade==='clockworks'){
      const face=joint(close,x,y+5.72*g.scale.y,z)
      face.rotation.y=angle
      mesh(face,'post',roof,0,0,1.511,.632,.222,.632).rotation.x=half
      mesh(face,new T.CircleGeometry(.612,48),dial(),0,0,1.633)
      mesh(face,'post',metal,0,0,1.66,.076,.172,.076).rotation.x=half
      mesh(face,'hoop',metal,0,0,1.64,.634,.634,.6)
      const hand=joint(face,0,0,1.7)
      mesh(hand,'gem',lit(honey),0,.172,0,.045,.32,.062)
      updates.push(t=>hand.rotation.z=-t*.62)
    }
  }
  signs.finish()
  ctx.distantShops=skyline.flush(c.name+' · Lantern street')
}
function terminal(ctx){
  const {main,city,far,put,glow,metal,accent,wall,roof,solid,lamps}=ctx
  const {step:p}=branches[city.id-1]
  const yaw=city===brass?0:-Math.PI/2
  const x=p.x-2.27*Math.sin(yaw),y=p.y,z=p.z-2.27*Math.cos(yaw)
  const arch=joint(main,x,y,z);arch.rotation.y=yaw;arch.updateMatrix()
  // Keep the entire lintel clear of orchard canopies, even behind the sign.
  ctx.gateway=new T.Box2().setFromCenterAndSize(new T.Vector2(x,z),
    city===brass?new T.Vector2(5.47,.35):new T.Vector2(.35,5.47))
  const frame=ctx.frame.inFrame(arch.matrix)
  ctx.works?.gate(arch.matrix)
  arch.name=city.name+' · station gateway'
  far('enamel',roof,p.x,y+.013,p.z,1.21,.066,1.21)
  medallion(main,city.id,p.x,y+.051,p.z,1.064)
  for(const r of [.66,1.04,1.2])glow('ring',accent,p.x,y+.066,p.z,r,r,.57,half)
  for(let j=0;j<12;j++){
    const a=j*tau/12
    put('gem',metal,p.x+.846*Math.sin(a),y+.056,p.z+.846*Math.cos(a),.046,.026,.122,0,a)
  }
  for(const s of [-1,1]){
    const u=x+2.54*Math.cos(yaw)*s,w=z-2.54*Math.sin(yaw)*s
    const foot=Math.min(y,elevation(u,w))-.31
    far('limestone',wall,u,(foot+y+4.59)/2,w,.227,y+4.59-foot,.227)
    solid(u,foot,w,.35,y+4.83-foot)
    far('enamel',roof,u,(foot+y+.55)*.5,w,.311,y+.55-foot,.311)
    for(const h of [.2,.59,3.56,4.16,4.52])far('giltPost',metal,u,y+h,w,.34,.19,.34)
    far('enamel',roof,u,y+4.633,w,.197,.33,.197)
    far('giltPost',metal,u,y+4.799,w,.234,.092,.234)
    far('gem',accent,u,y+5.06,w,.299,.557,.299,0,0,0,true)
    lamps.light(u,y+5,w,2.6,accent)
    frame('gilt',metal,s*1.914,3.27,0,.097,1.79,.081,0,0,s*.761)
    // Inset ribs on both faces, with collars at the lower brace joints.
    for(const j of [-1,1]){
      frame('gilt',metal,s*2.54,1.99,j*.224,.081,2.86,.039)
      frame('gem',accent,s*2.54,1.57,j*.242,.105,.294,.042,0,0,0,true)
      frame('gem',metal,s*2.54,1.57,j*.23,.173,.381,.034)
    }
    frame('giltPost',metal,s*2.54,2.609,0,.264,.15,.264)
    frame('giltPost',metal,s*2.54,3.33,0,.267,.084,.267)
    frame('gilt',metal,s*1.917,3.365,0,.063,.461,.068)
    frame('bud',accent,s*1.917,3.33,0,.111,.162,.109,0,0,0,true)
  }
  frame('gilt',metal,0,4.21,0,5.31,1.32,.19)
  for(const h of [3.551,4.869])frame('casing',roof,0,h,0,5.467,.079,.35)
  const map=texture(1024,(c,n)=>{
    const warm=city===brass
    c.scale(2,2)
    const paint=c.createLinearGradient(0,0,0,128)
    paint.addColorStop(0,warm?'#813935':'#274d6a')
    paint.addColorStop(.55,'#221934');paint.addColorStop(1,warm?'#502136':'#294465')
    c.fillStyle=paint;c.fillRect(0,0,512,128)
    c.strokeStyle='#ffcb83'
    for(const k of [4,9]){
      c.lineWidth=k===4?3:1;c.strokeRect(k,k,512-k*2,128-k*2)
    }
    for(const x of [58,454]){
      c.save();c.translate(x,64)
      c.strokeStyle=warm?'#ffc269':'#97e7ee'
      for(let j=0;j<16;j++){
        c.rotate(tau/16)
        c.beginPath();c.ellipse(0,-23,j%2?4:6,j%2?9:15,0,0,tau);c.stroke()
      }
      c.fillStyle='#ffde99'
      c.beginPath();c.arc(0,0,10,0,tau);c.fill()
      c.restore()
    }
    c.textAlign='center';c.fillStyle='#fff3c8'
    c.shadowColor=warm?'#f07b37':'#51b3d6';c.shadowBlur=11
    c.font='italic 55px Georgia';c.fillText(city.name,256,65,300)
    c.font='18px Georgia';c.fillStyle=warm?'#ffcf8c':'#c5ffff'
    c.fillText('✦    T O   V E S P E R    ✦',256,101)
  },256)
  map.anisotropy=4
  const sign=new T.MeshBasicMaterial({map})
  for(const s of [-1,1])mesh(arch,new T.PlaneGeometry(5.14,1.21),sign,0,4.21,s*.11).rotation.y=s===1?0:Math.PI
}
function gardens(ctx){
  const {city:c,rnd,street,free,foliage,far,put,glow,solid,main,lamps,flowers,accent,routes,works}=ctx
  const warm=c===brass
  const flower=()=>flowers[Math.floor(rnd()*flowers.length)]
  // The city's own stream decides where each tree, bed and lamp stands.
  // Roots and broad leaves draw from a second and the sprays at a tree's
  // foot from a third, so that nothing planted before them is dealt anew.
  const rootRnd=random(4409+c.id),sprigRnd=random(5333+c.id)
  // The lawn is sown around the roots, each kept in plan from the middle of
  // its bole to its toe.
  const timber=[],roots=ctx.roots=[]
  // Branches and roots wear one bark, so a root matches the bole it leaves.
  const stain=(k,f,a)=>rgb(warm?0x45253a:0x3a3864).lerp(rgb(warm?0xab6247:0xef98ce),k+.085*Math.sin(6*a+f*8))
  // From its middle a cushion reaches this far out and this far down on a
  // tree of unit scale. Leaves and fruit keep to a ring of one size.
  const wide=.78,deep=.423,ring=.34
  // The orchard grows pendulous fruit. On the north shore, coral branches
  // open into fans of translucent leaves and suspended strings of pearls.
  for(let i=0,n=0;i<190&&n<14;i++){
    const a=rnd()*tau,r=10+rnd()*19
    const {x,y,z}=spot(c,r*Math.cos(a),r*Math.sin(a))
    if(street(x,z)<1.18||!free(x,z,1.62)||ctx.gateway.distanceToPoint(new T.Vector2(x,z))<5)continue
    const scale=.71+rnd()*.64,h=(warm?4.01:4.66)*scale
    // Fruit hangs from the underside of a cushion, which thickens with the
    // tree. The .19 is ring over wide, squared and rounded, and has to
    // follow them by hand.
    const belly=deep*Math.sqrt(scale*scale-.19),limbs=[]
    works?.trees.push({x,y,z,h,scale,limbs})
    solid(x,y-.41,z,.366*scale,h+.63);n++
    lamps.pool(x,y,z,3.81,3.74)
    const branch=(pts,radii)=>timber.push(sweep(pts,radii,1,9,13,(f,a)=>stain(.06+.69*f,f,a)))
    const base=v(x,y-.36,z),fork=v(x-.24*scale,y+.52*h,z)
    branch([base,v(x+.19,y+.214*h,z+.077),fork,v(x,y+h,z)],[.441,.29,.21,.042])
    for(let k=0;k<4;k++){
      // Four roots leave the bole, sink at the knee and end short of paving.
      const b=a+.6+k*half+.5*rootRnd(),dx=Math.cos(b),dz=Math.sin(b)
      const reach=Math.min((.4+.62*scale)*(.85+.3*rootRnd()),street(x,z)-.15)
      const knee=here(x+.45*dx,z+.45*dz),toe=here(x+reach*dx,z+reach*dz)
      knee.y+=.11;toe.y-=.07
      roots.push([x,z,toe.x,toe.z])
      const root=sweep([v(x+.06*dx,y+.3+.3*scale,z+.06*dz),knee,toe],[.2,.16,.05],1,6,4,(f,t)=>stain(.13-.08*f,f,t))
      // A sweep wraps its bark once around. Fold it over the thinner root,
      // where the ridges then keep their width and meet without a seam.
      const {uv}=root.attributes
      for(let m=0;m<uv.count;m++)uv.setX(m,.2*Math.abs(1-2*uv.getX(m)))
      timber.push(root)
      // Flowers and broad leaves settle in the crooks between them.
      const g=a+1.64+k*half,p=here(x+.64*Math.cos(g),z+.64*Math.sin(g))
      if(k%2===0)foliage.bush(p.x,p.y,p.z,.5,sprigRnd)
      else if(k===1)ctx.garden.rosette(p.x,p.y,p.z,.55,rootRnd)
    }
    for(let j=0;j<7;j++){
      const turn=j*2.4+a,dx=Math.sin(turn),dz=Math.cos(turn),reach=(1.03+rnd()*1.46)*scale
      const u=x+dx*reach,w=z+dz*reach,top=y+h*(.741+rnd()*.37)
      limbs.push([u,top,w])
      branch([fork,v(x+.49*reach*dx,y+.71*h,z+.39*reach*dz),v(u,top-.53,w),v(u+.15*dx,top,w+.26*dz)],[.161,.113,.079,.015])
      foliage.bough(u,top,w,scale*(warm?1.41:1.07),warm?1.44:1.96)
      // Pearlveil's boughs carry coral, dealt from the same hand.
      if(!warm){coralBough(ctx,{x,z,u,top,w,scale,turn,tree:n,bough:j},flower,rnd);continue}
      for(let k=0;k<9;k++){
        const b=k*2.39,xx=u+ring*Math.cos(b),zz=w+ring*Math.sin(b)
        // Each leaf is rooted in the cushion and leans out along its own
        // radius, a ruff around the rim that tips down a little. A fuller
        // leaf that points at the eye shows as a stud on the cushion's face.
        const lean=1.5+.45*rnd(),len=.52*scale,out=ring+.5*len*Math.sin(lean)
        put('shard',k%2?0x958741:0xb74f45,u+out*Math.cos(b),top+.5*len*Math.cos(lean),w+out*Math.sin(b),.21,len,.05,lean,half-b)
        if(k%3===0)put('bud',0xf58138,xx,top-.09-belly,zz,.142,.164,.139)
      }
      glow('bud',accent,u,top-.1-deep*scale,w,.07,.126,.07)
      lamps.light(u,top-.07-deep*scale,w,1.29,accent,.42)
      far('crown',[0x9e4646,0x8a3a4c,0xb05c3e][j%3],u,top-.02,w,wide*scale,deep*scale,.766*scale,0,turn)
    }
  }
  if(timber.length){
    const bark=new T.MeshStandardMaterial({vertexColors:true,roughness:.89})
    bark.onBeforeCompile=shader=>{
      localLights(shader)
      shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        float p=vBranch.x*6.283+sin(vBranch.y*9.)*.109+sin(vBranch.y*48.)*.037;
        float ridge=.6*cos(16.*p+2.*sin(3.*p))+.29*cos(41.*p)+.11*cos(106.*p);
        diffuseColor.rgb*=1.+(.31*ridge+.052*sin(p*169.))*(1.-smoothstep(8.,29.,length(vViewPosition)));
      `)
      shader.fragmentShader='varying vec2 vBranch;\n'+shader.fragmentShader
      shader.vertexShader='varying vec2 vBranch;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvBranch=uv;')
    }
    const trunk=mesh(main,mergeGeometries(timber),bark)
    trunk.castShadow=trunk.receiveShadow=true
    tileSurface(trunk,29)
  }
  for(let i=0;i<430;i++){
    const a=tau*rnd(),r=Math.sqrt(rnd())*32.91
    let {x,y,z}=spot(c,Math.sin(a)*r,Math.cos(a)*r)
    if(street(x,z)<.39||!free(x,z,.37))continue
    if(works){
      // A bed dealt into the middle of a clock garden frames it instead.
      const [u,w]=makeRoom(x,z,(x,z)=>street(x,z)>=.39&&free(x,z,.37)&&!inGarden(x,z,.3))
      if(u!==x||w!==z)({x,y,z}=here(u,w))
    }
    const s=.26+.79*rnd()
    foliage.bush(x,y,z,s)
    const hue=flower()
    lamps.pool(x,y,z,1.92*s,1.84*s,.59)
    put('rock',warm?0x46332f:0x1f3148,x,y-.15*s,z,s*.66,s*.25,s*.7,.06,a)
    for(let k=0;k<7;k++){
      const b=a+k*2.399,r=(.32+.097*Math.cos(b*3))*s
      const u=x+r*Math.sin(b),w=z+r*Math.cos(b),h=s*(.141+.276*rnd())
      ctx.garden.blossom(put,u,w,h,(warm?.115:.151)*s,(warm?.243:.195)*s,b,
        warm?0x6f845a:0x228687,hue,k===3?accent:null)
    }
    if(i%9===0)lamps.light(x,y+s*.36,z,1.6,hue,.34)
    if(i%4===0&&s>.6)ctx.garden.rosette(x,y,z,.3+.42*s,rootRnd)
  }
  const used=[]
  routes.forEach((path,index)=>{
    for(let j=12;j<path.length-1;j+=32){
      const a=path[j],dir=path[j+1].clone().sub(a).normalize()
      const side=(used.length%2?-1:1)*(index?1.812:2.39)
      const {x,y,z}=here(a.x+dir.z*side,a.z-dir.x*side)
      if(!free(x,z,.46)||used.some(p=>p.distanceTo(a)<5.32)||street(x,z)<.182)continue
      used.push(a)
      // Every other lamp by the pearl streets burns coral.
      const accent=warm||used.length%2?ctx.accent:0xff9c86
      const h=used.length%3?1.27:2.93
      solid(x,y-.163,z,.154,h+.56)
      // The illuminated globe survives the distance cut. Keep its support
      // and cap in the same batch, with the filigree reserved for close-ups.
      far('copper',ctx.metal,x,y+h*.49,z,.061,h+.062,.061)
      put('enamel',ctx.roof,x,y+.17,z,.207,.44,.207)
      for(const k of [.061,.36,h])put('giltPost',ctx.metal,x,y+k,z,.223,.074,.223)
      if(works)works.lamp(x,y+h+.27,z)
      else far('bud',accent,x,y+h+.27,z,.192,.32,.192,0,0,0,true)
      far('spike',ctx.roof,x,y+h+.697,z,.319,.332,.319)
      put('giltPost',ctx.metal,x,y+h+.532,z,.249,.058,.249)
      put('gem',ctx.metal,x,y+h+.92,z,.071,.16,.071)
      for(const k of [.45,.86,1])put('giltPost',ctx.metal,x,y+h*k,z,.081,.056,.081)
      for(let i=0;i<5;i++){
        const a=i*tau/5,dx=Math.sin(a),dz=Math.cos(a)
        put('copper',ctx.metal,x+.193*dx,y+h+.26,z+.193*dz,.012,.527,.012)
        put('gem',ctx.metal,x+.201*dx,y+h+.087,z+.201*dz,.036,.106,.029,0,a)
        put('leaf',ctx.metal,x+.141*dx,y+h+.65,z+.141*dz,.036,.199,.029,-.96,a)
      }
      ctx.garden.rosette(x,y,z,.61)
      foliage.bush(x,y,z,.46)
      lamps.light(x,y+h+.25,z,2.98,accent,.77)
      lamps.pool(x,y,z,2.79,2.79,.28,accent)
      ctx.source(x,y+h+.25,z,accent,4.68)
    }
  })
}
function neighbours({city:c,close,updates}){
  // Everyone arrives together with the streets, far enough away that nobody
  // is missed for a moment. Dress one of them a frame.
  let dressing
  const wait=t=>dressing===t||(dressing=t,false)
  for(const walk of ramblers.filter(r=>r.city===c)){
    const {center:p,dx,dz}=walk,stroller=stroll({x:p.x,z:p.z,along:[dx,dz],across:[.47,-.53],start:walk.sketch,seed:walk.sketch+.71})
    let last=0,animate,model,local
    updates.push((t,cam,s)=>{
      local??=s.visits.locals.find(r=>r.name===walk.name)
      if(!local)return
      const dt=Math.min(.08,t-last);last=t
      if(!close.parent){
        if(model)showBranch(close,model,false)
        return
      }
      if(!animate){
        if(wait(t))return
        animate=resident(close,walk.kind,...p.toArray(),.87,{city:c.id,variant:walk.sketch%2,detail:false,who:walk.name})
        animate.stand=local.p
        prepareDraws(animate.root)
        model=animate(t,s);model.name=walk.name
      }
      showBranch(close,model,true)
      const talk=s.visits.speaking===local
      const at=stroller(dt,talk,s,model.position.y),ox=s.p.x-at.x,oz=s.p.z-at.z
      const facing=talk||at.met||at.resting&&ox*ox+oz*oz<30?Math.atan2(ox,oz):at.heading
      local.p.set(at.x,elevation(at.x,at.z),at.z)
      model.position.copy(local.p)
      animate(t,s,facing,talk)
    })
  }
  const cast=keepers.filter(k=>k.city===c).map((k,i)=>({k,i}))
  updates.push((t,camera,s)=>{
    for(const actor of cast){
      const {k,i}=actor,p=k.p
      // Rabbits and mice have no simple version for the distance. The rest
      // stay for as long as the streets around them do.
      const plain=k.kind==='rabbit'||k.kind==='mouse'
      if(!close.parent||plain&&p.distanceToSquared(s.p)>(actor.root?.parent?48:46)**2){
        if(actor.root)showBranch(close,actor.root,false)
        continue
      }
      if(!actor.animate){
        if(wait(t))continue
        actor.animate=resident(close,k.kind,...p.toArray(),i?1.03:1.16,{variant:i%2+1,detail:true,city:c.id,who:k.name})
        actor.animate.stand=p
        prepareDraws(actor.animate.root)
        actor.root=actor.animate(t,s,i*2.4)
        actor.root.name=k.name
      }
      showBranch(close,actor.root,true)
      const d=s.voyage.panel
      const talking=s.visits.speaking===k&&d?.lines?.[d.index]?.[0]===k.name
      const angle=talking||p.distanceToSquared(s.p)<36?Math.atan2(s.p.x-p.x,s.p.z-p.z):i*2.4+.247*Math.sin(t*.91)
      actor.animate(t,s,angle,talking)
    }
  })
}
// An icosahedron with soft normals looks rounder than a coarse sphere of
// nearly twice the faces. It is swollen a little to keep the same outline.
function pebble(){
  const g=new T.IcosahedronGeometry(1)
  g.setAttribute('normal',g.attributes.position.clone())
  return g.scale(1.1,1.1,1.1)
}
// The clock gardens fill the middle distance of Brasswick with leaves,
// blooms and wheels of their own. Give the small round things their plain
// shapes a little sooner there, where a few pixels cannot tell them apart.
function thinOut(close){
  const plans=new Map([
    [geo.ring,[()=>new T.TorusGeometry(1,.018,4,24),12,Infinity]],
    [geo.bud,[pebble,15,Infinity]],
    [geo.leaf,[()=>new T.OctahedronGeometry(1),15,102]],
    [geo.shard,[()=>new T.OctahedronGeometry(1),15,102]]
  ])
  for(const batch of close.children){
    const g=batch.geometry
    if(batch.userData.flowers){
      batch.userData.flowers=false
      batch.userData.detailPlan=[()=>coarsePatch(g,15,3,5,2),10,102]
    }else if(plans.has(g))batch.userData.detailPlan=plans.get(g)
  }
}
// The builders append posts and shopfronts as they go. Keep nearby footprints
// together for the thousands of planting sites that have to miss all of them.
// Only used while building the ports, before anything starts moving.
export function portClearance(anchors,solids){
  const cells=new Map(),cell=n=>Math.floor(n/8)
  let next=0,widest=0
  function add({x,z},radius,margin){
    const key=cell(x)+','+cell(z)
    if(!cells.has(key))cells.set(key,[])
    cells.get(key).push({x,z,radius,margin})
    widest=Math.max(widest,radius+margin)
  }
  for(const mark of anchors)add(mark,1.43,0)
  return (x,z,r)=>{
    while(next<solids.length){
      const o=solids[next++]
      add(o,o.facade?2.94:o.r,.41)
    }
    // Lawns use a negative clearance, so bound both signs before applying
    // the exact distance test in its original order.
    const span=widest+Math.abs(r)+.001
    for(let i=cell(x-span);i<=cell(x+span);i++)for(let j=cell(z-span);j<=cell(z+span);j++){
      const near=cells.get(i+','+j)
      if(near)for(const o of near)if((x-o.x)**2+(z-o.z)**2<(r+o.radius+o.margin)**2)return false
    }
    return true
  }
}

// Skyline and walkable detail have separate batches. The gardens and fine
// metalwork are culled as a group before the costs of their shadow passes.
export function ports(context){
  const {scene,updates,foliage,solid}=context
  scene.userData.harbors.push(...cities)
  scene.userData.streets=[]
  const material=harborMaterial()
  const anchors=[clock,shell,...chase,...floats,...postRuns.flat(),...keepers.map(r=>r.p),
    ...doors.map(r=>r.p),...wildlife.map(r=>r.p),...prisms.map(r=>r.p),chapter[8].p,
    ...guestHouses.map(r=>r.door),...branches.map(b=>b.step),...wards.map(w=>w.p)]
  for(const r of ramblers)for(const offset of [-1,-.5,0,.5,1]){
    anchors.push(r.center.clone().add(v(r.dx*offset,0,r.dz*offset)))
  }
  let free=portClearance(anchors,obstacles)
  for(const city of cities){
    const main=joint(scene),close=joint(main),frame=batcher(main),fine=batcher(close)
    const detail=[],lamps=lanternField(close,main),rnd=random(7128*city.id)
    const glow=(type,col,x,y,z,a,b=a,c=a,rx=0,ry=0,rz=0)=>fine.put(type,col,x,y,z,a,b,c,rx,ry,rz,true)
    const source=(x,y,z,color,power)=>scene.userData.lanterns.push(Object.assign(v(x,y,z),{color,power}))
    const ctx={main,close,city,frame,fine,far:frame.put,put:fine.put,glow,solid,free,updates:detail,foliage,lamps,material,
      ripple:(x,z,strength)=>scene.userData.ripple?.(x,z,strength),
      ...themes[city.id-1],source,rnd,garden:context.garden}
    main.name=city.name
    scene.userData.streets.push(close)
    Object.assign(ctx,quays(ctx))
    ctx.works=city===brass?brassworks(ctx):null
    highRoad(ctx);terminal(ctx);wardSeals(ctx)
    if(city===brass)clocktower(ctx)
    else nacreCourt(ctx)
    crescent(ctx);teaTables(ctx);gardens(ctx);borders(ctx);neighbours(ctx);paperFlights(ctx)
    if(city===brass)ctx.works.finish()
    else reefCity(ctx)
    ctx.lamplight(scene.userData.lanterns)
    ctx.garden.flushFlowers(close)
    fine.flush();frame.flush()
    if(ctx.works)thinOut(close)
    weatherStone(close)
    // The pads and shards over the lawns part for Nyx as Vesper's boughs do.
    dressCanopy([...main.children,...close.children],city===brass?0xe9a24f:0x86e6e0,ctx.accent,'shard')
    const showHarbor=prepareFixtures(main,{roomy:true})
    // Lit windows and lamps belong to the skyline, not to the street detail.
    const flicker=lamps.finish()
    // No tuft comes up through gravel, glass or a bed of flowers.
    const showLawn=lawn(ctx.works?{...ctx,free:(x,z,r)=>!inGarden(x,z,.05)&&free(x,z,r)}:ctx)
    // Turf, ground cover and small plants fill what is left around them. The
    // seats of the strays are set down later, so their places are kept.
    const pools=(ctx.planted??[]).filter(p=>p.kind==='pool')
    const showTurf=commons(ctx,{marks:[...anchors,...seats],keep:ctx.works?(x,z)=>+!inGarden(x,z,.05):(x,z)=>+!pools.some(p=>Math.hypot(p.x-x,p.z-z)<1.5)})
    ctx.free=null
    const showDetails=prepareScenery(close,{roomy:true})
    const center=spot(city,0,0),distant=ctx.distantShops
    updates.push((t,camera,s,sun)=>{
      flicker(t)
      // Measure from Nyx, or looking around would switch a whole city. In
      // High the line passes behind the Belfry and Lotus Lagoon plazas.
      const d=center.distanceToSquared(s.p)
      const cutoff=scene.userData.reduced?62:88
      // The quays are still visible from across the water when detail sleeps.
      ctx.cullPavement(t,camera)
      showHarbor(camera,sun)
      showBranch(main,close,d<(cutoff+(close.visible?2:0))**2)
      showLawn(t,camera,close.visible&&d<52**2,scene.userData.reduced)
      showTurf(t,camera,close.visible&&d<52**2,scene.userData.reduced)
      distant.visible=!close.visible
      close.userData.reduced=scene.userData.reduced
      if(d<156**2)for(const update of detail)update(t,camera,s,sun)
      // Keep the skyline clock moving, but only pack visible street detail.
      if(close.visible)showDetails(t,camera,s,sun)
    })
  }
  // The street animation keeps the context, but needs no planting grid.
  free=null
}
