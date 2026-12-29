// All dimensions in metres. Susceptibility is an arcade coupling coefficient,
// and value is the local market's baseline credits per kilogram.
import * as T from 'three';
import castings from '../models/scrap.js';

const materials = {
  steel:[.94,1.2], iron:[1,.99], stainless:[.46,2.1],
  aluminum:[0,2.8], copper:[0,4], wood:[0,.12], plastic:[0,.22],
  concrete:[0,.08], rebar:[.18,.26], glass:[0,.2],
};
const families = [
 // ID, label, width, height, depth, dry kg, possible primary materials
 ['barrel','Oil drum',.66,.98,.66,19,'steel steel iron stainless'],
 ['pipe','Flanged pipe',.57,.57,2.1,48,'steel iron steel copper'],
 ['beam','I-beam',.37,.49,3.45,132,'steel steel iron'],
 ['wheel','Wheel assembly',.79,.33,.79,24,'steel steel steel aluminum'],
 ['motor','Induction motor',.76,.70,1.17,112,'iron steel iron'],
 ['crate','Packing case',1.1,.91,1,34,'wood wood steel'],
 ['can','Paint can',.28,.34,.28,2.4,'steel steel aluminum'],
 ['bolt','Anchor bolt',.14,.39,.14,3.8,'steel iron stainless'],
 ['tool','Ring spanner',.54,.066,.19,2.1,'steel steel stainless'],
 ['ball','Flux ball',1.14,1.14,1.14,66,'steel steel iron'],
 ['fridge','Refrigerator',.85,1.85,.84,91,'steel stainless steel'],
 ['washer','Washing machine',.79,.91,.77,65,'steel steel stainless'],
 ['dryer','Tumble dryer',.78,.98,.81,53,'steel steel stainless'],
 ['oven','Range oven',.83,.94,.72,77,'steel iron stainless'],
 ['fan','Shop fan',.68,.83,.37,13,'steel steel aluminum'],
 ['cabinet','File cabinet',.62,1.42,.74,51,'steel iron steel'],
 ['chair','Folding chair',.56,1,.56,8,'steel steel aluminum'],
 ['car','Sedan',1.87,1.44,4.44,1115,'steel'],
 ['pickup','Pickup',2.01,1.88,4.94,1635,'steel'],
 ['van','Cargo van',2.10,2.28,5.29,1710,'steel'],
 ['bike','Bicycle',.58,1.1,1.84,14,'steel steel aluminum'],
 ['motorcycle','Scrambler',.87,1.37,2.17,189,'steel iron steel'],
 ['cart','Shopping cart',.65,1.06,1.04,25,'steel steel stainless'],
 ['buggy','Golf cart',1.25,1.74,2.58,372,'steel steel aluminum'],
 ['trailer','Flatbed trailer',2.1,1.06,3.96,417,'steel steel iron'],
 ['forklift','Lift truck',1.34,2.62,3.65,2270,'steel iron'],
 ['generator','Portable generator',1.41,1.05,.94,173,'steel iron'],
 ['tank','Pressure vessel',1.24,1.54,3.33,271,'steel steel stainless'],
 ['container','Freight container',2.44,2.59,6.06,2170,'steel'],
 ['pallet','Bundled stock',1.17,.65,1.27,98,'steel steel copper iron'],
 ['bench','Park bench',1.82,.96,.68,52,'steel iron'],
 ['dumpster','Skip bin',2.24,1.45,1.62,183,'steel iron'],
 ['sign','Traffic sign',.79,2.09,.19,16,'steel steel aluminum'],
 ['fence','Fence section',3.36,1.83,.13,61,'steel iron'],
 ['panel','Roof panel',1.22,.095,2.42,21,'steel steel aluminum'],
 ['shelf','Warehouse rack',2.35,2.46,.87,117,'steel iron'],
 ['railing','Guardrail',3.11,1.1,.20,65,'steel iron'],
 ['radiator','Radiator',1.11,.78,.21,37,'iron steel copper'],
 ['barrier','Road barrier',2.25,.91,.63,982,'concrete rebar concrete'],
 ['bottle','Carboy',.34,.58,.34,4,'glass glass stainless'],
 ['bin','Wheelie bin',.73,1.12,.82,17,'plastic plastic steel'],
 ['spool','Cable spool',1.04,1.1,1.1,192,'copper steel steel'],
];
// Changes to one dimension are independent of the other two. Cylindrical
// sections keep a circular profile. Each series also selects tooling details.
const series = ['M1','S2','L3','XL','A5','B6','C7','T8','R9','D10','K11','E12','F13'];
const sizes = [1,.79,1.08,1.21,.91,1.04,.84,1.15,.88,.98,1.18,.95,1.12];
const round = x => Math.round(x*1000)/1000;
export const catalog = families.flatMap(([type,label,W,H,D,kg,choices],family) =>
  sizes.map((s,i)=>{
    const ms=choices.split(' '), material=ms[i%ms.length];
    let [chi,value]=materials[material];
    if(material==='stainless') chi=.28+.09*(i%7);
    let w=s, h=sizes[(5*i)%13], d=sizes[(7*i)%13];
    if(['barrel','can','bottle','wheel','bolt'].includes(type)) d=w;
    if(['pipe','beam','motor','tank','fan'].includes(type)) h=w;
    if(['car','pickup','van','container','forklift'].includes(type)) {
      w=.69+.31*w; h=.53+.47*h; d=.31+.69*d;
    }
    if(type==='ball') d=h=w;
    if(type==='spool') d=h;
    const mass=kg*Math.pow(w*h*d,.78)*(material==='aluminum'?.69:1);
    return {name:label+' '+series[i],type,material,chi:round(chi),value,mass:round(mass),
      w:round(W*w),h:round(H*h),d:round(D*d),i,family};
  })
);

