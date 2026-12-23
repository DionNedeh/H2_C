import * as T from 'three'
import {canopyLight,leafPage} from './canopy.js'
import {localLights} from './lamplight.js'
import {fixed} from './rendering.js'
import {weather} from './noise.js'
import {random,rgb,texture} from './art.js'
import {tau} from './motion.js'
import {tempo} from './clockwork.js'

// The copper maples of Brasswick, the clipped box of its clock gardens and
// the beds between them. Everything grows from one painted sheet of sprays.
export const spray={crimson:0,copper:1,amber:2,box:3,fallen:4,sun:5,violet:6,fern:7}
const palettes=[
  ['#5b1230','#8f1f35','#b32c33','#d2452f','#ea7038'],
  ['#6b2420','#a23f22','#c9602a','#e58a38','#f7b45c'],
  ['#7d3a16','#b4611d','#d98a25','#efae3c','#f9cf6a'],
  ['#10342c','#1c5140','#2f6d49','#5c8a4a','#b98a45']
]

// A maple leaf, five lobes from one stalk, drawn pointing up at unit size.
const lobes=[[0,1.02,.2],[.82,.86,.17],[-.82,.86,.17],[1.72,.56,.13],[-1.72,.56,.13]]
function mapleLeaf(c,x,y,size,turn,fill,vein,shade){
  c.save();c.translate(x,y);c.rotate(turn);c.scale(size,-size)
  c.beginPath();c.moveTo(0,-.14)
  const rim=[]
  for(const [a,l,w] of [lobes[3],lobes[1],lobes[0],lobes[2],lobes[4]]){
    const at=(d,s)=>[d*Math.sin(a)+s*Math.cos(a),d*Math.cos(a)-s*Math.sin(a)]
    // In to the notch, out past two teeth to the tip, and back.
    rim.push(at(.22*l,w*.95),at(.5*l,w*1.15),at(.56*l,w*1.75),at(.7*l,w*.8),at(.76*l,w*1.05),at(l,0),
      at(.76*l,-w*1.05),at(.7*l,-w*.8),at(.56*l,-w*1.75),at(.5*l,-w*1.15),at(.22*l,-w*.95))
  }
  for(const [u,w] of rim)c.lineTo(u,w)
  c.closePath()
  const wash=c.createRadialGradient(0,.12,.05,0,.3,1)
  wash.addColorStop(0,shade);wash.addColorStop(.45,fill);wash.addColorStop(1,vein)
  c.fillStyle=wash;c.fill()
  c.strokeStyle=vein;c.globalAlpha=.75
  for(const [a,l] of lobes){
    c.lineWidth=.035;c.beginPath();c.moveTo(0,-.1);c.lineTo(.9*l*Math.sin(a),.9*l*Math.cos(a));c.stroke()
  }
  c.globalAlpha=1;c.strokeStyle=shade;c.lineWidth=.05
  c.beginPath();c.moveTo(0,-.1);c.lineTo(.02,-.55);c.stroke()
  c.restore()
}

