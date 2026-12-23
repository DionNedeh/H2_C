import {MeshBasicMaterial} from 'three'
import {texture,random} from './art.js'
import {tau} from './motion.js'

// Paint the small architectural details once. Each façade fits inside a
// padded tile, so the windows and masonry filter down together at a distance.
export const tile={
  white:0,quay:1,clock:2,lantern:3,
  rose:4,lilac:5,ochre:6,slate:7,
  gallery:8,arcade:9,crown:10,panel:11,
  dome:12,shingles:13,beacon:14,cliffs:15
}

// What stands before the front door: nothing to fit, a workshop on the right
// with the door beside it, or a door in the middle.
export const fronts={plain:0,workshop:1,door:2}
// Where the painted windows stand, in parts of the wall. Three columns, and
// for the two rows the foot, the height and the width of an opening.
export const columns=[.186,.5,.814]
export const rows=[[.0669,.3355,.1826],[.602,.2718,.1529]]
// The lowest and highest line of the striped awning over the lower windows.
export const awning=[.356,.466]
// The foot of the two gilt straps round a house whose wall is h high, in
// metres above the foot of the wall. One runs along the head of the awnings,
// or just over the lower windows where there are none, and one under the
// eaves. Neither may cross an opening.
export const straps=(h,shaded)=>[h*(shaded?awning[1]:.415),h-.48]

