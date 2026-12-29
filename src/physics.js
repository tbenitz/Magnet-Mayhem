import {initSport,stepSport,sportTarget} from './sports.js'
import {addCollector,saveCollector,work} from './automation.js'
import * as C from '../vendor/cannon.js'
import {Quaternion} from 'three'
import {catalog} from './scrap.js'
import {variant} from './generate.js'
import {fields,region,distance,wrap,clamp,vehicles,regions} from './data.js'
const V=C.Vec3, sin=Math.sin,cos=Math.cos, hypot=Math.hypot
export const actor=(x,z,rig)=>({x,z,y:0,speed:0,heading:0,rig,mount:[0,0,2,1,4,3][rig],energy:100,heat:20,active:false,mode:0,held:[],load:0,steer:0,armor:100,disabled:0,aim:0,pitch:.18,boost:false,lift:2.5,gate:0,roll:0,field:1})
export const pad={x:-6,z:-30}
export const gates=[{x:0,z:-86},{x:90,z:-88},{x:94,z:0},{x:0,z:0},{x:0,z:-45}]
export const bases=[{x:-7,z:-11},{x:7,z:-29},{x:-5,z:7}]
export const anchors=[{x:0,z:22},{x:0,z:68}]
const marker=(a)=>({x:a.x,z:a.z-45})
export class Sandbox{
 constructor(seed,terrain,list,profile,mode,event){
  this.data=profile;this.seed=seed;this.mode=mode;this.event=event
  this.blocks=terrain.blocks;this.cfg=profile.cfg;this.creative=mode===1
  this.l=profile.levels;this.rec=profile.records
  this.time=profile.elapsed||0;this.age=0;this.processing=0;this.broken=0;this.goal=false;this.best=0;this.nextImpact=0
  this.world=new C.World({gravity:new V(0,-13,0),allowSleep:true})
  this.world.broadphase=new C.SAPBroadphase(this.world)
  this.world.solver.iterations=6;this.world.defaultContactMaterial.friction=.46
  this.world.defaultContactMaterial.restitution=.21
  let floor=new C.Body({mass:0,shape:new C.Plane()});floor.quaternion.setFromEuler(-Math.PI/2,0,0);this.world.addBody(floor)
  for(const {x,z,w,h,d} of this.blocks)this.world.addBody(new C.Body({mass:0,position:new V(x,(h||5)/2,z),shape:new C.Box(new V(w/2,(h||5)/2,d/2))}))
  this.visible=[];this.tick=0;this.objects=[];this.grid=new Map();this.active=new Set()
  if(mode===3)for(const b of bases)b.until=0
  this.p=actor(0,0,profile.rig);this.p.mount=profile.mount
  if(profile.park&&!this.match)Object.assign(this.p,profile.park)
  this.drivers=[this.p]
  if(this.match)for(let i=1;i<=2;i++)this.drivers.push(actor((i===1?-1:1)*5,0,i===1?0:2))
  for(let a of this.drivers)this.addBody(a)
  for(let item of list.concat(profile.spawns))this.insert(item)
  for(let {id,slot} of profile.cargo){
    let o=this.objects[id];if(!o||o.dead)continue;this.activate(o);this.hold(o,this.p,slot,true)
  }
  this.selected=this.p.held.at(-1)
  if(mode===7)this.ball=this.spawn(variant('ball'),0,-12,1.3,true)
  if(mode===8)this.pins=Array.from({length:6},(_,i)=>{let x=(i%3-1)*1.15,z=-24-1.8*Math.floor(i/3);return {x,z,o:this.spawn(variant('barrel'),x,z,.55,true)}})
  initSport(this)
  addCollector(this)
  this.world.broadphase.autoDetectAxis()
  this.visible=[];this.refresh()
 }
 addBody(a){
   a.body=new C.Body({type:C.Body.KINEMATIC,shape:new C.Box(new V(1.19,1.02,2.68)),position:new V(a.x,1.06,a.z)})
   this.world.addBody(a.body);a.body.driver=a
  }
 get match(){return this.mode===2||this.mode===3}
 get point(){return this.foot||this.p}
 get depot(){let a=region(this.p);return (!a.i||this.data.facilities.includes(a.i))?marker(a):marker(regions[0])}
 get target(){let m=this.mode;if(m>=10)return sportTarget(this);return m===2&&!this.goal?gates[this.p.gate]||gates.at(-1):m===3&&!this.goal?this.drivers.slice(1).find(a=>!a.out)||this.depot:m===4||m===9?pad:m===5?{x:10,z:-20}:m===7?{x:0,z:-36}:m===8?{x:0,z:-24}:this.depot}
 get rate(){return .95+.22*Math.sin(this.time*.027+this.seed%25)}
 worth(o){return o.mass*o.def.value*o.condition*o.rare*this.rate*(1+this.rec.lines*.1)}
 save(){
  const p=this.p,d=this.data
  for(const o of this.active)this.record(o)
  saveCollector(this)
  d.elapsed=this.time;d.park={x:p.x,z:p.z,heading:p.heading,heat:p.heat,energy:p.energy}
  d.cargo=p.held.filter(o=>!o.temp).map(o=>({id:o.id,slot:o.slot}));return d
 }
 record(o){if(o.temp)return
  if(o.dead||o.recycle){this.data.changes[o.id]=0;return}
  let {x,y,z,q,bolted}=o
  if(Math.hypot(x-o.ox,z-o.oz,y-o.def.h*.5)<.045&&o.bolted===o.baseBolt&&Math.abs(q.y-sin(o.yaw/2))<.03){delete this.data.changes[o.id];return}
  this.data.changes[o.id]=[x,y,z,q.x,q.y,q.z,q.w,bolted||0]
 }
 insert(item){
  let o={...item},c=o.def=catalog[o.variant];o.mass=c.mass*this.cfg.mass;o.ox=o.x;o.oz=o.z;o.baseBolt=o.bolted;o.y??=c.h/2+.01;o.q=new Quaternion(0,sin(o.yaw/2),0,cos(o.yaw/2));o.r=Math.max(c.w,c.h,c.d)*.5
  let d=this.data.changes[o.id]
  if(d===0)o.dead=true
  else if(d){[o.x,o.y,o.z,o.q.x,o.q.y,o.q.z,o.q.w,o.bolted]=d}
  this.objects[o.id]=o;if(!o.dead)this.index(o);return o
 }
 index(o){
  let k=Math.floor(o.x/24)+1000*Math.floor(o.z/24)
  if(o.cell===k)return
  if(o.cell!==undefined)this.grid.get(o.cell).delete(o)
  if(!this.grid.has(k))this.grid.set(k,new Set())
  this.grid.get(k).add(o);o.cell=k
 }
 nearby(p,r){
  let found=[]
  for(let x=Math.floor((p.x-r)/24);x<=Math.floor((p.x+r)/24);x++)
   for(let z=Math.floor((p.z-r)/24);z<=Math.floor((p.z+r)/24);z++){
    let set=this.grid.get(x+z*1000);if(set)for(let o of set)if(!o.dead&&distance(o,p)<r)found.push(o)
   }
  return found
 }
 refresh(){
  const live=new Set()
  for(let a of [...this.drivers,...(this.foot?[this.foot]:[])]){
   a.near=this.nearby(a,Math.max(28,(a.reach||14)+6)).sort((b,c)=>distance(a,b)-distance(a,c))
   for(let o of a.near)if(live.size<this.cfg.limit||o.owner||distance(o,a)<6)live.add(o)
  }
  for(let o of this.active)if(!live.has(o)&&!o.owner&&(!o.shot||this.time-o.shot.t>4)&&!o.recycle&&(o.body.sleepState===2||o.y<o.r+1&&o.body.velocity.length()<1.6))this.sleep(o)
  for(let o of live)this.activate(o)
  this.visible=this.nearby(this.point,112)
 }
 activate(o){
  if(o.body||o.dead)return
  let c=o.def,shape=c.type==='ball'?new C.Sphere(c.w*.5):new C.Box(new V(c.w*.49,Math.max(.055,c.h*.49),c.d*.49))
  let b=o.body=new C.Body({mass:o.bolted?0:o.mass,shape,position:new V(o.x,o.y,o.z),sleepSpeedLimit:.28,sleepTimeLimit:.65,linearDamping:.1,angularDamping:.45})
  b.quaternion.copy(o.q);this.world.addBody(b);b.obj=o;this.active.add(o)
  b.addEventListener('collide',e=>this.impact(o,e))
 }
 sleep(o){this.record(o);this.world.removeBody(o.body);o.body=null;this.active.delete(o)}
 remove(o){
  if(!o||o.dead)return
  if(o.owner)this.release(o)
  o.dead=true;if(o.body)this.sleep(o);this.grid.get(o.cell).delete(o);this.record(o)
 }
 spawn(v,x,z,y=3,temp=false,chi){
  let item={id:this.objects.length,variant:v,x,z,y,yaw:0,condition:1,rare:1,temp,chi}
  if(!temp)this.data.spawns.push(item)
  let o=this.insert(item);this.activate(o);this.visible.push(o);return o
 }
 impact(o,e){
  const k=Math.abs(e.contact.getImpactVelocityAlongNormal()),a=e.body.driver,n=e.body.obj
  if(k<3.1)return
  if(o.bolted&&k*(n?.mass||200)>850)this.detach(o)
  if(o.shot&&n&&!n.shot&&k>5){n.shot={...o.shot,depth:o.shot.depth+1};this.rec.chain=Math.max(this.rec.chain,n.shot.depth)}
  if(a&&o.shot&&a!==o.shot.by&&k>4&&a.disabled<=0&&!a.out&&this.mode===3){
   a.armor-=clamp(k*Math.sqrt(o.mass)*.22,7,55)*(a.mode===8&&a.held.length?.32:1)*(this.damage??1)
   a.speed*=.4;a.disabled=.48;o.shot=null
   if(a.armor<=0){a.out=true;a.speed=0;this.launch(a,'spread');if(a===this.p)this.finish(false,'Armor depleted');else if(this.drivers.slice(1).every(v=>v.out))this.finish(true,'Derby champion')}
  }
  if(this.time>this.nextImpact){this.event('hit',o,k);this.nextImpact=this.time+.035}
 }
 detach(o){
  if(!o.bolted)return
  o.bolted=0;this.broken++;o.body.type=C.Body.DYNAMIC;o.body.mass=o.mass;o.body.updateMassProperties();o.body.wakeUp();this.event('hit',o,15)
 }
 susceptibility(o){return o.chi??(o.def.chi||((this.l[10]||this.creative)&&['aluminum','copper'].includes(o.def.material)?.72:0))}
 stats(a){
  let own=a===this.p,l=own?this.l:Array(12).fill(0),rig=vehicles[a.rig]
  a.capacity=(this.creative?80000:640*(1+l[2]*1.6))*rig[3]
  a.reach=(14+l[1]*4)*this.cfg.range*(a.mode===2?1.6:1)
  a.maxPower=(this.creative?16000:760+650*l[0])*rig[5]*this.cfg.strength
  a.maxEnergy=100+l[3]*55;a.generation=4+2.2*l[4];a.cooling=4+l[5]*2.35
  a.load=a.held.reduce((n,o)=>n+o.mass,0);a.ratio=a.load/a.capacity
 }
 slot(a,o){
  let rel=wrap(Math.atan2(o.x-a.x,a.z-o.z)-a.heading),base=[0,Math.PI,rel,Math.sign(rel)*Math.PI/2,0,Math.PI][a.mount]
  if(a.mode===3||a.mode===8)base=rel
  for(let i=0;i<180;i++){
   let theta=base+clamp(wrap(rel-base),-.6,.6)+(i%2?1:-1)*(i%13)*.35
   let ring=1+Math.floor(i/13),d=1.55+1.35*Math.abs(cos(theta))+o.r+Math.floor(ring/4)*1.6
   let x=d*sin(theta),z=d*cos(theta),y=.65+o.r+((ring-1)%4)*1.27
   if(a.mount===5&&i<5){x=(i%3-1)*1.35;z=-1+Math.floor(i/3)*1.4;y=2.85+o.r}
   if(!a.held.some(n=>hypot(n.slot.x-x,n.slot.y-y,n.slot.z-z)<(n.r+o.r)*.86+.12))return {x,y,z}
  }
  return {x:sin(rel)*6,y:4+o.r,z:cos(rel)*6}
 }
 hold(o,a,slot,restoring){
  o.hand=a===this.p&&!!this.foot;o.owner=a;o.slot=slot||this.slot(a,o);a.held.push(o);a.load+=o.mass
  o.body.collisionFilterGroup=2;o.body.collisionFilterMask=1;o.body.wakeUp();o.shot=null
  if(a===this.p&&!restoring){
   if(this.focus===o)this.focus=null
   this.selected=o;this.rec.mass+=o.mass;this.rec.big=Math.max(this.rec.big,o.mass);this.rec.load=Math.max(this.rec.load,a.load)
   if(!this.rec.unique.includes(o.variant))this.rec.unique.push(o.variant)
   this.first??=this.time;this.event('collect',o)
  }
 }
 release(o,kick=0,dir=0,up=.2){
  if(!o?.owner)return
  let a=o.owner,b=o.body;a.held.splice(a.held.indexOf(o),1);a.load-=o.mass
  o.owner=null;o.ignore=this.time+1.4;b.collisionFilterGroup=1;b.collisionFilterMask=-1;b.wakeUp()
  if(kick){
   b.velocity.set(sin(dir)*(kick*cos(up)+a.speed),kick*sin(up),-cos(dir)*(kick*cos(up)+a.speed))
   b.angularVelocity.set(2,1.2,1.4);o.shot={x:o.x,z:o.z,t:this.time,by:a,depth:1}
  }else b.velocity.set(0,-.6,0)
  if(this.selected===o)this.selected=a.held.at(-1)
 }
 launch(a,style='all'){
  if(a.disabled>0&&!a.out||a.energy<4&&!this.creative)return
  let targets=style==='one'?[this.selected||a.held.at(-1)].filter(Boolean):a.held.slice()
  for(let o of targets){
   let dir=style==='spread'?Math.atan2(o.x-a.x,a.z-o.z):(a===this.p&&this.foot?this.foot.heading:a.heading+a.aim)
   const speed=clamp(33*Math.pow(65/o.mass,.18),12,51)*this.cfg.pulse
   this.release(o,speed,dir,style==='spread'?.4:a.pitch)
  }
  if(style!=='one'){a.pulse=.21;a.active=false}
  if(targets.length||style!=='one'){if(!this.creative||this.cfg.power>0)a.energy=Math.max(0,a.energy-5);this.event('pulse',a)}
 }
 power(a,dt){
  const c=this.cfg,vs=a.boost?1.55:1,draw=(a.active?fields[a.mode][2]*vs:0)+a.ratio*5
  let use=this.creative?c.power:1
  a.energy=clamp(a.energy+dt*(a.generation-draw*Math.max(0,use)),0,a.maxEnergy)
  a.heat=clamp(a.heat+dt*((draw*.67)*Math.max(0,use)-a.cooling),20,105)
  if(a.heat>=100||a.energy<=0){
   if(a.active&&a===this.p)this.event('note','Field offline · recharge and cool down')
   a.active=false;if(a.held.length&&this.time>(a.drop||0)){this.release(a.held.at(-1));a.drop=this.time+.5}
  }
  a.field=vs*clamp((112-a.heat)/32,.25,1)*clamp(a.energy/18,.25,1)*clamp(1.6-a.ratio,.5,1)
  a.pulse=Math.max(0,(a.pulse||0)-dt)
 }
 magnet(a,dt){
  let portable=this.foot&&a===this.p,source=portable?this.foot:a
  let dir=source.heading+(portable?0:a.aim),m=portable?6:a.mode,beam=!portable&&a.mount===1?dir+Math.PI:dir
  if(portable)a.handHeading=source.heading
  let single=m===4||m===6||a.mount===4
  if(m===7&&a.active)this.launch(a)
  let filter=single&&a===this.p&&this.focus&&!this.focus.dead&&!this.focus.owner&&distance(source,this.focus)<a.reach?this.focus:null
  if(a.active||a.pulse)for(let o of source.near||[]){
   if(filter&&filter!==o)continue
   if(!o.body||o.owner||o.dead||o.recycle||o.ignore>this.time)continue
   let chi=this.susceptibility(o);if(!chi)continue
   let dx=o.x-source.x,dz=o.z-source.z,dy=o.y-(source.y+1.6),d=Math.max(.4,hypot(dx,dy,dz))
   let reach=portable?9:a.reach
   if(d>reach)continue
   let dot=(sin(beam)*dx-cos(beam)*dz)/d
   if(!portable&&a.mount===3)dot=Math.sqrt(Math.max(0,1-dot*dot))
   if(m===3||!portable&&a.mount===2||a.pulse)dot=1
   if(dot<(m===2?.88:single?.6:a.mount===3?.5:-.24))continue
   let repel=m===1||a.pulse
   if(!repel&&(m===9||a.load+o.mass>a.capacity||single&&(portable?a.held.some(o=>o.hand):a.held.length)&&!filter||portable&&o.mass>145))continue
   let orient=.88+.12*Math.abs(o.q.w),power=a.maxPower*a.field*chi*orient*(m===2?2:m===3?.8:1)
   let accel=Math.min(64,52*Math.pow(power/(o.mass+25),.46))*clamp(power/o.mass,.14,1.1)
   accel*=clamp(.46+dot,.16,1)/(1+4.3*(d/reach)**2)
   if(o.bolted&&accel*o.mass*this.cfg.breakage>Math.min(1200,32*o.mass))this.detach(o)
   if(o.bolted)continue
   let b=o.body;b.wakeUp();o.lit=this.time
   if(repel){
    let f=accel*(a.pulse?4:1.4)*this.cfg.pulse
    b.force.set(o.mass*dx/d*f,o.mass*f*.44,o.mass*dz/d*f)
    if(!o.shot)o.shot={x:o.x,z:o.z,t:this.time,by:a,depth:1}
   }else{
    let lift=Math.max(0,this.cfg.gravity*13)*Math.min(1,accel/8)
    b.force.set(-o.mass*dx/d*accel,o.mass*(lift+(1.1-dy)*Math.min(12,accel*.32)-b.velocity.y*3),-o.mass*dz/d*accel)
    if(d<(portable?2.5:4.65)+o.r&&a.maxPower*a.field*chi*(m===2?2:1)>o.mass*.73)this.hold(o,a)
   }
  }
  for(let i=0;i<a.held.length;i++){
   let o=a.held[i],b=o.body,s=o.slot,x=s.x,y=s.y,z=s.z
   if(m===5||m===8){
    let angle=i*2.4+(m===5?this.time*1.27:0),d=3.9+o.r
    x=sin(angle)*d;z=cos(angle)*d;y=1.05+o.r+(i%3)*.44
   }
   let pivot=a,heading=a.heading
   if((!portable||o.hand)&&(single||m===9&&a.active)&&o===(this.selected||a.held[0])){
    pivot=source;heading=dir;x=0;z=(portable?2.9:5.6)+o.r;y=m===9?o.def.h/2+.04:a.lift+o.r*.4
    if(m===9&&o.y<y+.3){this.release(o);a.active=false;break}
   }
   let wobble=Math.max(0,a.ratio-.82,a.heat*.01-.8)
   let target=[pivot.x+x*cos(heading)+z*sin(heading),pivot.y+y+wobble*sin(this.time*9+i),pivot.z+x*sin(heading)-z*cos(heading)]
   let k=9+(this.l[9]||0)*1.6
   if(o.mass>500)k*=.82
   b.wakeUp()
   let err=hypot(target[0]-o.x,target[1]-o.y,target[2]-o.z)
   if(err>18){this.release(o);continue}
   for(let j=0;j<3;j++){
    let dim=['x','y','z'][j],v=j===1?0:(j===0?sin(a.heading):-cos(a.heading))*a.speed
    b.force[dim]=o.mass*(clamp((target[j]-o[dim])*k*k+(v-b.velocity[dim])*1.86*k,-210,210)+(j===1?13*this.cfg.gravity:0))
    b.angularVelocity[dim]*=.91
   }
  }
 }
 drive(a,input,dt){
  let {throttle,steer,brake,boost}=input,l=a===this.p?this.l:Array(12).fill(0)
  if(a.out||a.disabled>0){throttle=0;brake=true;steer=0;a.disabled=Math.max(0,a.disabled-dt)}
  a.boost=boost&&a.energy>6
  let load=this.creative&&this.cfg.weightless?0:a.load/(1550+300*l[6]),ice=region(a).i===8
  a.steer+=(steer-a.steer)*Math.min(1,dt*(ice?2:7)/(1+.28*load))
  let top=(a.boost?31:22)*vehicles[a.rig][4]*this.cfg.speed/(1+.26*load)
  let acceleration=(throttle*a.speed<0?12:8.4)*(1+l[7]*.22)/(1+.8*load)
  let decel=brake?16/(1+.6*load):throttle?0:2.6
  a.speed=clamp(a.speed+throttle*dt*acceleration,-top*.5,top)
  a.speed-=Math.sign(a.speed)*Math.min(Math.abs(a.speed),dt*decel*(ice?.46:1))
  let turn=a.steer*clamp(a.speed*.35,-1.48,1.48)/(1+.45*load+Math.abs(a.speed)*.016)
  a.heading=wrap(a.heading+dt*turn)
  let x=a.x+sin(a.heading)*a.speed*dt,z=a.z-cos(a.heading)*a.speed*dt
  if(a.winch){
   let d=distance(a,a.winch)
   if(d<3||a.energy<2)a.winch=null
   else{
    a.energy-=dt*6;x+=(a.winch.x-a.x)/d*dt*7;z+=(a.winch.z-a.z)/d*dt*7
    if(a.winch.rail)a.y=Math.min(4.1,a.y+dt*3)
   }
  }else a.y=Math.max(0,a.y-dt*4)
  let collided=false
  for(const b of this.blocks){
   if(Math.abs(x-b.x)>b.w*.5+3.1||Math.abs(z-b.z)>b.d*.5+3.1)continue
   for(let j=-1;j<=1;j++){
    let dx=x+sin(a.heading)*j*1.48-b.x,dz=z-cos(a.heading)*j*1.48-b.z
    let ox=b.w/2+1.26-Math.abs(dx),oz=b.d/2+1.26-Math.abs(dz)
    if(ox>0&&oz>0){if(ox<oz)x+=Math.sign(dx||1)*ox;else z+=Math.sign(dz||1)*oz;collided=true}
   }
  }
  for(let other of this.drivers)if(a!==other){
   let d=hypot(other.x-x,other.z-z)
   if(d<3.5){let scale=(3.5-d)/Math.max(d,.01);x+=(x-other.x)*scale;z+=(z-other.z)*scale;collided=true}
  }
  if(collided){if(Math.abs(a.speed)>4)this.event('hit',a,Math.abs(a.speed));a.speed*=-.16}
  a.x=clamp(x,-116,1076);a.z=clamp(z,-356,116)
  a.body.position.set(a.x,a.y+1.06,a.z);a.body.quaternion.setFromAxisAngle(new V(0,1,0),-a.heading)
  a.body.velocity.set(sin(a.heading)*a.speed,0,-cos(a.heading)*a.speed);a.body.aabbNeedsUpdate=true
  let weight=a.held.reduce((v,o)=>v+o.mass*o.slot.x,0)
  a.roll=clamp((weight*.00007+turn*a.speed*.003)/(1+l[6]*.5),-.16,.16)
  a.sag=Math.min(.23,load*.25)
 }
 recover(depot=false){
  let a=this.p;this.foot=null;a.winch=null;a.speed=0;a.disabled=0;a.out=false;a.armor=100;a.energy=100;a.heat=25
  for(const o of a.held.slice())this.release(o)
  const {x,z}=depot?this.depot:region(a)
  a.x=x;a.z=z;a.heading=0;this.refresh();this.event('note','Truck recovered · cargo left at the recovery site')
 }
 walk(input,dt){
  let f=this.foot
  if(!f)return
  let d=dt*(input.boost?7:3.6),x=f.x+(input.steer*cos(f.heading)+input.throttle*sin(f.heading))*d,z=f.z+(input.steer*sin(f.heading)-input.throttle*cos(f.heading))*d
  if(!this.blocks.some(b=>Math.abs(b.x-x)<b.w*.5+.33&&Math.abs(b.z-z)<b.d*.5+.33)){
   f.x=clamp(x,-116,1076);f.z=clamp(z,-356,116)
  }
  if(input.brake&&!f.y)f.vy=5
  f.vy-=dt*12;f.y=Math.max(0,f.y+dt*f.vy)
 }
 toggleFoot(){
  let a=this.p
  if(this.foot&&distance(a,this.foot)>6){this.event('note','Return within 6 m of your truck');return}
  if(this.foot){this.foot=null;a.active=false;for(const o of a.held)o.hand=false}
  else{a.speed=0;a.active=false;this.foot={x:a.x+2.4*cos(a.heading),z:a.z+2.4*sin(a.heading),heading:a.heading,y:0,vy:0}}
  this.refresh()
 }
 winch(){
  let a=this.p,f=this.point
  if(a.winch){a.winch=null;return}
  const rail=anchors.find(v=>distance(v,a)<9)
  if(rail&&(this.l[11]||this.creative)){a.winch={...anchors.find(v=>v!==rail),rail:true};return}
  let mark=this.foot?{x:f.x,z:f.z}:{x:a.x+sin(a.heading+a.aim)*20,z:a.z-cos(a.heading+a.aim)*20}
  if(distance(mark,a)>42)return this.event('note','Cable length exceeded · 42 m maximum')
  a.winch=mark;this.event('note','Recovery cable engaged · Z to disconnect')
 }
 deposit(a){
  if(!a.held.length||this.match)return
  const payment=Math.round(a.held.reduce((sum,o)=>sum+this.worth(o),0))
  this.processing=2.6;this.data.credits+=payment;this.rec.earned+=payment
  if(a===this.p){let t=this.time-(this.first??0);if(t>0)this.rec.fast=Math.min(this.rec.fast||Infinity,t);this.first=null}
  a.active=false
  for(let o of a.held.slice()){
   this.release(o);o.recycle=this.time+1.35;o.recycleX=a.x+16
   o.body.collisionFilterMask=0;o.body.velocity.set(0,2,0)
  }
  this.event('deposit',payment,a.automated)
 }
 ai(a,dt){
  if(a.automated)return work(this,a,dt)
  if(a.out||this.goal)return {brake:true,steer:0,throttle:0}
  let racing=this.mode===2,d=distance(a,this.p),target=racing?gates[a.gate]:this.p
  if(!racing&&!a.held.length&&a.energy>14||racing&&a.load<100){
   let candidate=a.near.find(o=>!o.dead&&!o.owner&&o.mass>=10&&o.mass<440&&this.susceptibility(o))
   if(candidate&&(!racing||a.gate===0||a.gate===gates.length-1))target=candidate
  }
  let dir=wrap(Math.atan2(target.x-a.x,a.z-target.z)-a.heading)
  let dx=sin(a.heading)*6,dz=-cos(a.heading)*6
  if(this.blocks.some(b=>Math.abs(b.x-a.x-dx)<b.w/2+1.5&&Math.abs(b.z-a.z-dz)<b.d/2+1.5))dir+=dir>0?1.5:-1.5
  a.mode=!racing&&a.held.length&&this.p.pulse?8:3
  a.active=a.energy>15&&a.heat<88&&a.load<(racing?125:240)
  if(!racing&&d<24&&a.held.length&&this.age>(a.nextShot||3)&&a.energy>8){
   a.aim=wrap(Math.atan2(this.p.x-a.x,a.z-this.p.z)-a.heading)
   a.pitch=.04;this.launch(a);a.nextShot=this.age+4.5;a.aim=0
  }
  if(Math.abs(a.speed)<.5)a.stuck=(a.stuck||0)+dt;else a.stuck=0
  if(a.stuck>1.35){a.reverse=this.time+1.2;a.stuck=0}
  if(a.reverse>this.time)return {throttle:-1,steer:-1,brake:false}
  return {throttle:a.speed>(Math.abs(dir)>.75?5:14)?0:1,steer:clamp(dir*2.6,-1,1),brake:Math.abs(dir)>1&&a.speed>6}
 }
 finish(win,title){
  if(this.goal)return
  this.goal=true;this.finishTime=this.age;this.result=title+(win?" · +500 CR":"")
  if(win){
   this.data.credits+=500
   if(this.mode===2)this.rec.race++
   if(this.mode===3)this.rec.derby++
   if(this.mode===4)this.rec.puzzles++
   if(this.mode===9)this.rec.towers++
  }
  this.event('finish',title,win)
 }
 objectives(dt){
  if(this.sport)stepSport(this,dt)
  let p=this.p,m=this.mode
  if(!this.goal){
   if(m===2)for(let a of this.drivers){
    if(distance(a,gates[a.gate])<9&&(a.gate<gates.length-1||a.load>=100)){
     if(++a.gate===gates.length){this.finish(a===p,a===p?'Race won':'Rival finished first');break}
     if(a===p)this.event('note','Gate '+a.gate+' cleared')
    }
   }
   if(m===4||m===9){
    let on=this.nearby(pad,4).filter(o=>!o.owner&&o.y<9&&(!o.body||o.body.velocity.length()<.4))
    this.best=m===4?on.reduce((s,o)=>s+(this.susceptibility(o)?o.mass:0),0):on.reduce((s,o)=>Math.max(s,o.y+o.def.h/2),0)
    if(this.best>=(m===4?200:3)){this.steady=(this.steady||0)+dt;if(this.steady>.9)this.finish(true,m===4?'Pressure plate engaged':'Tower stable')}else this.steady=0
   }
   if(m===5&&this.broken>=8)this.finish(true,'Yard dismantled')
   if(m===7&&this.ball.z< -36&&Math.abs(this.ball.x)<5&&this.ball.y<4&&!this.ball.owner)this.finish(true,'Goal!')
   if(m===8){this.best=this.pins.filter(v=>distance(v.o,v)>.85).length;if(this.best>=5)this.finish(true,'Strike!')}
  }
  if(m===3)for(let b of bases)if(!(b.until>this.time))for(let a of this.drivers)if(distance(b,a)<2.7){a.energy=a.maxEnergy;a.armor=Math.min(100,a.armor+16);b.until=this.time+12;break}
  if((m===0||m===1||m===6)&&distance(p,this.depot)<8&&p.held.length)this.deposit(p)
  let id=region(p).i
  if(!this.rec.regions.includes(id)){this.rec.regions.push(id);if(id)this.event('note',regions[id].name+' discovered')}
 }
 step(dt,input){
  this.time+=dt;this.age+=dt;this.processing=Math.max(0,this.processing-dt)
  if(!(this.tick++%8))this.refresh()
  this.world.gravity.y=-13*this.cfg.gravity
  this.world.defaultContactMaterial.restitution=.21*this.cfg.impact
  this.walk(input,dt)
  for(let a of this.drivers){
   this.stats(a)
   this.drive(a,a!==this.p?this.ai(a,dt):this.foot?{throttle:0,steer:0,brake:true}:input,dt)
   this.power(a,dt);this.magnet(a,dt)
  }
  for(let o of this.active)if(o.recycle){
   if(o.recycle<this.time)this.remove(o)
   else{o.body.velocity.x=(o.recycleX-o.x)*2;o.body.velocity.y=(o.recycle-this.time-.45)*6}
  }
  this.world.step(dt)
  for(let o of this.active){
   let b=o.body
   o.x=b.position.x;o.y=b.position.y;o.z=b.position.z;o.q.copy(b.quaternion)
   if(!Number.isFinite(o.x+o.y+o.z)||o.y< -2||Math.abs(o.x)>1250||Math.abs(o.z)>600){
    if(o.owner)this.release(o)
    b.position.set(o.ox,o.def.h*.5+.1,o.oz);b.velocity.setZero();b.angularVelocity.setZero();b.quaternion.set(0,0,0,1);continue
   }
   if(o.shot){
    if(o.shot.by===this.p)this.rec.launch=Math.max(this.rec.launch,distance(o.shot,o))
    if(this.time-o.shot.t>5||b.sleepState===2)o.shot=null
   }
   this.index(o)
  }
  this.objectives(dt)
 }
}
