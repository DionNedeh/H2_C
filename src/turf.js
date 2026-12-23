import * as T from 'three'
import {tau} from './motion.js'
import {random} from './art.js'
import {localLights} from './lamplight.js'
import {stirSource,intoLeaf,windy,lensFade} from './breeze.js'

// What lies on Vesper's ground and what grows out of it close to the eye.
const {smoothstep:fade,clamp}=T.MathUtils
// The survey reaches over the whole height field, four readings to a metre.
export const plot={x:-70,z:-94,w:136,d:130,step:.25}
const across=Math.round(plot.w/plot.step),down=Math.round(plot.d/plot.step)

// Two pages of small things strewn flat. Each petal or leaf has a shade and a
// place in the order in which they fall, so that a thin scatter and a deep
// drift are the same page read at another depth. Both pages tile.
const pages={}
function strew(name,size,sow){
  if(pages[name])return pages[name]
  const data=new Uint8Array(size*size*4)
  for(let i=0;i<data.length;i+=4)data[i+1]=data[i+3]=255
  // Stamp a shape by its own outline, in a frame turned to its heading.
  function stamp(channel,cx,cy,r,turn,order,shade){
    const c=Math.cos(turn),s=Math.sin(turn),reach=Math.ceil(r*1.1)
    for(let j=-reach;j<=reach;j++)for(let i=-reach;i<=reach;i++){
      const x=Math.floor(cx)+i,y=Math.floor(cy)+j,dx=(x+.5-cx)/r,dy=(y+.5-cy)/r
      const light=shade(dx*c+dy*s,dy*c-dx*s)
      if(light<=0)continue
      const at=4*((y&size-1)*size+(x&size-1))+channel
      data[at]=255*Math.min(1,light);data[at+1]=255*order
    }
  }
  sow(stamp,size)
  const page=pages[name]=new T.DataTexture(data,size,size,T.RGBAFormat)
  page.magFilter=T.LinearFilter;page.minFilter=T.LinearMipMapLinearFilter
  page.wrapS=page.wrapT=T.RepeatWrapping;page.anisotropy=4
  page.generateMipmaps=page.needsUpdate=true
  return page
}
// Wisteria petals in red and green, last autumn's leaves in blue and alpha.
export const fallen=()=>strew('fallen',512,(stamp,size)=>{
  const rnd=random(61417)
  for(let i=0;i<900;i++){
    const wide=.52+.2*rnd(),lit=.62+.36*rnd(),notch=.1+.16*rnd()
    stamp(0,rnd()*size,rnd()*size,(6+4.5*rnd()),rnd()*tau,.03+.94*(1-i/900),(x,y)=>{
      const w=wide*Math.sqrt(Math.max(0,1-x*x))*(1+.34*x),q=Math.abs(y)/w
      if(q>1||x>.94-notch*(1-Math.min(1,q*2.4)))return 0
      // Cupped, with a pale rim and a darker fold.
      return lit*(.7+.3*q*q+.16*x)*(Math.abs(y)<.07?.8:1)
    })
  }
  for(let i=0;i<260;i++){
    const wide=.3+.17*rnd(),lit=.5+.45*rnd()
    stamp(2,rnd()*size,rnd()*size,(12+9*rnd()),rnd()*tau,.03+.94*(1-i/260),(x,y)=>{
      const w=wide*(1-x*x)*(1-.3*x),q=Math.abs(y)/Math.max(.001,w)
      if(q>1)return Math.abs(y)<.035&&x<-.8?lit*.5:0
      const rib=Math.abs(y)<.045||Math.abs(Math.sin(14*(x-.7*Math.abs(y))))<.16
      return lit*(.62+.3*(y>0?1:.55)+.1*x)*(rib?1.24:1)*(1-.28*fade(q,.75,1))
    })
  }
})
// Clover in red and green, star-flowers in blue and alpha.
export const clover=()=>strew('clover',512,(stamp,size)=>{
  const rnd=random(61418)
  for(let i=0;i<360;i++){
    const lit=.5+.45*rnd(),x=rnd()*size,y=rnd()*size,r=11+6*rnd(),turn=rnd()*tau,order=.03+.94*(1-i/360)
    for(let k=0;k<3;k++){
      const a=turn+k*tau/3
      stamp(0,x+r*.58*Math.cos(a),y+r*.58*Math.sin(a),r*.62,a,order,(u,v)=>{
        // A heart with a pale chevron across it.
        const w=.92*Math.sqrt(Math.max(0,1-(u*.94)**2)),q=Math.abs(v)/Math.max(.01,w)
        if(q>1||u>.86-.4*(1-Math.min(1,Math.abs(v)*3)))return 0
        const mark=Math.abs(u-.12+.8*Math.abs(v))<.1
        return lit*(.66+.2*u+.16*(1-q))*(mark?1.5:1)*(Math.abs(v)<.05?.78:1)
      })
    }
  }
  for(let i=0;i<120;i++){
    const lit=.76+.24*rnd(),r=9+7*rnd()
    stamp(2,rnd()*size,rnd()*size,r,rnd()*tau,.03+.94*(1-i/120),(x,y)=>{
      const a=Math.atan2(y,x),d=Math.hypot(x,y),edge=.34+.62*Math.abs(Math.cos(2.5*a))**1.4
      if(d>edge)return 0
      // The heart is told from the petals by being the darkest part.
      return d<.2?.22:lit*(.8+.2*d/edge)
    })
  }
})