let shared,material
export function harborMaterial(){
  return material??=new MeshBasicMaterial({map:harborAtlas(),vertexColors:true})
}
export function harborAtlas(){
  if(!shared){
    shared=paintAtlas()
    shared.anisotropy=4
  }
  return shared
}
function paintAtlas(){
  const rand=random(18479)
  return texture(1024,c=>{
    function paint(id,draw){
      c.save()
      c.translate(id%4*256,Math.floor(id/4)*256)
      c.beginPath();c.rect(0,0,256,256);c.clip()
      draw()
      c.restore()
    }
    function rect(color,x=0,y=0,w=256,h=256){
      c.fillStyle=color;c.fillRect(x,y,w,h)
    }
    function path(color,points,width=0){
      c.beginPath()
      for(const [x,y] of points)c.lineTo(x,y)
      if(width){c.lineWidth=width;c.strokeStyle=color;c.stroke()}
      else{c.fillStyle=color;c.fill()}
    }
    function disc(color,x,y,r){
      c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill()
    }
    function fill(x,y,w,h,...colors){
      const g=c.createLinearGradient(x,y,w,h)
      colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col))
      return g
    }
    function pool(x,y,r,color){
      const g=c.createRadialGradient(x,y,0,x,y,r)
      g.addColorStop(0,color);g.addColorStop(1,'#ff915100')
      rect(g,x-r,y-r,r*2,r*2)
    }
    const shadow='#241b38',iron='#583144',gold='#f7b26f',silk='#ffdfaa'
    const trim=fill(0,0,256,0,'#875649',gold,'#ffe299','#ce875c','#956050')
    const stone=fill(0,0,0,256,'#61415f','#be8f8c','#8c6f87','#3c315c')
    function blocks(dy,width){
      for(let j=0;j<256/dy;j++){
        const y=dy*j
        rect('#301b342c',0,y,256,2)
        for(let i=0;i<256/width+1;i++){
          const x=i*width-(j%2)*width*.5
          rect('#31142a25',x,y,2,dy)
          rect(rand()>.52?'#ffe1990d':'#0a073615',x+2,y+2,width-2,dy-2)
        }
      }
    }
    // Recessed arch, highlighted archivolt, patterned panes and a wash of
    // lamplight on the stone below the sill. A few homes are asleep.
    function window(x,base,w,h,lit=true,design=0){
      const radius=w*.5,top=base-h
      function arch(color,margin){
        const r=radius+margin
        c.beginPath();c.arc(x,top+radius,r,Math.PI,tau)
        c.lineTo(x+r,base+margin);c.lineTo(x-r,base+margin)
        c.closePath();c.fillStyle=color;c.fill()
      }
      if(lit)pool(x,top+.64*h,1.51*w,'#ff8f33ee')
      arch(shadow,w*.12);arch(lit?gold:'#ac7472',w*.072);arch(iron,w*.04)
      const glass=lit
        ?fill(0,top,0,base,rand()<.45?'#ffa252':'#ff8b54','#fff9c1','#fff0aa','#ff913f')
        :fill(0,top,0,base,'#1c203e','#5c4d71','#251d44')
      arch(glass,0)
      if(design!==1){
        c.save();c.clip()
        const muntin=Math.max(1.8,w*.037)
        rect(iron,x-radius,top+radius,w,muntin)
        rect(iron,x-muntin*.5,top,muntin,h)
        if(w>44){
          for(const k of [-1,1]){
            path(iron,[[x,top+radius],[x+k*radius,top]],muntin*.75)
            path('#ac3f4b9a',[[x+k*radius,top],[x+k*.72*radius,base-.28*h],[x+k*radius,base]])
          }
        }
        c.restore()
      }
      rect(iron,x-w*.65,base+2,w*1.3,6)
      rect(lit?silk:'#a98686',x-w*.65,base+1,w*1.3,3)
    }
    function garland(x,y,w){
      for(let i=0;i<19;i++){
        const u=x+rand()*w,b=y+rand()*9
        disc(rand()<.5?'#294a54':'#463d5a',u,b,4+rand()*5)
        if(rand()>.62)continue
        const depth=3+7*rand()
        for(let k=0;k<depth;k++)disc(k%2?'#df8bcc':'#b570bb',u+rand()*5,b+3.6*k,5-k*.38)
      }
    }
    paint(tile.white,()=>rect('#ffffff'))
    paint(tile.quay,()=>{
      rect(fill(0,0,0,256,'#684055','#a67c80','#715679','#372c55','#282241'))
      blocks(30,64)
      for(const x of [12,224]){
        rect('#4d3858',x,0,24,256);rect('#8e6b78',x+3,0,16,256)
      }
      // Indigo arches recede behind the two bronze columns. The warm
      // lights and distant balustrade are painted into the recess.
      window(128,224,164,184,false,1)
      rect(fill(0,119,0,224,'#2a213f','#231932','#50203a','#ac624d'),46,119,164,105)
      for(const x of [36,202]){
        rect(iron,x,122,21,100)
        rect(trim,x+4,122,13,100)
        rect(gold,x-4,116,29,9)
        rect(gold,x-4,212,29,9)
      }
      pool(128,170,82,'#ff9642de')
      for(let k=0;k<3;k++)window(77+k*51,196,25,56,rand()<.79)
      rect(iron,55,193,145,22)
      for(let x=61;x<204;x+=14)rect('#b88479',x,192,4,26)
      rect(gold,55,191,145,4)
      path(trim,[[102,22],[154,22],[141,54],[115,54]])
      rect(iron,0,6,256,19);rect(trim,0,11,256,8)
    })
    paint(tile.clock,()=>{
      rect('#33233d')
      disc(trim,128,128,124);disc(shadow,128,128,116)
      disc(gold,128,128,108)
      disc(fill(0,25,0,220,'#dc7847','#fff4b1','#ffd590','#dc7142'),128,128,100)
      c.save();c.translate(128,128)
      for(let k=0;k<48;k++){
        c.rotate(tau/48)
        if(k%4===0)path(iron,[[-6,89],[0,65],[6,89],[0,97]])
        else rect(iron,-1.6,85,3.2,9)
      }
      for(const [a,h] of [[.91,57],[-.467,77]]){
        c.save();c.rotate(a)
        path(iron,[[-5,18],[-4,-h+23],[-10,-h+17],[0,-h],[10,-h+17],[4,-h+23],[5,18]])
        c.restore()
      }
      c.restore()
      disc(shadow,128,128,12);disc(gold,128,128,6)
    })
    paint(tile.lantern,()=>{
      rect(fill(0,0,0,256,'#ee9a49','#ffeba3','#ffeece','#ffdc87','#ff8d3f'))
      for(const x of [0,126,248])rect(iron,x,0,8,256)
      for(const y of [4,46,196,240])rect(iron,0,y,256,6)
      for(const x of [68,190]){
        path(gold,[[x,46],[x-46,121],[x,196],[x+46,121]])
        path('#ffffdf',[[x,58],[x-36,121],[x,184],[x+36,121]])
      }
    })
    const finish=['#a04151','#795787','#be7864','#45587a']
    for(let i=0;i<4;i++)paint(tile.rose+i,()=>{
      rect(fill(0,0,0,256,'#31223f',finish[i],finish[i],'#472b4e'))
      blocks(18,46)
      for(const x of [8,238]){
        rect(iron,x-1,0,14,256);rect('#d8a58a',x+3,0,5,256)
        for(let j=0;j<5;j++)rect('#b48477',x-3,j*51,18,7)
      }
      for(const y of [12,124,242]){
        rect('#44283e',0,y,256,14)
        rect(trim,0,y+1,256,5)
      }
      for(const x of [54,128,202]){
        const lit=rand()>.28
        window(x,104,36,64,lit)
        window(x,230,43,79,i!==1||x!==128)
        if(rand()>.53)garland(x-21,104,42)
      }
      if(i%2===0){
        for(let j=0;j<21;j++)rect(j%2?'#f1c692':'#932838',12+j*11,136,11,26)
        rect(iron,12,162,231,4)
      }
      if(i===1)garland(42,20,176)
    })
    paint(tile.gallery,()=>{
      rect(stone);blocks(21,62)
      for(const x of [69,187])window(x,207,79,158)
      rect(trim,0,5,256,11);rect(iron,0,215,256,29)
      rect(gold,0,217,256,6)
      for(let j=0;j<14;j++)rect('#ae765a',j*19,165,3,51)
      rect(gold,0,160,256,6)
      garland(26,197,91);garland(150,197,82)
    })
    paint(tile.arcade,()=>{
      rect(stone);blocks(33,69)
      window(128,220,166,194,true,1)
      rect(fill(0,77,0,221,'#ffefbd','#ef8a4b','#4e2b49'),45,109,166,111)
      for(const x of [27,217]){
        rect('#bf8073',x,102,16,124);rect(silk,x+1,102,4,124)
        rect(gold,x-6,96,27,13)
      }
      rect(iron,0,220,256,36);rect(silk,0,224,256,9)
    })
    paint(tile.crown,()=>{
      rect(fill(0,0,0,256,'#402648','#906d88','#c7846b','#382640'))
      for(const x of [6,63,120,177,234]){
        window(x+10,188,29,93)
        path(trim,[[x+10,18],[x+26,61],[x+10,87],[x-6,61]])
      }
      rect(trim,0,221,256,17)
    })
    paint(tile.panel,()=>{
      rect(stone);blocks(32,64)
      for(const y of [6,218,247])rect(trim,0,y,256,8)
      for(const x of [28,217])rect('#574365',x,0,10,256)
      rect('#443457',49,37,151,144)
      rect('#795e7f',55,41,139,136)
    })
    paint(tile.dome,()=>{
      rect(fill(0,0,0,256,'#649dd3','#446aa7','#253774','#16234b'))
      for(const x of [11,123,235]){
        rect('#e8924a',x,0,9,256);rect(silk,x+1,0,4,256)
        for(const y of [74,167,239])path(gold,[[x-6,y],[x+5,y+16],[x+15,y],[x+6,y-16]])
      }
      for(const y of [78,174,239])rect('#e59458',0,y,256,4)
      for(const x of [72,184]){
        path('#ffdda6',[[x,95],[x-6,118],[x-16,122],[x-6,125],[x,151],[x+6,125],[x+16,122],[x+6,118]])
        pool(x,122,29,'#f9ad8099')
      }
    })
    paint(tile.shingles,()=>{
      rect('#214b6a')
      for(let y=-1;y<12;y++)for(let j=-1;j<12;j++){
        const x=j*24+y%2*12
        disc('#162446',x,21*y,15)
        disc(rand()>.57?'#324f76':'#3e6188',x,21*y-3,14)
      }
      for(const x of [5,243])rect(trim,x,0,7,256)
      rect(gold,0,242,256,8)
    })
    paint(tile.beacon,()=>{
      rect(fill(0,0,0,256,'#b98177','#efc9a5','#b0989f'))
      blocks(24,45)
      for(const y of [0,115,236]){
        rect('#993744',0,y,256,20);rect(trim,0,y,256,6)
      }
      window(128,202,39,45)
    })
    paint(tile.cliffs,()=>{
      // Break the slate into broad, offset bedding planes. Vertical marks
      // would compress to conspicuous pinstripes on the narrow sea stacks.
      rect(fill(0,0,0,256,'#524d72','#5a4a73','#40315a','#24213f'))
      const n=5
      let top=[]
      for(let y=-1;y<6;y++){
        const edge=[]
        for(let x=-1;x<n;x++){
          edge.push([x*78+(y%2)*24+rand()*26,y*56+Math.cos(1.3*x+.44*y)*19+rand()*17])
        }
        if(top.length)for(let x=0;x<n;x++){
          const a=top[x],b=top[x+1],d=edge[x],e=edge[x+1]
          const mid=[a[0]*.37+e[0]*.63,a[1]*.47+e[1]*.53]
          path(rand()>.42?'#e8afc41a':'#100b3325',[a,b,e,d])
          path('#f1bdd416',[a,b,mid])
          path('#120d3220',[d,mid,e])
          path('#bb9cb229',[a,b],2.6)
        }
        top=edge
      }
      for(let i=0;i<528;i++){
        const x=rand()*256,y=rand()*256,w=2+rand()*17
        path(rand()<.5?'#ebb3df0f':'#2b16401f',[[x,y],[x+w,y+w*.167],[x+w*.718,y+w*.313],[x+.36*w,y+w*.38]])
      }
      for(let i=0;i<147;i++){
        const x=rand()*256,y=rand()**2*54
        disc(rand()>.5?'#22475955':'#283c4f85',x,y,rand()*14)
      }
    })
  })
}
