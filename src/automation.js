// Industrial Empire's hired rig uses the same drive, field, cargo constraints,
// power budget and scale as the player. This module only supplies its inputs.
import {actor} from './physics.js'
import {clamp,distance,wrap} from './data.js'

const home={x:0,z:-45}
const stop={steer:0,throttle:0,brake:true}
const step=4,half=28,side=2*half+1
function clear(blocks,p,pad){
  return !blocks.some(b=>Math.abs(p.x-b.x)<b.w*.5+pad&&Math.abs(p.z-b.z)<b.d*.5+pad)
}
function yard(s){
  const blocks=s.blocks.filter(b=>Math.abs(b.x)<125+b.w/2&&Math.abs(b.z)<125+b.d/2)
  const cells=Array.from({length:side*side},(_,i)=>{
    const p={x:(i%side-half)*step,z:(Math.floor(i/side)-half)*step}
    return clear(blocks,p,3.7)?{...p,links:[]}:null
  })
  for(let i=0;i<cells.length;i++){
    const p=cells[i];if(!p)continue
    for(let delta of [-side,-1,1,side]){
      const q=cells[i+delta];if(q&&distance(p,q)<=step)p.links.push(q)
    }
  }
  return {cells,blocks}
}
export function addCollector(s){
  if(s.mode!==6||!s.data.auto)return
  if(s.drivers.length>1)return s.drivers[1]
  const saved=s.data.autoPark,nav=yard(s)
  const safe=p=>clear(nav.blocks,p,3)&&distance(p,s.p)>7&&(!s.foot||distance(p,s.foot)>5)&&
    s.nearby(p,10).every(o=>distance(p,o)>o.r+2.75)
  // Restoring next to a loose object is expected midway through a pull.
  // Only search for a berth when the previous one is unavailable.
  const resume=saved&&clear(nav.blocks,saved,1.2)&&distance(saved,s.p)>3.5&&(!s.foot||distance(saved,s.foot)>2.5)
  const start=resume?saved:nav.cells.filter(Boolean).sort((a,b)=>distance(a,home)-distance(b,home)).find(safe)
  if(!start)return
  const a=actor(start.x,start.z,2)
  a.automated=true;a.nav=nav;a.job='Scouting';a.mode=3;a.avoid=new Map()
  if(saved){a.energy=saved.energy;a.heat=saved.heat;a.heading=saved.heading}
  s.addBody(a);s.drivers.push(a);s.stats(a)
  if(start===saved)for(const {id,slot} of saved.cargo||[]){
    const o=s.objects[id]
    if(!o||o.owner||o.dead||o.recycle||distance(o,a)>15||a.load+o.mass>a.capacity)continue
    s.activate(o);s.hold(o,a,slot,true)
  }
  s.refresh()
  return a
}
export function saveCollector(s){
  const a=s.drivers[1]
  if(!a?.automated)return
  const {x,z,heading,heat,energy}=a
  s.data.autoPark={x,z,heading,heat,energy,cargo:a.held.filter(o=>!o.temp).map(o=>({id:o.id,slot:o.slot}))}
}
function eligible(s,a,o){
  return o&&!o.dead&&!o.recycle&&!o.owner&&!o.bolted&&!(o.ignore>s.time)&&!(a.avoid.get(o.id)>s.time)&&
    Math.abs(o.x)<116&&Math.abs(o.z)<116&&o.mass+a.load<=a.capacity&&s.susceptibility(o)*a.maxPower>o.mass
}
function clearRay(a,b,blocks,margin){
  const n=Math.ceil(distance(a,b)/1.5)
  for(let k=1;k<=n;k++)if(!clear(blocks,{x:a.x+(b.x-a.x)*k/n,z:a.z+(b.z-a.z)*k/n},margin))return false
  return true
}
// Breadth first routing through a truck-sized clearance grid. Evaluate prizes
// by reachable path length and salvage value, including the trip back.
function plan(s,a,returning){
  const {cells,blocks}=a.nav
  let start=null,closest=Infinity
  for(const p of cells)if(p){
    p.cost=Infinity;p.prev=null
    const d=(p.x-a.x)**2+(p.z-a.z)**2
    if(d<closest){closest=d;start=p}
  }
  start.cost=0
  const queue=[start]
  for(let i=0;i<queue.length;i++){
    const p=queue[i]
    for(const q of p.links)if(q.cost===Infinity&&distance(q,s.p)>4.8){
      q.cost=p.cost+step;q.prev=p;queue.push(q)
    }
  }
  let end=null,obj=null,best=Infinity
  if(returning){
    for(const p of queue){
      const score=distance(p,home)*4+p.cost
      if(score<best){end=p;best=score}
    }
  }else{
    for(const [id,until] of a.avoid)if(until<=s.time)a.avoid.delete(id)
    for(const o of s.nearby({x:0,z:0},165)){
      if(!eligible(s,a,o)||distance(o,s.p)<7)continue
      const key=(Math.round(o.z/step)+half)*side+Math.round(o.x/step)+half
      const value=Math.min(15,Math.sqrt(s.worth(o))*.75)
      for(let j=-2;j<=2;j++)for(let k=-2;k<=2;k++){
        const p=cells[key+j*side+k]
        if(!p||!Number.isFinite(p.cost))continue
        const gap=distance(p,o)
        if(gap>10.5)continue
        const cost=p.cost+gap*1.25+distance(home,p)*.45-value
        if(cost<best&&clearRay(p,o,blocks,.1)){best=cost;end=p;obj=o}
      }
    }
  }
  a.route=[]
  for(let p=end;p&&p!==start;p=p.prev)a.route.push(p)
  a.route.reverse()
  a.target=obj;a.nextPlan=s.time+1.7;a.bound=returning
  if(!returning&&!obj)a.nextPlan=s.time+3
}
export function work(s,a,dt){
  a.active=false
  if(a.rest>s.time)return stop
  if(a.held.length&&distance(a,home)<7.3){
    const payment=Math.round(a.held.reduce((v,o)=>v+s.worth(o),0))
    s.deposit(a)
    s.data.autoRevenue=(s.data.autoRevenue||0)+payment
    a.job='Unloading';a.rest=s.time+1.5;a.nextPlan=0;a.since=null;a.cool=true;a.bound=false
    return stop
  }
  if(a.energy<20||a.heat>84)a.cool=true
  if(a.cool&&a.energy>=74&&a.heat<=48)a.cool=false
  if(!a.held.length)a.since=null
  else a.since??=s.time
  const back=a.held.length>0&&(a.load>=115||a.held.length>=4||s.time-a.since>3.2||a.cool||a.bound)
  if(!back&&a.cool){a.job='Charging';return stop}
  if(a.escape>s.time)return {throttle:a.reverse,steer:a.turn,brake:false}
  if(!a.nextPlan||a.nextPlan<s.time||!!back!==a.bound||a.target&&!eligible(s,a,a.target))plan(s,a,!!back)
  if(!back&&!a.target){a.job='Scouting';return stop}
  const dest=back?home:a.target,dist=distance(a,dest)
  a.job=back?'Returning':'Collecting'
  a.active=!back&&dist<a.reach&&a.energy>20&&a.heat<84
  if(a.active&&dist<6.2){
    a.wait=(a.wait||0)+dt
    if(a.wait>2.35){a.avoid.set(dest.id,s.time+40);a.nextPlan=0;a.wait=0}
    return stop
  }
  a.wait=0
  const path=a.route
  while(path.length&&distance(a,path[0])<3.1)path.shift()
  let waypoint=path[0]||dest
  for(let k=Math.min(5,path.length-1);k>0;k--){
    if(clearRay(a,path[k],a.nav.blocks,3.2)){waypoint=path[k];break}
  }
  const bearing=wrap(Math.atan2(waypoint.x-a.x,a.z-waypoint.z)-a.heading)
  const reverse=Math.abs(bearing)>1.77
  const dir=reverse?-1:1
  const angle=reverse?wrap(bearing+Math.PI):bearing
  const speed=Math.abs(angle)>.57?3.3:Math.min(11,3+Math.max(0,dist-7)*.51)
  if(Math.abs(a.speed)<.6)a.stuck=(a.stuck||0)+dt
  else a.stuck=0
  if(a.stuck>.84){
    a.escape=s.time+1.14;a.reverse=-dir;a.turn=Math.sin(s.time)>0?1:-1;a.stuck=0;a.nextPlan=0
    if(!back)a.avoid.set(dest.id,s.time+20)
  }
  return {steer:clamp(dir*angle*2.2,-1,1),throttle:a.speed*dir<speed?dir:0,brake:Math.abs(a.speed)>speed+1.15}
}
