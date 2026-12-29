// Camera-space handheld induction tool. The muzzle supplies the origin for field
// lines on foot. The truck remains the anchor for a connected recovery cable.
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
export function makeController(camera){
 const handle=new T.Group(),parts=[],muzzle=new T.Vector3(0,.023,-.149)
 const body=new T.MeshStandardMaterial({vertexColors:true,metalness:.56,roughness:.39})
 function part(geo,c,x,y,z,rx=0,ry=0){
  const g=geo.index?geo.toNonIndexed():geo
  g.rotateX(rx);g.rotateY(ry);g.translate(x,y,z)
  const color=new T.Color(c),a=new Float32Array(g.attributes.position.count*3)
  for(let i=0;i<a.length;i+=3)color.toArray(a,i)
  g.setAttribute('color',new T.BufferAttribute(a,3));parts.push(g)
 }
 function block(x,y,z,w,h,d,c){part(new T.BoxGeometry(w,h,d),c,x,y,z)}
 function disc(z,r,h,c){part(new T.CylinderGeometry(r,r,h,20),c,0,.023,z,Math.PI*.5)}
 block(0,-.053,.04,.046,.14,.054,0x15181b)
 block(0,0,.025,.099,.09,.146,0x262e36)
 for(let sign of [-1,1]){
  block(sign*.044,.011,.021,.021,.087,.152,0xd36a25)
  for(let i=0;i<5;i++)block(sign*.055,-.002,i*.015-.027,.003,.021,.007,0x201d1a)
 }
 block(0,.013,.1,.073,.055,.021,0x0f141c)
 disc(-.08,.042,.113,0x24313d);disc(-.052,.053,.012,0xa1a6a1)
 for(let i=0;i<9;i++)disc(-.065-i*.008,.048,.005,0xe18b41)
 disc(-.141,.056,.015,0x8e9293)
 const mesh=new T.Mesh(mergeGeometries(parts),body)
 const glow=new T.MeshBasicMaterial({color:0x49ebff,toneMapped:false})
 const halo=new T.Mesh(new T.TorusGeometry(.053,.004,6,24),glow)
 halo.position.set(0,.023,-.144)
 const lamp=new T.Mesh(new T.BoxGeometry(.057,.027,.003),glow);lamp.position.set(0,.013,.112)
 handle.add(mesh,halo,lamp);camera.add(handle)
 handle.rotation.y=.32;handle.rotation.x=.12;handle.visible=false
 return (visible,active,time)=>{
  handle.visible=visible
  if(!visible)return
  glow.color.setHex(active?0x5fffea:0xffad3c)
  handle.position.set(Math.min(.248,camera.aspect*.162),-.185+.003*Math.sin(time*3),-.37)
  return handle.localToWorld(muzzle.clone())
 }
}
