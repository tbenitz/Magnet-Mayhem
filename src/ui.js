import {sportMessage} from './sports.js'
import {modes} from './modes.js'
import {fields,controls,mounts,vehicles,options,region,regions,upgrades,distance,clamp} from './data.js'
import {shots,cameras} from './view.js'
import {catalog} from './scrap.js'
import * as T from 'three'
const paths={
 prev:'M15 5l-7 7 7 7',next:'M9 5l7 7-7 7',down:'M6 9l6 6 6-6',close:'M5 5l14 14M5 19L19 5',
 full:'M3 9V3h6M15 3h6v6m0 6v6h-6M9 21H3v-6',
 settings:'M9.8 2h4.4l.6 2.5 2.4 1.4 2.5-.8L22 9l-2 1.8v2.6l2 1.7-2.3 3.9-2.5-.8-2.4 1.4-.6 2.4H9.8l-.6-2.4-2.4-1.4-2.5.8L2 15l2-1.7v-2.6L2 9l2.3-3.9 2.5.8 2.4-1.4z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
 sound:'M3 9h4l5-4v14l-5-4H3z M16 8q4 4 0 8M19 5q7 7 0 14',
 mute:'M3 9h4l5-4v14l-5-4H3z M16 9l6 6m0-6-6 6',
 arrow:'M3 12h18M13 4l8 8-8 8',
 loc:'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0 M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 key:'M2 5h20v14H2z M6 9h.1M10 9h.1M14 9h.1M18 9h.1M6 12h.1M10 12h.1M14 12h.1M18 12h.1M8 15h8',
 scrap:'M3 8l9-5 9 5-9 5zM3 8v9l9 5 9-5V8M12 13v9M7 6l9 5',
 gauge:'M3 17a10 10 0 1 1 18 0H3M12 14l6-7M7 8l1 1',
 field:'M3 4h6v10a3 3 0 1 0 6 0V4h6v10a9 9 0 1 1-18 0zM3 9h6m6 0h6',
 flag:'M5 22V3q4-2 8 0t8 0v10q-4 2-8 0t-8 0',
 plus:'M12 2v20M2 12h20'
}
export const $=q=>document.querySelector(q)
export const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[k]+'"/></svg>'
export const action=(a,title,style='boxbtn')=>'<button data-do="'+a+'" class="'+style+'">'+title+'</button>'
const key=k=>k.replace('Key','').replace('Left','').replace('Escape','Esc')
const heading=t=>'<h3>'+t+'</h3>'
const row=(x,y)=>'<div class="row"><div>'+x+'</div>'+y+'</div>'
const fmt=n=>Math.round(n).toLocaleString('en-US')
const pair=(a,b)=>'<b>'+a+'</b><span>'+b+'</span>'
const grid=html=>'<div class="grid">'+html+'</div>'
const opt=(arr,sel,id)=>'<select id="'+id+'">'+arr.map((v,i)=>'<option value="'+i+'" '+(sel===i?'selected':'')+'>'+v+'</option>').join('')+'</select>'
const tip=t=>'<p>'+t+'</p>'
const hot=n=>' <kbd>'+n+'</kbd> '
const set=(q,h)=>{const e=$(q);if(e._html!==h){e._html=h;e.innerHTML=h}}
export function initUI(g){
 for(let name of ['prevMode','nextMode','prevRig','nextRig','settings','full','close'])for(let b of document.querySelectorAll('[data-do='+name+']'))b.innerHTML=icon(name.startsWith('prev')?'prev':name.startsWith('next')?'next':name)
 $('#arrow').innerHTML=icon('arrow')
 $('#guide').innerHTML=icon('key')+'Controls'
 $('#touch').innerHTML=[['KeyA','←'],['KeyD','→'],['KeyW','Drive'],['KeyS','Rev'],['KeyF','Field'],['KeyT','Pulse'],['Tab','Mode'],['Escape','Ⅱ']].map(([code,t])=>'<button data-press="'+code+'">'+t+'</button>').join('')
 refreshHome(g)
}
export function refreshHome(g){
 const v=vehicles[g.rig],lab=g.lab
 $('#home').classList.toggle('lab',lab)
 $('#title').hidden=$('#chooser').hidden=lab;$('#lab').hidden=!lab
 $('#mainTab').classList.toggle('active',!lab);$('#labTab').classList.toggle('active',lab)
 set('[data-do=sound]',icon(g.settings.sound?'sound':'mute'))
 set('#modeName',modes[g.mode][0]);set('#modemarker',icon(['scrap','field','gauge','flag'][g.mode]||'scrap'))
 set('#rigCount','Vehicle &nbsp; 0'+(g.rig+1)+' / 06');set('#rigName',v[0])
 set('#location',icon('loc')+'Scrapyard '+icon('down'));set('#worldCode','Seed '+g.seed)
 set('#labinfo','Prototype 0'+(g.rig+1)+' / 06 &nbsp; • &nbsp; '+v[1])
 set('#labname',v[0]);set('#specs',v[2]+' &nbsp; / &nbsp; '+fmt(640*v[3])+' kg')
 set('#shots',shots.map((n,i)=>action('shot-'+i,n,i===g.shot?'active':'')).join(''))
 $('[data-do=demo]').classList.toggle('active',g.demo)
}
export function menu(g,name){
 const s=g.sim,p=s?.p,d=s?.data||g.saved,st=g.settings
 const btn=action
 const cfg=s?.cfg
 let title='',html=''
 switch(name){
 case 'pause':
  title='Paused';html=tip(region(s.point).name+' &nbsp; / &nbsp; '+modes[g.mode][0]+' &nbsp; / &nbsp; Seed '+g.seed)+grid(btn('close','Resume','cta')+([0,1,6].includes(s.mode)?btn('garage','Garage & upgrades'):'')+btn('map','Map')+btn('fields','Magnet modes')+btn('inventory','Cargo & inspection')+btn('records','Records')+btn('help','Controls')+btn('settings','Settings')+(s.creative?btn('tools','Sandbox tools'):'')+btn('recover',[0,1,6].includes(s.mode)?'Recover truck':'Restart event')+btn('save','Save now')+btn('quit','Save & return to title'));break
 case 'help':case 'bindings':
  title=name==='bindings'?'Remap controls':'Controls'
  html=tip('Drag to look and aim. Hold Shift with a load to preview the launch arc. Use the wheel to raise a precision target or change launch pitch. Right-click to launch one piece. Click scrap to select it. Hold Shift for extra power.')+
  tip('On foot, aim at small scrap and press F for a handheld lift. Walk to a new position and press Z to set a recovery cable. Use Z under either rail gantry south of the yard with Recovery Drive installed.')+
  tip('Controller support uses the left stick to drive and right stick to aim. A toggles the field, B launches, X drops, Y changes the view, LB and RB switch modes, RT boosts and LT brakes. Start pauses.')+
  (name==='help'?btn('bindings','Remap controls'):tip('Choose a key below and press its replacement. Occupied keys swap places. Escape cancels a pending change.'))+
  grid(Object.entries(controls).map(([code,t])=>row(t,name==='bindings'?btn('bind-'+code,key(st.keys[code]||code),'key'):hot(key(st.keys[code]||code)))).join(''));break
 case 'settings':
  title='Settings'
  html=row('Rendering quality',opt(['Economy','Balanced','High','Adaptive'],st.quality,'quality'))+
  row('Graphics engine · reloads the game',opt(['WebGL 2','WebGPU with fallback'],+st.gpu,'engine'))+
  row('Sound',btn('sound',st.sound?'On':'Off'))+row('Magnetic field lines',btn('lines',st.lines?'On':'Off'))+
  row('Vehicle damage',opt(['Low','Normal','High'],st.damage,'damage'))+
  row('Controls',btn('bindings','Remap keys'))+row('Display',btn('full','Toggle fullscreen'))+heading('Active renderer')+tip(g.view.renderer.backend?.isWebGPUBackend?'WebGPU':'WebGL 2');break
 case 'modes':
  title='Game mode';html=grid(modes.map(([n,t],i)=>btn('mode-'+i,pair(n,t),'boxbtn tile '+(g.mode===i?'chosen':''))).join(''));break
 case 'fields':
  title='Magnetic modes';html=tip('Attraction depends on material, alignment, range and mass. Repulsion is fictional pulse technology. Switching the field off stops collection. Use R to drop one piece.')+
  grid(fields.map(([n,color,w,t],i)=>btn('field-'+i,pair('<span style="color:#'+color.toString(16).padStart(6,'0')+'">●</span> '+n,t),'boxbtn tile '+(p.mode===i?'chosen':''))).join(''));break
 case 'world':
  title='World seed';html=tip('Start in the scrapyard and drive through ten connected districts. Reuse a seed to return to the same layout. Your local save stays with that seed.')+
  row('Seed','<input id="seed" type="number" min="1" max="999999999" value="'+g.seed+'">')+'<div class="flex">'+btn('useSeed','Open world','cta')+btn('random','New seed')+btn('copy','Copy link')+'</div>';break
 case 'map':
  title='World map';html=tip('North is up. Each district spans 240 m. Use WASD to drive across the borders. Choose a district to set a waypoint. Green scales buy scrap.')+
   '<div class="map">'+[5,6,7,8,9,0,1,2,3,4].map(i=>{let a=regions[i];return btn('pin-'+i,'<small>'+(i===region(p).i?'You · ':'')+fmt(distance(p,a))+' m</small>'+a.name,(i===region(p).i?'here ':'')+(s.data.facilities.includes(i)||!i?'chosen':''))}).join('')+'</div>'+
   '<div class="flex">'+btn('pin-depot','Track recycler')+btn('pin-rail','Track rail')+btn('pin-garage','Service workshop')+btn('pin-null','Track objective')+'</div>'+tip('Your position is '+fmt(p.x)+' m east and '+fmt(-p.z)+' m north of the scrapyard. Seed '+s.seed);break
 case 'records':{
  title='Records'
  let r=d.records
  html=tip('Local records for seed '+g.seed+' · '+(g.mode===1?'Creative sandbox':'Career'))+
  grid([['Mass collected',fmt(r.mass)+' kg'],['Heaviest piece',fmt(r.big)+' kg'],['Peak load',fmt(r.load)+' kg'],['Credits earned',fmt(r.earned)],['Quickest delivery',r.fast?r.fast.toFixed(1)+' s':'—'],['Chain impacts',r.chain],['Longest launch',fmt(r.launch)+' m'],['Race wins',r.race],['Derby wins',r.derby],['Models collected',r.unique.length+' / '+catalog.length],['Districts visited',r.regions.length+' / 10'],['Towers built',r.towers],['Puzzles solved',r.puzzles],['Processing lines',r.lines]].map(([n,v])=>row(n,'<b>'+v+'</b>')).join(''));break}
 case 'garage':{
  title='Garage · '+fmt(d.credits)+' CR'
  html=(s.mode===6?row(pair('Automated collector',s.data.auto?('Scrapyard · '+(s.drivers[1]?.job||'Standby')):'Hire a second truck to collect and sell scrap.'),s.data.auto?'<b>'+fmt(s.data.autoRevenue||0)+' CR</b>':btn('auto','850 CR')):'')+tip(vehicles[p.rig][0]+' · '+fmt(p.load)+' / '+fmt(p.capacity)+' kg · market '+s.rate.toFixed(2)+'×')+
  '<div class="flex">'+['#dd6125','#af2522','#eeba23','#1d9294','#c1cdcc','#242833'].map(c=>'<button class="swatch" aria-label="Paint '+c+'" data-do="paint-'+c+'" style="background:'+c+'"></button>').join('')+'<input type="color" aria-label="Custom paint" id="paint" value="'+(d.paint||'#ea7025')+'">'+btn('paint-default','Factory paint')+'</div>'+
  row('Emitter position',opt(mounts,p.mount,'mount'))+heading('Performance')+
  upgrades.map(([n,t,c],i)=>{
   let l=s.l[i],max=i>=10?1:5,cost=s.creative?0:c*(l+1)
   return row(pair(n+' · '+l+'/'+max,t),l>=max?'<small>Max</small>':btn('buy-'+i,cost?fmt(cost)+' CR':'Free'))
  }).join('')+heading('Recycling business')+tip('Each processing line adds 10% to sales. Buy a local recycling station in another district to shorten deliveries.')+
  row('Processing lines · '+s.rec.lines,btn('line',s.creative?'Free':fmt(600*(1+s.rec.lines))+' CR'))+regions.slice(1).map(a=>row(a.name,d.facilities.includes(a.i)?'<small>Owned</small>':btn('facility-'+a.i,s.creative?'Free':'1,200 CR'))).join('')
  break}
 case 'tools':
  title='Creative sandbox';html=tip('Physics pauses while you edit. Resume to run the experiment. Set power use to zero for unlimited energy.')+
  row('Spawn model',opt(catalog.map(v=>v.name+' · '+v.material),g.spawn,'model'))+
  row('Material response',opt(['Model default','Inert','Weak','Full'],g.response,'response'))+
  '<div class="flex">'+btn('spawn','Spawn ahead','cta')+btn('remove','Remove target')+btn('save','Save scene')+btn('freeze',g.freeze?'Resume physics':'Pause physics')+btn('step','Step 0.1 s')+'</div>'+
  row('Load affects handling',btn('weight',cfg.weightless?'Off':'On'))+
  options.map(([k,n,min,max,step])=>'<label class="row">'+n+'<input type="range" data-opt="'+k+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+cfg[k]+'"><output>'+cfg[k]+'</output></label>').join('');break
 case 'inventory':{
  title='Cargo · '+fmt(p.load)+' kg'
  const o=g.aimed||s.selected||s.point.near?.find(x=>!x.dead)
  html=(o?tip(o.def.name+' · '+o.def.material+' · '+fmt(o.mass)+' kg · '+Math.round(o.condition*100)+'% condition · '+Math.round(100*s.susceptibility(o))+'% response · '+fmt(s.worth(o))+' CR'):'')+tip('Select an item to drop or launch it. Use X to fire the selected piece, T for all, or Y to scatter.')+
  (p.held.length?grid(p.held.map(o=>btn('select-'+o.id,pair(o.def.name,fmt(o.mass)+' kg · '+fmt(s.worth(o))+' CR'),'boxbtn tile '+(s.selected===o?'chosen':''))).join('')):tip('No load. Press F near the loose metal at the entrance.'));break}
 }
 $('#cap h2').textContent=title;$('#details').innerHTML=html;$('#details').scrollTop=0;$('#overlay').hidden=false
}
const bar=(n,c='')=>'<meter min="0" max="100" value="'+clamp(n,0,100)+'" class="'+c+'"></meter>'
const spread=(a,b)=>'<div class="spread">'+a+'<div>'+b+'</div></div>'
export function hud(g){
 const s=g.sim,p=s.p,r=region(s.point),m=s.mode
 let message=[p.load?'Deliver your load to the green scale.':'Press F to gather metal, then drive toward the scale.','B opens physics controls and the object catalog.','Gate '+(p.gate+1)+' / 5 · Carry at least 100 kg to finish.','Armor '+fmt(p.armor)+'% · T fires scrap. Cyan cubes replenish armor.',fmt(s.best)+' / 200 kg on the orange plate.',s.broken+' / 8 bolted panels detached. Try Focused beam.','U opens the garage and facility market.','Send the ball between the red posts.',s.best+' / 5 drums displaced.','Stable height '+s.best.toFixed(1)+' / 3 m.'][m]
 if(m>=10)message=sportMessage(s)
 if(m===6&&s.data.auto)message='Collector · '+(s.drivers[1]?.job||'Standby')+' · '+fmt(s.data.autoRevenue||0)+' CR delivered'
 if(Math.abs(p.x+55)<11&&Math.abs(p.z-34)<10)message='Service workshop · Press U to customize your truck'
 if(s.goal)message=s.result+' · Esc for restart or menu'
 if(s.foot)message='G to enter within 6 m · F handheld lift · Z set anchor'
 if(g.cam===4)message='WASD fly · Space up · Ctrl down · V next view'
 if(g.freeze)message='Physics paused · B to resume or step'
 set('#mission','<small>'+r.name+' &nbsp; / &nbsp; '+modes[m][0]+'</small>'+message)
 set('#cash',[0,1,6].includes(m)?'<button data-do="garage"><b>'+fmt(s.data.credits)+' <span>CR</span></b>'+hot('U')+'</button>':'<button data-do="pause"><b>'+(s.finishTime||s.age).toFixed(1)+' s</b>'+hot('Esc')+'</button>')
 set('#telemetry','<small>'+vehicles[p.rig][0]+' · '+(s.foot?'On foot':cameras[g.cam])+'</small>'+spread('<div><strong>'+fmt(Math.abs(p.speed)*3.6)+'</strong> KM/H</div>','<b>'+fmt(p.load)+'</b> / '+fmt(p.capacity)+' KG')+bar(p.ratio*100,p.ratio>.9?'hot':'')+spread('<button data-do="inventory">'+p.held.length+' PIECES</button>',s.selected?.def.name||'NO CARGO'))
 set('#panelRight','<small>'+(p.heat>84?'Coils hot':p.active?'Field active':'Field off')+' · '+fmt(s.foot?9:p.reach)+' M</small>'+spread('<button data-do="fields">'+hot('Tab')+'</button>','<b>'+fields[s.foot?6:p.mode][0]+'</b>')+bar(p.energy/p.maxEnergy*100,'cold')+spread('POWER '+fmt(p.energy/p.maxEnergy*100)+'%','COILS '+fmt(p.heat)+'°C')+bar(p.heat,'hot'))
 const target=g.pin||s.target,cam=g.view.camera
 const dot=new T.Vector3(target.x,4,target.z).project(cam),behind=dot.z>1
 const x=behind?(dot.x>0?5:95):clamp(50+50*dot.x,5,95),y=behind?48:clamp(50-50*dot.y-(m>=7?14:0),16,70)
 const waypoint=$('#waypoint')
 waypoint.style.left=x+'%';waypoint.style.top=y+'%'
 set('#waypoint',icon(x<6?'prev':x>94?'next':'loc')+(target.name||(!g.pin&&[0,1,6].includes(m)?'Recycler':'Target'))+' · '+fmt(distance(s.point,target))+' m')
 const o=g.aimed
 set('#focus',o?o.def.name+' · '+fmt(o.mass)+' kg · '+(s.susceptibility(o)?(o.mass>(s.foot?145:p.capacity)?'Too heavy':o.def.material):'Nonmagnetic'):'')
 const actions=[['KeyF','Field'],['KeyT','Launch'],['KeyR','Drop'],['KeyV','View'],['KeyM','Map'],[s.creative?'KeyB':'KeyG',s.creative?'Tools':s.foot?'Enter':'Exit'],['Escape','Menu']]
 set('#commands',actions.map(([k,v])=>action('key-'+k,hot(key(g.settings.keys[k]||k))+v,'')).join(''))
}
