import * as T from 'three'
import {joint,mesh,batcher,texture} from './art.js'
import {stamp} from './tradesigns.js'

// One physical sign, repainted only on entry. The line below the shop
// name tells the player where this particular door leads.
export function lintel(root,batch){
  const trim=batch??batcher(root)
  const map=texture(1024,()=>{},256)
  map.anisotropy=4
  const board=mesh(root,new T.PlaneGeometry(4.01,1.003),new T.MeshBasicMaterial({map}),0,5.076,6.52)
  board.rotation.y=Math.PI
  const ctx=map.image.getContext('2d')
  trim.put('walnut',0x381c31,0,5.076,6.64,4.12,1.13,.232)
  for(const s of [-1,1]){
    trim.put('gilt',0xe8a951,0,5.076+s*.531,6.521,4.114,.048,.072)
    trim.put('gilt',0xe8a951,s*2.031,5.076,6.521,.044,1.038,.069)
    // Fix the hangers to the ceiling timber and carry them into the frame.
    trim.put('copper',0xf2c676,s*1.62,5.975,6.65,.037,.934,.048)
    for(const h of [5.677,6.338])trim.put('giltPost',0xe8a951,s*1.62,h,6.65,.094,.124,.093)
    trim.put('bud',0xf7af66,s*2.07,5.076,6.61,.14)
    trim.put('gem',0xffdc84,s*2.192,5.076,6.61,.066,.178,.066)
  }
  if(!batch)trim.flush()
  return room=>{
    const area=room.city?.id||0
    const ground=ctx.createLinearGradient(0,0,0,256)
    ground.addColorStop(0,['#6f3652','#754131','#305a7a'][area])
    ground.addColorStop(.45,['#331832','#423026','#142641'][area])
    ground.addColorStop(1,'#1a1328')
    ctx.fillStyle=ground
    ctx.fillRect(0,0,1024,256)
    ctx.save()
    ctx.scale(2,2)
    ctx.strokeStyle='#e1ad67'
    for(const r of [2,7]){
      ctx.lineWidth=r===2?3:1
      ctx.strokeRect(r,r,512-2*r,128-2*r)
    }
    ctx.textAlign='center'
    ctx.font='italic 39px Georgia, serif'
    ctx.fillStyle='#160f1b';ctx.fillText(room.name,256,60,340)
    ctx.fillStyle='#ffe4ac';ctx.fillText(room.name,256,57,340)
    for(const x of [49,463]){
      ctx.save();ctx.translate(x,64);ctx.scale(.25,.25)
      stamp(ctx,room.trade);ctx.restore()
    }
    ctx.fillStyle=['#f7bbba','#ffd079','#a3faff'][area]
    ctx.font='bold 17px Georgia'
    ctx.fillText('✦    '+(room.city?.name||'Vesper').toUpperCase().split('').join('  ')+'    ✦',256,98,346)
    ctx.restore()
    map.needsUpdate=true
  }
}

// Two hanging pieces flank the stained glass. Their brass frames are
// shared by all addresses in town, as are the individual moving parts.
export function automata(root,region){
  const g=joint(root),parts=[]
  const bronze=0xb47045,gold=0xffcf7a
  for(const side of [-1,1]){
    const arm=joint(g,side*1.88,6.14,-5.73)
    const y=side===1?-2.65:-3.11
    const main=joint(arm,0,y,0)
    const frame=batcher(arm),wheel=batcher(main)
    const put=frame.put
    // Bridge the forward offset from the curtain rail to the moving pin.
    put('giltPost',bronze,0,0,-.289,.042,.632,.042,Math.PI/2)
    put('bud',gold,0,0,0,.079)
    put('copper',bronze,0,y*.5,0,.014,-y,.014)
    for(let i=0;i<4;i++){
      put('bud',gold,0,y+.64+i*.118,0,i%2?.029:.056)
    }
    put('ring',gold,0,y,0,.566,.566,.962)
    put('gem',gold,0,y-.589,0,.063,.137,.064)
    if(region===1){
      // Wind-up suns with enamel teeth and spokes, turning opposite ways.
      // The shaft holds the turning wheel in front of the hanging rod.
      put('copper',bronze,0,y,.077,.047,.199,.047,Math.PI/2)
      main.position.z=.138
      for(let i=0;i<16;i++){
        const a=i*Math.PI/8
        wheel.put('gilt',gold,.441*Math.sin(a),.441*Math.cos(a),0,.088,.128,.129,0,0,-a)
        if(i%2===0)wheel.put('gilt',bronze,0,0,0,.039,.803,.069,0,0,-a*.5)
        wheel.put('bud',0x84cfce,.339*Math.sin(a),.339*Math.cos(a),.061,.022)
      }
      wheel.put('hoop',bronze,0,0,0,.403,.403,1.71)
      wheel.put('hoop',gold,0,0,0,.336,.336,.99)
      wheel.put('enamel',0x154052,0,0,0,.187,.191,.187,Math.PI/2)
      wheel.put('bud',0xffb653,0,0,.089,.116,.116,.056,0,0,0,true)
      wheel.put('gem',gold,0,.235,.131,.049,.194,.031)
    }else if(region===2){
      // An opaline jelly bell with a curtain of scalloped beads.
      for(let i=-5;i<=5;i++){
        const a=i*.287
        wheel.put('bud',i%2?0x8a83cb:0x71d9db,.184*Math.sin(a),.227*Math.cos(a),0,.093,.238,.205,0,0,-a)
        // Thread each drop from the underside of the bell. The last
        // pearl clears both the hoop and the hanging finial at full lift.
        const n=4+(i+5)%3,x=i*.058,z=.077*Math.sin(i),drop=.057*n
        wheel.put('bud',gold,x,.032-drop*.5,z,.009,.074+drop*.5,.009)
        for(let j=0;j<n;j++)
          wheel.put('bud',j%2?0xffdfea:0x76dede,x,.026-.057*j,z,.021)
        wheel.put('gem',0x9dfff5,x,.026-drop,z,.026,.049,.026,0,0,0,true)
      }
      wheel.put('bud',0xffecc3,0,.086,.206,.087)
    }else{
      // Vesper's lost keys, suspended inside tiny flowering wreaths.
      for(let i=0;i<23;i++){
        const a=i*2*Math.PI/23,x=.54*Math.sin(a),h=.54*Math.cos(a)
        put('leaf',i%2?0x217361:0x529164,x,y+h,0,.064,.156,.062,.37,0,-a-.83)
        if(i%2===0)put('bud',i%3?0xffc295:0xc986cd,x,y+h,.048,.052)
      }
      for(const s of [-1,1])wheel.put('hoop',gold,s*.108,.238,0,.134,.134,.387)
      wheel.put('giltPost',gold,0,-.1,0,.039,.635,.039)
      for(const h of [-.28,-.397])wheel.put('gilt',gold,.065,h,0,.162,.046,.063)
      wheel.put('gem',0xffc4c9,0,.084,.039,.065,.098,.046,0,0,0,true)
    }
    frame.flush();wheel.flush()
    parts.push({arm,main,y,side})
  }
  return {g,tick(t){
    for(const {arm,main,y,side} of parts){
      arm.rotation.z=.051*Math.sin(t*1.29+side)
      if(region===1)main.rotation.z=side*.249*t
      else{
        main.rotation.y=.47*Math.sin(t*1.06+side)
        if(region===2)main.position.y=y+.039*Math.cos(t*1.91+side)
      }
    }
  }}
}
