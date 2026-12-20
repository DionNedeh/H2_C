import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {tau} from './motion.js'
import {turned,opal} from './turnery.js'
import {shareVertices} from './art.js'

const brass=0xb07349,gold=0xf6b758,ink=0x502338
function lantern(){
  // Nested glass and six hammered copper ribs follow the same profile.
  // The foot fits inside the existing pedestal's top lip at .33.
  const hot=new T.Color(0xffe6ae).multiplyScalar(1.68),warm=new T.Color(0xffab54).multiplyScalar(1.24)
  const profile=[[.355,.125,warm],[.395,.165,hot],[.476,.191,hot],
    [.551,.183,hot],[.619,.148,warm],[.667,.093,warm]]
  const metal=turned([[.335,.113,ink],[.347,.197,gold],[.373,.18,brass],[.391,.145]],12)
  const lid=turned([[.646,.102,brass],[.658,.136,ink],[.674,.136,gold],
    [.693,.094,brass],[.724,.035,gold],[.756,.056,warm],[.826,0]],12)
  const shape=[metal,turned(profile,12),lid]
  // Square rails drawn around the curve, sharing the lens's meridians.
  const path=new T.CatmullRomCurve3(profile.map(([y,r])=>new T.Vector3(0,y,r+.006)))
  const rib=new T.TubeGeometry(path,9,.011,4,false).toNonIndexed()
  rib.deleteAttribute('uv')
  const colors=[],light=new T.Color(gold),shade=new T.Color(brass)
  for(let i=0;i<rib.attributes.normal.count;i++){
    const c=rib.attributes.normal.getX(i)<0?light:shade
    colors.push(c.r,c.g,c.b)
  }
  rib.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  for(let i=0;i<6;i++)shape.push(rib.clone().rotateY(i*tau/6))
  return shareVertices(mergeGeometries(shape))
}

// Beyond the beds the ribs are subpixel. Keep the foot, hot chamber
// and cap on the same profile so the pool of light stays seated.
function distantLantern(){
  const lens=new T.Color(0xffe6ae).multiplyScalar(1.48)
  return shareVertices(turned([[.335,.113,ink],[.347,.197,gold],[.391,.165,lens],
    [.476,.191,lens],[.551,.183,lens],[.646,.112,brass],[.674,.136,gold],
    [.724,.042,brass],[.826,0]],8))
}

export function pathLamps(scene,sites){
  const heads=new T.InstancedMesh(lantern(),opal,sites.length)
  heads.name='Vesper · copper lanterns'
  heads.userData.fixture=true
  heads.userData.detailPlan=[distantLantern,32,Infinity]
  const m=new T.Matrix4(),ivory=new T.Color(0xfff9f3)
  sites.forEach(([x,y,z,s],i)=>{
    m.makeScale(s,s,s).setPosition(x,y,z)
    heads.setMatrixAt(i,m);heads.setColorAt(i,ivory)
  })
  scene.add(heads)
}
