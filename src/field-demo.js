import {Sandbox} from './physics.js'
import {variant} from './generate.js'
import {defaults} from './data.js'

// Keep the lab on the same dynamics as the playable truck. Alternate charging,
// a low-power release and a short pause before pulling the pieces back.
export function demoField(index){
 const d=defaults()
 d.rig=index;d.mount=[0,0,2,1,4,3][index]
 d.cfg.pulse=.21;d.cfg.range=1.5
 const pile=['wheel','bolt','can','tool','pipe','can'].map((name,id)=>{
  const z=-5.4-id*.44, x=(id%2?1:-1)*(.4+id*.35)
  return {id,variant:variant(name),condition:.94,rare:1,yaw:id*.72,x:index===5?-z:x,z:index===3?-z:index===5?x:z}
 })
 const s=new Sandbox(1,{blocks:[]},pile,d,1,()=>{})
 let left=0,phase=0
 const input={throttle:0,steer:0,brake:true}
 s.p.active=true
 for(let i=0;i<20;i++)s.step(1/60,input)
 function advance(dt){
  left+=Math.min(dt,.1)
  while(left>=1/60){
   if(s.time>phase+2.8){
    for(let o of s.p.held.slice())s.release(o,4.2,Math.atan2(o.x,-o.z),.55)
    phase=s.time;s.p.active=false
   }
   if(s.time>phase+1.1)s.p.active=true
   s.step(1/60,input);left-=1/60
  }
 }
 return {s,advance}
}