let sheet
function sprays(){
  if(sheet)return sheet
  const rnd=random(90217)
  sheet=texture(2048,c=>{
    const cell=(id,draw)=>{
      c.save();c.translate(id%4*512,Math.floor(id/4)*512)
      c.beginPath();c.rect(4,4,504,504);c.clip()
      draw();c.restore()
    }
    const twig=(points,width,col)=>{
      c.strokeStyle=col;c.lineCap='round';c.lineWidth=width
      c.beginPath();c.moveTo(...points[0]);c.quadraticCurveTo(...points[1],...points[2]);c.stroke()
    }
    // Leaves at the back are dark and those in front catch the light.
    for(let id=0;id<4;id++)cell(id,()=>{
      const tones=palettes[id],box=id===3
      for(let k=0;k<7;k++){
        const a=(k-3)*.36
        twig([[256,506],[256+90*Math.sin(a),330],[256+215*Math.sin(a),270-165*Math.cos(a)]],k===3?9:5,box?'#3b2a1c':'#4a2130')
      }
      const count=box?240:58
      for(let k=0;k<count;k++){
        const f=k/count,a=rnd()*tau,r=Math.sqrt(rnd())
        const x=256+206*r*Math.cos(a),y=226+186*r*Math.sin(a)+(r<.4?0:18)
        const near=Math.min(4,Math.floor(f*4+rnd()*1.3)),size=box?16+rnd()*10:52+rnd()*26
        const out=Math.atan2(x-256,360-y)+(rnd()-.5)*1.5
        if(box){
          c.save();c.translate(x,y);c.rotate(out)
          c.fillStyle=tones[near];c.beginPath();c.ellipse(0,0,size*.52,size,0,0,tau);c.fill()
          c.strokeStyle=tones[Math.min(4,near+1)];c.lineWidth=2.4;c.globalAlpha=.7
          c.beginPath();c.moveTo(0,size*.8);c.lineTo(0,-size*.8);c.stroke()
          c.restore()
        }else mapleLeaf(c,x,y,size,out,tones[near],tones[Math.min(4,near+1)],tones[Math.max(0,near-1)])
      }
    })
    // Leaves that have already come down, thickest in the middle.
    cell(spray.fallen,()=>{
      for(let k=0;k<30;k++){
        const a=rnd()*tau,r=235*rnd()**.7,p=palettes[Math.floor(rnd()*3)],n=1+Math.floor(rnd()*3)
        mapleLeaf(c,256+r*Math.cos(a),256+r*Math.sin(a),26+rnd()*17,rnd()*tau,p[n],p[n+1],p[n-1])
      }
    })
    const stems=(count,green,head)=>{
      for(let k=0;k<26;k++){
        const x=256+(rnd()-.5)*430,h=130+rnd()*200
        c.fillStyle=green[k%green.length]
        c.beginPath();c.moveTo(x*.35+166,508)
        c.quadraticCurveTo(x-22,508-h*.5,x+(x-256)*.18,508-h);c.quadraticCurveTo(x+26,508-h*.45,x*.35+182,508);c.fill()
      }
      const places=Array.from({length:count},(_,k)=>[256+((k*.618)%1-.5)*400,92+((k*.382)%1)*250+rnd()*30]).sort((a,b)=>a[1]-b[1])
      for(const [x,y] of places){
        twig([[256+(x-256)*.42,508],[256+(x-256)*.8,400],[x,y]],6,green[0])
        head(x,y)
      }
    }
    // Sun-gears: a toothed brass eye in a double ring of petals.
    cell(spray.sun,()=>stems(10,['#24452f','#3c6638','#58783a'],(x,y)=>{
      const r=44+rnd()*18,tilt=.62+.3*rnd()
      c.save();c.translate(x,y);c.scale(1,tilt)
      for(let ring=0;ring<2;ring++)for(let k=0;k<13;k++){
        c.save();c.rotate(k*tau/13+ring*.24)
        c.fillStyle=ring?(k%2?'#ffc35a':'#ffd98a'):(k%2?'#d2592b':'#e87a33')
        c.beginPath();c.ellipse(0,-r*(ring?.62:.8),r*.17,r*(ring?.34:.42),0,0,tau);c.fill();c.restore()
      }
      c.fillStyle='#6b2f22'
      for(let k=0;k<10;k++){c.save();c.rotate(k*tau/10);c.fillRect(-r*.08,-r*.42,r*.16,r*.2);c.restore()}
      c.beginPath();c.arc(0,0,r*.33,0,tau);c.fill()
      c.fillStyle='#e7a645';c.beginPath();c.arc(0,0,r*.22,0,tau);c.fill()
      c.fillStyle='#fff0b8';c.beginPath();c.arc(-r*.05,-r*.06,r*.09,0,tau);c.fill()
      c.restore()
    }))
    cell(spray.violet,()=>stems(13,['#1d3c3c','#2d5648','#486a4a'],(x,y)=>{
      const deep=rnd()<.5
      for(let k=0;k<17;k++){
        const f=k/17,w=(1-f)*22+5
        c.fillStyle=(deep?['#6b3aa8','#8f55cf','#c28df0']:['#a8326f','#d65a92','#ffa9c4'])[Math.floor(rnd()*3)]
        c.beginPath();c.ellipse(x+(rnd()-.5)*2*w,y+70-f*110,8+rnd()*5,9+rnd()*6,rnd()*3,0,tau);c.fill()
      }
    }))
    cell(spray.fern,()=>{
      for(let k=0;k<11;k++){
        const lean=(k-5)*.17+(rnd()-.5)*.1,l=330+rnd()*130,tone=['#7a4524','#a4662f','#4b6b3b','#2f5a44'][k%4]
        for(let j=0;j<26;j++){
          const f=j/26,a=lean*(1+1.1*f),x=256+Math.sin(a)*l*f,y=506-Math.cos(a)*l*f,w=(1-f)*58+4
          c.strokeStyle=tone;c.lineWidth=(1-f)*6+4
          for(const s of [-1,1]){
            c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+s*w*.6,y-10,x+s*w,y+w*.16-22);c.stroke()
          }
        }
      }
    })
  },1024)
  sheet.anisotropy=4
  return sheet
}

