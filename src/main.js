import {addCollector} from './automation.js'
import * as T from 'three'
import {makeView,shots,cameras} from './view.js'
import {Sandbox,anchors} from './physics.js'
import {useCatalog,populate} from './generate.js'
import {catalog} from './scrap.js'
import {modes} from './modes.js'
import {controls,vehicles,fields,upgrades,regions,clamp,distance,wrap,defaults,openDB,recall,write} from './data.js'
import {$,initUI,refreshHome,menu,hud} from './ui.js'
import {AudioRig} from './sound.js'
const audio=new AudioRig(),params=new URLSearchParams(location.search)
const g={seed:0,mode:0,rig:0,lab:false,shot:0,demo:true,cam:0,pin:null,freeze:false,spawn:0,response:0,settings:{gpu:false,lines:true,damage:1,quality:3,sound:true,keys:{}},sim:null,menu:null}
let prev=performance.now(),timer,time=0,saveTime=0,acc=0,slow=false,photo=false,keys=new Set(),pressed=[],drag=null,bind=null,cache=[],replay=null,dbOK=true
const zero={throttle:0,steer:0,rise:0,brake:true}
const randomSeed=()=>Math.floor(Math.random()*999999)+1
const slot=()=>'world:'+g.seed+':'+(g.mode===1?'creative':'career')
const isEvent=()=>![0,1,6].includes(g.mode)
const note=t=>{$('#toast').hidden=false;$('#toast').textContent=t;clearTimeout(timer);timer=setTimeout(()=>$('#toast').hidden=true,2900)}
function prefs(){if(dbOK)write('prefs',{settings:g.settings,seed:g.seed,mode:g.mode,rig:g.rig}).catch(()=>{dbOK=false;note('Preferences could not be saved')})}
async function save(message){
 if(!g.sim)return
 try{
  let d=g.sim.save()
  if(isEvent()){
   // Event arenas reset on every entry. Keep the career terrain and truck exactly where they were.
   Object.assign(g.career,{records:d.records,credits:d.credits})
   d=g.career
  }
  await write(slot(),d);if(message)note(isEvent()?'Event records and credits saved':'World saved on this device')
 }
 catch{dbOK=false;if(message)note('Storage unavailable · keep this tab open')}
}
function events(name,a,v){
 if(name==='note'){note(a);return}
 if(name==='hit')g.view.fx.impact(a,v)
 if(name==='pulse')g.view.fx.pulse(a)
 if(name==='deposit'){note((v?'Collector · ':'')+'+'+a+' CR recycled · Press U for upgrades');save()}
 if(name==='finish'){note(a+(v?' · +500 CR':''));audio.play('win');save()}
 audio.play(name,v)
}
async function boot(){
 try{await openDB();Object.assign(g,await recall('prefs'))}catch{dbOK=false}
 g.seed=clamp(Number(params.get('seed'))||g.seed||randomSeed(),1,999999999)|0
 if(params.has('lab')){g.lab=true;g.rig=clamp(+params.get('lab')||0,0,5)|0}
 if(params.has('gpu'))g.settings.gpu=params.get('gpu')==='1'
 useCatalog(catalog);g.saved=await recall(slot())||defaults()
 g.view=await makeView(g.seed,g.settings)
 let done
 g.ready=new Promise(r=>done=r)
 const w=new Worker(new URL('./worker.js',import.meta.url),{type:'module'})
 w.onmessage=e=>{g.list=e.data;w.terminate();done()}
 w.onerror=()=>{g.list=populate(g.seed,g.view.world.blocks);w.terminate();done()}
 w.postMessage({seed:g.seed,blocks:g.view.world.blocks,catalog:catalog.map(({w,d,type})=>({w,d,type}))})
 initUI(g);prefs();g.view.preview(g.rig,g.shot,0,0,null,g.lab,g.demo)
 $('#load').hidden=true
 if(!dbOK)note('Storage unavailable · saves disabled for this session')
 requestAnimationFrame(loop)
}
async function start(){
 if(g.starting||g.sim)return
 g.starting=true
 await g.ready
 let d=await recall(slot()).catch(()=>null)||defaults()
 if(isEvent()){
  g.career=d
  d={...defaults(),credits:d.credits,records:structuredClone(d.records),levels:[...d.levels]}
 }
 if(d.rig!==g.rig){d.rig=g.rig;d.mount=[0,0,2,1,4,3][g.rig];d.paint=null}
 if(g.mode===1&&!d.tasks.open){d.cfg.power=0;d.tasks.open=true}

 const s=g.sim=new Sandbox(g.seed,g.view.world,g.list,d,g.mode,events)
 s.damage=[.5,1,1.6][g.settings.damage];s.stats(s.p)
 g.view.reset();g.view.build(s);g.cam=0;g.pin=null;g.aimed=null;g.freeze=false;g.starting=false
 saveTime=0;acc=0;slow=false;cache=[];photo=false;replay=null;keys.clear()
 $('#home').hidden=true;$('#hud').hidden=false;$('#view').style.cursor='crosshair'
 hud(g);audio.play('start');if(g.mode)note(modes[g.mode][1]);prefs()
}
function open(name){
 $('#toast').hidden=true;keys.clear();g.menu=name
 if(name==='records'&&!g.sim)recall(slot()).then(d=>{g.saved=d||defaults();if(g.menu===name)menu(g,name)})
 menu(g,name)
}
function close(){bind=null;g.menu=null;$('#overlay').hidden=true;keys.clear();if(!g.sim)refreshHome(g)}
function redraw(){let y=$('#details').scrollTop;menu(g,g.menu);$('#details').scrollTop=y}
function newRig(n){g.rig=(n+6)%6;g.view.reset();refreshHome(g);prefs()}
function activate(m){
 let s=g.sim,p=s.p
 p.mode=m;p.active=true;if(m!==6)s.focus=null
 if(m===7)s.launch(p)
 audio.play('mode');note(fields[m][0]+' · '+fields[m][3])
}
function full(){
 if(document.fullscreenElement)document.exitFullscreen()
 else document.documentElement.requestFullscreen?.().catch(()=>note('Fullscreen unavailable here'))
}
function buy(cost,apply){
 let s=g.sim
 if(s.creative)cost=0
 if(s.data.credits<cost){note('Need '+Math.ceil(cost-s.data.credits)+' more credits');return}
 s.data.credits-=cost;apply();audio.play('upgrade');s.stats(s.p);save();redraw()
}
function changeWorld(n){
 let url=new URL(location.href);url.search='?seed='+n;location.assign(url)
}
async function command(name){
 const [cmd,id]=name.split('-'),n=Number(id),s=g.sim,p=s?.p,d=s?.data,st=g.settings
 if(st.sound&&!audio.on)audio.enable(true)
 if(cmd!=='key')audio.play('ui')
 switch(cmd){
 case 'home':case 'lab':g.lab=cmd==='lab';g.shot=0;g.view.reset();refreshHome(g);return
 case 'nextRig':case 'prevRig':newRig(g.rig+(cmd==='nextRig'?1:-1));return
 case 'prevMode':case 'nextMode':g.mode=(g.mode+modes.length+(cmd==='nextMode'?1:-1))%modes.length;refreshHome(g);prefs();return
 case 'mode':g.mode=n;close();prefs();return
 case 'shot':g.shot=n;g.view.reset();refreshHome(g);return
 case 'demo':g.demo=!g.demo;refreshHome(g);return
 case 'start':return start()
 case 'close':close();return
 case 'sound':st.sound=!st.sound;audio.enable(st.sound);refreshHome(g);if(g.menu)redraw();prefs();return
 case 'lines':st.lines=!st.lines;if(g.menu)redraw();prefs();return
 case 'full':return full()
 case 'quit':
  await save();g.saved=s.data;g.sim=null;g.view.reset();g.view.world.setFacilities?.([]);g.lab=false;g.shot=0;g.pin=null;g.aimed=null;replay=null;cache=[]
  $('#home').hidden=false;$('#hud').hidden=true;$('#view').style.cursor='grab';$('#toast').hidden=true;close();return
 case 'save':return save(true)
 case 'bind':bind=id;note('Press a new key for '+controls[bind]);return
 case 'garage':if(isEvent())note('Upgrades are available in Collector, Empire and Creative modes');else open('garage');return
 case 'world':case 'help':case 'records':case 'bindings':case 'settings':case 'map':case 'tools':case 'inventory':case 'fields':case 'modes':case 'pause':open(cmd);return
 case 'useSeed':{let v=Number($('#seed').value);if(Number.isInteger(v)&&v>0&&v<1e9)changeWorld(v);else note('Use an integer from 1 to 999999999');return}
 case 'random':return changeWorld(randomSeed())
 case 'copy':
  try{await navigator.clipboard.writeText(location.origin+location.pathname+'?seed='+g.seed);note('Seed link copied')}catch{note('Seed '+g.seed)}
  return
 case 'key':handle(id);return
 case 'field':activate(n);close();return
 case 'select':s.selected=s.objects[n];close();note('Selected '+s.selected.def.name);return
 case 'recover':if(isEvent()){await save();g.sim=null;close();return start()}s.recover();close();return
 case 'pin':g.pin=id==='null'?null:id==='depot'?{...s.depot,name:'Recycler'}:id==='rail'?{...anchors[0],name:'Rail'}:id==='garage'?{x:-55,z:34,name:'Workshop'}:regions[n];close();return
 case 'paint':d.paint=id==='default'?null:id;redraw();return
 case 'buy':{
  let l=s.l[n];if(l<(n>=10?1:5))buy(upgrades[n][2]*(l+1),()=>{s.l[n]++;note(upgrades[n][0]+' upgraded')})
  return}
 case 'auto':if(s.mode===6&&!d.auto)buy(850,()=>{d.auto=true;addCollector(s)});return
 case 'line':buy(600*(1+s.rec.lines),()=>s.rec.lines++);return
 case 'facility':if(!d.facilities.includes(n))buy(1200,()=>{d.facilities.push(n);g.view.world.setFacilities?.(d.facilities)});return
 case 'weight':s.cfg.weightless=!s.cfg.weightless;redraw();return
 case 'freeze':g.freeze=!g.freeze;close();return
 case 'step':g.freeze=true;for(let i=0;i<6;i++)s.step(1/60,zero);close();return
 case 'spawn':{
  let a=s.point,t=a.heading+g.view.rot
  let o=s.spawn(g.spawn,a.x+Math.sin(t)*7,a.z-Math.cos(t)*7,3,false,[undefined,0,.25,1][g.response]);g.aimed=o
  close();note('Spawned '+o.def.name);return}
 case 'remove':{let o=g.aimed||s.selected||s.point.near?.find(v=>!v.dead);if(o){s.remove(o);g.aimed=null;note('Removed '+o.def.name)}close();return}
 }
}
document.addEventListener('click',e=>{
 const button=e.target.closest('button[data-do]')
 if(button)command(button.dataset.do)
 if(e.target===$('#overlay'))close()
})
$('#details').oninput=e=>{
 let k=e.target.dataset.opt
 if(k){
  let s=g.sim,val=Number(e.target.value);s.cfg[k]=val;e.target.nextElementSibling.value=val
  if(k==='mass')for(let o of s.objects){o.mass=o.def.mass*val;if(o.body&&!o.bolted){o.body.mass=o.mass;o.body.updateMassProperties()}}
 }
 if(e.target.id==='paint')g.sim.data.paint=e.target.value
}
$('#details').onchange=async e=>{
 const v=+e.target.value,st=g.settings,s=g.sim
 switch(e.target.id){
 case 'quality':st.quality=v;g.view.resize();break
 case 'engine':st.gpu=!!v;await save();if(dbOK)await write('prefs',{settings:st,rig:g.rig,seed:g.seed,mode:g.mode});{let u=new URL(location.href);u.searchParams.set('gpu',+st.gpu);location.assign(u)}break
 case 'mount':if(!s.creative&&v!==[0,0,2,1,4,3][s.p.rig]&&v>s.l[8]){note('Upgrade Emitters to level '+v);redraw();return}s.data.mount=s.p.mount=v;break
 case 'damage':st.damage=v;if(s)s.damage=[.5,1,1.6][v];break
 case 'model':g.spawn=v;break
 case 'response':g.response=v;break
 }
 prefs()
}
function handle(k){
 const s=g.sim,p=s?.p
 if(g.menu){if(k==='Escape'||k==='Tab'&&g.menu==='fields')close();return}
 if(!s){
  if(k==='Enter')command('start')
  if(k==='ArrowLeft'||k==='ArrowRight')newRig(g.rig+(k==='ArrowLeft'?-1:1))
  if(k==='Escape'&&g.lab)command('home')
  return
 }
 if(replay){replay=null;restorePlayback();return}
 if(photo){if(k==='KeyP'||k==='Escape'){photo=false;$('#hud').hidden=false;g.cam=0;g.view.reset()}return}
 switch(k){
 case 'Escape':open('pause');break
 case 'KeyF':s.focus=null;if(p.mode===7)s.launch(p);else{p.active=!p.active;audio.play('mode')}break
 case 'KeyQ':activate(0);break
 case 'KeyE':activate(1);break
 case 'KeyR':s.release(s.selected||p.held.at(-1));break
 case 'KeyX':s.launch(p,'one');break
 case 'KeyT':s.launch(p);break
 case 'KeyY':s.launch(p,'spread');break
 case 'KeyC':s.selected=p.held[(p.held.indexOf(s.selected)+1)%p.held.length];if(s.selected)note('Selected '+s.selected.def.name);break
 case 'KeyG':s.toggleFoot();g.view.reset();g.cam=0;break
 case 'KeyH':if(s.match)note('Restart this event from the pause menu');else s.recover();break
 case 'KeyN':if(!isEvent())s.recover(true);break
 case 'KeyZ':s.winch();break
 case 'KeyM':open('map');break
 case 'KeyU':command('garage');break
 case 'KeyB':s.creative?open('tools'):note('Physics controls are available in Creative Sandbox');break
 case 'KeyI':open('inventory');break
 case 'KeyV':g.cam=(g.cam+1)%cameras.length;g.view.reset();note(cameras[g.cam]);break
 case 'KeyP':photo=true;$('#hud').hidden=true;g.view.reset();g.cam=5;note('Photo mode · Drag to orbit · Wheel to zoom · P to exit');break
 case 'KeyK':slow=!slow;note(slow?'Slow motion · 0.3×':'Normal speed');break
 case 'KeyL':command('lines');break
 case 'KeyJ':if(cache.length>2){replay={n:0};$('#hud').hidden=true;note('Slow-motion replay · Press any key to return')}break
 case 'KeyO':save(true);break
 case 'Tab':open('fields');break
 }
}
function mapped(code){
 if(code==='ShiftRight')code='ShiftLeft'
 return Object.keys(controls).find(k=>(g.settings.keys[k]||k)===code)||(!g.settings.keys[code]?code:null)
}
addEventListener('keydown',e=>{
 if(e.metaKey||e.altKey||e.ctrlKey&&e.code!=='ControlLeft')return
 if(bind){
  e.preventDefault()
  if(e.code!=='Escape'){
   const k=mapped(e.code),r=g.settings.keys;if(k&&controls[k])r[k]=r[bind]||bind
   r[bind]=e.code;prefs();redraw()
  }
  bind=null;return
 }
 if(e.target.matches('input,select')&&e.code!=='Escape')return
 if(e.code==='Tab'||e.code==='Space'||e.code.startsWith('Arrow'))e.preventDefault()
 if(e.repeat)return
 if(e.code==='Enter'&&e.target.matches('button'))return
 const k=mapped(e.code);keys.add(k);handle(k)
})
addEventListener('keyup',e=>keys.delete(mapped(e.code)))
addEventListener('blur',()=>{keys.clear();drag=null})
addEventListener('pagehide',()=>save())
document.addEventListener('visibilitychange',()=>{if(document.hidden&&g.sim){save();if(!g.menu&&!photo&&!replay)open('pause')}})
const canvas=$('#view')
canvas.oncontextmenu=e=>e.preventDefault()
canvas.onpointerdown=e=>{
 if(e.button===2){if(g.sim)handle('KeyX');return}
 canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,d:0}
}
canvas.onpointermove=e=>{
 if(!drag||!g.view)return
 let dx=e.clientX-drag.x,dy=e.clientY-drag.y
 drag.x=e.clientX;drag.y=e.clientY;drag.d+=Math.abs(dx)+Math.abs(dy)
 if(g.sim?.foot)g.sim.foot.heading+=dx*.006
 g.view.orbit(g.sim?.foot?0:dx*.006,dy*.004)
}
function aim(cx=innerWidth/2,cy=innerHeight*(g.sim?.foot||g.cam===1?.5:.39),click=false){
 let s=g.sim,cam=g.view.camera,best=null,score=1
 if(!s||g.menu)return
 for(let o of s.point.near||[]){
  if(o.dead||o.recycle||!click&&o.owner)continue
  let v=new T.Vector3(o.x,o.y,o.z).project(cam)
  if(v.z>1||v.z<0)continue
  let dist=Math.hypot((1+v.x)*innerWidth*.5-cx,(1-v.y)*innerHeight*.5-cy)
  let quality=dist/Math.max(34,o.r*innerHeight/Math.max(1,distance(s.point,o)))
  if(quality<score){best=o;score=quality}
 }
 if(click&&best){
  if(best.owner===s.p)s.selected=best
  else{
   const p=s.p,a=s.point,angle=Math.atan2(best.x-a.x,a.z-best.z)
   if(s.foot)a.heading=angle;else g.view.orbit(wrap(angle-p.heading-g.view.rot),0)
   s.focus=best;activate(6)
  }
  note(best.def.name+' · '+best.mass+' kg · '+best.def.material)
 }
 g.aimed=best
}
canvas.onpointerup=e=>{if(drag&&drag.d<6)aim(e.clientX,e.clientY,true);drag=null}
canvas.onwheel=e=>{
 let n=Math.sign(e.deltaY),s=g.sim
 if(!s||photo)g.view.zoom(n*.09)
 else if(s.p.mode===6||s.p.mode===4||s.foot)s.p.lift=clamp(s.p.lift-n*.4,.15,12)
 else{s.guide=s.time+3;s.p.pitch=clamp(s.p.pitch-n*.1,-.2,1.4);note('Launch angle '+Math.round(s.p.pitch*57.3)+'°')}
}
$('#touch').onpointerdown=e=>{const k=e.target.dataset.press;if(k){e.target.setPointerCapture(e.pointerId);keys.add(k);handle(k)}}
$('#touch').onpointerup=$('#touch').onpointercancel=e=>keys.delete(e.target.dataset.press)
function input(dt){
 const gamepad=navigator.getGamepads?.()[0],axis=i=>Math.abs(gamepad?.axes[i])>.15?gamepad.axes[i]:0
 const push=i=>gamepad?.buttons[i]?.pressed
 if(gamepad){
  g.view.orbit(axis(2)*dt*2,axis(3)*dt)
  ;['KeyF','KeyT','KeyR','KeyV','prev','next','','','','Escape'].forEach((code,i)=>{
   if(code&&push(i)&&!pressed[i]){
    if(!g.sim&&!g.menu&&i===0){command('start');pressed[i]=true;return}
    if(i===4||i===5){if(!g.menu&&g.sim)activate((g.sim.p.mode+(i===4?9:1))%10)}
    else handle(code)
   }pressed[i]=push(i)
  })
 }
 const k=code=>Number(keys.has(code))
 return {throttle:clamp(k('KeyW')-k('KeyS')-axis(1),-1,1),steer:clamp(k('KeyD')-k('KeyA')+axis(0),-1,1),boost:k('ShiftLeft')||push(7),rise:k('Space')-k('ControlLeft'),brake:k('Space')||push(6)}
}
const snap=a=>({x:a.x,y:a.y,z:a.z,heading:a.heading,speed:a.speed,steer:a.steer,rig:a.rig,aim:a.aim,field:a.field,active:a.active,mode:a.mode,mount:a.mount,held:[],reach:a.reach})
function record(s){
 if(cache.at(-1)?.t>s.time-.075)return
 let units=s.drivers.map(snap)
 cache.push({t:s.time,drivers:units,visible:s.visible.filter(o=>!o.dead&&distance(o,s.p)<38).map(o=>({x:o.x,y:o.y,z:o.z,q:o.q.clone(),variant:o.variant,owner:o.owner===s.p?units[0]:null}))})
 if(cache.length>72)cache.shift()
}
function restorePlayback(){$('#hud').hidden=false;g.view.reset()}
let uiAt=0,lastPreview=0
function loop(now){
 const dt=Math.min(.12,(now-prev)/1000);prev=now;time+=dt
 const s=g.sim,view=g.view,controls=input(dt)
 if(!s){
  if(!g.menu&&time-lastPreview>=1/30){
   view.preview(g.rig,g.lab?g.shot:0,time,Math.min(time-lastPreview,.12),null,g.lab,g.demo)
   lastPreview=time
  }
  audio.update(dt,null)
 }
 else if(replay){
  replay.n+=dt*5
  let frame=cache[Math.floor(replay.n)]
  if(frame){
   const rep={...s,...frame,p:frame.drivers[0],point:frame.drivers[0],foot:null}
   view.frame(rep,frame.t,dt,5,zero,true)
  }else{replay=null;restorePlayback()}
 }else if(g.menu)audio.update(dt,null)
 else{
  s.p.aim=view.rot
  if(!g.freeze&&!photo){
   acc+=dt*s.cfg.time*(slow?.3:1)
   let ticks=0
   while(acc>=1/60&&ticks++<12){s.step(1/60,g.cam===4?zero:controls);acc-=1/60}
   record(s)
  }
  view.frame(s,photo?s.time:time,dt,g.cam,controls,photo||g.freeze)
  if(time>uiAt){$('#dot').style.top=(s.foot||g.cam===1?'50%':'39%');aim();hud(g);uiAt=time+.09}
  audio.update(dt,photo||g.freeze?null:s)
  if(g.pin&&distance(s.point,g.pin)<8){note((g.pin.name||"Marker")+" reached");g.pin=null}
  if(s.time>saveTime+9){saveTime=s.time;save()}
 }
 requestAnimationFrame(loop)
}
boot().catch(err=>{console.error(err);$('#loading').textContent='Could not start · '+err.message})
