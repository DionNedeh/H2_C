import {box,postalGoal} from './post.js'
import {trackedGoal} from './progress.js'
import {shops,shopWalks,guestHouses} from './places.js'
import {clock,shell,wildlife,doors,keepers,prisms,lens} from './almanac.js'
import {branches} from './crossing.js'
import {wards,cityOf,cityRoutes,nearestStreet,postRuns,brass,cities} from './isles.js'
import {roadPaths,rail,shore,districts} from './land.js'
import {pip,conductor,nursery,chimes,berths} from './journey.js'

// Pause draws a single local map from the same roads, railway and live routes.
export function atlas(canvas){
  const c=canvas.getContext('2d')
  let cx,cz,scale,coast
  function coastline(){
    const coast=[]
    for(let i=0;i<=176;i++){
      const a=i*Math.PI/88
      for(let r=1.1;r>.8;r-=.008){
        const x=-2+59*r*Math.sin(a),z=-29+55*r*Math.cos(a)
        if(shore(x,z)<1.01){coast.push({x,z});break}
      }
    }
    return coast
  }
  const xx=x=>230+scale*(x-cx),yy=z=>225+scale*(z-cz)
  // Record the actual ink positions as we draw, including the inn's live
  // position. Give the tiny diamonds precedence over nearby captions.
  const markers=[]
  function marker(id,p){markers.push({id,x:xx(p.x),y:yy(p.z)})}
  function pick(clientX,clientY){
    const box=canvas.getBoundingClientRect()
    const zoom=Math.min(box.width/460,box.height/450)
    if(!zoom)return
    const x=230+(clientX-box.left-box.width/2)/zoom,y=225+(clientY-box.top-box.height/2)/zoom
    if(x<0||y<0||x>460||y>450)return
    let best=12,selected
    for(const m of markers){
      const gap=m.width?Math.max(Math.abs(m.x-x)-m.width/2,Math.abs(m.y-y)-7,0)+10:Math.hypot(m.x-x,m.y-y)
      // The inn is painted over its mooring. The topmost mark wins a tie.
      if(gap<=best){best=gap;selected=m.id}
    }
    return selected
  }
  function line(path,color,width){
    c.strokeStyle=color;c.lineWidth=width;c.beginPath()
    for(const p of path)c.lineTo(xx(p.x),yy(p.z))
    c.stroke()
  }
  function dot(p,color,size){
    c.beginPath();c.fillStyle=color;c.arc(xx(p.x),yy(p.z),size,0,2*Math.PI);c.fill()
  }
  function compass(){
    c.save();c.translate(426,49)
    c.font='bold 12px Georgia';c.fillStyle='#ffdaa2';c.fillText('N',0,-21)
    c.strokeStyle='#ffdaa28a';c.lineWidth=.84
    c.beginPath();c.arc(0,0,14,0,Math.PI*2);c.stroke()
    for(let i=0;i<8;i++){
      const h=i===0?18:i%2?10:15,w=i%2?1.25:2.6
      c.fillStyle=i===0?'#ffdc9f':i%2?'#b19ec2':'#e9baa1'
      c.beginPath();c.moveTo(-w,0);c.lineTo(0,-h);c.lineTo(w,0);c.fill()
      c.rotate(Math.PI/4)
    }
    c.restore()
  }
  function paper(a,b){
    const g=c.createLinearGradient(15,0,430,440)
    g.addColorStop(0,a);g.addColorStop(1,b)
    c.fillStyle=g;c.fillRect(0,0,460,450)
    // Fine foil contours stay behind the street ink and marker labels.
    c.lineWidth=.83;c.strokeStyle='#f8dcb61a'
    for(let i=0;i<18;i++){
      c.beginPath()
      const h=26*i
      c.moveTo(0,h+16);c.bezierCurveTo(130,h-65,305,h+61,460,h-18);c.stroke()
    }
  }
  function caption(p,text,dx,dy,id){
    const x=xx(p.x),y=yy(p.z)
    if(id){
      marker(id,p)
      markers.push({id,x:x+dx,y:y+dy-5,width:c.measureText(text)?.width||text.length*6})
    }
    c.fillStyle='#fff1d8';c.strokeStyle='#15142d';c.lineWidth=4
    c.strokeText(text,x+dx,y+dy);c.fillText(text,x+dx,y+dy)
  }
  function cityMap(city,player){
    const warm=city===brass,id=city.id-1
    c.beginPath();c.arc(230,225,scale*35.12,0,Math.PI*2)
    c.fillStyle=warm?'#5a3643':'#214764';c.fill()
    c.strokeStyle=warm?'#da9657':'#85d5cf';c.lineWidth=2;c.stroke()
    c.save();c.clip()
    paper(warm?'#804451':'#346c83',warm?'#41243b':'#182b56')
    for(const r of [33,34.35]){
      c.beginPath();c.arc(230,225,scale*r,0,Math.PI*2)
      c.strokeStyle=warm?'#eab4788b':'#8bece08b';c.stroke()
    }
    const branch=branches[id]
    const shops=guestHouses.filter(r=>r.city===city)
    const lanes=shops.map(({door})=>[door,nearestStreet(city,door)])
    for(const [ink,extra] of [['#12102889',3],[warm?'#e2ad73':'#98dad9',1.4],[warm?'#9b5851':'#428499',0]]){
      for(const [i,route] of cityRoutes[id].entries())line(route,ink,(i?9:14)+extra)
      for(const lane of lanes)line(lane,ink,6+extra)
    }
    for(const track of player.links)if(cityOf(track.a)===city)line(track.curve.getSpacedPoints(32),'#bbfdff',1.5)
    const approach=Array.from({length:25},(_,i)=>branch.at(branch.length-24+i))
    c.setLineDash([3,4]);line(approach,'#ffdf92',2);c.setLineDash([])
    if(!warm&&player.voyage.stage>=7)for(const [i,node] of prisms.entries()){
      const lit=player.voyage.prisms[i]===node.target
      marker(node.id,node.p)
      if(lit&&player.voyage.stage===7)line([node.p,shell],'#8ffff8',1.6)
      dot(node.p,'#24132d',6);dot(node.p,lit?'#8ffff8':'#ffb873',4)
    }
    for(const site of [...doors,...wildlife,...keepers].filter(p=>p.city===city)){
      marker(site.id,site.p)
      dot(site.p,player.voyage.marks.has(site.id)?'#ffe19c':'#e0c5ee',site.kind?2.32:3.44)
    }
    const target=warm?clock:shell
    dot(target,'#24132d',19);dot(target,warm?'#f2a455':'#6fddde',14)
    c.font='20px Georgia';caption(target,warm?'◷':'✧',0,7,warm?'clock':'shell')
    for(const shop of shops){
      const x=xx(shop.door.x),y=yy(shop.door.z)
      c.save();c.translate(x,y);c.rotate(.785)
      c.fillStyle='#201838';c.fillRect(-6,-6,12,12)
      c.fillStyle=player.visits.done.has(shop.id)?'#ffd369':player.visits.orders.has(shop.id)?'#ee93ce':'#80e1e3'
      c.fillRect(-4,-4,8,8);c.restore()
      c.font='italic 12px Georgia';caption(shop.door,(player.visits.best.has(shop.id)?'✉ ':'')+shop.name,0,17,shop.id)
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
      caption(w.p,(done?'✦ ':'')+w.name,w===wards[0]?28:0,w===wards[3]?-22:-12,'ward/'+w.id)
    }
    c.font='14px Georgia';caption(branch.step,'Skytrain',0,24,'station/'+city.id)
    dot(branch.step,'#f8c872',5)
    const mailbox=postRuns[id].at(-1)
    dot(mailbox,'#231634',6.3);dot(mailbox,'#ffd28a',4.7);dot(mailbox,'#352045',2)
  }
  function direction(pos,yaw){
    c.save();c.translate(xx(pos.x),yy(pos.z));c.rotate(Math.PI-yaw)
    c.beginPath();c.moveTo(0,-11);c.lineTo(7,7);c.lineTo(0,4);c.lineTo(-7,7);c.closePath()
    c.fillStyle='#f2d2ff';c.strokeStyle='#642390';c.lineWidth=2;c.fill();c.stroke();c.restore()
  }
  function draw(player,yaw){
    markers.length=0
    const q=player.quest,a=player.visits,run=player.voyage?.run
    const point=a.post?postalGoal(a.post).p:run?run.path[run.index]:trackedGoal(player).p
    const pos=a.returnPoint?.p||player.p
    if(a.returnPoint)yaw=a.returnPoint.yaw
    c.setTransform(2,0,0,2,0,0)
    const night=c.createLinearGradient(0,0,460,430)
    night.addColorStop(0,'#49365e');night.addColorStop(.48,'#182142');night.addColorStop(1,'#3f2c59')
    c.fillStyle=night;c.fillRect(0,0,460,450)
    for(let i=0;i<410;i++){
      const x=(83*i+.31*i*i)%460,y=(17*i+.69*i*i)%450
      c.fillStyle=i%11?'#fccafa45':'#ffdcacac'
      c.fillRect(x,y,i%11?1:1.7,i%11?1:1.7)
    }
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
    coast??=coastline()
    line(coast,'#66cedc1f',18);line(coast,'#66cedc42',8);line(coast,'#e3d697',2)
    c.save();c.clip()
    paper('#386068','#162e45')
    c.beginPath();c.moveTo(0,94);c.bezierCurveTo(141,117,223,99,186,227)
    c.bezierCurveTo(169,266,231,344,123,395);c.lineTo(0,410);c.closePath()
    c.fillStyle='#3a8095bd';c.fill()
    for(const [ink,extra] of [['#0d1e3277',2.6],['#d8b68e',1.1],['#8b786c',0]]){
      for(const {width,route} of roadPaths)line(route,ink,width*2.5+extra)
      for(const path of shopWalks)line(path,ink,2.4+extra)
    }
    for(const pond of [{x:-4.5,z:2},{x:27,z:-11}]){
      dot(pond,'#558890',13);dot(pond,'#163a61',11)
    }
    c.setLineDash([2,4]);line(rail.getSpacedPoints(126),'#efc370',1.6);c.setLineDash([])
    for(const route of player.links)if(!cityOf(route.a))line(route.curve.getSpacedPoints(40),'#94d9e8',1.3)
    for(const site of [...wildlife,...doors])if(!site.city){
      marker(site.id,site.p)
      dot(site.p,player.voyage.marks.has(site.id)?'#ffe19c':'#e0c5ee',2.65)
    }
    for(const path of [q.school,q.road])line(path.keys.map(k=>k.p),'#ffbf66',1.8)
    if(a.post||run){
      const left=run?run.path.slice(run.index):a.post.route.slice(a.post.index)
      c.setLineDash([3,4]);line([pos,...left],'#87eeff',1.65);c.setLineDash([])
      for(const p of left)dot(p,'#95faff',3)
    }
    dot(box,'#ffeea8',3.1)
    dot(lens,'#13132d',6);dot(lens,'#ffd988',4);dot(lens,'#39204f',2.6)
    marker('orrery',lens)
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
      marker(shop.id,p)
      dot(p,'#13132d',4.8)
      c.save();c.translate(xx(p.x),yy(p.z));c.rotate(Math.PI*.25)
      c.fillStyle=a.done.has(shop.id)?'#ffd369':a.orders.has(shop.id)?'#ee93ce':'#80e1e3'
      c.fillRect(-2.45,-2.45,4.9,4.9);c.restore()
      if(a.best.has(shop.id))sent(p)
    }
    c.font='14px Georgia'
    const labels=[
      [pip,'Pip · Garden',34,34],[chimes,'Tideglass',21,21],[districts[2].p,'Bellwater',-73,6],
      [conductor,'Cato · Belfry',23,-20],[nursery,'Nell · Lagoon',9,32],
      [districts[5].p,'Walking Quarter',-62,-18],[berths[1].p,'Poppy Cove',-13,21]
    ]
    labels.forEach(([spot,name,dx,dy],id)=>{
      const known=player.journal?.earned.has('district/'+id)
      dot(spot,known?'#ffd18c':'#aca2c2',3.2)
      caption(spot,(known?'✦ ':'')+name,dx,dy,['pip','pier','district/2','rail','tide','district/5','district/6'][id])
    })
    // Keep the moving label clear of the berth names.
    const below=q.inn.z< -24
    c.font='italic 13px Georgia';caption(q.inn,'The inn',-26,below?19:-12,'inn')
    dot(q.inn,'#fa8577',5)
    if(a.best.has('inn'))sent(q.inn)
    if(q.roundTrip){
      c.font='italic 13px Georgia'
      for(const branch of branches){
        if(branch.city!==brass&&player.voyage.stage<5)continue
        const end=branch.city===brass?{x:50,z:-32}:{x:18,z:-80}
        c.setLineDash([3,5]);line([conductor,branch.at(branch.length*.29),end],'#ffcd79',1.7);c.setLineDash([])
        caption(end,'→ '+branch.city.name,branch.city===brass?-8:0,-4,'station/'+branch.city.id)
      }
    }
    }
    compass()
    c.beginPath();c.arc(xx(point.x),yy(point.z),10,0,Math.PI*2)
    c.strokeStyle='#ffdc86';c.lineWidth=2;c.stroke()
    direction(pos,yaw)
  }
  return Object.assign(draw,{pick})
}