// The same casting is instanced across every family. This avoids a separate
// draw call per model while preserving recesses, through holes and chamfers.
function casting([v,f]){
  const bytes=s=>Uint8Array.from(atob(s), c=>c.charCodeAt(0));
  const read=new DataView(bytes(v).buffer), xyz=[];
  for(const index of bytes(f)) for(let j=0;j<3;j++) xyz.push(read.getInt16(index*6+j*2,true)/65534);
  const g=new T.BufferGeometry(),uv=[];
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.computeVertexNormals();
  const n=g.attributes.normal.array;
  for(let j=0;j<xyz.length;j+=3){
    const axis=Math.abs(n[j])>.66?0:Math.abs(n[j+1])>.66?1:2;
    uv.push(.5+xyz[j+(axis+1)%3],.5+xyz[j+(axis+2)%3]);
  }
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  return g;
}

// The finish mixes exposed edge wear, chipped oxide and hairline scratches.
// One packed linear texture supplies both roughness and micro-height.
function patina(){
  const side=256, rgb=new Uint8Array(side*side*4), rough=new Uint8Array(rgb.length);
  let state=931;
  const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
  const field=Float32Array.from({length:side*side},rand);
  const sample=(x,y)=>(field[(x&255)+256*(y&255)]);
  function grain(x,y,s){
    x/=s;y/=s;
    const a=x|0,b=y|0,u=x-a,v=y-b;
    return (1-v)*((1-u)*sample(a,b)+u*sample(a+1,b))+v*((1-u)*sample(a,b+1)+u*sample(a+1,b+1));
  }
  for(let y=0;y<side;y++)for(let x=0;x<side;x++){
    const k=4*(y*side+x), edge=Math.min(x,y,255-x,255-y);
    const n=grain(x,y,32)*.32+grain(x,y,8)*.23+grain(x,y,3)*.24+rand()*.21;
    const oxide=Math.min(1,Math.max(0,(.30+.16*Math.exp(-edge/9)-n)*9));
    const base=154+96*n+rand()*20;
    rgb.set([Math.min(255,base+oxide*19),base*(1-oxide*.58),base*(1-oxide*.82),255],k);
    rough.set([n*123+40,Math.min(255,117+114*n+oxide*82),0,255],k);
  }
  for(let s=0;s<125;s++){
    const x=rand()*256,y=rand()*256,dx=rand()*44-22,dy=rand()*20-10;
    for(let i=0;i<20;i++){
      const k=4*((Math.floor(x+dx*i/20)&255)+256*(Math.floor(y+dy*i/20)&255));
      const b=s%3?235:89;
      rgb.set([b,b,b,255],k); rough[k]=48;rough[k+1]=114;
    }
  }
  function map(raw){
    const t=new T.DataTexture(raw,side,side);
    t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.needsUpdate=true;
    return t;
  }
  const bumpMap=map(rough);
  return {map:map(rgb),roughnessMap:bumpMap,bumpMap,bumpScale:.024};
}

const paint=[0xbb4027,0x33789d,0xd09d42,0x526e62,0x96432c,0xc9c8b9,0x3a5d77,0xa24d36,0x7c9287,0x35565b,0xeda32f,0x717779,0x794135];
const steel=0xa7a798,iron=0x51595b,black=0x24282b,rubber=0x232224,glass=0x334956,
  brass=0xbf7843,light=0xf5dfac,red=0xeb3818,gold=0xf5ac27,white=0xe6e1cd,
  wood=0xaf8052,rust=0x8f472d;
