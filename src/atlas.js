import {box,postalGoal} from './post.js'
import {trackedGoal} from './progress.js'
import {shops,shopWalks,guestHouses} from './places.js'
import {clock,shell,wildlife,doors,keepers,prisms} from './almanac.js'
import {branches} from './crossing.js'
import {wards,cityOf,cityRoutes,nearestStreet,postRuns,brass,cities} from './isles.js'
import {roadPaths,rail,shore,districts} from './land.js'
import {pip,conductor,nursery,chimes,berths} from './journey.js'

// Pause draws a single local map from the same roads, railway and live routes.
export function atlas(canvas){
  const c=canvas.getContext('2d')
  let cx,cz,scale
  const xx=x=>230+scale*(x-cx),yy=z=>225+scale*(z-cz)
  function line(path,color,width){
    c.strokeStyle=color;c.lineWidth=width;c.beginPath()
    for(const p of path)c.lineTo(xx(p.x),yy(p.z))
    c.stroke()
  }
  function dot(p,color,size){
    c.beginPath();c.fillStyle=color;c.arc(xx(p.x),yy(p.z),size,0,2*Math.PI);c.fill()
  }
  function caption(p,text,dx,dy){
    const x=xx(p.x),y=yy(p.z)
    c.fillStyle='#fff1d8';c.strokeStyle='#15142d';c.lineWidth=4
    c.strokeText(text,x+dx,y+dy);c.fillText(text,x+dx,y+dy)
  }
  function cityMap(city,player){
    const warm=city===brass,id=city.id-1
    c.beginPath();c.arc(230,225,scale*35.12,0,Math.PI*2)
    c.fillStyle=warm?'#5a3643':'#214764';c.fill()
    c.strokeStyle=warm?'#da9657':'#85d5cf';c.lineWidth=2;c.stroke()
    c.save();c.clip()
    const branch=branches[id]
    const shops=guestHouses.filter(r=>r.city===city)
    const lanes=shops.map(({door})=>[door,nearestStreet(city,door)])
    for(const edge of [true,false]){
      const ink=edge?'#12102870':warm?'#c38164':'#5d9bae',extra=edge?3:0
      for(const [i,route] of cityRoutes[id].entries())line(route,ink,(i?13:19)+extra)
      for(const lane of lanes)line(lane,ink,9+extra)
    }
    for(const track of player.links)if(cityOf(track.a)===city)line(track.curve.getSpacedPoints(32),'#bbfdff',1.5)
    const approach=Array.from({length:25},(_,i)=>branch.at(branch.length-24+i))
    c.setLineDash([3,4]);line(approach,'#ffdf92',2);c.setLineDash([])
    if(!warm&&player.voyage.stage===7)for(const [i,node] of prisms.entries()){
      const lit=player.voyage.prisms[i]===node.target
      if(lit)line([node.p,shell],'#8ffff8',1.6)
      dot(node.p,'#24132d',6);dot(node.p,lit?'#8ffff8':'#ffb873',4)
    }
    for(const site of [...doors,...wildlife,...keepers].filter(p=>p.city===city)){
      dot(site.p,player.voyage.marks.has(site.id)?'#ffe19c':'#e0c5ee',site.kind?2.32:3.44)
    }
    const target=warm?clock:shell
    dot(target,'#24132d',19);dot(target,warm?'#f2a455':'#6fddde',14)
    c.font='20px Georgia';caption(target,warm?'◷':'✧',0,7)
    for(const shop of shops){
      const x=xx(shop.door.x),y=yy(shop.door.z)
      c.save();c.translate(x,y);c.rotate(.785)
      c.fillStyle='#201838';c.fillRect(-6,-6,12,12)
      c.fillStyle=player.visits.done.has(shop.id)?'#ffd369':player.visits.orders.has(shop.id)?'#ee93ce':'#80e1e3'
      c.fillRect(-4,-4,8,8);c.restore()
      c.font='italic 12px Georgia';caption(shop.door,(player.visits.best.has(shop.id)?'✉ ':'')+shop.name,0,17)
    }
    c.restore()
    const post=player.visits.post,run=player.voyage.run
    const rest=post?post.route.slice(post.index):run?.path.slice(run.index)
    if(rest){
      c.setLineDash([3,4]);line([player.visits.returnPoint?.p||player.p,...rest],'#fbeb9d',1.67);c.setLineDash([])
      for(const p of rest)dot(p,'#ffffb1',3.3)
    }
    c.font='15px Georgia'
    for(const w of wards.filter(w=>w.city===city)){
      const done=player.voyage.marks.has('ward/'+w.id)
      caption(w.p,(done?'✦ ':'')+w.name,w===wards[0]?28:0,w===wards[3]?-22:-12)
    }
    c.font='14px Georgia';caption(branch.step,'Skytrain',0,24)
    dot(branch.step,'#f8c872',5)
    const mailbox=postRuns[id].at(-1)
    dot(mailbox,'#231634',6.3);dot(mailbox,'#ffd28a',4.7);dot(mailbox,'#352045',2)
  }
  function direction(pos,yaw){
    c.save();c.translate(xx(pos.x),yy(pos.z));c.rotate(Math.PI-yaw)
    c.beginPath();c.moveTo(0,-11);c.lineTo(7,7);c.lineTo(0,4);c.lineTo(-7,7);c.closePath()
    c.fillStyle='#f2d2ff';c.strokeStyle='#642390';c.lineWidth=2;c.fill();c.stroke();c.restore()
  }
  return (player,yaw)=>{
    const q=player.quest,a=player.visits,run=player.voyage?.run
    const point=a.post?postalGoal(a.post).p:run?run.path[run.index]:trackedGoal(player).p
    const pos=a.returnPoint?.p||player.p
    if(a.returnPoint)yaw=a.returnPoint.yaw
    c.setTransform(2,0,0,2,0,0)
    const night=c.createLinearGradient(0,0,460,430)
    night.addColorStop(0,'#49365e');night.addColorStop(.48,'#182142');night.addColorStop(1,'#3f2c59')
    c.fillStyle=night;c.fillRect(0,0,460,450)
    c.textAlign='center';c.lineCap='round';c.lineJoin='round'
    const city=cityOf(player.last)
    cx=city?.x??-2;cz=city?.z??-29;scale=city?5.55:3.78
    if(q.trip?.line){
      cx=39;cz=-66;scale=2.28
      for(const place of [{x:-2,z:-29,r:56,name:'Vesper'},...cities]){
        dot(place,place===brass?'#693c4e':'#24516a',place.r*scale)
        c.font='19px Georgia';caption(place,place.name,0,-10)
      }
      for(const branch of branches){
        const path=Array.from({length:80},(_,i)=>branch.at(branch.length*i/79))
        line(path,q.trip.line===branch?'#ffdb91':'#a891b4',3)
        dot(branch.step,'#ffcf89',4)
      }
      direction(pos,yaw)
      return
    }
    if(city)cityMap(city,player)
    else{
    const coast=[]
    for(let i=0;i<=176;i++){
      const a=i*Math.PI/88
      for(let r=1.1;r>.8;r-=.008){
        const x=-2+59*r*Math.sin(a),z=-29+55*r*Math.cos(a)
        if(shore(x,z)<1.01){coast.push({x,z});break}
      }
    }
    line(coast,'#e3bc915e',1)
    c.save();c.clip()
    c.fillStyle='#244456';c.fillRect(0,0,460,450)
    c.beginPath();c.moveTo(0,94);c.bezierCurveTo(141,117,223,99,186,227)
    c.bezierCurveTo(169,266,231,344,123,395);c.lineTo(0,410);c.closePath()
    c.fillStyle='#337286';c.fill()
    for(const {width,route} of roadPaths)line(route,'#a09688',width*2.15)
    for(const path of shopWalks)line(path,'#a09688',2.4)
    c.setLineDash([2,4]);line(rail.getSpacedPoints(126),'#efc370',1.6);c.setLineDash([])
    for(const route of player.links)if(!cityOf(route.a))line(route.curve.getSpacedPoints(40),'#94d9e8',1.3)
    for(const site of [...wildlife,...doors])if(!site.city)dot(site.p,player.voyage.marks.has(site.id)?'#ffe19c':'#e0c5ee',2.65)
    for(const path of [q.school,q.road])line(path.keys.map(k=>k.p),'#ffbf66',1.8)
    if(a.post||run){
      const left=run?run.path.slice(run.index):a.post.route.slice(a.post.index)
      c.setLineDash([3,4]);line([pos,...left],'#87eeff',1.65);c.setLineDash([])
      for(const p of left)dot(p,'#95faff',3)
    }
    dot(box,'#ffeea8',3.1)
    c.restore()
    const sent=p=>{
      const x=xx(p.x)+5,y=yy(p.z)-6
      c.fillStyle='#ffdd99';c.fillRect(x-4,y-3,8,6)
      c.strokeStyle='#341e4e';c.lineWidth=1
      c.strokeRect(x-4,y-3,8,6)
      c.beginPath();c.moveTo(x-4,y-3);c.lineTo(x,y+.5);c.lineTo(x+4,y-3);c.stroke()
    }
    for(const shop of shops){
      const p=shop.door
      dot(p,'#13132d',4.8)
      c.save();c.translate(xx(p.x),yy(p.z));c.rotate(Math.PI*.25)
      c.fillStyle=a.done.has(shop.id)?'#ffd369':a.orders.has(shop.id)?'#ee93ce':'#80e1e3'
      c.fillRect(-2.45,-2.45,4.9,4.9);c.restore()
      if(a.best.has(shop.id))sent(p)
    }
    c.font='14px Georgia'
    const labels=[
      [pip,'Pip · Garden',9,21],[chimes,'Tideglass',21,21],[berths[0].p,'Bellwater',-13,-14],
      [conductor,'Cato · Belfry',23,-20],[nursery,'Nell · Lagoon',9,32],
      [districts[5].p,'Walking Quarter',-62,-18],[berths[1].p,'Poppy Cove',-13,21]
    ]
    labels.forEach(([spot,name,dx,dy],id)=>{
      const known=player.journal?.earned.has('district/'+id)
      dot(spot,known?'#ffd18c':'#aca2c2',3.2)
      caption(spot,(known?'✦ ':'')+name,dx,dy)
    })
    // Keep the moving label clear of the berth names.
    const below=q.inn.z< -24
    c.font='italic 13px Georgia';caption(q.inn,'The inn',-26,below?19:-12)
    dot(q.inn,'#fa8577',5)
    if(a.best.has('inn'))sent(q.inn)
    if(q.roundTrip){
      c.font='italic 13px Georgia'
      for(const branch of branches){
        if(branch.city!==brass&&player.voyage.stage<5)continue
        const end=branch.city===brass?{x:50,z:-32}:{x:18,z:-80}
        c.setLineDash([3,5]);line([conductor,branch.at(branch.length*.29),end],'#ffcd79',1.7);c.setLineDash([])
        caption(end,'→ '+branch.city.name,branch.city===brass?-8:0,-4)
      }
    }
    }
    c.beginPath();c.arc(xx(point.x),yy(point.z),10,0,Math.PI*2)
    c.strokeStyle='#ffdc86';c.lineWidth=2;c.stroke()
    direction(pos,yaw)
    c.font='12px Georgia';c.fillStyle='#ffc487';c.fillText('N',426,30)
    c.strokeStyle='#ffc487';c.lineWidth=1
    c.beginPath();c.moveTo(426,36);c.lineTo(426,65);c.moveTo(420,45);c.lineTo(426,36);c.lineTo(432,45);c.stroke()

  }
}