// Read the finished garden once: how high grass may grow at each place, how
// many petals and leaves have come down there, and where the last tide or the
// watering can has left a puddle. `paths` measures from the edge of the paving.
export function groundSurvey({height,paths,stones,trees,solids,puddles,still}){
  const data=new Uint8Array(across*down*4),rnd=random(61419)
  // A patchwork of soft noise to break every edge.
  const grid=Float32Array.from({length:64*64},rnd)
  const noise=(x,z)=>{
    const i=Math.floor(x),j=Math.floor(z),u=x-i,w=z-j,a=u*u*(3-2*u),b=w*w*(3-2*w)
    const at=(p,q)=>grid[(q&63)*64+(p&63)]
    return (at(i,j)*(1-a)+at(i+1,j)*a)*(1-b)+(at(i,j+1)*(1-a)+at(i+1,j+1)*a)*b
  }
  for(let j=0,k=0;j<down;j++)for(let i=0;i<across;i++,k+=4){
    const x=plot.x+(i+.5)*plot.step,z=plot.z+(j+.5)*plot.step,y=height(x,z)
    // Most of the plot is open water.
    if(y<-.35)continue
    const d=paths(x,z),h=y-still(x,z)
    const patch=noise(x*.33,z*.33),fine=noise(x*1.7+9,z*1.7)
    // Grass thins to the kerb, to the water and over the salt heath.
    data[k]=255*fade(d,.03,.5)*fade(h,.03,.13)*(1-.34*fade(-x,13,36))*(.5+.75*patch)*(.72+.28*fine)
    // A drift lies along both sides of every kerb, blown out of the middle.
    data[k+2]=255*Math.max(0,.1*fade(d,0,.5)+.24*Math.exp(-((d-.06)**2)*30)-.12+.2*fine)
    data[k+1]=255*.16*Math.exp(-((d+.12)**2)*26)*fade(patch,.35,.8)
  }
  const each=(x,z,r,visit)=>{
    const a=(x-plot.x)/plot.step-.5,b=(z-plot.z)/plot.step-.5,n=r/plot.step
    for(let j=Math.max(0,Math.ceil(b-n));j<=Math.min(down-1,b+n);j++)for(let i=Math.max(0,Math.ceil(a-n));i<=Math.min(across-1,a+n);i++){
      visit(4*(j*across+i),plot.x+(i+.5)*plot.step,plot.z+(j+.5)*plot.step)
    }
  }
  for(const [x,z,s] of trees)each(x,z,5.6*s,(k,u,w)=>{
    const d=Math.hypot(u-x,w-z)/s,edge=paths(u,w),n=noise(u*1.1,w*1.1)
    // Petals fall under the boughs, and are swept against the kerb.
    const under=(1-fade(d,2.2,5.4))*(.16+.5*fade(n,.3,.85)),kerb=Math.exp(-((edge+.1)**2)*13)*(1-fade(d,3.4,5.6))
    // The middle of a path is trodden half clear.
    data[k+1]=Math.min(236,data[k+1]+255*(under*(.38+.24*fade(edge,-.7,.1))+kerb*.5))
    data[k+2]=Math.min(236,data[k+2]+255*(1-fade(d,.8,3.2))*(.22+.5*n)*fade(edge,-.4,.2))
    data[k]*=.2+.8*fade(d,.55,2.4)
  })
  for(const o of solids)each(o.x,o.z,o.r+.4,(k,u,w)=>{data[k]*=fade(Math.hypot(u-o.x,w-o.z),o.r+.02,o.r+.3)})
  for(const {x,z,w:a,d:b,turn} of stones){
    const c=Math.cos(turn),s=Math.sin(turn)
    each(x,z,Math.max(a,b)+.2,(k,u,w)=>{
      const dx=u-x,dz=w-z
      data[k]*=fade(Math.hypot((dx*c-dz*s)/a,(dx*s+dz*c)/b),.8,1.12)
    })
  }
  for(const [x,z,r] of puddles)each(x,z,r*1.5,(k,u,w)=>{
    const a=Math.atan2(u-x,w-z),d=Math.hypot(u-x,w-z)/r
    const rim=.8+.18*Math.sin(2*a+x)+.13*Math.sin(3*a+z)+.3*(noise(u*2.1,w*2.1)-.5)
    data[k+3]=Math.max(data[k+3],255*clamp(1.25*(rim-d)+.5,0,1)*(1-fade(paths(u,w),-.3,-.12)))
  })
  const map=new T.DataTexture(data,across,down,T.RGBAFormat)
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipMapLinearFilter
  map.generateMipmaps=map.needsUpdate=true
  return map
}

