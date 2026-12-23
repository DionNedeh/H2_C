import {box,postalGoal} from './post.js'
import {trackedGoal} from './progress.js'
import {shops,shopWalks,guestHouses} from './places.js'
import {clock,shell,wildlife,doors,keepers,prisms,lens} from './almanac.js'
import {branches} from './crossing.js'
import {wards,cityOf,cityRoutes,nearestStreet,postRuns,brass,cities} from './isles.js'
import {roadPaths,rail,shore,districts,elevation} from './land.js'
import {pip,conductor,nursery,chimes,berths} from './journey.js'
import {routeBetween} from './map-route.js'

const ink='#4a2a3f',sepia='#8a5a3c',cream='#fff6df'
export const gems={open:'#2bb3b8',started:'#e06cb4',served:'#f5bd45'}
// Small stamps for the places everybody asks for, centred on their own spot.
const icons={
  lantern:'M-5 -5H5L7 8H-7ZM-6 -5L0 -11L6 -5ZM-7 8H7V10.5H-7ZM0 -2Q3 2 0 5Q-3 2 0 -2Z',
  bell:'M0 -10Q6 -9 6 -1Q6 5 9 7H-9Q-6 5 -6 -1Q-6 -9 0 -10ZM-2.5 8H2.5V10.5H-2.5Z',
  tower:'M-5 10V-2L0 -11L5 -2V10ZM-8 10H8V12H-8ZM-2 1A2 2 0 1 1 -2 1.1Z',
  lotus:'M0 8Q-12 7 -11 -2Q-7 -1 -5 2Q-6 -5 0 -10Q6 -5 5 2Q7 -1 11 -2Q12 7 0 8Z',
  inn:'M-9 2V-5L0 -12L9 -5V2ZM-5 2L-8 11H-3L-2 2ZM5 2L8 11H3L2 2ZM-2 -3H2V2H-2Z',
  moth:'M0 -2Q-10 -11 -11 -3Q-11 3 -2 2Q-8 5 -5 9Q-1 9 0 3Q1 9 5 9Q8 5 2 2Q11 3 11 -3Q10 -11 0 -2Z',
  awning:'M-9 -8H9L11 -1Q8 2 5.5 -1Q3 2 0 -1Q-3 2 -5.5 -1Q-8 2 -11 -1ZM-8 2.5H8V9H-8Z',
  step:'M-9 -1L0 -10L9 -1H5V9H-5V-1Z',
  post:'M-5 10V-4Q-5 -9 0 -9Q5 -9 5 -4V10ZM-3 -3H3V-1.5H-3Z',
  tree:'M0 10V3M-7 2Q-10 -4 -4 -6Q-3 -11 2 -10Q7 -10 7 -5Q11 -2 7 2Q0 5 -7 2Z',
  wave:'M-9 0Q-6 -4 -3 0T3 0T9 0'
}
const shapes={}
const shape=name=>typeof Path2D==='undefined'?null:shapes[name]??=new Path2D(icons[name])
// Its own small sequence, so the map never disturbs the scenery's.
function dice(seed){return ()=>(seed=(seed*16807)%2147483647)/2147483647}

