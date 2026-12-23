import {Vector3} from 'three'
import {recipes as r} from './fx.js'
import {trailOf,shed} from './trails.js'
import {groundNormal} from './footwork.js'
import {elevation,waterLevel} from './land.js'
import {brass,pearl,cityOf} from './isles.js'
import {rankAt} from './progress.js'
import {rgb} from './art.js'
import {tau} from './motion.js'

// A small, different ceremony for each thing Nyx can earn. All of them are
// noticed from the state alone, so none can be missed or played twice, and
// every spark knows its own moment from the start.
const [gold,cream,aqua,foam,rose,lilac,coral,honey,mint,snow]=
  [0xffc65e,0xfff1cd,0x7ef0ff,0xe6fcff,0xff9fd4,0xcf9bff,0xff9a80,0xffa94a,0x9dffd8,0xf4f0ff].map(c=>rgb(c))

// Little constellations, one unit across, as stars and the lines that join
// them in the order in which they are drawn.
export const figures=[
  {name:'fox',stars:[[0,-.72],[-.62,-.02],[-.82,.86],[-.3,.42],[.3,.42],[.82,.86],[.62,-.02]],links:[[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,0]]},
  {name:'crescent',stars:[[.34,.86],[-.28,.72],[-.66,.24],[-.66,-.3],[-.24,-.76],[.38,-.84],[-.02,-.38],[-.04,.36]],links:[[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,7],[7,0]]},
  {name:'koi',stars:[[.95,.02],[.42,.34],[-.24,.26],[-.58,.02],[-.98,.44],[-.92,-.4],[-.2,-.24],[.44,-.28]],links:[[0,1],[1,2],[2,3],[3,4],[4,5],[5,3],[3,6],[6,7],[7,0]]},
  {name:'lantern',stars:[[0,.98],[-.4,.52],[.4,.52],[.58,-.24],[.3,-.72],[-.3,-.72],[-.58,-.24]],links:[[0,1],[0,2],[1,2],[2,3],[3,4],[4,5],[5,6],[6,1]]},
  {name:'key',stars:[[-.98,.02],[-.62,.4],[-.26,.02],[-.62,-.36],[.86,.02],[.86,-.42],[.46,.02],[.46,-.3]],links:[[0,1],[1,2],[2,3],[3,0],[2,6],[6,7],[6,4],[4,5]]},
  {name:'swallow',stars:[[.9,.52],[.22,.1],[.04,.94],[-.26,-.02],[-.98,.1],[-.5,-.4],[-.78,-.82]],links:[[0,1],[1,2],[2,3],[3,4],[3,5],[5,6],[5,1]]}
]