// Mipmaps average a leaf with the clear ground around it. Divide the colour
// by what is covered, and let the cover grow a little with distance, so a
// far crown neither darkens at its edges nor thins to nothing.
const readLeaf=`
  vec4 leafAt=texture2D(map,vMapUv);
  vec2 span=fwidth(vMapUv)*vec2(2048.,1024.);
  float shrink=max(0.,log2(max(span.x,span.y)));
  diffuseColor.a=min(1.,leafAt.a*(1.+.3*shrink));
  diffuseColor.rgb*=leafAt.rgb/max(leafAt.a,.08);
`
const chooseCell=`
  vec2 pickCell(float id,vec2 at){
    return vec2((mod(id,4.)+.008+.984*at.x)*.25,(1.-floor(id*.25)+.008+.984*at.y)*.5);
  }
`

// A crown is some sixty sprays, two triangles each, that lean out of every
// cushion. They are lit as one round mass by the way each one points, and
// the leaves the sun stands behind let it through. The depth of the third
// axis has no use on a flat card, so it says which picture to show.
export function foliate(parent){
  const entries=[],x=new T.Vector3(),y=new T.Vector3(),z=new T.Vector3()
  // `out` is where the spray grows to and `face` the way it should look.
  function add(id,at,out,face,w,h,tint=0xffffff,light=1){
    y.copy(out).normalize();x.crossVectors(y,face)
    if(x.lengthSq()<1e-6)x.set(1,0,0)
    x.normalize();z.crossVectors(x,y)
    const m=new T.Matrix4().makeBasis(x.clone().multiplyScalar(w),y.clone().multiplyScalar(h),z.clone().multiplyScalar(1+id)).setPosition(at)
    entries.push([m,rgb(tint).multiplyScalar(light)])
  }
  function flush(){
    const g=new T.PlaneGeometry(1,1,1,2).translate(0,.5,0),p=g.attributes.position
    const bend=new Float32Array(p.count)
    for(let i=0;i<p.count;i++)bend[i]=p.getY(i)
    g.setAttribute('bend',new T.BufferAttribute(bend,1))
    const m=new T.MeshLambertMaterial({map:sprays(),alphaTest:.42,alphaToCoverage:true,side:T.DoubleSide})
    m.onBeforeCompile=shader=>{
      canopyLight(shader)
      shader.uniforms.tempo=tempo
      shader.vertexShader='uniform float tempo; attribute float bend; varying vec3 leafOut; varying float leafKind,leafRise;\n'+chooseCell+
        shader.vertexShader.replace('#include <uv_vertex>',`
          float kind=floor(length(instanceMatrix[2].xyz)-.5);
          vMapUv=pickCell(kind,uv);
          leafKind=kind;leafRise=bend;
        `).replace('#include <begin_vertex>',`
          #include <begin_vertex>
          vec3 root=instanceMatrix[3].xyz;
          float gust=tempo*1.23+root.x*.71+root.z*.63;
          float airy=1.-step(3.5,kind)*step(kind,4.5);
          transformed.x+=airy*bend*bend*(.05*sin(gust)+.025*sin(gust*2.7+root.y*3.));
          transformed.z+=airy*(.09*sin(gust*1.31+root.x)*bend*bend-.2*uv.x*(1.-uv.x)*bend)/length(instanceMatrix[2].xyz);
          leafOut=normalize(normalMatrix*(instanceMatrix[1].xyz/length(instanceMatrix[1].xyz)+.55*instanceMatrix[2].xyz/length(instanceMatrix[2].xyz)));
        `)
      shader.fragmentShader='varying vec3 leafOut; varying float leafKind,leafRise;\n'+shader.fragmentShader
        .replace('#include <map_fragment>',readLeaf)
        .replace('#include <normal_fragment_maps>','normal=normalize(leafOut);')
        .replace('#include <emissivemap_fragment>',`
          float maple=step(leafKind,2.5),height=dot(normal,viewMatrix[1].xyz);
          vec3 through=vec3(0.);
          #if NUM_DIR_LIGHTS > 0
            through=directionalLights[0].color*pow(clamp(dot(-normalize(vViewPosition),directionalLights[0].direction)*.5+.5,0.,1.),3.);
          #endif
          totalEmissiveRadiance+=diffuseColor.rgb*(maple*(.2+.34*leafRise+.17*through+.34*vec3(1.,.55,.2)*max(0.,-height))
            +(1.-maple)*(.1+.3*leafRise));
          diffuseColor.rgb*=.55+.45*smoothstep(-.1,.7,leafRise);
        `)
    }
    const cards=new T.InstancedMesh(g,m,entries.length)
    entries.forEach(([matrix,tint],i)=>{cards.setMatrixAt(i,matrix);cards.setColorAt(i,tint)})
    cards.name='Brasswick · Sprays'
    cards.receiveShadow=true
    // Pack them by neighbourhood with the rest of the street, near to far.
    cards.userData.fixture=true
    cards.renderOrder=5
    parent.add(cards)
    entries.length=0
    return cards
  }
  return {add,flush,entries}
}

