// Run from a checkout using Node 22.15+ or 24+. No npm install or browser needed.
// node --test tests/simulation.mjs
import {registerHooks} from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

// Resolve Three exactly like the game's import map.
registerHooks({
  resolve(specifier, context, next){
    if(specifier==='three') return {shortCircuit:true,url:new URL('../vendor/three.module.min.js',import.meta.url).href};
    return next(specifier,context);
  }
});
const {Sandbox,gates}=await import('../src/physics.js');
const {modes}=await import('../src/modes.js');
const {defaults}=await import('../src/data.js');
const {catalog}=await import('../src/scrap.js');
const {populate,useCatalog,variant}=await import('../src/generate.js');
useCatalog(catalog);

const dt=1/60, idle={throttle:0,steer:0,brake:false,boost:false};
function yard(list=[],mode=0,data=defaults(),blocks=[]){
  const events=[];
  const sim=new Sandbox(121,{blocks},list,data,mode,(name,...args)=>events.push([name,...args]));
  sim.events=events;
  return sim;
}
function scrap(...items){
  return items.map(([kind,x,z,index=0,opts],id)=>({
    id,variant:variant(kind,index),x,z,condition:1,rare:1,yaw:0,...opts
  }));
}
function advance(sim,ticks,input={}){
  const keys={...idle,...input};
  for(let n=0;n<ticks;n++)sim.step(dt,keys);
  for(const driver of sim.drivers){
    for(const key of ['x','y','z','speed','heading','heat','energy','load']){
      assert.ok(Number.isFinite(driver[key]),'non-finite '+key);
    }
    assert.ok(driver.energy>=0 && driver.energy<=driver.maxEnergy);
    assert.ok(driver.load>=-.001 && driver.load<=driver.capacity+.001);
  }
  for(const o of sim.active)assert.ok(Number.isFinite(o.x+o.y+o.z+o.q.w),'invalid scrap transform');
}
function engage(sim,mode=0,ticks=120){
  sim.p.mode=mode;sim.p.active=true;
  advance(sim,ticks);
  return sim;
}
const drum=()=>scrap(['barrel',0,-8]);

