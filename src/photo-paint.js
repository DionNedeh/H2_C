// Colour looks and frames of photo mode. Both are plain drawings, so the
// preview over the game and the saved picture come from the same strokes.
// A look is a short stack of tints. CSS and the 2D canvas share the same
// blend formulas, and no filter has to be supported.
export const looks=[
  {id:'plain',name:'As it is',layers:[]},
  {id:'lamp',name:'Lamplight',layers:[
    {blend:'soft-light',fill:['#ffb24d'],alpha:.5},
    {blend:'multiply',shape:'round',fill:['#ffffff','#fff3e4','#8a5468'],alpha:.62}]},
  {id:'moon',name:'Moonwater',layers:[
    {blend:'soft-light',shape:'down',fill:['#5aa8ff','#35e0d8'],alpha:.5},
    {blend:'screen',shape:'down',fill:['#0b1c52','#000000'],alpha:.5}]},
  {id:'wisteria',name:'Wisteria',layers:[
    {blend:'soft-light',shape:'down',fill:['#8f4dff','#ff8cc4','#ffc07a'],alpha:.58},
    {blend:'screen',shape:'round',fill:['#2a1038','#10041c','#000000'],alpha:.7}]},
  {id:'silver',name:'Silver night',layers:[
    {blend:'saturation',fill:['#808080'],alpha:1},
    {blend:'soft-light',shape:'round',fill:['#f3f0ff','#a9a4c4','#171226'],alpha:.55}]},
  {id:'album',name:'Old album',layers:[
    {blend:'saturation',fill:['#808080'],alpha:.86},
    {blend:'multiply',shape:'round',fill:['#ffe9c4','#f2cf9c','#a9744f'],alpha:.92},
    {blend:'screen',fill:['#241226'],alpha:.8}]}
]
export const frames=[
  {id:'none',name:'No frame'},{id:'wide',name:'Cinema'},{id:'gilt',name:'Gilt edge'},
  {id:'moon',name:'Moon window'},{id:'card',name:'Postcard'}
]
const stop=(list,i)=>Math.round(100*i/(list.length-1))+'%'
export function tint({shape,fill}){
  if(fill.length===1)return fill[0]
  const list=fill.map((c,i)=>c+' '+stop(fill,i)).join()
  return shape==='round'?'radial-gradient(farthest-corner at 50% 50%,'+list+')':'linear-gradient(180deg,'+list+')'
}
export function paintLook(ctx,w,h,look){
  for(const {blend,shape,fill,alpha} of look.layers){
    ctx.save()
    ctx.globalCompositeOperation=blend;ctx.globalAlpha=alpha
    if(fill.length===1)ctx.fillStyle=fill[0]
    else{
      // One unit square stretched over the picture gives the same ellipse
      // through the corners as the style sheet.
      ctx.scale(w,h)
      const g=shape==='round'?ctx.createRadialGradient(.5,.5,0,.5,.5,Math.SQRT1_2):ctx.createLinearGradient(0,0,0,1)
      fill.forEach((c,i)=>g.addColorStop(i/(fill.length-1),c))
      ctx.fillStyle=g
      ctx.fillRect(0,0,1,1);ctx.restore()
      continue
    }
    ctx.fillRect(0,0,w,h);ctx.restore()
  }
}

