import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {trades} from './places.js'
import {mesh,texture} from './art.js'
import {tau} from './motion.js'

// Enamel seals are legible even when the printed shop name is above the
// camera. The same dies stamp the lintel on the way back out.
export function stamp(c,trade){
  const gold='#ffdc93',dark='#271633',tint='#'+trades[trade].tint.toString(16).padStart(6,'0')
  const arc=(x,y,r,fill)=>{
    c.beginPath();c.arc(x,y,r,0,tau)
    if(fill){c.fillStyle=fill;c.fill()}
    c.stroke()
  }
  const line=(...xy)=>{
    c.beginPath()
    for(let i=0;i<xy.length;i+=2)c.lineTo(xy[i],xy[i+1])
    c.stroke()
  }
  c.save()
  c.lineCap=c.lineJoin='round'
  c.strokeStyle=gold;c.lineWidth=5
  const base=c.createLinearGradient(0,-124,0,124)
  base.addColorStop(0,tint);base.addColorStop(.72,dark);base.addColorStop(1,'#462440')
  arc(0,0,119,base)
  c.strokeStyle=dark;c.lineWidth=4;arc(0,0,111)
  c.strokeStyle=gold;c.lineWidth=2;arc(0,0,97)
  for(let i=0;i<24;i++){
    c.rotate(tau/24)
    line(0,-112,0,i%3?-106:-100)
  }
  c.lineWidth=7;c.shadowColor=dark;c.shadowBlur=5
  if(trade==='clockworks'){
    arc(0,4,64,dark)
    for(let j=0;j<12;j++){
      c.save();c.translate(0,4);c.rotate(j*tau/12);line(0,-50,0,-44);c.restore()
    }
    line(-22,-21,0,4,35,-16);arc(0,4,5,tint)
  }else if(trade==='library'){
    for(const sign of [-1,1]){
      c.save();c.scale(sign,1)
      line(0,48,0,-30,24,-44,63,-46,63,30,25,33,0,48)
      for(let j=0;j<3;j++)line(16,j*17-16,44,j*17-24)
      c.restore()
    }
  }else if(trade==='bakery'){
    // A crescent roll with three scored folds and a star of sugar.
    c.beginPath();c.moveTo(-71,-30)
    c.bezierCurveTo(-92,92,92,92,71,-30)
    c.bezierCurveTo(37,14,-37,14,-71,-30);c.fillStyle=tint;c.fill();c.stroke()
    for(const s of [-1,1]){
      line(s*15,5,s*24,53)
      line(s*42,-7,s*56,31)
    }
    c.beginPath()
    for(let j=0;j<8;j++){
      const r=j%2?8:28
      c.lineTo(r*Math.cos(j*tau/8),-43+r*Math.sin(j*tau/8))
    }
    c.closePath();c.fillStyle=gold;c.fill()
  }else if(trade==='lanterns'){
    arc(0,-57,13)
    line(-44,-26,-16,-44,16,-44,44,-26,-44,-26)
    line(-36,-26,-30,43,30,43,36,-26)
    line(-36,56,36,56)
    line(0,-10,13,9,0,29,-13,9,0,-10)
  }else if(trade==='teahouse'){
    arc(47,5,21,dark)
    c.beginPath();c.arc(-6,-9,50,0,Math.PI);c.closePath()
    c.fillStyle=tint;c.fill();c.stroke()
    line(-59,52,48,52)
    for(const x of [-25,0,25]){
      c.beginPath();c.moveTo(x,-28);c.bezierCurveTo(x+18,-48,x-19,-47,x,-63);c.stroke()
    }
  }else if(trade==='apothecary'){
    line(-18,-48,-18,-22,-57,43,-51,54,51,54,57,43,18,-22,18,-48)
    line(-26,-51,26,-51);line(-34,15,34,15)
    arc(2,-3,5,tint);arc(-6,-74,4)
  }else{
    c.rotate(.64)
    arc(0,-39,28,dark);arc(0,-39,8)
    line(0,-11,0,69,23,69);line(0,47,17,47)
  }
  c.restore()
}

let finish
const plates=new Map()
function die(trade){
  if(!finish){
    const map=texture(768,c=>{
      Object.keys(trades).forEach((key,i)=>{
        const x=i%3,y=Math.floor(i/3)
        c.save();c.translate(x*256+128,y*256+128)
        c.fillStyle='#281633';c.fillRect(-128,-128,256,256)
        stamp(c,key);c.restore()
        const disk=new T.CircleGeometry(1,36),uv=disk.attributes.uv
        for(let n=0;n<uv.count;n++)uv.setXY(n,(x+.01+.98*uv.getX(n))/3,(2-y+.01+.98*uv.getY(n))/3)
        plates.set(key,disk)
      })
    })
    map.anisotropy=4
    finish=new T.MeshBasicMaterial({map})
  }
  return plates.get(trade)
}
export function tradeSigns(parent){
  const plates=[]
  function add(trade,frame){
    const disk=die(trade).clone().scale(.336,.336,1).translate(0,1.34,1.937)
    if(frame)disk.applyMatrix4(frame)
    plates.push(disk)
  }
  function finishStreet(){
    if(plates.length)mesh(parent,mergeGeometries(plates),finish).name='Shopfronts · enamel seals'
  }
  return {add,finish:finishStreet}
}
