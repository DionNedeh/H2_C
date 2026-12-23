import * as T from 'three'
import {random,texture} from './art.js'
import {tau} from './motion.js'

// Rugs, wallpapers and ceilings for the six trades that used to borrow the
// inn's. All of them are drawn, then knotted: a rug is a grid of wool, not a
// print, and the knots are what the eye finds at walking distance.
const around=(c,n,draw,turn=0)=>{
  for(let i=0;i<n;i++){c.save();c.rotate(turn+i*tau/n);draw(i);c.restore()}
}
const disc=(c,x,y,r,fill)=>{c.fillStyle=fill;c.beginPath();c.arc(x,y,r,0,tau);c.fill()}
const loop=(c,r,color,width)=>{c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.arc(0,0,r,0,tau);c.stroke()}
const line=(c,color,width,...xy)=>{
  c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(xy[0],xy[1])
  for(let i=2;i<xy.length;i+=2)c.lineTo(xy[i],xy[i+1])
  c.stroke()
}
const shape=(c,fill,edge,width,path)=>{
  c.beginPath();path();c.closePath()
  if(fill){c.fillStyle=fill;c.fill()}
  if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke()}
}
const oval=(c,x,y,a,b,turn,fill)=>{c.fillStyle=fill;c.beginPath();c.ellipse(x,y,a,b,turn,0,tau);c.fill()}
const place=(c,x,y,turn,k,draw)=>{c.save();c.translate(x,y);c.rotate(turn);c.scale(k,k);draw();c.restore()}

function star(c,r,points,waist,fill,edge){
  shape(c,fill,edge,1.6,()=>{
    for(let i=0;i<2*points;i++){
      const a=i*Math.PI/points,q=i%2?r*waist:r
      c.lineTo(q*Math.sin(a),-q*Math.cos(a))
    }
  })
}
function blossom(c,r,petal,heart='#ffd98a',petals=5){
  around(c,petals,()=>{
    oval(c,0,-r*.58,r*.36,r*.47,0,petal)
    line(c,'#ffffff70',1.2,0,-r*.24,0,-r*.82)
  })
  disc(c,0,0,r*.22,heart)
}
function sprig(c,length,leaf,bud){
  c.strokeStyle=leaf;c.lineWidth=2.6
  c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(length*.18,-length*.5,0,-length);c.stroke()
  for(let i=1;i<6;i++){
    const y=-length*i/6,x=length*.35*(i/6)*(1-i/6)
    for(const s of [-1,1])oval(c,x+s*length*.09,y-length*.04,length*.034,length*.1,s*.75,leaf)
  }
  if(bud)for(const [x,y] of [[0,-length],[length*.1,-length*.78],[-length*.05,-length*.6]])disc(c,x,y,length*.055,bud)
}
function gear(c,r,teeth,depth,fill,edge,width=2){
  shape(c,fill,edge,width,()=>{
    for(let i=0;i<teeth;i++)for(const [f,q] of [[0,r],[.13,r+depth],[.42,r+depth],[.55,r]]){
      const a=(i+f)*tau/teeth
      c.lineTo(q*Math.sin(a),-q*Math.cos(a))
    }
  })
}
function koi(c,body,patch,edge='#ffd796'){
  // Drawn 200 long along a bend, head up.
  shape(c,'#ffe9d0b0',edge,1.5,()=>{
    c.moveTo(8,84);c.bezierCurveTo(-34,118,-66,120,-74,156);c.bezierCurveTo(-40,136,-14,140,4,108)
    c.bezierCurveTo(16,142,44,140,58,162);c.bezierCurveTo(56,122,40,108,18,84)
  })
  for(const s of [-1,1])shape(c,'#ffe9d0a8',edge,1.3,()=>{
    c.moveTo(s*20-2,-34);c.bezierCurveTo(s*58,-34,s*74,-6,s*66,22);c.bezierCurveTo(s*48,2,s*32,-4,s*20-2,-8)
  })
  shape(c,body,edge,2.4,()=>{
    c.moveTo(0,-98);c.bezierCurveTo(34,-88,34,-30,26,6);c.bezierCurveTo(22,40,22,66,14,90)
    c.bezierCurveTo(4,92,2,72,-6,44);c.bezierCurveTo(-24,10,-36,-84,0,-98)
  })
  for(const [x,y,a,b,t] of [[4,-52,16,20,.3],[-4,-4,13,22,-.2],[12,40,8,18,.1]])oval(c,x,y,a,b,t,patch)
  for(let i=0;i<7;i++)for(let j=-1;j<=1;j++){
    c.strokeStyle='#5a2a3c55';c.lineWidth=1.2;c.beginPath();c.arc(j*11+i*1.6,-38+i*15,7,.2,Math.PI-.2);c.stroke()
  }
  for(const s of [-1,1])disc(c,s*13,-78,3.4,'#24122c')
}
function lampion(c,color,edge='#ffd48a'){
  line(c,edge,2,0,-46,0,-30)
  oval(c,0,0,25,30,0,color);oval(c,0,0,11,27,0,'#fff3c288')
  c.strokeStyle=edge;c.lineWidth=2
  for(const a of [9,18,25]){c.beginPath();c.ellipse(0,0,a,30,0,0,tau);c.stroke()}
  c.fillStyle=edge;c.fillRect(-13,-34,26,6);c.fillRect(-11,28,22,6)
  for(const x of [-6,0,6])line(c,edge,1.6,x,34,x,50)
}
function teacup(c,glaze,edge='#e8b069'){
  oval(c,0,34,54,9,0,'#fff0dc');c.strokeStyle=edge;c.lineWidth=2;c.beginPath();c.ellipse(0,34,54,9,0,0,tau);c.stroke()
  c.strokeStyle=glaze;c.lineWidth=8;c.beginPath();c.arc(38,-2,15,-1.4,1.7);c.stroke()
  shape(c,glaze,edge,3,()=>{c.moveTo(-40,-22);c.bezierCurveTo(-38,14,-22,32,0,32);c.bezierCurveTo(22,32,38,14,40,-22)})
  oval(c,0,-22,40,7,0,'#7c3c2c');c.strokeStyle=edge;c.lineWidth=2.4;c.beginPath();c.ellipse(0,-22,40,7,0,0,tau);c.stroke()
  place(c,0,6,0,.55,()=>blossom(c,24,'#fff4ee'))
  // Steam that curls into a crescent.
  c.strokeStyle='#fff1e6cc';c.lineWidth=4;c.lineCap='round'
  c.beginPath();c.moveTo(-14,-34);c.bezierCurveTo(-34,-56,6,-62,-12,-86);c.stroke()
  c.beginPath();c.moveTo(8,-32);c.bezierCurveTo(30,-52,-8,-66,18,-92);c.stroke()
}
function wheat(c,length,grain='#f3c469',stalk='#c98a3c'){
  c.strokeStyle=stalk;c.lineWidth=2.4;c.beginPath();c.moveTo(0,0);c.lineTo(0,-length);c.stroke()
  for(let i=0;i<7;i++){
    const y=-length*(.42+.09*i)
    for(const s of [-1,1]){
      oval(c,s*length*.062,y,length*.036,length*.075,s*.5,grain)
      line(c,stalk,1,s*length*.08,y-length*.04,s*length*.13,y-length*.13)
    }
  }
}
function crescentRoll(c,crust='#e29a4c'){
  shape(c,crust,'#8d4526',3,()=>{
    c.moveTo(-58,18);c.bezierCurveTo(-62,-34,62,-34,58,18);c.bezierCurveTo(48,30,34,20,30,6)
    c.bezierCurveTo(14,-6,-14,-6,-30,6);c.bezierCurveTo(-34,20,-48,30,-58,18)
  })
  for(const x of [-36,-13,13,36])line(c,'#fbd691',4,x,-16+Math.abs(x)*.24,x*.72,4+Math.abs(x)*.1)
}
function moth(c,upper,lower,edge='#ffe2a1'){
  for(const s of [-1,1]){
    c.save();c.scale(s,1)
    shape(c,lower,edge,2,()=>{c.moveTo(4,6);c.bezierCurveTo(52,10,64,46,46,86);c.bezierCurveTo(38,112,58,130,44,150);c.bezierCurveTo(20,122,28,82,16,60);c.bezierCurveTo(8,46,4,30,4,6)})
    shape(c,upper,edge,2.4,()=>{c.moveTo(4,-14);c.bezierCurveTo(36,-66,96,-78,128,-58);c.bezierCurveTo(118,-20,82,26,10,18)})
    disc(c,72,-26,13,'#fff2cc');disc(c,72,-26,7,'#4a2a63');disc(c,38,60,8,'#fff2cc');disc(c,38,60,4,'#4a2a63')
    for(let i=0;i<5;i++)line(c,edge+'99',1.2,10,-2,112-i*17,-48+i*13)
    c.strokeStyle=edge;c.lineWidth=2.4;c.beginPath();c.moveTo(3,-32);c.quadraticCurveTo(14,-58,34,-62);c.stroke()
    for(let i=0;i<5;i++)line(c,edge,1.4,8+i*5.4,-42-i*4.6,4+i*6,-50-i*4.4)
    c.restore()
  }
  oval(c,0,8,8,36,0,'#f7e3c4');for(let i=0;i<5;i++)line(c,'#8d5a78',2,-6,-6+i*11,6,-6+i*11)
}
function openBook(c){
  for(const s of [-1,1]){
    c.save();c.scale(s,1)
    shape(c,'#7d2f4e','#e8b86c',2,()=>{c.moveTo(0,34);c.lineTo(62,26);c.lineTo(62,-32);c.lineTo(0,-24)})
    shape(c,'#f8e6c2','#b98a58',1.4,()=>{c.moveTo(0,28);c.bezierCurveTo(16,14,40,18,56,20);c.lineTo(56,-36);c.bezierCurveTo(38,-38,16,-40,0,-26)})
    for(let i=0;i<5;i++)line(c,'#8a5a5477',1.6,8,-20+i*9,48,-26+i*9)
    c.restore()
  }
}
function waves(c,x0,y0,w,h,r,back,front){
  c.save();c.beginPath();c.rect(x0,y0,w,h);c.clip()
  c.fillStyle=back;c.fillRect(x0,y0,w,h)
  for(let j=Math.ceil(h/r*2)+2;j>=0;j--)for(let i=-1;i<=w/r/2+1;i++){
    const x=x0+(i+(j%2)/2)*2*r,y=y0+h-j*r*.5+r*.5
    disc(c,x,y,r,back)
    for(const q of [.94,.66,.38]){c.strokeStyle=front;c.lineWidth=r*.09;c.beginPath();c.arc(x,y,r*q,Math.PI,tau);c.stroke()}
  }
  c.restore()
}
const frame=(c,r,color,width)=>{c.strokeStyle=color;c.lineWidth=width;c.strokeRect(-r,-r,2*r,2*r)}
function octagon(c,r,fill,edge,width){
  shape(c,fill,edge,width,()=>{for(let i=0;i<8;i++){const a=(i+.5)*tau/8;c.lineTo(r/Math.cos(tau/16)*Math.sin(a),-r/Math.cos(tau/16)*Math.cos(a))}})
}