// Leaves let go one at a time and spin down under each tree. The shader
// carries all of them, so a windless garden costs one draw.
export function leafFall(parent,trees){
  const rnd=random(41203),each=9,g=new T.PlaneGeometry(1,1)
  const drift=[],kinds=[]
  for(const {x,y,z,h,scale} of trees)for(let k=0;k<each;k++){
    const a=rnd()*tau,r=(.5+1.9*Math.sqrt(rnd()))*scale
    drift.push(x+r*Math.cos(a),y+.02,z+r*Math.sin(a),h*(.7+.25*rnd()))
    kinds.push(rnd(),.05+.04*rnd(),rnd()*tau,.085+.05*rnd())
  }
  g.setAttribute('drift',new T.InstancedBufferAttribute(new Float32Array(drift),4))
  g.setAttribute('whirl',new T.InstancedBufferAttribute(new Float32Array(kinds),4))
  // One plain leaf, cut from the shape and not from a picture.
  const m=new T.MeshBasicMaterial({side:T.DoubleSide,alphaTest:.5,alphaToCoverage:true})
  m.onBeforeCompile=shader=>{
    shader.uniforms.tempo=tempo
    shader.vertexShader='uniform float tempo; attribute vec4 drift,whirl; varying vec2 leafUV; varying float hue,catchLight;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      float life=fract(tempo*whirl.y+whirl.x),fall=min(1.,life*1.25);
      float a=whirl.z+tempo*(1.1+whirl.x),tilt=mix(1.5,.12,smoothstep(.86,1.,fall))*sin(a*1.7);
      vec3 q=vec3(position.xy*whirl.w,0.);
      q=vec3(q.x*cos(a)-q.y*sin(a),0.,q.x*sin(a)+q.y*cos(a));
      q=vec3(q.x,q.x*sin(tilt)+q.z*.4*tilt,q.z*cos(tilt));
      q*=smoothstep(0.,.05,life)*(1.-smoothstep(.93,1.,life));
      float still=1.-smoothstep(.9,1.,fall);
      vec3 at=drift.xyz+vec3(.55*sin(a*.6)*(1.-fall)+.9*fall,drift.w*(1.-fall)+.02,.5*cos(a*.47)*(1.-fall)-.5*fall);
      vec4 mvPosition=viewMatrix*vec4(at+q,1.);
      gl_Position=projectionMatrix*mvPosition;
      leafUV=position.xy*2.2;hue=whirl.x;catchLight=.62+.5*abs(sin(tilt+a*.5))*still;
    `)
    shader.fragmentShader='varying vec2 leafUV; varying float hue,catchLight;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      float a=atan(leafUV.x,leafUV.y+.12),r=length(leafUV+vec2(0.,.12));
      float rim=.3+.7*pow(abs(cos(2.5*a)),1.6)*(.62+.38*cos(a))+.05*cos(a*20.);
      diffuseColor.a=clamp(.5+(rim-r)/max(.02,fwidth(r)),0.,1.);
      diffuseColor.rgb=mix(vec3(.62,.09,.05),mix(vec3(.85,.27,.06),vec3(.98,.6,.16),smoothstep(.45,.95,hue)),smoothstep(.1,.6,hue));
      diffuseColor.rgb*=catchLight*(.75+.4*smoothstep(0.,.03,abs(leafUV.x)));
    `)
  }
  const leaves=new T.InstancedMesh(g,m,trees.length*each),box=new T.Box3(),p=new T.Vector3()
  for(let i=0;i<leaves.count;i++)leaves.setMatrixAt(i,new T.Matrix4())
  for(const t of trees)box.expandByPoint(p.set(t.x-3,t.y,t.z-3)).expandByPoint(p.set(t.x+4,t.y+t.h,t.z+3))
  leaves.boundingSphere=box.getBoundingSphere(new T.Sphere())
  leaves.name='Brasswick · Falling leaves'
  parent.add(fixed(leaves))
  return leaves
}

