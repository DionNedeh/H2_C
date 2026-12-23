import {rgb} from './art.js'
import {MathUtils} from 'three'
import {chance} from './resident-motion.js'

// Who everyone is. A species shares one sculpture, so what sets two of them
// apart is written here: the colour and markings of a coat, the weave of a
// waistcoat and whatever they carry about for their work.
const {smoothstep:smooth,clamp}=MathUtils

// Guard hair and undercoat. The first of each species is the one it came with.
const coats={
  cat:{ash:null,ginger:[0x96441f,0xdc8a4b],cream:[0xa98474,0xe8d0bb],ink:[0x1b1a2b,0x403d5c],blue:[0x38465f,0x7f92b2]},
  rabbit:{cream:null,chestnut:[0x744028,0xb9764a],silver:[0x68657a,0xb3b0c3],snow:[0xc2aaa4,0xf6e9e0],cocoa:[0x4b2f2f,0x8b5d4d]},
  mouse:{rose:null,field:[0x694629,0xb28655],silver:[0x5a586e,0xa8a5bd],snow:[0xb1989a,0xeedfd8],cocoa:[0x4a3230,0x8f6654]},
  owl:{tawny:null,snowy:[0x8c8699,0xdcd5de],barn:[0x90642f,0xe0b170],dusk:[0x46314c,0x8a6787]},
  otter:{russet:null,river:[0x3f2a2a,0x815947],sand:[0x966439,0xd9a767],slate:[0x3e445b,0x7e88a4]},
  moth:{lilac:null,rose:[0x8b3d6c,0xdf98ba],sage:[0x3c675e,0x9ccdb7],honey:[0x8d6130,0xe4bb7a],dusk:[0x3d488a,0x9daaea]}
}

