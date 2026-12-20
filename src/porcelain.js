import * as T from 'three'
import {tau,v} from './motion.js'
import {geo,sweep} from './art.js'

const pi=Math.PI,brass=0xb87546,gold=0xffc671,cream=0xffe1b8,navy=0x33253e,wood=0x6e3531

// The tea houses and the tiny garden tables use the same turned porcelain.
export const turned=rows=>new T.LatheGeometry(rows.map(row=>new T.Vector2(...row)),22)
function porcelain(){
  if(geo.saucer)return
  geo.saucer=turned([[.01,.01],[.78,.01],[1.07,.04],[1.32,.119],[1.43,.188],[1.48,.233],[1.41,.238],[1.13,.151],[.71,.113],[.01,.113]])
  geo.china=turned([[.01,.114],[.46,.114],[.522,.183],[.42,.28],[.691,.377],[.829,.518],
    [.93,.726],[.973,.961],[.971,1.172],[.999,1.301],[1.023,1.332],[.961,1.332],[.902,1.196],[.903,.926],[.786,.574],[.501,.401],[.01,.389]])
  geo.kettle=turned([[.001,.04],[.291,.048],[.31,.086],[.31,.132],[.403,.191],[.457,.282],[.468,.37],
    [.458,.442],[.411,.53],[.331,.599],[.233,.638],[.23,.679],[.268,.702],[.01,.702]])
  geo.spout=sweep([v(-.22,.264,0),v(-.459,.332,0),v(-.604,.47,0),v(-.646,.62,0),v(-.731,.734,0)],[.14,.14,.088,.067,.092],1,15,22)
}

export function cup(put,x,y,z,r,color=cream){
  porcelain()
  put('saucerRim',color,x,y,z,r)
  put('tea',color,x,y,z,r)
  put('ring',gold,x,y+.237*r,z,1.45*r,1.45*r,1.25*r,pi/2)
  put('ring',gold,x,y+1.334*r,z,r,r,1.56*r,pi/2)
  put('ring',gold,x,y+.986*r,z,.977*r,.977*r,r,pi/2)
  put('post',0x7b3222,x,y+1.17*r,z,.932*r,.036*r,.931*r)
  for(let j=0;j<9;j++){
    const a=tau*j/9
    put('gem',j%3===1?0x5cadab:gold,x+r*.913*Math.sin(a),y+.791*r,z+r*.913*Math.cos(a),
      .066*r,.132*r,.067*r,.19,a)
  }
  put('hoop',gold,x+r*1.039,y+.813*r,z,.525*r,.497*r,1.39*r)
}
export function teapot(put,china){
  porcelain()
  put('enamel',navy,0,.051,0,.439,.102,.437)
  put('giltPost',gold,0,.097,0,.441,.058,.441)
  put('teapot',china,0,0,0,1)
  put('bud',navy,0,.686,0,.26,.067,.258)
  put('giltPost',brass,0,.7,0,.28,.052,.278)
  put('orb',gold,0,.789,0,.084,.061,.084)
  put('ring',gold,0,.463,0,.449,.449,.718,pi/2)
  put('ring',gold,0,.442,0,.459,.459,.454,pi/2)
  put('ring',gold,0,.245,0,.443,.443,.719,pi/2)
  for(let i=0;i<18;i++){
    const a=tau*i/18
    put('gem',i%3===0?cream:gold,.467*Math.cos(a),.351,.467*Math.sin(a),.021,i%3===0?.074:.054,.026,0,a)
  }
  put('hoop',navy,0,.64,0,.399,.536,.916)
  put('post',wood,0,1.175,0,.045,.31,.046,0,0,pi/2)
  for(const s of [-1,1]){
    put('orb',gold,s*.398,.553,0,.048,.089,.072)
    put('giltPost',gold,s*.154,1.175,0,.051,.027,.05,0,0,pi/2)
  }
  put('giltSpout',china,0,0,0,1)
  put('giltPost',gold,-.732,.736,0,.094,.027,.094,0,0,.716)
  put('enamel',navy,-.746,.751,0,.076,.018,.076,0,0,.716)
}