const H=Math.PI/2, sides=[-1,1];
function buildModel(spec){
  const {type:t,i,family,material,w,h,d}=spec;
  const out=[], tr=new T.Matrix4(),rot=new T.Quaternion(),euler=new T.Euler(),v=new T.Vector3(),scale=new T.Vector3();
  const solid=paint[(i*5+family*3)%paint.length], c=material==='copper'?brass:material==='aluminum'?0xb3bbc0:material==='stainless'?0xb9bdba:solid;
  const enamel=[white,0xbdd3d2,0xcfcac2,0xddd8ce,0xc5c4ac,0x94b5ac,0x9b5142][i%7];
  const band=paint[(family+i+2)%paint.length], k=2+i%4, u=i/12;
  let lod=0;
  function p(name,x,y,z,sx,sy,sz,col,rx=0,ry=0,rz=0){
    tr.compose(v.set(x,y,z),rot.setFromEuler(euler.set(rx,ry,rz)),scale.set(sx,sy,sz));
    out.push({name,mat:tr.clone(),color:new T.Color(col),lod});
  }
  const box=(...a)=>p('box',...a), body=(...a)=>p('shell',...a),
    cyl=(...a)=>p('cyl',...a),matte=(...a)=>p('matte',...a),
    tire=(...a)=>p('rubber',...a),polish=(...a)=>p('polish',...a),
    pane=(...a)=>p('pane',...a),rim=(...a)=>p('rim',...a),
    web=(...a)=>p('web',...a),bar=(...a)=>p('crossbar',...a);
  const repeat=(n,span,fn)=>{for(let a=0;a<n;a++)fn(span*(a/(n-1)-.5),a)};
  function beam(a,b,thick,col,depth=thick){
    const A=new T.Vector3(...a), B=new T.Vector3(...b), delta=B.clone().sub(A);
    const length=delta.length();
    tr.compose(A.lerp(B,.5),rot.setFromUnitVectors(v.set(0,1,0),delta.normalize()),scale.set(thick,length,depth));
    out.push({name:'box',mat:tr.clone(),color:new T.Color(col),lod});
  }
  function rollers(x,y,z,r,depth,width){
    for(const s of sides) {
      tire(x*s,y,z,r,width,depth,rubber,0,0,H);
      const was=lod;lod=1;
      polish((x+width*.43)*s,y,z,r*.61,width*.22,depth*.61,i%3===1?iron:steel,0,0,H);
      lod=2;
      cyl((x+width*.56)*s,y,z,r*.28,width*.08,depth*.28,black,0,0,H);
      lod=was;
    }
  }
  switch(t){
    case 'barrel': case 'can':{
      const can=t==='can';
      cyl(0,.5,0,.976,.98,.976,c);
      for(const s of sides)cyl(0,.5+s*.481,0,1,.038,1,steel);
      cyl(0,.53,0,.98,.17+u*.13,.98,i%3===0?white:band);
      lod=1;
      for(const s of sides)cyl(0,.51+s*(.17+u*.05),0,1,.039,1,i%3===2?iron:c);
      if(can){
        rim(0,.61,0,.99,.8,.057,steel);
        matte(0,.21,.48,.28,.15,.02,white);
      }else{
        cyl(.23,1,-.21,.131,.06,.131,iron);
        polish(.23,1.04,-.21,.094,.034,.094,steel);
        box(0,.53,.49,.23,.11,.016,black);
        lod=2;
        repeat(3+i%3,.135,x=>box(x,.53,.5,.021,.068,.008,gold,0,0,-.3));
      }
      break;
    }
    case 'pipe':{
      p('tube',0,.5,0,.77,1,.77,c,H);
      for(const s of sides) p('tube',0,.5,s*.46,1,.079,1,material==='copper'?brass:iron,H);
      lod=1;
      for(const s of sides) p('tube',0,.5,s*(.2+u*.19),.86,.035,.86,i%2?c:steel,H);
      lod=2;
      for(const s of sides)for(let j=0;j<6;j++) {
        const a=j*Math.PI/3;
        p('hex',.402*Math.cos(a),.5+.402*Math.sin(a),s*.503,.092,.018,.092,steel,H);
      }
      break;
    }
    case 'beam':{
      for(const s of sides)box(0,.5+.445*s,0,1,.11,1,material==='iron'?iron:rust);
      box(0,.5,0,.12,.9,.998,c);
      lod=1;
      repeat(k,.79,z=>box(0,.5,z,.8,.84,.019,c));
      break;
    }
    case 'wheel':{
      tire(0,.5,0,1,.89,1,rubber);
      for(const s of sides){
        cyl(0,.5+.46*s,0,.65,.084,.65,steel);
        tire(0,.5+.48*s,0,.53,.057,.53,black);
        lod=2;
        for(let a=0;a<k;a++) box(0,.5+.518*s,0,.057,.049,.51,c,0,(Math.PI/k)*a);
        lod=0;
      }
      cyl(0,.5,0,.2,1.1,.2,iron);
      break;
    }
    case 'motor': case 'generator':{
      const gen=t==='generator';
      if(gen){
        for(const a of sides){
          for(const b of sides)box(.475*a,.5,.465*b,.05,1,.07,iron);
          for(const y of [.04,.95]){
            box(0,y,.465*a,1,.07,.07,iron);
            box(.475*a,y,0,.05,.07,.94,iron);
          }
        }
        body(0,.80,0,.86,.24,.85,c);
        body(-.224,.407,0,.34,.53,.7,black);
        box(-.22,.46,.36,.31,.26,.02,steel);
        for(const s of sides) tire(-.22+s*.066,.45,.38,.089,.05,.13,black,H);
      }
      const x=gen?.18:0, r=gen?.46:.86, y=gen?.422:.54;
      box(0,.073,0,.95,.146,.88,iron);
      cyl(x,y,0,r,r*.94,r,c,H);
      if(!gen)body(.12,.91,0,.42,.21,.32,iron);
      cyl(x,y,0,r*.3,1,r*.3,steel,H);
      lod=1;
      repeat(k+3,.72*r,z=>cyl(x,y,z,r*1.079,.034,r*1.079,iron,H));
      lod=2;
      p('flange',x,y,-r*.49,r*.79,.08,r*.79,steel,H);
      break;
    }
    case 'crate': case 'pallet':{
      const crate=t==='crate', color=material==='wood'?wood:c;
      for(const x of [-.4,0,.4])matte(x,.09,0,.13,.18,1,wood);
      matte(0,.2,0,1,.08,1,wood);
      if(crate){
        matte(0,.587,0,.95,.72,.96,color);
        for(const a of sides) {
          for(const b of sides) matte(.46*a,.598,.463*b,.111,.804,.111,color);
          for(const y of [.3,.93])matte(0,y,.496*a,1,.11,.072,color);
          beam([-.405,.34,.49*a],[.405,.88,.49*a],.092,wood,.094);
        }
      }else{
        const count=k+1;
        const rows=Math.max(1,Math.round(.45*count));
        repeat(count,.91-1/count,x=>{
          for(let y=0;y<rows;y++)cyl(x,.24+(y+.5)*.76/rows,0,.9/count,.91,.74/rows,c,H);
        });
        for(const s of sides) box(0,.62,s*(.2+u*.12),.93,.762,.042,black);
      }
      break;
    }
    case 'bolt':{
      p('hex',0,.88,0,1,.24,1,steel);
      cyl(0,.408,0,.49,.816,.49,iron);
      lod=1;
      repeat(k+3,.51,y=>cyl(0,.31+y,0,.58,.034,.58,steel,.07));
      if(i%2)p('hex',0,.44,0,.92,.135,.92,iron);
      break;
    }
    case 'tool':{
      p('wrench',0,.5,0,1,1,1,steel);
      box(0,.54,0,.072+u*.19,.79,.34,i%3?c:iron);
      break;
    }
    case 'ball':{
      p('ball',0,.5,0,1,1,1,i%2?c:steel);
      cyl(0,.50,0,1.046,.072+u*.091,1.046,i%2?steel:gold);
      for(const s of sides)cyl(0,.5+.301*s,0,.874,.034,.874,iron);
      break;
    }
    case 'fridge': case 'cabinet': case 'washer': case 'dryer': case 'oven':{
      const fridge=t==='fridge',cab=t==='cabinet',oven=t==='oven',top=t==='dryer' && i%2;
      const col=cab?c:enamel;
      body(0,.51,-.038,.989,.98,.91,col);
      matte(0,.061,0,.94,.092,.95,iron);
      if(fridge || cab){
        const count=cab?k+1:2;
        matte(0,.51,.42,.98,.965,.054,iron);
        for(let j=0;j<count;j++){
          const ht=cab?1/count:j===0?.62+u*.13:.38-u*.13;
          const y=cab?(j+.5)/count:j===0?ht*.5:1-ht*.5;
          body(0,.034+y*.96,.456,.99,ht*.94,.136,col);
          box(cab?0:.36*(i%2?1:-1),.034+y*.96,.529,cab?.33:.046,cab?.029:.128,.069,iron);
          if(cab) box(0,y*.96+.034+.28/count,.531,.23,.3/count,.01,white);
        }
      } else{
        if(oven){
          pane(0,.46,.44,.903,.57,.077,black);
          pane(0,.46,.49,.75,.41,.027,glass);
          box(0,.722,.51,.87,.058,.08,steel);
          for(const a of sides)for(const b of sides)cyl(a*.239,1,b*.219,.345,.033,.34,iron);
        }else if(top){
          pane(0,.994,0,.83,.029,.61,iron);
          body(0,1.06,-.37,.96,.142,.244,col);
        }else{
          cyl(0,.439,.45,.808,.091,.699,iron,H);
          polish(0,.439,.49,.715,.06,.62,steel,H);
          p('window',0,.439,.528,.598,.033,.52,t==='dryer'?enamel:glass,H);
        }
        box(0,.871,.434,.977,.152,.071,i%2?black:iron);
        lod=1;
        repeat(k,.69,x=>polish(x,.871,.49,.076,.059,.076,steel,H));
      }
      if(!cab){
        lod=1;
        const center=fridge?.52:.55;
        matte(0,center,-.495,.72,fridge?.69:.48,.026,iron);
        box(.29,.134,-.504,.168,.072,.016,white);
        lod=2;
        repeat(fridge?10+k:4+k,fridge?.59:.34,y=>box(0,center+y,-.509,.643,.018,.028,black));
        for(const a of sides) box(.284*a,center,-.524,.033,fridge?.663:.42,.024,fridge?brass:steel);
      }
      break;
    }
    case 'fan':{
      body(0,.04,0,.72,.08,.92,c);
      box(0,.33,-.24,.105,.59,.2,steel);
      rim(0,.59,0,1,.82,.52,iron);
      cyl(0,.59,-.19,.32,.72,.27,c,H);
      for(let j=0;j<k+1;j++){
        const a=j*Math.PI*2/(k+1);
        body(.233*Math.cos(a),.59+.197*Math.sin(a),.13,.398,.146,.22,c,0,.1,a);
      }
      lod=1;
      for(let a=0;a<5;a++)box(0,.59,.305,.012,.83,.032,steel,0,0,a*Math.PI/5);
      break;
    }
    case 'chair':case 'bench':{
      const chair=t==='chair';
      for(const a of sides){
        box(a*.417,.49,-.39,.061,.98,.076,iron);
        box(a*.417,.227,.34,.061,.466,.076,iron);
        box(a*.417,.402,0,.061,.076,.91,iron);
      }
      if(chair){
        body(0,.45,0,1,.084,.89,c);
        body(0,.852,-.41,1,.196+.08*u,.106,c);
      }else{
        repeat(k+2,.8,z=>box(0,.463,z,1,.056,.79/(k+2),c));
        repeat(k,.271,y=>box(0,.825+y,-.39,1,.271/k,.1,c));
      }
      break;
    }
    case 'car': case 'pickup': case 'van':{
      const truck=t==='pickup',van=t==='van';
      const roof=truck?-.08:van?.072:.048, base=van?.48:.63;
      const length=(truck?.38:van?.82:.56)+u*.054;
      body(0,.368,0,.96,.314,1,c);
      body(0,base-.079,0,.92,.16,.949,c);
      matte(0,.235,0,.89,.122,.98,black);
      if(van) body(0,.751,.145,.95,.495,.681,c);
      p('canopy',0,(base+1)/2,roof,.851,1-base,length,glass);
      body(0,.977,roof-.023,.88,.082,.57*length,c);
      if(truck){
        matte(0,.642,.332,.763,.034,.27,black);
        box(0,.671,.469,.861,.077,.04,c);
        for(const s of sides)box(.426*s,.654,.327,.082,.092,.301,c);
      }
      rollers(.435,.226,-.315,.45,.156,.145);
      rollers(.435,.226,.316,.45,.156,.145);
      lod=1;
      for(const s of sides) {
        box(.42*s,(base+1)/2,roof-.024,.047,1-base,.023,c);
        box(0,.31,.49*s,.965,.095,.047,steel);
        box(s*.372,.46,-.498,.181,.098,.024,light);
        box(s*.372,.461,.498,.156,.108,.023,red);
        box(s*.462,.65,roof-.139,.114,.074,.043,iron);
        if(!van) for(const b of sides)beam([s*.407,base,roof+.46*length*b],[s*.418,.97,roof+.28*length*b],.034,c,.021);
      }
      matte(0,.46,-.499,.48,.127,.021,black);
      box(0,.435,.509,.18,.07,.01,white);
      lod=2;
      if(!van){
        for(const s of sides) {
          box(.293*s,.641,-.317,.021,.019,.233,iron);
          box(.419*s,.967,roof-.024,.018,.019,.383,iron);
        }
        if(i%3===1)box(0,.652,-.294,.359,.067,.097,iron);
        if(truck)repeat(6,.63,x=>box(x,.676,.321,.019,.034,.24,iron));
      }
      repeat(k,.086,y=>box(0,.46+y,-.513,.462,.011,.012,steel));
      for(const s of sides) {
        box(s*.469,base-.081,roof+.027,.021,.024,.071,steel);
        box(s*.478,.345,0,.019,.027,.458,iron);
        if(van) box(s*.474,.755,.187,.014,.18,.398,band);
      }
      break;
    }
    case 'bike': case 'motorcycle':{
      const moto=t==='motorcycle';
      for(const s of sides){
        if(moto) tire(0,.27,s*.309,.53,.193,.349,rubber,0,0,H);
        else rim(0,.292,s*.305,.647,.37,.194,black,0,H);
        cyl(0,.284,s*.309,.142,.24,.081,steel,0,0,H);
        lod=1;
        if(!moto)for(let j=0;j<k;j++){
          const y=.302*Math.cos(j*Math.PI/k),z=.171*Math.sin(j*Math.PI/k);
          beam([0,.288+y,s*.306+z],[0,.288-y,s*.306-z],.014,steel);
        }
        lod=0;
      }
      for(const [a,b] of [
        [[0,.285,.31],[0,.265,-.021]],[[0,.28,.31],[0,.761,.094]],
        [[0,.265,-.021],[0,.761,.094]],[[0,.265,-.021],[0,.776,-.207]],
        [[0,.285,-.31],[0,.988,-.159]],[[0,.643,.071],[0,.71+u*.1,-.196]]
      ])beam(a,b,moto?.076:.038,c,moto?.053:.026);
      box(0,.98,-.16,1,.036,.02,steel);
      matte(0,.78,moto?.179:.1,.332,.096,moto?.281:.136,rubber);
      if(moto){
        body(0,.476,0,.42,.34,.21,iron);
        body(0,.718,-.08,.415,.201,.202,c);
        polish(.21,.374,.218,.122,.359,.09,steel,H);
        cyl(0,.805,-.25,.278,.087,.17,light,H);
      }
      break;
    }
    case 'cart':{
      for(const s of sides){
        box(s*.384,.219,0,.051,.047,.793,steel);
        box(s*.454,.573,.35,.05,.83,.045,steel);
        box(s*.45,.707,0,.06,.061,.86,steel);
        repeat(k+2,.784,z=>box(s*.455,.535,z,.031,.358,.023,steel));
        for(const z of [-.409,.409])box(0,.573+s*.125,z,.918,.032,.03,steel);
        rollers(.389,.111,.34*s,.193,.175,.091);
      }
      web(0,.352,0,.93,.821,.047,steel,H);
      repeat(k+3,.741,x=>box(x,.545,-.407,.022,.336,.025,steel));
      box(0,.975,.377,.986,.066,.085,c);
      break;
    }
    case 'buggy': case 'forklift': case 'trailer':{
      const fork=t==='forklift', trl=t==='trailer',center=fork?.174:trl?.095:0;
      body(0,trl?.48:.315,center,1,trl?.133:.17,fork?.619:trl?.801:1,c);
      rollers(.419,trl?.29:.15,center+.212,trl?.58:.295,.19,.193);
      if(!trl||i%2)rollers(.419,trl?.29:.15,center-(trl?.032:.221),trl?.58:.295,.19,.193);
      if(trl){
        for(const s of sides){
          box(.45*s,.757,.094,.082,.384,.798,iron);
          beam([.46*s,.47,-.289],[0,.47,-.519],.067,steel,.065);
        }
        box(0,.768,.456,.91,.409,.074,c);
        break;
      }
      body(0,.973,center,.925,.065,fork?.395:.62,c);
      for(const s of sides){
        for(const b of sides)box(s*.397,.669,center+b*(fork?.177:.264),.04,.638,.029,iron);
        if(fork){
          box(s*.282,.503,-.161,.11,1,.057,iron);
          box(s*.28,.08+u*.39,-.304,.121,.035,.39,steel);
        }
      }
      if(fork){
        body(0,.411,.355,1,.27,.258,gold);
        bar(0,.136+u*.39,-.198,.786,.106,.033,iron);
      }
      matte(0,.523,center+.091,.771,.259,.063,black);
      matte(0,.413,center,.74,.064,.207,black);
      break;
    }
    case 'tank':{
      cyl(0,.576,0,1,.82,.81,c,H);
      for(const s of sides){
        p('ball',0,.576,s*.404,.997,.81,.21,c);
        cyl(0,.576,s*(.21+u*.093),1.037,.036,.84,iron,H);
        box(0,.148,s*.31,.846,.296,.096,iron);
      }
      cyl(0,1,0,.246,.15,.116,steel);
      break;
    }
    case 'container': case 'dumpster':case 'bin':{
      const freight=t==='container', bin=t==='bin';
      const col=bin?0x447569:c;
      if(bin)matte(0,.493,0,.93,.816,.944,col);
      else body(0,.482,0,.964,.925,.968,col);
      const n=freight?15+k:k+1;
      for(const s of sides) {
        for(const b of sides)box(.464*s,.504,.473*b,.074,.98,.057,col);
        if(freight){
          box(0,.501,.492*s,.028,.902,.016,iron);
          for(const x of [-.347,-.141,.141,.347])box(x,.51,s*.5,.024,.884,.014,steel);
        }
        lod=1;
        repeat(n,.855,z=>box(.484*s,.51,z,.032,.837,.428/n,col));
        lod=0;
      }
      box(0,.957,0,1,.086,1,freight?col:black);
      if(bin){
        rollers(.41,.088,.37,.178,.251,.136);
        box(0,.942,-.537,.89,.053,.092,iron);
      }
      if(!freight) box(0,.62,.492,.401,.193,.017,white);
      else {
        for(const s of sides)box(.208,.72,.504*s,.176,.141,.012,white);
        lod=2;
        for(const s of sides)repeat(3,.082,y=>box(.208,.72+y,.517*s,.13,.011,.01,black));
      }
      break;
    }
    case 'sign':{
      box(0,.471,.134,.087,.942,.296,steel);
      if(i%2){
        box(0,.817,0,.947,.341,.197,white);
        box(0,.817,-.104,.887,.301,.054,c);
      }else{
        p('oct',0,.807,0,1,.186,.37,white,H);
        p('oct',0,.807,-.104,.93,.082,.339,red,H);
      }
      box(0,.807,-.185,.546,.07,.065,white);
      break;
    }
    case 'fence': case 'railing':case 'panel':case 'shelf':{
      const panel=t==='panel',shelf=t==='shelf';
      if(panel){
        box(0,.362,0,1,.62,1,c);
        repeat(k+4,.94,x=>box(x,.69,0,.036,.62,1,c));
      }else if(shelf){
        for(const a of sides)for(const b of sides) box(.478*a,.5,.454*b,.035,1,.061,c);
        repeat(k+1,.841,y=>{
          box(0,.5+y,0,1,.042,.96,iron);
          for(const s of sides) box(0,.5+y,.471*s,1,.057,.077,gold);
        });
        for(const a of sides)beam([-.446,.078,.418*a],[.446,.93,.418*a],.024,c,.047);
      }else{
        repeat(t==='fence'?8+k:2+i%2,.946,x=>box(x,.5,0,.034,1,.549,iron));
        for(const y of [.236,.852])box(0,y,.296,1,t==='fence'?.044:.103,.406,c);
        if(t==='fence' && i%2===0)beam([-.467,.185,-.371],[.467,.879,-.371],.026,steel,.241);
      }
      break;
    }
    case 'radiator':{
      for(const y of [.123,.877])box(0,y,0,1,.153,.557,iron);
      repeat(k+5,.883,x=>body(x,.5,0,.841/(k+5),1,1,c));
      break;
    }
    case 'barrier':{
      const grey=0xb9afa2;
      matte(0,.231,0,1,.46,1,grey);
      matte(0,.681,0,.986,.636,.566,grey);
      if(material==='rebar')for(const s of sides)cyl(s*.278,1,0,.023,.148,.07,iron);
      for(const s of sides)repeat(k+2,.779,x=>box(x,.724,.298*s,.294/(k+2),.264,.042,i%2?gold:red,0,0,-.21));
      break;
    }
    case 'bottle':{
      const tint=material==='glass'?0x527963:steel;
      p('window',0,.329,0,1,.655,1,tint);
      p('ball',0,.641,0,1,.381,1,tint);
      p('window',0,.855,0,.251+.141*u,.241,.251+.141*u,tint);
      cyl(0,.976,0,.406,.045,.406,c);
      break;
    }
    case 'spool':{
      for(const s of sides)cyl(s*.452,.5,0,1,.096,1,wood,0,0,H);
      cyl(0,.5,0,.728,.85,.728,c,0,0,H);
      cyl(0,.5,0,.178,1.022,.178,iron,0,0,H);
      lod=1;
      repeat(k+6,.751,x=>cyl(x,.5,0,.756,.055,.756,c,0,0,H));
      break;
    }
  }
  // Fit assembly bounds to the collision envelope even when accessories change.
  const bb=new T.Box3(), point=new T.Vector3();
  for(const part of out) {
    const e=part.mat.elements;
    const rx=(Math.abs(e[0])+Math.abs(e[4])+Math.abs(e[8]))*.5;
    const ry=(Math.abs(e[1])+Math.abs(e[5])+Math.abs(e[9]))*.5;
    const rz=(Math.abs(e[2])+Math.abs(e[6])+Math.abs(e[10]))*.5;
    bb.expandByPoint(point.set(e[12]-rx,e[13]-ry,e[14]-rz));
    bb.expandByPoint(point.set(e[12]+rx,e[13]+ry,e[14]+rz));
  }
  const center=bb.getCenter(v), ext=bb.getSize(scale);
  tr.makeScale(w/ext.x,h/ext.y,d/ext.z).multiply(new T.Matrix4().makeTranslation(-center.x,-center.y,-center.z));
  for(const part of out)part.mat.premultiply(tr);
  return out;
}