// The height field as a picture the grass can read: height, lamplight, shade
// and the distance to a path, at the corners of the ground's own grid.
export function groundRelief(position,edge,lamp,shade,columns){
  const rows=position.count/columns,half=T.DataUtils.toHalfFloat,data=new Uint16Array(position.count*4)
  for(let i=0;i<position.count;i++){
    data[4*i]=half(position.getY(i));data[4*i+1]=half(lamp.getX(i))
    data[4*i+2]=half(shade[i]);data[4*i+3]=half(edge.getX(i))
  }
  const map=new T.DataTexture(data,columns,rows,T.RGBAFormat,T.HalfFloatType)
  map.magFilter=map.minFilter=T.LinearFilter
  map.needsUpdate=true
  return map
}

// The lawn close to the eye is a carpet of single blades. A tile of it is
// built once and laid wherever the camera looks, turned a quarter at a time.
// Each blade finds its own soil, height and colour where it lands, so it
// always stands in the same place however the tiles come and go.
export const tile=3
function weave(density,seed,near){
  const rnd=random(seed),pos=[],root=[],kind=[],index=[]
  const n=Math.round(density*tile*tile),cells=Math.ceil(Math.sqrt(n)),rows=Math.ceil(n/cells)
  // The offset from the root, whose height is a share of the blade's own.
  const put=(x,z,dx,y,dz,...rest)=>{pos.push(dx,y,dz);root.push(x,z);kind.push(...rest);return pos.length/3-1}
  for(let i=0;i<n;i++){
    // One to a cell, so that no part of the tile is bare.
    const x=((i%cells+rnd())/cells-.5)*tile,z=((Math.floor(i/cells)+rnd())/rows-.5)*tile
    const a=rnd()*tau,s=Math.sin(a),c=Math.cos(a),h=.62+.62*rnd(),w=(near?.0085:.017)+.0075*rnd(),bow=(.16+.42*rnd())*h,own=rnd()
    // A blade tapers as it rises, and bows further out toward its tip.
    const at=(u,t)=>put(x,z,bow*t*t*.3*s+u*w*c*(1-.45*t),h*t*(1-.16*t),bow*t*t*.3*c-u*w*s*(1-.45*t),t,own,0)
    const l=at(-1,0),r=at(1,0),tip=at(0,1)
    if(near){
      const m=at(-1,.52),q=at(1,.52)
      index.push(l,r,m,m,r,q,m,q,tip)
    }else index.push(l,r,tip)
  }
  // Star-flowers stand among the blades, a few to a tile.
  for(let i=0;i<(near?13:8);i++){
    const x=(rnd()-.5)*tile,z=(rnd()-.5)*tile,own=rnd(),turn=rnd()*tau,h=.72+.4*rnd(),r=.026+.012*rnd()
    const at=(d,a,y,part)=>put(x,z,d*Math.sin(a),h+y,d*Math.cos(a),.8,own,part)
    index.push(put(x,z,-.004,0,0,0,own,0),put(x,z,.004,0,0,0,own,0),at(0,0,0,0))
    const eye=at(0,0,.012,2)
    for(let k=0;k<5;k++){
      const a=turn+k*tau/5
      index.push(eye,at(r*.72,a-.5,.02,1),at(r*1.3,a,.04,1),eye,at(r*1.3,a,.04,1),at(r*.72,a+.5,.02,1))
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(pos.map((_,i)=>i%3===1?1:0),3))
  g.setAttribute('root',new T.Float32BufferAttribute(root,2))
  g.setAttribute('blade',new T.Float32BufferAttribute(kind,3))
  g.setIndex(index)
  return g
}

const tone=c=>`vec3(${c.toArray().map(v=>v.toFixed(5))})`
// Where the near band ends and the far one takes over, and where that ends.
const stand={value:new T.Vector2(6.4,17)}
function blade(far,relief,survey,[shade,sward,heather]){
  const material=new T.MeshLambertMaterial({side:T.DoubleSide})
  if(far)material.defines={FAR_LAWN:''}
  material.onBeforeCompile=shader=>{
    localLights(shader);windy(shader);lensFade(shader,.2,.75)
    Object.assign(shader.uniforms,{relief:{value:relief},survey:{value:survey},stand})
    shader.vertexShader='attribute vec2 root;attribute vec3 blade;uniform sampler2D relief,survey;uniform vec2 stand;varying vec3 herb;varying float tuftLight;\n'
      +stirSource+intoLeaf+shader.vertexShader.replace('#include <begin_vertex>',`
        vec3 soil=(instanceMatrix*vec4(root.x,0.,root.y,1.)).xyz;
        vec2 cover=(soil.xz-vec2(${plot.x}.,${plot.z}.))/vec2(${plot.w}.,${plot.d}.);
        // The corners of the ground sit in the middle of their texels.
        vec4 land=textureLod(relief,(cover*vec2(340.,325.)+.5)/vec2(341.,326.),0.);
        vec4 strewn=textureLod(survey,cover,0.);
        soil.y=land.x-.022;
        // Two bands of tiles share the lawn. Where the near one ends its
        // blades sink a few at a time, and the wider far ones stand up.
        float away=distance(soil,cameraPosition),own=blade.y,flower=step(.5,blade.z);
        #ifdef FAR_LAWN
          float up=smoothstep(stand.x-1.7,stand.x-.2,away+1.4*own-.7)*(1.-smoothstep(stand.y-4.6,stand.y-.6,away+1.6*own-.8));
        #else
          float up=1.-smoothstep(stand.x-.2,stand.x+1.3,away+1.4*own-.7);
        #endif
        // Every blade has a depth of soil it needs before it will grow.
        float grown=strewn.r*up*step(.06+.34*own*own,strewn.r);
        float tall=(.08+.23*grown)*smoothstep(.02,.12,grown);
        // One with nowhere to grow closes to a point.
        vec3 transformed=vec3(root.x,soil.y+position.y*tall,root.y);
        transformed.xz+=position.xz*smoothstep(.02,.12,grown);
        vec2 blown=breeze(soil.xz,.3*blade.x);
        vec3 shove=(vec3(blown.x,-.35*length(blown),blown.y)*2.3+stir(soil,1.))*blade.x*blade.x*tall;
        transformed+=intoLeaf(instanceMatrix,shove);
        float drift=.5+.25*sin(soil.x*1.3+sin(soil.z))+.25*cos(.5*soil.z+.38*soil.x);
        vec3 sod=mix(mix(${tone(shade)},${tone(sward)},drift),${tone(heather)},.49*smoothstep(11.,38.,-soil.x));
        // Dark at the foot, moonlit at the tip, and paler where it lies over.
        float over=length(blown)*2.4;
        vec3 tip=mix(sod*1.8,vec3(.36,.56,.5),.2+.4*own)*mix(vec3(.82,1.,1.14),vec3(1.2,1.08,.8),own*.8+.2*drift);
        herb=mix(sod*.42,tip,blade.x*(.7+.3*blade.x))*(1.+.75*over*blade.x);
        herb=mix(herb,mix(vec3(.8,.7,.95),vec3(.95,.85,.72),fract(own*7.)),flower);
        herb=mix(herb,vec3(1.,.66,.2),step(1.5,blade.z));
        herb*=land.z;
        herb+=herb*vec3(1.,.44,.13)*land.y*2.4;
        tuftLight=.2+.42*blade.x+.55*flower;
        // A bead of dew here and there, lit for a moment as the air moves it.
        float bead=step(.93,own)*step(.99,blade.x)*(1.-flower);
        herb+=bead*vec3(1.1,1.3,1.5)*pow(max(0.,sin(air.x*1.3+own*900.+soil.x*4.)),14.)*(1.-smoothstep(3.,8.,away));
      `)
    shader.fragmentShader='varying vec3 herb;varying float tuftLight;\n'+shader.fragmentShader
      .replace('#include <color_fragment>','diffuseColor.rgb=herb;')
      // Light a blade by the ground it stands on, whichever way it faces.
      .replace('#include <normal_fragment_begin>','float faceDirection=1.;vec3 normal=normalize(vNormal),nonPerturbedNormal=normal;')
      .replace('#include <opaque_fragment>',`
        #if NUM_DIR_LIGHTS > 0
          float behind=max(0.,-dot(normalize(vViewPosition),directionalLights[0].direction));
          outgoingLight+=herb*directionalLights[0].color*.13*behind*behind*tuftLight;
        #endif
        outgoingLight+=herb*vec3(.46,.5,.66)*tuftLight;
        #include <opaque_fragment>
      `)
  }
  return material
}

// Tiles with next to no soil, such as the water and the plazas, are never
// laid. One with a mere fringe of grass gets it only close to the eye.
export function carpet(parent,{relief,survey,tones,height}){
  const columns=Math.floor(plot.w/tile),rows=Math.floor(plot.d/tile),seen=new T.Sphere(new T.Vector3(),2.7)
  const lie=new Float32Array(columns*rows).fill(-Infinity),lush=new Uint8Array(columns*rows),data=survey.image.data,n=Math.round(tile/plot.step)
  for(let j=0;j<rows;j++)for(let i=0;i<columns;i++){
    let grass=0
    for(let b=0;b<n;b++)for(let a=0;a<n;a++)if(data[4*((j*n+b)*across+i*n+a)]>20)grass++
    if(grass>n*n*.04)lie[j*columns+i]=height(plot.x+(i+.5)*tile,plot.z+(j+.5)*tile)
    lush[j*columns+i]=+(grass>n*n*.13)
  }
  const bands=[[weave(47,61421,true),64],[weave(18,61422,false),132]].map(([shape,most],far)=>{
    const m=new T.InstancedMesh(shape,blade(!!far,relief,survey,tones),most)
    m.name=far?'Vesper · far grass':'Vesper · grass'
    m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    m.receiveShadow=true;m.frustumCulled=false;m.count=0
    m.renderOrder=5
    parent.add(m)
    return Object.assign(m,{laid:Float64Array.from({length:most},()=>-1)})
  })
  const frustum=new T.Frustum(),clip=new T.Matrix4(),c=[1,0,-1,0]
  return (t,camera,light)=>{
    const {x,y,z}=camera.position
    stand.value.set(light?4.8:6.4,light?11.5:17)
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    const reach=stand.value.y+1,i0=Math.max(0,Math.floor((x-plot.x-reach)/tile)),i1=Math.min(columns-1,Math.floor((x-plot.x+reach)/tile))
    const j0=Math.max(0,Math.floor((z-plot.z-reach)/tile)),j1=Math.min(rows-1,Math.floor((z-plot.z+reach)/tile))
    let near=0,far=0,moved=0
    function lay(m,k,id,i,j){
      if(m.laid[k]===id)return 0
      m.laid[k]=id
      const turn=(i*7+j*13+(i*j>>2))&3,a=m.instanceMatrix.array,o=16*k
      a.fill(0,o,o+16)
      a[o]=a[o+10]=c[turn];a[o+8]=c[turn+3&3];a[o+2]=-c[turn+3&3];a[o+5]=a[o+15]=1
      a[o+12]=plot.x+(i+.5)*tile;a[o+14]=plot.z+(j+.5)*tile
      return 1
    }
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
      const id=j*columns+i,h=lie[id]
      if(h===-Infinity)continue
      seen.center.set(plot.x+(i+.5)*tile,h,plot.z+(j+.5)*tile)
      const d=Math.hypot(seen.center.x-x,h-y,seen.center.z-z)
      if(d>reach+1.2||!frustum.intersectsSphere(seen))continue
      if(d<stand.value.x+3.6&&near<64)moved|=lay(bands[0],near++,id,i,j)
      if(lush[id]&&d>stand.value.x-4.2&&far<132)moved|=2*lay(bands[1],far++,id,i,j)
    }
    bands[0].count=near;bands[1].count=far
    bands[0].visible=near>0;bands[1].visible=far>0
    if(moved&1)bands[0].instanceMatrix.needsUpdate=true
    if(moved&2)bands[1].instanceMatrix.needsUpdate=true
  }
}
