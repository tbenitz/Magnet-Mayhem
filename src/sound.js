// Original procedural effects, with a single compressor for dense scrap impacts.
// No context, playback or network requests before the first user gesture.
const unit=x=>Math.max(0,Math.min(1,x||0));
const coils=[
  [91,2.01,5],[69,2.67,14],[159,3.01,2],[81,1.51,3],[133,1.99,1.4],
  [114,1.5,2.8],[187,2.5,1.1],[66,3.87,9],[84,1.33,6],[108,2.01,.7]
];
export class AudioRig {
  constructor(){
    this.on=false;this.last={};this.loops={};this.speed=0;this.clock=0;
  }
  enable(on=true){
    this.on=!!on;
    if(this.on && !this.ctx){
      const Context=globalThis.AudioContext||globalThis.webkitAudioContext;
      if(!Context)return this.on=false;
      try{this.init(new Context({latencyHint:'interactive'}))}
      catch{this.ctx?.close();this.ctx=null;return this.on=false}
    }
    if(!this.ctx)return false;
    clearTimeout(this.sleep);
    if(this.on){
      if(this.ctx.state!=='running')this.ctx.resume().catch(()=>{});
    } else {
      this.sleep=setTimeout(()=>{if(!this.on)this.ctx.suspend().catch(()=>{})},160);
    }
    this.master.gain.setTargetAtTime(this.on?.62:0,this.ctx.currentTime,.021);
    return this.on;
  }
  init(ctx){
    this.ctx=ctx;
    const bus=this.bus=ctx.createDynamicsCompressor(), master=this.master=ctx.createGain();
    bus.threshold.value=-15;bus.knee.value=10;bus.ratio.value=6;bus.attack.value=.004;bus.release.value=.16;
    master.gain.value=0; bus.connect(master); master.connect(ctx.destination);
    this.noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
    const wave=this.noise.getChannelData(0);
    for(let i=0;i<wave.length;i++)wave[i]=Math.random()*2-1;
    const crank=ctx.createPeriodicWave(
      Float32Array.of(0,1,.14,.42,.14,.19,.26,.04,.12,.044,.08),
      Float32Array.of(0,.36,-.23,.07,.17,.12,-.13,.071,.066,.032,.01));
    for(const [name,type] of Object.entries({
      motor:crank,engine:'triangle',alternator:'sine',road:'noise',cooling:'noise',
      coil:'sine',arc:'triangle',hiss:'noise',belt:'noise',roller:'triangle'
    })){
      const voice=this.voice(type,120);voice.source.start();this.loops[name]=voice;
    }
  }
  voice(type,frequency){
    const c=this.ctx,g=c.createGain();
    g.gain.value=0;g.connect(this.bus);
    let src,pitch;
    if(type==='noise'){
      src=c.createBufferSource();src.buffer=this.noise;src.loop=true;
      src.playbackRate.value=.7+Math.random()*.58;
      const f=c.createBiquadFilter();f.type='bandpass';f.Q.value=.84;pitch=f.frequency;
      src.connect(f);f.connect(g);
    }else{
      src=c.createOscillator();
      if(typeof type==='string')src.type=type;
      else src.setPeriodicWave(type);
      pitch=src.frequency;src.connect(g);
    }
    pitch.value=frequency;
    return {source:src,pitch,level:g.gain};
  }
  // Gain and filter ramps keep simulation-rate changes out of the signal.
  level(name,hz,gain,ramp=.068){
    const {pitch,level}=this.loops[name], t=this.ctx.currentTime;
    pitch.setTargetAtTime(hz,t,ramp);level.setTargetAtTime(gain,t,ramp);
  }
  update(dt,sim){
    if(!this.on||!this.ctx)return;
    if(!sim?.p){
      if(!this.idle)for(const v of Object.values(this.loops))v.level.setTargetAtTime(0,this.ctx.currentTime,.057);
      this.idle=true;this.coil=false;this.speed=0;
      return;
    }
    this.idle=false;
    const p=sim.p,speed=Math.abs(p.speed)||0,load=unit(p.ratio),hot=unit((p.heat-41)/55);
    const active=p.active, mode=sim.foot?6:p.mode;
    this.clock+=Math.min(dt,.12);
    const t=this.clock;
    const accel=(speed-this.speed)/Math.max(.01,dt);this.speed=speed;
    const rev=unit(speed/24),strain=unit(accel*.15+.3*load),power=unit(p.field*.76);
    const level=sim.foot?.22:p.disabled>0?.09:1;
    const engine=(37+61*rev+17*strain+1.4*Math.sin(17*t))*(1-.08*load);
    this.level('motor',engine,(.073+.056*rev+.036*strain)*level,.094);
    this.level('engine',engine*2.02,(.037+.026*strain)*level);
    this.level('alternator',163+128*rev+12*load,(.008+.012*load)*level);
    this.level('road',240+695*rev,(.102*rev+.11*unit(Math.abs(p.steer)*rev)) * level);
    this.level('cooling',607+993*hot,.142*hot*level);
    if(accel<-14&&speed>1)this.play('brake',speed);
    const [hz,mult,rate]=coils[mode]||coils[0];
    const pulse=1+.13*Math.sin(t*rate*6.28), energy=active?(.053+.037*power+.016*load)*pulse:load*.024;
    const drive=hz*(1+.26*power+.04*load+.026*hot*Math.sin(t*13));
    this.level('coil',drive,energy,.045);
    this.level('arc',drive*mult,energy*(.30+.14*hot),.046);
    this.level('hiss',932+1100*power,energy*(.39+.41*hot));
    if(active&&!this.coil)this.play('charge',drive);
    this.coil=active;
    if(p.heat>=88||p.energy<=10||p.ratio>.94)this.play('warning');
    const depot=sim.depot;
    const near=depot?unit(1-Math.hypot(p.x-depot.x,p.z-depot.z)/22):0;
    const running=sim.processing>0, motion=(running?.088:.026)*near;
    this.level('belt',380+110*Math.cos(14*t),motion*1.4);
    this.level('roller',64+13*Math.cos(t*16),motion*.69);
    if(running&&near>.1)this.play('crusher',near);
  }
  play(event,magnitude){
    if(!this.on||!this.ctx)return;
    const now=this.ctx.currentTime;
    const gap=({hit:.048,collect:.077,warning:1.21,crusher:.36,brake:.42,charge:.22})[event]||.044;
    if(now-(this.last[event]??-10)<gap)return;
    this.last[event]=now;
    const v=Number.isFinite(magnitude)?magnitude:10;
    const tone=(type,start,end,amplitude,duration,delay=0,attack=.006)=>{
      const {source,pitch,level}=this.voice(type,start),t=now+delay;
      level.setValueAtTime(.0001,t);
      level.linearRampToValueAtTime(Math.max(.0001,amplitude),t+attack);
      level.exponentialRampToValueAtTime(.0001,t+duration);
      pitch.setValueAtTime(start,t);pitch.exponentialRampToValueAtTime(end,t+duration*.83);
      source.start(t);source.stop(t+duration+.01);
    };
    function clang(f,g,d=0){
      tone('noise',3450,850,.38*g,.15,d);
      tone('sine',f*1.01,f,.19*g,.32,d);
      tone('sine',f*2.41,f*2.39,.077*g,.21,d);
      tone('triangle',f*4.61,f*4.6,.037*g,.17,d);
    }
    switch(event){
      case 'ui':tone('sine',714,495,.083,.104);break;
      case 'mode':tone('triangle',432,856,.081,.122);tone('sine',939,939,.038,.15,.062);break;
      case 'start':
        tone('noise',541,126,.24,.61);
        tone('triangle',33,124,.13,.49,.012,.122);
        tone('sine',126,47,.18,.62,.326);break;
      case 'charge':
        tone('sine',Math.max(24,v*.42),Math.max(82,v*2.01),.111,.41,0,.056);
        tone('noise',264,2060,.145,.48,.009,.12);break;
      case 'collect':
        clang(454+Math.random()*220,.42);
        tone('sine',204,397,.095,.21,.03);break;
      case 'hit':case 'break':{
        const impact=.15+.85*unit(v/24);
        clang((169+180*Math.random())*(1.47-.62*impact),impact);
        tone('sine',117,32,impact*.32,.264);
        if(impact>.66||event==='break'){
          tone('noise',1810,478,.21*impact,.327,.04);
          clang(631+Math.random()*140,.31*impact,.113);
        }
        break;
      }
      case 'brake':
        tone('noise',1604,524,.16*unit(v/8),.53);
        tone('sine',1290,677,.029*unit(v/8),.32,.021,.058);break;
      case 'pulse':
        tone('sine',232,29,.39,.65);
        tone('triangle',533,47,.172,.431,.027);
        tone('noise',3224,116,.43,.764,.017,.023);
        tone('sine',781,142,.042,.68,.121);break;
      case 'warning':
        tone('sine',702,702,.07,.196);
        tone('sine',702,702,.06,.196,.212);break;
      case 'crusher':
        clang(140+Math.random()*91,v*.47);
        tone('noise',720,97,v*.321,.372);break;
      case 'deposit':
        for(let j=0;j<4;j++)clang(421-j*61,.452,.126*j);
        tone('sine',96,38,.28,.62,.341);break;
      case 'win':case 'upgrade':
        (event==='win'?[294,370,440,587,880]:[392,588,784]).forEach((n,j)=>{
          tone('triangle',n,n,.104,.51,.092*j);
          tone('sine',n*2.009,n*2,.044,.454,.092*j);
        });break;
    }
  }
}