const rugs={
  teahouse(c){
    c.fillStyle='#5b1f44';c.fillRect(-384,-384,768,768)
    around(c,16,()=>{disc(c,0,-352,58,'#a83a63');disc(c,0,-350,46,'#e48f9f');place(c,0,-356,0,1,()=>blossom(c,27,'#fff0ec'))})
    disc(c,0,0,318,'#efb9ae');loop(c,318,'#ffe0a0',7);loop(c,308,'#7a2b50',3)
    around(c,12,i=>{
      if(i%2)place(c,0,-268,Math.PI*0,.56,()=>teacup(c,['#d2607c','#5b9b91','#7c67b1'][(i>>1)%3]))
      else place(c,0,-262,0,1,()=>{sprig(c,34,'#6b8f63');blossom(c,24,'#c9476f')})
    })
    disc(c,0,0,212,'#2f2351');loop(c,214,'#ffe0a0',6);loop(c,203,'#d77b94',4)
    around(c,72,()=>disc(c,0,-196,2.4,'#ffd894'))
    around(c,6,i=>{
      c.strokeStyle='#c98a63';c.lineWidth=5;c.lineCap='round'
      c.beginPath();c.moveTo(18,-104);c.bezierCurveTo(64,-126,10,-164,74,-174);c.stroke()
      for(const [x,y,r] of [[26,-116,15],[46,-140,11],[38,-160,13],[72,-172,17]])place(c,x,y,i+x,1,()=>blossom(c,r,x%4?'#ffc3cf':'#ff9db6'))
      star(c,0,4,.2,'#fff');place(c,-28,-166,0,1,()=>star(c,9,4,.22,'#ffe6a8'))
    })
    disc(c,0,0,100,'#f7dccb');loop(c,102,'#ffe0a0',6);loop(c,92,'#b9476c',3)
    place(c,0,14,0,1.02,()=>teacup(c,'#cf5877'))
  },
  lanterns(c){
    c.fillStyle='#12203f';c.fillRect(-384,-384,768,768)
    around(c,40,()=>{for(const [r,col] of [[36,'#1c4a69'],[27,'#2f8091'],[17,'#7cc6b8'],[8,'#f2d9a0']])disc(c,0,-352,r,col)})
    disc(c,0,0,330,'#7f1f2c');loop(c,330,'#ffd07e',7);loop(c,318,'#3a0e22',4)
    around(c,10,i=>{
      place(c,0,-280,0,.86,()=>lampion(c,['#ff9d45','#e9a0ff','#77dfd4'][i%3]))
      c.save();c.rotate(tau/20);place(c,0,-272,0,1,()=>star(c,14,4,.24,'#ffdc96'));disc(c,0,-298,4,'#ffb45e');disc(c,0,-246,4,'#ffb45e');c.restore()
    })
    disc(c,0,0,226,'#17385b');loop(c,228,'#ffd07e',7);loop(c,217,'#e07b3e',3)
    for(const r of [198,170,140])around(c,Math.round(r/5),()=>{c.strokeStyle='#4d9db055';c.lineWidth=2.4;c.beginPath();c.arc(0,-r,13,Math.PI*1.1,Math.PI*1.9);c.stroke()})
    around(c,2,i=>place(c,122,-8,-.12,1.02,()=>koi(c,i?'#fff2e2':'#ff8a3d',i?'#e2482c':'#fff0d6')))
    around(c,12,i=>shape(c,i%2?'#ffb24e':'#ffdc93','#7f1f2c',2,()=>{c.moveTo(-9,-46);c.lineTo(0,i%2?-74:-86);c.lineTo(9,-46)}))
    disc(c,0,0,48,'#ffcb6e');loop(c,48,'#7f1f2c',3);place(c,0,2,0,.72,()=>lampion(c,'#e2572f','#7f1f2c'))
  },
  bakery(c){
    c.fillStyle='#8f3527';c.fillRect(-384,-384,768,768)
    for(let i=-384;i<384;i+=32)for(let j=-384;j<384;j+=32){
      c.fillStyle=['#a34131','#c96a4a','#c96a4a','#f0c59a'][(i/32&1)+(j/32&1)*2+0]||'#c96a4a';c.fillRect(i,j,32,32)
    }
    frame(c,352,'#5b2230',10);frame(c,342,'#ffd995',4)
    c.fillStyle='#f7e2bd';c.fillRect(-300,-300,600,600);frame(c,300,'#ffd995',7);frame(c,290,'#3f6f8c',4)
    around(c,4,()=>{
      for(let i=-3;i<=3;i++)place(c,i*78,-262,0,1,()=>{
        if(i%2)place(c,0,14,0,.5,()=>crescentRoll(c));else{disc(c,0,0,18,'#4a7f9c');star(c,15,8,.5,'#ffe9c4')}
      })
      place(c,-262,-262,-Math.PI/4,1,()=>blossom(c,28,'#d8573a','#ffd98a',8))
      c.fillStyle='#3f6f8c';for(let i=-20;i<=20;i++){c.beginPath();c.moveTo(i*11-5,-226);c.lineTo(i*11,-214);c.lineTo(i*11+5,-226);c.fill()}
    })
    disc(c,0,0,206,'#24425f');loop(c,208,'#ffd995',8);loop(c,196,'#c85a3c',4)
    around(c,18,i=>place(c,0,-116,.14,1,()=>wheat(c,78,i%2?'#ffd078':'#f0b04c')))
    disc(c,0,0,112,'#f0a13f')
    around(c,16,i=>shape(c,i%2?'#ffd36f':'#e4772f',null,0,()=>{c.moveTo(-15,-80);c.quadraticCurveTo(8,-104,0,i%2?-134:-122);c.quadraticCurveTo(14,-100,15,-80)}))
    disc(c,0,0,84,'#ffdc8a');loop(c,84,'#b04a26',4)
    // The sun is a round loaf, asleep, with the crescent it is named after.
    place(c,0,-30,0,.62,()=>crescentRoll(c))
    c.strokeStyle='#8d4526';c.lineWidth=5;c.lineCap='round'
    for(const s of [-1,1]){c.beginPath();c.arc(s*27,6,13,.25,Math.PI-.25);c.stroke();disc(c,s*46,26,11,'#f2955f99')}
    c.beginPath();c.arc(0,22,15,.35,Math.PI-.35);c.stroke()
  },
  clockworks(c){
    c.fillStyle='#0e1836';c.fillRect(-384,-384,768,768)
    octagon(c,374,'#17294f','#d99852',9);octagon(c,356,null,'#6e3a34',5)
    around(c,8,i=>{
      place(c,0,-318,0,1,()=>{gear(c,24,12,7,i%2?'#c97a45':'#e4b061','#3b1c2a');disc(c,0,0,9,'#17294f')})
      for(const s of [-1,1])place(c,s*62,-320,0,1,()=>{gear(c,13,9,5,'#5f86b8','#0e1836',1.5);disc(c,0,0,5,'#17294f');line(c,'#d99852',2,s*24,0,s*58,0)})
    })
    octagon(c,280,'#223a68','#e4b061',6)
    disc(c,0,0,262,'#f2ddb4');loop(c,262,'#8f4b38',8);loop(c,250,'#d99852',3)
    around(c,60,i=>line(c,'#4a2636',i%5?2:5,0,-244,0,i%5?-234:-226))
    const numerals=['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI']
    c.fillStyle='#3b1c2a';c.font='bold 34px Georgia,serif';c.textAlign='center';c.textBaseline='middle'
    around(c,12,i=>c.fillText(numerals[i],0,-202))
    disc(c,0,0,176,'#152750');loop(c,178,'#d99852',7)
    around(c,26,i=>{c.fillStyle=i%2?'#ffe6b3':'#86a8d8';disc(c,0,-162,i%3?1.6:3.4,c.fillStyle)})
    for(const [x,y,r,t,col] of [[-66,-34,56,18,'#c97a45'],[44,-66,38,13,'#6c93c4'],[58,44,50,16,'#e4b061'],[-38,74,32,11,'#6c93c4'],[-104,58,20,8,'#e4b061']])
      place(c,x,y,x,1,()=>{
        gear(c,r,t,9,col,'#ffe6b355',2);disc(c,0,0,r*.66,'#152750')
        around(c,5,()=>{c.fillStyle=col;c.fillRect(-r*.075,-r*.72,r*.15,r*.72)});disc(c,0,0,r*.2,'#ffe6b3')
      })
    // Two hands rest at eleven, waiting for somebody to wind them.
    place(c,0,0,-.52,1,()=>shape(c,'#ffe6b3','#8f4b38',3,()=>{c.moveTo(-8,20);c.lineTo(-11,-92);c.lineTo(0,-128);c.lineTo(11,-92);c.lineTo(8,20)}))
    place(c,0,0,.06,1,()=>shape(c,'#ffc877','#8f4b38',3,()=>{c.moveTo(-6,26);c.lineTo(-8,-120);c.lineTo(0,-172);c.lineTo(8,-120);c.lineTo(6,26)}))
    disc(c,0,0,15,'#8f4b38');disc(c,0,0,8,'#ffe6b3')
  },
  apothecary(c){
    c.fillStyle='#10332d';c.fillRect(-384,-384,768,768)
    frame(c,372,'#e6bd74',7);frame(c,360,'#5a2b52',8)
    c.fillStyle='#1d5145';c.fillRect(-350,-350,700,700)
    around(c,4,()=>{
      for(let i=-3;i<=3;i++){
        place(c,i*92,-300,0,1,()=>{
          if(i%2)place(c,0,34,0,1,()=>sprig(c,64,'#8cc184',['#f08ca8','#b591ee'][i&2?0:1]))
          else{
            shape(c,['#f2a3be','#9fd8ff','#c4a0ff'][Math.abs(i/2)%3],'#ffe6b0',2.4,()=>{c.moveTo(-6,-28);c.lineTo(-6,-10);c.bezierCurveTo(-30,4,-24,30,0,30);c.bezierCurveTo(24,30,30,4,6,-10);c.lineTo(6,-28)})
            c.fillStyle='#c78748';c.fillRect(-9,-36,18,10)
          }
        })
      }
      place(c,-300,-300,-Math.PI/4,1,()=>blossom(c,40,'#e3c8ff','#ffe08d',8))
    })
    c.fillStyle='#2b1b45';c.fillRect(-248,-248,496,496);frame(c,248,'#e6bd74',8);frame(c,236,'#6fae83',3)
    for(const [x,y,t] of [[-226,226,.72],[226,226,-.72],[-226,-226,2.42],[226,-226,-2.42]])place(c,x,y,t,1,()=>{
      sprig(c,206,'#6fae83','#f6a6bf');place(c,18,-70,.5,.62,()=>sprig(c,150,'#97cc8c','#c7a6ff'));place(c,-10,-70,-.6,.62,()=>sprig(c,150,'#97cc8c','#9fd8ff'))
    })
    around(c,28,i=>place(c,0,-196,0,1,()=>star(c,i%4?4:10,4,.24,'#ffe6b0')))
    disc(c,0,0,176,'#3c285f');loop(c,178,'#e6bd74',6);loop(c,166,'#8b6bb8',2)
    around(c,14,i=>place(c,0,-146,0,1,()=>disc(c,0,0,3+7*Math.abs(Math.cos(i*tau/28)),'#e9dcff')))
    place(c,0,-22,0,1.02,()=>moth(c,'#9be0b4','#6fc0a8'))
  },
  library(c){
    // Each corner outside the chart keeps a young moon and its two stars.
    c.fillStyle='#2f1c5a';c.fillRect(-384,-384,768,768)
    around(c,4,()=>{
      line(c,'#e5b56b',7,-91,-458,91,-458);line(c,'#8a62b8',2,-84,-446,84,-446)
      disc(c,0,-418,25,'#f7e6bf');disc(c,9,-424,22,'#2f1c5a')
      for(const s of [-1,1]){place(c,s*52,-414,0,1,()=>star(c,13,4,.24,'#e5b56b'));place(c,s*92,-410,0,1,()=>star(c,8,4,.24,'#b79ae0'))}
    },Math.PI/4)
    octagon(c,378,'#3a1f5c','#e5b56b',8)
    const rnd=random(4417)
    around(c,8,i=>{
      for(let k=-2;k<=2;k++){
        // The moon goes once through its phases around the border.
        const f=(i*5+k+2)/40,x=k*52,open=Math.cos(f*tau)
        disc(c,x,-338,17,'#f7e6bf');c.fillStyle='#3a1f5c';c.beginPath()
        c.arc(x,-338,17.6,-Math.PI/2,Math.PI/2,f>.5);c.ellipse(x,-338,17.6*Math.abs(open),17.6,0,Math.PI/2,-Math.PI/2,f>.5?open>0:open<0);c.fill()
      }
      place(c,0,-296,0,1,()=>star(c,8,4,.24,'#e5b56b'))
    })
    octagon(c,284,'#251749','#e5b56b',6);octagon(c,272,null,'#8a62b8',2)
    disc(c,0,0,262,'#171041')
    for(let i=0;i<360;i++){const a=rnd()*tau,r=258*Math.sqrt(rnd());disc(c,r*Math.cos(a),r*Math.sin(a),.8+1.7*rnd()**3,i%3?'#cdbcf2':'#ffe6b0')}
    for(const r of [262,250,176,104])loop(c,r,r===262?'#e5b56b':'#c79a6a',r===262?6:2)
    around(c,72,i=>line(c,'#c79a6a',i%6?1.4:3,0,-250,0,i%6?-242:-234))
    around(c,12,()=>line(c,'#c79a6a55',1.2,0,-104,0,-234))
    const chart=(points,links,color)=>{
      for(const [a,b] of links)line(c,color+'b0',2.4,...points[a],...points[b])
      for(const [i,[x,y]] of points.entries())place(c,x,y,i,1,()=>star(c,i%3?9:13,4,.26,color))
    }
    // A fox, a koi and a moth: the three books on the stand by the fire.
    chart([[-150,-150],[-126,-108],[-164,-92],[-96,-128],[-78,-166],[-122,-62],[-176,-40],[-206,-70],[-214,-26]],[[0,1],[1,3],[3,4],[1,2],[1,5],[5,6],[6,7],[7,8]],'#ffd488')
    chart([[86,-172],[124,-150],[152,-112],[150,-70],[118,-88],[176,-132],[186,-54],[126,-40]],[[0,1],[1,2],[2,3],[3,4],[4,1],[2,5],[3,6],[3,7]],'#8fe2ea')
    chart([[-4,150],[-4,206],[-62,128],[-88,176],[-44,196],[54,128],[82,176],[38,196]],[[0,1],[0,2],[2,3],[3,1],[0,5],[5,6],[6,1],[1,4],[1,7]],'#e6b3ff')
    around(c,16,i=>shape(c,i%2?'#8a4d9c':'#e5b56b','#251749',2,()=>{c.moveTo(-12,-60);c.lineTo(0,i%2?-88:-100);c.lineTo(12,-60)}))
    disc(c,0,0,64,'#5a2a6c');loop(c,64,'#ffe0a0',5);place(c,0,2,0,.84,()=>openBook(c))
  }
}