const person=(coat,marks,weave,thread,...kit)=>({coat,marks,weave,thread,kit})
// Weaves: 0 the scrolled brocade alone, 1 pinstripe, 2 argyle, 3 stars,
// 4 gingham, 5 scales, 6 leaves, 7 ticks and dashes.
const people={
  // Vesper
  Pip:person('russet','bib',5,0x2c7f86,'scarf/d9722e/ffd9a0','oilcan','wicks','badge/fish','patch/c3394f'),
  Cato:person('ash','socks',1,0x2f4aa0,'epaulettes','whistle','medals','bell'),
  Nell:person('lilac','',3,0x57b7cf,'lace/ffe9f2','shells','pearls'),
  Orla:person('tawny','',2,0xb8434e,'lace/fff0d6','keys','pocket/spoon'),
  Bram:person('sand','mask',4,0x3b6f8c,'scarf/3b6f8c/ffe3b5','satchel/8a4b34','freckles'),
  Clover:person('rose','blaze',6,0x4c9a68,'lace/fff4e6','pocket/spoon','strings/fff0dc'),
  Mallow:person('snow','',4,0xe58aa5,'scarf/f2b7c6/fff3ea','pocket/tea','strings/fff0dc'),
  Dew:person('silver','socks',3,0x6fb7d8,'pearls','pocket/tea','specs','strings/fff0dc'),
  Bay:person('river','bib',5,0xe39e4f,'pocket/tools','scarf/e39e4f/5c2f2a','oilcan'),
  Tansy:person('sand','freckled',3,0xb78be0,'wicks','badge/moth','bracelet'),
  Maris:person('slate','mask',5,0x5fc3cf,'badge/fish','scarf/2f6c8f/d9f4ef','pocket/tools'),
  Pipkin:person('cream','blaze',4,0xe07a4f,'pocket/pin','strings/fff0dc','freckles'),
  Biscuit:person('chestnut','socks',1,0xe0a24a,'pocket/spoon','strings/ffe3b0','scarf/e0a24a/fff1d2'),
  Bun:person('snow','patch',3,0xd86a8c,'pocket/pin','strings/fff0dc','badge/bun'),
  Aster:person('ink','socks',7,0x78a8e0,'pencil','pocket/tools','badge/gear'),
  Felix:person('ginger','bib',2,0x2f7f86,'loupe','tape','bell'),
  Topaz:person('cream','points',1,0xd9a441,'medals','pocket/tools','scarf/27426b/ffcf7a'),
  Rue:person('sage','',6,0x4f9a7c,'vials','sprig','lace/eafff2'),
  Vivi:person('dusk','',3,0xa98be8,'vials','pearls','specs'),
  Iris:person('rose','',6,0x5a6fd0,'vials','sprig','pencil'),
  Wren:person('barn','',6,0x8a5a34,'satchel/7a3b3a','pencil','ribbon/c94a57'),
  Folio:person('dusk','',7,0x8fb4e8,'medals','book','pencil'),
  Plume:person('snowy','',2,0x8d62c8,'lace/f4ecff','book','ribbon/8d62c8'),
  Fig:person('field','bib',4,0xd9803f,'scarf/d9803f/ffe9c0','satchel/6a3e2e','freckles'),
  Tick:person('silver','blaze',7,0x4f8fa8,'tape','satchel/3d4e6c','badge/gear'),
  Linn:person('snow','',6,0xd884a8,'lace/ffe6ee','sprig','bracelet'),
  Reed:person('ginger','blaze',5,0x3f8f8a,'scarf/2f6f66/f2dca2','satchel/8a5a34','bell'),
  Quill:person('cocoa','socks',2,0x7a5ab8,'specs','book','pencil'),
  Peony:person('barn','',3,0xd8607f,'lace/ffe6ea','pearls','ribbon/d8607f'),
  Dandy:person('ginger','socks',1,0xc23b52,'medals','bell'),
  Skiff:person('sand','bib',5,0x2e8b91,'scarf/2f6c8f/f0f6e2','badge/fish'),
  Mimi:person('rose','',3,0xf0a4c8,'pearls'),
  Kit:person('cream','points',2,0x3f7fb4,'satchel/8a4b34','scarf/3f7fb4/ffe0a0'),
  Flora:person('sage','',6,0x6fb06a,'sprig','lace/f3ffe6'),
  Dusty:person('honey','',7,0xb0743c,'satchel/6d4a34'),
  // Brasswick
  Roux:person('chestnut','blaze',1,0xe0b04f,'epaulettes','whistle','medals'),
  Cricket:person('ink','blaze',6,0x5fb07c,'scarf/3f7a5c/f2dfa0','pocket/tea','bell'),
  Fenwick:person('river','',7,0xd08a3e,'keys','pocket/tools','specs'),
  Peri:person('field','',3,0xe2b04a,'loupe','satchel/7a4630','badge/gear'),
  Micael:person('ginger','points',7,0xd9a441,'pocket/tools','loupe'),
  Soot:person('dusk','',5,0xe07a3a,'scarf/5a2d3c/ff9a52'),
  Fenn:person('blue','socks',7,0xe0a45a,'loupe','pocket/tools','badge/gear'),
  Barley:person('cocoa','blaze',4,0xf0b04a,'pocket/pin','strings/ffe3b0','freckles'),
  Fable:person('snowy','',6,0xc9563f,'book','pencil','ribbon/c9563f'),
  Saffron:person('sand','mask',1,0xe8893a,'wicks','oilcan','badge/moth'),
  Sorrel:person('cocoa','blaze',5,0xb4553c,'pocket/tea','strings/ffe3b0','pearls'),
  Calico:person('honey','',2,0xd8705a,'vials','sprig','tape'),
  Midge:person('silver','patch',7,0xd9893c,'pocket/tools','scarf/b3542f/ffd79a','badge/gear'),
  Malloway:person('cocoa','',4,0xe0673f,'pocket/spoon','lace/fff0d8','freckles'),
  Tuck:person('chestnut','socks',3,0xe4a648,'satchel/5b3a5e','book','freckles'),
  Watt:person('ink','points',7,0x9f7fe0,'pencil','satchel/3a4668','badge/gear'),
  Tilly:person('snowy','',4,0xd98a6a,'pearls','lace/fff4ea','keys'),
  Wisp:person('silver','',6,0xe79ab8,'oilcan','scarf/a8c7d8/ffffff'),
  // Pearlveil
  Mira:person('rose','',5,0x7fd8d8,'pearls','shells','lace/eafcff'),
  Coralie:person('snow','',5,0xff8d7a,'shells','scarf/ff9c86/fff3ea','bracelet'),
  Kelp:person('river','bib',1,0x4fb2a4,'medals','badge/fish','scarf/1f6a72/f4e7c0'),
  Vellum:person('cream','points',2,0x8c7fd8,'specs','book','bell'),
  Beryl:person('slate','bib',5,0x5fd0bd,'shells','satchel/2f5a6c'),
  Tippet:person('honey','',3,0xf0a0b8,'ribbon/f0a0b8','pearls'),
  Tern:person('dusk','',5,0x7fd0e8,'book','shells','pencil'),
  Kelpie:person('sand','mask',5,0x3fa0b4,'wicks','badge/fish','scarf/ff8d72/fff0e0'),
  Minnow:person('silver','',3,0x8fe0e0,'pocket/tea','pearls','strings/eafcff'),
  Cym:person('sage','',5,0x4f8fd8,'vials','shells','specs'),
  Skip:person('blue','bib',1,0x5fc0d0,'loupe','bell','badge/shell'),
  Posy:person('cream','freckled',3,0xf08aa0,'pocket/pin','strings/eafcff','sprig'),
  Dimple:person('silver','blaze',5,0x5f8fe0,'satchel/3f6a88','freckles','pencil'),
  Floe:person('blue','socks',5,0x8fe4f0,'scarf/8fd8e8/ffffff','badge/shell'),
  Chalk:person('snowy','',1,0x9fb0d8,'specs','medals','satchel/6a6f94'),
  Brine:person('silver','',5,0x4f90b8,'satchel/2f5a7c','shells','scarf/2f5a7c/e6fbff'),
  Fawn:person('chestnut','spots',3,0xf0c08a,'bracelet','lace/fff4e8','freckles'),
  Mica:person('snow','',3,0xb0a0f0,'pearls','ribbon/b0a0f0','bracelet')
}
// Those who meet Nyx in the street and have a job of their own.
const posts={Pip:'lamplighter',Cato:'conductor',Roux:'conductor',Nell:'nursery',Mira:'nursery',Orla:'inn',Midge:'clockworks',Quill:'library',Tuck:'library',Vellum:'library',Skiff:'lamplighter',Kelp:'lamplighter'}
// What the tricks of a trade need to have at hand.
const props={conductor:['whistle','fob'],clockworks:['fob'],bakery:['cloud'],library:['tome'],inn:['rag'],apothecary:['vial']}
export const jobOf=(name,role)=>role||posts[name]||''
export function outfit(name,kind,role,seed){
  const who=persona(name,kind,seed),kit=[...who.kit]
  const has=item=>kit.some(k=>k.split('/')[0]===item)
  for(const item of props[role]??(kind==='cat'?['fob']:[])){
    if(item==='tome'&&has('book')||item==='vial'&&has('vials')||has(item))continue
    kit.push(item)
  }
  return {...who,kit}
}
const spare=['scarf/8d4a78/ffe0b8','satchel/7a4a3a','medals','pearls','sprig','keys','specs','pencil','bracelet','freckles']
const threads=[0x4f8fa8,0xd9803f,0x8d62c8,0x4c9a68,0xd8607f]

