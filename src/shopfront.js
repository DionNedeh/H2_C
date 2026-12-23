import * as T from 'three'
import './joinery.js'
import {shops} from './places.js'
import {medallion} from './inlay.js'
import {tradeSigns,fascia,signSheet} from './tradesigns.js'
import {mesh,joint,lit,halo,batcher} from './art.js'
import {tau,v} from './motion.js'

const gold=0xd79a57,ink=0x301f32,wood=0x733c46,glow=0xffdc92
// The inn carries the same raised panels and lockwork as the high street.
export function doorway(put,color){
  put('walnut',wood,0,1.043,1.512,1.354,2.086,.326)
  put('walnut',ink,0,.99,1.705,1.28,1.967,.172)
  put('gilt',gold,0,1.852,1.798,1.307,.087,.077)
  for(const sign of [-1,1]){
    const x=sign*.249
    put('walnut',wood,x,.963,1.826,.47,1.754,.085)
    for(const y of [.554,1.31]){
      put('gilt',gold,x,y,1.872,.39,.626,.021)
      put('walnut',color,x,y,1.889,.346,.582,.019)
    }
    // Inlaid lozenge, a small brass escutcheon and a dark keyway.
    put('gilt',gold,x,.515,1.904,.197,.197,.024,0,0,.785)
    put('casing',ink,x,.515,1.921,.152,.152,.016,0,0,.785)
    put('gem',gold,x,.515,1.931,.044,.093,.023)
    put('gilt',gold,sign*.108,.842,1.905,.124,.188,.028)
    put('cube',ink,sign*.108,.789,1.919,.022,.049,.008)
    put('bud',gold,sign*.108,.873,1.96,.055,.055,.064)
    put('copper',gold,sign*.585,.998,1.835,.052,1.79,.052)
    for(const y of [.285,1.703]){
      put('post',ink,sign*.585,y,1.835,.076,.18,.076)
      put('giltPost',gold,sign*.585,y,1.835,.082,.041,.082)
    }
  }
  put('walnut',ink,0,.147,1.911,1.432,.184,.715)
  put('gilt',gold,0,.223,2.25,1.436,.046,.062)
  put('cube',glow,0,.126,2.28,1.331,.026,.048,0,0,0,true)
  put('enamel',ink,0,1.34,1.895,.377,.076,.377,Math.PI/2)
  put('ring',gold,0,1.34,1.938,.374,.374,.879)
  for(let k=0;k<8;k++){
    const a=k*tau/8
    put('gem',glow,.382*Math.sin(a),1.34+.382*Math.cos(a),1.954,.032,.051,.028,0,0,-a,true)
  }
}

function entryLamp(put,x,tint){
  // The cap sits below the striped valance. Four vertical ribs catch
  // the light from the street without hiding the warm glass between.
  const z=2.355
  put('copper',gold,x,1.982,z,.029,.466,.029)
  put('bud',glow,x,1.61,z,.09,.135,.09,0,0,0,true)
  for(const h of [1.49,1.73]){
    put('enamel',tint,x,h,z,.107,.068,.107)
    put('giltPost',gold,x,h,z,.111,.023,.111)
  }
  for(const dx of [-.072,.072])for(const dz of [-.072,.072])
    put('gilt',gold,x+dx,1.61,z+dz,.014,.212,.014)
  put('gem',gold,x,1.406,z,.046,.075,.046)
}

