import * as T from 'three'
import {random,rgb} from './art.js'
import {fixed} from './rendering.js'
import {weather} from './noise.js'
import {localLights} from './lamplight.js'
import {tide,roadPaths,plazas} from './land.js'
import {tau} from './motion.js'
import {chart} from './shoals.js'
import {calm} from './comfort.js'

// Everything that lives on the western lake: lilies that make way for Nyx,
// reeds along the banks, fallen petals and paper lanterns on the slow
// current, and fish. All of it is drawn in two calls, and each part finds
// its own place in the vertex shader from the lake's clock.
const lake={x0:-60,x1:-8,z0:-43,z1:7}

// Lilies, reeds and lanterns choose their water here, before anything is
// drawn. Every spot keeps its distance from the stepping stones and roads.
export function lakePlaces({reach},stones=[]){
  const rnd=random(44083),{columns,x,z,step}=chart
  const offshore=(u,w)=>reach[Math.round((w-z)/step)*columns+Math.round((u-x)/step)]
  const clear=(u,w,gap)=>stones.every(([a,b])=>(a-u)**2+(b-w)**2>gap*gap)
  const offRoad=(u,w)=>plazas.every(([a,b,r])=>Math.hypot(a-u,b-w)>r+.8)&&
    roadPaths.every(({width,route})=>route.every(p=>Math.hypot(p.x-u,p.z-w)>width+.7))
  // The shallowest water a drifting thing meets anywhere on its round.
  const afloat=(u,w,r)=>Math.min(...[0,1,2,3,4,5,6,7].map(i=>offshore(u+r*Math.cos(i*tau/8),w+r*Math.sin(i*tau/8))))
  const spot=()=>[lake.x0+rnd()*(lake.x1-lake.x0),lake.z0+rnd()*(lake.z1-lake.z0)]
  function scatter(count,apart,test){
    const kept=[]
    for(let i=0;i<9000&&kept.length<count;i++){
      const [u,w]=spot()
      if(test(u,w)&&kept.every(p=>(p[0]-u)**2+(p[1]-w)**2>apart*apart))kept.push([u,w])
    }
    return kept
  }
  const shallow=(low,high)=>(u,w)=>{const d=offshore(u,w);return d>low&&d<high}
  const lilies=[],bed=shallow(1.2,2.9)
  for(const [u,w] of scatter(13,4.2,(u,w)=>bed(u,w)&&clear(u,w,2.3))){
    const n=4+Math.floor(rnd()*5)
    for(let i=0;i<n;i++){
      const a=i*2.4+rnd(),d=i?.24+.27*Math.sqrt(i)+.1*rnd():0,r=.17+.19*rnd()
      const a1=u+d*Math.cos(a),b1=w+d*Math.sin(a)
      if(offshore(a1,b1)>.6&&clear(a1,b1,1.2))lilies.push({x:a1,z:b1,r,turn:tau*rnd(),flower:i===1||i===4&&rnd()<.5})
    }
  }
  const bank=shallow(.05,.62),reeds=scatter(26,2.7,(u,w)=>bank(u,w)&&clear(u,w,1.7)&&offRoad(u,w))
    .map(([u,w])=>({x:u,z:w,size:.72+.45*rnd(),turn:tau*rnd()}))
  const lanterns=scatter(15,4.4,(u,w)=>{
    const d=offshore(u,w)
    return d>2.6&&d<7.5&&afloat(u,w,2.1)>1&&clear(u,w,3)
  }).map(([u,w])=>({x:u,z:w,drift:1+.5*rnd(),phase:tau*rnd()}))
  const petals=scatter(190,.45,(u,w)=>{
    const d=offshore(u,w)
    return d>1.1&&d<4.6&&afloat(u,w,1.05)>.35&&clear(u,w,1.3)
  }).map(([u,w])=>({x:u,z:w,drift:.35+.4*rnd(),phase:tau*rnd()}))
  const fish=[]
  for(const [u,w] of scatter(9,7,(u,w)=>offshore(u,w)>2.4&&offshore(u,w)<8&&afloat(u,w,2.6)>.9)){
    const phase=tau*rnd()
    for(let i=0;i<4;i++)fish.push({x:u+.5*(rnd()-.5),z:w+.5*(rnd()-.5),drift:1.5+.4*rnd(),phase:phase+.35*i+.1*rnd(),size:.2+.13*rnd()})
  }
  const open=[]
  for(let w=lake.z0;w<lake.z1;w+=2.5)for(let u=lake.x0;u<lake.x1;u+=2.5)if(offshore(u,w)>4)open.push([u,w])
  return {lilies,reeds,lanterns,petals,fish,open}
}