// Every knot takes its own share of dye, and each row of weft leaves a line.
function knot(c,n,size=2){
  const image=c.getImageData(0,0,n,n),{data}=image,rnd=random(9931)
  if(!data?.length)return
  const row=4*n
  for(let y=0;y<n;y+=size)for(let x=0;x<n;x+=size){
    const i=y*row+4*x,shade=(.86+.24*rnd())*((x/size+y/size)&1?.95:1.04)
    const r=data[i]*shade,g=data[i+1]*shade,b=data[i+2]*shade
    for(let v=0;v<size;v++)for(let u=0;u<size;u++){
      const j=i+v*row+4*u,edge=v===size-1?.88:1
      data[j]=r*edge;data[j+1]=g*edge;data[j+2]=b*edge
    }
  }
  c.putImageData(image,0,0)
}
const woven=new Map()
export function rugFor(trade){
  if(!rugs[trade])return null
  if(!woven.has(trade)){
    const map=texture(768,(c,n)=>{
      c.save();c.translate(n/2,n/2);rugs[trade](c);c.restore()
      knot(c,n)
    })
    map.anisotropy=4;woven.set(trade,map)
  }
  return woven.get(trade)
}

// --- Wallpapers. One tile covers 2.34 m, three across a wall.
const papers={
  teahouse(c,n){
    // Paper screens. The dusk behind them is warm, and a plum tree leans in.
    const glow=c.createLinearGradient(0,0,0,n)
    glow.addColorStop(0,'#c98f8c');glow.addColorStop(.6,'#e8b9a4');glow.addColorStop(1,'#d79a92')
    c.fillStyle=glow;c.fillRect(0,0,n,n)
    const rnd=random(71)
    for(let i=0;i<500;i++)line(c,i%2?'#fff2e41c':'#7a3a4a14',1,rnd()*n,rnd()*n,rnd()*n,rnd()*n)
    c.lineCap='round'
    const limb=(x,y,a,len,w)=>{
      const X=x+Math.cos(a)*len,Y=y+Math.sin(a)*len
      c.strokeStyle='#5b2b41cc';c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.quadraticCurveTo((x+X)/2+len*.12,(y+Y)/2,X,Y);c.stroke()
      if(w>2.4){limb(X,Y,a-.5+.2*rnd(),len*.74,w*.62);limb(X,Y,a+.42+.2*rnd(),len*.66,w*.56)}
      else for(let k=0;k<3;k++)place(c,X-k*Math.cos(a)*15,Y-k*Math.sin(a)*15+5*rnd(),rnd()*6,1,()=>blossom(c,9+5*rnd(),k%2?'#fff0ee':'#d9577f'))
    }
    limb(-10,n*.96,-.72,118,13);limb(n*.62,-8,1.2,64,8)
    for(const k of [0,1,2,3]){
      c.fillStyle=k%4?'#5a2434':'#43182a'
      const w=k?7:13
      c.fillRect(k*n/4-w/2,0,w,n);c.fillRect(0,k*n/4-w/2,n,w);if(!k){c.fillRect(n-w/2,0,w,n);c.fillRect(0,n-w/2,n,w)}
    }
  },
  lanterns(c,n){
    waves(c,0,0,n,n,n/8,'#4a1526','#b4683e')
    const tint=c.createLinearGradient(0,0,n,n);tint.addColorStop(0,'#2a0c2c66');tint.addColorStop(.5,'#7a1f2433');tint.addColorStop(1,'#2a0c2c66')
    c.fillStyle=tint;c.fillRect(0,0,n,n)
    place(c,n*.3,n*.34,.9,.92,()=>koi(c,'#ffb865','#e2502c'));place(c,n*.74,n*.76,-2.3,.8,()=>koi(c,'#f7e3c8','#cf4038'))
    for(const [x,y] of [[.76,.2],[.2,.78],[.52,.54]])place(c,n*x,n*y,0,1,()=>star(c,12,4,.22,'#ffce82'))
  },
  bakery(c,n){
    c.fillStyle='#8d5b46';c.fillRect(0,0,n,n)
    const k=n/4
    for(let j=0;j<4;j++)for(let i=0;i<4;i++){
      c.save();c.beginPath();c.rect(i*k+3,j*k+3,k-6,k-6);c.clip();c.translate((i+.5)*k,(j+.5)*k)
      const plain=(i+j)%2,wash=c.createRadialGradient(-20,-24,6,0,0,k*.74)
      wash.addColorStop(0,plain?'#f7dcae':'#5a88a3');wash.addColorStop(1,plain?'#dba873':'#345b78')
      c.fillStyle=wash;c.fillRect(-k/2,-k/2,k,k)
      const ink=plain?'#a8502f':'#f7dfb6'
      around(c,4,()=>{c.strokeStyle=ink;c.lineWidth=3;c.beginPath();c.arc(-k/2,-k/2,k*.24,0,tau);c.stroke();disc(c,-k/2+12,-k/2+12,4,ink)})
      const kind=(i+2*j)%4
      if(kind===0)place(c,0,44,0,1,()=>wheat(c,84,ink,ink))
      else if(kind===1)place(c,0,2,0,.62,()=>crescentRoll(c,plain?'#c9713a':'#f0bd77'))
      else if(kind===2){star(c,36,8,.5,ink);disc(c,0,0,13,plain?'#f2b65a':'#ffd98c')}
      else place(c,0,0,.4,1,()=>blossom(c,40,ink,plain?'#f2b65a':'#e08a45',8))
      c.restore()
    }
  },
  clockworks(c,n){
    c.fillStyle='#1b2f58';c.fillRect(0,0,n,n)
    for(let i=0;i<=16;i++){const p=i*n/16;line(c,i%4?'#5b7fb52e':'#7fa3d64d',i%4?1:1.8,p,0,p,n);line(c,i%4?'#5b7fb52e':'#7fa3d64d',i%4?1:1.8,0,p,n,p)}
    c.lineJoin='round'
    for(const [x,y,r,t,turn] of [[150,168,92,20,0],[318,120,58,13,.2],[368,318,104,22,.1],[176,388,66,15,.4],[470,190,40,10,.3]])place(c,x,y,turn,1,()=>{
      gear(c,r,t,12,'#24407355','#e2a867',3.4);loop(c,r*.74,'#e2a867',1.6);loop(c,r*.22,'#e2a867',3)
      around(c,5,()=>{line(c,'#e2a867',2,-r*.07,-r*.22,-r*.07,-r*.74);line(c,'#e2a867',2,r*.07,-r*.22,r*.07,-r*.74)})
      c.setLineDash([9,7]);line(c,'#9fc1ef88',1.4,-r-26,0,r+26,0);line(c,'#9fc1ef88',1.4,0,-r-26,0,r+26);c.setLineDash([])
    })
    c.fillStyle='#e2a867';c.font='italic 21px Georgia,serif'
    for(const [text,x,y] of [['XII : I',34,42],['one minute, actual size',250,478],['fig. 9',430,36],['wind daily',36,492]])c.fillText(text,x,y)
    c.fillStyle='#784733';c.fillRect(0,0,9,n);c.fillRect(n-9,0,9,n)
    for(let i=0;i<9;i++)for(const x of [4.5,n-4.5])disc(c,x,28+i*57,3.4,'#eabf80')
  },
  library(c,n){
    c.fillStyle='#33194d';c.fillRect(0,0,n,n)
    const k=n/2
    for(let j=0;j<=2;j++)for(let i=0;i<=2;i++)for(const [ox,oy] of [[0,0],[.5,.5]]){
      const x=(i+ox)*k,y=(j+oy)*k
      place(c,x,y,0,1,()=>{
        shape(c,(i+j)%2?'#3f2160':'#2a1545','#c99558',3,()=>{for(const [u,v] of [[0,-k/2],[k/2,0],[0,k/2],[-k/2,0]])c.quadraticCurveTo(u*.42+v*.42*(u?0:1),v*.42,u,v)})
        loop(c,k*.235,'#c9955888',2)
        const kind=(i%2+2*(j%2)+(ox?1:0))%4
        if(kind===0)place(c,0,0,0,.72,()=>openBook(c))
        else if(kind===1)place(c,0,-10,0,.4,()=>moth(c,'#b98be0','#7e58ad','#e8bd78'))
        else if(kind===2)place(c,0,0,.5,.44,()=>koi(c,'#8fd3dc','#4a6fb0','#e8bd78'))
        else{star(c,46,8,.34,'#e8bd78');disc(c,0,0,9,'#33194d')}
        around(c,4,()=>{place(c,0,-k*.4,0,1,()=>star(c,8,4,.25,'#ffe0a0'))})
      })
    }
  }
}
const hung=new Map()
export function paperFor(trade){
  if(!papers[trade])return null
  if(!hung.has(trade)){
    const map=texture(512,papers[trade])
    map.wrapS=map.wrapT=T.RepeatWrapping
    // The panels meet in the middle of a wall, so keep whole tiles in each.
    map.repeat.set(3,2.75);map.anisotropy=4
    hung.set(trade,map)
  }
  return hung.get(trade)
}

