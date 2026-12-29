import {demoField} from './field-demo.js'
import {makeGuide,raceCourse} from './guide.js'
import {makeController} from './controller.js'
import {buildSport} from './sports.js'
import * as T from 'three'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'
import {makeWorld} from './world.js'
import {makeVehicle} from './vehicle.js'
import {makeScrap,catalog} from './scrap.js'
import {effects} from './effects.js'
import {pad,bases,anchors} from './physics.js'
import {clamp,distance,wrap,fields} from './data.js'
import {variant} from './generate.js'
const V=T.Vector3,cos=Math.cos,sin=Math.sin
export const shots=['Three-quarter','Front','Side','Rear','Cockpit']
export const cameras=['Chase','Cockpit','Emitter','Rear','Free flight','Cinematic']
export async function makeView(seed,settings){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(50,1,.065,470),canvas=document.querySelector('canvas#view')
 let renderer
 if(settings.gpu&&navigator.gpu)try{
  if(!await navigator.gpu.requestAdapter())throw Error("No WebGPU adapter")
  const {WebGPURenderer}=await import('../vendor/three.webgpu.min.js')
  renderer=new WebGPURenderer({canvas,antialias:true});await renderer.init()
 }catch(e){console.warn('Using WebGL 2',e.message);renderer=null}
 renderer??=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.06
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=renderer.isWebGLRenderer?T.PCFSoftShadowMap:T.PCFShadowMap
 scene.background=new T.Color(0x99c0d2);scene.fog=new T.FogExp2(0xd5c6b4,.00695)
 new HDRLoader().load('assets/sky.hdr',tex=>{
  tex.mapping=T.EquirectangularReflectionMapping;scene.environment=scene.background=tex
  scene.environmentIntensity=.61;scene.backgroundIntensity=.74;scene.backgroundRotation.y=scene.environmentRotation.y=.8
 })
 const sun=new T.DirectionalLight(0xffdbab,3.25)
 scene.add(sun,sun.target,new T.HemisphereLight(0xc3deff,0xdbad85,1.08))
 sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.bias=-.00018;sun.shadow.normalBias=.017
 Object.assign(sun.shadow.camera,{left:-23,right:23,top:23,bottom:-23,near:.5,far:126})
 sun.shadow.camera.updateProjectionMatrix()
 const world=makeWorld(scene,seed),scrap=makeScrap(scene),fx=effects(scene),units=[],tools=new T.Group()
 scene.add(tools,camera);const handheld=makeController(camera)
 const guide=makeGuide(scene);let labField,race
 let adaptive=1,frames=0,timing=0,lastPos,rot=0,elevation=0,dist=1,flight=null
 function resize(){
  const q=[.7,.94,1.22,1][settings.quality]
  renderer.setPixelRatio(Math.min(1.65,devicePixelRatio*q,Math.sqrt(2130000/(innerWidth*innerHeight))*q)*(settings.quality===3?adaptive:1))
  renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight
  camera.updateProjectionMatrix()
  sun.castShadow=settings.quality!==0
 }
 addEventListener('resize',resize);resize()
 function truck(i,index,paint){
  const old=units[i];if(old&&old.index===index&&old.paint===paint)return old
  if(old){old.userData.dispose();scene.remove(old)}
  let tr=makeVehicle(index,paint);tr.index=index;tr.paint=paint;units[i]=tr;scene.add(tr)
  return tr
 }
 const demo=['wheel','tool','bolt','can','tool','bolt','bolt','can'].map((name,i)=>({variant:variant(name,i),q:new T.Quaternion(),x:0,y:1,z:-4}))
 const back=Array.from({length:31},(_,i)=>{
  let c=variant(['barrel','wheel','pipe','beam','tool','car','pallet','tank'][i%8],i)
  return {variant:c,x:5.7+sin(i*77)*4+(i%4)*3.4,z:8+cos(i*57)*5+i*.54,y:catalog[c].h*.5,q:new T.Quaternion().setFromAxisAngle(new V(0,1,0),i*2.4)}
 })
 function preview(index,shot,time,dt,paint,lab,field){
  guide(null);handheld(false)
  const tr=truck(0,index,paint),eye=tr.userData.eye
  tr.userData.setMount([0,0,2,1,4,3][index])
  tools.visible=false;for(let i=1;i<units.length;i++)units[i].visible=false
  tr.visible=true;tr.position.set(0,0,0);tr.rotation.set(0,0,0);tr.userData.update(dt,0,0,field,time)
  const wide=camera.aspect>1.05
  const span=lab?(index===3?12.1:11.0):wide?12.1:9.15
  let angle=[index===3?2.34:index===5?-.99:-.87,0,-Math.PI*.5,Math.PI,0][shot]+rot
  let dist0=([9.6,8.3,10,8.6,9][shot]+(index===3||index===4?.85:0))*dist
  let dh=(shot===0?(lab?2.4:1.58):1.47)+elevation*6
  let lookY=(index===4?1.96:index===3?1.65:1.35)
  camera.clearViewOffset()
  camera.fov=2*Math.atan(span*dist/(2*dist0*camera.aspect))*180/Math.PI
  camera.fov=clamp(camera.fov,26,87)
  camera.position.set(sin(angle)*dist0,lookY+dh,-cos(angle)*dist0)
  camera.lookAt(0,lookY,0)
  if(shot===4){camera.position.copy(eye);camera.lookAt(eye.clone().add(new V(0,-.18,-1)));camera.fov=74}
  else if(!lab)camera.setViewOffset(innerWidth,innerHeight,wide?-innerWidth*.172:0,wide?innerHeight*.015:innerHeight*.008,innerWidth,innerHeight)
  camera.updateProjectionMatrix()
  const fake={x:0,z:0,heading:0,mode:0,aim:0,active:field,rig:index,mount:[0,0,2,1,4,3][index],field:1,reach:7}
  for(let i=0;i<demo.length;i++){
   let o=demo[i],a=time*.84+i*2.4
   const origin=tr.userData.emitter
   o.x=origin.x+cos(a)*(.83+i*.054);o.z=origin.z+(index===3?1:-1)*(1.12+.79*sin(a*1.37));if(index===5)o.x+=1.25;o.y=Math.max(.32,origin.y+.52+sin(a)*1.14)
   o.q.setFromEuler(new T.Euler(a*.67,i+a*.42,a*.72))
  }
  if(lab&&field){
   if(labField?.s.p.rig!==index)labField=demoField(index)
   labField.advance(dt)
   const s=labField.s
   scrap.sync([...s.visible,...back],camera.position.x,camera.position.z)
   fx.update(s.p,tr,s.visible.filter(o=>o.owner||o.lit>s.time-.16),time,dt,true,true,shot===4)
  }else{
   labField=null
   scrap.sync(field?[...demo,...back]:back,camera.position.x,camera.position.z)
   fx.update(fake,tr,demo,time,dt,field,true,shot===4)
  }
  world.update(dt,0,0,time,0)
  draw(0,0);lastPos=null
 }
 function draw(x,z){
  sun.target.position.set(x,0,z);sun.position.set(x-27,37,z+18)
  renderer.render(scene,camera)
 }
 function build(sim){
  tools.traverse(obj=>{obj.geometry?.dispose();obj.material?.dispose();if(obj.isInstancedMesh)obj.dispose()});tools.clear();tools.visible=true;buildSport(sim,tools)
  const geo=new T.BoxGeometry()
  function block(x,y,z,w,h,d,color,lit=false){
   let mat=lit?new T.MeshBasicMaterial({color,toneMapped:false}):new T.MeshStandardMaterial({color,metalness:.57,roughness:.43})
   let mesh=new T.Mesh(geo,mat);mesh.scale.set(w,h,d);mesh.position.set(x,y,z);mesh.receiveShadow=mesh.castShadow=true;tools.add(mesh);return mesh
  }
  for(let a of anchors)for(let x of [-5,5]){block(x,3.5,a.z,.42,7,.42,0x344145);block(x*.5,7,a.z,5,.53,.55,0xe6a11b)}
  block(0,7.25,45,.6,.7,46,0x3c4345);block(0,6.9,45,.18,.11,46,0x60eaff,true)
  if([4,9].includes(sim.mode))block(pad.x,.035,pad.z,8,.065,8,0xff7b22,true)
  race=sim.mode===2?raceCourse(tools,block):null
  if(sim.mode===7){for(let x of [-5,5])block(x,2,-36,.32,4,.32,0xff4731,true);block(0,4,-36,10.3,.32,.32,0xff4731,true)}
  if(sim.mode===3)for(let a of bases)a.mesh=block(a.x,1,a.z,.77,.77,.77,0x89faff,true)
  world.setFacilities?.(sim.data.facilities)
 }
 function frame(s,time,dt,cam,input,frozen=false){
  let p=s.p,point=s.point,tr
  guide(s);race?.(p.gate)
  units.forEach(u=>u.visible=false)
  s.drivers.forEach((a,i)=>{
   const v=truck(i,a.rig,i===0?s.data.paint:i===1?'#cf432b':'#19a7ad')
   v.userData.setMount(a.mount);if(!i)tr=v
   v.position.set(a.x,a.y-(a.sag||0),a.z);v.rotation.set(0,-a.heading,-(a.roll||0),'YXZ')
   v.visible=true;v.userData.update(frozen?0:dt,a.speed,a.steer,a.active,time)
  })
  camera.clearViewOffset();camera.fov=59
  const head=point.heading+(s.foot?0:rot),pivot=new V(point.x,point.y+1.77,point.z)
  if(s.foot){
   camera.position.copy(pivot);camera.lookAt(pivot.clone().add(new V(sin(head),-elevation,-cos(head))));camera.fov=73
  }else if(cam===1||cam===2){
   const at=tr.localToWorld((cam===1?tr.userData.eye:tr.userData.emitter).clone())
   if(cam===2)at.add(new V(sin(p.heading),.25,-cos(p.heading)).multiplyScalar(.55))
   camera.position.copy(at);camera.lookAt(at.clone().add(new V(sin(head),-.13-elevation,-cos(head))));camera.fov=76
  }else if(cam===4){
   flight??=pivot.clone().add(new V(-7,5,8))
   let v=dt*(input.boost?22:9)
   flight.x+=(sin(head)*input.throttle+cos(head)*input.steer)*v;flight.z+=(-cos(head)*input.throttle+sin(head)*input.steer)*v
   flight.y=clamp(flight.y+v*input.rise,.2,90);camera.position.copy(flight)
   camera.lookAt(flight.clone().add(new V(sin(head),-.32-elevation*1.9,-cos(head))))
  }else{
   let ang=head+(cam===3?Math.PI:cam===5?time*.4+1.2:0),away=(8.65+Math.min(5,p.held.length*.14)+Math.abs(p.speed)*.054)*dist
   let pos=new V(point.x-sin(ang)*away,point.y+clamp(4.36+elevation*6+(s.mode>=7?2.65:0),1.45,14)*dist+Math.min(3,p.held.length*.1),point.z+cos(ang)*away)
   for(let b of world.blocks){
    if(Math.abs(pos.x-b.x)<b.w/2+.5&&Math.abs(pos.z-b.z)<b.d/2+.5&&pos.y<(b.h||4)+.5)pos.y=(b.h||4)+1
   }
   if(!lastPos||lastPos.distanceTo(pos)>18||frozen)lastPos=pos;else lastPos.lerp(pos,1-Math.exp(-dt*10))
   camera.position.copy(lastPos)
   camera.lookAt(pivot.x+sin(ang)*3.7,pivot.y-.45,pivot.z-cos(ang)*3.7)
  }
  camera.updateProjectionMatrix()
  if(s.mode===3)for(let a of bases){a.mesh.visible=!(a.until>s.time);a.mesh.rotation.set(.4,time*2,.28)}
  let visible=s.visible.filter(o=>!o.dead&&(!o.recycle||o.recycle>s.time))
  if(cam===1||cam===2)visible=visible.filter(o=>o.owner!==p||o.y<1.35)
  camera.updateMatrixWorld();const muzzle=handheld(!!s.foot,p.active,time);scrap.sync(visible,camera.position.x,camera.position.z,camera)
  fx.update(p,tr,visible.filter(o=>o.owner===p||o.lit>s.time-.18).slice(0,16),time,dt,settings.lines,false,cam===1,muzzle)
  world.update(dt,p.x,p.z,time,s.processing)
  draw(p.x,p.z)
  if(dt<.35&&dt>0&&settings.quality===3&&!frozen){
   timing+=dt
   if(++frames>36){let ms=timing/frames,prev=adaptive;adaptive=clamp(adaptive+(ms>.065?-.18:ms>.032?-.08:ms<.021?.05:0),.62,1);if(prev!==adaptive)resize();frames=0;timing=0}
  }
 }
 return {world,renderer,scene,camera,fx,resize,preview,frame,build,reset(){rot=elevation=0;dist=1;lastPos=flight=null},
  orbit(x,y){rot=wrap(rot+x);elevation=clamp(elevation+y,-.22,1.23)},zoom(z){dist=clamp(dist+z,.68,1.85)},get rot(){return rot},get elevation(){return elevation}}
}