// Pack the entire high street's hand-lettered fascia into one canvas and mesh.
export function highStreet(scene,updates,street=shops){
  const seals=tradeSigns(scene)
  const signs=fascia(street),sheet=signSheet(street)
  const positions=[],uv=[],indices=[],rewards=[]
  function hang(shop,g,put,foliage){
    doorway(put,shop.tint)
    seals.add(shop.trade,g.matrix)
    // Street level is independent of storey height. Keep the lowest
    // tread, brass nosing and glazed threshold tile together at the curb.
    const curb=(shop.city?.09:.12)/g.scale.y
    put('slate',0x514359,0,curb-.071,0,3.87,.288,3.226)
    put('lime',0xd2b49c,0,curb+.013,2.31,1.73,.126,.478)
    put('gilt',gold,0,curb+.059,2.551,1.72,.036,.018)
    // Cylinder dimensions are radii. Leave the nosing clear of the
    // glazed inset and keep each brass diamond seated in the enamel.
    put('enamel',ink,0,curb+.081,2.412,.771,.016,.118)
    for(let k=-2;k<=2;k++){
      put('gilt',gold,k*.25,curb+.094,2.412,.114,.014,.114,0,.785)
      put('enamel',shop.tint,k*.25,curb+.103,2.412,.05,.01,.05)
    }
    const i=street.indexOf(shop),l=i%2*.5,row=Math.floor(i/2)*112
    put('gilt',gold,0,2.447,2.382,2.979,.666,.083)
    put('walnut',ink,0,2.792,2.365,3.125,.077,.214)
    put('gilt',gold,0,2.837,2.373,3.177,.036,.226)
    // Leave the fanlight off windows occupied by a working clock.
    if(!shop.city||shop.trade!=='clockworks'){
      put('gilt',gold,0,5.146,1.59,1.38,.081,.174)
      for(let j=-3;j<=3;j++){
        const a=j*.388
        put('gilt',gold,.216*Math.sin(a),6.187+.216*Math.cos(a),1.591,.027,.419,.036,0,0,-a)
      }
      put('gem',shop.tint,0,6.201,1.631,.088,.111,.043,0,0,0,true)
    }
    for(const sign of [-1,1]){
      // Small side window boxes also dress the street-facing gable ends.
      put('walnut',wood,1.953*sign,2.697,0,.335,.235,1.42)
      for(const end of [-1,1])put('gilt',gold,1.872*sign,2.472,end*.542,.089,.463,.083,0,0,-sign*.856)
      put('gilt',gold,2.124*sign,2.772,0,.024,.041,1.45)
      for(let k=-3;k<=3;k++){
        const y=2.839+.044*Math.cos(k*2)
        for(const e of [-1,1])put('frond',e>0?0x55826a:0x316569,2.12*sign+.03*e*sign,y-.03+.07*e,k*.185+.04*e,.115,.16,.13,.3*e,sign*Math.PI/2,(e<0?Math.PI:0)+.5*Math.sin(k*2.7+e))
        put('bloom',k%2?shop.tint:0xf1c9ad,2.175*sign,y+.067,k*.185,.082,.082,.08,-.2,sign*Math.PI/2,k)
      }
      put('casing',shop.tint,sign*1.586,3.554,1.571,.225,1.38,.082,0,sign*.38)
      for(let j=0;j<8;j++)put('walnut',wood,sign*1.586,3.013+.154*j,1.635,.203,.041,.061,.26,sign*.38)
      put('gilt',gold,sign*1.077,.428,1.985,.861,.032,.023)
      for(let j=-2;j<=2;j++)put('gem',shop.tint,sign*1.077+.157*j,.436,2.006,.046,.092,.024)
      put('bud',gold,sign*1.518,2.45,2.38,.088,.107,.105)
      put('walnut',ink,sign*1.364,2.576,1.91,.091,.103,.975)
      put('gilt',gold,sign*1.364,2.646,1.954,.054,.051,.949,.192)
      entryLamp(put,sign*1.364,shop.tint)
      put('walnut',ink,sign*1.077,.4,1.696,.928,.413,.577)
      // Sill, brackets and raised edging all sit on the same box.
      put('gilt',gold,sign*1.077,.593,1.706,.973,.044,.602)
      for(const dx of [-.29,.29])put('walnut',wood,sign*1.077+dx,.207,1.637,.073,.448,.081,.665)
      // The flowers are painted sprays to suit the trade, planted with the
      // street's other beds. These low mounds cover their roots.
      const p=v(sign*1.077,.62,1.706).applyMatrix4(g.matrix)
      foliage.box(p.x,p.y,p.z,g.rotation.y,shop.tint)
      for(let j=-2;j<=2;j++)put('bud',j%2?0x1f4540:0x285744,sign*1.077+j*.14,.612,1.78,.17,.065,.16)
    }
    for(const [u,w] of [[0,0],[1,0],[1,1],[0,1]]){
      const p=v((u-.5)*2.936,2.447+(w-.5)*.626,2.427).applyMatrix4(g.matrix)
      positions.push(p.x,p.y,p.z);uv.push(l+.002+u*.496,1-(row+108.544-w*106.496)/sheet)
    }
    const j=rewards.length*4
    indices.push(j,j+1,j+2,j,j+2,j+3)
    rewards.push([shop.id,v(0,3.37,2.013).applyMatrix4(g.matrix)])
  }
  function finish(){
    seals.finish()
    const board=new T.BufferGeometry()
    board.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    board.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    board.setIndex(indices)
    mesh(scene,board,new T.MeshBasicMaterial({map:signs}))
    const star=new T.Shape()
    for(let k=0;k<16;k++){
      const a=k*tau/16,r=k%2?.125:k%4?.226:.346
      if(k)star.lineTo(Math.sin(a)*r,Math.cos(a)*r)
      else star.moveTo(0,r)
    }
    star.closePath()
    const earned=new T.InstancedMesh(new T.ExtrudeGeometry(star,{depth:.037,bevelSize:.015,bevelThickness:.018,bevelSegments:2}),lit(0xffdc8c),19)
    // Allow for bobbing, the extruded tips and all walking-inn positions.
    const bounds=new T.Box3().setFromPoints(rewards.map(([,p])=>p))
    if(street===shops)bounds.union(new T.Box3(v(-100,-60,-110),v(100,72,110)))
    earned.boundingSphere=bounds.expandByScalar(.6).getBoundingSphere(new T.Sphere())
    earned.visible=false;scene.add(earned)
    const dummy=new T.Object3D()
    const add=(p,i,t,lift=0)=>{
      dummy.position.copy(p);dummy.position.y+=lift+.123*Math.sin(2.14*t+i)
      dummy.rotation.set(.086*Math.sin(2*t),t*1.65+i,.12*Math.cos(t+i));dummy.updateMatrix()
      earned.setMatrixAt(i,dummy.matrix)
    }
    updates.push((t,camera,s)=>{
      const done=s.visits.done
      let n=0
      for(const [id,p] of rewards)if(done.has(id))add(p,n++,t)
      if(street===shops&&done.has('inn'))add(s.quest.inn,n++,t,s.quest.stage==='open'?9.96:11.95)
      earned.count=n;earned.visible=n>0
      if(n)earned.instanceMatrix.needsUpdate=true
    })
  }
  return {hang,finish}
}

