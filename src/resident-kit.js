import * as T from 'three'
import {rgb,random} from './art.js'
import {localLights} from './lamplight.js'
import {batchRig,latitudes} from './groom.js'
import {meltable} from './presence.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// The things people wear and carry: scarves, satchels, keys and tools. One
// resident's whole kit is a single draw. Each corner says how much like metal
// it is and how much it glows, so silk, brass and lamplight share a material.
const tau=Math.PI*2,gold=0xe4a65a,brass=0xc98a45,silk=0xffddae,ivory=0xffecd1,night=0x28192e,leather=0x6d3f33
export const trinket=new T.MeshStandardMaterial({vertexColors:true,roughness:.84})
trinket.name='Worn kit'
trinket.onBeforeCompile=shader=>{
  localLights(shader)
  shader.vertexShader='varying vec2 vTrim;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvTrim=uv;')
  shader.fragmentShader='varying vec2 vTrim;\n'+shader.fragmentShader
    .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.29,vTrim.x);')
    .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=.34*vTrim.x;')
    .replace('#include <opaque_fragment>',`
      float nap=pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),3.);
      outgoingLight+=nap*(1.-vTrim.x)*(vec3(.07,.045,.11)+diffuseColor.rgb*.42);
      outgoingLight=mix(outgoingLight,diffuseColor.rgb,vTrim.y);
      if(!(dot(outgoingLight,vec3(1.))<60.))outgoingLight=diffuseColor.rgb*.4;
      #include <opaque_fragment>`)
}
trinket.customProgramCacheKey=()=>'resident-kit'
meltable(trinket)

