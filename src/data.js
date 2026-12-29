export const clamp=(v,l,h)=>Math.min(h,Math.max(l,v))
export const wrap=(a)=>Math.atan2(Math.sin(a),Math.cos(a))
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export const rng=s=>()=>((s=Math.imul(1664525,s)+1013904223>>>0)/4294967296)
export const vehicles=[
 ['Scrap Hound','Front coils','All-purpose salvage pickup',1,1,1],
 ['Iron Bull','Armored front coils','Armored heavy recovery rig',2.4,.74,1.45],
 ['Magnetron','Surround','Electric orbit collector',1.25,1.14,1.1],
 ['Scrap King','Rear collector','Six-wheel bulk carrier',3.4,.68,1.5],
 ['The Collector','Crane','Precision lifting rig',1.65,.86,1.6],
 ['Pulse Runner','Side emitters','Lightweight pulse racer',.72,1.54,.93]]
export const regions=['Scrapyard','Industrial Collapse','Abandoned Metropolis','Harbor Havoc','Desert Salvage','Mountain Railway','Suburban Cleanup','Aircraft Boneyard','Frozen Wasteland','Mega Mine'].map((name,i)=>({name,x:i%5*240,z:-Math.floor(i/5)*240,i}))
export const region=p=>regions[clamp(Math.round(p.x/240),0,4)+(p.z< -120?5:0)]
export const fields=[
 ['Attraction',0x38ebff,8,'Pull steel toward your emitter.'],
 ['Repulsion',0xff653f,12,'Drive loose objects away with a fictional wave.'],
 ['Focused beam',0xadff51,11,'Aim a stronger beam down a narrow cone.'],
 ['Wide field',0x41bbff,14,'Gather loose scrap in every direction.'],
 ['Levitation',0xc783ff,9,'Keep a single target suspended.'],
 ['Orbit',0x3effb0,15,'Spin held scrap around your truck.'],
 ['Precision lift',0xffd65a,6,'Aim at a target. Adjust height with the wheel.'],
 ['Pulse burst',0xff7645,19,'Launch your collection in a single shock wave.'],
 ['Shield',0x868aff,13,'Position cargo around your truck to absorb hits.'],
 ['Controlled release',0xf4f4ec,3,'Lower the selected object gently to the ground.']]
export const modes=[['Scrap Collector','Haul metal to the green scale and upgrade your truck.'],['Creative Sandbox','Free upgrades, custom gravity and unlimited power.'],['Magnetic Racing','Hit each gate in order. Carry 100 kg across the line.'],['Magnetic Derby','Knock out both rivals. Shield with scrap or fire a pulse.'],['Puzzle Expedition','Place 200 kg of metal on the orange pressure plate.'],['Destruction Playground','Rip apart eight bolted panels along the scrapyard lane.'],['Industrial Empire','Buy processing lines with scrap profits.'],['Scrap Soccer','Push the steel ball through the red goal.'],['Magnetic Bowling','Knock five upright drums off their marks.'],['Tower Builder','Stack scrap above the pressure plate. Reach 3 m.']]
export const upgrades=[
 ['Magnetic strength','Pull heavier objects and break stronger joints.',130],
 ['Field range','Reach loose metal farther away.',100],
 ['Capacity','Raise the mass limit of the magnetic rig.',180],
 ['Battery','Store more energy between charges.',120],
 ['Generator','Recover power faster.',140],
 ['Cooling','Dissipate heat faster.',150],
 ['Suspension','Carry heavy loads with less roll and sag.',130],
 ['Motors','Accelerate faster under load.',160],
 ['Emitters','Unlock new mounting positions.',200],
 ['Precision','Improve tracking and damping.',100],
 ['Induction','Fictional force on aluminum and copper.',280],
 ['Recovery drive','Pull along marked overhead rail anchors.',300]]
export const mounts=['Front','Rear','Surround','Sides','Crane','Roof']
export const stats={mass:0,big:0,load:0,earned:0,fast:0,chain:0,launch:0,race:0,derby:0,unique:[],regions:[],towers:0,puzzles:0,lines:0}
export const controls={KeyW:'Accelerate / walk',KeyS:'Reverse / back',KeyA:'Left',KeyD:'Right',Space:'Brake / jump',KeyF:'Field on / off',KeyQ:'Attraction',KeyE:'Repulsion',KeyR:'Drop selection',ShiftLeft:'Boost / sprint',KeyT:'Launch all',KeyX:'Launch selected',KeyC:'Select cargo',KeyG:'Enter / exit',Tab:'Fields',KeyM:'Map',KeyV:'Camera',KeyU:'Garage',KeyB:'Creative tools',KeyZ:'Winch',KeyH:'Recover',KeyL:'Field lines',KeyI:'Inspect',KeyP:'Photo',KeyJ:'Replay',KeyK:'Slow motion',KeyY:'Spread burst',KeyO:'Save',KeyN:'Move to last depot',Escape:'Pause / back'}
export const defaults=()=>({credits:0,levels:upgrades.map(()=>0),paint:null,rig:0,mount:0,records:structuredClone(stats),changes:{},cargo:[],spawns:[],elapsed:0,facilities:[],tasks:{},cfg:{strength:1,range:1,pulse:1,gravity:1,mass:1,impact:1,limit:105,speed:1,time:1,power:1,breakage:1}})
export const options=[['strength','Field strength',.1,6,.1],['range','Reach',.25,3,.05],['pulse','Pulse force',.1,4,.1],['gravity','Gravity',0,3,.05],['mass','Object mass',.1,5,.1],['impact','Bounce',0,2,.1],['limit','Active bodies',24,240,4],['speed','Drive speed',.2,3,.1],['time','Time scale',.1,2,.1],['power','Power use',0,3,.1],['breakage','Breakability',.1,5,.1]]
let db
export async function openDB(){
 db=await new Promise((resolve,reject)=>{const r=indexedDB.open('magnet-mayhem',1)
 r.onupgradeneeded=()=>r.result.createObjectStore('worlds')
 r.onerror=()=>reject(r.error);r.onsuccess=()=>resolve(r.result)})
}
export const recall=k=>new Promise((res,rej)=>{if(!db)return res();let r=db.transaction('worlds').objectStore('worlds').get(k);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})
export const write=(k,data)=>new Promise((res,rej)=>{if(!db)return rej();let t=db.transaction('worlds','readwrite');t.oncomplete=()=>res();t.onabort=()=>rej(t.error);t.objectStore('worlds').put(data,k)})
