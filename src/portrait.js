import * as T from 'three'
import {joint,mesh,texture,sweep,rgb,random} from './art.js'
import {v} from './motion.js'
import {latitudes,profile,comb,velvet} from './groom.js'
import {surface,visage} from './visage.js'

const smooth=T.MathUtils.smoothstep
// A directional highlight breaks into long fine filaments on the swept hair.
// The coordinates run down each lock, so the sheen follows the curl as it moves.
function brushed(){
  const rnd=random(522)
  const map=texture(512,c=>{
    c.fillStyle='#cdb5b0';c.fillRect(0,0,512,512)
    // Group the filaments into wide sweeps, with a warm sheen at the bends.
    for(let i=0;i<28;i++){
      const x=i*18-16
      c.beginPath();c.moveTo(x,0);c.bezierCurveTo(x-23,160,x+21,354,x+12,512)
      c.lineWidth=5+12*rnd();c.strokeStyle=i%3?'#5925392b':'#fed99c39';c.stroke()
    }
    for(let j=0;j<1420;j++){
      const x=rnd()*512,y=rnd()*720-240
      const light=rnd()
      c.lineWidth=light>.97?.82:1+2*rnd()
      c.strokeStyle=light>.97?'#fffacaee':light>.42?'#fff8d18a':'#1d071448'
      c.beginPath();c.moveTo(x,y)
      c.bezierCurveTo(x+7,y+63,x-8,y+110,x+5,y+218*rnd()+120);c.stroke()
    }
  })
  map.wrapS=T.RepeatWrapping;map.anisotropy=4
  return new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.0015,vertexColors:true,roughness:.57})
}
// Tapered locks with combed, multi-tone streaks following their full length.
function lock(g,path,radii,aspect,root,mid,tip,seed,count,material=velvet){
  const points=path.map(p=>v(...p)),rnd=random(seed)
  const spine=new T.CatmullRomCurve3(points)
  const sides=material===velvet?12:count>400?21:17,steps=4*(path.length-1)+2
  const geometry=sweep(points,radii,aspect,sides,steps,(t,a)=>{
    const sheen=.78+.14*Math.sin(a*7+4*t+seed)+.17*Math.cos(4*a-t)+.075*Math.sin(11*a+t)
    return rgb(root).lerp(rgb(mid),smooth(t,0,.57)).lerp(rgb(tip),smooth(t,.62,1)).multiplyScalar(sheen)
  })
  const part=mesh(g,geometry,material)
  const tangents=Array.from({length:32},(_,j)=>spine.getTangent(j/31))
  comb(part,count,seed,(d,p,t)=>{
    d.copy(tangents[Math.round(t*31)])
    return (.022+.042*rnd())*(1-.61*t)
  })
  if(material!==velvet){
    // Duplicate only the first column of the curl at u=1. Its normals
    // stay continuous and the other 95% of the surface remains indexed.
    const n=sides*(steps+1)
    for(const [name,attribute] of Object.entries(geometry.attributes)){
      const size=attribute.itemSize
      const copy=new Float32Array((n+steps+1)*size)
      copy.set(attribute.array)
      for(let i=0;i<=steps;i++){
        const start=i*sides*size
        copy.set(attribute.array.subarray(start,start+size),(n+i)*size)
        if(name==='uv')copy[(n+i)*size]=1
      }
      geometry.setAttribute(name,new T.Float32BufferAttribute(copy,size))
    }
    const index=geometry.index.array
    for(let i=0;i<steps;i++){
      const k=6*((i+1)*sides-1)
      index[k+1]=index[k+3]=n+i
      index[k+4]=n+i+1
    }
  }
}
// Every bunch of hair turns about its own roots and has its own weight. The
// reach points from the roots to where the bunch ends, for the wind to pull.
function hair(head){
  const bunches=[]
  function bunch(x,y,z,reach,feel){
    const root=joint(head,x,y,z)
    bunches.push({root,reach:v(...reach),...feel})
    return joint(root,-x,-y,-z)
  }
  const sides=[-1,1].map(s=>bunch(s*.17,.27,-.1,[s*.2,-.13,-.06],{rate:s<0?17:15,drag:.34,most:.055}))
  const back=bunch(0,.27,-.2,[.02,-.2,-.13],{rate:13,drag:.36,most:.06})
  const nape=bunch(0,.12,-.31,[0,-.13,-.05],{rate:18,drag:.3,most:.05})
  const fringe=bunch(-.29,.16,.15,[.34,.1,.12],{rate:16,drag:.3,most:.05})
  const crown=bunch(-.2,.26,-.04,[.34,.14,-.08],{rate:14,drag:.34,most:.055})
  const quiff=bunch(-.13,.29,.13,[.26,.2,.03],{rate:11.5,drag:.24,most:.085})
  // Back and sides curve around the skull, then kick up past the ears.
  const rnd=random(448),silk=brushed()
  for(const s of [-1,1]){
    const locks=sides[s<0?0:1]
    for(let j=0;j<7;j++){
      const h=.036*j,x=.292-.011*j,r=.076+.032*rnd()
      lock(locks,[[s*.031,.31-h*.47,-.114],[s*x*.49,.303-h,-.247],
        [s*x,.227-h,-.251],[s*(x+.086),.182-h+rnd()*.051,-.175],[s*(x+.115+.033*rnd()),.245-h+.034*rnd(),-.131]],
        [.043,r,.073,.048,.001],.69,0x281b2e,0x603847,0x9e6356,48+j,240,silk)
    }
    for(let i=0;i<4;i++){
      const y=.118+i*.041
      lock(locks,[[s*.165,y+.06,.164],[s*.282,y-.014,.179],
        [s*.355,y-.077,.111],[s*(.388+.044*rnd()),y-.093,.051],[s*(.411+.045*rnd()),y-.049+.04*rnd(),-.062]],
        [.08,.066,.05,.027,.001],.67,0x26172a,0x663948,0x935340,66+i,333,silk)
    }
  }
  // Part the back at the same angle as the quiff. Vary each lock's sweep,
  // fall and length so the view behind Nyx reads as loose bunches of fur.
  const curls=[[-.221,-.113,.071,.048],[-.173,-.138,.131,.065],
    [-.124,-.123,.025,.09],[-.069,.144,.115,.095],[-.023,.207,.054,.085],
    [.087,.193,.137,.091],[.136,.177,.116,.062]]
  const depth=x=>-.355*Math.sqrt(Math.max(.08,1-(x/.431)**2))
  for(const [j,[x,b,y,r]] of curls.entries()){
    const end=x+b,tip=x+1.09*b
    lock(back,[[x-.051,.32,-.101],[x-.37*b,.26,-.226],[x,.14+.36*y,depth(x)+.054],
      [x+.63*b,y,depth(x+.63*b)+.015],[end,y+.044,depth(end)],[tip,y+.083,depth(tip)-.006]],
      [.034,.076,r,r*.74,.027,.001],.74,0x26182a,0x643542,0x985343,93+j,261,silk)
  }
  for(let j=0;j<8;j++){
    const x=-.207+j*.057,b=(x<-.101?-1:1)*(.056+rnd()*.09)
    const h=.053*Math.sin(2.53*j)-.004
    lock(nape,[[x-.019,.139,depth(x)+.046],[x,.059,depth(x)-.009],
      [x+.51*b,h,depth(x+.51*b)-.016],[x+.83*b,h-.014+rnd()*.078,depth(x+.83*b)-.021],
      [x+b,h+.067,depth(x+b)-.018]],
    [.033,.055,.046,.015,.0004],.56,0x302037,0x553140,0x945551,443+j,114,silk)
  }
  // An off-centre part, a loose falling fringe, then the swept-up quiff.
  const waves=[
    [[-.294,.114,.132],[-.222,.267,.21],[-.06,.24,.276],[.11,.321,.204],[.275,.24,.153],[.369,.266,.077]],
    [[-.347,.127,.114],[-.265,.228,.224],[-.142,.201,.286],[.012,.309,.277],[.211,.31,.222],[.314,.376,.164]],
    [[-.412,.15,.09],[-.29,.164,.212],[-.207,.172,.267],[-.105,.269,.318],[.069,.281,.294],[.196,.425,.177]],
    [[-.363,.253,.074],[-.262,.271,.14],[-.11,.331,.245],[.065,.356,.231],[.228,.398,.128],[.314,.467,.029]],
    [[-.326,.233,-.034],[-.24,.32,.046],[-.085,.364,.089],[.082,.423,.046],[.212,.378,-.054],[.274,.451,-.117]],
    [[-.385,.308,-.072],[-.261,.28,-.064],[-.173,.348,-.078],[-.022,.414,-.111],[.143,.341,-.15],[.24,.394,-.238]],
    [[-.34,.24,-.167],[-.233,.255,-.198],[-.145,.31,-.203],[-.045,.35,-.211],[.118,.289,-.214],[.249,.32,-.277]]
  ]
  // A deep trough separates the central wave from the curl over the part.
  // The tips turn back on themselves, leaving little slivers of sky through
  // the crest when seen from the side.
  lock(quiff,[[-.248,.221,.172],[-.145,.329,.252],[-.043,.297,.313],
    [.073,.375,.294],[.151,.423,.239],[.217,.398,.212],[.238,.337,.19],[.21,.314,.192]],
    [.016,.062,.057,.08,.071,.043,.019,.0004],.76,0x512c38,0x96504a,0xe49a66,254,493,silk)
  lock(quiff,[[-.247,.267,.142],[-.146,.406,.154],[-.027,.383,.197],
    [.123,.48,.106],[.204,.464,.056],[.265,.513,-.007],[.241,.566,-.042]],
    [.013,.074,.085,.071,.051,.017,.0004],.77,0x351f32,0x78383b,0xe78e66,258,491,silk)
  lock(quiff,[[-.211,.343,-.043],[-.073,.379,.024],[.015,.461,.013],
    [-.027,.531,.009],[-.083,.54,.047],[-.122,.497,.075]],
    [.016,.061,.054,.026,.009,.0004],.73,0x3d1f31,0x864840,0xf7a966,262,382,silk)
  lock(quiff,[[-.051,.259,.288],[-.147,.29,.283],[-.253,.22,.234],
    [-.307,.137,.211],[-.363,.126,.169],[-.404,.163,.124]],
    [.018,.038,.048,.026,.013,.0004],.71,0x3e2233,0x78383b,0xc18064,279,269,silk)
  waves.forEach((path,i)=>{
    const locks=i<3?fringe:crown
    const r=i===2?.055:.087
    lock(locks,path,[.002,r*.73,r,r*.88,r*.62,.001],.75,0x442431,i%2?0x6c3b40:0x854b45,0xcb8159,32+i,520,silk)
    // Fine flyaways rise off the main wave and catch the rim light.
    for(let j=0;j<3;j++){
      const offset=path.map(([x,y,z],k)=>v(x+.024*rnd(),y+r*(.36+.52*rnd())*Math.sin(k*.62)+.007,z+.036*rnd()))
      const w=.0009+.0017*rnd()
      mesh(locks,sweep(offset,[.0003,w,w*.7,w*.6,w*.46,.0001],.64,5,24,
        t=>rgb(0x512934).lerp(rgb(0xb97451),t)),velvet)
    }
  })
  return bunches
}
function makeEar(head,s){
  const ear=joint(head,s*.238,.167,-.054)
  ear.rotation.y=s*.19
  const form=[[0,.026,.093,.058],[.16,.031,.161,.091],[.37,.052,.177,.086],[.72,.117,.096,.053],[.92,.17,.034,.019],[1,.193,.002,.002]]
  const shell=latitudes(38,48,(t,a)=>{
    const [cx,w,depth]=profile(form,t),u=Math.sin(a),front=Math.cos(a)
    const hollow=front>0?(1-smooth(Math.abs(u),.44,.79))*smooth(t,.03,.32)*(1-smooth(t,.71,.94)):0
    const col=rgb(0x20182e).lerp(rgb(0x544059),smooth(Math.abs(u),.7,1)*.64)
      .lerp(rgb(0x733975).lerp(rgb(0x342039),t),hollow)
    return [v(s*cx+u*w,.515*t,depth*front-.061*hollow-.074*t*t),col]
  })
  comb(mesh(ear,shell,velvet),5100,483,(d,p)=>{
    d.set(s*(.17+.63*p.y),1,-.18);return .036
  })
  // A curl of longer copper-lilac fibres follows each pinna around the rim.
  for(const side of [-1,1]){
    const path=[]
    for(let i=0;i<8;i++){
      const t=.215+.094*i,[cx,w,depth]=profile(form,t)
      path.push(v(s*cx+side*.883*w,.515*t,.469*depth-.074*t*t))
    }
    mesh(ear,sweep(path,[.001,.008,.006,.003,.0001],.78,7,23,
      t=>rgb(0x693968).lerp(rgb(0xbc779a),t)),velvet)
  }
  const rnd=random(922)
  for(let j=0;j<10;j++){
    const x=(j/9-.5)*.184,y=.229+.074*rnd()-.094*Math.abs(x/.1)
    lock(ear,[[s*.023,.015,.044],[s*(.029+x*.52),.104,.079],
      [s*(.058+x*.84),.157,.081],[s*(.079+x),y,.062]],
      [.018,.044,.026,.001],.49,0x58305c,0x834c87,0xbf88bc,314+j,280)
  }
  return ear
}
export function portrait(body){
  const head=joint(body,0,1.661,.045)
  head.name='Nyx head'
  const expression=visage(head,(brow,s)=>{
    const path=[.071,.131,.196,.245,.3].map((x,i)=>{
      const y=[.091,.114,.127,.116,.088][i]
      return [s*x,y,surface(x,y)+.009]
    })
    lock(brow,path,[.009,.024,.023,.016,.001],.74,0x211527,0x1d1323,0x392533,300,299)
  })
  const ears=[],ruffs=[]
  for(const s of [-1,1]){
    ears.push(makeEar(head,s))
    // Blend short charcoal tufts into the pale cheek fringe. The whole ruff
    // hangs from the jaw, so it bounces with a step and streams in a sprint.
    const root=joint(head,s*.3,-.13,.09),ruff=joint(root,-s*.3,.13,-.09),rnd=random(781)
    ruffs.push({root,reach:v(s*.12,-.03,-.12),rate:s<0?19:17,drag:.3,most:.04})
    for(let i=0;i<15;i++){
      const h=i*.011,c=i<8,x=.397+.026*rnd()+.051*Math.sin(i*.34)
      lock(ruff,[[s*.21,-.169+h,.1],[s*.326,-.142+h,.105],
        [s*.377,-.125+h,.077],[s*x,-.134+h+.044*rnd()+.057*Math.sin(i*.29),-.028]],
        [.042,.041,.029,.0003],.74,c?0xb79896:0x4a3a51,c?0xc7a7a6:0x53475e,c?0xffd9c9:0x87738f,630+i,210)
    }
  }
  return {head,ears,locks:[...hair(head),...ruffs],expression}
}