const items=new Map()
// `tools` are the helpers and finishes of citizens.js. The kit is sculpted in
// the same frames as the body, and each piece names the joint it hangs from.
export function kitmaker({part,piece,bead,line,jewel,skin,enamel,luminous,pin}){
  const hex=s=>parseInt(s,16)
  const flat=latitudes
  // The same surface with its other side out.
  const turned=(rows,sides,fn)=>latitudes(rows,sides,(t,u)=>fn(t,-u))
  function shape(parent,geometry,mat=skin){
    const m=new T.Mesh(geometry,mat);parent.add(m);return m
  }
  const make={
    pin,
    scarf(at,color,trim){
      const torso=at('torso'),a=rgb(hex(color)),b=rgb(hex(trim))
      const knit=(t,u)=>a.clone().lerp(b,Math.sin(t*tau*7)>.62?.86:0).multiplyScalar(.74+.3*Math.abs(Math.sin(5*u+t*60)))
      // A loose loop around the collar, thick enough to show below the cheeks.
      shape(torso,turned(30,8,(t,u)=>{
        // It rides high over the bow, drops onto the shoulders and climbs
        // again behind the neck.
        const y=t*tau,c=Math.cos(y),r=.06+.009*Math.sin(3*y+1)
        const rx=.318+r*Math.cos(u),rz=.288+r*Math.cos(u)
        return [new T.Vector3(rx*Math.sin(y),.806+.034*c*c*Math.sign(c)+.92*r*Math.sin(u),rz*c-.012),knit(t*1.4,u)]
      }))
      const end=(joint,x,y,z,long,back)=>{
        const g=at(joint,x,y,z)
        shape(g,(back?flat:turned)(9,8,(t,u)=>{
          const w=(.047+.02*t)*Math.sin(u),d=.017*Math.cos(u)
          return [new T.Vector3(w+.02*Math.sin(t*2.4),-long*t,(back?-1:1)*(.034*Math.sin(t*2.6)+d)),knit(t*.62+.1,u)]
        }))
        for(let i=-2;i<=2;i++)line(g,[[.02+i*.026,-long+.006,back?-.03:.03],[.02+i*.03,-long-.045,back?-.033:.034]],[.009,.003],i%2?hex(color):hex(trim),1,skin,2)
      }
      end('sash',-.187,.785,.3,.33)
      end('trail',.12,.8,-.318,.4,true)
      bead(torso,hex(color),-.187,.79,.3,.06,.052,.046)
    },
    lace(at,color){
      const torso=at('torso'),a=rgb(hex(color)),shadow=rgb(0x9b6a86)
      const sides=44
      shape(torso,turned(6,sides,(t,u)=>{
        const scallop=.5+.5*Math.cos(u*11),out=.225+.2*t+.02*t*scallop
        const hole=t>.45&&t<.9&&scallop>.7?.13:0
        // Leave the bow clear. The collar opens at the front.
        const open=Math.exp(-((Math.atan2(Math.sin(u),Math.cos(u))/.42)**2))
        return [new T.Vector3((out-.02*open)*Math.sin(u),.862-.045*t-.075*t*t-.024*t*scallop-.03*open*t,(.84*out-.02*open)*Math.cos(u)-.005),a.clone().lerp(shadow,hole+.28*(1-t))]
      }))
      for(let i=1;i<11;i++){
        const u=(i+.0)*tau/11
        if(Math.abs(Math.sin(u))<.35&&Math.cos(u)>0)continue
        bead(torso,ivory,.444*Math.sin(u),.716,.372*Math.cos(u)-.005,.0105)
      }
    },
    satchel(at,color){
      const torso=at('torso'),c=hex(color),dark=rgb(c).multiplyScalar(.6).getHex()
      const strap=[[-.215,.815,.1],[-.17,.72,.262],[-.02,.545,.352],[.165,.4,.332],[.33,.315,.2],[.375,.29,.02],[.33,.33,-.17],[.12,.53,-.314],[-.11,.7,-.262],[-.215,.815,-.1],[-.225,.85,.02],[-.215,.815,.1]]
      line(torso,strap,strap.map(()=>.021),t=>rgb(c).multiplyScalar(.75+.2*Math.sin(t*220)),.34,skin,44)
      piece(torso,'hoop',gold,-.1,.634,.332,.031,.026,.3,enamel).rotation.z=.7
      const bag=at('satchel',.372,.268,-.11)
      shape(bag,flat(9,16,(t,u)=>{
        // A soft box, narrower at the top.
        const n=3.4,cs=Math.cos(u),sn=Math.sin(u),r=(Math.abs(cs)**n+Math.abs(sn)**n)**(-1/n)
        const e=Math.sqrt(Math.max(0,1-(2*t-1)**4)),w=.116*(1-.12*t)*e,d=.052*e
        return [new T.Vector3(r*sn*d+.01,-.09+.18*t,r*cs*w),rgb(c).multiplyScalar(.6+.45*t)]
      }))
      shape(bag,flat(5,14,(t,u)=>{
        const q=Math.sin(u),f=Math.cos(u)
        return [new T.Vector3(.062+.014*Math.sin(t*Math.PI)+(f>0?.006:-.004),.092-.115*t,q*(.103-.034*t*t)),rgb(c).multiplyScalar(.92+.1*f)]
      }))
      bead(bag,gold,.079,-.012,0,.012,.018,.016,enamel)
      for(const s of [-1,1])line(bag,[[.071,.08,s*.09],[.081,.02,s*.082],[.077,-.012,s*.05]],[.003,.003,.002],silk,1,skin,4)
      bead(bag,dark,.01,-.082,0,.045,.013,.1)
    },
    pocket(at,what){
      const torso=at('torso')
      const z=x=>.334-.55*x*x
      shape(torso,flat(6,16,(t,u)=>{
        const n=4,cs=Math.cos(u),sn=Math.sin(u),r=(Math.abs(cs)**n+Math.abs(sn)**n)**(-1/n)
        const x=-.118+.075*r*sn*Math.sqrt(t),y=.342+.058*r*cs*Math.sqrt(t)
        return [new T.Vector3(x,y,z(x)+.026-.012*t*t),rgb(0xfff0d8).multiplyScalar(.92-.2*smoothEdge(t))]
      }))
      for(let i=0;i<9;i++){
        const u=i/8,x=-.186+.136*u,y=u===0||u===1?.35:.294
        bead(torso,0xb2705a,x,i%8?.29+.006*Math.abs(i-4)*.4:y+.03,z(x)+.022,.006,.003,.003)
      }
      bead(torso,gold,-.118,.392,z(-.118)+.027,.008,.008,.005,enamel)
      const X=-.118
      if(what==='spoon'){
        line(torso,[[X-.02,.35,.334],[X-.03,.46,.35]],[.009,.007],0xa9683c,1,skin,3)
        bead(torso,0xc98a52,X-.034,.487,.352,.026,.036,.012)
        line(torso,[[X+.03,.35,.336],[X+.036,.44,.348],[X+.036,.476,.35]],[.006,.005,.004],0xd9dfe8,1,enamel,4)
        for(const s of [-1,0,1])line(torso,[[X+.036,.46,.35],[X+.036+s*.014,.485,.352],[X+.036+s*.012,.512,.352]],[.004,.004,.001],0xd9dfe8,1,enamel,3)
      }else if(what==='tea'){
        for(const [x,c] of [[X-.032,0x6fa06a],[X+.012,0xd8705f]]){
          line(torso,[[x,.39,.338],[x-.01,.43,.35],[x-.02,.41,.362]],[.002,.002,.002],ivory,1,skin,5)
          piece(torso,'cube',c,x-.02,.392,.365,.034,.04,.005)
        }
        line(torso,[[X+.05,.35,.334],[X+.054,.455,.345]],[.004,.004],0xe6c27c,1,enamel,2)
        bead(torso,0xe6c27c,X+.055,.47,.347,.014,.02,.007,enamel)
      }else if(what==='pin'){
        line(torso,[[X-.045,.36,.336],[X+.03,.47,.352]],[.017,.017],0xd9a067,1,skin,2)
        for(const [x,y] of [[X-.052,.35],[X+.044,.49]])bead(torso,0xa96a3c,x,y,.345,.012,.017,.012)
        bead(torso,0xffefd4,X+.045,.385,.345,.018,.014,.008)
      }else{
        for(const [dx,c,h] of [[-.045,0xb4483c,.47],[0,0x2f6f86,.452],[.04,0xd99a42,.478]]){
          line(torso,[[X+dx,.36,.336],[X+dx*1.15,h-.03,.35]],[.005,.005],0xcfd4de,1,enamel,2)
          line(torso,[[X+dx*1.15,h-.032,.35],[X+dx*1.2,h+.012,.352]],[.011,.009],c,1,skin,3)
        }
      }
    },
    strings(at,color){
      const torso=at('torso'),c=hex(color)
      const waist=[]
      for(let i=0;i<=12;i++){const a=.95+(tau-1.9)*i/12;waist.push([.368*Math.sin(a),.4,.318*Math.cos(a)])}
      line(torso,waist,waist.map(()=>.014),c,.4,skin,20)
      for(const s of [-1,1]){
        line(torso,[[0,.4,-.33],[s*.07,.452,-.372],[s*.128,.418,-.362],[s*.07,.386,-.352],[0,.4,-.33]],[.008,.02,.022,.016,.008],c,.42,skin,12)
        line(torso,[[0,.4,-.334],[s*.035,.33,-.37],[s*.062,.24,-.392]],[.01,.018,.013],c,.35,skin,7)
      }
      bead(torso,c,0,.402,-.342,.026,.024,.018)
    },
    oilcan(at){
      const torso=at('torso'),x=-.352,z=-.12
      shape(torso,flat(8,14,(t,u)=>{
        const r=[.001,.048,.052,.05,.044,.03,.014,.012,.001][Math.round(t*8)],y=.25+[0,0,.02,.05,.066,.08,.09,.112,.114][Math.round(t*8)]
        return [new T.Vector3(x+r*Math.sin(u),y,z+r*Math.cos(u)),rgb(t<.3?0x9a5a34:brass)]
      }),enamel)
      line(torso,[[x,.36,z],[x-.03,.4,z+.03],[x-.045,.47,z+.05]],[.009,.006,.003],gold,1,enamel,7)
      line(torso,[[x+.045,.29,z],[x+.03,.33,z-.075],[x+.01,.345,z-.04]],[.004,.005,.004],gold,1,enamel,8)
      line(torso,[[-.3,.42,-.16],[x-.02,.37,z],[-.33,.41,.02]],[.007,.007,.007],leather,1,skin,8)
    },
    wicks(at){
      // A bandolier of spare wicks. The tip of each one still remembers fire.
      const torso=at('torso')
      const run=[[.215,.81,.12],[.17,.715,.262],[.03,.55,.35],[-.15,.415,.338],[-.32,.32,.2],[-.36,.3,.02],[-.31,.35,-.18],[-.1,.55,-.31],[.12,.72,-.26],[.215,.82,-.08],[.215,.81,.12]]
      line(torso,run,run.map(()=>.019),0x7a4632,.34,skin,36)
      const path=new T.CatmullRomCurve3(run.map(p=>new T.Vector3(...p)))
      for(let i=0;i<5;i++){
        const p=path.getPoint(.145+i*.052)
        line(torso,[[p.x,p.y-.036,p.z+.022],[p.x+.004,p.y+.026,p.z+.024]],[.011,.011],0xf3e2c4,1,skin,2)
        bead(torso,gold,p.x,p.y-.03,p.z+.022,.014,.01,.014,enamel)
        bead(torso,0xffb347,p.x+.005,p.y+.04,p.z+.024,.008,.014,.008,luminous)
      }
    },
    badge(at,what){
      const g=at('torso'),x=.196,y=.575,z=.303
      bead(g,gold,x,y,z,.044,.044,.012,enamel).rotation.y=.5
      if(what==='gear')for(let i=0;i<8;i++){const a=i*tau/8;bead(g,gold,x+.044*Math.sin(a)*.88,y+.044*Math.cos(a),z-.02*Math.sin(a)+.004,.011,.011,.009,enamel)}
      const dot=(dx,dy,w,h,c,r=0,m=skin)=>{const b=bead(g,c,x+dx*.88,y+dy,z+.014-dx*.45,w,h,.008,m);b.rotation.z=r;return b}
      if(what==='fish'){dot(0,0,.024,.014,0x5fd0d8);dot(-.026,0,.013,.013,0x3a9aae);dot(.013,.004,.003,.003,night)}
      else if(what==='moth')for(const s of [-1,1]){dot(s*.014,.008,.018,.014,0xcaa2f0,s*.5);dot(s*.011,-.012,.012,.011,0xf0a8d0)}
      else if(what==='gear'){dot(0,0,.022,.022,0x2f4a5c);dot(0,0,.008,.008,0xffd78c,0,luminous)}
      else if(what==='shell')for(let i=-2;i<=2;i++)dot(.011*i,.004-.003*i*i,.007,.024,i%2?0xffc2b4:0xfff0e6,-i*.28)
      else{dot(0,-.004,.026,.018,0xd9954e);for(let i=-1;i<=1;i++)dot(i*.012,.006,.004,.008,0xffe2b0,.4)}
    },
    patch(at,color){
      const arm=at('arm-1')
      bead(arm,hex(color),-.02,-.13,-.098,.055,.062,.02)
      for(let i=0;i<8;i++){const a=i*tau/8;bead(arm,silk,-.02+.058*Math.sin(a),-.13+.066*Math.cos(a),-.1+.012*Math.abs(Math.sin(a)),.006,.006,.004)}
    },
    epaulettes(at){
      for(const s of [-1,1]){
        const arm=at('arm'+s)
        bead(arm,0x9c2f45,s*.018,.066,.012,.098,.026,.075)
        const rim=[];for(let i=0;i<=12;i++){const a=i*tau/12;rim.push([s*.018+.1*Math.sin(a),.063,.012+.077*Math.cos(a)])}
        line(arm,rim,rim.map(()=>.01),gold,1,enamel,16)
        for(let i=0;i<7;i++){
          const a=s*(.5+i*.36),x=s*.018+.102*Math.sin(a),z=.012+.079*Math.cos(a)
          line(arm,[[x,.06,z],[x*1.05,.005,z*1.05]],[.009,.007],i%2?gold:silk,1,enamel,2)
        }
        bead(arm,gold,s*.018,.092,.012,.02,.01,.02,enamel)
      }
    },
    whistle(at){
      const torso=at('torso')
      line(torso,[[-.18,.8,.21],[-.2,.66,.31],[-.13,.5,.345],[-.06,.55,.352]],[.005,.005,.005,.005],0xb8404f,1,skin,14)
      whistle(torso,-.125,.488,.357,.8)
      whistle(at('toolA',...palm),0,.055,.085,1.15)
    },
    medals(at){
      const torso=at('torso')
      for(const [i,c] of [0xc23b52,0x2f6fa8,0x5f9a5c].entries()){
        const x=.153+i*.036,y=.606-.004*i,z=.318-.02*i
        piece(torso,'cube',c,x,y,z,.026,.042,.007).rotation.y=.45
        bead(torso,ivory,x,y,z+.004,.004,.02,.004)
        bead(torso,i===1?0xdfe6f2:gold,x,y-.037,z+.005,.017,.017,.007,enamel)
        bead(torso,i===1?0x8fe0ff:0xfff0c0,x,y-.037,z+.012,.006,.006,.003,luminous)
      }
    },
    bell(at){
      const torso=at('torso')
      bead(torso,gold,0,.638,.368,.027,.027,.024,enamel)
      line(torso,[[-.024,.634,.374],[0,.63,.393],[.024,.634,.374]],[.003,.004,.003],0x7a4330,1,enamel,5)
      bead(torso,night,0,.618,.386,.006,.008,.005)
      piece(torso,'hoop',gold,0,.667,.362,.012,.012,.1,enamel)
    },
    shells(at){
      const torso=at('torso')
      for(let i=-4;i<=4;i++){
        const a=i*.2,x=.3*Math.sin(a),y=.62-.075*Math.cos(a*1.55),z=.355-.4*x*x
        if(i%2)bead(torso,0xfdf2ff,x,y+.012,z,.012,.012,.01,enamel)
        else for(let k=-1;k<=1;k++){const b=bead(torso,k?0xffb9a8:0xffe5d6,x+.011*k,y-.004*Math.abs(k),z+.004,.009,.024,.008);b.rotation.z=-.34*k}
      }
    },
    pearls(at){
      const torso=at('torso')
      for(let i=-9;i<=9;i++){
        const a=i*.155,x=.27*Math.sin(a),y=.7-.105*Math.cos(a)
        bead(torso,i%3?0xfff6f4:0xd8f0ff,x,y,.348-.95*x*x,.0145-.0004*Math.abs(i),.0145,.0125,enamel)
      }
      jewel(torso,0,.566,.357,.015,.025,0xa8f0ff)
    },
    keys(at){
      const torso=at('torso'),ring=at('keys',.3,.335,.176)
      line(torso,[[.24,.39,.27],[.29,.37,.22],[.3,.335,.176]],[.006,.006,.005],leather,1,skin,5)
      piece(ring,'hoop',gold,0,-.034,.012,.034,.034,.09,enamel).rotation.y=.9
      for(const [i,c] of [gold,0xcfd4de,0xc07a45].entries()){
        const a=(i-1)*.42,x=.03*Math.sin(a),l=.1-.012*i
        line(ring,[[x,-.066,.02+.012*i],[x+l*Math.sin(a)*.6,-.066-l,.028+.012*i]],[.006,.005],c,1,enamel,2)
        piece(ring,'hoop',c,x,-.062,.02+.012*i,.014,.014,.14,enamel).rotation.y=.9
        for(const k of [.72,.95])bead(ring,c,x+l*k*Math.sin(a)*.6+.01,-.066-l*k,.03+.012*i,.012,.006,.005,enamel)
      }
    },
    pencil(at){
      const head=at('head')
      const from=new T.Vector3(.443,.093,.21),to=new T.Vector3(.4,.232,-.04),p=f=>from.clone().lerp(to,f).toArray()
      line(head,[p(.1),p(.86)],[.0125,.0125],0xe8a33a,1,skin,2)
      line(head,[p(-.02),p(.1)],[.001,.0125],0xf4d9ab,1,skin,2)
      bead(head,night,...p(0),.004)
      line(head,[p(.86),p(.92)],[.0135,.0135],0xcfd4de,1,enamel,1)
      line(head,[p(.92),p(1)],[.0125,.011],0xe7808c,1,skin,2)
    },
    specs(at){
      const head=at('head')
      for(const s of [-1,1]){
        const rim=[]
        for(let i=0;i<=14;i++){const a=Math.PI*(1.06+.88*i/14);rim.push([s*.128+.074*Math.cos(a),-.036+.055*Math.sin(a),.479-.62*(s*.128+.074*Math.cos(a))**2])}
        rim.push([...rim[0]])
        line(head,rim,rim.map(()=>.0058),gold,1,enamel,24)
        const w=s*.202
        line(head,[[w,-.036,.455],[s*.34,-.01,.36],[s*.44,.03,.17]],[.005,.005,.004],gold,1,enamel,8)
        line(head,[[s*.09,-.062,.486],[s*.12,-.072,.484]],[.0025,.0002],0xe6f8ff,1,luminous,3)
      }
      line(head,[[-.055,-.037,.482],[0,-.022,.497],[.055,-.037,.482]],[.005,.006,.005],gold,1,enamel,7)
    },
    loupe(at){
      // A jeweller's glass pushed up on its strap, ready for small screws.
      const torso=at('torso')
      line(torso,[[.16,.8,.2],[.2,.67,.3],[.15,.52,.338]],[.004,.004,.004],0x6a4336,1,skin,9)
      const g=at('loupe',.15,.52,.338)
      piece(g,'hoop',gold,0,-.05,.016,.044,.044,.3,enamel)
      bead(g,0xaee9f2,0,-.05,.016,.038,.038,.008,luminous)
      bead(g,0xffffff,-.013,-.037,.026,.009,.012,.003,luminous)
      line(g,[[0,-.094,.016],[0,-.15,.018]],[.009,.012],0x8a4a34,1,enamel,2)
    },
    tape(at){
      const torso=at('torso')
      for(const s of [-1,1]){
        const run=[[0,.852,-.18],[s*.17,.85,-.06],[s*.215,.79,.13],[s*.216,.68,.274],[s*.19,.5,.322],[s*.185,s>0?.39:.44,.325]]
        line(torso,run,run.map(()=>.02),t=>rgb(Math.sin(t*150)>.72?0x8a4a34:0xffd968),.2,skin,30)
      }
      for(const [x,y] of [[-.185,.437],[.185,.387]])bead(torso,gold,x,y,.327,.021,.009,.008,enamel)
    },
    vials(at){
      const torso=at('torso')
      const belt=[];for(let i=0;i<=20;i++){const a=i*tau/20;belt.push([.383*Math.sin(a),.3+.012*Math.cos(a),.334*Math.cos(a)])}
      line(torso,belt,belt.map(()=>.018),0x7a4a3c,.36,skin,30)
      for(const [i,c] of [0xff9ac2,0xa98bff,0x7fe0ff,0x9ff0b8,0xffc46b].entries()){
        const a=(i-2)*.36+.05,x=.4*Math.sin(a),z=.352*Math.cos(a)
        line(torso,[[x,.262,z],[x,.318,z]],[.019,.016],c,1,luminous,2)
        bead(torso,rgb(c).multiplyScalar(.7).getHex(),x,.258,z,.02,.016,.02)
        bead(torso,0xb98052,x,.331,z,.011,.011,.011)
        piece(torso,'hoop',gold,x,.292,z,.02,.02,.2,enamel).rotation.x=Math.PI/2
      }
      flask(at)
    },
    sprig(at){
      const torso=at('torso'),x=-.2,y=.62,z=.3
      line(torso,[[x+.02,y-.09,z+.026],[x,y,z+.02],[x-.01,y+.055,z-.004]],[.005,.005,.002],0x4f8a5a,1,skin,6)
      for(const [dx,dy,r] of [[-.03,-.03,.9],[.03,-.01,-.9],[-.034,.025,.7]])bead(torso,0x6fb06a,x+dx,y+dy,z+.02,.013,.031,.008).rotation.z=r
      for(let i=0;i<5;i++){const a=i*tau/5;bead(torso,0xffd3e4,x-.01+.02*Math.sin(a),y+.068+.02*Math.cos(a),z,.013,.017,.009).rotation.z=-a}
      bead(torso,0xffc45c,x-.01,y+.068,z+.01,.011,.011,.008)
    },
    book(at){
      // A favourite in the coat pocket, with a ribbon to keep the place.
      const torso=at('torso'),pocket=at('torso')
      const b=piece(torso,'cube',0x3f5fa0,-.336,.39,.142,.03,.14,.1);b.rotation.set(.1,.5,.1)
      const p=piece(torso,'cube',ivory,-.338,.402,.142,.02,.13,.094);p.rotation.set(.1,.5,.1)
      line(pocket,[[-.352,.45,.17],[-.375,.38,.2],[-.372,.32,.2]],[.006,.006,.003],0xe0506a,.4,skin,5)
      volume(at)
    },
    ribbon(at,color){
      const torso=at('torso'),c=hex(color)
      for(const s of [-1,1]){
        line(torso,[[0,.79,-.236],[s*.09,.85,-.284],[s*.16,.81,-.268],[s*.09,.765,-.262],[0,.79,-.236]],[.01,.03,.034,.026,.01],c,.4,skin,14)
        const end=at(s<0?'sash':'trail',s*.02,.785,-.25)
        line(end,[[0,0,0],[s*.04,-.12,-.05],[s*.07,-.26,-.062]],[.014,.029,.019],c,.32,skin,8)
      }
      bead(torso,c,0,.79,-.256,.032,.03,.022)
    },
    bracelet(at){
      const fore=at('fore-1')
      for(let i=0;i<14;i++){
        const a=i*tau/14
        bead(fore,[0x7fe0d8,0xffb0a0,0xffe09a,0xc9a8ff][i%4],.108*Math.sin(a),-.102+.03*Math.cos(a),.035+.102*Math.cos(a),.0145,.0145,.0145,enamel)
      }
    },
    freckles(at){
      const head=at('head'),rnd=random(77)
      for(const s of [-1,1])for(let i=0;i<8;i++){
        const x=.235+.115*rnd(),y=-.028-.062*rnd()
        bead(head,0x8a4a38,s*x,y,.452*Math.sqrt(Math.max(0,1-(x/.49)**2))+.004,.006+.003*rnd(),.006,.004)
      }
    },
    // What somebody holds for a moment while they work.
    tome(at){volume(at)},
    cloud(at){
      const puff=at('puff',0,.52,.52)
      for(let i=0;i<9;i++){
        const a=i*2.4,r=.05+.034*i%.12
        bead(puff,0xfff6e6,r*1.7*Math.cos(a),.03*Math.sin(i*1.7)+.012*i,r*Math.sin(a),.03+.012*Math.sin(i*2.1),.026,.03,luminous)
      }
    },
    // A pocket watch, open in the paw. The hand has almost reached midnight.
    fob(at){
      const hand=held('toolB',at)
      bead(hand,gold,0,0,.02,.062,.018,.062,enamel)
      bead(hand,ivory,0,.014,.02,.052,.008,.052)
      line(hand,[[0,.024,.02],[-.006,.024,-.018]],[.005,.003],night,1,skin,2)
      line(hand,[[0,.024,.02],[.024,.024,.012]],[.005,.003],night,1,skin,2)
      for(let i=0;i<8;i++){const a=i*tau/8;bead(hand,0x8a4a3c,.041*Math.sin(a),.021,.02+.041*Math.cos(a),.004)}
      const lid=piece(hand,'post',gold,0,.055,-.052,.058,.008,.058,enamel);lid.rotation.x=1.25
      line(hand,[[0,.005,.08],[.03,-.05,.1],[.012,-.12,.06],[-.05,-.16,0]],[.005,.004,.004,.003],gold,1,enamel,9)
    },
    vial(at){flask(at)},
    rag(at){
      const hand=held('toolA',at)
      shape(hand,turned(5,12,(t,u)=>[new T.Vector3((.02+.075*t)*Math.sin(u)*(1+.2*Math.cos(3*u)),-.03*t+.018*Math.cos(4*u)*t,(.02+.062*t)*Math.cos(u)),rgb(0xfff2de).multiplyScalar(.75+.25*Math.cos(4*u+1))]))
    },
    ladle(at){
      const hand=held('toolA',at)
      line(hand,[[0,0,.02],[0,.13,.05]],[.008,.008],0xa9683c,1,skin,3)
      bead(hand,0xc98a52,0,.155,.056,.028,.036,.015)
    }
  }
  const held=(joint,at)=>part(at(joint,...palm),'grip',0,.1,.035)
  function flask(at){
    const hand=held('toolA',at)
    line(hand,[[0,-.03,.03],[0,.05,.03]],[.034,.029],0x8ff4e0,1,luminous,2)
    bead(hand,0x5cc9c0,0,-.036,.03,.035,.024,.035,luminous)
    line(hand,[[0,.05,.03],[0,.098,.03]],[.014,.014],0xd8f4ff,1,enamel,2)
    bead(hand,0xb98052,0,.11,.03,.018,.016,.018)
    bead(hand,0xffffff,-.016,.014,.058,.006,.019,.004,luminous)
  }
  function whistle(g,x,y,z,k){
    bead(g,gold,x,y,z,.022*k,.022*k,.018*k,enamel)
    line(g,[[x,y+.012*k,z],[x+.05*k,y+.013*k,z]],[.011*k,.009*k],gold,1,enamel,2)
    bead(g,night,x+.012*k,y+.022*k,z,.006*k,.003*k,.008*k)
    bead(g,0xfff0c8,x-.008*k,y+.008*k,z+.015*k,.004*k,.005*k,.003*k,luminous)
  }
  function volume(at){
    // The open book lies in the paw. One page turns over from right to left.
    const hand=held('toolB',at),page=at('page',0,.126,.055,'toolB')
    for(const s of [-1,1]){
      const cover=piece(hand,'cube',0x8a3550,s*.076,.004,.02,.148,.01,.2);cover.rotation.z=s*.16
      const leaves=piece(hand,'cube',ivory,s*.073,.018,.02,.132,.018,.184);leaves.rotation.z=s*.16
      for(let i=0;i<4;i++)piece(hand,'cube',i?0x8a7a92:0xd8806a,s*.073,.0285+.0002*i,-.036+i*.034,i?.09:.05,.0014,.007).rotation.z=s*.16
    }
    line(hand,[[0,-.002,-.078],[0,-.002,.12]],[.011,.011],gold,1,enamel,2)
    piece(page,'cube',0xfffaf0,.066,0,0,.13,.0025,.178)
  }
  const smoothEdge=t=>T.MathUtils.smoothstep(t,.8,1)

  // Sculpt an item once. The result is one shape for each joint, with the
  // finish of every corner in the place of its texture coordinates.
  return name=>{
    if(!items.has(name)){
      const [type,...options]=name.split('/'),scratch=new T.Group(),joints=new Map()
      make[type]((joint,x=0,y=0,z=0,on='')=>{
        if(!joints.has(joint))joints.set(joint,{joint,on:on||hangers[joint]||'',spot:[x,y,z],group:part(scratch,joint)})
        return joints.get(joint).group
      },...options)
      batchRig(scratch)
      scratch.updateMatrixWorld()
      items.set(name,[...joints.values()].map(({joint,on,spot,group})=>{
        const shapes=[]
        group.traverse(m=>{if(m.isMesh)shapes.push(finish(m))})
        return {joint,on,spot,geometry:mergeGeometries(shapes)}
      }))
    }
    return items.get(name)
  }
  function finish({geometry,material,matrixWorld}){
    const n=geometry.attributes.position.count,trim=new Float32Array(n*2)
    const metal=material===enamel?1:0,glow=material===luminous?1:0
    for(let i=0;i<n;i++){trim[2*i]=metal;trim[2*i+1]=glow}
    geometry.setAttribute('uv',new T.BufferAttribute(trim,2))
    return geometry.applyMatrix4(matrixWorld)
  }
}
// Joints of the kit itself, and what each of them hangs from.
// The middle of a closed paw, in the frame of the forearm. What it holds is
// kept upright and sits a little above and in front of that.
const palm=[0,-.121,.056]
const hangers={pin:'head',sash:'torso',trail:'torso',satchel:'torso',keys:'torso',loupe:'torso',puff:'torso',toolA:'fore-1',toolB:'fore1'}
