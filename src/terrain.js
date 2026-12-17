import * as T from 'three'
import {v,tau} from './motion.js'
import {paving} from './grove.js'
import {elevation,here,roads,shore,tide} from './land.js'
import {mesh,lit,random,rgb} from './art.js'

export function terrain({scene,foliage,put,lamp,plants,glow,tree}){
  const rnd=random(437),fade=T.MathUtils.smoothstep
  const map=paving(),paths=[]
  const land=new T.PlaneGeometry(136,130,340,325)
  land.rotateX(-Math.PI/2);land.translate(-2,0,-29)
  const {position:p,uv}=land.attributes
  const field=new Float32Array(p.count).fill(30)
  // Signed distance to a road edge. Stamp only the narrow strip along each path.
  for(const [width,points] of roads){
    const curve=new T.CatmullRomCurve3(points.map(([x,z])=>v(x,0,z)))
    const route=curve.getSpacedPoints(Math.ceil(curve.getLength()*5))
    paths.push({width,route})
    for(const {x,z} of route){
      const cx=Math.round((x+70)*2.5),cz=Math.round((z+94)*2.5)
      for(let j=cz-12;j<=cz+12;j++)for(let i=cx-12;i<=cx+12;i++){
        const n=j*341+i
        field[n]=Math.min(field[n],Math.hypot(p.getX(n)-x,p.getZ(n)-z)-width)
      }
    }
  }
  const roadAt=(x,z)=>field[Math.round((z+94)*2.5)*341+Math.round((x+70)*2.5)]
  const plazas=[[7.6,-1.2,4],[3,-32,6],[-17,-53,7],[15,-62,6],[28,-11,6],[0,11,1.7]]
  const colors=[],edges=[]
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),h=elevation(x,z)
    let d=field[i]
    for(const [a,b,r] of plazas)d=Math.min(d,Math.hypot(x-a,z-b)-r)
    field[i]=d
    const f=fade(d,-.16,.29)
    edges.push(f)
    const noise=.5+.25*Math.sin(x*1.3+Math.sin(z))+.25*Math.cos(.5*z+.38*x)
    const grass=rgb(0x334453).lerp(rgb(0x587554),noise).lerp(rgb(0x965672),fade(-x,11,38)*.49)
    const col=rgb(0xb5acc1).lerp(grass,f).multiplyScalar(.95+.12*rnd())
    if(h<tide+.09)col.lerp(rgb(0x60758c),.6)
    colors.push(col.r,col.g,col.b)
    p.setY(i,h+f*fade(h,-.13,.02)*.054*noise)
    uv.setXY(i,x/6.9,z/6.9)
  }
  land.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  land.computeVertexNormals()
  const ground=mesh(scene,land,new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.071,vertexColors:true,
    roughnessMap:map,roughness:.77,metalness:.14}))
  land.setAttribute('edge',new T.Float32BufferAttribute(edges,1))
  ground.material.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float edge;varying float turf;varying vec2 site;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      turf=edge;site=position.xz;
    `)
    shader.fragmentShader='varying float turf;varying vec2 site;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      vec4 tint=diffuseColor;
      #include <map_fragment>
      float detail=sin(site.x*24.6+cos(site.y*23.))*cos(site.y*26.);
      float value=.43+.066*detail+.069*sin(site.x*3.9+sin(site.y*3.2));
      diffuseColor=mix(diffuseColor,tint*value,turf);
    `)
  }
  ground.receiveShadow=true
  for(const [i,{width,route}] of paths.entries()){
    for(const s of [-1,1]){
      let thread=[]
      function finish(){
        if(thread.length>3){
          const curve=new T.CatmullRomCurve3(thread)
          const strip=mesh(scene,new T.TubeGeometry(curve,thread.length,.026,5),lit(i===0?0xffbd79:0xe4a367))
          strip.renderOrder=1
        }
        thread=[]
      }
      for(let j=0;j<route.length;j++){
        const q=route[j],t=route[Math.min(j+1,route.length-1)].clone().sub(route[Math.max(0,j-1)]).normalize()
        const offset=d=>here(q.x+d*s*t.z,q.z-d*s*t.x)
        const a=offset(width-.14)
        if(a.y>tide+.08&&roadAt(a.x,a.z)>-.64){
          a.y+=.038;thread.push(a)
        }else finish()
        if(j%4!==0)continue
        const b=offset(width+.57+rnd()*.58)
        if(b.y<tide+.05||roadAt(b.x,b.z)<.13)continue
        if(j%40===0)lamp(b.x,b.y,b.z,.81+.41*rnd())
        else if(rnd()<.69)foliage.bush(b.x,b.y,b.z,.75+rnd()*.75)
        if(j%12===0)put('rock',0x41445c,b.x,b.y+.032,b.z,.35+rnd()*.54,.08+rnd()*.28,.44,.2,j,.11)
      }
    }
  }
  // Different districts share the road network, but the banks change palette.
  for(let i=0;i<2550;i++){
    const x=rnd()*103-54,z=rnd()*92-74,h=elevation(x,z)
    if(shore(x,z)>.98||roadAt(x,z)<.38||h<-.14)continue
    const patch=Math.cos(.58*x+.4*Math.sin(z))+Math.sin(.64*z)
    if(patch<-.45)continue
    if(i%7===0&&h>-.07)foliage.bush(x,h,z,.56+.86*rnd())
    for(let j=0;j<5;j++){
      const a=rnd()*tau,sz=.15+.27*rnd()
      put('leaf',j%2?0x427a70:0x2e6157,x+.25*Math.sin(a),h+sz*.47,z+.25*Math.cos(a),.058,sz,.034,.59,a)
    }
    if(i%5===0){
      put('rock',i%2?0x384457:0x474463,x,h-.084,z,.43+rnd(),.21+rnd()*.56,.5+rnd(),.27,rnd()*tau,.157)
    }
  }
  for(const [x,z,s] of [[-3,-17,1.53],[8,-14,1.11],[10,-20,1.42],[16,-14,1.09],[26,-2,1.4],[34,-17,1.28],
    [1,-40,1.45],[9,-48,1.33],[20,-46,1.22],[-11,-61,1.45],[-26,-50,1.07],[-8,-4,1.16],[11,5,1.35]]){
    tree(x,elevation(x,z),z,s,x>3?-1:1)
  }
  // Poppies along the salt line. Curving stepping stones sit flush with the
  // surface. The entire lake bed supports wading between them.
  for(let i=0;i<390;i++){
    const a=rnd()*tau
    const x=i<177?-36+Math.sin(a)*(3.4+rnd()*2.3):-9-rnd()*6
    const z=i<177?-10+Math.cos(a)*(3.4+rnd()*2.3):-4-rnd()*39
    const y=elevation(x,z)
    if(roadAt(x,z)<-.58||y<-.24||Math.abs(z+29)<2.4)continue
    const size=.44+rnd()*.67,h=y+size*.49
    put('pole',0x385e41,x,(h+y)/2,z,.012,h-y,.012)
    for(let j=0;j<5;j++){
      const f=j*tau/5
      put('leaf',j%2?0xff5332:0xd72840,x+.065*size*Math.sin(f),h,z+.065*size*Math.cos(f),.084*size,.103*size,.04,.93,f)
    }
    put('bud',0x4e1d34,x,h+.025,z,.049*size)
    glow('bud',0xffc432,x,h+.061,z,.025*size)
  }
  for(const i of [2,4]){
    const route=paths[i].route
    for(let j=0;j<route.length;j+=6){
      const {x,z}=route[j],y=elevation(x,z)
      if(y<-.115)put('rock',0x51465e,x,tide-.061,z,.77,.11,.66,.01,rnd()*tau,.012)
    }
  }
  for(const [x,z] of [[-36,-10],[-26,-44]]){
    const y=elevation(x,z)
    for(const s of [-1,1]){
      lamp(x+2.8*s,y,z,1.31)
      plants(x+2.56*s,y,z+.93,1.17)
    }
    put('ring',0xf8d295,x,y+.042,z,2.63,2.63,1.17,Math.PI/2)
    glow('ring',0xffdb93,x,y+.059,z,2.45,2.45,.73,Math.PI/2)
  }
  return roadAt
}