// Where a floating thing is now, after its drift and the room it makes for
// Nyx. The lantern and its light on the water ask the same question.
const afloat=`
uniform float clock;
uniform vec4 wader;
vec2 afloat(vec4 root,float yieldTo){
  float t=clock,f=root.z;
  vec2 at=root.xy+root.w*vec2(sin(.061*t+f)+.25*sin(.17*t+2.3*f),.85*cos(.047*t+1.7*f)+.25*sin(.13*t+f));
  vec2 away=at-wader.xy;
  float r=length(away);
  return at+away/max(r,.05)*wader.z*yieldTo*(1.-smoothstep(.2,1.35+yieldTo,r));
}
`
function modeller(){
  const p=[],colors=[],root=[],habit=[],indices=[]
  let at=[0,0,0,0],kind=0,shine=0
  return {
    // Kind 0 lies flat, 1 stands on the bed and bends, 2 floats upright.
    seat(x,z,phase,drift,k){at=[x,z,phase,drift];kind=k;shine=0},
    glow(k){shine=k},
    point(x,y,z,c){
      p.push(at[0]+x,tide+y,at[1]+z);colors.push(c.r,c.g,c.b);root.push(...at);habit.push(kind,shine)
      return p.length/3-1
    },
    face(...ids){for(let i=2;i<ids.length;i++)indices.push(ids[0],ids[i-1],ids[i])},
    build(){
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(p,3))
      g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
      g.setAttribute('root',new T.Float32BufferAttribute(root,4))
      g.setAttribute('habit',new T.Float32BufferAttribute(habit,2))
      g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere()
      return g
    }
  }
}
function growth({lilies,reeds,lanterns,petals}){
  const m=modeller(),rnd=random(7741),c=(hex,to,k=0)=>rgb(hex).lerp(rgb(to??hex),k)
  for(const {x,z,r,turn,flower} of lilies){
    m.seat(x,z,turn,.05,0)
    const dark=c(0x15343f,0x244e42,rnd()),rim=c(0x3f8467,0x7fa055,rnd()),n=13
    const heart=m.point(0,.018,0,dark),rings=[]
    for(let i=0;i<=n;i++){
      const a=turn+.16+(tau-.32)*i/n,k=1+.035*Math.cos(7*a)+.02*Math.sin(3*a)
      const inner=m.point(.62*r*k*Math.cos(a),.02+.006*(i%2),.62*r*k*Math.sin(a),c(0x235f50,0x3a7a5c,i%2))
      const outer=m.point(r*k*Math.cos(a),.026+.018*(i%2)+.012*Math.sin(3*a),r*k*Math.sin(a),rim)
      if(i){m.face(heart,rings[0],inner);m.face(rings[0],rings[1],outer,inner)}
      rings[0]=inner;rings[1]=outer
    }
    if(!flower)continue
    // Two whorls of pointed petals round a small lit heart.
    const hue=rnd()<.5?[0xff9ec6,0xffeef6]:[0xb9a4ff,0xf5f0ff],w=.1+.035*rnd()
    for(const [count,lean,size,lift] of [[8,.5,1,0],[6,1.02,.82,.012]])for(let i=0;i<count;i++){
      const a=turn+tau*(i+lift*30)/count,s=w*size,u=Math.cos(a),v=Math.sin(a)
      const o=Math.cos(lean),h=Math.sin(lean),side=.33*s
      m.glow(.16)
      const foot=m.point(.12*s*u,.04+lift,.12*s*v,c(0xffd68a))
      const l=m.point(.62*s*o*u-side*v,.045+lift+.6*s*h,.62*s*o*v+side*u,c(hue[0],hue[1],.45))
      const tip=m.point(1.12*s*o*u,.05+lift+1.2*s*h,1.12*s*o*v,c(hue[0]))
      const q=m.point(.62*s*o*u+side*v,.045+lift+.6*s*h,.62*s*o*v-side*u,c(hue[0],hue[1],.45))
      m.face(foot,l,tip,q)
    }
    m.glow(1.5)
    const top=m.point(0,.04+.62*w,0,c(0xffc861)),ring=[]
    for(let i=0;i<5;i++)ring.push(m.point(.24*w*Math.cos(i*tau/5),.045+.2*w,.24*w*Math.sin(i*tau/5),c(0xff9f45)))
    for(let i=0;i<5;i++)m.face(top,ring[i],ring[(i+1)%5])
  }
  for(const {x,z,size,turn} of reeds){
    const n=9+Math.floor(rnd()*5)
    for(let i=0;i<n;i++){
      const a=turn+2.4*i,d=.05+.075*Math.sqrt(i),cat=i%4===1
      m.seat(x+d*Math.cos(a),z+d*Math.sin(a),turn+.21*i,0,1)
      const h=size*(cat?.86+.2*rnd():.5+.42*rnd()),lean=(cat?.07:.2)*(.5+rnd()),u=Math.cos(a),v=Math.sin(a),w=cat?.009:.017+.009*rnd()
      const low=c(0x17353f),mid=c(0x3b7466,0x5c8f63,rnd()),high=cat?c(0x7d8f5a):c(0xa8bf74,0xc7a886,rnd())
      let last=[m.point(-w*v,-.2,w*u,low),m.point(w*v,-.2,-w*u,low)]
      for(const [t,k,col] of [[.45,1.05,mid],[.78,.72,c(0x6d9b66)]]){
        const next=[-1,1].map(s=>m.point(lean*t*t*h*u+s*w*k*v,t*h,lean*t*t*h*v-s*w*k*u,col))
        m.face(last[0],last[1],next[1],next[0]);last=next
      }
      const tip=m.point(lean*h*u,h,lean*h*v,high)
      m.face(last[0],last[1],tip)
      if(!cat)continue
      // A plump brown mace with a pale spike above it.
      const rings=[]
      for(const [t,r,col] of [[.8,.008,0x5b3a35],[.825,.024,0x6d4238],[.94,.024,0x8a5640],[.965,.007,0xc79b6c]])
        rings.push([0,1,2,3,4].map(j=>m.point(lean*t*t*h*u+r*Math.cos(j*tau/5),t*h,lean*t*t*h*v+r*Math.sin(j*tau/5),c(col))))
      for(let k=0;k<3;k++)for(let j=0;j<5;j++)m.face(rings[k][j],rings[k][(j+1)%5],rings[k+1][(j+1)%5],rings[k+1][j])
    }
  }
  for(const {x,z,drift,phase} of petals){
    m.seat(x,z,phase,drift,0);m.glow(.12)
    const s=.034+.026*rnd(),a=tau*rnd(),u=s*Math.cos(a),w=s*Math.sin(a),hue=c(0xc58cff,0xffb3dc,rnd())
    const ids=[[1.25,0,.022],[0,.62,.012],[-1.05,0,.02],[0,-.62,.012]].map(([f,g,y])=>m.point(f*u-g*w,y,f*w+g*u,hue))
    m.face(...ids)
  }
  lanterns.forEach(({x,z,drift,phase},i)=>{
    m.seat(x,z,phase,drift,2)
    const s=.092+.03*rnd(),wood=c(0x4a2f3d),paper=c([0xffb765,0xff9d86,0xffd58c,0xe9a5ff][i%4]),pale=c(0xffd792)
    const square=(r,y,col,bulge=0)=>Array.from({length:8},(_,j)=>{
      const a=j*tau/8+tau/16,k=r*(1+bulge*(j%2))
      return m.point(k*Math.cos(a),y,k*Math.sin(a),col)
    })
    const wall=(a,b)=>{for(let j=0;j<8;j++)m.face(a[j],b[j],b[(j+1)%8],a[(j+1)%8])}
    // A round raft, the lit paper, and a dark band above and below it.
    const raft=square(1.7*s,.028,wood);wall(square(1.6*s,-.03,wood),raft)
    m.face(...raft.slice().reverse())
    const foot=square(1.02*s,.05,wood);wall(square(1.1*s,.028,wood),foot)
    m.glow(.62);const low=square(1.02*s,.05,paper)
    m.glow(1.1);const belly=square(1.22*s,.05+1.1*s,pale)
    m.glow(.7);const high=square(.98*s,.05+2.3*s,paper)
    wall(low,belly);wall(belly,high)
    m.glow(0);const brim=square(1.05*s,.05+2.3*s,wood);wall(brim,square(.92*s,.05+2.55*s,wood))
    m.glow(1.5);const flame=m.point(0,.05+2.1*s,0,pale),lid=square(.92*s,.05+2.42*s,paper)
    for(let j=0;j<8;j++)m.face(flame,lid[(j+1)%8],lid[j])
  })
  return m.build()
}
function growthMaterial(uniforms){
  const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.78})
  material.customProgramCacheKey=()=>'lake-life'
  material.onBeforeCompile=shader=>{
    localLights(shader)
    Object.assign(shader.uniforms,uniforms)
    shader.vertexShader=`attribute vec4 root;attribute vec2 habit;varying float shine;
      `+afloat+shader.vertexShader.replace('#include <begin_vertex>',`
      vec3 transformed=position-vec3(root.x,${tide.toFixed(3)},root.y);
      float sway=clock*1.24+root.x*.83+root.y*.61+root.z*.3;
      shine=habit.y;
      if(habit.x==1.){
        // Bent by the wind from the tip down, and pushed aside by Nyx.
        float bow=max(0.,transformed.y);bow*=bow;
        vec2 away=root.xy-wader.xy;
        float near=length(away);
        transformed.xz+=bow*(.13*vec2(sin(sway),.6*cos(.83*sway+root.z))+.05*sin(3.1*sway));
        transformed.xz+=bow*away/max(near,.05)*wader.z*.95*(1.-smoothstep(.2,1.1,near));
        transformed.xz+=root.xy;
      }else{
        vec2 at=afloat(root,habit.x==2.?.7:.34);
        // Lifted and tipped by whatever swell is passing underneath, but
        // never so far that a rim goes under.
        vec2 tip=vec2(sin(sway),cos(.87*sway+root.z));
        if(habit.x==2.){
          float turn=.5*sin(.21*clock+root.z);
          transformed.xz=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*transformed.xz;
          transformed.xz+=.11*tip*transformed.y;
          transformed.y+=.012*sin(1.3*sway)+.05*dot(transformed.xz,tip);
        }else transformed.y+=.007+.006*sin(1.3*sway)+.021*max(0.,dot(transformed.xz,tip));
        transformed.xz+=at;
      }
      transformed.y+=${tide.toFixed(3)};
    `)
    shader.fragmentShader='varying float shine;uniform float clock;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      totalEmissiveRadiance+=vColor*(shine*(.93+.07*sin(clock*2.7+5.*vColor.g))+.05);
    `)
  }
  return material
}
// Marks on the surface itself: rings about each reed, the shade under a lily,
// the light a lantern lays toward the eye, and the shadows of fish.
function marks(places,uniforms){
  const p=[],corner=[],root=[],habit=[],indices=[]
  const mark=(x,z,phase,drift,kind,size)=>{
    const n=p.length/3
    for(const [u,w] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      p.push(x,tide,z);corner.push(u,w);root.push(x,z,phase,drift);habit.push(kind,size)
    }
    indices.push(n,n+2,n+1,n,n+3,n+2)
  }
  for(const o of places.lilies)mark(o.x,o.z,o.turn,.05,1,o.r*1.35)
  for(const o of places.fish)mark(o.x,o.z,o.phase,o.drift,2,o.size)
  for(const o of places.reeds)mark(o.x,o.z,o.turn,0,0,.62)
  for(const o of places.lanterns){mark(o.x,o.z,o.phase,o.drift,3,1);mark(o.x,o.z,o.phase,o.drift,4,.8)}
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('corner',new T.Float32BufferAttribute(corner,2))
  g.setAttribute('root',new T.Float32BufferAttribute(root,4))
  g.setAttribute('habit',new T.Float32BufferAttribute(habit,2))
  g.setIndex(indices);g.computeBoundingSphere()
  g.boundingSphere.radius+=3
  return new T.Mesh(g,new T.ShaderMaterial({
    uniforms:{...uniforms,eddy:{value:weather()}},transparent:true,premultipliedAlpha:true,depthWrite:false,side:T.DoubleSide,
    polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-8,
    vertexShader:`attribute vec4 root;attribute vec2 corner,habit;
      varying vec2 xy,place;varying float kind,phase,range,lift;
      `+afloat+`
      void main(){
        kind=habit.x;phase=root.z;xy=corner;
        vec2 at=root.xy;
        vec3 spot;
        if(kind==2.){
          // Fish cross their own water in long bends, and scatter from Nyx.
          float t=clock*.21+root.z;
          at+=root.w*vec2(sin(t)+.3*sin(2.3*t),cos(.83*t));
          vec2 on=normalize(vec2(cos(t)+.69*cos(2.3*t),-.83*sin(.83*t))+1e-4);
          vec2 away=at-wader.xy;float near=length(away);
          float fright=wader.z*(1.-smoothstep(.6,3.2,near));
          at+=away/max(near,.05)*fright*1.7;
          on=normalize(mix(on,away/max(near,.05),.8*fright)+1e-4);
          spot=vec3(at.x,.0,at.y);
          spot.xz+=on*corner.x*habit.y+vec2(-on.y,on.x)*corner.y*habit.y*.5;
          spot.y=${(tide+.004).toFixed(3)};
        }else{
          at=afloat(root,kind>=3.?.7:kind==1.?.34:0.);
          vec2 eye=normalize(cameraPosition.xz-at+1e-4);
          spot=vec3(at.x,${(tide+.006).toFixed(3)},at.y);
          if(kind==3.)spot.xz+=eye*(corner.y*1.45+1.)+vec2(-eye.y,eye.x)*corner.x*.5;
          else if(kind<2.)spot.xz+=corner*habit.y;
        }
        place=spot.xz;
        vec4 view=viewMatrix*vec4(spot,1.);
        if(kind==4.){view.xyz+=vec3(corner*habit.y,.12);view.y+=.2;}
        lift=corner.y*habit.y+.2;
        range=length(view.xyz);
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`varying vec2 xy,place;varying float kind,phase,range,lift;
      uniform float clock,west;uniform sampler2D eddy;
      void main(){
        // A colour and how much of the water it covers. Light that is mixed
        // in, not added, looks the same in both render paths.
        vec3 hue=vec3(.01,.012,.035);
        float cover=0.,r=length(xy);
        if(kind<.5){
          vec3 n=texture2D(eddy,place*.3+.013*clock).rgb-.5;
          float d=r+.11*n.r;
          float ring=pow(.5+.5*cos(26.*d-2.6*clock+phase),7.)*(1.-smoothstep(.2,1.,d));
          hue=mix(hue,mix(vec3(.3,.52,.62),vec3(.72,.52,.55),west),smoothstep(.1,.5,ring));
          cover=max(.45*ring,.26*(1.-smoothstep(.0,.5,d)));
        }else if(kind<1.5){
          float d=r+.05*sin(3.*atan(xy.y,xy.x)+phase);
          float ring=1.-smoothstep(.0,.05,abs(d-.84-.035*sin(1.3*clock+phase)));
          hue=mix(hue,mix(vec3(.26,.46,.54),vec3(.66,.48,.5),west),ring);
          cover=max(.3*ring,.42*(1.-smoothstep(.5,.92,d)));
        }else if(kind<2.5){
          // A body that tapers to a beating tail, seen from above.
          vec2 q=xy;
          q.y+=.3*sin(7.*clock+9.*phase-3.*q.x)*(.62-.58*q.x)*(1.-.4*q.x);
          float body=.36*sqrt(max(0.,1.-pow(abs(q.x-.22)/.74,2.)))*(.72+.28*q.x);
          float tail=q.x<-.42?.08+.62*(-.42-q.x):0.;
          float side=max(body,tail);
          float shape=(1.-smoothstep(side-.05,side+.09,abs(q.y)))*step(-.98,q.x)*smoothstep(.0,.06,side);
          float fin=(1.-smoothstep(.02,.1,abs(q.x-.3+.8*abs(q.y))))*(1.-smoothstep(.3,.62,abs(q.y)));
          cover=.55*max(shape,.7*fin)*(1.-smoothstep(7.,17.,range));
          // A thread of light along the back, like the motes they feed on.
          hue=mix(hue,vec3(.08,.5,.5),.7*(1.-smoothstep(.02,.09,abs(q.y)))*shape*smoothstep(-.8,.7,q.x));
        }else if(kind<3.5){
          // One lantern on the water: a warm pool about its foot, and a road
          // of broken gold that always runs toward whoever is looking.
          vec2 q=vec2(xy.x*.5,xy.y*1.45+1.);
          vec3 n=texture2D(eddy,place*vec2(.31,.31)+vec2(.021,-.016)*clock).rgb-.5;
          float along=q.y;
          float across=abs(q.x+.5*n.r*(.12+.2*along));
          float gap=smoothstep(-.05,.3,.5*sin(23.*along+13.*n.g+2.*clock+phase)+1.4*n.b);
          float road=(1.-smoothstep(.0,.06+.05*along,across))*smoothstep(.02,.2,along)*exp(-1.05*along)*(.16+gap);
          float pool=exp(-7.5*dot(q,q))*(.8+n.g);
          float light=(.95*road+.5*pool)*(1.-smoothstep(.72,1.,max(abs(xy.x),abs(xy.y))));
          hue=vec3(1.25,.62,.2);cover=min(light,.9);
        }else{
          // The glow in the air dies away before it can meet the water.
          float glow=max(0.,1.-r);
          hue=vec3(1.1,.52,.19);
          cover=glow*glow*glow*(.42+.03*sin(2.7*clock+phase))*smoothstep(.01,.17,lift);
        }
        if(cover<.004)discard;
        gl_FragColor=vec4(hue,1.);
        #include <colorspace_fragment>
        gl_FragColor*=cover;
      }`
  }))
}
// Every now and then something silver clears the water a long way out. The
// ring it leaves reaches the eye before the fish does.
function leaper(scene,open){
  const p=[],colors=[],indices=[],back=rgb(0x274a86),belly=rgb(0xdcefff),fin=rgb(0x68c9d8)
  const rows=[[-.5,.012],[-.36,.03],[-.12,.085],[.14,.105],[.36,.07],[.5,.008]]
  for(const [x,r] of rows)for(let i=0;i<7;i++){
    const a=i*tau/7,y=r*Math.cos(a)*1.25,c=back.clone().lerp(belly,T.MathUtils.smoothstep(-y,-.05,.06))
    p.push(x,y,r*Math.sin(a)*.72);colors.push(c.r,c.g,c.b)
  }
  for(let k=0;k<rows.length-1;k++)for(let i=0;i<7;i++){
    const a=k*7+i,b=k*7+(i+1)%7
    indices.push(a,b,a+7,b,b+7,a+7)
  }
  for(const points of [[[-.46,0,0],[-.72,.17,0],[-.62,0,0],[-.72,-.17,0]],[[.12,.12,0],[-.06,.24,0],[-.16,.09,0]],[[.2,-.05,.06],[.02,-.1,.22],[.08,-.05,.06]],[[.2,-.05,-.06],[.02,-.1,-.22],[.08,-.05,-.06]]]){
    const n=p.length/3
    for(const q of points){p.push(...q);colors.push(fin.r,fin.g,fin.b)}
    for(let i=2;i<points.length;i++)indices.push(n,n+i-1,n+i)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setIndex(indices);g.computeVertexNormals()
  const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.24,emissive:0x18324f})
  material.onBeforeCompile=localLights
  const body=new T.Mesh(g,material),rnd=random(60913)
  body.name='Vesper · leaping fish'
  body.rotation.order='YZX'
  // Out of sight but in the scene, where its shader is made ready in time.
  body.visible=false
  scene.add(body)
  let wait=6,flight=-1,x=0,z=0,turn=0,height=1,span=1.4,length=1
  const view=new T.Vector3()
  return {
    body,
    // Its flight is a parabola, and the nose follows it over.
    update(dt,p,camera){
      if(flight<0){
        if((wait-=dt)>0||!open.length)return
        // Look for open water some way in front of the camera.
        camera.getWorldDirection(view)
        for(let i=0;i<14;i++){
          const [u,w]=open[Math.floor(rnd()*open.length)],a=u-p.x,b=w-p.z,d=Math.hypot(a,b)
          if(d<9||d>30||(a*view.x+b*view.z)/d<.55)continue
          x=u+rnd()-.5;z=w+rnd()-.5;turn=tau*rnd();height=.8+.6*rnd();span=1.1+.9*rnd()
          length=2*Math.sqrt(2*height/9.4);flight=0
          scene.userData.ripple?.(x,z,1.1)
          break
        }
        wait=flight<0?1:7+13*rnd()
        // One leap is often followed by a second from the same school.
        if(rnd()<.3)wait=1.1
        if(flight<0)return
      }
      flight+=dt
      // In a calm picture nothing darts out of the water. The fish turns just
      // below, and only the rings where it rose and where it sank are seen.
      const f=flight/length
      if(f>=1){
        scene.userData.ripple?.(x+span*Math.cos(turn),z-span*Math.sin(turn),1.8)
        flight=-1
        body.visible=false
        return
      }
      const q=2*f-1
      body.position.set(x+span*f*Math.cos(turn),tide-.12+height*(1-q*q),z-span*f*Math.sin(turn))
      body.rotation.set(.5*Math.sin(9*flight),turn,Math.atan2(-4*height*q,span))
      body.scale.setScalar(1.15)
      body.visible=!calm()
    }
  }
}
export function lakeLife(scene,shoals,stones){
  const places=lakePlaces(shoals,stones),{lake:shared}=scene.userData
  const uniforms={clock:shared?.clock??{value:0},wader:shared?.wader??{value:new T.Vector4()},west:shared?.west??{value:0}}
  const flora=new T.Mesh(growth(places),growthMaterial(uniforms))
  flora.name='Vesper · lilies, reeds and lanterns on the lake'
  flora.geometry.boundingSphere.radius+=2.4
  flora.receiveShadow=true
  const film=marks(places,uniforms)
  film.name='Vesper · marks on the lake'
  // After the foam rings, so that a fish passes over the lace.
  film.renderOrder=1
  for(const part of [flora,film])scene.add(fixed(part))
  const leap=leaper(scene,places.open)
  let last=0
  return (t,camera,s)=>{
    const dt=Math.min(.1,Math.max(0,t-last)),{x,z}=camera.position
    last=t
    // The lake sleeps when no one is near its banks.
    const near=Math.hypot(Math.max(lake.x0-x,0,x-lake.x1),Math.max(lake.z0-z,0,z-lake.z1))<34
    flora.visible=film.visible=near
    if(near)leap.update(dt,s.p,camera)
    else leap.body.visible=false
  }
}
