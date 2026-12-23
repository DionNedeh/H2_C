import * as T from 'three'
import {elevation} from './land.js'
import {chimes} from './journey.js'
import {tau,v} from './motion.js'
import {geo} from './art.js'
import {beam} from './structure.js'

// Keep full roof eaves and the wider base of each tower outside the
// promenade. The last angle sets its four lights between the approaches.
export const towers=[
  [9.5,2,-34.5,1.4,6,.35],
  [-19.75,3,-46.25,1.78,5.51,0],
  [-12,3,-56,1.61,7,.39],
  [12,elevation(12,-68),-68,1.76,8.3,0]
]
export const stalls=[
  [-16,3,-48,0xa22f62],
  [-19,3,-57.5,0x297177],
  [-15,3,-59,0x995132],
  [20,6,-59,0x5b4484]
]
export const lanterns=[
  [6.66,-29.09],[-1.8,-29.4],[21.8,-61],[-21.45,-57.46],[30,-15.6]
]
export const pathLights=[
  [-4,5.47],[-1.1,1],[-2.05,7.61],[2.44,7.61],[3.73,2.97],[23,-15.3]
]
export const parkTrees=[
  [-4.62,9.15,1.46],[6.12,7.9,1.17,-1],[-9,.6,1.26],
  [-5.1,-35.64,.91],[-25.25,-51.31,1.12],[8.8,-63,.96],
  [30.81,-13.65,1.05,-1],[22,-9,.91]
]
// The eastern berth sits on a bend. Its lamps sit a little farther back
// than the pair in Poppy Cove to leave the full approach clear.
export const moorings=[[-36,-10,1.23,2.87],[-26,-44,-.314,3.21]]

export function freeForLamp(x,z){
  if(towers.some(([u,,w,r])=>(x-u)**2+(z-w)**2<(r+.84)**2))return false
  return !stalls.some(([u,,w])=>Math.abs(x-u)<1.8&&Math.abs(z-w)<1.44)
}
const brass=0xc88e59,gold=0xf9cd86,ink=0x482f47,blue=0x2a4966

// Engrave the berth with clock divisions and the wing or lantern emblem
// of the festival it hosts. Keep the brass flush under the walking inn.
export function berthDial({put,glow},x,y,z,moths){
  for(let j=0;j<32;j++){
    const a=tau*j/32,s=Math.sin(a),c=Math.cos(a)
    put('gilt',brass,x+2.542*s,y+.049,z+2.542*c,j%4 ? .033 : .067,.026,.158,0,a)
    if(j%4)continue
    const u=x+2.254*s,w=z+2.254*c
    if(moths){
      for(const side of [-1,1]){
        glow('gem',side<0?0x85f4f3:0xf6adf7,u+side*c*.078,y+.066,w-side*s*.078,.079,.017,.129,0,a+side*.44)
      }
    }else{
      put('casing',ink,u,y+.048,w,.192,.029,.246,0,a)
      glow('gem',0xffb26d,u,y+.07,w,.081,.023,.109,0,a)
    }
  }
}

// One half-hoop batch forms ribs on both pavilions and all four domes.
// The ends disappear into the sockets, never through the windows below.
export function ribs(put,x,y,z,r,h,count){
  geo.vesperRib??=new T.TorusGeometry(1,.016,4,26,Math.PI)
  for(let i=0;i<count;i++)put('vesperRib',brass,x,y,z,r,h,r,0,i*Math.PI/count)
}

export function pavilionCrown({put,glow},x,y,z,r){
  ribs(put,x,y+4.238,z,r,r*.45,5)
  const peak=y+4.238+r*.45
  put('enamel',blue,x,peak+.023,z,.236,.123,.236)
  put('giltPost',brass,x,peak+.096,z,.268,.048,.268)
  put('spike',brass,x,peak+.312,z,.226,.45,.226)
  glow('gem',gold,x,peak+.581,z,.064,.108,.064)
  // The ten spokes repeat the petals of the enamel band on the soffit.
  for(let j=0;j<10;j++){
    const a=j*tau/10,dx=Math.sin(a),dz=Math.cos(a)
    const socket=(d,w,t)=>v(x+r*d*dx+w*dz,y+t,z+r*d*dz-w*dx)
    for(const side of [-1,1]){
      beam(put,'gilt',brass,socket(.723,0,4.1),socket(.945,.219*side,4.011),.042,.048)
      beam(put,'gilt',brass,socket(.945,.219*side,4.011),socket(1.05,0,4.064),.042,.048)
    }
    put('giltPost',brass,x+r*.945*dx,y+4.033,z+r*.945*dz,.117,.128,.117)
    glow('gem',j%2?0xffc793:0xb9e0fa,x+r*.945*dx,y+3.959,z+r*.945*dz,.082,.111,.082,0,a)
  }
}