// A brass boarding plate responds to the approaching train with a flight of sparks.
export function platform(scene,updates){
  const deck=joint(scene,11.8,6.01,-58.65)
  const {put,flush}=batcher(deck)
  put('enamel',ink,0,0,0,1.106,.045,1.106)
  medallion(deck,0,0,.027,0,1.09)
  for(const r of [.31,.81,1,1.11])put('ring',gold,0,.034,0,r,r,.5,Math.PI/2)
  for(let i=0;i<24;i++){
    const a=i*tau/24
    put('gem',i%3?gold:glow,.898*Math.sin(a),.032,.898*Math.cos(a),.046,.029,.081,0,a,0,!(i%3))
    if(i%3===0)put('gem',gold,.39*Math.sin(a),.036,.39*Math.cos(a),.1,.022,.331,0,a)
  }
  flush()
  const beam=halo(deck,0,.1,0,3.8,0xffb769),sparks=joint(deck),batch=batcher(sparks)
  for(let i=0;i<26;i++){
    const a=i*tau/26
    batch.put('gem',glow,.994*Math.sin(a),.5+.47*Math.cos(7*a),.994*Math.cos(a),.028,.08,.024,0,0,0,true)
  }
  batch.flush()
  updates.push((t,camera,s)=>{
    const phase=s.quest.trip?.phase,active=phase&&phase!=='cruise'
    sparks.visible=!!active
    sparks.position.y=.15+.136*Math.sin(t*4);sparks.rotation.y=t*1.63
    beam.material.opacity=(active?.76:.18)+.086*Math.sin(t*2)
  })
}