export function signatures(pool){
  const {plain,put,rand}=pool,at=new Vector3(),right=new Vector3(),n=new Vector3()
  const spread=k=>(rand()-.5)*2*k
  let ready=false,turn=0,busy=0
  // Where the ground lies beneath her, indoors or out.
  const floorOf=s=>s.room?0:s.quest?.trip?s.p.y:Math.max(elevation(s.p.x,s.p.z),waterLevel(s.p.x,s.p.z))
  function face(eye){
    if(eye)right.setFromMatrixColumn(eye.matrixWorld,0).setY(0)
    if(!eye||right.lengthSq()<.01)right.set(-1,0,0)
    return right.normalize()
  }
  // Light that reaches the paving around her and dies away again.
  function pooled(s,from,to,scale=1,strength=1,delay=0){
    const y=floorOf(s)
    if(s.room)n.set(0,1,0);else groundNormal(s.p.x,s.p.z,n)
    const b=plain(from,to);b.scale=scale;b.strength=strength;b.delay=delay
    put(r.pool,s.p.x,y+.06,s.p.z,n.x,n.y,n.z)
  }
  function rosette(s,from,to,scale=1,delay=0,strength=1){
    const y=floorOf(s)
    if(s.room)n.set(0,1,0);else groundNormal(s.p.x,s.p.z,n)
    const b=plain(from,to);b.scale=scale;b.delay=delay;b.strength=strength;b.angle=0
    put(r.compass,s.p.x,y+.07,s.p.z,n.x,n.y,n.z)
  }
  // The stars appear one after another and each line runs to the next. The
  // figure stays with her for as long as it is lit.
  function constellation(figure,eye,{height=2.86,size=.78,from=cream,to=gold,delay=0,slow=1}={}){
    const {stars,links}=figure,x=face(eye),lean=.12
    const step=.085*slow
    stars.forEach(([a,b],i)=>{
      const brush=plain(from,to)
      brush.tether=1;brush.delay=delay+i*step;brush.slow=slow;brush.scale=(i%3?.86:1.25)*(.6+.55*size)
      put(r.node,x.x*a*size,height+b*size,x.z*a*size+lean*b*size)
    })
    links.forEach(([i,j],k)=>{
      const [a,b]=stars[i],[c,d]=stars[j],brush=plain(from,to)
      brush.tether=1;brush.delay=delay+.12+k*step;brush.slow=slow
      put(r.thread,x.x*a*size,height+b*size,x.z*a*size+lean*b*size,x.x*(c-a)*size,(d-b)*size,x.z*(c-a)*size+lean*(d-b)*size)
    })
    const brush=plain(to,from)
    for(let i=0;i<10;i++){
      brush.tether=1;brush.delay=delay+.5+rand()*1.1
      put(r.mote,spread(size)*x.x,height+spread(size),spread(size)*x.z,spread(.2),.2,spread(.2))
    }
  }
  // Two strings of pearls climbing about her.
  function helix(s,a,b,{count=22,radius=.72,rise=.105,delay=0,kind=r.pearl,turns=.52}={}){
    const y=floorOf(s)-s.p.y
    for(const side of [0,1])for(let i=0;i<count;i++){
      const w=i*turns+side*Math.PI,wide=radius*(1-.35*i/count),brush=plain(side?a:b,side?b:a)
      brush.tether=1;brush.delay=delay+i*.034
      brush.scale=1.1+.35*(i%3===0)
      put(i%4===2?r.glint:kind,wide*Math.sin(w),y+.12+i*rise,wide*Math.cos(w))
    }
  }
  function fountain(s,kinds,colors,count,{height=1,out=1.3,lift=2.4,delay=0,over=.25,scale=1}={}){
    const {x,y,z}=s.p
    for(let i=0;i<count;i++){
      const a=(i+rand())*tau/count*3,h=.45+.65*rand(),c=colors[i%colors.length],b=plain(c,colors[(i+1)%colors.length])
      b.floor=floorOf(s);b.delay=delay+over*rand();b.scale=scale
      put(kinds[i%kinds.length],x+.18*Math.sin(a),y+height+.2*rand(),z+.18*Math.cos(a),out*h*Math.sin(a),lift*(.5+.6*rand()),out*h*Math.cos(a))
    }
  }

  const play={
    star(s,eye,delay=0){
      pooled(s,gold,honey,1,1,delay);constellation(figures[turn++%figures.length],eye,{delay})
      fountain(s,[r.glint,r.mote],[gold,cream],8,{height:1.5,out:.9,lift:1.5,delay})
    },
    light(s,eye,delay=0){
      const city=cityOf(s.last),b=city===brass?honey:city===pearl?aqua:lilac
      pooled(s,b,aqua,1.1,.9,delay);rosette(s,cream,b,.9,delay);helix(s,b,cream,{delay})
    },
    level(s,eye,delay=0){
      // The new trail shows itself all at once in a wheel around her.
      const look=trailOf(s),y=floorOf(s),{x,z}=s.p
      pooled(s,look.colors[0],look.colors[1],1.5,1.2,delay);rosette(s,look.colors[0],look.colors[1],1.35,delay)
      for(let i=0;i<64;i++){
        const a=i*tau/32,ring=i<32?1:0;plain(null)
        pool.brush.delay=delay+(ring?0:.22)+i%32*.012;pool.brush.floor=y;pool.brush.scale=1.3
        shed(pool,look,x+.3*Math.sin(a),y+.35+.7*ring,z+.3*Math.cos(a),(2.6+ring)*Math.sin(a),1.6+1.4*(1-ring),(2.6+ring)*Math.cos(a))
      }
    },
    letter(s,eye,delay=0){
      // The page unfolds into swallows that climb in a widening turn.
      const {x,y,z}=s.p,x0=face(eye)
      pooled(s,cream,rose,1.1,1,delay)
      for(let i=0;i<11;i++){
        const a=i*2.4,b=plain(i%3?snow:cream,i%3===1?rose:cream)
        b.delay=delay+i*.075;b.scale=1+.35*rand()
        put(r.bird,x+.24*Math.sin(a),y+1.1,z+.24*Math.cos(a),1.5*Math.sin(a+.9)+x0.x*.4,1.2+.9*rand(),1.5*Math.cos(a+.9)+x0.z*.4)
      }
      for(let i=0;i<7;i++){
        const a=rand()*tau,b=plain(cream,snow);b.floor=y;b.delay=delay+rand()*.2;b.scale=.75
        put(r.letter,x,y+1.2,z,1.5*Math.sin(a),2+rand(),1.5*Math.cos(a))
      }
      fountain(s,[r.glint,r.mote],[gold,rose],12,{out:1.2,lift:2,delay})
    },
    memory(s,eye,delay=0){
      // Slivers of Luna circle upwards, then a crescent is drawn above them.
      pooled(s,cream,gold,1.15,1,delay)
      helix(s,gold,cream,{count:15,radius:.66,rise:.15,delay,kind:{...r.sliver,life:[1.7,1.9],gravity:0,drift:.06},turns:.78})
      constellation(figures[1],eye,{delay:delay+.42,size:.66,from:cream,to:gold})
    },
    postcard(s,eye,delay=0){
      pooled(s,rose,aqua,1.05,.9,delay)
      const {x,y,z}=s.p
      for(let i=0;i<6;i++){
        const a=i*tau/6,b=plain([snow,cream,foam][i%3],rose);b.delay=delay+i*.06;b.floor=floorOf(s);b.scale=1.2
        put(r.letter,x+.2*Math.sin(a),y+1.35,z+.2*Math.cos(a),1.1*Math.sin(a),1.9,1.1*Math.cos(a))
      }
      fountain(s,[r.sliver,r.glint,r.bubble],[cream,rose,aqua],20,{out:1.1,lift:1.7,delay})
    },
    order(s,eye,delay=0){
      // Flowers open and pearls of air go up between them.
      pooled(s,rose,gold,.95,.9,delay)
      fountain(s,[r.bloom,r.bubble,r.petal],[rose,cream,lilac,coral],34,{height:1.25,out:1.9,lift:2.5,delay,over:.4,scale:1.35})
      constellation(figures[3],eye,{delay:delay+.15,height:2.28,size:.42,from:cream,to:rose})
    },
    craft(s){
      fountain(s,[r.glint,r.mote],[gold,cream,rose],9,{height:1,out:.8,lift:1.2,over:.1})
    },
    chime(s){
      const {x,y,z}=s.p,b=plain(cream,aqua)
      for(let i=0;i<14;i++){
        const a=i*tau/14;b.delay=i*.012
        put(i%2?r.glint:r.pearl,x+.5*Math.sin(a),y+1.1,z+.5*Math.cos(a),1.5*Math.sin(a),.7,1.5*Math.cos(a))
      }
      plain(aqua,foam);put(r.hoop,x,y+1.1,z)
    },
    riddle(s,eye,delay=0){
      const city=cityOf(s.last)
      const [kinds,colors]=city===brass?[[r.cog,r.glint,r.ember],[honey,gold,coral]]:city===pearl?[[r.bubble,r.shard,r.pearl],[aqua,foam,rose]]:[[r.petal,r.shard,r.glint],[lilac,cream,rose]]
      pooled(s,colors[0],colors[1],1.1,1,delay)
      fountain(s,kinds,colors,30,{height:.6,out:1.7,lift:2.9,delay})
    },
    ring(s){
      const {x,y,z}=s.p,{vel}=s
      let b=plain(foam,gold)
      put(r.hoop,x,y+.7,z);b.scale=1.7;b.delay=.07;b.strength=.7;put(r.hoop,x,y+.7,z)
      b=plain(gold,cream)
      for(let i=0;i<34;i++){
        const a=i*tau/34
        plain(i%2?gold:aqua,cream)
        put(i%3===0?r.shard:i%3===1?r.comet:r.glint,x+.8*Math.sin(a),y+.7+.8*Math.cos(a),z,vel.x*.5+2.4*Math.sin(a),vel.y*.4+2.4*Math.cos(a),vel.z*.5+spread(1.6))
      }
    },
    weave(s,eye,delay=0){
      pooled(s,aqua,lilac,1.2,1,delay);rosette(s,foam,aqua,1.05,delay)
      constellation(figures[2],eye,{delay:delay+.1,from:foam,to:aqua})
      fountain(s,[r.bubble,r.glint],[aqua,lilac,foam],18,{height:.3,out:1.4,lift:2.1,delay})
    },
    festival(s,eye,delay=0){
      const {x,z}=s.p,y=floorOf(s)
      for(let i=0;i<3;i++){pooled(s,[gold,rose,aqua][i],cream,1.4+.7*i,.8,delay+i*.3);rosette(s,cream,[gold,rose,aqua][i],1+.75*i,delay+i*.22,.8)}
      constellation(figures[0],eye,{delay:delay+.2,height:3.15,size:1.15,slow:1.5})
      // Blossom shaken down out of the air for a good while after.
      for(let i=0;i<90;i++){
        const a=rand()*tau,d=.6+4.6*Math.sqrt(rand()),b=plain([rose,lilac,cream,coral][i%4],cream)
        b.floor=y-.4;b.delay=delay+2.6*rand();b.slow=1.9
        put(i%3?r.petal:r.bloom,x+d*Math.sin(a),y+3.6+2*rand(),z+d*Math.cos(a),spread(.5),-.2,spread(.5))
      }
      for(let i=0;i<12;i++){
        const a=i*2.4,b=plain(i%2?snow:cream,i%2?rose:gold);b.delay=delay+.3+i*.1;b.slow=1.4;b.scale=1.3
        put(r.bird,x+.5*Math.sin(a),y+1.2,z+.5*Math.cos(a),1.9*Math.sin(a+.8),1.6,1.9*Math.cos(a+.8))
      }
    },
    aurora(s,eye){
      play.festival(s,eye);helix(s,aqua,mint,{count:34,radius:1.15,rise:.13})
    }
  }
  const size=o=>o?.size??0
  // Compare what she owns now with what she owned a frame ago. Two sheets are
  // enough, written in turn.
  let next={},old=null
  function read(s,o){
    const a=s.visits,g=s.voyage,l=s.luna
    o.stars=size(s.journal?.earned);o.lights=size(g?.marks);o.memories=size(l?.memories);o.postcards=size(l?.postcards)
    o.done=size(a?.done);o.posted=a?.lastPosted??null;o.chime=a?.post?a.post.index:-1;o.run=g?.run?g.run.index:-1
    o.rings=s.rings??0;o.links=s.links?.length??0;o.link=s.links?.at(-1)??null;o.flare=g?.flare??0
    o.finale=s.quest?.finale??0;o.job=a?.active??null;o.stage=o.job?.progress??0
    return o
  }
  function update(dt,s,eye){
    busy=Math.max(0,busy-dt)
    const spare=old;old=next;next=read(s,spare??{})
    if(!ready){ready=true;return}
    // More than a few at once is a saved game being opened, not an evening's work.
    if(next.stars-old.stars>4||next.lights-old.lights>4)return
    // What her own hands have just done is answered at once. The stars and the
    // lights that come of it wait their turn.
    const answer=(name,length)=>{play[name](s,eye);busy=Math.max(busy,length)}
    const queue=(name,length)=>{play[name](s,eye,busy);busy=Math.min(4.5,busy+length)}
    if(next.rings>old.rings)play.ring(s)
    if(next.chime>old.chime&&old.chime>=0||next.run>old.run&&old.run>=0)play.chime(s)
    if(next.job&&next.job===old.job&&next.stage>old.stage)play.craft(s)
    if(next.flare>old.flare+4)play.aurora(s,eye)
    // The inn may be walked to its other berth on another evening.
    if(next.finale>old.finale)play.festival(s,eye)
    if(next.posted!==old.posted&&next.posted)answer('letter',1.1)
    if(next.memories>old.memories)answer('memory',1.4)
    if(next.postcards>old.postcards)answer('postcard',1.2)
    if(next.done>old.done)answer('order',1.2)
    if(next.link!==old.link&&next.links>1&&next.links>=old.links&&next.link)answer('weave',1.1)
    const raised=rankAt(next.stars)>rankAt(old.stars)&&next.stars>old.stars
    if(raised)queue('level',.7)
    // A delivery, an order and a weave have just been celebrated above.
    if(next.stars>old.stars&&!(next.done>old.done))queue('star',1.3)
    if(next.lights>old.lights&&!(next.done>old.done||next.posted!==old.posted))queue(size(s.voyage?.marks)&&/^door\//.test([...s.voyage.marks].at(-1))?'riddle':'light',1.2)
  }
  return {update,play,reset(){ready=false;busy=0}}
}