export function makeScrap(scene){
  const finish=patina();
  const metal=new T.MeshStandardMaterial({...finish,metalness:.62,roughness:.73});
  const dull=new T.MeshStandardMaterial({map:finish.map,metalness:.06,roughness:.86});
  const bright=new T.MeshStandardMaterial({metalness:.84,roughness:.28});
  const dark=new T.MeshStandardMaterial({metalness:.52,roughness:.17});
  const tube=new T.LatheGeometry([
    [.5,-.5],[.5,.5],[.314,.5],[.314,-.5],[.5,-.5]
  ].map(([x,y])=>new T.Vector2(x,y)),16);
  const shapes={
    box:new T.BoxGeometry(),matte:new T.BoxGeometry(),pane:new T.BoxGeometry(),
    cyl:new T.CylinderGeometry(.5,.5,1,12),rubber:new T.CylinderGeometry(.5,.5,1,14),
    polish:new T.CylinderGeometry(.5,.5,1,12),window:new T.CylinderGeometry(.5,.5,1,14),
    hex:new T.CylinderGeometry(.5,.5,1,6),oct:new T.CylinderGeometry(.5,.5,1,8),
    rim:new T.TorusGeometry(.459,.041,5,16).scale(1,1,1/.082),
    ball:new T.SphereGeometry(.5,16,10),tube,
  };
  for(const [name,data] of Object.entries(castings))shapes[name]=casting(data);
  const coatings={matte:dull,rubber:dull,pane:dark,canopy:dark,window:dark,polish:bright};
  const models=[],matrix=new T.Matrix4(),world=new T.Matrix4(),position=new T.Vector3(),unit=new T.Vector3(1,1,1);
  const batches={};
  for(const name of Object.keys(shapes))batches[name]={name,count:0,mesh:null};
  const list=Object.values(batches),levels=[];
  const frustum=new T.Frustum(),sphere=new T.Sphere();
  function sync(objects,x,z,camera){
    // One object can contribute to several shared material batches. Cull the
    // whole assembly before writing instance buffers. Keep a margin for shadows.
    const cull=!!camera?.isCamera;
    if(cull){
      camera.updateWorldMatrix(true,false);
      frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),camera.coordinateSystem);
    }
    for(const b of list)b.count=0;
    for(let j=0;j<objects.length;j++){
      const a=objects[j];
      const r2=(a.x-x)**2+(a.z-z)**2;
      if(cull&&r2>144){
        sphere.center.set(a.x,a.y,a.z);
        sphere.radius=(a.r||4)*1.74+4;
        if(!frustum.intersectsSphere(sphere)){levels[j]=-1;continue}
      }
      const model=models[a.variant]??=buildModel(catalog[a.variant]);
      const quality=levels[j]=r2>2304?0:r2>529?1:2;
      for(const part of model) if(part.lod<=quality)batches[part.name].count++;
    }
    for(const b of list){
      if(!b.count){if(b.mesh)b.mesh.visible=false;continue;}
      if(!b.mesh||b.count>b.mesh.instanceMatrix.count){
        if(b.mesh){scene.remove(b.mesh);b.mesh.dispose();}
        const mesh=b.mesh=new T.InstancedMesh(shapes[b.name],coatings[b.name]||metal,Math.max(128,2**Math.ceil(Math.log2(b.count))));
        mesh.name='Salvage • '+b.name;
        mesh.frustumCulled=false;
        mesh.receiveShadow=true; mesh.castShadow=true;
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
        mesh.setColorAt(0,new T.Color());
        mesh.instanceColor.setUsage(T.DynamicDrawUsage);
        scene.add(mesh);
      }
      b.mesh.visible=true;b.mesh.count=0;
    }
    for(let j=0;j<objects.length;j++){
      if(levels[j]<0)continue;
      const a=objects[j],model=models[a.variant];
      const wear=1-(a.condition??1);
      world.compose(position.set(a.x,a.y,a.z),a.q,unit);
      for(const part of model){
        if(part.lod>levels[j])continue;
        const m=batches[part.name].mesh, index=m.count++;
        m.setMatrixAt(index,matrix.multiplyMatrices(world,part.mat));
        // Market condition varies the depth and hue of weathering.
        const {r,g,b}=part.color,col=m.instanceColor.array;
        col[index*3]=r*(1-.21*wear);
        col[index*3+1]=g*(1-.68*wear);
        col[index*3+2]=b*(1-.77*wear);
      }
    }
    for(const b of list)if(b.count){
      const m=b.mesh;
      for(const a of [m.instanceMatrix,m.instanceColor]){
        a.clearUpdateRanges();a.addUpdateRange(0,a.itemSize*m.count);a.needsUpdate=true;
      }
    }
  }
  function dispose(){
    for(const b of list) if(b.mesh){scene.remove(b.mesh);b.mesh.dispose();}
    for(const item of [...Object.values(shapes),metal,dull,bright,dark,finish.map,finish.bumpMap])item.dispose();
  }
  return {sync,dispose};
}
