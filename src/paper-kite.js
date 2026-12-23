import * as T from 'three'
import {mesh,texture,rgb,random} from './art.js'
import {localLights,luminousMap} from './lamplight.js'
import {tau} from './motion.js'
import {loosePages} from './loose-pages.js'

// The same sheet wraps the top and underside. Paint in the wing's plan
// view so the compass, leaf gold and paper fibres follow the actual folds.
function stationery(warm){
  const rnd=random(173)
  const map=texture(512,(c,n)=>{
    const ink=warm?'#803040':'#332e68',edge=warm?'#dc5833':'#2683a6'
    const paper=c.createLinearGradient(0,0,n,0)
    for(const [x,hue] of [[0,edge],[.13,warm?'#ffc481':'#87e6dc'],[.55,warm?'#fff3cb':'#defff6'],[1,edge]])paper.addColorStop(x,hue)
    c.fillStyle=paper;c.fillRect(0,0,n,n)
    const foil=c.createLinearGradient(0,n,n,0)
    for(const [x,col] of [[0,'#c47634'],[.37,'#fff0a1'],[.49,'#dd8838'],[.77,'#fffbc5'],[1,'#fda75b']])foil.addColorStop(x,col)
    // Contrasting folded-back hem and a double line of gilt at the spar.
    c.beginPath();c.moveTo(0,313);c.quadraticCurveTo(207,323,512,512)
    c.lineTo(0,512);c.fillStyle=ink;c.fill()
    c.strokeStyle=foil;c.lineWidth=8;c.stroke()
    for(const [width,color] of [[45,ink],[36,foil],[23,edge],[10,foil]]){
      c.beginPath();c.moveTo(0,0);c.lineTo(512,512)
      c.strokeStyle=color;c.lineWidth=width;c.stroke()
    }
    c.beginPath();c.moveTo(0,368);c.quadraticCurveTo(214,360,512,512)
    c.lineWidth=4;c.strokeStyle=foil;c.stroke()
    c.save();c.translate(166,251);c.rotate(.61)
    function star(x,r,waist,col){
      c.beginPath()
      for(let j=0;j<8;j++){
        const a=j*tau/8,l=j%2?waist:r
        c.lineTo(x+l*Math.cos(a),l*Math.sin(a)*.76)
      }
      c.closePath();c.fillStyle=col;c.fill()
    }
    for(const s of [-1,1]){
      c.save();c.scale(s,1)
      for(const k of [-1,1]){
        c.beginPath();c.moveTo(0,k*51)
        c.bezierCurveTo(61,k*51,65,k*9,125,0)
        c.quadraticCurveTo(64,k*4,0,k*27)
        c.fillStyle=edge;c.fill();c.lineWidth=3;c.stroke()
      }
      star(145,15,6,ink)
      if(s>0)for(let j=0;j<4;j++)star(182+32*j,12-1.6*j,5-j,edge)
      c.restore()
    }
    for(const [r,w,col] of [[93,44,ink],[84,39,foil],[72,34,ink],[56,15,foil],[23,9,'#fffde1']])star(0,r,w,col)
    c.restore()
    for(let i=0;i<6800;i++){
      c.fillStyle=i%2?'#fffbe238':'#4617371c'
      c.fillRect(n*rnd(),n*rnd(),1+5*rnd(),.9)
    }
  })
  map.anisotropy=4
  return map
}