// --- Ceilings, a quarter drawn and mirrored twice.
const beams=(c,n,base,edge)=>{
  c.fillStyle=base;c.fillRect(0,0,n,n)
  for(let i=0;i<8;i++){c.fillStyle=i%2?'#ffffff0c':'#00000018';c.fillRect(0,i*n/8,n,n/8);c.fillStyle=edge;c.fillRect(0,i*n/8,n,2)}
}
const vaults={
  inn(c,n){beams(c,n,'#6d3f38','#2f1826');place(c,n,n,0,1,()=>{for(const r of [70,90,150])loop(c,r,'#e0a55c',4);around(c,24,()=>star(c,0,4,.2,'#fff'));around(c,16,i=>place(c,0,-120,0,1,()=>star(c,i%2?9:15,4,.24,'#ffd894')))})},
  teahouse(c,n){
    // Swags of silk gathered to the lamp in the middle.
    for(let i=0;i<14;i++){const a=i*Math.PI/28;shape(c,i%2?'#a34868':'#e2a2a2',null,0,()=>{c.moveTo(n,n);c.lineTo(n-Math.cos(a)*n*1.6,n-Math.sin(a)*n*1.6);c.lineTo(n-Math.cos(a+.112)*n*1.6,n-Math.sin(a+.112)*n*1.6)})}
    place(c,n,n,0,1,()=>{for(const r of [120,250,390])loop(c,r,'#ffdca0',5);around(c,40,()=>disc(c,0,-262,7,'#fff0e4'))})
  },
  lanterns(c,n){waves(c,0,0,n,n,n/9,'#3a1230','#c27a42');place(c,n,n,0,1,()=>{disc(c,0,0,150,'#2a0c2c');loop(c,150,'#ffcb7c',7);around(c,24,i=>place(c,0,-116,0,1,()=>star(c,i%2?8:16,4,.24,'#ffd894')))})},
  bakery(c,n){
    const sky=c.createRadialGradient(n,n,20,n,n,n*1.3);sky.addColorStop(0,'#ffd28a');sky.addColorStop(.35,'#d98f6c');sky.addColorStop(1,'#3b4a78')
    c.fillStyle=sky;c.fillRect(0,0,n,n)
    const rnd=random(55);for(let i=0;i<26;i++){const x=rnd()*n,y=rnd()*n;for(let k=0;k<5;k++)oval(c,x+k*16-32,y-8*Math.sin(k),22,11,0,'#fff0d824')}
    place(c,n,n,0,1,()=>around(c,32,i=>shape(c,i%2?'#ffe0a066':'#ffb45e55',null,0,()=>{c.moveTo(-14,-60);c.lineTo(0,i%2?-220:-170);c.lineTo(14,-60)})))
  },
  clockworks(c,n){
    c.fillStyle='#2a3456';c.fillRect(0,0,n,n);const k=n/3
    for(let j=0;j<3;j++)for(let i=0;i<3;i++)place(c,(i+.5)*k,(j+.5)*k,0,1,()=>{c.fillStyle='#8a5237';c.fillRect(-k/2,-k/2,k,k);c.fillStyle='#33406a';c.fillRect(-k*.4,-k*.4,k*.8,k*.8);gear(c,k*.24,12,9,'#c98a52','#3b1c2a');disc(c,0,0,k*.14,'#33406a');around(c,4,()=>disc(c,-k*.45,-k*.45,5,'#eabf80'))})
  },
  apothecary(c,n){
    // A glasshouse roof with the night on the other side of it.
    const sky=c.createLinearGradient(0,0,n,n);sky.addColorStop(0,'#12304a');sky.addColorStop(1,'#2c5a63');c.fillStyle=sky;c.fillRect(0,0,n,n)
    const rnd=random(12);for(let i=0;i<150;i++)disc(c,rnd()*n,rnd()*n,.8+1.6*rnd(),'#d9f2ffaa')
    for(let i=0;i<=5;i++){line(c,'#c79a5c',6,i*n/5,0,i*n/5,n);line(c,'#c79a5c',4,0,i*n/5,n,i*n/5)}
    for(let i=0;i<9;i++)place(c,rnd()*n,rnd()*n,rnd()*tau,.9,()=>sprig(c,120,'#4f9468',i%2?'#c9a2ff':'#ffb3c8'))
  },
  library(c,n){
    c.fillStyle='#191344';c.fillRect(0,0,n,n)
    const rnd=random(818);for(let i=0;i<420;i++)disc(c,rnd()*n,rnd()*n,.6+2*rnd()**4,i%4?'#c9bbf6':'#ffe2a4')
    place(c,n,n,0,1,()=>{for(const r of [140,250,380,500])loop(c,r,'#c99a5c',3);around(c,48,i=>line(c,'#c99a5c',2,0,-250,0,i%4?-262:-280));around(c,20,i=>place(c,0,-315,0,1,()=>star(c,i%2?8:17,i%2?4:5,.4,'#ffe2a4')))})
  }
}
const ceilings=new Map()
export function vaultFor(trade){
  if(!ceilings.has(trade)){
    const map=texture(512,vaults[trade])
    map.wrapS=map.wrapT=T.MirroredRepeatWrapping;map.repeat.set(2,2)
    // A canvas is stored upside down. Start one tile on, so that the corner
    // everything is drawn around lands in the middle of the ceiling.
    map.offset.set(0,1)
    ceilings.set(trade,map)
  }
  return ceilings.get(trade)
}

