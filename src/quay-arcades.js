import {brass,quaySurvey} from './isles.js'
import {seaLevel} from './world.js'
import {masonry} from './harbor-mesh.js'
import {tile} from './harbor-atlas.js'

// Where the wall stands at one point of the survey: the water at its foot,
// how far out the rocks reach there, and the ledge under the arcade.
export function wallFoot({x,y,z,nx,nz},i){
  const out=2.08+.23*Math.sin(i*2.33)+.18*Math.cos(i*.74)
  const water=seaLevel(x-nx*out,z-nz*out)
  const sill=Math.max(water+1.17,y-3.66)
  return {out,water,sill,shelf:water+.44+(sill-water-.67)*.51}
}
// A continuous section from the submerged rock to the underside of the
// promenade. Adjacent bays share the same survey even where the street
// rises while the water falls away on the far side of the island.
export function quayArcades({city,main,material,metal,roof},rim=quaySurvey(city)){
  const m=masonry(main,material),warm=city===brass
  const stone=warm?0xffbda1:0xadaff0,light=warm?0xffdeb5:0xb3f5ff
  const rock=warm?0xf5b3b7:0xb6d6ff
  const rows=rim.map((p,i)=>{
    const {x,y,z,nx,nz}=p,{out,water,sill,shelf}=wallFoot(p,i)
    const point=(d,h)=>[x-nx*d,h,z-nz*d]
    return [point(out+.18,water-.76),point(out,water+.192),point(1.38,shelf),
      point(1.084,sill-.228),point(1.177,sill-.136),point(1.177,sill-.062),
      point(.994,sill),point(.994,y-.727),point(1.126,y-.534)]
  })
  for(const [i,p] of rows.entries()){
    const q=rows[(i+1)%rows.length],bay=i>>1,u=(i%2)*.5
    const shade=.92+.09*Math.cos((i+.5)*Math.PI*2/rows.length+1.63)
    const span=(k,id,color,low,high,start=u,end=u+.5)=>{
      m.face(p[k],q[k],q[k+1],p[k+1],id,color,shade*low,shade*high,start,end)
    }
    span(0,tile.cliffs,rock,.24,.84,i%2,1-i%2)
    span(1,tile.cliffs,rock,.78,1.17,i%2,1-i%2)
    span(2,tile.panel,stone,.78,.62)
    span(3,0,roof,.71,.89)
    span(4,0,metal,.96,1.54)
    span(5,0,stone,.5,.83)
    const gallery=bay%8===3||bay%8===4
    span(6,gallery?tile.gallery:bay%4===1?tile.arcade:tile.quay,light,.85,gallery?1.18:1.02)
    span(7,0,roof,.81,.52)
    if(i%2)continue
    const {x,y,z,nx,nz}=rim[i],a=Math.atan2(-nx,-nz)
    if(i%8){
      m.block(x-nx,p[3][1],z-nz,.235,y-p[3][1]-.575,.318,a,0,roof,metal)
      m.block(x-nx,y-.804,z-nz,.325,.153,.398,a,0,metal)
      continue
    }
    const dx=x-1.06*nx,dz=z-1.06*nz
    const tide=seaLevel(dx,dz),h=y-tide
    m.turn(dx,tide,dz,[[.972,-.85],[.923,.513],[.719,.779],[.574,h-1.24],
      [.737,h-.966],[.737,h-.717]],10,tile.panel,stone,1.08,2)
    m.drum(dx,y-1.06,dz,.739,.117,10,0,metal,1.42)
    m.platform(dx,y-.768,dz,.825,.191,10,metal,roof)
  }
  return m.flush(city.name+' · Tide arcades')
}
