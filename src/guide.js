import * as T from 'three'
import {clamp} from './data.js'
import {gates} from './physics.js'

// Draw a short prediction for a selected shot. It includes gravity, initial
// speed and drag. Contacts beyond the first bounce are deliberately omitted.
export function makeGuide(scene){
 const dotGeo=new T.SphereGeometry(.06,6,4)
 const dots=new T.InstancedMesh(dotGeo,new T.MeshBasicMaterial({color:0xe1ff50,toneMapped:false}),38)
 dots.frustumCulled=false;scene.add(dots);dots.visible=false
 const m=new T.Matrix4()
 return function show(sim){
  dots.visible=false
  if(!sim)return
  const p=sim.p,o=sim.selected
  if(!o?.owner||(!p.boost&&!(sim.guide>sim.time)&&![7,8,10,11].includes(sim.mode)))return
  const speed=clamp(33*Math.pow(65/o.mass,.18),12,51)*sim.cfg.pulse
  let yaw=p.heading+p.aim,fwd=speed*Math.cos(p.pitch)+p.speed
  let x=o.x,y=o.y,z=o.z,vy=speed*Math.sin(p.pitch)
  const dt=.055,damping=Math.pow(.9,dt)
  dots.visible=true;dots.count=0
  for(let i=0;i<38;i++){
   x+=Math.sin(yaw)*fwd*dt;z-=Math.cos(yaw)*fwd*dt
   vy-=13*sim.cfg.gravity*dt;y+=vy*dt
   if(y<.12)break
   vy*=damping;fwd*=damping
   dots.setMatrixAt(i,m.makeTranslation(x,y,z));dots.count++
  }
  dots.instanceMatrix.needsUpdate=true
 }
}

export function raceCourse(group,block){
 const gateMat=new T.MeshBasicMaterial({color:0xcaff3b,toneMapped:false,transparent:true,opacity:.94})
 const restMat=new T.MeshBasicMaterial({color:0xebf5f1,toneMapped:false,transparent:true,opacity:.52})
 const lights=[]
 gates.forEach((g,i)=>{
  const side=i>0&&i<4
  for(let s of [-1,1]){
   const x=g.x+(side?0:s*8.6),z=g.z+(side?s*8.6:0)
   block(x,.31,z,.68,.62,.68,0x1d2223)
   block(x,2.56,z,.16,5.1,.16,0x34373b)
   const lamp=block(x,3.45,z,side?.1:1.05,2.77,side?1.05:.1,0xd7ff22,true)
   lamp.material.dispose();lights.push({lamp,i})
  }
  const bar=block(g.x,.057,g.z,side?.5:16.8,.034,side?16.8:.5,0xffffff,true)
  bar.material.dispose();lights.push({lamp:bar,i})
 })
 return index=>{for(let {lamp,i} of lights){lamp.visible=i>=index;lamp.material=i===index?gateMat:restMat}}
}
