import * as T from 'three'
import {mesh,texture,joint,random,rgb,lit,batcher} from './art.js'
import {v,tau} from './motion.js'
import {profile,latitudes,comb,velvet,batchRig} from './groom.js'

const seam=0x806177,braid=0x40283e,lining=0x201728,stitching=0xb48388
const silver=new T.MeshStandardMaterial({color:0xdcc2c1,metalness:.42,roughness:.29})
const engraving=new T.MeshStandardMaterial({vertexColors:true,metalness:.46,roughness:.33})
// The original star clasp stays in the centre. Two gilt fans unfold as
// Nyx glides. Small inlaid pearls record the return of the tide.
export function skyClasp(chest){
  const brooch=joint(chest,0,1.119-chest.position.y,-.239)
  // The clasp and pendant unlock independently of the coat.
  brooch.userData.independent=true
  const fans=[-1,1].map(s=>{
    const hinge=joint(brooch,s*.055,0,0),gold=batcher(hinge)
    for(let i=0;i<3;i++){
      const a=s*(1.081+i*.364)
      const x=.058*Math.sin(a),y=.058*Math.cos(a)
      gold.put('gem',0xeab466,x,y,.005,.022,.065-i*.006,.012,0,0,-a)
      gold.put('gem',i===1?0x803d54:0x1a4c67,x,y,-.001,.014,.049-i*.006,.009,0,0,-a)
    }
    gold.flush()
    const pearl=mesh(hinge,'bud',lit(0x96ffec),s*.085,.01,-.009,.014)
    return {hinge,pearl,s}
  })
  const chain=joint(brooch,0,-.061,0)
  chain.name='Nyx pendant'
  // The link sits on a pin in the lower rim. Leave the middle clear
  // when the coat flexes toward the pendant in a turn.
  mesh(chain,'post',silver,0,-.018,.017,.005,.046,.005).rotation.x=Math.PI/2
  mesh(chain,'hoop',silver,0,-.04,0,.015,.022,.033)
  mesh(chain,'gem',lit(0xffd6ad),0,-.098,0,.019,.036,.012)
  batchRig(chain)
  return (t,level,glide,turn)=>{
    brooch.visible=level>=5
    if(!brooch.visible)return
    for(const {hinge,pearl,s} of fans){
      hinge.rotation.z=s*(.27-.51*glide)
      hinge.rotation.y=s*(.072+.28*glide)
      pearl.visible=level>=10
    }
    chain.visible=level>=12
    chain.rotation.z=.133*Math.sin(t*4.1)-.41*turn
  }
}
// Turn a skirt, a cuff or the collar over and it is violet silk, watered like
// the brocade it backs and sewn with a few pale stars. Every cut of the coat
// has its good side out, so the back of a face is always the lining. Hardly
// any light finds its way down inside a collar: `deep` is how high the cloth
// stands there, and nought for the cuts that open to the evening.
function silkLining(shader,deep){
  shader.uniforms.deep={value:deep}
  shader.fragmentShader='uniform float deep;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
    #include <map_fragment>
    float hollow=1.;
    if(!gl_FrontFacing){
      if(deep>0.)hollow=mix(.05,.62,smoothstep(.3,1.,vMapUv.y/deep));
      float weave=smoothstep(.015,.2,sampledDiffuseColor.r);
      diffuseColor.rgb=mix(vec3(.085,.018,.27),vec3(.36,.1,.78),weave*.75);
      vec2 cell=vMapUv*7.,home=floor(cell),off=fract(cell)-.5;
      float chance=fract(sin(dot(home,vec2(12.989,78.233)))*43758.545);
      off+=.44*vec2(chance-.5,fract(chance*7.31)-.5);
      vec2 ray=abs(off);
      float star=(1.-smoothstep(.004,.030,ray.x*ray.y*26.+.09*dot(ray,ray)*3.))*(1.-smoothstep(.05,.17,length(off)))*step(.55,chance);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.92,.74,.95),.8*star);
    }
  `).replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    if(!gl_FrontFacing)roughnessFactor=.4;
  `).replace('#include <opaque_fragment>',`
    #include <opaque_fragment>
    gl_FragColor.rgb*=hollow;
  `)
}
function brocade(){
  const map=texture(512,(c,n)=>{
    const rnd=random(97)
    c.fillStyle='#2a2032';c.fillRect(0,0,n,n)
    // Slanted warp and weft sit under the raised jacquard, like a twill.
    for(let i=-n;i<n;i+=3){
      c.beginPath();c.moveTo(i,0);c.lineTo(i+n,n)
      c.strokeStyle='#edcbd417';c.lineWidth=.73;c.stroke()
      c.beginPath();c.moveTo(i,.89);c.lineTo(i+n,n+.89)
      c.strokeStyle='#16051963';c.stroke()
    }
    for(let i=0;i<4;i++)for(let j=0;j<4;j++){
      c.save();c.translate(64+i*128,64+j*128);c.rotate((j+i)%2*Math.PI)
      c.lineCap='round'
      for(const s of [-1,1]){
        c.save();c.scale(s,1)
        c.fillStyle='#4e3a51';c.strokeStyle='#664c68';c.lineWidth=2
        c.beginPath();c.moveTo(0,66);c.bezierCurveTo(-6,12,70,10,44,-29)
        c.bezierCurveTo(26,-57,-8,-12,21,-11);c.bezierCurveTo(36,-11,32,-32,21,-24);c.stroke()
        c.beginPath();c.moveTo(0,34);c.bezierCurveTo(46,-11,-10,-9,18,-39)
        c.bezierCurveTo(-1,-34,2,1,0,34);c.fill()
        for(let k=0;k<3;k++){
          c.save();c.translate(16+k*12,43-k*9);c.rotate(-k*.31)
          c.beginPath();c.moveTo(0,0);c.bezierCurveTo(8,-9,22,-8,32,-4)
          c.bezierCurveTo(26,-2,14,9,0,0);c.fill()
          c.strokeStyle='#b987826d';c.lineWidth=1.05
          c.beginPath();c.moveTo(1,0);c.quadraticCurveTo(11,-4,22,-4);c.stroke()
          c.restore()
        }
        c.beginPath();c.moveTo(0,-62);c.quadraticCurveTo(31,-45,61,-60);c.stroke()
        c.fillStyle='#705365'
        for(let b=0;b<6;b++){
          const x=b*6.6+6,y=-55+.004*x*(41-x)
          c.beginPath();c.ellipse(x,y,1.18,2.52,x*.026,0,tau);c.fill()
        }
        c.restore()
      }
      c.beginPath();c.moveTo(0,-44);c.lineTo(6,-27);c.lineTo(0,-12);c.lineTo(-6,-27);c.closePath();c.fill()
      c.strokeStyle='#a8818394';c.lineWidth=1.05;c.stroke()
      c.fillStyle='#977684'
      c.beginPath();c.ellipse(0,-28,1.55,5,0,0,tau);c.fill()
      // A silver weft crosses the upright diamond. Use the same threads
      // in the relief map so they catch the light along the folded cuffs.
      c.beginPath();c.moveTo(-14,-28);c.lineTo(0,-30);c.lineTo(14,-28);c.lineTo(0,-26)
      c.closePath();c.fillStyle='#dfbea685';c.fill()
      c.restore()
    }
    for(let i=0;i<31500;i++){
      c.fillStyle=rnd()<.5?'#f3bfc616':'#08061140'
      c.fillRect(rnd()*n,rnd()*n,1,2)
    }
  })
  map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4
  function panel(x,y,deep=0){
    const m=map.clone();m.repeat.set(x,y)
    const cloth=new T.MeshStandardMaterial({map:m,roughness:.76,side:T.DoubleSide,bumpMap:m,bumpScale:.0028})
    cloth.onBeforeCompile=shader=>silkLining(shader,deep)
    return cloth
  }
  return {upper:panel(1.11,1.16),skirt:panel(1.81,1.23),sleeve:panel(.97,.57),collar:panel(2.26,.42,.42)}
}
// The left of the coat is cut in a mirror. Sew it the other way round, so that
// the good side of the cloth faces out on both.
function surface(g,point,cloth,cols=28,rows=12,mirrored=false){
  const coords=[],uv=[],indices=[]
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const k=coords.length/3
    coords.push(...point(i/cols,j/rows).toArray());uv.push(i/cols,1-j/rows)
    if(i*j)mirrored?indices.push(k-cols-2,k,k-1,k-cols-2,k-cols-1,k):indices.push(k-cols-2,k-1,k,k-cols-2,k,k-cols-1)
  }
  const geo=new T.BufferGeometry()
  geo.setIndex(indices)
  geo.setAttribute('position',new T.Float32BufferAttribute(coords,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals()
  return mesh(g,geo,cloth)
}
// One shared thread material batches the dark braid, binding and stitches
// together at each joint, including the skinned tails of the frock coat.
const thread=new T.MeshStandardMaterial({vertexColors:true,roughness:.71})
function embroider(g,geometry,tint){
  const c=rgb(tint),data=new Float32Array(geometry.attributes.position.count*3)
  for(let i=0;i<data.length;i+=3)c.toArray(data,i)
  geometry.setAttribute('color',new T.BufferAttribute(data,3))
  mesh(g,geometry,thread)
}
function trim(g,curve,radius,tint=seam){
  const path=new T.CatmullRomCurve3(Array.from({length:17},(_,i)=>curve(i/16)))
  embroider(g,new T.TubeGeometry(path,25,radius,6),tint)
}
// Catch a thin line of moonlight along the binding at regular stitches.
function stitch(g,curve,count){
  const pos=[],uv=[],indices=[]
  const d=v(),across=v(),normal=v(),up=v(0,1,0)
  for(let i=0;i<count;i++){
    const p=curve((i+.17)/count),q=curve((i+.8)/count)
    d.subVectors(q,p).normalize()
    across.crossVectors(Math.abs(d.y)>.96?v(0,0,1):up,d).normalize()
    normal.crossVectors(d,across)
    const base=pos.length/3
    for(const point of [p,q])for(let k=0;k<4;k++){
      const angle=k*Math.PI*.5
      pos.push(...point.clone().addScaledVector(normal,.00185*Math.cos(angle)).addScaledVector(across,.00185*Math.sin(angle)).toArray())
      uv.push(0,0)
    }
    for(let k=0;k<4;k++){
      const a=base+k,b=base+(k+1)%4
      indices.push(a,a+4,b,b,a+4,b+4)
    }
  }
  const gStitch=new T.BufferGeometry()
  gStitch.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  gStitch.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  gStitch.setIndex(indices);gStitch.computeVertexNormals()
  embroider(g,gStitch,stitching)
}
// Alternate stars and little lozenges of satin stitch. Sink the ends of
// each thread into its neighbouring cloth vertices, leaving a raised knot.
function starBorder(g,point,u,t,cols,count,side=1){
  const pos=[],colors=[],index=[]
  function add(p,tint){
    pos.push(...p.toArray());colors.push(...rgb(tint).toArray())
  }
  for(let i=0;i<count;i++){
    const x=(u+3*i)/cols,o=pos.length/3,small=i%2===0
    const center=point(x,t)
    const along=point(x+1/cols,t).sub(center),down=point(x,t+1/12).sub(center)
    const out=down.cross(along).normalize().multiplyScalar(side)
    center.addScaledVector(out,small?.003:.006)
    add(center,small?0xc68f8b:0xffdda6)
    const n=small?4:8
    for(let j=0;j<n;j++){
      const a=j*tau/n,r=small?.42:j%2?.36:1
      const tip=point(x+side*r*Math.cos(a)/cols,t-r*Math.sin(a)/12)
      add(tip.addScaledVector(out,-.001),small?seam:j%2?0x8e5660:0xe9bf96)
      index.push(o,o+1+j,o+1+(j+1)%n)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setIndex(index)
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setAttribute('uv',new T.BufferAttribute(new Float32Array(pos.length/3*2),2))
  geo.computeVertexNormals()
  mesh(g,geo,thread)
}
// Stars sewn on as knots and joined by single strands of moon-coloured
// thread. `point` lays them on whatever cut of the coat they belong to.
//   stars  [across, down, size]    lines  pairs of stars to join
function constellation(g,point,stars,lines,side){
  const pos=[],colors=[],index=[],uv=[]
  const at=stars.map(([u,f])=>point(u,f)),out=stars.map(([u,f],i)=>
    point(u,f+.02).sub(at[i]).cross(point(u+.02,f).sub(at[i])).normalize().multiplyScalar(side))
  stars.forEach(([u,f,size],i)=>{
    const across=point(u+.02,f).sub(at[i]).normalize(),up=out[i].clone().cross(across),o=pos.length/3
    pos.push(...at[i].clone().addScaledVector(out[i],.0062).toArray());colors.push(...rgb(0xfff6dc).multiplyScalar(1.7).toArray());uv.push(0,0)
    for(let j=0;j<16;j++){
      const a=j*tau/16,r=size*(j%2?.2:j%4?.5:1)
      pos.push(...at[i].clone().addScaledVector(across,r*Math.cos(a)).addScaledVector(up,r*Math.sin(a)).addScaledVector(out[i],.0022).toArray())
      colors.push(...rgb(j%2?0x9a6a8e:0xffdcae).multiplyScalar(1.25).toArray());uv.push(0,0)
      index.push(o,o+1+j,o+1+(j+1)%16)
    }
  })
  const knots=new T.BufferGeometry()
  knots.setIndex(index)
  for(const [name,data,size] of [['position',pos,3],['color',colors,3],['uv',uv,2]])knots.setAttribute(name,new T.Float32BufferAttribute(data,size))
  knots.computeVertexNormals();mesh(g,knots,thread)
  for(const [i,j] of lines){
    // Stop short of each knot, and follow the cloth in between.
    const [a,b,m]=stars[i],[c,d,n]=stars[j],gap=.9/at[i].distanceTo(at[j])
    const strand=Array.from({length:6},(_,k)=>{
      const f=T.MathUtils.lerp(gap*m,1-gap*n,k/5),u=a+(c-a)*f,h=b+(d-b)*f
      return point(u,h).addScaledVector(out[i],.0024)
    })
    embroider(g,new T.TubeGeometry(new T.CatmullRomCurve3(strand),7,.0022,4),0xa594d8)
  }
}
// The buttons share the clasp's concentric stamp. The larger setting
// has a fluted channel and a deeper seat for the illuminated stone.
// On the waistcoat each button is a night of the moon instead of a star:
// `night` is where its shadow ends, from 1 for new to -1 for full.
function buttonDie(clasp=false,night=null){
  const pos=[],colors=[],index=[],segments=clasp?48:24
  function add(x,y,z,color){
    pos.push(x,y,z);colors.push(...rgb(color).toArray())
  }
  const rings=clasp?[[.81,-1.13,0x482535],[1,.19,0xa76952],[.965,.34,0xffdfae],
    [.89,.392,0xe3ad86],[.825,.28,0x613557,true],[.762,.38,0xd58b63],[.723,.608,0xffe5bd],
    [.67,.501,0xc87856],[.63,.409,0x332647]]:
    [[.24,-.32,0x463344],[.86,-.055,0x695267],[1,.139,0xbaa4bb],
    [.936,.272,0xffdad0],[.77,.401,0x82637c],[.713,.53,0xf8d8ca],[.631,.464,0xb69faf],
    [.571,.348,0x594455],[.002,.368,0x4e4057]]
  for(const [r,z,c,ribbed] of rings){
    const o=pos.length/3
    for(let i=0;i<segments;i++){
      const a=tau*i/segments
      const flute=ribbed&&i%3===0
      add(r*Math.cos(a),r*Math.sin(a),flute?.469:z,flute?0xffdbad:c)
      if(o){
        const j=o+i,k=o+(i+1)%segments
        index.push(j-segments,k-segments,j,k-segments,k,j)
      }
    }
  }
  const o=pos.length/3
  if(clasp){
    add(0,0,.409,0x251b39)
    for(let i=0;i<segments;i++)index.push(o,o-segments+i,o-segments+(i+1)%segments)
  }else if(night!==null){
    for(let i=0;i<=10;i++){
      const y=Math.cos(i*Math.PI/10),x=Math.sin(i*Math.PI/10)
      for(let j=0;j<3;j++){
        const u=T.MathUtils.lerp(x,night*x,j/2)
        add(.6*u,.6*y,.4+.27*Math.sqrt(Math.max(0,1-u*u-y*y)),j===2?0xe9c9cf:0xfff6e2)
        if(i&&j)index.push(o+3*i+j-4,o+3*i+j,o+3*i+j-1,o+3*i+j-4,o+3*i+j-3,o+3*i+j)
      }
    }
  }else{
    add(0,0,.658,0xfff9cf)
    for(let i=0;i<16;i++){
      const a=i*tau/16,r=i%2?.168:i%4?.41:.604
      add(r*Math.cos(a),r*Math.sin(a),.408,i%2?0xb294ae:0xffe7cb)
      index.push(o,o+1+i,o+1+(i+1)%16)
    }
  }
  const g=new T.BufferGeometry()
  g.setIndex(index)
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.computeVertexNormals()
  return g
}
// Cut the star from one piece of amber. A shallow table breaks into
// sixteen facets, with longer rays on the vertical and horizontal axes.
function starCut(){
  const pos=[0,0,.027],colors=rgb(0xfff9d4).toArray(),index=[]
  for(let i=0;i<16;i++){
    const a=i*tau/16,x=Math.cos(a),y=Math.sin(a)
    const r=i%2?.019:i%4?.034:.047
    pos.push(x*.011,y*.011,.027,x*r,y*r,.018,x*r*1.08,y*r*1.08,.008)
    colors.push(...rgb(0xffe4a7).toArray(),...rgb(i%2?0xc74932:0xffbc6b).toArray(),...rgb(0x832740).toArray())
    const j=1+3*i,k=1+3*((i+1)%16)
    index.push(0,j,k,j,j+1,k,k,j+1,k+1,j+1,j+2,k+1,k+1,j+2,k+2)
  }
  const g=new T.BufferGeometry()
  g.setIndex(index)
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.computeVertexNormals()
  return g
}
const die=buttonDie(),nights=[.5,0,-1].map(night=>buttonDie(false,night))
function button(g,at,angle=0,size=.024,face=die){
  const part=mesh(g,face,engraving,...at.toArray(),size)
  part.rotation.y=angle
  return part
}
// A watch hangs in his pocket for a town where every clock has stopped. Its
// chain swings from the waistcoat between two points that do not move.
function watchChain(body){
  const from=v(-.05,.955,.181),to=v(.112,.93,.17),drop=v(.031,.93,.186)
  const swag=joint(body,...from.clone().lerp(to,.5).toArray()),link=new T.TorusGeometry(.0062,.00155,4,8)
  const lay=(a,b,sag,n)=>{
    for(let i=0;i<n;i++){
      const f=(i+.5)/n,p=a.clone().lerp(b,f),part=mesh(swag,link,silver)
      p.y-=4*sag*f*(1-f);p.z+=.014*Math.sin(f*Math.PI);part.position.copy(p).sub(swag.position)
      const d=b.clone().sub(a);d.y-=4*sag*(1-2*f)
      part.quaternion.setFromUnitVectors(v(1,0,0),d.normalize())
      part.rotateX(i%2?1.35:.25);part.scale.set(1.4,1,1)
    }
  }
  lay(from,to,.062,15);lay(from.clone().add(v(.004,-.004,0)),drop.clone().add(v(0,-.036,.006)),.012,8)
  // The fob is a crescent, cut from the same silver.
  const crescent=new T.Shape()
  crescent.absarc(0,0,.017,.62,-.62+tau,false);crescent.absarc(.0078,0,.0125,-.92+tau,.92,true)
  const cut=new T.ExtrudeGeometry(crescent,{depth:.004,bevelEnabled:true,bevelSize:.0015,bevelThickness:.0015,bevelSegments:1,curveSegments:9})
  cut.setIndex([...cut.attributes.position.array.keys()].slice(0,cut.attributes.position.count))
  const fob=mesh(swag,cut,silver)
  fob.position.copy(drop).add(v(-.001,-.056,.009)).sub(swag.position);fob.rotation.z=.5
  return swag
}
function sleeve(g,cloth,s,length,width,cuff){
  const fabric=(u,t)=>{
    const a=u*tau
    const crease=Math.sin(29*t+Math.sin(a*2)+3*Math.cos(a))*.005*Math.sin(Math.PI*t)
    const r=width*(1+.15*Math.cos(t*5.7)+.021*Math.sin(6*a+t))+crease
    return v(r*Math.sin(a),.017-t*(length+.037),r*Math.cos(a))
  }
  surface(g,fabric,cloth,28,20)
  if(!cuff){
    mesh(g,'orb',cloth,0,-.017,0,.116,.103,.12)
    return
  }
  const band=(u,f)=>{
    const a=u*tau,r=.105+.009*f+.004*Math.sin(f*Math.PI)
    return v(r*Math.sin(a),-length+.121-.129*f+s*.014*Math.sin(a),r*Math.cos(a))
  }
  surface(g,band,cloth)
  starBorder(g,band,11,.5,28,3)
  for(const h of [0,.07,.94,1])trim(g,u=>band(u,h),.004,h===0||h===1?braid:seam)
  stitch(g,u=>band(u,.155),30)
  for(const side of [-1,1]){
    trim(g,t=>band(.17*s+.166*side*t,.5+.147*Math.sin(t*tau)),.0043,braid)
    trim(g,t=>band(.17*s+.11*side*t,.5+.208*Math.sin(t*Math.PI)),.0026)
  }
  button(g,band(.17*s,.47),s*1.07,.026)
}
function limb(g,y,xr,yr,zr,col,tip,count){
  const fur=latitudes(17,24,(t,a)=>{
    const f=Math.sin(t*Math.PI)
    return [v(xr*f*Math.sin(a),y-yr*Math.cos(t*Math.PI),zr*f*Math.cos(a)),rgb(tip).lerp(rgb(col),t)]
  })
  comb(mesh(g,fur,velvet),count,658,(d,p)=>{d.set(.3*p.x,-1,-.27);return .023})
}
// Round the toes into the ankle, with short fur swept over the forward edge.
// The underside pad is part of the toe so the nap can stop at its seam.
function pawFur(g,x,y,z,width,height,depth,seed){
  const heel=seed===0
  const fur=latitudes(heel?14:10,heel?18:14,(t,a)=>{
    const b=Math.sin(t*Math.PI),u=Math.sin(a)*b,h=-Math.cos(t*Math.PI),w=Math.cos(a)*b
    const point=v(x+width*u,y+height*h,z+depth*w)
    const coat=rgb(0x211629).lerp(rgb(heel?0x362a3e:0x463445),.48+.45*h+.07*w)
    const pad=1-T.MathUtils.smoothstep(h,-.84,-.7)
    const sole=rgb(0x633a54).lerp(rgb(0xaf7884),pad*(.86+.14*w))
    coat.lerp(sole,pad)
    return [point,coat]
  })
  comb(mesh(g,fur,velvet),heel?649:212,67+seed,(d,p,t)=>{
    d.set((p.x-x)*2.33,-.52,1)
    return t<.24?0:heel?.016:.009
  })
}
export function legRig(body,s){
  const leg=joint(body,s*.142,.597,0),shin=joint(leg,0,-.279,0)
  leg.rotation.order='ZXY'
  return {s,leg,shin,paw:joint(shin,0,-.279,0)}
}
export function limbs(body,cloth,s){
  const {leg,shin,paw}=legRig(body,s)
  limb(leg,-.143,.126,.225,.136,0x35283c,0x21192b,1311)
  limb(shin,-.139,.104,.19,.107,0x211729,0x362739,1503)
  pawFur(paw,0,.009,.029,.119,.087,.142,0)
  for(let j=-1;j<=1;j++)pawFur(paw,j*.061,-.013,.141-.022*j*j,.055,.061,.077,j+2)
  const arm=joint(body,s*.246,1.241,0),elbow=joint(arm,0,-.278,0)
  sleeve(arm,cloth.sleeve,s,.278,.099,false)
  mesh(elbow,'orb',cloth.sleeve,0,-.016,0,.106,.109,.105)
  sleeve(elbow,cloth.sleeve,s,.246,.091,true)
  const wrist=joint(elbow,0,-.255,0)
  limb(wrist,-.057,.078,.11,.062,0x1c1526,0x34243a,514)
  // A softly notched palm and thumb pad share the wrist's fur material,
  // so their painted edges stay in the same batch as the rest of the paw.
  mesh(wrist,latitudes(16,24,(t,a)=>{
    const b=Math.sin(Math.PI*t),u=b*Math.sin(a),front=b*Math.cos(a),h=-Math.cos(Math.PI*t)
    const notch=.23*(1-T.MathUtils.smoothstep(Math.abs(u),0,.55))*Math.max(0,h)
    return [v(.044*u,-.083+.034*(h-notch),.052+.015*front),
      rgb(0x59374f).lerp(rgb(0xb58098),T.MathUtils.smoothstep(front,0,1))]
  }),velvet)
  const fingers=[]
  for(let i=-1;i<=1;i++){
    const finger=joint(wrist,i*.044,-.115+.014*i*i,.015)
    const digit=latitudes(13,16,(t,a)=>{
      const b=Math.sin(t*Math.PI),h=-Math.cos(Math.PI*t),u=b*Math.sin(a),front=b*Math.cos(a)
      const pad=T.MathUtils.smoothstep(front-.45*h,.883,1.02)
      return [v(.029*u,-.035+.061*h,.033*front+.004*pad),rgb(0x352537).lerp(rgb(0xa67287),pad)]
    })
    mesh(finger,digit,velvet)
    fingers.push(finger)
  }
  const thumb=latitudes(16,24,(t,a)=>{
    const b=Math.sin(Math.PI*t),h=-Math.cos(Math.PI*t),front=b*Math.cos(a)
    const pad=T.MathUtils.smoothstep(front-.4*h,.86,1.035)
    return [v(.035*b*Math.sin(a),.064*h,.038*front+.003*pad),
      rgb(0x3a2b40).lerp(rgb(0xa67287),pad)]
  })
  // The thumb sits on the leading edge when the palm faces the hip.
  mesh(wrist,thumb,velvet,s*.063,-.076,.037).rotation.z=s*.61
  return {s,leg,shin,paw,arm,elbow,wrist,fingers}
}
export function tailoring(body){
  const cloth=brocade(),tails=[]
  const measure=[[.58,.245,.195],[.70,.241,.183],[.865,.225,.178],[1.04,.245,.196],[1.22,.277,.205],[1.302,.231,.17],[1.361,.159,.14]]
  mesh(body,'orb',lining,0,.74,0,.241,.233,.182)
  mesh(body,'orb',lining,0,1.34,0,.178,.165,.144)
  mesh(body,'post',lining,0,1.344,0,.206,.084,.17)
  for(const s of [-1,1]){
    mesh(body,'orb',0x1e1929,s*.062,1.326,.185,.074,.043,.037).rotation.z=s*.41
    trim(body,t=>v(s*(.024+.055*t),1.329-.093*t,.163+.015*t),.012,lining)
  }
  mesh(body,'orb',braid,0,1.33,.206,.033,.037,.019)
  button(body,v(0,1.33,.223),0,.013)
  const vest=(u,t)=>{
    const a=(u-.5)*tau,y=1.336-(.736+.048*Math.sin(4*a)**2)*t
    const [w,r]=profile(measure,y)
    return v(w*Math.sin(a),y,r*Math.cos(a))
  }
  surface(body,vest,new T.MeshStandardMaterial({color:0x291d2d,side:T.DoubleSide,roughness:.86}),40,24)
  trim(body,u=>vest(u,1),.005)
  trim(body,t=>vest(.5,t),.004,braid)
  const fob=watchChain(body)
  for(const s of [-1,1]){
    for(let i=0;i<5;i++){
      const y=.68+i*.135,[w,r]=profile(measure,y),x=.053*s
      // From a thin crescent to the full moon and back again.
      const moon=button(body,v(x,y,r*Math.sqrt(1-(x/w)**2)+.002),s*.175,.024,nights[2-Math.abs(i-2)])
      if(i<2)moon.rotation.z=Math.PI
    }
    // The folded collar rises beside the cheeks, dipping beneath the chin.
    const collar=(u,t)=>{
      const a=.48+u*2.661
      const point=.045*(1-T.MathUtils.smoothstep(u,0,.095))
      const rise=.061*T.MathUtils.smoothstep(u,0,.3)-.043*T.MathUtils.smoothstep(u,.45,1)
      const r=.202+(.174+point)*(1-t)**1.73
      return v(s*r*Math.sin(a),1.212+(.235+rise+.013*Math.cos(a))*(1-t),r*.86*Math.cos(a)-.023)
    }
    // The collar stands on its own seam, so a gust can worry it.
    const stand=joint(body,0,1.212,-.05),ruff=joint(stand,0,-1.212,.05)
    surface(ruff,collar,cloth.collar,36,12,s<0)
    starBorder(ruff,collar,4,.25,36,11,s)
    // Turn the collar cloth over its rounded top edge, leaving a bound lip.
    surface(ruff,(u,t)=>{
      const p=collar(u,0)
      const k=1-.068*Math.sin(t*Math.PI/2)
      p.x*=k;p.z=(p.z+.023)*k-.023;p.y+=.006*Math.sin(t*Math.PI)-.01*t*t
      return p
    },cloth.collar,36,4,s<0)
    trim(ruff,u=>collar(u,0),.005)
    trim(ruff,u=>collar(u,.057),.004,braid)
    stitch(ruff,u=>collar(u,.108),44)
    trim(ruff,t=>collar(0,t),.006)
    trim(ruff,t=>collar(.018+.041*Math.sin(t*Math.PI),.041+.83*t),.003)
    const front=(u,t)=>{
      const y=1.35-.49*t,[w,r]=profile(measure,y)
      const a=.355+.082*(1-t)+u*(Math.PI-.355-.082*(1-t))
      const lapel=.079*(1-t)**3*(1-u)+.009*Math.sin(34*u+4*t)*Math.sin(Math.PI*t)
      return v(s*(w+.015+lapel)*Math.sin(a),y,(r+.012+lapel)*Math.cos(a))
    }
    surface(body,front,cloth.upper,32,20,s<0)
    trim(body,t=>front(0,t),.007)
    trim(body,t=>front(.025,t),.003,braid)
    trim(body,t=>front(.825-.055*Math.sin(t*Math.PI),t),.005,braid)
    stitch(body,t=>front(.791-.055*Math.sin(t*Math.PI),t),23)
    // Contour the back yoke toward a jewelled clasp and the tiny belt tab.
    trim(body,t=>front(.64+.36*t,.224+.192*Math.sin(t*1.55)),.0049)
    trim(body,t=>front(.66+.34*t,.241+.227*Math.sin(t*1.55)),.0035,braid)
    for(const side of [-1,1]){
      trim(body,t=>front(.713+.287*t,.901+.036*side+.055*Math.sin(t*2.13)),.0048)
    }
    button(body,front(.819,.956),s*2.68,.018)
    for(let i=0;i<5;i++){
      const f=.242+.159*i
      for(const sign of [-1,1]){
        trim(body,u=>front(.022+.22*u,f+.024*sign*Math.sin(u*Math.PI)-.032*u),.0065,braid)
      }
      button(body,front(.037,f),s*.42,.014)
    }
    const side=joint(body,s*.134,.876,0)
    Object.assign(side.userData,{collar:stand,fob:s>0?fob:null})
    const hem=(u,f)=>{
      // The vent opens towards the hem, one panel either side of the brush.
      const a=.355+u*2.78+f*f*(.185-.32*u-.33*u**4)
      const drop=.606+.081*Math.cos(a)**2-.092*Math.max(0,Math.cos(a))**3
      const fold=f*f*(.023*Math.sin(19*u+1.4*f)+.015*Math.cos(34*u-.36*f))
      const w=.239+.333*f**1.58+fold,r=.19+.295*f**1.67+fold
      return v(s*(w*Math.sin(a)-.134),-drop*f,r*Math.cos(a)-.097*f*f)
    }
    // Find the way back from any stitch to its place on the panel, so that
    // pockets and piping hang from the same threads as the cloth below them.
    const locate=p=>{
      let f=.5,u=.5
      for(let i=0;i<9;i++){
        const a=Math.atan2((s*p.x+.134)/(.239+.333*f**1.58),(p.z+.097*f*f)/(.19+.295*f**1.67))
        f=T.MathUtils.clamp(-p.y/(.606+.081*Math.cos(a)**2-.092*Math.max(0,Math.cos(a))**3),0,1)
        u=T.MathUtils.clamp((a-.355-f*f*(.185-.33*u**4))/(2.78-.32*f*f),0,1)
      }
      return [u,f]
    }
    side.userData.cut={at:hem,locate,side:s}
    surface(side,hem,cloth.skirt,48,24,s<0)
    for(const f of [.966,1])trim(side,u=>hem(u,f),.0049)
    stitch(side,u=>hem(u,.942),63)
    stitch(side,f=>hem(.034,f),23)
    for(const u of [0,.015,.992])trim(side,f=>hem(u,f),.005)
    // The sky of the first night is sewn over the skirts and opens when they
    // fly: a fox on his left, looking back at the moon it follows on his right.
    constellation(side,hem,s>0?
      [[.5,.33,.02],[.6,.49,.026],[.7,.42,.018],[.79,.55,.03],[.89,.48,.018],[.71,.7,.022],[.58,.77,.018],[.86,.78,.025]]:
      [[.9,.36,.02],[.81,.49,.026],[.7,.43,.018],[.62,.55,.03],[.5,.46,.018],[.7,.69,.022],[.82,.78,.025],[.56,.77,.018]],
      [[0,1],[1,2],[2,3],[3,4],[3,5],[5,6],s>0?[3,7]:[5,7]],s)
    // Embroidered scrolls turn up from the bound hem. The same panel bones
    // also drive the trim, even when the coat flares out in a Koi Leap.
    trim(side,t=>hem(.017+.136*t,.964-.125*Math.sin(t*Math.PI)-.006*t),.0046,braid)
    trim(side,t=>hem(.03+.083*t,.952-.083*Math.sin(t*Math.PI)),.003)
    trim(side,t=>hem(.024+.034*Math.sin(t*Math.PI),.933-.31*t),.0038)
    trim(side,t=>hem(1-.26*t,.968-.149*(1-t)**2),.0038,braid)
    // Fold the flap into the panel along the top and turn all three
    // exposed edges back into the fabric. The piping follows those folds.
    const pocket=(u,f,fold=0)=>{
      const a=.075+u*.283,h=.24+f*(.128+.038*Math.sin(u*Math.PI))-.055*u
      const p=hem(a,h),lift=(.002+.025*Math.sin(f*Math.PI*.5))*(1-fold)-.003*fold
      p.x+=s*Math.sin(.355+2.78*a)*lift;p.z+=Math.cos(.355+2.78*a)*lift
      return p
    }
    surface(side,pocket,cloth.sleeve,16,6,s<0)
    surface(side,(u,t)=>pocket(u,1,t),cloth.sleeve,16,1,s<0)
    for(const edge of [0,1]){
      surface(side,(t,f)=>pocket(edge,f,t),cloth.sleeve,1,6,s<0)
      trim(side,u=>pocket(u,edge),.004)
      trim(side,f=>pocket(edge,f),.003,braid)
    }
    stitch(side,u=>pocket(u,.14),13)
    button(side,pocket(.42,.65),s*.96,.021)
    tails.push(side)
  }
  const amber=new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.25,
    emissive:0xffad65,emissiveIntensity:.62})
  mesh(body,buttonDie(true),engraving,0,1.119,-.22,.087,.087,.027).rotation.y=Math.PI
  mesh(body,starCut(),amber,0,1.119,-.22).rotation.y=Math.PI
  return {tails,cloth}
}
