// Body panels and undercarriage use metres, -Z forward. Each rigid subassembly
// batches its fittings by finish so adding bolts does not add draw calls.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

const PI=Math.PI, H=PI/2, both=[-1,1];
const colors=[0xfa731f,0xb83024,0xe2e8e5,0xeab027,0x1e9a92,0xd6f53a];
const labels=['SCRAP HOUND','IRON BULL','MAGNETRON','SCRAP KING','THE COLLECTOR','PULSE RUNNER'];
const textures=new Map();
function texture(id,w,h,draw){
  if(!textures.has(id)){
    const c=document.createElement('canvas'); c.width=w;c.height=h;
    draw(c.getContext('2d'),w,h);
    const t=new T.CanvasTexture(c);
    t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
    textures.set(id,t);
  }
  return textures.get(id);
}
function patina(painted=false){
  return texture(painted?'paint':'wear',512,512,(g,w,h)=>{
    let seed=42;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const data=g.createImageData(w,h);
    for(let i=0;i<data.data.length;i+=4){
      const v=226+36*random()-random()**12*108;
      data.data[i]=data.data[i+1]=data.data[i+2]=v;data.data[i+3]=255;
    }
    g.putImageData(data,0,0);
    for(let j=0;j<200;j++){
      const x=random()*w,y=random()*h,r=9+random()*64;
      const d=g.createRadialGradient(x,y,0,x,y,r);
      d.addColorStop(0,j%3?'#472c1421':'#ffffffcc');d.addColorStop(1,'#44302000');
      g.fillStyle=d;g.fillRect(x-r,y-r,r*2,r*2);
    }
    for(let n=0;n<1090;n++){
      const x=random()*w,y=random()*h;
      g.strokeStyle=n%3?'#3b210e88':'#ffffffc0';
      g.lineWidth=0.5+random()*1.7;
      g.beginPath();g.moveTo(x,y);g.lineTo(x+random()**5*53,y+random()*9-4);g.stroke();
    }
    if(!painted)return;
    // Streaks under chipped top edges and wiped areas near the footboards.
    for(let j=0;j<185;j++){
      const x=random()*w,y=random()*12;
      g.fillStyle='#552d1250';g.fillRect(x,y,1+random()**4*4,6+random()**4*175);
    }
    for(let j=0;j<520;j++){
      const x=random()*w,y=(j%4?512:0)+(j%4?-1:1)*random()**2*111;
      for(let n=0;n<17;n++){
        const dx=x+random()*26,dy=y+random()*14;
        g.fillStyle=n%4?'#51210c69':'#120f0b86';g.fillRect(dx,dy,random()*5,random()*4);
      }
    }
  });
}
function instrument(index){
  return texture('dash'+index,512,168,(g,w,h)=>{
    g.fillStyle='#081319';g.fillRect(0,0,w,h);
    g.textAlign='center';g.fillStyle='#9af8ff';g.font='bold 25px monospace';g.fillText('MM / 0'+(index+1),256,53);
    for(let i=0;i<9;i++){
      g.fillStyle=i<7?'#3bcde6':'#34434d';
      g.fillRect(184+i*16,72,11,22);
    }
    g.fillStyle='#f8cb68';g.font='bold 17px monospace';g.fillText('COIL ARRAY',256,129);
    [85,427].forEach((x,i)=>{
      g.save();g.translate(x,86);g.rotate(-2.4);
      for(let j=0;j<=24;j++){
        g.fillStyle=j<19?'#d2f1fa':'#ff6842';
        g.fillRect(-1,-70,3,j%4?7:14);g.rotate(.2);
      }
      g.rotate(i?-1.4:-3.5);g.fillStyle='#ff5435';g.fillRect(-2,-54,4,64);g.restore();
      g.fillStyle='#ffe5b8';g.font='bold 15px monospace';g.fillText(i?'VOLT':'RPM',x,126);
    });
  });
}
function decal(index){
  return texture('unit'+index,512,200,(g,w,h)=>{
    g.fillStyle='#182024';g.fillRect(0,0,w,h);
    g.strokeStyle='#b4a68a';g.lineWidth=4;g.strokeRect(8,8,496,184);
    g.fillStyle='#fff2d4';g.font='italic 900 149px sans-serif';g.fillText('0'+(index+1),19,153);
    g.fillStyle='#ffc042';g.font='900 44px sans-serif';g.fillText(labels[index],213,95,269);
    g.font='bold 27px monospace';g.fillStyle='#c8d3cf';g.fillText('HV  /  1,200 V',215,144);
  });
}
function hazard(){
  return texture('stripes',512,64,(g,w,h)=>{
    g.fillStyle='#1c2023';g.fillRect(0,0,w,h);g.fillStyle='#ffb92f';
    g.transform(1,0,-0.7,1,0,0);for(let i=0;i<10;i++)g.fillRect(i*64,0,33,h);
  });
}
let rotor;
function getRotor(){
  return rotor??=new GLTFLoader().loadAsync(new URL('../models/vehicle/rotor.glb',import.meta.url).href)
    .then(({scene})=>scene.getObjectByName('rotor').geometry)
    .catch(error=>{console.warn('Rotor detail unavailable',error);return null});
}