// Box clipped to a shape. The leaf page lies flat over the tops and wraps
// the sides by height, so one hedge runs into the next without a seam.
export function clippedBox(){
  const m=new T.MeshLambertMaterial({vertexColors:true})
  m.onBeforeCompile=shader=>{
    localLights(shader)
    shader.uniforms.leafPage={value:leafPage()}
    shader.uniforms.oldAge={value:weather()}
    shader.vertexShader='varying vec3 boxAt,boxUp;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nboxAt=position;boxUp=normal;')
    shader.fragmentShader='uniform sampler2D leafPage,oldAge; varying vec3 boxAt,boxUp;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 facing=abs(normalize(boxUp));facing=facing*facing*facing;facing/=facing.x+facing.y+facing.z;
      float leaf=2.5*(texture2D(leafPage,boxAt.xz*1.45).r*facing.y+texture2D(leafPage,boxAt.zy*1.45+.3).r*facing.x+texture2D(leafPage,boxAt.xy*1.45+.6).r*facing.z);
      leaf=max(0.,1.+1.7*(leaf-1.));
      float patchy=texture2D(oldAge,boxAt.xz*.21+boxAt.y*.13).g;
      diffuseColor.rgb*=(.22+.86*leaf)*(.7+.62*patchy);
      // New growth at the top of the shoots has turned to copper.
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.16,.05),smoothstep(1.12,1.75,leaf)*smoothstep(.35,.7,patchy)*.75);
    `).replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      totalEmissiveRadiance+=diffuseColor.rgb*.16*smoothstep(-.2,1.,boxUp.y);
    `)
  }
  return m
}