// --- What hangs in the frame on the wall, and the slip of paper under it.
const views={
  cup:c=>teacup(c,'#cf5877'),koi:c=>place(c,0,0,.5,.8,()=>koi(c,'#ff9a4a','#fff0d6')),moth:c=>place(c,0,-14,0,.9,()=>moth(c,'#c49be8','#8f68bd')),
  lotus:c=>{for(const [n,r,col] of [[9,78,'#4d74c9'],[7,58,'#86a8f0'],[5,36,'#d3e2ff']])for(let i=0;i<n;i++){const a=(i/(n-1)-.5)*2.5;c.save();c.translate(0,34);c.rotate(a);shape(c,col,'#e9d3a0',1.5,()=>{c.moveTo(0,0);c.bezierCurveTo(-r*.3,-r*.5,-r*.16,-r*.9,0,-r*1.2);c.bezierCurveTo(r*.16,-r*.9,r*.3,-r*.5,0,0)});c.restore()}oval(c,0,46,92,12,0,'#3c7d6a')},
  moon:c=>{disc(c,0,-6,58,'#ffe2a0');disc(c,22,-18,48,'#2b2150');place(c,0,52,0,1,()=>{c.fillStyle='#7a3b3a';c.fillRect(-26,-10,52,8);c.fillRect(-24,-10,6,40);c.fillRect(18,-10,6,40);c.fillRect(18,-54,6,46);c.fillRect(-2,-50,22,5)})},
  sun:c=>{around(c,14,i=>shape(c,i%2?'#ffd06a':'#e8863a',null,0,()=>{c.moveTo(-12,-44);c.lineTo(0,i%2?-88:-74);c.lineTo(12,-44)}));disc(c,0,0,46,'#ffe09a');c.fillStyle='#4a6a4f';c.fillRect(-120,52,240,60)},
  inn:c=>{c.strokeStyle='#e0a355';c.lineWidth=7;c.beginPath();c.moveTo(-22,34);c.lineTo(-44,62);c.lineTo(-30,94);c.moveTo(20,34);c.lineTo(34,66);c.lineTo(16,94);c.stroke();c.fillStyle='#b33d49';c.fillRect(-46,-34,92,70);shape(c,'#4a2440','#e0a355',3,()=>{c.moveTo(-58,-32);c.lineTo(0,-82);c.lineTo(58,-32)});for(const x of [-28,12])for(const y of [-20,8]){c.fillStyle='#ffd67c';c.fillRect(x,y,16,18)}},
  fox:c=>{shape(c,'#d9722f','#ffe0a4',2.5,()=>{c.moveTo(-64,-58);c.lineTo(-26,-34);c.lineTo(26,-34);c.lineTo(64,-58);c.lineTo(54,10);c.lineTo(0,62);c.lineTo(-54,10)});shape(c,'#fff1dc',null,0,()=>{c.moveTo(-52,12);c.lineTo(-12,20);c.lineTo(0,62)});shape(c,'#fff1dc',null,0,()=>{c.moveTo(52,12);c.lineTo(12,20);c.lineTo(0,62)});for(const s of [-1,1])shape(c,'#2c1630',null,0,()=>{c.moveTo(s*32,-6);c.lineTo(s*14,2);c.lineTo(s*30,6)});disc(c,0,58,6,'#2c1630')},
  bird:c=>{oval(c,0,8,40,30,-.2,'#e8a33f');disc(c,30,-22,21,'#f2b858');shape(c,'#8c3c2c',null,0,()=>{c.moveTo(48,-26);c.lineTo(70,-18);c.lineTo(48,-12)});disc(c,36,-26,4,'#22112a');oval(c,-10,8,26,16,-.5,'#b0602f');shape(c,'#b0602f',null,0,()=>{c.moveTo(-34,14);c.lineTo(-78,34);c.lineTo(-40,30)});line(c,'#d9d0f0',5,-80,52,90,46)},
  bell:c=>{shape(c,'#e6ad55','#fff0c4',3,()=>{c.moveTo(-14,-58);c.bezierCurveTo(-46,-40,-34,18,-62,40);c.lineTo(62,40);c.bezierCurveTo(34,18,46,-40,14,-58)});disc(c,0,50,13,'#8f4b38');for(const s of [-1,1])for(let i=1;i<4;i++){c.strokeStyle='#fff0c455';c.lineWidth=3;c.beginPath();c.arc(0,0,64+i*14,s<0?2.6:-.5,s<0?3.6:.5);c.stroke()}},
  bonsai:c=>{c.strokeStyle='#7a4030';c.lineWidth=13;c.lineCap='round';c.beginPath();c.moveTo(4,56);c.bezierCurveTo(-34,20,36,6,-14,-30);c.stroke();for(const [x,y,r] of [[-44,-34,32],[4,-56,36],[46,-20,28],[-8,-14,20]])oval(c,x,y,r*1.2,r*.68,0,'#4f9468');for(let i=0;i<14;i++)disc(c,-64+i*9.4,-58+34*Math.abs(Math.sin(i*2.1)),4.4,'#fff6e0');c.fillStyle='#3f6f8c';c.fillRect(-42,54,84,24)},
  whale:c=>{shape(c,'#5b7fc9','#cfe4ff',2.4,()=>{c.moveTo(-88,-6);c.bezierCurveTo(-60,-54,30,-52,66,2);c.lineTo(100,-28);c.lineTo(96,8);c.lineTo(108,34);c.lineTo(66,18);c.bezierCurveTo(10,48,-70,44,-88,-6)});for(let i=0;i<6;i++)line(c,'#e6f1ff99',2.4,-74+i*13,14,-52+i*15,26);disc(c,-58,-6,4.5,'#1a1230');for(let i=0;i<5;i++)disc(c,-70+i*34,-78+10*(i%2),3,'#fff0c4')},
  comet:c=>{for(const [w,col] of [[46,'#e2703a55'],[28,'#ffb45e88'],[14,'#fff0c4']])shape(c,col,null,0,()=>{c.moveTo(-104,-74);c.lineTo(48-w*.3,44+w*.3);c.lineTo(48+w*.3,44-w*.3)});disc(c,50,46,25,'#ffe2a0');star(c,0,4,.2,'#fff')},
  cat:c=>{shape(c,'#d9a24a','#fff0c4',2.4,()=>{c.moveTo(-46,-60);c.lineTo(-20,-38);c.lineTo(20,-38);c.lineTo(46,-60);c.bezierCurveTo(64,-10,44,34,0,38);c.bezierCurveTo(-44,34,-64,-10,-46,-60)});for(const s of [-1,1]){oval(c,s*21,-8,11,13,0,'#73e0c8');oval(c,s*21,-8,4,11,0,'#1a1230');for(let i=-1;i<2;i++)line(c,'#fff0c4',1.6,s*22,14+i*4,s*62,10+i*10)}disc(c,0,10,5,'#8c3c4c')},
  swallow:c=>{for(const s of [-1,1])shape(c,s<0?'#ffcf74':'#e6a14a','#8f4b38',2,()=>{c.moveTo(0,0);c.bezierCurveTo(s*30,-52,s*78,-60,s*104,-38);c.bezierCurveTo(s*64,-26,s*36,2,0,14)});shape(c,'#f2b858','#8f4b38',2,()=>{c.moveTo(-10,-14);c.lineTo(0,-36);c.lineTo(10,-14);c.lineTo(22,64);c.lineTo(0,34);c.lineTo(-22,64)});loop(c,96,'#fff0c433',2)},
  pie:c=>{oval(c,0,40,88,16,0,'#c9d4e6');shape(c,'#d98a43','#8d4526',3,()=>{c.moveTo(-76,34);c.bezierCurveTo(-62,-34,62,-34,76,34)});for(let i=-2;i<3;i++)line(c,'#ffd998',6,i*25-12,24-Math.abs(i)*2,i*22+10,-8+Math.abs(i)*6);for(const x of [-22,8,34]){c.strokeStyle='#fff1e6aa';c.lineWidth=4;c.beginPath();c.moveTo(x,-24);c.bezierCurveTo(x-18,-44,x+14,-52,x-4,-76);c.stroke()}},
  lamp:c=>{for(const s of [-1,1])shape(c,'#c9a2f0aa','#fff0c4',2,()=>{c.moveTo(s*20,-10);c.bezierCurveTo(s*56,-62,s*104,-50,s*92,-10);c.bezierCurveTo(s*74,14,s*46,18,s*20,14)});place(c,0,2,0,1.2,()=>lampion(c,'#d79bff'))},
  wing:c=>{for(let i=0;i<9;i++){c.save();c.translate(-60,46);c.rotate(.2+i*.15);shape(c,i%2?'#e2a65a':'#ffd998','#8f4b38',1.6,()=>{c.moveTo(0,0);c.bezierCurveTo(30,-14,110-i*5,-16,132-i*8,0);c.bezierCurveTo(100-i*5,12,30,10,0,0)});c.restore()}disc(c,-60,46,13,'#8f4b38');disc(c,-60,46,6,'#ffe6b3')},
  cloud:c=>{for(const [x,y,r] of [[-44,6,30],[-10,-16,40],[34,-2,34],[0,14,40]])disc(c,x,y,r,'#dfe6ff');for(let i=0;i<7;i++)line(c,'#8fc7e8',3,-52+i*17,58,-60+i*17,82)},
  wave:c=>{for(let j=0;j<4;j++){c.strokeStyle=['#cfeeff','#8fd0ec','#4f97cc','#2f5fa6'][j];c.lineWidth=13;c.beginPath();for(let x=-128;x<=128;x+=8)c.lineTo(x,j*24-10+12*Math.sin(x*.05+j));c.stroke()}place(c,0,-46,0,1,()=>{c.fillStyle='#f2dcb0';c.fillRect(-50,-34,100,40);c.fillStyle='#3b2350';c.fillRect(-42,-27,38,26);c.fillRect(4,-27,38,26)})},
  ray:c=>{shape(c,'#7fd6e6','#eafcff',2.4,()=>{c.moveTo(0,-34);c.bezierCurveTo(40,-40,84,-14,104,24);c.bezierCurveTo(60,12,30,30,0,34);c.bezierCurveTo(-30,30,-60,12,-104,24);c.bezierCurveTo(-84,-14,-40,-40,0,-34)});c.strokeStyle='#7fd6e6';c.lineWidth=4;c.beginPath();c.moveTo(0,32);c.quadraticCurveTo(24,60,-6,88);c.stroke();for(const [x,y] of [[-40,-2],[40,-2],[-66,8],[66,8],[0,8]])disc(c,x,y,4.4,'#fff6c8')},
  oyster:c=>{for(const s of [1,-1])for(let i=0;i<7;i++){c.save();c.translate(0,24);c.scale(1,s*(s>0?.32:1));c.rotate((i-3)*.33);oval(c,0,-44,15,46,0,i%2?'#a58fc4':'#d9c6ee');c.restore()}disc(c,0,14,19,'#fff6ec');disc(c,-6,8,6,'#ffffff')}
}
export const motifs=Object.keys(views)
const backs=[['#51306e','#c0647a'],['#7a3a2c','#e0a45e'],['#1f4a70','#7fc3cf']]
export const caption={width:768,height:512}
// Three pictures and a note share one sheet, repainted only on the way in.
export function paintHome(c,room,home){
  const area=room.city?.id||0,[top,low]=backs[area]
  const vista=(x,y,w,h,draw,title)=>{
    c.save();c.beginPath();c.rect(x,y,w,h);c.clip()
    const sky=c.createLinearGradient(0,y,0,y+h);sky.addColorStop(0,top);sky.addColorStop(1,low);c.fillStyle=sky;c.fillRect(x,y,w,h)
    const rnd=random(room.name.length*97+title.length)
    for(let i=0;i<50;i++)disc(c,x+rnd()*w,y+rnd()*h*.6,.7+1.3*rnd(),'#fff2cc99')
    c.translate(x+w/2,y+h*.47);const k=w/300;c.scale(k,k);draw(c);c.restore()
    c.fillStyle='#f6e6c6';c.fillRect(x,y+h-46,w,46);c.fillStyle='#4b2236';c.font='italic 26px Georgia,serif';c.textAlign='center'
    c.fillText(title,x+w/2,y+h-15,w-20)
  }
  c.save();c.fillStyle='#2b1730';c.fillRect(0,0,768,512)
  vista(0,0,384,512,views[home.picture[0]],home.picture[1])
  // The slip of paper: torn from a pad, pinned a little askew.
  c.translate(384,0);c.fillStyle='#f3dfb4';c.fillRect(0,0,384,300)
  const fade=c.createRadialGradient(180,130,40,192,150,260);fade.addColorStop(0,'#fff6da00');fade.addColorStop(1,'#a8653a66');c.fillStyle=fade;c.fillRect(0,0,384,300)
  for(let i=0;i<7;i++)line(c,'#6f93b03c',2,0,58+i*38,384,58+i*38)
  c.fillStyle='#4a2140';c.font='italic 34px Georgia,serif';c.textAlign='left'
  home.note.forEach((text,i)=>c.fillText(text,26,84+i*46-(home.note.length>3?16:0),338))
  c.font='italic 24px Georgia,serif';c.fillStyle='#a2443c';c.textAlign='right';c.fillText('— '+room.host,356,278)
  // The label on the parcel shelf, and who it waits for.
  c.fillStyle=['#6b2c4b','#7a4226','#24507a'][area];c.fillRect(0,300,384,212)
  c.strokeStyle='#f0c179';c.lineWidth=5;c.strokeRect(12,312,360,188);c.lineWidth=2;c.strokeRect(22,322,340,168)
  c.fillStyle='#ffe9bd';c.textAlign='center';c.font='italic 40px Georgia,serif';c.fillText(room.host,192,376,320)
  c.font='bold 20px Georgia,serif';c.fillStyle='#f0c179';c.fillText('keeps the door for',192,414,320)
  c.font='italic 34px Georgia,serif';c.fillStyle='#ffe9bd';c.fillText(room.guest,192,458,320)
  c.restore()
}