// Pause draws a single local map from the same roads, railway and live routes.
// The paper, its hills and its water are drawn once for each island. The ink
// for doors, people and the route goes on top every time the map opens.
export function atlas(canvas){
  const screen=canvas.getContext('2d')
  let c=screen,cx,cz,scale,coast
  const sheets=new Map()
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
  function sleepers(track){
    c.lineCap='butt';c.setLineDash([1.3,4.7]);line(track,'#7a4a35',5.6);c.setLineDash([]);c.lineCap='round'
  }
  function dot(p,color,size){
    c.beginPath();c.fillStyle=color;c.arc(xx(p.x),yy(p.z),size,0,2*Math.PI);c.fill()
  }
  function stamp(name,p,fill,size=.72,outline=ink){
    const d=shape(name)
    c.save();c.translate(xx(p.x),yy(p.z));c.scale(size,size)
    c.lineWidth=5;c.strokeStyle=cream
    if(d){
      if(fill){c.stroke(d);c.fillStyle=fill;c.fill(d,'evenodd')}
      c.lineWidth=1.7;c.strokeStyle=outline;c.stroke(d)
    }
    c.restore()
  }
  function gem(p,fill,size){
    c.save();c.translate(xx(p.x),yy(p.z));c.rotate(Math.PI*.25)
    c.fillStyle=cream;c.fillRect(-size-2.2,-size-2.2,size*2+4.4,size*2+4.4)
    c.fillStyle=ink;c.fillRect(-size-1,-size-1,size*2+2,size*2+2)
    c.fillStyle=fill;c.fillRect(-size,-size,size*2,size*2)
    c.fillStyle='#ffffff8c';c.fillRect(-size,-size,size,size)
    c.restore()
  }
  function compass(){
    c.save();c.translate(424,46)
    c.beginPath();c.arc(0,0,22,0,Math.PI*2);c.fillStyle='#fff3d2c9';c.fill()
    c.font='bold 13px Georgia';c.fillStyle=ink;c.fillText('N',0,-25)
    c.strokeStyle=sepia;c.lineWidth=1
    c.beginPath();c.arc(0,0,16,0,Math.PI*2);c.stroke()
    c.beginPath();c.arc(0,0,13.5,0,Math.PI*2);c.stroke()
    for(let i=0;i<8;i++){
      const h=i===0?21:i%2?10:16,w=i%2?1.5:3
      c.fillStyle=i===0?'#a3324f':i%2?'#b98d5f':'#6b3f52'
      c.beginPath();c.moveTo(-w,0);c.lineTo(0,-h);c.lineTo(w,0);c.fill()
      c.rotate(Math.PI/4)
    }
    c.restore()
  }
  const wash=(x,y,r,color)=>{
    const g=c.createRadialGradient?.(x,y,0,x,y,r)
    if(!g)return
    g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00')
    c.fillStyle=g;c.fillRect(0,0,460,450)
  }
  function parchment(){
    const g=c.createLinearGradient(20,0,430,450)
    g.addColorStop(0,'#f6e6c0');g.addColorStop(1,'#e8cf9d')
    c.fillStyle=g;c.fillRect(0,0,460,450)
    for(const [x,y,r] of [[60,390,150],[420,120,130],[210,30,120],[330,430,110]])wash(x,y,r,'#c9935230')
  }
  // Fine strokes run down every slope. Steeper ground gets longer, darker
  // ink, which is all an old engraver needed to raise a hill off the page.
  function relief(inside,x0,x1,z0,z1,gap){
    const roll=dice(4177)
    for(let z=z0;z<z1;z+=gap)for(let x=x0;x<x1;x+=gap){
      const u=x+(roll()-.5)*gap*.8,w=z+(roll()-.5)*gap*.8
      if(!inside(u,w))continue
      const dx=elevation(u+.5,w)-elevation(u-.5,w),dz=elevation(u,w+.5)-elevation(u,w-.5),slope=Math.hypot(dx,dz)
      if(slope<.055)continue
      const len=Math.min(7.2,2.4+slope*11),shade=Math.min(.62,.17+slope*.8)*(dx-dz>0?.62:1)
      const px=xx(u),py=yy(w),ux=-dx/slope,uy=-dz/slope
      c.strokeStyle='rgba(112,66,44,'+shade.toFixed(2)+')';c.lineWidth=.95
      c.beginPath();c.moveTo(px,py);c.lineTo(px+ux*len,py+uy*len);c.stroke()
    }
  }
  function ripples(seed,count,where){
    const roll=dice(seed)
    for(let i=0,n=0;i<count*12&&n<count;i++){
      const x=roll()*460,y=roll()*450
      if(!where((x-230)/scale+cx,(y-225)/scale+cz))continue
      n++
      stampAt('wave',x,y,.42+.25*roll(),'#3f7f8c'+(n%3?'7a':'b0'))
    }
  }
  function stampAt(name,x,y,size,color){
    const d=shape(name)
    if(!d)return
    c.save();c.translate(x,y);c.scale(size,size);c.strokeStyle=color;c.lineWidth=1.9;c.stroke(d);c.restore()
  }
  const grow=(path,ox,oz,by)=>path.map(p=>{
    const d=Math.hypot(p.x-ox,p.z-oz)
    return {x:ox+(p.x-ox)*(d+by)/d,z:oz+(p.z-oz)*(d+by)/d}
  })
  function sea(shoreline,ox,oz){
    c.fillStyle='#8fc0bd9c';c.fillRect(0,0,460,450)
    wash(230,225,290,'#f3e2b859')
    // Three ruled waterlines, each a little fainter and further out.
    for(const [by,color,width] of [[4.2,'#3f7f8c38',.9],[2.6,'#3f7f8c66',1],[1.2,'#3f7f8c99',1.2]])line(grow(shoreline,ox,oz,by),color,width)
  }
  const vesperRoads=[...roadPaths,...shopWalks.map(route=>({width:.9,route}))]
  function vesperSheet(){
    parchment()
    coast??=coastline()
    sea(coast,-2,-29)
    ripples(90121,30,(x,z)=>shore(x,z)>1.05)
    c.save()
    line(coast,'#fff3d2',5);c.beginPath();for(const p of coast)c.lineTo(xx(p.x),yy(p.z));c.clip()
    const land=c.createLinearGradient(80,20,380,430)
    land.addColorStop(0,'#efdcae');land.addColorStop(.5,'#f7e8c4');land.addColorStop(1,'#e9cf9a')
    c.fillStyle=land;c.fillRect(0,0,460,450)
    wash(xx(0),yy(2),88,'#a9b57a5c');wash(xx(30),yy(-8),76,'#a9b57a52');wash(xx(16),yy(-60),84,'#c99a6e4d')
    // The salt shallows are wet enough for ripples and dry enough to walk.
    const flat=(x,z)=>elevation(x,z)<-.08&&shore(x,z)<.99
    c.fillStyle='#b3ccb9'
    for(let z=-53;z<26;z+=.45)for(let x=-60,from=NaN;x<4;x+=.45){
      // Whole runs at once. Single dabs would leave a grid between them.
      const wet=flat(x,z)
      if(wet&&isNaN(from))from=x
      else if(!wet&&!isNaN(from)){c.fillRect(xx(from)-1,yy(z)-1,xx(x)-xx(from)+1,2.2);from=NaN}
    }
    ripples(5517,26,flat)
    relief((x,z)=>shore(x,z)<.99,-60,56,-84,26,1.75)
    const roll=dice(7793),clear=(x,z)=>vesperRoads.every(({route})=>route.every((p,i)=>i%6||Math.hypot(p.x-x,p.z-z)>3.4))&&shops.every(r=>Math.hypot(r.x-x,r.z-z)>4.5)
    for(let i=0,n=0;i<420&&n<30;i++){
      const x=-58+roll()*112,z=-82+roll()*106
      if(shore(x,z)>.94||elevation(x,z)<.05||!clear(x,z)||Math.hypot(x-27,z+11)<7||Math.hypot(x+4.5,z-2)<6)continue
      n++
      stamp('tree',{x,z},n%3?'#a88bc9':'#8fa56c',.5+.16*roll(),'#6b4a63')
    }
    for(const [color,extra] of [['#7a4a35',2.8],['#fbeecb',1]]){
      for(const {width,route} of roadPaths)line(route,color,width*2.5+extra)
      for(const path of shopWalks)line(path,color,2.4+extra)
    }
    for(const pond of [{x:-4.5,z:2},{x:27,z:-11}]){
      dot(pond,'#3f7f8c',14);dot(pond,'#cfe8df',12.6);dot(pond,'#7db8bb',11)
      stampAt('wave',xx(pond.x),yy(pond.z)-3,.62,'#f4fff4');stampAt('wave',xx(pond.x)+2,yy(pond.z)+3,.5,'#f4fff4')
    }
    const track=rail.getSpacedPoints(126)
    line(track,'#7a4a35',3.6);line(track,'#f0bf66',1.8)
    sleepers(track)
    c.restore()
    line(coast,'#5c3646',1.9)
  }
  function citySheet(city){
    const warm=city===brass,id=city.id-1
    parchment()
    const rim=Array.from({length:97},(_,i)=>({x:city.x+35.1*Math.sin(i*Math.PI/48),z:city.z+35.1*Math.cos(i*Math.PI/48)}))
    sea(rim,city.x,city.z)
    const inside=(x,z)=>Math.hypot(x-city.x,z-city.z)<33
    ripples(3301+id,26,(x,z)=>Math.hypot(x-city.x,z-city.z)>37)
    line(rim,'#fff3d2',6)
    c.save();c.beginPath();c.arc(230,225,scale*35.1,0,Math.PI*2);c.clip()
    const land=c.createLinearGradient(60,40,400,420)
    land.addColorStop(0,warm?'#f0cf9b':'#dfe6cd');land.addColorStop(1,warm?'#dfa974':'#bcd5cb')
    c.fillStyle=land;c.fillRect(0,0,460,450)
    wash(230,225,150,'#fff5d680')
    relief(inside,city.x-34,city.x+34,city.z-34,city.z+34,1.55)
    const houses=guestHouses.filter(r=>r.city===city),lanes=houses.map(({door})=>[door,nearestStreet(city,door)])
    const roll=dice(6101+id),near=(x,z)=>cityRoutes[id].every(route=>route.every((p,i)=>i%5||Math.hypot(p.x-x,p.z-z)>3))&&houses.every(r=>Math.hypot(r.door.x-x,r.door.z-z)>4)
    for(let i=0,n=0;i<300&&n<20;i++){
      const x=city.x-31+roll()*62,z=city.z-31+roll()*62
      if(!inside(x,z)||!near(x,z))continue
      n++
      stamp('tree',{x,z},warm?(n%2?'#e59a4c':'#94a25c'):(n%2?'#ef9d92':'#86b7b4'),.56+.2*roll(),'#6b4a4a')
    }
    for(const [color,extra] of [['#7a4a35',3],['#fff1cd',1]]){
      for(const [i,route] of cityRoutes[id].entries())line(route,color,(i?9:14)+extra)
      for(const lane of lanes)line(lane,color,6+extra)
    }
    for(const r of [33,34.35]){
      c.beginPath();c.arc(230,225,scale*r,0,Math.PI*2);c.lineWidth=1.1
      c.strokeStyle=warm?'#a8623a':'#3f8a8c';c.stroke()
    }
    c.restore()
    line(rim,'#5c3646',2)
  }
  function sheet(key,paint){
    if(typeof document==='undefined'){paint();return}
    let page=sheets.get(key)
    if(!page){
      page=document.createElement('canvas');page.width=920;page.height=900
      c=page.getContext('2d');c.setTransform(2,0,0,2,0,0)
      c.lineCap='round';c.lineJoin='round'
      paint()
      c=screen;sheets.set(key,page)
    }
    c.drawImage(page,0,0,460,450)
  }
  function caption(p,text,dx,dy,id){
    const x=xx(p.x),y=yy(p.z)
    if(id){
      marker(id,p)
      markers.push({id,x:x+dx,y:y+dy-5,width:c.measureText(text)?.width||text.length*6})
    }
    c.fillStyle='#3a1f38';c.strokeStyle='#fff3d3e6';c.lineWidth=4.2
    c.strokeText(text,x+dx,y+dy);c.fillText(text,x+dx,y+dy)
  }
  function envelope(p){
    const x=xx(p.x)+8,y=yy(p.z)-8
    c.fillStyle='#fff8e6';c.fillRect(x-5,y-3.5,10,7)
    c.strokeStyle='#7a2f4a';c.lineWidth=1.2
    c.strokeRect(x-5,y-3.5,10,7)
    c.beginPath();c.moveTo(x-5,y-3.5);c.lineTo(x,y+.8);c.lineTo(x+5,y-3.5);c.stroke()
  }
  const sites=(list,player)=>{
    for(const site of list){
      marker(site.id,site.p)
      const found=player.voyage.marks.has(site.id)
      dot(site.p,ink,site.kind?3.5:4.5);dot(site.p,found?gems.served:'#e9dcf3',site.kind?2.3:3.3)
    }
  }
  const served=(a,shop)=>a.done.has(shop.id)?gems.served:a.orders.has(shop.id)?gems.started:gems.open
  function cityMap(city,player){
    const warm=city===brass,id=city.id-1
    sheet(id+1,()=>citySheet(city))
    c.save();c.beginPath();c.arc(230,225,scale*35.12,0,Math.PI*2);c.clip()
    const branch=branches[id]
    for(const track of player.links)if(cityOf(track.a)===city)line(track.curve.getSpacedPoints(32),'#2f8fa3',1.8)
    const approach=Array.from({length:25},(_,i)=>branch.at(branch.length-24+i))
    line(approach,'#7a4a35',4);line(approach,'#f0bf66',2)
    sleepers(approach)
    if(!warm&&player.voyage.stage>=7)for(const [i,node] of prisms.entries()){
      const lit=player.voyage.prisms[i]===node.target
      marker(node.id,node.p)
      if(lit&&player.voyage.stage===7)line([node.p,shell],'#1f9d9a',2)
      dot(node.p,ink,7);dot(node.p,lit?'#8ffff0':'#ffb873',5)
    }
    sites([...doors,...wildlife,...keepers].filter(p=>p.city===city),player)
    const target=warm?clock:shell
    dot(target,ink,19);dot(target,'#fff3d2',17);dot(target,warm?'#eeaa58':'#79d3d0',14)
    c.font='20px Georgia';caption(target,warm?'◷':'✧',0,7,warm?'clock':'shell')
    for(const shop of guestHouses.filter(r=>r.city===city)){
      gem(shop.door,served(player.visits,shop),4.5)
      c.font='italic 13px Georgia';caption(shop.door,(player.visits.best.has(shop.id)?'✉ ':'')+shop.name,0,19,shop.id)
    }
    c.restore()
    const post=player.visits.post,run=player.voyage.run
    const rest=post?post.route.slice(post.index):run?.path.slice(run.index)
    if(rest){
      c.setLineDash([3,4]);line([player.visits.returnPoint?.p||player.p,...rest],'#a3324f',1.8);c.setLineDash([])
      for(const p of rest)dot(p,'#a3324f',3.3)
    }
    c.font='15px Georgia'
    for(const w of wards.filter(w=>w.city===city)){
      const done=player.voyage.marks.has('ward/'+w.id)
      caption(w.p,(done?'✦ ':'')+w.name,w===wards[0]?-5:0,w===wards[0]?-57:w===wards[3]?-22:-12,'ward/'+w.id)
    }
    c.font='14px Georgia';caption(branch.step,'Skytrain',0,26,'station/'+city.id)
    stamp('step',branch.step,'#f3c066',.7)
    stamp('post',postRuns[id].at(-1),'#c4485f',.62)
  }
  function direction(pos,yaw){
    c.save();c.translate(xx(pos.x),yy(pos.z));c.rotate(Math.PI-yaw)
    // A short fan of light shows which way the camera is looking.
    const g=c.createLinearGradient(0,0,0,-34)
    g.addColorStop(0,'#8b3fc27a');g.addColorStop(1,'#8b3fc200')
    c.fillStyle=g;c.beginPath();c.moveTo(0,0);c.lineTo(-17,-34);c.lineTo(17,-34);c.closePath();c.fill()
    c.beginPath();c.moveTo(0,-12);c.lineTo(8,8);c.lineTo(0,4.5);c.lineTo(-8,8);c.closePath()
    c.lineWidth=5;c.strokeStyle=cream;c.stroke()
    c.fillStyle='#7a2fae';c.strokeStyle='#33124f';c.lineWidth=1.6;c.fill();c.stroke();c.restore()
  }
  function draw(player,yaw){
    markers.length=0
    draw.live=null
    const q=player.quest,a=player.visits,run=player.voyage?.run
    const point=a.post?postalGoal(a.post).p:run?run.path[run.index]:trackedGoal(player).p
    const pos=a.returnPoint?.p||player.p
    if(a.returnPoint)yaw=a.returnPoint.yaw
    c=screen
    c.setTransform(2,0,0,2,0,0)
    c.textAlign='center';c.lineCap='round';c.lineJoin='round'
    const city=cityOf(player.last)
    cx=city?.x??-2;cz=city?.z??-29;scale=city?5.55:3.78
    if(q.trip?.line){
      cx=39;cz=-66;scale=2.28
      parchment()
      c.fillStyle='#8fc0bd9c';c.fillRect(0,0,460,450)
      ripples(811,70,()=>true)
      for(const place of [{x:-2,z:-29,r:56,name:'Vesper'},...cities]){
        dot(place,'#3f7f8c40',place.r*scale+9);dot(place,'#fff3d2',place.r*scale+3)
        dot(place,'#5c3646',place.r*scale+1.4);dot(place,place===brass?'#ecc48e':place.id?'#c8dccd':'#f4e3b8',place.r*scale)
        c.font='20px Georgia';caption(place,place.name,0,-10)
      }
      for(const branch of branches){
        const path=Array.from({length:80},(_,i)=>branch.at(branch.length*i/79)),on=q.trip.line===branch
        line(path,'#7a4a35',on?6:4);line(path,on?'#ffcf6e':'#c9ab86',on?3.4:2)
        dot(branch.step,'#7a4a35',6);dot(branch.step,'#ffcf89',4)
      }
      direction(pos,yaw)
      draw.live={x:xx(pos.x),y:yy(pos.z)}
      return
    }
    if(city)cityMap(city,player)
    else{
      sheet(0,vesperSheet)
      for(const route of player.links)if(!cityOf(route.a))line(route.curve.getSpacedPoints(40),'#2f8fa3',1.6)
      sites([...wildlife,...doors].filter(site=>!site.city),player)
      for(const path of [q.school,q.road])if(path.keys.length>1){
        c.setLineDash([5,3]);line(path.keys.map(k=>k.p),'#c9702f',1.7);c.setLineDash([])
      }
      if(a.post||run){
        const left=run?run.path.slice(run.index):a.post.route.slice(a.post.index)
        c.setLineDash([3,4]);line([pos,...left],'#a3324f',1.8);c.setLineDash([])
        for(const p of left)dot(p,'#a3324f',3)
      }
      stamp('post',box,'#c4485f',.5)
      dot(lens,ink,7);dot(lens,'#ffd988',5.6);dot(lens,ink,3);dot(lens,'#fff6d8',1.7)
      marker('orrery',lens)
      for(const shop of shops){
        const p=shop.door
        marker(shop.id,p)
        gem(p,served(a,shop),3)
        if(a.best.has(shop.id))envelope(p)
      }
      c.font='15px Georgia'
      const labels=[
        [pip,'Pip · Garden',34,34,'lantern','#f0b34e'],[chimes,'Tideglass',30,24,'bell','#dc9a45'],[districts[2].p,'Bellwater',-73,6,'awning','#d9617c'],
        [conductor,'Cato · Belfry',23,-22,'tower','#5a78b8'],[nursery,'Nell · Lagoon',9,34,'lotus','#7fa8e8'],
        [districts[5].p,'Walking Quarter',-62,-18,'','#c98a52'],[berths[1].p,'Poppy Cove',-13,25,'moth','#b98ae0']
      ]
      labels.forEach(([spot,name,dx,dy,icon,fill],id)=>{
        const known=player.journal?.earned.has('district/'+id)
        if(icon)stamp(icon,spot,known?fill:'#d9c6a4',.68)
        else{dot(spot,ink,4);dot(spot,known?fill:'#d9c6a4',2.8)}
        caption(spot,(known?'✦ ':'')+name,dx,dy,['pip','pier','district/2','rail','tide','district/5','district/6'][id])
      })
      // Keep the moving label clear of the berth names.
      const below=q.inn.z< -24
      c.font='italic 14px Georgia';caption(q.inn,'The inn',-28,below?22:-14,'inn')
      stamp('inn',q.inn,'#d8493f',.78)
      if(a.best.has('inn'))envelope(q.inn)
      if(q.roundTrip){
        c.font='italic 14px Georgia'
        for(const branch of branches){
          if(branch.city!==brass&&player.voyage.stage<5)continue
          const end=branch.city===brass?{x:50,z:-32}:{x:18,z:-80}
          c.setLineDash([3,5]);line([conductor,branch.at(branch.length*.29),end],'#a8623a',1.9);c.setLineDash([])
          caption(end,'→ '+branch.city.name,branch.city===brass?-8:0,-4,'station/'+branch.city.id)
        }
      }
    }
    const path=a.post||run?[pos,point]:routeBetween(city?.id||0,pos,point)
    if(!a.post&&!run){
      c.setLineDash([.1,6.5]);line(path,'#fff6df',5);line(path,'#a3324f',3);c.setLineDash([])
    }
    compass()
    c.beginPath();c.arc(xx(point.x),yy(point.z),10,0,Math.PI*2)
    c.lineWidth=5;c.strokeStyle='#fff6dfd9';c.stroke()
    c.strokeStyle='#a3324f';c.lineWidth=2.4;c.stroke()
    direction(pos,yaw)
    draw.live={x:xx(pos.x),y:yy(pos.z),goal:[xx(point.x),yy(point.z)],path:path.map(p=>[xx(p.x),yy(p.z)])}
  }
  return Object.assign(draw,{pick,live:null})
}