// Anybody without a name of their own still gets a coat and a couple of things.
export function persona(name,kind,seed=0){
  if(people[name])return people[name]
  const pick=(list,n)=>list[Math.floor(list.length*chance(seed+kind.length*3.1,n))]
  const names=Object.keys(coats[kind]),first=pick(spare,3)
  return {
    coat:seed?pick(names,1):names[0],marks:seed?pick(['','socks','blaze',''],2):'',weave:Math.floor(7*chance(seed,5)),thread:pick(threads,6),
    kit:[first,pick(spare.filter(k=>k!==first),4)]
  }
}
export const everybody=Object.keys(people)
export const everyKit=[...new Set([...Object.values(people).flatMap(p=>p.kit),...spare])]

// A coat is always some mixture of the undercoat and the cream of its muzzle,
// lighter in one place and darker in another. Take a colour apart into those
// two, put it back together with the new pair and leave alone whatever does
// not fit, such as a blush, an inner ear or the ribbon of a hat.
export function dyeing(kind,coat,[root,fur,cream]){
  const to=coats[kind]?.[coat]
  if(!to)return null
  // The roots have a tint of their own, so take whichever pair of neighbours
  // is the closer match: roots and undercoat, or undercoat and cream.
  const pairs=[pairing(rgb(fur),rgb(cream),rgb(to[1]),rgb(cream)),pairing(rgb(root),rgb(fur),rgb(to[0]),rgb(to[1]))]
  return color=>{
    const size=Math.max(1e-6,color.r**2+color.g**2+color.b**2)
    let best=null,stray=Infinity
    for(const pair of pairs){
      const off=pair(color)
      if(off<stray){stray=off;best=pair}
    }
    // Pink shows through wherever fur is thin: cheeks and the insides of ears.
    const g=Math.max(1e-5,color.g),rosy=smooth(color.r/g,1.9,2.6)*smooth(color.b/g,.85,1)*(1-smooth(color.b/Math.max(1e-5,color.r),.5,.66))
    const fit=(1-smooth(Math.sqrt(stray/size),.16,.46))*(1-rosy)
    if(fit<=0)return color
    best(color)
    color.r=Math.max(0,color.r+(mix.r-color.r)*fit)
    color.g=Math.max(0,color.g+(mix.g-color.g)*fit)
    color.b=Math.max(0,color.b+(mix.b-color.b)*fit)
    return color
  }
}
const mix={r:0,g:0,b:0}
// How much of each of two colours is in a third. Leaves the same recipe made
// with the new pair in `mix`, and answers with the square of what is left over.
function pairing(a,b,to,and){
  const aa=dot(a,a),bb=dot(b,b),ab=dot(a,b),det=Math.max(1e-7,aa*bb-ab*ab)
  return c=>{
    const ca=dot(c,a),cb=dot(c,b)
    let p=(ca*bb-cb*ab)/det,q=(cb*aa-ca*ab)/det
    if(p<0){p=0;q=Math.max(0,cb/bb)}else if(q<0){q=0;p=Math.max(0,ca/aa)}
    const x=c.r-p*a.r-q*b.r,y=c.g-p*a.g-q*b.g,z=c.b-p*a.b-q*b.b
    mix.r=p*to.r+q*and.r+.3*x;mix.g=p*to.g+q*and.g+.3*y;mix.b=p*to.b+q*and.b+.3*z
    return x*x+y*y+z*z
  }
}
const dot=(a,b)=>a.r*b.r+a.g*b.g+a.b*b.b

