import * as T from 'three'
import {fields} from './data.js'
const V=T.Vector3,sin=Math.sin,cos=Math.cos
function radial(color,op,additive=true){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=128
 const ctx=canvas.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64)
 g.addColorStop(0,'white');g.addColorStop(.24,'#ffffff8a');g.addColorStop(.68,'#ffffff22');g.addColorStop(1,'#fff0')
 ctx.fillStyle=g;ctx.fillRect(0,0,128,128)
 return {map:new T.CanvasTexture(canvas),color,opacity:op,transparent:true,blending:additive?T.AdditiveBlending:T.NormalBlending,depthWrite:false,toneMapped:false}
}
const shadow=()=>new T.Mesh(new T.PlaneGeometry(5.3,9.7),new T.MeshBasicMaterial(radial(0x080603,.93,false)))
export function effects(scene){
 const n=360,particles=new Float32Array(n*3),color=new Float32Array(n*3),speeds=[],pg=new T.BufferGeometry()
 pg.setAttribute('position',new T.BufferAttribute(particles,3));pg.setAttribute('color',new T.BufferAttribute(color,3))
 const sparks=new T.Points(pg,new T.PointsMaterial({size:.071,vertexColors:true,transparent:true,toneMapped:false,depthWrite:false,blending:T.AdditiveBlending}))
 sparks.frustumCulled=false;scene.add(sparks)
 let next=0
 function impact(p,k=10,cyan=false){
  for(let i=0;i<Math.min(43,k*1.7);i++){
   let j=next++%n;particles.set([p.x,p.y+.3,p.z],j*3)
   speeds[j]={x:(Math.random()-.5)*7,y:1+Math.random()*6,z:(Math.random()-.5)*7,life:.24+Math.random()*.6}
   color.set(cyan?[.15,.89,1]:[1.9,.38+Math.random()*.47,.07],j*3)
  }
 }
 const arcs=18,steps=26,buffer=new Float32Array(arcs*steps*6),geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.BufferAttribute(buffer,3))
 const lines=new T.LineSegments(geo,new T.LineBasicMaterial({color:0x3eeeff,blending:T.AdditiveBlending,transparent:true,opacity:.65,depthWrite:false,toneMapped:false}))
 lines.frustumCulled=false;scene.add(lines)
 const aura=new T.Sprite(new T.SpriteMaterial(radial(0x34dbff,.56)))
 aura.scale.set(3.5,3.5,1);scene.add(aura)
 const flare=aura.clone();scene.add(flare)
 const beam=new T.PointLight(0x49dfff,7,6);scene.add(beam)
 const contact=shadow();contact.rotation.x=-Math.PI/2;scene.add(contact)
 let burst=0,center
 const ring=new T.Mesh(new T.RingGeometry(.93,1,72),new T.MeshBasicMaterial({color:0x6ffaff,transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false,blending:T.AdditiveBlending}))
 ring.rotation.x=-Math.PI/2;ring.visible=false;scene.add(ring)
 const cable=new T.Line(new T.BufferGeometry().setFromPoints([new V(),new V()]),new T.LineBasicMaterial({color:0x161d21}))
 cable.frustumCulled=false;scene.add(cable)
 function update(a,tr,items,t,dt,display,gallery,cockpit,muzzle){
  for(let i=0;i<n;i++)if(speeds[i]){
   let s=speeds[i];s.life-=dt
   if(s.life<=0){speeds[i]=null;color.fill(0,3*i,3*i+3);continue}
   particles[3*i]+=s.x*dt;particles[3*i+1]+=s.y*dt;particles[3*i+2]+=s.z*dt;s.y-=13*dt
  }
  pg.attributes.position.needsUpdate=pg.attributes.color.needsUpdate=true
  contact.position.set(a.x,.049,a.z);contact.rotation.z=-a.heading
  let origin=tr.localToWorld(tr.userData.emitter.clone())
  cable.visible=!!a.winch
  if(a.winch)cable.geometry.setFromPoints([origin,new V(a.winch.x,a.winch.rail?7:.1,a.winch.z)])
  if(muzzle)origin=muzzle
  if(burst>0){
    burst-=dt;ring.visible=burst>0;ring.position.copy(center);ring.scale.setScalar((.53-burst)*26);ring.material.opacity=burst*1.7
  }
  lines.visible=aura.visible=flare.visible=display&&(a.active||items.length>0)&&!cockpit
  beam.intensity=0
  if(!lines.visible)return
  const c=fields[muzzle?6:a.mode][1]
  aura.scale.setScalar(muzzle?.19:3.5)
  beam.position.copy(origin);beam.position.y+=.2;beam.color.setHex(c);beam.intensity=muzzle?.18:(6.2+sin(t*11)*1.4)*a.field
  aura.material.color.setHex(c);aura.position.copy(origin);flare.position.copy(origin)
  if(!muzzle&&a.rig<2&&a.mount===0){aura.position.x+=.68*cos(a.heading);aura.position.z+=.68*sin(a.heading);flare.position.x-=.68*cos(a.heading);flare.position.z-=.68*sin(a.heading)}else flare.visible=false
  lines.material.color.setHex(c);lines.material.opacity=.46*clampPower(a.field)+sin(t*7)*.11
  let k=0
  for(let i=0;i<arcs;i++){
   let ob=items[i%Math.max(1,items.length)],p=i*2.4+t*.95
   let start=origin.clone()
   if(!muzzle&&a.rig<2&&a.mount===0)start.x+=(i%2?-.66:.66)*cos(a.heading)
   let theta=a.heading+a.aim+(a.mount===1?Math.PI:0)+(i/arcs-.5)*(a.mode===2?.65:a.mode===3?6.28:2.7)
   let end=ob?new V(ob.x,ob.y,ob.z):new V(a.x+sin(theta)*a.reach,.15,a.z-cos(theta)*a.reach)
   if(muzzle&&!ob)end.set(origin.x+sin(a.handHeading)*8,origin.y-.2,origin.z-cos(a.handHeading)*8)
   let last=start,amp=muzzle?.08:Math.min(2,.33+start.distanceTo(end)*.15)
   for(let j=1;j<=steps;j++){
    let u=j/steps,v=amp*sin(u*Math.PI),w=p+u*2.7+sin(t*6+u*3)*.24
    const pos=start.clone().lerp(end,u)
    pos.x+=v*cos(w);pos.y+=v*(1+sin(w));pos.z+=v*sin(w*1.3)
    last.toArray(buffer,k);pos.toArray(buffer,k+3);k+=6;last=pos
   }
  }
  geo.attributes.position.needsUpdate=true
 }
 return {update,impact,pulse(a){burst=.52;center=new V(a.x,.35,a.z);impact(a,20,true)}}
}
const clampPower=v=>Math.max(.18,Math.min(v,1.45))