// Cross-sections go all the way around the wing. Two ridges meet in
// a sharp tip, with a narrow rolled edge and a closed root at the hinge.
function foldedWing(){
  const positions=[],uv=[],colors=[],indices=[]
  const profile=[[0,.012],[.09,.037],[.43,.079],[.88,.034],[1,.009],
    [1,-.01],[.86,-.021],[.43,-.047],[.09,-.023],[0,-.011]]
  const count=profile.length
  function vertex(x,y,z,shade){
    positions.push(x,y,z);colors.push(shade,shade,shade);uv.push(x/.82,1-(.34-z)/.79)
  }
  for(const f of [0,.13,.35,.5,.6,.68,.79,.89]){
    const bow=Math.sin(f*Math.PI),front=.34-.79*f,back=-.27-.18*f+.067*bow
    for(const [u,h] of profile){
      const i=positions.length/3
      vertex(.82*f,.105*f+.048*bow+h*(1-f),front+(back-front)*u,h<0?.87:1)
      if(f){
        const next=i%count===count-1?i-count+1:i+1
        indices.push(i-count,i,next,next,next-count,i-count)
      }
    }
  }
  const tip=positions.length/3
  vertex(.82,.105,-.45,1)
  const root=tip+1
  vertex(0,0,.035,1)
  for(let i=0;i<count;i++){
    const j=(i+1)%count
    indices.push(root,i,j,tip-count+i,tip,tip-count+j)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

// A lacquered octagonal spindle with brass collars and a socket for the light.
function spindle(warm){
  const gold=0xffc060,brass=0xbd6e38,enamel=warm?0xb73141:0x19607e,ink=warm?0x652038:0x342062
  const stations=[[-.51,0,brass],[-.45,.036,gold],[-.428,.036,ink],[-.3,.064,brass],
    [-.278,.081,gold],[-.255,.08,enamel],[-.23,.081,gold],[-.218,.082,enamel],
    [.051,.1,gold],[.065,.102,ink],[.115,.102,gold],[.13,.1,enamel],
    [.24,.085,brass],[.265,.094,gold],[.29,.094,ink],[.314,.082,gold],[.34,.09,brass],[.36,0]]
  const pos=[],colors=[]
  function point([z,r],j){
    const a=tau*(j%8)/8
    pos.push(r*Math.sin(a),r*1.17*Math.cos(a),z)
  }
  for(let i=1;i<stations.length;i++){
    const prev=stations[i-1],next=stations[i]
    for(let j=0;j<8;j++){
      const color=rgb((j===0||j===7)&&prev[2]===enamel?gold:prev[2])
      if(prev[1]){point(prev,j);point(next,j);point(prev,j+1)}
      if(next[1]){point(prev,j+1);point(next,j);point(next,j+1)}
      while(colors.length<pos.length)colors.push(color.r,color.g,color.b)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.computeVertexNormals()
  return g
}

// Half way along, the sheet is creased and the outer half beats a moment
// late. All fliers share one material, so each wing tells its own bend to
// the shader through a hair more or less thickness.
const crease=`#include <beginnormal_vertex>
  vec3 bent=position;
  {
    float bend=(length(modelMatrix[1].xyz)/length(modelMatrix[2].xyz)-1.)*10.;
    float k=smoothstep(.26,.52,position.x),reach=max(0.,position.x-.36);
    bent.x-=reach*(1.-cos(bend*k));
    bent.y+=reach*sin(bend*k);
    // Loose paper along the hem, most where the wing is broad and thin.
    float hem=1.-smoothstep(-.36,.02,position.z+.48*position.x);
    bent.y+=.026*hem*sin(flutter-13.*position.x+dot(modelMatrix[3].xz,vec2(.4)))+.011*hem*sin(1.7*flutter+21.*position.x);
  }`
const flutter={value:0}
function lacquer(map=null){
  const material=new T.MeshStandardMaterial({vertexColors:true,map,flatShading:true,roughness:map?.57:.31,metalness:map?.08:.38})
  // Let some lamplight through the printed paper when seen from below.
  if(map){
    material.emissiveMap=map
    material.emissive.setScalar(.145)
  }
  material.onBeforeCompile=map?shader=>{
    luminousMap(shader)
    shader.uniforms.flutter=flutter
    shader.vertexShader='uniform float flutter;\n'+shader.vertexShader
      .replace('#include <beginnormal_vertex>',crease)
      .replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed=bent;')
  }:localLights
  return material
}

// Share both moulds and the printed sheet between the three fliers in town.
export function paperKites(warm,accent){
  const shell=foldedWing(),paper=lacquer(stationery(warm)),core=spindle(warm),metal=lacquer()
  // Keep a bright core but give each cut of glass its own highlight.
  const glass=new T.MeshBasicMaterial({vertexColors:true})
  function jewel(g,tint){
    const colors=[],{normal}=g.attributes
    for(let i=0;i<normal.count;i++){
      const light=.88+.47*normal.getY(i)+.33*normal.getZ(i)
      colors.push(...rgb(tint).multiplyScalar(light).toArray())
    }
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    return g
  }
  const pearl=jewel(new T.IcosahedronGeometry(1,1),warm?0xffefbc:0xd9ffff)
  const cut=jewel(new T.OctahedronGeometry(),0xffffff)
  const flock=[]
  return (root,center,span,index)=>{
    const wings=[-1,1].map(side=>{
      const wing=mesh(root,shell,paper,side*.022,0,0,side,1,1)
      wing.castShadow=wing.receiveShadow=true
      return wing
    })
    const body=mesh(root,core,metal)
    body.castShadow=true
    mesh(root,pearl,glass,0,0,.377,.074,.079,.087)
    // Successive twists travel out from the tail pin. The sparks keep
    // their faceted silhouettes even when seen edge-on against the sky.
    const sparks=new T.InstancedMesh(cut,glass,10)
    const bead=new T.Object3D(),reverse=new T.Quaternion()
    const tangent=new T.Vector3(),pin=new T.Vector3(),down=new T.Vector3(),forward=new T.Vector3(0,0,1)
    sparks.boundingSphere=new T.Sphere(new T.Vector3(0,-.18,-1.14),1.4)
    for(let i=0;i<sparks.count;i++)sparks.setColorAt(i,rgb(i%2?0xffffcd:accent))
    root.add(sparks)
    // Three notes at a time, let go one by one along the way. As with the
    // sparks, where each began follows from the time alone.
    const mail=index?null:loosePages(9),start=new T.Vector3()
    if(mail){
      // They hang in the air of the town and not from the bird itself.
      mail.pages.matrixWorldAutoUpdate=false
      root.add(mail.pages)
    }
    const rate=.38
    function place(u,out){
      return out.set(center.x+span*Math.sin(u),center.y+4.67+.56*Math.sin(3*u),center.z+.63*span*Math.cos(u))
    }
    flock[index]=(time,out)=>place(time*rate+index*2.516,out)
    function direction(u){
      return tangent.set(span*Math.cos(u),1.68*Math.cos(3*u),-.63*span*Math.sin(u))
    }
    return (t,camera,s)=>{
      const range=s.p.distanceToSquared(center)
      root.visible=range<32**2
      if(!root.visible)return
      const u=t*rate+index*2.516,phase=4.37*t+index
      place(u,root.position)
      const clearance=root.position.distanceToSquared(camera.position)
      if(clearance<1.21){root.visible=false;return}
      root.scale.setScalar(T.MathUtils.smoothstep(clearance,1.21,6.76)*(1-T.MathUtils.smoothstep(range,28**2,32**2)))

      // Pitch follows the uphill and downhill tangent. Bank into the
      // tighter ends of the oval in proportion to lateral acceleration.
      const {x,y,z}=direction(u),flat=Math.hypot(x,z)
      const bank=Math.atan2(.63*span*span*rate*rate,3.4*flat)
      root.rotation.set(-Math.atan2(y,flat),Math.atan2(x,z),-bank,'YXZ')
      // It rows uphill and glides down the far side on raised wings.
      const work=.62+.38*Math.tanh(1.4*y),beat=phase+.32*Math.sin(phase)
      const flap=.27+.12*(1-work)+work*(.44*Math.sin(beat)+.054*Math.sin(2*beat))
      const bend=work*.52*Math.sin(beat-1.05)+.05*Math.sin(phase*.37)
      wings[0].rotation.z=-flap;wings[1].rotation.z=flap
      wings[0].rotation.x=wings[1].rotation.x=.12*work*Math.cos(beat)
      wings[0].scale.y=wings[1].scale.y=1+.1*bend
      flutter.value=(t*17)%628.32
      if(mail){
        for(let i=0;i<9;i++){
          const life=6.3,f=(t/life+i/9)%1,age=f*life
          flock[i%flock.length](t-age,start)
          start.y-=.2
          mail.fall(i,start,age,f,i*1.7+1)
        }
        mail.show(t)
      }

      // Lay the next bead along the previous stretch of the flight path.
      // Recover the trail directly from time so it survives a camera cut
      // or a return to the island without storing a frame history.
      reverse.copy(root.quaternion).invert()
      down.set(0,-1,0).applyQuaternion(reverse)
      pin.set(0,0,-.56)
      let past=u
      for(let i=0;i<sparks.count;i++){
        const f=i/sparks.count,a=phase-i*.69
        if(i){
          past-=.145/tangent.length()
          direction(past).applyQuaternion(reverse)
          pin.addScaledVector(tangent,-.145/tangent.length())
        }else tangent.applyQuaternion(reverse)
        bead.position.copy(pin).addScaledVector(down,.42*f*f)
        bead.position.x+=.081*f*Math.cos(a)
        bead.position.y+=.097*f*Math.sin(a)
        bead.rotation.set(-.29*f+.22*f*Math.cos(a),Math.atan2(tangent.x,tangent.z),a*.55,'YXZ')
        bead.scale.set(.047-.022*f,.023,.087-.041*f)
        bead.updateMatrix();sparks.setMatrixAt(i,bead.matrix)
      }
      sparks.instanceMatrix.needsUpdate=true
    }
  }
}
