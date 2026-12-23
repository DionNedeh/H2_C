import {roadPaths} from './land.js'
import {shopWalks} from './places.js'
import {cityRoutes} from './isles.js'

// The dotted walk on the map. It follows the same streets the paving does,
// so the line never points through a pond. Built once per island on first use.
const step=1.6,reach=2.4
export function network(paths){
  const nodes=[],links=[]
  const join=(a,b)=>{
    const d=Math.hypot(nodes[a].x-nodes[b].x,nodes[a].z-nodes[b].z)
    links[a].push([b,d]);links[b].push([a,d])
  }
  for(const path of paths){
    let last=-1
    for(let i=0;i<path.length;i++){
      const p=path[i],end=i===path.length-1
      if(last>=0&&!end&&Math.hypot(p.x-nodes[last].x,p.z-nodes[last].z)<step)continue
      nodes.push({x:p.x,z:p.z,path});links.push([])
      const n=nodes.length-1
      if(last>=0)join(last,n)
      last=n
    }
  }
  for(let i=0;i<nodes.length;i++)for(let j=i+1;j<nodes.length;j++){
    if(nodes[i].path!==nodes[j].path&&Math.hypot(nodes[i].x-nodes[j].x,nodes[i].z-nodes[j].z)<reach)join(i,j)
  }
  return {nodes,links}
}
const nearest=(nodes,p)=>nodes.reduce((best,n,i)=>{
  const d=Math.hypot(n.x-p.x,n.z-p.z)
  return d<best.d?{i,d}:best
},{i:-1,d:Infinity})
export function walk({nodes,links},from,to){
  const straight=Math.hypot(from.x-to.x,from.z-to.z),plain=[from,to]
  if(straight<7||!nodes.length)return plain
  const a=nearest(nodes,from),b=nearest(nodes,to)
  const cost=new Array(nodes.length).fill(Infinity),back=new Array(nodes.length).fill(-1),open=new Set([a.i])
  cost[a.i]=0
  while(open.size){
    let n=-1
    for(const i of open)if(n<0||cost[i]<cost[n])n=i
    open.delete(n)
    if(n===b.i)break
    for(const [m,d] of links[n])if(cost[n]+d<cost[m]){cost[m]=cost[n]+d;back[m]=n;open.add(m)}
  }
  // Off the paving, or when the streets only lead away, a crow's line is honest.
  if(cost[b.i]===Infinity||a.d+cost[b.i]+b.d>straight*2.3+14)return plain
  const path=[]
  for(let n=b.i;n>=0;n=back[n])path.unshift({x:nodes[n].x,z:nodes[n].z})
  return [from,...path,to]
}
const built=[]
export function routeBetween(cityId,from,to){
  built[cityId]??=network(cityId?cityRoutes[cityId-1]:[...roadPaths.map(r=>r.route),...shopWalks])
  return walk(built[cityId],from,to)
}