// Fill out one orchard tree. Its cushions keep their places, and sprays lap
// over each like shingles, dark and crimson low down and bright at the top.
// Brass crutches carry some of the longest boughs and small wheels are let into the
// bark, as gardeners here do for a limb that has to bear more than it can.
export function dressMaple({x,y,z,h,scale,limbs},index,{leaves,cards,put,free,litter,metal}){
  const rnd=random(60013+index),n=new T.Vector3(),down=new T.Vector3(),at=new T.Vector3()
  const out=new T.Vector3(),face=new T.Vector3()
  const half=Math.PI/2,suits=[[spray.crimson,spray.crimson,spray.copper],[spray.crimson,spray.copper,spray.amber],[spray.copper,spray.amber,spray.amber]]
  const suit=suits[[0,1,0,2,1,0,2,0,1,0,1,2,0,1][index%14]]
  const cushion=(u,top,w,wide,deep,count,size)=>{
    for(let i=0;i<count;i++){
      // Even turns from the crown down to a little below the rim.
      const f=(i+.5)/count,c=1-1.32*f,s=Math.sqrt(Math.max(0,1-c*c)),a=i*2.39996+u+w
      n.set(s*Math.sin(a),c,s*Math.cos(a))
      at.set(u+n.x*wide*.72,top+n.y*deep*.72,w+n.z*wide*.72)
      down.set(n.x*c,-s,n.z*c)
      if(s<.2)down.set(Math.sin(a),0,Math.cos(a))
      out.copy(down).multiplyScalar(.72).addScaledVector(n,.72)
      face.copy(n).multiplyScalar(.75).addScaledVector(down,-.55)
      const high=Math.min(2,Math.floor(3*(1-f)*(.75+.5*rnd())))
      leaves.add(suit[high],at,out,face,size*(.9+.3*rnd()),size*(.78+.25*rnd()),0xffffff,.8+.32*(1-f)+.16*rnd())
    }
  }
  for(const [u,top,w] of limbs){
    cushion(u,top,w,.86*scale,.5*scale,12,.94*scale)
    // Sprays that hang beneath catch the light of the lamps from below.
    for(let i=0;i<4;i++){
      const a=i*half+u*3,r=.42*scale
      at.set(u+r*Math.sin(a),top-.2*scale,w+r*Math.cos(a))
      out.set(Math.sin(a),-.5-.25*rnd(),Math.cos(a));face.set(Math.sin(a)*.5,-1,Math.cos(a)*.5)
      leaves.add(suit[i%2],at,out,face,.8*scale,.66*scale,0xffffff,.8+.2*rnd())
    }
  }
  // The leader had no leaves of its own, which left a hole in the crown.
  cushion(x,y+1.02*h,z,.95*scale,.62*scale,13,1.08*scale)
  // What has come down already lies in a drift about the roots, with a few
  // ferns that have taken hold in it.
  for(let i=0;i<9;i++){
    const a=i*2.39996+index,r=(.75+.34*i*rnd())*scale,p=litter(x+r*Math.sin(a),z+r*Math.cos(a))
    if(!p)continue
    at.copy(p.at)
    if(i<6){
      out.set(Math.sin(a*3),0,Math.cos(a*3)).addScaledVector(p.up,-out.dot(p.up))
      leaves.add(spray.fallen,at.addScaledVector(out,-.6),out,p.up,1.3,1.3,0xffffff,.75+.3*rnd())
    }else leaves.add(i%2?spray.fern:spray.sun,at.addScaledVector(p.up,-.06),out.set(Math.sin(a)*.5,1,Math.cos(a)*.5),face.set(Math.sin(a),.3,Math.cos(a)),.62,.5,0xffffff,.95+.3*rnd())
  }
  // Every second tree leans the bough that reaches farthest on a crutch.
  const far=limbs.map(([u,top,w])=>({u,top,w,d:Math.hypot(u-x,w-z)})).sort((a,b)=>b.d-a.d)
  let stood=false
  for(const {u,top,w,d} of far){
    if(stood||index%2)break
    const px=u+.12*(x-u),pz=w+.12*(z-w),floor=free(px,pz)
    if(floor===null)continue
    stood=true
    const joint=top-.66*scale,len=joint-floor,yaw=Math.atan2(u-x,w-z)
    put('copper',metal,px,floor+len/2-.05,pz,.04,len+.1,.04)
    put('giltPost',0xf0b45c,px,floor+.07,pz,.12,.14,.12)
    put('giltPost',0xf0b45c,px,joint-.05,pz,.075,.09,.075)
    put('giltPost',0xf0b45c,px,floor+len*.36,pz,.06,.05,.06)
    for(const s of [-1,1])put('gilt',0xf0b45c,px+.1*s*Math.cos(yaw),joint+.08,pz-.1*s*Math.sin(yaw),.045,.3,.045,0,yaw,-.62*s)
  }
  // Bands round the bole, and a train of three wheels grafted between them.
  const lean=f=>x-.24*scale*Math.sin(Math.min(1,f/.52)*Math.PI/2)+.19*Math.max(0,1-Math.abs(f-.214)/.214)
  const yaw=index*2.4+.6,dx=Math.sin(yaw),dz=Math.cos(yaw)
  for(const f of [.2,.42])put('giltPost',metal,lean(f)-.03,y+f*h,z+.03,.33-.16*f,.06,.33-.16*f)
  const r=.27
  const frame=new T.Matrix4().makeRotationY(yaw).setPosition(lean(.31)+r*dx,y+.31*h,z+r*dz)
  cards.mount(frame,graft(index),[0xf0b45c,0xc56a3c,0xf0b45c],[.15,.6,.3])
}
const graft=i=>{
  const rate=(i%2?1:-1)*.5
  return [[0,-.02,.2,14,5,rate,0],[.17,.235,.09,6,3,-rate*14/6,.4],[-.2,.19,.075,5,3,-rate*14/5,.2]]
    .map(([x,y,r,teeth,spokes,rate,phase])=>({x,y,r,teeth,spokes,rate,phase}))
}
