// Each event uses the normal magnetic controller and Cannon collision world.
// Only the loan equipment, temporary course and scoring rules are event-specific.
import * as T from 'three'
import * as C from '../vendor/cannon.js'
import {variant} from './generate.js'

export const sports=[
 ['Scrap Basketball','Launch the flux ball down through the orange hoop.'],
 ['Magnetic Golf','Guide the ball past the rails and into the green cup.'],
 ['Container Stacking','Use the loan crane to stack two freight containers on the pad.'],
 ['Cargo Challenge','Carry the generator through both gates and deliver it intact.']
]
const pi=Math.PI, white=0xfff4d3, orange=0xff6b21, gold=0xffbf30, green=0x68ffbe,
  steel=0x495159, graphite=0x28343a, blue=0x24576d, scarlet=0xf1472e
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const speed=o=>o.body?.velocity.length()||0
const free=o=>!o.owner&&!o.dead&&!o.recycle
const pin=(x,z,y=0)=>({x,y,z})
const inside=(p,c,w,d)=>Math.abs(p.x-c.x)<w/2&&Math.abs(p.z-c.z)<d/2

export function initSport(s){
  if(s.mode<10||s.mode>13||s.sport)return
  const m=s.mode,p=s.p
  const a=s.sport={solids:[],gates:[],progress:0,shots:0,integrity:100,still:0,active:false}
  // Keep the event lane independent from the career's seeded debris.
  s.blocks=s.blocks.slice()
  for(const o of s.objects)if(o&&!o.dead&&!o.owner&&Math.abs(o.x)<8.7&&o.z<4&&o.z>-36){
    o.temp=true;s.remove(o)
  }
  p.mount=0
  function solid(x,y,z,w,h,d,color,yaw=0){
    a.solids.push({x,y,z,w,h,d,color,yaw})
    const b=new C.Body({mass:0,position:new C.Vec3(x,y,z),shape:new C.Box(new C.Vec3(w/2,h/2,d/2))})
    b.quaternion.setFromAxisAngle(new C.Vec3(0,1,0),yaw)
    s.world.addBody(b)
    if(y-h/2<2.1)s.blocks.push({x,z,w,d,h})
  }
  if(m===10||m===11){
    a.ball=a.item=s.spawn(variant('ball'),0,-8,.60,true)
    a.prev=pin(0,-8,.6)
    p.pitch=m===10?.57:.11
    s.cfg={...s.cfg,pulse:m===10?.68:.48}
    if(m===10){
      a.goal=pin(0,-28,4.55)
      a.radius=2.15
      solid(0,5.985,-30.7,8.4,4.12,.32,blue)
      for(const side of [-1,1])solid(3.52*side,2.1,-30.7,.39,4.2,.39,steel)
      for(let j=0;j<20;j++){
        const angle=j*pi/10
        solid(Math.sin(angle)*a.radius,a.goal.y,a.goal.z+Math.cos(angle)*a.radius,.69,.17,.17,orange,angle)
      }
    }else{
      a.goal=pin(.85,-31)
      a.radius=2.14
      solid(-4.58,.67,-13,6.86,1.34,.6,steel)
      solid(4.58,.67,-21,6.86,1.34,.6,steel)
      solid(.85,.72,-33.54,7,1.44,.7,blue)
      for(const side of [-1,1])solid(side*8,.46,-19,.32,.92,26,steel)
    }
  }else if(m===12){
    a.goal=pin(0,-23)
    a.base=s.spawn(variant('container'),0,-23,1.29,true)
    a.item=s.spawn(variant('container',6),0,-10,1.31,true)
    // Loan the required load rating for this event, leaving bought levels intact.
    s.l=s.l.slice()
    s.l[0]=Math.max(4,s.l[0]);s.l[2]=Math.max(5,s.l[2])
    p.mode=6;p.lift=3.42
  }else{
    a.goal=pin(0,-31)
    a.item=s.spawn(variant('generator'),0,-7,.55,true)
    a.gates=[pin(-1.65,-14),pin(1.65,-22)]
    for(const gate of a.gates){
      for(const side of [-1,1])solid(gate.x+side*4,2.6,gate.z,.43,5.2,.57,steel)
      solid(gate.x,5.35,gate.z,8.44,.4,.59,gold)
    }
    a.item.body.addEventListener('collide',e=>{
      if(s.goal||a.item.dead||s.age<(a.nextHit||0))return
      const v=Math.abs(e.contact.getImpactVelocityAlongNormal())
      if(v>6){
        a.integrity=Math.max(0,a.integrity-Math.round((v-5)*8))
        a.nextHit=s.age+.3
      }
    })
  }
  a.lastZ=a.item.z
}