test('seeded placement and distinct model envelopes',()=>{
  assert.ok(new Set(catalog.map(c=>[c.type,c.w,c.h,c.d].join('/'))).size>=500);
  const list=populate(121,[]);
  assert.deepEqual(list,populate(121,[]));
  assert.notDeepEqual(list,populate(122,[]));
  assert.ok(list.filter(o=>Math.abs(o.x)<120 && Math.abs(o.z)<120).length>300);
});
test('all modes can start, including sports with temporary bodies',()=>{
  for(const [mode,[name]] of modes.entries()){
    const sim=yard([],mode);
    advance(sim,3);
    assert.equal(sim.mode,mode,name);
    if(mode===7)assert.equal(sim.ball.def.type,'ball');
    if(mode===8)assert.equal(sim.pins.length,6);
  }
});
test('driving, reverse, steering, braking and wall contact',()=>{
  const s=yard();
  advance(s,60,{throttle:1});
  assert.ok(s.p.z<-3 && s.p.speed>6);
  advance(s,30,{throttle:1,steer:1});
  assert.ok(s.p.x>0 && s.p.heading>0);
  advance(s,65,{brake:true});
  assert.ok(Math.abs(s.p.speed)<.05);
  advance(s,35,{throttle:-1});
  assert.ok(s.p.speed<0);
  const wall=yard([],0,defaults(),[{x:0,z:-10,w:14,h:5,d:1}]);
  advance(wall,160,{throttle:1});
  assert.ok(wall.p.z>-8 && wall.events.some(([e])=>e==='hit'));
});
test('attraction accelerates over time, respects materials and upgrades',()=>{
  const s=engage(yard(drum()),0,2);
  const [obj]=s.objects;
  assert.ok(obj.z>-8 && obj.z<-7.6 && !obj.owner);
  advance(s,118);
  assert.equal(obj.owner,s.p);
  assert.equal(s.p.load,obj.def.mass);
  const mixed=engage(yard(scrap(['crate',-2,-7],['spool',2,-7],['car',0,-12])));
  assert.equal(mixed.p.held.length,0);
  mixed.l[10]=1;advance(mixed,135);
  assert.deepEqual(mixed.p.held.map(o=>o.def.type),['spool']);
  const improved=defaults();
  improved.levels[0]=improved.levels[2]=2;
  const heavy=engage(yard(scrap(['car',0,-10]),0,improved),0,185);
  assert.equal(heavy.p.held.length,1);
  const light=yard();
  advance(light,50,{throttle:1});advance(heavy,50,{throttle:1});
  assert.ok(heavy.p.speed<light.p.speed && heavy.p.sag>light.p.sag);
});
test('repulsion, beam cone, wide field and rear mount produce different motion',()=>{
  const push=engage(yard(drum()),1,40);
  assert.ok(push.objects[0].z < -9 && !push.objects[0].owner);
  const list=scrap(['barrel',0,-8],['barrel',6,0],['barrel',0,7]);
  const beam=engage(yard(list),2);
  assert.deepEqual(beam.p.held.map(o=>o.id),[0]);
  const wide=engage(yard(list),3);
  assert.equal(wide.p.held.length,3);
  const rear=yard(list);
  rear.p.mount=1;engage(rear);
  assert.equal(rear.objects[2].owner,rear.p);
  assert.ok(!rear.objects[0].owner);
});
test('lift, orbit, shield and controlled placement',()=>{
  const lev=engage(yard(scrap(['barrel',0,-8],['barrel',2,-10])),4);
  assert.equal(lev.p.held.length,1);
  const o=lev.p.held[0];
  assert.ok(o.y>2);
  lev.p.mode=6;lev.p.lift=4;advance(lev,80);
  assert.ok(o.y>3.9);
  lev.p.mode=5;advance(lev,72);
  const pos=[o.x,o.z];advance(lev,80);
  assert.ok(Math.hypot(o.x-pos[0],o.z-pos[1])>2);
  lev.p.mode=8;advance(lev,100);
  assert.ok(Math.hypot(o.x,o.z)>3);
  const drop=engage(yard(drum()),6);
  drop.p.mode=9;advance(drop,145);
  assert.equal(drop.p.held.length,0);assert.ok(drop.objects[0].y<.8);
});
test('selected launch leaves other scrap secured, then pulse clears the rig',()=>{
  const s=engage(yard(scrap(['barrel',-1,-7],['motor',1,-8])));
  assert.equal(s.p.held.length,2);
  const selected=s.selected;
  s.launch(s.p,'one');
  assert.ok(!selected.owner && selected.body.velocity.z< -10);
  assert.equal(s.p.held.length,1);
  s.launch(s.p,'spread');
  advance(s,60);
  assert.equal(s.p.held.length,0);
  assert.ok(s.rec.launch>5 && s.events.some(([e])=>e==='pulse'));
});
test('bolted parts can be torn loose, modified and restored',()=>{
  const list=scrap(['fence',0,-5,0,{bolted:1}]);
  const s=engage(yard(list),2);
  assert.equal(s.broken,1);
  assert.equal(s.p.held.length,1);
  const restored=yard(list,0,structuredClone(s.save()));
  assert.equal(restored.objects[0].bolted,0);
  assert.equal(restored.objects[0].owner,restored.p);
  assert.equal(restored.rec.mass,s.rec.mass);
  restored.recover();
  assert.equal(restored.p.held.length,0);
});
test('drive from spawn to recycling, keep credits and consumed scrap on reload',()=>{
  const list=populate(121,[]);
  const s=engage(yard(list),0,145);
  assert.ok(s.p.held.length>=3);
  const consumed=s.p.held.map(o=>o.id);
  advance(s,342,{throttle:1});
  assert.ok(s.data.credits>0 && s.rec.earned===s.data.credits);
  assert.equal(s.events.filter(([e])=>e==='deposit').length,1);
  const load=yard(list,0,structuredClone(s.save()));
  assert.ok(consumed.every(id=>load.objects[id].dead));
  assert.equal(load.p.held.length,0);
});
test('creative controls affect acceleration, mass, material response and gravity',()=>{
  const data=defaults();
  data.cfg.mass=1.5;data.cfg.gravity=0;data.cfg.speed=2;
  const s=yard([],1,data);
  const o=s.spawn(variant('spool'),2,-7,3);
  advance(s,45);
  assert.ok(Math.abs(o.y-3)<.001);
  assert.equal(o.mass,1.5*o.def.mass);
  engage(s,0,130);
  assert.equal(o.owner,s.p);
  assert.equal(s.p.energy,s.p.maxEnergy);
  s.remove(o);
  assert.ok(!s.active.has(o)&&o.dead&&!s.p.held.length);
  const restored=yard([],1,structuredClone(s.save()));
  assert.ok(restored.objects[o.id].dead);
  advance(s,220,{throttle:1});
  assert.ok(s.p.speed>22);
});
test('field drains stored energy, disengages, and recharges',()=>{
  const s=engage(yard(drum()),3,15*60);
  assert.ok(!s.p.active && s.p.energy<50);
  const before=s.p.energy;
  advance(s,120);assert.ok(s.p.energy>before);
});
test('walking, jumping, re-entry and cable recovery',()=>{
  const s=yard();
  s.toggleFoot();
  advance(s,12,{throttle:1,brake:true});
  assert.ok(s.foot.y>0 && s.foot.z<0);
  advance(s,75);
  s.toggleFoot();assert.ok(!s.foot);
  s.winch();advance(s,90);
  assert.ok(s.p.z<-5);
  s.recover();assert.ok(Math.abs(s.p.z)<1e-6);
});
const raceItems=()=>scrap(['motor',-5,-8],['motor',5,-8]);
test('AI physically acquires cargo and completes all race checkpoints',()=>{
  const s=yard(raceItems(),2);
  advance(s,180);
  assert.ok(s.drivers.slice(1).some(a=>a.energy<100 && a.held.length));
  for(let i=0;i<60&&!s.goal;i++)advance(s,60);
  assert.ok(s.goal);
  assert.ok(s.drivers.slice(1).some(a=>a.gate===gates.length && a.load>=100));
  assert.equal(s.rec.race,0);
});
test('AI derby launches real scrap and damages idle player armor',()=>{
  const s=yard(raceItems(),3);
  for(let i=0;i<35&&s.p.armor===100;i++)advance(s,60);
  assert.ok(s.events.some(([e])=>e==='pulse'));
  assert.ok(s.p.armor<100);
});
test('a sale saved mid-crusher cannot be collected twice',()=>{
  const list=drum();
  const s=engage(yard(list));
  s.deposit(s.p);
  assert.ok(s.processing>0 && s.data.credits>0);
  const loaded=yard(list,0,structuredClone(s.save()));
  assert.ok(loaded.objects[0].dead);
  assert.equal(loaded.data.credits,s.data.credits);
});
test('side mount rejects straight-ahead cargo',()=>{
  const s=yard(scrap(['barrel',0,-8],['barrel',7,0]));
  s.p.mount=3;
  engage(s);
  assert.deepEqual(s.p.held.map(o=>o.id),[1]);
});
test('controlled release drops one selected object and pulse mode launches the rest',()=>{
  const s=engage(yard(scrap(['barrel',0,-8],['barrel',2,-6])));
  assert.equal(s.p.held.length,2);
  const drop=s.selected;
  engage(s,9,160);
  assert.ok(!drop.owner && !s.p.active);
  assert.equal(s.p.held.length,1);
  engage(s,7,5);
  assert.equal(s.p.held.length,0);
  assert.ok(s.events.some(([e])=>e==='pulse'));
});
test('creative pulse does not drain free power',()=>{
  const s=yard([],1);
  for(let i=0;i<24;i++){s.launch(s.p);advance(s,3)}
  assert.equal(s.p.energy,s.p.maxEnergy);
});
test('a physical launch can score a soccer goal exactly once',()=>{
  const s=engage(yard([],7),0,150);
  assert.equal(s.ball.owner,s.p);
  s.launch(s.p);
  advance(s,150);
  assert.ok(s.goal && s.ball.z<-36);
  assert.equal(s.events.filter(([e])=>e==='finish').length,1);
});
for(const mode of [10,11,12,13]){
  test(modes[mode][0]+' can be completed through normal field and drive inputs',()=>{
    const s=yard(populate(121,[]),mode);
    engage(s,s.p.mode,150);
    assert.ok(s.p.held.length);
    if(mode<=11){s.launch(s.p);advance(s,360)}
    else{
      advance(s,mode===12?133:130,{throttle:1});
      advance(s,100,{brake:true});
      s.release(s.selected);
      advance(s,150);
    }
    assert.ok(s.goal);
    assert.equal(s.data.credits,500);
  });
}
test('Industrial Empire assigns a physical second truck and keeps its earnings',()=>{
 const d=defaults();d.auto=true;
 const list=populate(983,[]);
 const sim=yard(list,6,d);
 advance(sim,3600);
 assert.equal(sim.drivers.length,2);
 assert.ok(d.autoRevenue>0);
 const restored=yard(list,6,structuredClone(sim.save()));
 assert.equal(restored.data.autoRevenue,d.autoRevenue);
 assert.equal(restored.drivers[1].held.length,sim.drivers[1].held.length);
});