// A triangular pitch crest sits above each of the three playable bells.
// The braces land outboard of the clappers even at maximum swing.
export function bellFrame({put,glow}){
  const {x,y,z}=chimes
  for(const side of [-1,1]){
    const u=x+side*2.29,floor=elevation(u,z)-.094
    put('limestone',ink,u,(floor+y+.21)*.5,z,.256,y+.21-floor,.252)
    put('giltPost',brass,u,y+.37,z,.165,.144,.163)
    put('giltPost',brass,u,y+4.027,z,.211,.108,.211)
    beam(put,'walnut',ink,v(u,y+3.08,z),v(u-side*.487,y+3.75,z),.087,.137)
    const dz=.169*side
    put('gilt',brass,x,y+3.786,z+dz,4.36,.054,.064)
    for(const i of [-1,0,1]){
      const t=x+i*1.34
      put('casing',blue,t,y+3.769,z+dz,.378,.378,.071,0,0,.785)
      glow('gem',[0x80eeff,0xffba70,0xef91ff][i+1],t,y+3.768,z+dz*1.22,.115,.182,.052)
    }
    const crown=v(x,y+4.559,z),a=v(u,y+3.87,z)
    beam(put,'walnut',ink,a,crown,.145,.161)
    for(let i=1;i<4;i++){
      const k=i/4,top=a.clone().lerp(crown,k)
      beam(put,'gilt',brass,v(top.x,y+3.88,z),top,.036,.067)
    }
  }
  put('giltPost',brass,x,y+4.226,z,.057,.741,.057)
  put('giltPost',brass,x,y+4.59,z,.144,.071,.144)
  glow('gem',gold,x,y+4.752,z,.075,.169,.075)
}

// Flower trays, travel folios, iced cakes and coloured lamp glass sit on
// raised slats at the front of each counter. Keep the shelf clear of vines.
export function display({put,glow},x,y,z,color,stall){
  const shelf=y+.864
  put('walnut',ink,x,shelf,z+.464,2.173,.076,.467)
  put('gilt',brass,x,shelf+.032,z+.693,2.19,.068,.037)
  for(const side of [-1,1])put('gilt',brass,x+side*1.064,shelf+.032,z+.463,.043,.068,.483)
  for(let i=-1;i<=1;i++){
    const u=x+i*.677,w=z+.459,b=shelf+.038
    put('casing',color,u,y+.912,z-.221,.636,.177,.551)
    put('gilt',brass,u,y+.983,z-.221,.654,.049,.571)
    if(stall===1){
      for(let j=0;j<(i?2:3);j++){
        const a=.149*Math.sin(i+j),h=b+.05+j*.097
        put('binding',j===0?0xbf7451:j===1?blue:ink,u,h,w,.358,.102,.263,0,a)
        put('lime',0xffdbb0,u+.024*Math.sin(a),h,w+.024*Math.cos(a),.314,.067,.252,0,a)
      }
    }else if(stall===2){
      put('giltPost',brass,u,b+.016,w,.183,.034,.183)
      put('bud',0xc47535,u,b+.111,w,.149,.113,.149)
      put('ceramic',i?0xffc390:0xeea2ba,u,b+.169,w,.147,.071,.147)
      put('bud',0xa83753,u,b+.241,w,.049)
    }else{
      const h=i ? .21 : .274
      put('giltPost',brass,u,b+.028,w,.109,.061,.109)
      put('ceramic',i?0x539fad:color,u,b+h*.55,w,.137,h*.49,.137)
      put('giltPost',brass,u,b+h,w,.076,.056,.076)
      glow('bud',gold,u,b+h+.047,w,.044,.054,.044)
    }
  }
}