export function stepSport(s,dt){
  const a=s.sport
  if(!a||s.goal)return
  const o=a.item, m=s.mode
  if(o.dead||o.recycle||a.base?.dead)return s.finish(false,'Event cargo lost')
  if(o.owner){
    if(m===13&&!a.carrying)s.p.active=false
    a.active=true
  }
  a.carrying=!!o.owner
  if(m===10||m===11){
    if(o.shot&&a.previousShot!==o.shot){a.previousShot=o.shot;a.shots++}
    const g=a.goal
    if(m===10){
      // Interpolate the downward plane crossing so a fast ball cannot skip the rim.
      const b=a.prev
      if(free(o)&&b.y>g.y&&o.y<=g.y){
        const t=(b.y-g.y)/(b.y-o.y)
        if(Math.hypot(b.x+(o.x-b.x)*t-g.x,b.z+(o.z-b.z)*t-g.z)<a.radius-o.r+.08)
          return s.finish(true,'Basket scored')
      }
      b.x=o.x;b.y=o.y;b.z=o.z
    }else if(free(o)&&distance(o,g)<a.radius-o.r*.55&&o.y<o.r+.36){
      const count=Math.max(1,a.shots)
      return s.finish(true,'Cup reached · '+count+(count===1?' stroke':' strokes'))
    }
    if(free(o)&&(Math.abs(o.x)>38||o.z< -43||o.z>15)){
      s.remove(o)
      a.ball=a.item=s.spawn(variant('ball'),0,-8,.60,true)
      a.prev=pin(0,-8,.6)
      s.event('note','Out of bounds · New ball on the tee')
    }
  }else if(m===12){
    const b=a.base, low=o.y<b.y?o:b, high=low===o?b:o
    // A crane drop should not immediately pick up the lower container.
    const held=o.owner||b.owner
    if(held)(o.owner?b:o).ignore=s.time+.18
    else if(a.wasHeld)s.p.active=false
    a.wasHeld=!!held
    const upright=k=>Math.abs(1-2*(k.q.x*k.q.x+k.q.z*k.q.z))>.96
    const settled=k=>free(k)&&upright(k)&&speed(k)<.31&&inside(k,a.goal,5.6,8)
    const overlap=Math.abs(b.x-o.x)<1.34&&Math.abs(b.z-o.z)<3
    const stacked=settled(b)&&settled(o)&&overlap&&low.y<1.59&&
      Math.abs(high.y-low.y-(high.def.h+low.def.h)*.49)<.26
    a.still=stacked?a.still+dt:0
    if(a.still>.75){s.rec.towers++;s.finish(true,'Stack secured')}
  }else{
    if(a.integrity<=0)return s.finish(false,'Generator damaged')
    const gate=a.gates[a.progress]
    if(gate&&o.owner&&a.lastZ>gate.z&&o.z<=gate.z&&Math.abs(o.x-gate.x)<3.65&&o.y<4.6){
      a.progress++
      s.event('note','Gate '+a.progress+' clear · '+a.integrity+'% intact')
    }
    a.lastZ=o.z
    const parked=free(o)&&a.progress===2&&inside(o,a.goal,7.6,6.6)&&o.y<1&&speed(o)<.45
    a.still=parked?a.still+dt:0
    if(a.still>.43)s.finish(true,'Generator delivered · '+a.integrity+'% intact')
  }
}
export function sportTarget(s){
  const a=s.sport
  if(!a||s.goal)return s.depot
  if(!a.item.owner&&!a.active)return a.item
  return a.gates[a.progress]||a.goal
}
export function sportMessage(s){
  const a=s.sport
  if(!a||s.goal)return 'Event over · Esc for menu'
  const held=!!a.item.owner
  if(s.mode===10)return held?'Wheel sets angle · T shoots · '+Math.round(s.p.pitch*180/pi)+'°':'F to catch the ball · Shoot down through the rim.'
  if(s.mode===11)return 'Strokes '+a.shots+' · '+(held?'Aim through the rails and launch with T.':'Use F or E to steer the ball into the cup.')
  if(s.mode===12){
    const carrying=held?a.item:a.base.owner?a.base:null
    if(a.still)return 'Hold steady…'
    if(carrying){
      const away=distance(carrying,a.goal)
      return away<1.4?'Aligned · Stop and drop with R.':away.toFixed(1)+' m to pad · Wheel adjusts height · R drops.'
    }
    return 'F to lift one container · Stack both inside the pad.'
  }
  return a.integrity+'% intact · '+(a.progress<2?(held?'Carry through gate '+(a.progress+1)+' of 2.':'F to pick up the generator.'):'Stop at the green pad and drop with R.')
}