// Markings lie on the finished coat. `joint` says which part of the body the
// point (x,y,z) belongs to. The answer is how far to go towards cream (above
// zero) or towards the dark of the roots (below it).
const bump=(x,w)=>Math.exp(-((x/w)**2))
export const marking={
  blaze:(joint,x,y,z)=>joint==='head'&&z>.1?.86*bump(x,.036+.05*Math.max(0,.3-y)*.6)*smooth(y,-.07,.03)*(1-smooth(y,.22,.31)):0,
  socks:(joint,x,y)=>joint.startsWith('shoe')?.8*(1-smooth(y,.02,.1)):joint.startsWith('fore')?.72*(1-smooth(y,-.13,-.06)):joint==='tail'?0:0,
  points:(joint,x,y,z)=>joint==='head'?-.72*bump(Math.hypot(x*.9,(y+.09)*1.1),.13)*smooth(z,.2,.36):/^(shoe|fore)/.test(joint)?-.66:/^ear/.test(joint)?-.6*smooth(y,.05,.24):joint==='tail'?-.7*smooth(-z,.1,.5):0,
  mask:(joint,x,y,z)=>joint==='head'&&z>.12?-.72*bump(y-.03-.05*Math.abs(x),.086)*smooth(Math.abs(x),.06,.14)*(1-smooth(Math.abs(x),.33,.43))+.4*bump(y-.165,.03)*bump(Math.abs(x)-.18,.1):0,
  bib:(joint,x,y,z)=>joint==='head'?.62*bump(Math.hypot(x*.75,y+.2),.17)*smooth(z,.12,.3):0,
  patch:(joint,x,y,z)=>joint==='head'?-.78*bump(Math.hypot(x-.2,y-.06),.17)*smooth(z,.04,.2):joint==='ear1'?-.7:0,
  freckled:(joint,x,y,z)=>joint==='head'&&z>.1?-.55*Math.max(0,Math.sin(x*71+3*Math.sin(y*37))*Math.sin(y*83+2*Math.sin(x*29))-.45)*1.8*bump(y+.02,.16):0,
  spots:(joint,x,y,z)=>joint==='head'?.8*smooth(Math.sin(x*31+1.2)*Math.sin(y*34+x*9),.48,.8)*smooth(y,.02,.14)*(1-smooth(z,.34,.46)):0
}
export const clampMark=x=>clamp(x,-1,1)
