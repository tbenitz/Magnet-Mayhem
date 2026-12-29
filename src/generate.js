import {regions,rng} from './data.js'
let catalog
const groups={}
 export function useCatalog(c){catalog=c;catalog.forEach((c,i)=>(groups[c.type]??=[]).push(i))}
export const variant=(name,k=0)=>groups[name]?.[k%groups[name].length]??0
const kinds=[
 'car barrel panel pipe motorcycle washer wheel tool motor beam cabinet generator cart fridge',
 'pipe beam generator motor tank forklift fence railing panel spool',
 'car bike sign bench cart van chair bin cabinet fan pickup bottle',
 'container barrel pallet trailer forklift pipe tank van crate',
 'pickup car wheel barrier beam buggy motorcycle spool',
 'beam pipe wheel motor generator railing sign trailer',
 'washer dryer oven fan cabinet chair fridge cart can buggy bike',
 'panel wheel tank spool forklift motor trailer generator pallet',
 'car van pickup barrel cabinet fridge motor pipe',
 'forklift pickup container dumpster tank motor beam generator']
export function populate(seed,blocks){
 const rnd=rng(seed),list=[],cells=new Map()
 function place(x,z,v,opts={}){
  const c=catalog[v],r=Math.hypot(c.w,c.d)*.48+.08
  if(!opts.must){
   if(blocks.some(b=>Math.abs(x-b.x)<b.w/2+r&&Math.abs(z-b.z)<b.d/2+r))return
   for(let i=Math.floor((x-r-7)/10);i<=Math.floor((x+r+7)/10);i++)
    for(let j=Math.floor((z-r-7)/10);j<=Math.floor((z+r+7)/10);j++)
     if(cells.get(i+':'+j)?.some(o=>Math.hypot(o.x-x,o.z-z)<r+o.r))return
  }
  const key=Math.floor(x/10)+':'+Math.floor(z/10)
  if(!cells.has(key))cells.set(key,[])
  cells.get(key).push({x,z,r})
  list.push({id:list.length,x,z,variant:v,yaw:opts.yaw??rnd()*6.28,condition:.45+.55*rnd(),rare:rnd()<.06?2.7:1,...opts})
 }
 for(const [name,x,z] of [['barrel',-2.8,-7],['tool',.9,-5],['pipe',2,-7],['motor',-1.2,-8.4],['can',2.4,-5.5],['wheel',.4,-10],['washer',3.8,-9],['beam',-4.5,-12],['fridge',-5.3,-7],['car',4.1,-16.2],['cart',-2,-13.8],['generator',-6,-18],['barrel',1,-18]])place(x,z,variant(name),{must:true,yaw:rnd()*.9-.45})
 for(let i=0;i<12;i++)place(10,-5-i*2.9,variant('fence',i),{must:true,bolted:1,yaw:Math.PI/2})
 for(let i=0;i<10;i++)place(-12,-8-i*3.6,variant('panel',i),{must:true,bolted:1,yaw:Math.PI/2})
 for(const a of regions){
  let types=kinds[a.i].split(' ')
  for(let i=0,n=(a.i?460:990)+rnd()*120;i<n;i++){
   let x=rnd()*218-109,z=rnd()*218-109
   if(!a.i&&Math.abs(x)<14&&z<16&&z>-54||Math.hypot(x,z)<8||Math.abs(x)<2||Math.abs(z)<3||Math.hypot(x,z+45)<9)continue
   const v=rnd()<.22?Math.floor(rnd()*catalog.length):variant(types[Math.floor(rnd()*types.length)],Math.floor(rnd()*13))
   place(a.x+x,a.z+z,v)
  }
 }
 return list
}