// The walking dots and the ring that breathes round Nyx. A second canvas
// carries them, so the paper underneath is never drawn again for motion.
export function liveAtlas(canvas,page){
  const c=canvas.getContext('2d')
  let view=null,frame=0
  function clear(){c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,canvas.width,canvas.height)}
  function tick(now){
    frame=0
    if(page.hidden||!view){clear();return}
    clear();c.setTransform(2,0,0,2,0,0);c.lineCap='round'
    const t=now/1000,{x,y,goal,path}=view
    if(path){
      c.beginPath();for(const [u,w] of path)c.lineTo(u,w)
      c.setLineDash([9,30]);c.lineDashOffset=-t*21
      c.strokeStyle='#ffe9a8';c.lineWidth=3.4;c.stroke();c.setLineDash([])
      const s=.5+.5*Math.sin(t*2.6)
      c.beginPath();c.arc(goal[0],goal[1],13+s*4,0,Math.PI*2);c.strokeStyle='rgba(163,50,79,'+(.6-.45*s).toFixed(2)+')';c.lineWidth=2;c.stroke()
    }
    const r=t*.55%1
    c.beginPath();c.arc(x,y,9+r*17,0,Math.PI*2);c.strokeStyle='rgba(122,47,174,'+(.75*(1-r)).toFixed(2)+')';c.lineWidth=2.2;c.stroke()
    frame=requestAnimationFrame(tick)
  }
  return next=>{
    view=next
    if(matchMedia('(prefers-reduced-motion: reduce)').matches){clear();return}
    if(!frame)frame=requestAnimationFrame(tick)
  }
}
