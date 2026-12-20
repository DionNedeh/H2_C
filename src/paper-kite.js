import * as T from 'three'
import {mesh,texture,rgb,random} from './art.js'
import {localLights} from './lamplight.js'
import {tau} from './motion.js'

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
  for(const f of [0,.13,.35,.68,.89]){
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

function lacquer(map=null){
  const material=new T.MeshStandardMaterial({vertexColors:true,map,flatShading:true,roughness:map?.57:.31,metalness:map?.08:.38})
  // Let some lamplight through the printed paper when seen from below.
  if(map){
    material.emissiveMap=map
    material.emissive.setScalar(.145)
  }
  material.onBeforeCompile=localLights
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
  return root=>{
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
    const bead=new T.Object3D()
    sparks.boundingSphere=new T.Sphere(new T.Vector3(0,-.28,-1.16),1.14)
    for(let i=0;i<sparks.count;i++)sparks.setColorAt(i,rgb(i%2?0xffffcd:accent))
    root.add(sparks)
    return phase=>{
      const flap=.27+.4*Math.sin(phase)+.054*Math.sin(2*phase)
      wings[0].rotation.z=-flap;wings[1].rotation.z=flap
      for(let i=0;i<sparks.count;i++){
        const u=i/sparks.count,a=phase-i*.69
        bead.position.set(.15*u*Math.cos(a),u*(.14*Math.sin(a)-.58),-.56-i*.145)
        bead.rotation.set(-.36+.34*u*Math.cos(a),.49*u*Math.sin(a),a*.55)
        bead.scale.set(.047-.022*u,.023,.087-.041*u)
        bead.updateMatrix();sparks.setMatrixAt(i,bead.matrix)
      }
      sparks.instanceMatrix.needsUpdate=true
    }
  }
}