const gold=(ctx,w,h)=>{
  const g=ctx.createLinearGradient(0,0,w,h)
  ;['#8d5a2b','#ffe6ad','#c98d43','#fff3cf','#a8692f'].forEach((c,i)=>g.addColorStop(i/4,c))
  return g
}
function star(ctx,x,y,r,waist=.2){
  ctx.beginPath()
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4,d=i%2?r*waist:r
    ctx[i?'lineTo':'moveTo'](x+Math.sin(a)*d,y-Math.cos(a)*d)
  }
  ctx.closePath();ctx.fill()
}
function crescent(ctx,x,y,r){
  ctx.beginPath()
  ctx.arc(x,y,r,.62,Math.PI*2-.62)
  ctx.arc(x+r*.52,y,r*.745,Math.PI*2-.9,.9,true)
  ctx.closePath();ctx.fill()
}
const outside=(ctx,w,h,shape)=>{
  ctx.beginPath();ctx.rect(0,0,w,h);shape();ctx.fill('evenodd')
}
// The frame knows only its size, so one that fits a window also fits the
// full picture. Its smallest line stays a line on either.
export function paintFrame(ctx,w,h,id,place=''){
  const s=Math.min(w,h)/1000,cx=w/2,cy=h/2
  ctx.save()
  if(id==='wide'){
    const bar=Math.max(h*.055,(h-w/2.39)/2)
    ctx.fillStyle='#06030f'
    ctx.fillRect(0,0,w,bar);ctx.fillRect(0,h-bar,w,bar)
    ctx.fillStyle=gold(ctx,w,h);ctx.globalAlpha=.75
    ctx.fillRect(0,bar,w,Math.max(1,1.6*s));ctx.fillRect(0,h-bar-Math.max(1,1.6*s),w,Math.max(1,1.6*s))
  }else if(id==='gilt'){
    const m=34*s,r=46*s
    ctx.strokeStyle=ctx.fillStyle=gold(ctx,w,h)
    ctx.shadowColor='#0b0418aa';ctx.shadowBlur=9*s
    // Two lines that give way to a star at every corner.
    for(const [gap,line,notch] of [[m,3.4*s,r],[m+13*s,1.3*s,r*.72]]){
      ctx.lineWidth=Math.max(1,line)
      ctx.beginPath()
      ctx.moveTo(gap+notch,gap);ctx.lineTo(w-gap-notch,gap)
      ctx.quadraticCurveTo(w-gap-notch,gap+notch,w-gap,gap+notch);ctx.lineTo(w-gap,h-gap-notch)
      ctx.quadraticCurveTo(w-gap-notch,h-gap-notch,w-gap-notch,h-gap);ctx.lineTo(gap+notch,h-gap)
      ctx.quadraticCurveTo(gap+notch,h-gap-notch,gap,h-gap-notch);ctx.lineTo(gap,gap+notch)
      ctx.quadraticCurveTo(gap+notch,gap+notch,gap+notch,gap)
      ctx.stroke()
    }
    for(const [x,y] of [[m,m],[w-m,m],[w-m,h-m],[m,h-m]])star(ctx,x+(x<cx?8:-8)*s,y+(y<cy?8:-8)*s,19*s)
    ctx.shadowBlur=0
    star(ctx,cx,m,13*s,.24);star(ctx,cx,h-m,13*s,.24)
  }else if(id==='moon'){
    // Rather an egg than a circle in a wide picture, to keep more of the view.
    const ry=Math.min(w*.445,h*.44),rx=Math.min(w*.455,ry*1.42)
    const oval=more=>ctx.ellipse(cx,cy,rx+more,ry+more,0,0,Math.PI*2)
    const night=ctx.createRadialGradient(cx,cy,ry*.8,cx,cy,Math.hypot(cx,cy))
    ;['#33205c','#1a1040','#0c0722'].forEach((c,i)=>night.addColorStop(i/2,c))
    ctx.fillStyle=night
    outside(ctx,w,h,()=>{ctx.moveTo(cx+rx,cy);oval(0)})
    // A quiet field of stars, the same on every picture.
    for(let i=0;i<150;i++){
      const u=(Math.sin(i*127.1)*43758.5453)%1,v=(Math.sin(i*311.7+4)*24634.6345)%1
      const x=Math.abs(u)*w,y=Math.abs(v)*h
      if(Math.hypot((x-cx)/(rx+30*s),(y-cy)/(ry+30*s))<1)continue
      ctx.globalAlpha=.25+.6*Math.abs((u*7)%1);ctx.fillStyle=i%5?'#cdbcff':'#ffd89a'
      star(ctx,x,y,(2+5.5*Math.abs((v*9)%1)**2)*s,.3)
    }
    ctx.globalAlpha=1;ctx.strokeStyle=ctx.fillStyle=gold(ctx,w,h)
    for(const [d,line] of [[5,5],[17,1.5]]){
      ctx.lineWidth=Math.max(1,line*s);ctx.beginPath();oval(d*s);ctx.stroke()
    }
    for(let i=0;i<32;i++){
      const a=i*Math.PI/16
      star(ctx,cx+Math.sin(a)*(rx+32*s),cy-Math.cos(a)*(ry+32*s),(i%8?i%4?3.5:7:14)*s,.26)
    }
  }else if(id==='card'){
    const m=30*s,foot=112*s
    ctx.fillStyle='#f6e7cb'
    outside(ctx,w,h,()=>ctx.rect(m,m,w-2*m,h-m-foot))
    ctx.strokeStyle='#b98a56';ctx.lineWidth=Math.max(1,1.4*s)
    ctx.strokeRect(m-6*s,m-6*s,w-2*m+12*s,h-m-foot+12*s)
    ctx.fillStyle='#4a2748';ctx.textBaseline='middle'
    ctx.font='italic '+36*s+'px Georgia,serif'
    ctx.fillText(place,m+4*s,h-foot*.55,w*.5)
    ctx.fillStyle='#a0703f';ctx.font=19*s+'px Georgia,serif'
    ctx.fillText('Nyx & Luna  ·  The Borrowed Sky',m+4*s,h-foot*.2,w*.5)
    // Luna's own postmark.
    const x=w-m-54*s,y=h-foot*.45
    ctx.strokeStyle=ctx.fillStyle='#8a4b78';ctx.globalAlpha=.8;ctx.lineWidth=Math.max(1,2*s)
    for(const r of [40,33]){ctx.beginPath();ctx.arc(x,y,r*s,0,Math.PI*2);ctx.stroke()}
    crescent(ctx,x-3*s,y,20*s);star(ctx,x+12*s,y-3*s,9*s)
    for(let i=0;i<4;i++){
      ctx.beginPath()
      for(let j=0;j<=24;j++)ctx[j?'lineTo':'moveTo'](x-(52+j*5)*s,y+(i*13-20+4*Math.sin(j*.8))*s)
      ctx.stroke()
    }
  }
  ctx.restore()
}
// `shot` is the canvas of the game, drawn a moment ago in the same task.
export function develop(sheet,shot,look,frame,place){
  const {width,height}=sheet,ctx=sheet.getContext('2d')
  // Light can leave the canvas slightly clear at the edge of a leaf.
  ctx.fillStyle='#100c26';ctx.fillRect(0,0,width,height)
  ctx.drawImage(shot,0,0,width,height)
  paintLook(ctx,width,height,look)
  paintFrame(ctx,width,height,frame,place)
  return sheet
}
export const fileName=(place,n)=>'nyx-and-luna-'+(place.normalize('NFD').replace(/[^\w\s-]/g,'').trim().toLowerCase().replace(/[\s_]+/g,'-')||'night')+'-'+String(n).padStart(2,'0')+'.png'
