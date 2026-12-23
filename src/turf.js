import * as T from 'three'
import {tau} from './motion.js'
import {random} from './art.js'
import {localLights} from './lamplight.js'
import {stirSource,intoLeaf,windy,lensFade,windHeading} from './wind.js'

// What lies on the ground of the isles and what grows out of it close to the
// eye. The numbers that are written out here are Vesper's. A city hands in its
// own, and the same few programs draw all three.
const {smoothstep:fade,clamp}=T.MathUtils
// The survey reaches over the whole height field, four readings to a metre.
export const plot={x:-70,z:-94,w:136,d:130,step:.25}
const across=Math.round(plot.w/plot.step),down=Math.round(plot.d/plot.step)

// Two pages of small things strewn flat. Each petal or leaf has a shade and a
// place in the order in which they fall, so that a thin scatter and a deep
// drift are the same page read at another depth. Both pages tile.
// A page for a lawn that is out of sight can be painted by somebody else, at a
// time that suits. Until then nothing lies there.
const pages={}
function strew(name,size,when,sow){
  if(pages[name]){
    if(!when)pages[name].userData.paint?.()
    return pages[name]
  }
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
  const page=pages[name]=new T.DataTexture(data,size,size,T.RGBAFormat)
  page.magFilter=T.LinearFilter;page.minFilter=T.LinearMipMapLinearFilter
  page.wrapS=page.wrapT=T.RepeatWrapping;page.anisotropy=4
  page.generateMipmaps=page.needsUpdate=true
  page.userData.paint=()=>{
    page.userData.paint=null
    sow(stamp,size)
    page.needsUpdate=true
  }
  if(when)when(()=>page.userData.paint?.());else page.userData.paint()
  return page
}
// Wisteria petals in red and green, last autumn's leaves in blue and alpha.
export const fallen=when=>strew('fallen',512,when,(stamp,size)=>{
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
export const clover=when=>strew('clover',512,when,(stamp,size)=>{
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
// What the maples of Brasswick let go: leaves in red and green, their winged
// keys in blue and alpha.
export const mast=when=>strew('mast',512,when,(stamp,size)=>{
  const rnd=random(61431)
  for(let i=0;i<240;i++){
    const lit=.56+.4*rnd()
    stamp(0,rnd()*size,rnd()*size,16+9*rnd(),rnd()*tau,.03+.94*(1-i/240),(x,y)=>{
      const u=x+.12,r=Math.sqrt(u*u+y*y)
      if(r>1.05)return 0
      const a=Math.atan2(y,u)
      // The outline of a leaf on the wind, laid flat.
      const rim=.3+.7*Math.abs(Math.cos(2.5*a))**1.6*(.62+.38*Math.cos(a))+.05*Math.cos(a*20)
      if(r>rim)return Math.abs(y)<.04&&x<0&&x>-.9?lit*.5:0
      const off=Math.abs(a-Math.round(a/(tau/5))*tau/5)*r
      return lit*(.66+.24*(y>0?1:.4)+.2*r/rim)*(off<.035?1.3:1)
    })
  }
  for(let i=0;i<230;i++){
    const lit=.55+.4*rnd()
    stamp(2,rnd()*size,rnd()*size,9+5*rnd(),rnd()*tau,.03+.94*(1-i/230),(x,y)=>{
      // Two thin wings, each thickened along its leading edge.
      if(Math.hypot(x+.5,Math.abs(y)-.12)<.17)return lit
      const s=(x+.5)*.62+Math.abs(y)*.78,w=(x+.5)*.78-Math.abs(y)*.62
      return s>0&&s<1.25&&w<.05&&w>-.34*Math.sin(Math.PI*Math.min(1,.2+.66*s))?lit*(w>-.05?1.1:.66+.2*Math.cos(s*24)):0
    })
  }
})
// What the tide of air leaves on the lawns of Pearlveil: ribbed shells and
// moon snails in red and green, loose pearls in blue and alpha.
export const wrack=when=>strew('wrack',512,when,(stamp,size)=>{
  const rnd=random(61432)
  for(let i=0;i<250;i++){
    const lit=.62+.36*rnd(),snail=i%3===2
    stamp(0,rnd()*size,rnd()*size,(snail?9:13)+7*rnd(),rnd()*tau,.03+.94*(1-i/250),snail?(x,y)=>{
      const a=Math.atan2(y,x),r=Math.hypot(x,y)/(.8+.16*Math.cos(a-.7))
      if(r>1)return 0
      const coil=1.15*Math.log(Math.max(r,.03))-a/tau
      return lit*(.5+.5*Math.sin(Math.PI*(coil-Math.floor(coil))))*(1-.25*r*r)
    }:(x,y)=>{
      const u=x+.8,d=Math.sqrt(u*u+y*y)/1.7
      if(d>1)return 0
      const a=Math.atan2(y,u)
      if(Math.abs(a)>.82||d>1-.06*Math.abs(Math.sin(a*8.5)))return Math.abs(y)<.3&&x<-.52&&x>-.86?lit*.62:0
      return lit*(.54+.46*Math.abs(Math.cos(a*8.5)))*(Math.sin(d*19)<-.72?.8:1)*(.82+.18*d)
    })
  }
  for(let i=0;i<360;i++){
    const lit=.78+.2*rnd()
    // They are not turned, so that all of them shine on the side of the sun.
    stamp(2,rnd()*size,rnd()*size,3.4+3.6*rnd(),0,.03+.94*(1-i/360),(x,y)=>{
      const d=Math.hypot(x,y)
      return d>1?0:Math.hypot(x+.34,y+.3)<.3?1:lit*(1-.55*d*d)
    })
  }
})
// The round leaves that creep between sea-grass, in red and green, and the
// heads of sea-pinks seen from above in blue and alpha.
export const coins=when=>strew('coins',512,when,(stamp,size)=>{
  const rnd=random(61433)
  for(let i=0;i<640;i++){
    const lit=.5+.42*rnd()
    stamp(0,rnd()*size,rnd()*size,8+6*rnd(),rnd()*tau,.03+.94*(1-i/640),(x,y)=>{
      const d=Math.sqrt(x*x+y*y)
      if(d>1)return 0
      const a=Math.atan2(y,x)
      if(x<-.35&&Math.abs(y)<.1-.16*(x+.35))return 0
      return lit*(.6+.24*d)*(d>.84?1.34:1)*(Math.abs(Math.sin(2.5*a))*d<.07?1.24:1)
    })
  }
  for(let i=0;i<150;i++){
    const lit=.74+.26*rnd()
    stamp(2,rnd()*size,rnd()*size,8+6*rnd(),rnd()*tau,.03+.94*(1-i/150),(x,y)=>{
      const d=Math.sqrt(x*x+y*y)
      if(d>1)return 0
      const a=Math.atan2(y,x)
      if(d>.8+.2*Math.abs(Math.cos(5.5*a)))return 0
      return d<.19?.22:lit*(.68+.32*Math.abs(Math.cos(5.5*a+5*d)))
    })
  }
})

// A patchwork of soft noise to break every edge, and a walk over the readings
// of a survey that lie within reach of a spot.
export function softly(rnd){
  const grid=Float32Array.from({length:64*64},rnd)
  return (x,z)=>{
    const i=Math.floor(x),j=Math.floor(z),u=x-i,w=z-j,a=u*u*(3-2*u),b=w*w*(3-2*w)
    const at=(p,q)=>grid[(q&63)*64+(p&63)]
    return (at(i,j)*(1-a)+at(i+1,j)*a)*(1-b)+(at(i,j+1)*(1-a)+at(i+1,j+1)*a)*b
  }
}
export const within=({x:left,z:top,step},across,down)=>(x,z,r,visit)=>{
  const a=(x-left)/step-.5,b=(z-top)/step-.5,n=r/step
  for(let j=Math.max(0,Math.ceil(b-n));j<=Math.min(down-1,b+n);j++)for(let i=Math.max(0,Math.ceil(a-n));i<=Math.min(across-1,a+n);i++){
    visit(4*(j*across+i),left+(i+.5)*step,top+(j+.5)*step)
  }
}
export function chart(data,across,down){
  const map=new T.DataTexture(data,across,down,T.RGBAFormat)
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipMapLinearFilter
  map.generateMipmaps=map.needsUpdate=true
  return map
}

// Read the finished garden once: how high grass may grow at each place, how
// many petals and leaves have come down there, and where the last tide or the
// watering can has left a puddle. `paths` measures from the edge of the paving.
export function groundSurvey({height,paths,stones,trees,solids,puddles,still}){
  const data=new Uint8Array(across*down*4),noise=softly(random(61419)),each=within(plot,across,down)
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
  return chart(data,across,down)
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
// `puff` makes the flowers round heads of clover or thrift in place of stars:
// their radius, and their height as a share of the blades around them. A
// clipped blade has no fold in it.
export function weave(density,seed,near,{span=tile,folded=near,wide=near?.0085:.017,flowers=near?13:8,puff}={}){
  const rnd=random(seed),pos=[],root=[],kind=[],index=[]
  const n=Math.round(density*span*span),cells=Math.ceil(Math.sqrt(n)),rows=Math.ceil(n/cells)
  // The offset from the root, whose height is a share of the blade's own.
  const put=(x,z,dx,y,dz,...rest)=>{pos.push(dx,y,dz);root.push(x,z);kind.push(...rest);return pos.length/3-1}
  for(let i=0;i<n;i++){
    // One to a cell, so that no part of the tile is bare.
    const x=((i%cells+rnd())/cells-.5)*span,z=((Math.floor(i/cells)+rnd())/rows-.5)*span
    const a=rnd()*tau,s=Math.sin(a),c=Math.cos(a),h=.62+.62*rnd(),w=wide+.0075*rnd(),bow=(.16+.42*rnd())*h,own=rnd()
    // A blade tapers as it rises, and bows further out toward its tip.
    const at=(u,t)=>put(x,z,bow*t*t*.3*s+u*w*c*(1-.45*t),h*t*(1-.16*t),bow*t*t*.3*c-u*w*s*(1-.45*t),t,own,0)
    const l=at(-1,0),r=at(1,0),tip=at(0,1)
    if(folded){
      const m=at(-1,.52),q=at(1,.52)
      index.push(l,r,m,m,r,q,m,q,tip)
    }else index.push(l,r,tip)
  }
  // Flowers stand among the blades, a few to a tile.
  for(let i=0;i<flowers;i++){
    const x=(rnd()-.5)*span,z=(rnd()-.5)*span,own=rnd(),turn=rnd()*tau,h=.72+.4*rnd(),r=.026+.012*rnd()
    const at=(d,a,y,part)=>put(x,z,d*Math.sin(a),h+y,d*Math.cos(a),.8,own,part)
    index.push(put(x,z,-.004,0,0,0,own,0),put(x,z,.004,0,0,0,own,0),at(0,0,0,0))
    if(puff){
      // A little cushion of four sides, darker underneath than on its crown.
      const [w,tall]=puff,crown=at(0,0,tall,2),low=at(0,0,-tall*.6,1)
      for(let k=0;k<4;k++){
        const a=turn+k*tau/4,p=at(w,a,tall*.1,1),q=at(w,a+tau/4,tall*.1,1)
        index.push(low,q,p,p,q,crown)
      }
      continue
    }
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

// Which way the mower went, from one side to the other, for the ground and for
// the blades alike: a lap that keeps to the kerb, then to and fro across the
// lawn within it. `rows` is a step across the rows.
export const mower=[.9,.436]
export const mowing=`
float mown(vec2 p,float edge){
  float rows=sin(dot(p,vec2(${mower}))*2.73);
  return mix(1.,clamp(rows*5.,-1.,1.),smoothstep(1.16,1.24,edge));
}
`
// Where the near band ends and the far one takes over, and where that ends.
// The voice of a lawn is all in numbers, so that one program serves them all.
const meadow={plot:new T.Vector4(plot.x,plot.z,plot.w,plot.d),
  // Low turf and how much taller the best of it is, then the mower and the swell.
  habit:new T.Vector4(.08,.23,0,0),
  // The drifts of the ground, the part of a blade's hand each tile deals anew,
  // the third tone and the share of tips that carry dew.
  deal:new T.Vector4(0,0,.49,.07),
  crest:new T.Color(.36,.56,.5),lamp:new T.Color(2.4,2.4*.44,2.4*.13),sky:new T.Color(.46,.5,.66),dew:new T.Color(1.1,1.3,1.5),
  petals:[new T.Color(.8,.7,.95),new T.Color(.95,.85,.72)],heart:new T.Color(1,.66,.2)}
function blade(far,relief,survey,tones,stand,voice){
  const material=new T.MeshLambertMaterial({side:T.DoubleSide}),{plot,habit,deal,crest,lamp,sky,dew,petals,heart}={...meadow,...voice}
  if(far)material.defines={FAR_LAWN:''}
  const land=new T.Vector2(relief.image.width,relief.image.height)
  material.onBeforeCompile=shader=>{
    localLights(shader);windy(shader);lensFade(shader,.2,.75)
    const own={relief,survey,stand,plot,land,habit,deal,sods:tones,blooms:[...petals,heart],crest,lamp,sky,dew}
    for(const key in own)shader.uniforms[key]={value:own[key]}
    shader.vertexShader='attribute vec2 root;attribute vec3 blade;uniform sampler2D relief,survey;uniform vec2 stand,land;uniform vec4 plot,habit,deal;uniform vec3 sods[3],blooms[3],crest,lamp,dew;varying vec3 herb;varying float tuftLight;\n'
      +stirSource+intoLeaf+mowing+shader.vertexShader.replace('#include <begin_vertex>',`
        vec3 soil=(instanceMatrix*vec4(root.x,0.,root.y,1.)).xyz;
        vec2 cover=(soil.xz-plot.xy)/plot.zw;
        // The corners of the ground sit in the middle of their texels.
        vec4 lay=textureLod(relief,(cover*(land-1.)+.5)/land,0.);
        vec4 strewn=textureLod(survey,cover,0.);
        soil.y=lay.x-.022;
        // Two bands of tiles share the lawn. Where the near one ends its
        // blades sink a few at a time, and the wider far ones stand up.
        float away=distance(soil,cameraPosition),flower=step(.5,blade.z);
        float own=fract(blade.y+deal.y*dot(instanceMatrix[3].xz,vec2(.377,.613)));
        #ifdef FAR_LAWN
          float up=smoothstep(stand.x-1.7,stand.x-.2,away+1.4*own-.7)*(1.-smoothstep(stand.y-4.6,stand.y-.6,away+1.6*own-.8));
        #else
          float up=1.-smoothstep(stand.x-.2,stand.x+1.3,away+1.4*own-.7);
        #endif
        // Every blade has a depth of soil it needs before it will grow.
        float grown=strewn.r*up*step(.06+.34*own*own,strewn.r);
        float tall=(habit.x+habit.y*grown)*smoothstep(.02,.12,grown);
        // One with nowhere to grow closes to a point.
        vec3 transformed=vec3(root.x,soil.y+position.y*tall,root.y);
        transformed.xz+=position.xz*smoothstep(.02,.12,grown);
        vec2 blown=breeze(soil.xz,.3*blade.x);
        // Under a tide of air the long ribbons rock together, slowly.
        blown+=habit.w*gale.y*vec2(${windHeading})*sin(gale.x*.62-dot(soil.xz,vec2(.47,.29))-.9*blade.x);
        vec3 shove=(vec3(blown.x,-.35*length(blown),blown.y)*2.3+stir(soil,1.))*blade.x*blade.x*tall;
        // The mower lays every other row the other way, and a row that leans
        // from the eye returns more of the sky than one that leans toward it.
        float comb=habit.z*mown(soil.xz,lay.w);
        shove.xz+=comb*vec2(${-mower[1]},${mower[0]})*.42*blade.x*tall;
        transformed+=intoLeaf(instanceMatrix,shove);
        float drift=mix(.5+.25*sin(soil.x*1.3+sin(soil.z))+.25*cos(.5*soil.z+.38*soil.x),
          .49+.27*sin(soil.x*.73+sin(soil.z))+.21*cos(soil.z*1.42+.441*soil.x),deal.x);
        vec3 sod=mix(mix(sods[0],sods[1],drift),sods[2],deal.z*mix(smoothstep(11.,38.,-soil.x),strewn.b,deal.x));
        // Dark at the foot, moonlit at the tip, and paler where it lies over.
        float over=length(blown)*2.4;
        vec3 tip=mix(sod*1.8,crest,.2+.4*own)*mix(vec3(.82,1.,1.14),vec3(1.2,1.08,.8),own*.8+.2*drift);
        herb=mix(sod*.42,tip,blade.x*(.7+.3*blade.x))*(1.+.75*over*blade.x);
        herb*=1.+.46*comb*dot(normalize(soil.xz-cameraPosition.xz+1e-4),vec2(${-mower[1]},${mower[0]}));
        herb=mix(herb,mix(blooms[0],blooms[1],fract(own*7.)),flower);
        herb=mix(herb,blooms[2],step(1.5,blade.z));
        herb*=lay.z;
        herb+=herb*lamp*lay.y;
        tuftLight=.2+.42*blade.x+.55*flower;
        // A bead of dew here and there, lit for a moment as the air moves it.
        float bead=step(1.-deal.w,own)*step(.99,blade.x)*(1.-flower);
        herb+=bead*dew*pow(max(0.,sin(gale.x*1.3+own*900.+soil.x*4.)),14.)*(1.-smoothstep(3.,8.,away));
      `)
    shader.fragmentShader='uniform vec3 sky;varying vec3 herb;varying float tuftLight;\n'+shader.fragmentShader
      .replace('#include <color_fragment>','diffuseColor.rgb=herb;')
      // Light a blade by the ground it stands on, whichever way it faces.
      .replace('#include <normal_fragment_begin>','float faceDirection=1.;vec3 normal=normalize(vNormal),nonPerturbedNormal=normal;')
      .replace('#include <opaque_fragment>',`
        #if NUM_DIR_LIGHTS > 0
          float behind=max(0.,-dot(normalize(vViewPosition),directionalLights[0].direction));
          outgoingLight+=herb*directionalLights[0].color*.13*behind*behind*tuftLight;
        #endif
        outgoingLight+=herb*sky*tuftLight;
        #include <opaque_fragment>
      `)
  }
  return material
}

// Tiles with next to no soil, such as the water and the plazas, are never
// laid. One with a mere fringe of grass gets it only close to the eye.
export function carpet(parent,{relief,survey,tones,height,field=plot,span=tile,name='Vesper',voice,
  weaves=[[weave(47,61421,true),64],[weave(18,61422,false),132]],reach=[[6.4,17],[4.8,11.5]]}){
  const columns=Math.floor(field.w/span),rows=Math.floor(field.d/span),seen=new T.Sphere(new T.Vector3(),.9*span)
  const lie=new Float32Array(columns*rows).fill(-Infinity),lush=new Uint8Array(columns*rows),{data,width}=survey.image,n=Math.round(span/field.step)
  for(let j=0;j<rows;j++)for(let i=0;i<columns;i++){
    let grass=0
    for(let b=0;b<n;b++)for(let a=0;a<n;a++)if(data[4*((j*n+b)*width+i*n+a)]>20)grass++
    if(grass>n*n*.04)lie[j*columns+i]=height(field.x+(i+.5)*span,field.z+(j+.5)*span)
    lush[j*columns+i]=+(grass>n*n*.13)
  }
  const stand=new T.Vector2(...reach[0])
  const bands=weaves.map(([shape,most],far)=>{
    const m=new T.InstancedMesh(shape,blade(!!far,relief,survey,tones,stand,voice),most)
    m.name=name+(far?' · far grass':' · grass')
    m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    m.receiveShadow=true;m.frustumCulled=false;m.count=0
    m.renderOrder=5
    parent.add(m)
    return Object.assign(m,{laid:Float64Array.from({length:most},()=>-1)})
  })
  const frustum=new T.Frustum(),clip=new T.Matrix4(),c=[1,0,-1,0]
  function lay(m,k,id,i,j){
    if(m.laid[k]===id)return 0
    m.laid[k]=id
    const turn=(i*7+j*13+(i*j>>2))&3,a=m.instanceMatrix.array,o=16*k
    a.fill(0,o,o+16)
    a[o]=a[o+10]=c[turn];a[o+8]=c[turn+3&3];a[o+2]=-c[turn+3&3];a[o+5]=a[o+15]=1
    a[o+12]=field.x+(i+.5)*span;a[o+14]=field.z+(j+.5)*span
    return 1
  }
  return (t,camera,light)=>{
    const {x,y,z}=camera.position
    stand.set(...reach[+!!light])
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    const end=stand.y+1,i0=Math.max(0,Math.floor((x-field.x-end)/span)),i1=Math.min(columns-1,Math.floor((x-field.x+end)/span))
    const j0=Math.max(0,Math.floor((z-field.z-end)/span)),j1=Math.min(rows-1,Math.floor((z-field.z+end)/span))
    // A blade of the near band may stand two metres past its end, and one of
    // the far band as much before it. A tile reaches further by its corner.
    const inner=stand.x+2+.533*span,outer=stand.x-2.4-.6*span
    let near=0,far=0,moved=0
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
      const id=j*columns+i,h=lie[id]
      if(h===-Infinity)continue
      seen.center.set(field.x+(i+.5)*span,h,field.z+(j+.5)*span)
      const d=Math.hypot(seen.center.x-x,h-y,seen.center.z-z)
      if(d>end+.4*span||!frustum.intersectsSphere(seen))continue
      if(d<inner&&near<bands[0].laid.length)moved|=lay(bands[0],near++,id,i,j)
      if(lush[id]&&d>outer&&far<bands[1].laid.length)moved|=2*lay(bands[1],far++,id,i,j)
    }
    bands[0].count=near;bands[1].count=far
    bands[0].visible=near>0;bands[1].visible=far>0
    if(moved&1)bands[0].instanceMatrix.needsUpdate=true
    if(moved&2)bands[1].instanceMatrix.needsUpdate=true
  }
}
