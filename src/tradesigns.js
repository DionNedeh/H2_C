import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {trades} from './places.js'
import {mesh,texture} from './art.js'
import {tau} from './motion.js'

// Isle marks on the ends of the name board. Draw the crescent, escapement
// and pearl shell in the atlas so even small details need no extra meshes.
function isleMark(c,x,port,tint){
  c.save();c.translate(x,56)
  c.strokeStyle='#ffc579';c.lineWidth=2
  c.beginPath();c.arc(0,0,18,0,tau)
  c.fillStyle='#271633';c.fill();c.stroke()
  c.fillStyle=tint
  for(const y of [-25,25]){
    c.beginPath();c.moveTo(0,y-4);c.lineTo(3,y)
    c.lineTo(0,y+4);c.lineTo(-3,y);c.fill()
  }
  c.fillStyle=c.strokeStyle='#ffebba'
  if(port===0){
    c.beginPath();c.arc(0,0,12,.82,5.46)
    c.bezierCurveTo(-7,-12,-7,12,8.2,8.8);c.fill()
    c.beginPath();c.arc(7,0,2.8,0,tau);c.fill()
  }else if(port===1){
    for(let j=0;j<8;j++){
      c.rotate(tau/8);c.fillRect(-2,-13,4,5)
    }
    c.lineWidth=4;c.beginPath();c.arc(0,0,8,0,tau);c.stroke()
    c.beginPath();c.arc(0,0,2.5,0,tau);c.fill()
  }else{
    for(let j=-2;j<=2;j++){
      c.save();c.translate(0,6);c.rotate(.51*j)
      c.beginPath();c.ellipse(0,-9,1.8,7-Math.abs(j),0,0,tau);c.fill()
      c.restore()
    }
    c.beginPath();c.arc(0,8,3.5,0,tau);c.fill()
  }
  c.restore()
}

// Two signs a row, drawn at twice this size so that a name stays sharp from
// three metres away. The sheet ends with the last row.
export const signSheet=street=>Math.ceil(street.length/2)*112
export function fascia(street){
  const signs=texture(2048,c=>{
    c.scale(2,2)
    c.textAlign='center';c.textBaseline='middle'
    street.forEach((shop,i)=>{
      c.save();c.translate(i%2*512,Math.floor(i/2)*112)
      const color='#'+shop.tint.toString(16).padStart(6,'0')
      const grad=c.createLinearGradient(0,0,0,112),port=shop.city?.id||0
      grad.addColorStop(0,['#65404a','#874935','#285970'][port])
      grad.addColorStop(.4,['#362237','#42222a','#252348'][port]);grad.addColorStop(1,'#181329')
      c.fillStyle=grad;c.fillRect(0,0,512,112)
      const foil=c.createLinearGradient(0,0,0,112)
      foil.addColorStop(0,'#fff4bf');foil.addColorStop(.25,'#de884d')
      foil.addColorStop(.57,'#ffdd97');foil.addColorStop(1,'#c57349')
      c.lineWidth=5;c.strokeStyle=foil;c.strokeRect(5,5,502,102)
      c.lineWidth=2;c.strokeStyle=color;c.strokeRect(12,12,488,88)
      for(const x of [36,476])isleMark(c,x,port,color)
      // A dark lower edge keeps the lit lettering readable on bright enamel.
      c.font='italic 43px Georgia, serif'
      c.fillStyle='#1b0f29';c.fillText(shop.name,256,47,392)
      c.shadowColor='#e98e52';c.shadowBlur=12 // The scale does not reach shadows.
      c.fillStyle='#ffecc4';c.fillText(shop.name,256,44,392)
      c.shadowBlur=0;c.fillStyle='#f5cd9d';c.font='bold 17px Georgia, serif'
      c.fillText(shop.label.toUpperCase().split('').join('  '),256,81,262)
      c.fillStyle=foil
      for(const x of [66,398])c.fillRect(x,80,48,2)
      c.restore()
    })
  },2*signSheet(street))
  signs.anisotropy=4
  return signs
}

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
  c.lineWidth=7;c.shadowColor=dark;c.shadowBlur=5;c.shadowOffsetY=3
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
    c.save();c.rotate(.64)
    arc(0,-39,28,dark);arc(0,-39,8)
    line(0,-11,0,69,23,69);line(0,47,17,47)
    c.restore()
  }
  c.shadowBlur=c.shadowOffsetY=0
  const glaze=c.createRadialGradient(-32,-56,2,0,0,109)
  glaze.addColorStop(0,'#fff6e245');glaze.addColorStop(.48,'#fff6e200')
  glaze.addColorStop(.84,'#1b0d3100');glaze.addColorStop(.93,'#1b0d3159')
  glaze.addColorStop(1,'#ffeabf38')
  c.fillStyle=glaze;c.beginPath();c.arc(0,0,109,0,tau);c.fill()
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