export function makeVehicle(index=0,paint=null){
  const bull=index===1, ev=index===2, king=index===3, crane=index===4, race=index===5;
  const root=new T.Group(); root.name=labels[index];
  const radius=bull?.756:king?.633:race?.438:ev?.515:.592;
  const front=king?-1.86:race?-1.59:-1.67;
  const back=king?2.05:race?1.59:1.68;
  const sides=bull?1.22:race?1.09:1.075;
  const axles=king?[front,.62,back]:[front,back], long=king?2.79:2.46;
  const sill=race?.66:bull?1.135:ev?.83:.967;
  const tint=new T.Color(paint??colors[index]);
  const steel=0x475158, black=0x161d23, shadow=0x090e13, edge=0x9ca6a3, alloy=0xcbd2cc;
  const bronze=0xb56d36, copper=0xe48c4e, rubber=0x272929, caution=0xf89b18;
  const wear=patina(),chips=patina(true);
  for(const t of [wear,chips])t.wrapS=t.wrapT=T.RepeatWrapping;
  const metal=new T.MeshStandardMaterial({vertexColors:true,metalness:.58,roughness:.4,map:wear,bumpMap:wear,bumpScale:.0038});
  const matte=new T.MeshStandardMaterial({vertexColors:true,metalness:.16,roughness:.76,map:wear});
  const enamel=new T.MeshStandardMaterial({vertexColors:true,metalness:.31,roughness:.35,map:chips,bumpMap:chips,bumpScale:.0028});
  const glass=new T.MeshStandardMaterial({vertexColors:true,color:0x335472,metalness:.45,roughness:.13,transparent:true,opacity:.42,side:T.FrontSide,depthWrite:false});
  const lamp=(color,emissiveIntensity=1)=>new T.MeshStandardMaterial({vertexColors:true,color,emissive:color,emissiveIntensity});
  const glow=new T.MeshBasicMaterial({color:0x00dafa,vertexColors:true,toneMapped:false});
  const amber=lamp(0xff690a,1.6), red=lamp(0xff2312,.65),led=lamp(0xfff5da,2.1);
  const label=new T.MeshStandardMaterial({map:decal(index),roughness:.45,vertexColors:true});
  const cautionTape=new T.MeshStandardMaterial({map:hazard(),roughness:.49,vertexColors:true});
  const screen=new T.MeshBasicMaterial({map:instrument(index),vertexColors:true});
  const bins=new Map(), wheels=[],rotors=[];
  let joint=root;
  function mount(x,y,z,parent=root,rx=0,ry=0,rz=0){
    const g=new T.Group();g.position.set(x,y,z);g.rotation.set(rx,ry,rz);parent.add(g);return g;
  }
  const matrix=new T.Matrix4(),p=new T.Vector3(),q=new T.Quaternion(),one=new T.Vector3(1,1,1),r=new T.Euler();
  function part(geometry,color,x,y,z,rx=0,ry=0,rz=0,finish=metal){
    const g=geometry.index?geometry.toNonIndexed():geometry;
    g.applyMatrix4(matrix.compose(p.set(x,y,z),q.setFromEuler(r.set(rx,ry,rz)),one));
    const n=g.attributes.position.count;
    if(!g.attributes.uv)g.setAttribute('uv',new T.BufferAttribute(new Float32Array(n*2),2));
    const rgb=new T.Color(color), v=new Float32Array(n*3);
    for(let j=0;j<n;j++){
      const i=j*3;
      const nx=Math.abs(g.attributes.normal.getX(j));
      const edge=finish===enamel&&nx>.15&&nx<.95?.117:0;
      const shade=joint===root&&finish===enamel?.59+.41*Math.min(1,Math.max(0,(g.attributes.position.getY(j)-sill+.12)*1.85)):1;
      v[i]=rgb.r*shade+edge;v[i+1]=rgb.g*shade+edge*.89;v[i+2]=rgb.b*shade+edge*.72;
    }
    g.setAttribute('color',new T.BufferAttribute(v,3));
    if(!bins.has(joint))bins.set(joint,new Map());
    const batch=bins.get(joint);
    if(!batch.has(finish))batch.set(finish,[]);
    batch.get(finish).push(g);
  }
  function box(c,x,y,z,w,h,d,mat,rx=0,ry=0,rz=0){
    part(new T.BoxGeometry(w,h,d),c,x,y,z,rx,ry,rz,mat);
  }
  function disc(c,x,y,z,rad,length,axis='y',mat,n=16,tip=rad){
    part(new T.CylinderGeometry(tip,rad,length,n),c,x,y,z,axis==='z'?H:0,0,axis==='x'?-H:0,mat);
  }
  function ring(c,x,y,z,rad,tube,axis='z',mat,n=24){
    part(new T.TorusGeometry(rad,tube,6,n),c,x,y,z,axis==='y'?H:0,axis==='x'?H:0,0,mat);
  }
  function rod(c,a,b,rad,mat,n=8){
    const v=new T.Vector3(...a),d=new T.Vector3(...b).sub(v);
    const geo=new T.CylinderGeometry(rad,rad,d.length(),n);
    geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.clone().normalize()));
    part(geo,c,...v.addScaledVector(d,.5).toArray(),0,0,0,mat);
  }
  function hose(c,pts,rad,mat=matte){
    const curve=new T.CatmullRomCurve3(pts.map(a=>new T.Vector3(...a)));
    part(new T.TubeGeometry(curve,pts.length*3,rad,6),c,0,0,0,0,0,0,mat);
  }
  // Cross-section in the longitudinal plane. Chamfers catch paint highlights.
  function panel(c,x,width,outline,mat=enamel,bevel=.022){
    const s=new T.Shape(outline.map(([z,y])=>new T.Vector2(z,y)));
    const g=new T.ExtrudeGeometry(s,{depth:width,bevelEnabled:!!bevel,bevelThickness:bevel,bevelSize:bevel,bevelSegments:1});
    g.computeBoundingBox();
    const {min,max}=g.boundingBox;
    for(let i=0;i<g.attributes.position.count;i++){
      const {position:p,normal:n,uv}=g.attributes;
      const u=(p.getX(i)-min.x)/(max.x-min.x),v=(p.getY(i)-min.y)/(max.y-min.y);
      const depth=(p.getZ(i)-min.z)/(max.z-min.z);
      if(Math.abs(n.getZ(i))>.32)uv.setXY(i,u+x*.65,v);
      else uv.setXY(i,u+v,depth);
    }
    part(g,c,x+width/2,0,0,0,-H,0,mat);
  }
  function sign(mat,x,y,z,w,h,ry=0,rx=0){
    part(new T.PlaneGeometry(w,h),0xffffff,x,y,z,rx,ry,0,mat);
  }
  // Reuse one tread and wheel casting across all axles.
  const wheel=mount(0,0,0);joint=wheel;
  const w=radius*(race?.93:.79),R=radius;
  disc(rubber,0,0,0,.925*R,w,'x',matte,32);
  for(const side of both){
    const x=side*w*.5;
    ring(rubber,x*.86,0,0,.72*R,.18*R,'x',matte,32);
    ring(black,x*1.18,0,0,.67*R,.014,'x',matte);
    disc(shadow,x,0,0,.565*R,.084,'x',metal,28);
    disc(steel,x*1.09,0,0,.51*R,.04,'x',metal,24);
    ring(edge,x*1.22,0,0,.498*R,.035,'x');
    ring(bull?caution:tint,x*1.19,0,0,.423*R,.023,'x',enamel);
    disc(black,x*1.23,0,0,.25*R,.09,'x',metal,12);
    disc(edge,x*1.43,0,0,.143*R,.035,'x',metal,8);
    for(let i=0;i<8;i++){
      const a=PI*i/4;
      disc(shadow,x*1.18,Math.sin(a)*.346*R,Math.cos(a)*.346*R,.075*R,.03,'x',metal,8);
      disc(alloy,x*1.4,Math.sin(a)*.198*R,Math.cos(a)*.198*R,.016,.034,'x',metal,6);
    }
    for(let i=0;i<26;i++){
      const a=PI*(i+side*.19)/13;
      box(0x312f2a,x*.55,Math.cos(a)*.944*R,Math.sin(a)*.944*R,w*.529,.108*R,.155*R,matte,a,side*.24);
    }
  }
  joint=root;
  for(const z of axles){
    disc(steel,0,R,z,.126,2.06,'x');
    disc(black,0,R,z,.225,.4,'x',metal,10);
    for(const s of both){
      const hub=mount(s*sides,R,z);
      wheels.push({hub,front:z===front});
      rod(alloy,[s*.38,sill+.12,z],[s*.81,R-.095,z],.057);
      rod(black,[s*.8,R,z],[s*.6,sill+.03,z+.29],.098);
      for(let j=0;j<5;j++)ring(caution,s*.794,R+.046*j,z,.097,.017,'y',metal,10);
    }
  }
  // Ladder chassis and running boards
  box(shadow,0,sill-.085,0,1.47,.34,long*2-.12,matte);
  for(const s of both){
    box(steel,s*.63,sill-.256,0,.176,.15,long*2+.15);
    const mid=king?-.606:0,d=king?.96:race?2:1.73;
    box(black,s*.94,sill-.16,mid,.34,.36,d,matte);
    box(steel,s*1.114,sill-.223,mid,.268,.095,d-.03);
    rod(edge,[s*1.218,sill-.223,mid-d/2],[s*1.218,sill-.223,mid+d/2],.031);
    for(let j=-4;j<=4;j++)box(black,s*1.157,sill-.17,mid+j*d/10,.159,.015,.055,matte);
  }
  const cabFront=king?-2.327:race?-1.213:ev?-1.69:bull?-1.453:-1.113;
  const cabBack=king?-.425:race?.66:ev?.76:bull?.57:.533;
  const belt=sill+(race?.389:bull?.718:king?.721:.577);
  const roof=belt+(race?.615:ev?.676:king?.96:.849);
  const wide=race?.805:bull?1.106:ev?.908:1;
  const rake=king?.186:race?.731:ev?.815:bull?.382:.429;
  const upperFront=cabFront+rake,upperBack=cabBack-(race||ev?.36:.093);
  const driverX=race?0:-.432,seatZ=upperFront+(upperBack-upperFront)*.664;
  // Sculpted lower body and door skins
  panel(tint,0,wide*2-.07,[[-long,sill+.133],[-long+.19,sill-.066],[long-.122,sill-.066],[long,sill+.163],[long,belt-.227],[cabBack,belt-.096],[cabBack,belt],[cabBack-.099,belt-.288],[cabFront+.103,belt-.288],[cabFront,belt],[-long+.136,belt-.115]],enamel,.047);
  box(black,0,belt-.29,(cabBack+cabFront)/2,wide*2,.116,cabBack-cabFront,matte);
  for(const s of both)box(black,s*(wide-.072),belt-.112,(cabBack+cabFront)/2,.139,.296,cabBack-cabFront,matte);
  box(black,0,roof-.038,(upperBack+upperFront)/2,wide*1.921,.067,upperBack-upperFront,matte);
  panel(black,0,wide*2-.096,[[cabBack-.132,belt],[cabBack,belt],[upperBack,roof],[upperBack-.123,roof]],matte,.005);
  panel(tint,0,wide*2-.038,[[upperFront-.11,roof-.019],[upperBack+.061,roof-.019],[upperBack,roof+.098],[upperFront+.095,roof+.107]],enamel,.036);
  const slope=Math.atan(rake/(roof-belt));
  sign(glass,0,(roof+belt)/2,cabFront+rake*.5,wide*1.96,Math.hypot(rake,roof-belt),PI,slope);
  box(black,0,roof-.05,upperFront-.01,wide*1.97,.086,.063,matte);
  box(black,race?.374:0,roof-.149,upperFront+.175,.321,.119,.071,matte);
  box(edge,race?.374:0,roof-.149,upperFront+.214,.284,.079,.009);
  for(const s of both){
    const x=wide*s;
    panel(0x315569,x-.039*s,.025,[[cabFront+.027,belt],[upperFront,roof],[upperBack,roof],[cabBack,belt]],glass,0);
    panel(tint,x-.056*s,.091,[[cabFront-.051,belt],[cabFront+.06,belt],[upperFront+.081,roof],[upperFront-.039,roof]],enamel,.018);
    panel(tint,x-.056*s,.097,[[cabBack-.127,belt],[cabBack,belt],[upperBack,roof],[upperBack-.148,roof]],enamel,.015);
    const z1=cabFront+.066,z2=cabBack-.063;
    panel(black,x,.036,[[z1,sill],[z2,sill],[z2,belt],[z1,belt]],matte,0);
    panel(tint,x+.028*s,.042,[[z1+.034,sill+.047],[z2-.028,sill+.047],[z2-.028,belt-.022],[z1+.034,belt-.022]],enamel,.008);
    box(black,x+.055*s,belt-.104,z2-.185,.054,.064,.259,matte);
    box(alloy,x+.088*s,belt-.091,z2-.177,.022,.033,.213);
    const badgeZ=king?-1.097:race?-.021:-.289;
    sign(label,x+.059*s,sill+(belt-sill)*.473,badgeZ,race?.624:.751,race?.243:.294,s*H);
    rod(black,[x,belt+.095,cabFront+.202],[x+s*.268,belt+.216,cabFront+.14],.041);
    box(black,x+s*.281,belt+.231,cabFront+.123,.237,.168,.123,matte);
    box(edge,x+s*.281,belt+.231,cabFront+.189,.203,.131,.019);
    rod(black,[s*.11,belt+.057,cabFront-.021],[s*.757,belt+.16,cabFront+.146*rake-.048],.014);
    if(!race){
      const sx=s*.434;
      box(black,sx,belt+.078,seatZ+.239,.562,.534,.146,matte,-.13);
      box(black,sx,belt+.397,seatZ+.26,.31,.204,.173,matte);
    }
    if(bull)for(let i=0;i<4;i++)box(steel,x+.054*s,belt+.167+i*.165,(cabFront+cabBack)/2+.144,.085,.043,1.45,metal);
  }
  // Dashboard and wheel visible from the actual driver's eye.
  const dashZ=cabFront+.24;
  const top=belt-(race?.089:0);
  box(black,0,top-.03,dashZ,wide*1.92,.376,.416,matte);
  box(shadow,driverX,top+.042,dashZ+.205,.693,.237,.093,matte,-.158);
  sign(screen,driverX,top+.049,dashZ+.264,.61,.194,0,-.158);
  box(black,driverX,top+.164,dashZ+.144,.714,.036,.203,matte);
  const sx=driverX+.539;
  for(let j=0;j<6;j++)box(0xffffff,sx-.133+j*.052,top+.089,dashZ+.222,.032,.038,.044,j<4?amber:glow);
  for(let i=-1;i<=1;i++){
    disc(edge,sx+i*.111,top-.054,dashZ+.208,.051,.025,'z');
    disc(black,sx+i*.111,top-.054,dashZ+.227,.041,.036,'z',matte,12);
    box(caution,sx+i*.111,top-.027,dashZ+.247,.006,.018,.004);
  }
  for(const s of both){
    const x=(wide-.148)*s;
    box(shadow,x,top+.023,dashZ+.218,.152,.152,.026,matte);
    for(let j=-2;j<=2;j++)box(steel,x,top+.023+j*.026,dashZ+.24,.126,.009,.025);
  }
  const wheelZ=Math.max(dashZ+.307,seatZ-.485);
  const wheelY=top-.048;
  rod(steel,[driverX,top-.111,dashZ],[driverX,wheelY,wheelZ],.061);
  ring(black,driverX,wheelY,wheelZ,.188,.021,'z',matte);
  box(steel,driverX,wheelY,wheelZ,.381,.039,.023);
  box(black,driverX,wheelY,wheelZ,.148,.095,.068,matte);
  box(caution,driverX,wheelY+.187,wheelZ,.037,.024,.046);
  // Nose: inset cooling grille, raised hood, headlight stack and cowl
  if(!king){
    panel(tint,0,wide*1.35,[[-long+.075,belt-.17],[cabFront+.069,belt-.082],[cabFront,belt+.036],[-long+.195,belt-.048]],enamel,.028);
    for(const s of both)for(let i=0;i<4;i++)box(black,s*.453,belt+.036,cabFront-.18-.086*i,.264,.047,.055,matte,-.144);
  }
  const nose=king?-long:-long-.042;
  box(black,0,sill+.203,nose,2*wide+.014,.426,.13,matte);
  for(let i=0;i<5;i++)box(i===0?alloy:steel,0,sill+.046+.078*i,nose-.079,wide*1.033,.033,.053);
  box(black,0,sill+.192,nose-.109,.264,.23,.051);
  box(caution,0,sill+.194,nose-.143,.136,.121,.045,enamel,0,0,.77);
  box(steel,0,sill-.129,nose,2.374,.266,.264);
  sign(cautionTape,0,sill-.127,nose-.137,1.792,.162,PI);
  for(const s of both){
    const x=s*wide*.798;
    box(edge,x,sill+.228,nose-.069,.447,.297,.046);
    box(shadow,x,sill+.228,nose-.101,.413,.27,.038);
    box(0xffffff,x,sill+.312,nose-.128,.387,.054,.045,led);
    for(let j=-1;j<=1;j++)disc(0xffffff,x+.11*j,sill+.19,nose-.124,.05,.03,'z',j===s?amber:led,12);
    box(black,s*1.04,sill-.114,nose-.107,.248,.359,.202);
  }
  // Fender sheets form actual arches around each axle.
  for(const z of axles)for(const s of both){
    const h=R+.081;
    const arch=[[z-h,R],[z-h*.881,R+h*.669],[z-h*.572,R+h],[z+h*.572,R+h],[z+h*.881,R+h*.669],[z+h,R]];
    const lip=arch.map(([a,b])=>[z+(a-z)*1.119,b+(b-R)*.115]);
    const outline=[...arch,...lip.reverse()];
    panel(black,s*sides,w+.105,outline,matte,.01);
    panel(tint,s*(sides+.037),w+.084,outline.map(([a,b])=>[a,b+.08]),enamel,.011);
    for(const [a,b] of arch.slice(1,-1))disc(edge,s*(sides+w/2+.069),b+.05,a,.021,.018,'x',metal,6);
  }
  // Tailgate, ballast tray, crash guards and rear conspicuity lights
  box(black,0,sill-.041,long,2.29,.249,.221,matte);
  box(steel,0,sill+.197,long,wide*1.99,.319,.092);
  sign(cautionTape,0,sill-.04,long+.112,1.714,.151);
  sign(label,0,sill+.198,long+.048,.652,.253);
  for(const s of both){
    box(black,s*(wide-.11),sill+.228,long+.041,.21,.339,.095,matte);
    for(let i=0;i<3;i++)box(0xffffff,s*(wide-.11),sill+.132+i*.102,long+.097,.157,.058,.039,i===2?amber:red);
    box(black,s*.683,sill-.245,long+.112,.164,.204,.155);
    ring(caution,s*.683,sill-.347,long+.204,.073,.022,'z',enamel,10);
    if(!race && !ev){
      box(steel,s*.904,belt-.035,(cabBack+long)/2,.145,.164,long-cabBack);
      rod(black,[s*.883,belt+.104,cabBack+.071],[s*.883,belt+.104,long-.089],.054);
      for(let j=0;j<4;j++)box(black,s*.883,belt+.041,cabBack+.103+(long-cabBack-.229)*j/3,.062,.196,.056);
    }
  }
  // Twin exhaust stacks with perforated heat shields
  if(!ev&&!race){
    for(const s of both){
      const x=s*.91,z=cabBack+.263;
      disc(steel,x,belt+.343,z,.102,1.01);
      disc(alloy,x,belt+.353,z,.113,.575,'y',metal,16);
      for(let j=0;j<6;j++)disc(black,x,belt+.139+j*.086,z,.116,.021,'y',matte);
      rod(steel,[x,belt+.823,z],[x,belt+.948,z+.157],.104);
      disc(black,x,belt+.945,z+.167,.078,.075,'z',matte);
      box(steel,s*.728,roof+.141,(upperFront+upperBack)/2,.068,.092,upperBack-upperFront+.147);
    }
    box(black,0,roof+.179,upperFront+.095,1.778,.154,.159,matte);
    for(let i=-5;i<=5;i++){
      box(0xffffff,i*.148,roof+.179,upperFront+.009,.112,.069,.025,led);
      box(0xffffff,i*.148,roof+.179,upperFront+.179,.109,.057,.025,amber);
    }
    for(const s of both){
      const z=upperBack-.12,x=s*.747;
      disc(black,x,roof+.23,z,.113,.071);
      disc(0xffffff,x,roof+.338,z,.091,.164,'y',amber,12,.078);
      disc(steel,x,roof+.427,z,.063,.024);
    }
    rod(black,[.718,roof+.185,upperBack-.225],[.792,roof+.895,upperBack+.067],.012);
  }
  // Induction banks, inspectable cooling fins and high-voltage leads
  if(!crane && !ev && !race){
    const z0=cabBack+.161,z1=long-.098;
    box(black,0,belt+.012,(z0+z1)/2,1.672,.294,z1-z0,matte);
    for(const s of both){
      const x=s*.421;
      disc(steel,x,belt+.354,(z0+z1)/2,.332,z1-z0,'z');
      for(let j=1;j<14;j++)ring(j%4?copper:0xffffff,x,belt+.354,z0+j*(z1-z0)/15,.289,.052,'z',j%4?metal:glow);
      for(const z of [z0,z1]){
        disc(black,x,belt+.354,z,.371,.12,'z');
        disc(edge,x,belt+.354,z+.073,.296,.046,'z');
        disc(shadow,x,belt+.354,z+.108,.243,.031,'z');
        ring(0xffffff,x,belt+.354,z+.13,.212,.018,'z',glow);
        for(let j=-2;j<=2;j++)box(steel,x,belt+.354+j*.065,z+.155,.313,.027,.03);
      }
      hose(black,[[x,belt+.354,z0+.112],[x,belt+.826,z0+.12],[x+s*.28,belt+.812,z0+.282],[x+s*.348,belt+.154,z1-.122]],.061);
      hose(caution,[[x,belt+.354,z0+.067],[x,belt+.924,z0+.046],[x+s*.198,belt+.871,z0+.401],[x+s*.332,belt+.388,z1-.198]],.032);
    }
    box(steel,0,belt+.255,z0+.428,.208,.483,.867);
    for(let j=0;j<7;j++)box(alloy,0,belt+.533,z0+.1+j*.097,.167,.159,.045);
  }
  if(bull){
    for(const side of both){
      const x=1.45*side;
      rod(steel,[x,.53,-3.346],[x,1.631,-3.211],.088);
      rod(black,[x,1.631,-3.211],[x,1.77,-1.777],.091);
      rod(steel,[x,.533,-3.347],[x,.62,-1.937],.09);
      rod(steel,[x,1.162,-2.228],[x,1.631,-3.211],.049);
      for(let i=0;i<3;i++)box(caution,x,.791+i*.237,-3.342+i*.026,.181,.081,.15,enamel,.125);
      rod(steel,[side*1.069,roof+.228,upperFront-.11],[side*1.068,roof+.214,upperBack+.122],.077);
    }
    box(steel,0,.446,-3.346,3.02,.246,.191);
    sign(cautionTape,0,.45,-3.447,2.781,.167,PI);
    // Angled armor cheeks, windshield louvers and high roof steel cage.
    for(const s of both){
      panel(steel,s*1.176,.157,[[-.836,sill],[-.458,sill-.268],[.732,sill-.22],[.935,sill+.428],[.607,belt+.083],[-.902,belt+.055]],metal,.052);
      for(let i=0;i<5;i++)box(black,s*1.316,belt-.465+i*.108,-.505,.046,.043,.56,matte,-.11);
      sign(label,s*1.312,belt-.318,.324,.74,.287,s*H);
      rod(black,[s*1.059,belt-.213,cabFront-.143],[s*1.059,roof+.246,upperFront-.115],.074);
    }
    for(let i=0;i<3;i++)box(steel,0,roof-.082-i*.099,upperFront-.147-.04*i,2.18,.046,.122,metal,-.22);
  }
  if(king){
    for(const s of both){
      panel(tint,s*1.038,.173,[[-.319,belt+.029],[long+.1,belt+.029],[long+.184,roof+.213],[long-.049,roof+.384],[.064,roof+.384]],enamel,.036);
      panel(steel,s*1.151,.04,[[-.104,belt+.237],[long-.026,belt+.237],[long+.053,roof+.191],[.172,roof+.191]],metal,.018);
      for(let i=0;i<=5;i++)box(tint,s*1.2,roof-.23,.203+i*.472,.112,1.049,.108,enamel,-.116);
      rod(black,[s*1.119,roof+.371,.056],[s*1.119,roof+.371,long+.052],.068);
    }
    box(tint,0,roof+.373,1.36,2.13,.116,2.808,enamel);
    box(black,0,roof+.459,1.36,1.683,.113,1.843);
    for(let i=0;i<10;i++)box(steel,0,roof+.521,.566+i*.173,1.49,.066,.075);
  }
  if(ev||race){
    panel(tint,0,1.628,[[cabBack-.119,belt-.165],[long-.154,belt-.168],[long-.39,belt+.063],[upperBack+.007,roof+.009]],enamel,.019);
    for(let i=1;i<8;i++)box(black,0,roof+.029-(roof-belt-.025)*i/9,upperBack+.168*i,1.29,.067,.074,matte);
    for(const s of both){
      panel(ev?steel:black,s*.976,.244,[[cabBack-.132,belt-.176],[long-.09,belt-.187],[long-.52,belt+.116],[upperBack-.011,roof-.038]],metal,.025);
      if(race){
        box(black,s*.713,belt+.262,long-.422,.074,.95,.176,matte,.194);
        box(tint,s*1.143,belt+.758,long-.386,.052,.296,.617,enamel,-.176);
      }
    }
    if(race){
      box(black,0,belt+.779,long-.386,2.28,.076,.482,matte,-.125);
      box(0xffffff,0,belt+.814,long-.122,2.257,.035,.024,red);
      box(black,0,sill-.219,nose-.059,2.654,.084,.548,matte);
    }
  }
  // The light behind the vented BOB rotor is visible through the machined slots.
  // The parent of each rotor is oriented so that local +Y faces outwards.
  const faceMaterial=new T.MeshStandardMaterial({color:0x596469,metalness:.72,roughness:.34});
  let stator;
  function emitter(x,y,z,scale,rx,rz=0){
    const parent=joint;
    const frame=mount(x,y,z,parent,rx,0,rz);frame.scale.setScalar(scale);
    // Supplemental heads use the original stator's assembled meshes. The
    // moving rotor still needs an independent transform for each head.
    if(stator && !bins.get(stator).get(matte).length){
      for(const part of stator.children)if(part.isMesh)frame.add(part.clone());
    }else{
      stator??=frame;
      joint=frame;
      disc(black,0,-.076,0,.502,.578,'y',matte,24);
      for(let j=0;j<7;j++){
        const powered=j===2||j===5;
        ring(powered?0xffffff:j%2?copper:bronze,0,-.241+j*.067,0,.495,.045,'y',powered?glow:metal);
      }
      for(const b of [-.316,.239]){
        disc(steel,0,b,0,.581,.104,'y',metal,24);
        ring(black,0,b,0,.539,.056,'y',matte);
      }
      disc(shadow,0,.302,0,.51,.061,'y',metal,32);
      ring(0xffffff,0,.34,0,.466,.04,'y',glow,32);
      ring(0xffffff,0,.328,0,.299,.046,'y',glow);
      disc(0xffffff,0,.361,0,.156,.089,'y',glow,24);
      disc(steel,0,.418,0,.106,.045,'y',metal,8);
      disc(0xffffff,0,.45,0,.061,.029,'y',glow,12);
      for(let j=0;j<8;j++){
        const a=j*PI/4,c=Math.cos(a),s=Math.sin(a);
        box(j%2===0?tint:steel,.537*s,-.029,.537*c,.126,.746,.131,enamel,0,a);
        disc(alloy,.535*s,.36,.535*c,.036,.038,'y',metal,6);
      }
    }
    const hub=mount(0,.402,0,frame);
    rotors.push(hub);
    getRotor().then(g=>{
      if(!g||disposed)return;
      const mesh=new T.Mesh(g,faceMaterial);mesh.castShadow=true;hub.add(mesh);
    });
    joint=parent;
  }
  let emitPoint;
  if(crane){
    const z=1.426;
    disc(black,0,belt+.047,z,.74,.283);
    disc(steel,0,belt+.282,z,.631,.257);
    for(let j=0;j<14;j++)disc(alloy,.533*Math.sin(j*PI/7),belt+.423,z+.533*Math.cos(j*PI/7),.036,.092,'y',metal,6);
    panel(tint,0,.784,[[z-.471,belt+.422],[z+.53,belt+.422],[z+.113,roof+.879],[z-.403,roof+.879]],enamel,.056);
    panel(black,0,.414,[[z-.119,roof+.376],[z+.191,roof+.876],[-3.316,roof+1.339],[-3.645,roof+1.126]],metal,.031);
    panel(tint,0,.561,[[z-.119,roof+.344],[z+.197,roof+.936],[-1.213,roof+1.219],[-1.196,roof+.768]],enamel,.039);
    for(const s of both){
      disc(steel,s*.444,roof+.636,z-.136,.18,.136,'x');
      rod(black,[s*.393,belt+.453,z-.241],[s*.393,roof+.016,.429],.109);
      rod(alloy,[s*.393,roof+.016,.429],[s*.393,roof+.812,-.294],.068);
      hose(black,[[s*.122,belt+.593,z+.415],[s*.122,roof+1.18,z+.147],[s*.122,roof+1.286,-.431],[s*.13,roof+1.396,-3.304]],.04);
      rod(steel,[s*.133,roof+1.186,-3.47],[s*.233,roof-.902,-3.47],.025);
    }
    disc(caution,0,roof+1.145,-3.47,.18,.475,'x',enamel);
    emitter(0,roof-1.132,-3.47,1.285,-PI);
    emitPoint=[0,roof-1.715,-3.47];
  }else if(king){
    emitter(0,belt+.674,long+.445,1.209,H);
    emitPoint=[0,belt+.674,long+.989];
  }else if(ev){
    const y=belt+.099;
    for(const s of both){
      emitter(s*1.35,y,0,.913,0,-s*H);
      hose(steel,[[s*1.34,y,0],[s*1.626,y,-1.709],[s*.867,y,-2.704],[0,y,-2.822]],.101);
      hose(steel,[[s*1.34,y,0],[s*1.626,y,1.709],[s*.867,y,2.704],[0,y,2.822]],.101);
      for(const b of both)hose(0xefffff,[[s*1.34,y+.086,0],[s*1.626,y+.086,b*1.709],[s*.867,y+.086,b*2.704],[0,y+.086,b*2.822]],.038,glow);
    }
    emitter(0,y-.152,-2.734,.761,-H);
    emitter(0,y,2.734,.761,H);
    emitPoint=[0,y-.152,-3.08];
  }else if(race){
    for(const s of both){
      emitter(s*1.179,sill+.148,.055,.807,0,-s*H);
      hose(copper,[[s*1.041,sill+.23,.231],[s*1.174,belt+.047,.78],[s*.707,belt+.301,1.292]],.045);
    }
    emitPoint=[1.544,sill+.148,.055];
  }else{
    const y=bull?1.027:.953,z=bull?-2.974:-2.897;
    box(black,0,y,z+.314,bull?2.927:2.591,.429,.367,matte);
    for(const s of both){
      const x=s*(bull?.747:.659);
      emitter(x,y,z,bull?1.182:1.026,-H);
      rod(steel,[s*1.069,sill-.265,-1.977],[s*1.242,y-.315,z-.269],.106);
      hose(black,[[s*.345,belt-.125,-2.04],[s*.345,belt+.144,-2.336],[s*.479,y+.697,z+.11],[x,y+.298,z]],.078);
      hose(caution,[[s*.565,belt-.085,-2.04],[s*.565,belt+.162,-2.325],[s*.824,y+.653,z+.285],[x,y+.331,z]],.041);
      rod(steel,[s*1.218,y-.231,z-.368],[s*1.218,y+.374,z-.268],.057);
    }
    box(black,0,y-.504,z-.224,2.806,.18,.159,matte);
    sign(cautionTape,0,y-.504,z-.308,2.567,.127,PI);
    emitPoint=[0,y,z-.481];
  }
  function assemble(){
    for(const [owner,finishes] of bins)for(const [mat,geos] of finishes){
      if(!geos.length)continue;
      const g=mergeGeometries(geos);
      const m=new T.Mesh(g,mat);
      m.castShadow=mat!==glass&&mat!==screen;
      m.receiveShadow=true;
      owner.add(m);
      geos.length=0;
    }
  }
  assemble();
  for(const {hub} of wheels)hub.add(wheel.clone());
  root.remove(wheel);
  // A single non-shadowing cone combines the left and right work lamps.
  const lamps=new T.SpotLight(0xffe5bf,49,15,.59,.64,2);
  lamps.position.set(0,sill+.36,-3.27);
  lamps.target.position.set(0,.035,-8.61);
  root.add(lamps,lamps.target);
  root.userData.eye=new T.Vector3(driverX,roof-(race?.212:.239),seatZ);
  root.userData.emitter=new T.Vector3(...emitPoint);
  const native=[0,0,2,1,4,3][index], modules=[];
  // All attachment dimensions are relative to the host truck, including
  // extra clearance for the extended hood, cab-over bed and crane boom.
  function fit(type){
    const assembly=mount(0,0,0);
    assembly.name=['Bumper coils','Tailgate coil','Induction halo','Side pods','Recovery boom','Roof coil'][type];
    joint=assembly;
    let point;
    if(type===0||type===1){
      const s=type?1:-1, y=Math.max(.79,sill+.082),z=s*(ev?3.298:long+.454);
      const twin=type===0;
      box(black,0,y,z-s*.275,2.43,.215,.264,matte);
      for(const k of both){
        rod(steel,[k*.799,sill-.16,s*(long-.292)],[k*1.105,y,z-s*.235],.091);
        box(tint,k*1.102,y,z-s*.123,.173,.37,.329,enamel);
        disc(alloy,k*1.102,y,z+s*.057,.066,.047,'z',metal,6);
        hose(copper,[[k*.71,sill+.04,s*(long-.06)],[k*.687,y+.344,z-s*.297],[k*(twin?.59:.221),y+.219,z]],.041);
        if(twin)emitter(k*(crane?.932:.55),y,z,crane?.648:.847,-H);
      }
      if(!twin)emitter(0,y,z,.938,H);
      box(steel,0,y-.394,z-s*.257,2.322,.173,.165);
      sign(cautionTape,0,y-.394,z-s*.168,2.194,.132,twin?PI:0);
      point=[0,y,z+s*.422];
    }else if(type===3){
      const y=sill+.275,z=king?-.599:0,x=ev?2.128:bull?1.629:1.438;
      for(const s of both){
        box(black,s*(x+1)/2,y-.176,z,x-.891,.212,.833,matte);
        box(tint,s*(x-.257),y,z,.142,.679,.775,enamel);
        for(const f of both){
          rod(steel,[s*1.059,sill-.184,z+f*.417],[s*x,y-.32,z+f*.228],.055);
          hose(copper,[[s*1.009,y+.068,z+f*.49],[s*(x-.17),y+.273,z+f*.477],[s*x,y+.17,z+f*.241]],.036);
        }
        emitter(s*x,y,z,.784,0,-s*H);
      }
      point=[x+.365,y,z];
    }else if(type===4){
      const base=king?roof+.526:race||ev?roof-.188:belt+.706;
      const top=Math.max(roof+.885,base+.894),pivot=king?.856:1.206;
      const reach=king?3.827:bull||index===0?4.187:3.776;
      disc(black,0,base, pivot,.478,.25,'y',matte);
      disc(steel,0,base+.143,pivot,.395,.124);
      box(tint,0,(base+top)/2,pivot,.53,top-base,.582,enamel);
      box(black,0,top-.038,(pivot-reach)/2,.321,.287,pivot+reach+.129);
      box(tint,0,top,(pivot-.929)/2,.467,.404,pivot+1.121,enamel);
      disc(caution,0,top,-reach,.212,.424,'x',enamel);
      for(const s of both){
        disc(steel,s*.286,top,pivot,.144,.067,'x');
        rod(steel,[s*.166,top,-reach],[s*.222,1.394,-reach],.024);
        rod(black,[s*.242,base+.187,pivot-.135],[s*.242,top-.2,.271],.067);
        rod(edge,[s*.242,top-.2,.271],[s*.242,top-.023,-.135],.042);
        hose(black,[[s*.128,base+.163,pivot+.348],[s*.128,top+.25,pivot+.14],[s*.128,top+.28,-.93],[s*.131,top+.185,-reach]],.034);
        sign(cautionTape,s*.237,top,.094,1.72,.144,s*H);
      }
      emitter(0,1.142,-reach,.928,PI);
      point=[0,.704,-reach];
    }else{
      const z=(upperFront+upperBack)/2,halo=type===2;
      const y=roof+(crane?1.52:king?.727:race||ev?.33:.521);
      for(const s of both){
        box(steel,s*.588,(roof+y)/2,z,.109,y-roof,.147);
        rod(black,[s*.768,roof+.037,z-.226],[s*.571,y,z],.052);
        box(tint,s*.588,roof+.131,z,.192,.098,.503,enamel);
      }
      box(black,0,y,z,1.528,.138,.321,matte);
      if(halo){
        for(let i=0;i<3;i++)ring(i===1?0xffffff:steel,0,y+.081*i,z,1.56,.053,'y',i===1?glow:metal,44);
        for(const s of both){
          box(tint,0,y+.061,z+s*.761,.185,.158,1.631,enamel);
          box(steel,s*1.101,y+.064,z,.851,.174,.155);
          emitter(s*1.56,y+.064,z,.531,0,-s*H);
          emitter(0,y+.064,z+s*1.56,.531,s*H);
        }
        point=[0,y+.064,z-1.821];
      }else{
        disc(steel,0,y+.112,z,.498,.148);
        emitter(0,y+.389,z,.912,0);
        point=[0,y+.808,z];
      }
    }
    assemble();
    joint=root;
    return {assembly,point};
  }
  let disposed=false;
  let chosen=native;
  root.userData.setMount=type=>{
    if(!Number.isInteger(type)||type<0||type>5)type=native;
    if(disposed||chosen===type)return;
    if(chosen!==native)modules[chosen].assembly.visible=false;
    chosen=type;
    const addon=type===native?null:(modules[type]??=fit(type));
    if(addon)addon.assembly.visible=true;
    root.userData.emitter.set(...(addon?.point??emitPoint));
  };
  root.userData.dispose=()=>{
    if(disposed)return;
    disposed=true;
    const meshes=new Set();
    root.traverse(o=>{if(o.isMesh&&o.material!==faceMaterial)meshes.add(o.geometry)});
    meshes.forEach(g=>g.dispose());
    for(const mat of new Set([...bins.values()].flatMap(m=>[...m.keys()])))mat.dispose();
    faceMaterial.dispose();
  };
  root.userData.update=(dt,speed,steer,active,time)=>{
    for(const {hub,front} of wheels){
      hub.children[0].rotation.x-=speed*dt/R;
      if(front)hub.rotation.y=steer*.39;
    }
    const t=time??0;
    amber.emissiveIntensity=1.14+Math.pow(Math.max(0,Math.cos(t*10)),6)*3.1;
    glow.color.setRGB(active?.055+.05*Math.cos(t*14):0,active?.837+.16*Math.cos(t*14):.635,1);
    for(const hub of rotors)hub.rotation.y+=dt*(active?4.82:.31);
  };
  return root;
}