export function buildSport(s,tools){
  const a=s.sport
  if(!a)return
  const batches=new Map(), box=new T.BoxGeometry(), rail=new T.CylinderGeometry(.5,.5,1,8)
  const ring=new T.TorusGeometry(1,.022,5,48), V=T.Vector3, temp=new T.Object3D()
  function add(geo,x,y,z,w,h,d,color,bright=false,rotation=null){
    const key=geo.id+':'+bright
    if(!batches.has(key))batches.set(key,{geo,bright,matrices:[],colors:[]})
    const batch=batches.get(key)
    temp.position.set(x,y,z);temp.scale.set(w,h,d)
    if(rotation)temp.quaternion.copy(rotation);else temp.quaternion.identity()
    temp.updateMatrix()
    batch.matrices.push(temp.matrix.clone());batch.colors.push(new T.Color(color))
  }
  const paint=(x,y,z,w,h,d,col,glow=false,yaw=0)=>add(box,x,y,z,w,h,d,col,glow,new T.Quaternion().setFromAxisAngle(new V(0,1,0),yaw))
  const hoop=(x,y,z,r,col)=>add(ring,x,y,z,r,r,r,col,true,new T.Quaternion().setFromAxisAngle(new V(1,0,0),pi/2))
  function rod(from,to,w,col){
    const p=new V(...from),q=new V(...to),c=p.clone().lerp(q,.5)
    add(rail,c.x,c.y,c.z,w,p.distanceTo(q),w,col,false,new T.Quaternion().setFromUnitVectors(new V(0,1,0),q.sub(p).normalize()))
  }
  const g=a.goal
  for(const b of a.solids)paint(b.x,b.y,b.z,b.w,b.h,b.d,b.color,b.color===orange,b.yaw)
  for(const d of [-1,1]){
    paint(7.35*d,.045,-17,.105,.025,33,white)
    for(let z=-4;z>-34;z-=3)paint(6.8*d,.046,z,.24,.026,1.3,gold)
  }
  if(s.mode===10){
    for(const d of [-1,1]){
      paint(d*4.07,5.975,-30.51,.13,3.92,.06,white,true)
      paint(0,5.98+d*1.92,-30.5,8.21,.14,.061,white,true)
      paint(d*1.87,5.63,-30.49,.113,2.04,.06,orange,true)
      paint(0,5.63+d*1.02,-30.48,3.85,.11,.06,orange,true)
      paint(d*3.52,.93,-30.7,.57,1.85,.57,graphite)
      for(let j=0;j<3;j++)paint(d*3.52,.22+j*.55,-30.7,.58,.23,.58,gold)
    }
    paint(0,4.5,-30.35,.94,.24,.62,orange)
    const net=(j,r,y)=>[Math.sin(pi*j/8)*r,y,g.z+Math.cos(pi*j/8)*r]
    for(let j=0;j<16;j++)for(const d of [-1,1])rod(net(j,a.radius,4.51),net(j+d,1.69,3.15),.038,white)
    hoop(0,3.15,g.z,1.69,white);hoop(0,.08,g.z,2.13,orange)
    hoop(0,.09,-8,1.72,white)
  }else if(s.mode===11){
    for(const [x,z] of [[-4.58,-13],[4.58,-21]]){
      paint(x,1.36,z,6.9,.096,.63,gold)
      for(let j=-4;j<=4;j++)paint(x+j*.7,.69,z+.31,.29,.86,.053,j%2?white:orange,true)
    }
    hoop(g.x,.095,g.z,2.12,green);hoop(g.x,.10,g.z,1.66,green)
    rod([g.x,0,-33.53],[g.x,4.6,-33.53],.125,white)
    paint(g.x+.75,4.12,-33.54,1.53,.95,.08,scarlet,true)
    for(let i=0;i<4;i++)paint(g.x-.99+i*.66,.08,-32.48,.36,.041,.3,white)
  }else{
    const stack=s.mode===12,w=stack?5.6:7.6,d=stack?8:6.6,col=stack?gold:green
    paint(g.x,.036,g.z,w,.045,d,graphite)
    for(const dir of [-1,1]){
      paint(g.x+dir*w/2,.075,g.z,.18,.05,d,col,true)
      paint(g.x,.075,g.z+dir*d/2,w,.05,.18,col,true)
      for(let j=0;j<8;j++)paint(g.x+dir*(w/2-.41),.077,g.z-d*.42+j*d*.12,.43,.05,.19,col,true,dir*.52)
    }
    if(stack){
      for(const dir of [-1,1]){
        paint(dir*3.18,2.82,g.z-4.27,.18,5.64,.2,steel)
        for(let j=0;j<11;j++)paint(dir*3.18,.3+j*.5,g.z-4.13,.33,.083,.067,j===10?green:white,true)
      }
    }else for(const [j,gate] of a.gates.entries()){
      for(const dir of [-1,1]){
        for(let k=0;k<4;k++)paint(gate.x+4*dir,.34+k*.61,gate.z,.49,.27,.61,gold)
        paint(gate.x+3.74*dir,3.74,gate.z,.14,2.36,.25,green,true)
      }
      paint(gate.x,5.32,gate.z+.31,1.59,.86,.19,graphite)
      for(let k=0;k<=j;k++)paint(gate.x+(k-j*.5)*.32,5.32,gate.z+.423,.14,.55,.068,white,true)
      paint(gate.x,.06,gate.z,7.4,.04,.15,green,true)
    }
  }
  for(const {geo,bright,matrices,colors} of batches.values()){
    const material=bright?new T.MeshBasicMaterial({toneMapped:false}):new T.MeshStandardMaterial({metalness:.39,roughness:.53})
    const group=new T.InstancedMesh(geo,material,matrices.length)
    group.castShadow=!bright;group.receiveShadow=!bright
    matrices.forEach((m,i)=>{group.setMatrixAt(i,m);group.setColorAt(i,colors[i])})
    tools.add(group)
  }
}
