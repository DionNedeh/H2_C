import * as T from 'three'
import {brass,cityRoutes,nearestStreet,spot,terrace,wards} from './isles.js'
import {guestHouses} from './places.js'
import {clock,shell,keepers,wildlife,doors,prisms,chase,floats,chapter} from './almanac.js'
import {branches} from './crossing.js'
import {here} from './land.js'
import {paving} from './grove.js'
import {weather} from './noise.js'
import {mesh,rgb} from './art.js'
import {tau} from './motion.js'

// Stamp the districts into a single continuous, walkable stone surface.
// A signed distance channel lets copper and opal inlay follow curved streets
// without drawing stacked polygons or casting a ray for each footstep.
export function quays(ctx){
  const {city:c,main,far,put,glow,rnd,lamps,foliage,accent,wall,metal,roof}=ctx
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
  g.computeVertexNormals()
  const map=paving()
  const floor=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.055,vertexColors:true,roughness:.57,metalness:.14})
  const time={value:0}
  ctx.updates.push(t=>time.value=t)
  floor.onBeforeCompile=shader=>{
    shader.uniforms.quayInk={value:weather()}
    shader.uniforms.threadColor={value:rgb(accent)}
    shader.uniforms.court={value:new T.Vector3(yard.x,yard.z,warm?1:0)}
    shader.uniforms.courtHour=time
    shader.vertexShader='attribute float street; varying float margin; varying vec2 lane;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      margin=street;
      lane=position.xz;
    `)
    shader.fragmentShader='uniform sampler2D quayInk;uniform vec3 threadColor,court;uniform float courtHour; varying float margin; varying vec2 lane;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      vec3 groundTint=diffuseColor.rgb;
      #include <map_fragment>
      vec4 grain=texture2D(quayInk,lane*.21);
      vec4 fleck=texture2D(quayInk,lane*.56+.054*grain.rg);
      float thread=1.-smoothstep(.016,.051,abs(margin+.095));
      float edge=1.-smoothstep(.013,.043,abs(margin+.19));
      float inset=1.-smoothstep(.02,.24,abs(margin+.14));
      float herb=smoothstep(-.08,.22,margin+.24*(grain.g-.5));
      float thatch=texture2D(quayInk,lane*2.91+.23*fleck.rb).r;
      float root=.2+.59*grain.r+.32*fleck.b+.46*thatch;
      diffuseColor.rgb=mix(diffuseColor.rgb,groundTint*root*vec3(.65,.73,.79),herb);
      diffuseColor.rgb*=1.-.43*inset;
      diffuseColor.rgb+=threadColor*(.16*thread+.048*edge+.053*herb*pow(fleck.r,6.));
      // A brass dial and a mother-of-pearl compass rose. The grooves stay
      // in the surface as the streets climb, without a floating decal.
      vec2 delta=lane-court.xy;
      float r=length(delta);
      float glint=0.;
      if(r<6.13){
        float a=atan(delta.x,delta.y+.0001);
        float tick=abs(sin(a*30.));
        float notch=abs(sin(a*6.));
        float band=1.-smoothstep(.3,.326,abs(r-5.48));
        float rim=1.-smoothstep(.016,.048,min(abs(abs(r-5.48)-.314),abs(r-3.21)));
        float etch=(1.-smoothstep(.061,.126,notch))*band;
        etch=max(etch,(1.-smoothstep(.12,.21,tick))*(1.-smoothstep(.09,.112,abs(r-5.56))));
        float filigree=1.-smoothstep(.02,.062,abs(abs(r-4.176)-.794*abs(sin(a*mix(8.,6.,court.z)))));
        float sparkle=.5+.5*cos(a*4.+r*3.-courtHour*1.42);
        glint=max(rim,max(etch,filigree*.49))*(.49+.33*sparkle);
        diffuseColor.rgb*=1.-.71*band-.26*filigree;
        diffuseColor.rgb+=threadColor*glint*.64;
      }
    `).replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      totalEmissiveRadiance+=threadColor*(thread*.38+glint*.53);
    `)
  }
  mesh(main,g,floor).receiveShadow=true
  const street=(x,z)=>field[Math.round((z-c.z)*scale+n/2)*(n+1)+Math.round((x-c.x)*scale+n/2)]??-1
  // Scalloped breakwater. The vertical stone extends below the lowest
  // water on the curved globe. Luminous slots show the depth from a train.
  for(let i=0;i<124;i++){
    const a=i*tau/124,dx=Math.sin(a),dz=Math.cos(a)
    const {x,y,z}=spot(c,35*dx,35*dz),height=y+9
    far('lime',wall,x,y-height*.5-.13,z,1.91,height,1.04,0,a)
    far('slate',roof,x,y-.29,z,1.95,.49,1.43,0,a)
    far('gilt',metal,x,y-.57,z,1.94,.097,1.5,0,a)
    far('cube',accent,x+.73*dx,y-.41,z+.73*dz,1.8,.046,.059,0,a,0,true)
    put('gilt',metal,x-.46*dx,y+.63,z-.46*dz,1.83,.061,.07,0,a)
    put('casing',roof,x-.46*dx,y+.128,z-.46*dz,1.82,.19,.114,0,a)
    put('gilt',metal,x-.46*dx,y+.365,z-.46*dz,.058,.674,.069,0,a)
    if(i%2===0){
      far('pane',accent,x+.56*dx,y-2.54,z+.56*dz,.784,1.88,.057,0,a)
      far('post',roof,x+.58*dx,y-height*.5-.79,z+.58*dz,.284,height-.92,.284)
    }
    if(i%4===0){
      far('copper',metal,x,y+.33,z,.152,1.06,.152)
      glow('bud',accent,x,y+.866,z,.153,.213,.153)
      lamps.light(x,y+.85,z,1.91,accent,.45)
      foliage.vine(x+dx*.83,y-.58,z+dz*.83,a,1+rnd())
    }
    if(i%8===0)far('limestone',wall,x+.93*dx,y-height*.5-.42,z+.93*dz,1.13,height,1.13)
  }
  return {street,routes}
}

// Aerial lines float on paired brass cantilevers and intermittent pylons.
// Respect the roof's footprint, including its short overrun at the terminus.
export function rails({put,glow,solid}){
  for(const {at,length,city} of branches){
    let prev=at(0)
    const count=Math.ceil((length+5)/1.5)
    for(let i=1;i<=count;i++){
      const point=at(i*(length+5)/count)
      const delta=point.clone().sub(prev),dir=delta.clone().normalize()
      const a=Math.atan2(dir.x,dir.z),rx=-Math.asin(dir.y)
      const {x,y,z}=point.clone().lerp(prev,.5)
      const h=delta.length()
      prev=point
      put('casing',city===brass?0x593447:0x2a4164,x,y-.066,z,1.06,.143,h+.077,rx,a)
      put('gilt',0xd29858,x,y-.16,z,1.59,.112,.161,rx,a)
      for(const sign of [-1,1]){
        const dx=sign*Math.cos(a),dz=-sign*Math.sin(a)
        put('gilt',0xdb9955,x+.52*dx,y+.044,z+.52*dz,.091,.173,h+.076,rx,a)
        glow('cube',city===brass?0xffbd71:0x94f9ff,x+.57*dx,y+.072,z+.57*dz,.026,.046,h+.072,rx,a)
      }
      if(i%9===0&&i>23&&i<count-6){
        const base=here(x,z)
        const water=city===brass?x>57&&x<70:z< -86&&z> -103
        const floor=water?-6:base.y
        const height=y-floor
        put('limestone',0x806487,x,floor+height*.5-.55,z,.313,height-.67,.313)
        put('giltPost',0xd99a59,x,y-.79,z,.816,.23,.816)
        for(const s of [-1,1])put('gilt',0xc5874c,x+s*dir.x,y-1.53,z+s*dir.z,.159,3.54,.148,s*.84,a)
        if(!water)solid(x,floor-.5,z,.381,height+.5)
      }
      if(i%2===0)glow('gem',city===brass?0xffc38a:0x8ff8ff,x,y-.43,z,.081,.211,.081)
      if(i>5)solid(x,y-.22,z,.682,.41,undefined,true)
    }
  }
}
