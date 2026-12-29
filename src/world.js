import * as T from 'three';
import {getSurfaces,seeded} from './world-surfaces.js';

const PI=Math.PI, half=PI/2, V=T.Vector3;
const ink=0x282b2b, tire=0x20211f, steel=0x737c7c, alu=0xc1c5bd, cream=0xe8d6b3,
  lime=0x70efa8, red=0xba4a29, rust=0x83472f, amber=0xffb424, blue=0x47728b, pane=0x203643;
const paint=[0xb45130,0xa9c4bd,0xe0bb65,0xacb2a5,0x425b6a,0x695049,0xd8d0bd,0x855043];
const shapes={box:new T.BoxGeometry(),plane:new T.PlaneGeometry(),pipe:new T.CylinderGeometry(.5,.5,1,10),
  rock:new T.DodecahedronGeometry(.56),gable:new T.BoxGeometry(),cab:new T.BoxGeometry(),body:new T.BoxGeometry(1,1,1,3,1,1)};
for(const geo of [shapes.body,shapes.cab,shapes.gable]){
  const pos=geo.attributes.position;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
    if(y>0){
      if(geo===shapes.gable)pos.setXYZ(i,.001*x,y,z);
      else if(geo===shapes.cab)pos.setXYZ(i,.61*x,y,z*.86);
      else pos.setXYZ(i,x*.957,y-(Math.abs(x)>.46?.23:.02),z*.944);
    }
  }
  geo.computeVertexNormals();
}
const temp=new T.Object3D(), up=new V(0,1,0);
const road=new T.PlaneGeometry(240,240);
const uvs=road.getAttribute('uv');
for(let k=0;k<uvs.count;k++)uvs.setXY(k,uvs.getX(k)*12,uvs.getY(k)*12);

function district(root,id,salt,blocks){
  const ox=(id%5)*240,oz=-Math.floor(id/5)*240;
  const r=seeded((id+17)*242331+salt),pick=arr=>arr[Math.floor(r()*arr.length)];
  const {mats,sign}=getSurfaces(),batches=new Map(), anim=[];
  let status=null;
  const group=new T.Group();group.position.set(ox,0,oz);root.add(group);
  const add=(geometry,mat,color,x,y,z,w,h,d,rx=0,ry=0,rz=0,aim=null)=>{
    const material=typeof mat==='string'?mats[mat]:mat;
    const key=geometry.id+'-'+material.id;
    if(!batches.has(key))batches.set(key,{geometry,material,m:[],c:[]});
    const batch=batches.get(key);
    temp.position.set(x,y,z);temp.scale.set(w,h,d);
    if(aim)temp.quaternion.setFromUnitVectors(up,aim);else temp.rotation.set(rx,ry,rz);
    temp.updateMatrix();batch.m.push(temp.matrix.clone());batch.c.push(color);
  };
  const box=(x,y,z,w,h,d,c,m='plate',rx=0,ry=0,rz=0)=>add(shapes.box,m,c,x,y,z,w,h,d,rx,ry,rz);
  const cyl=(x,y,z,w,h,c,m='plate',rx=0,rz=0)=>add(shapes.pipe,m,c,x,y,z,w,h,w,rx,0,rz);
  const face=(x,y,z,w,h,m,ry=0,c=0xffffff)=>add(shapes.plane,m,c,x,y,z,w,h,1,0,ry);
  const flat=(x,z,w,d,c,m='stripe',a=0,y=.012)=>add(shapes.plane,m,c,x,y,z,w,d,1,-half,0,a);
  function rod(a,b,w,c,m='dark',form=shapes.box) {
    const v=new V(...a),u=new V(...b),mid=v.clone().lerp(u,.5);
    add(form,m,c,mid.x,mid.y,mid.z,w,v.distanceTo(u),w,0,0,0,u.sub(v).normalize());
  }
  function obstacle(x,z,w,d,h,ao=true){
    if(!ao&&w>=2.6){
      const lower=blocks.findLast(o=>o.x===x+ox&&o.z===z+oz&&o.w===w&&o.d===d);
      if(lower){lower.h=Math.max(h,lower.h);return;}
    }
    blocks.push({x:x+ox,z:z+oz,w,d,h});
    if(ao)flat(x,z,w*1.7+1,d*1.7+1,0xffffff,'shade',0,.024);
  }
  function grass(x,z,n=5) {
    for(let i=0;i<n;i++){
      const h=.38+r()*.76,xx=x+r()*5-2.5,zz=z+r()*5-2.5;
      face(xx,h/2,zz,h*1.6,h,'weed',r()*PI);
      face(xx,h/2,zz,h*1.7,h,'weed',r()*PI);
    }
  }
  const base=[0xd2c8bb,0xc8bfbb,0xbabdc1,0xb7b7b8,0xffdcad,0xb0aaa0,0xcec4ae,0xe6ded0,0xfafafa,0xe9b484][id];
  add(road,id===8?'ice':'deck',id===8?0xd5e8fc:base,0,-.009,0,1,1,1,-half);
  for(let side of [-1,1]){
    flat(side*8,0,.11,240,cream);
    flat(0,side*8,240,.11,cream);
    // Faded wheel paths and stencilled centre marks.
    for(let a=-114;a<120;a+=12){
      if(Math.abs(a)<10)continue;
      flat(side*.16,a,.1,6,amber);flat(a,side*.16,6,.1,amber);
      if(id===0) {
        flat(side*5+r()*.4,a,.55,11+r(),0x978778,'stripe',r()*.04-.02);
        flat(side*3+r()*.4,a,.55,11+r(),0x978674,'stripe',r()*.04-.02);
      }
    }
  }
  function wire(a,b,sag){
    let p=a;
    for(let j=1;j<=7;j++){
      const t=j/7, q=a.map((v,i)=>v+(b[i]-v)*t);
      q[1]-=4*sag*t*(1-t);
      rod(p,q,.052,0x282729);
      p=q;
    }
  }
  function poles(x,z,dx,dz,n){
    for(let i=0;i<n;i++){
      const xx=x+dx*i,zz=z+dz*i;
      cyl(xx,5,zz,.23,10,0x604531);obstacle(xx,zz,.32,.32,10,false);
      for(const y of [8.3,9.65])box(xx,y,zz,dx?.15:3.5,.14,dx?3.5:.15,0x4f3829);
      for(const j of [-1.38,0,1.38]){
        const ax=xx+(dx?0:j),az=zz+(dx?j:0);
        cyl(ax,9.9,az,.16,.42,alu);
        if(i>0)wire([ax-dx,10,az-dz],[ax,10,az],1.45);
      }
    }
  }
  function container(x,y,z,c,axis=false){
    const w=axis?2.65:10.4,d=axis?10.4:2.65;
    obstacle(x,z,w,d,y+2.6,!y);
    box(x,y+1.3,z,w,2.5,d,c,'rib');
    for(let f of [-1,1]){
      box(x,y+1.3+1.22*f,z,w+.08,.14,d+.06,c);
      for(let g of [-1,1])box(x+f*w*.49,y+1.3,z+g*d*.49,.12,2.46,.12,c);
      for(let j of [-.87,-.2,.2,.87])box(x+(axis?j:f*(w/2+.04)),y+1.3,z+(axis?f*(d/2+.04):j),.065,2.27,.065,alu);
    }
    if(y<4) {
      face(x+(axis?w/2+.02:-1.6),y+1.4,z+(axis?1.5:d/2+.03),3.5,.75,sign('F E R R O','#253237','#f5d3a2'),axis?half:0);
    }
  }
  function shed(x,z,w,d,h,c,label='SALVAGE') {
    obstacle(x,z,w,d,h);
    const front=z+d/2;
    // Sawn gable caps and eave flashings conceal the roof underside.
    add(shapes.gable,'rib',c,x,h+w*.055,z,w,w*.11,d);
    for(const j of [-1,1])box(x+j*w*.505,h,z,.19,.3,d+.93,ink);
    box(x,h/2,z,w,h,d,c,'rib');
    box(x,.54,z,w+.15,1.07,d+.2,steel);
    for(let j of [-1,1]){
      const roofH=w*.11;
      box(x+j*w*.25,h+roofH*.5,z,w*.53,.24,d+1,0x5c6a6b,'rib',0,0,-j*.21);
      for(let k=1;k<6;k++){
        const a=z-d/2+d*k/6;
        box(x+j*(w/2+.075),h*.53,a,.22,h*1.04,.27,ink);
        box(x+j*(w/2+.04),h*.7,a-d/12,.1,1.45,d*.135,pane,'glass');
      }
      box(x+j*w*.39,h+1.9,z-2,1.8,2.4,2,steel,'rib');
      cyl(x+j*w*.39,h+3.47,z-2,.65,.85,ink);
    }
    const n=Math.max(1,Math.floor(w/9));
    for(let i=0;i<n;i++) {
      const xx=x-w*.5+(i+.5)*w/n;
      box(xx,2.4,front+.08,w/n*.77,4.85,.22,ink);
      box(xx,2.31,front+.19,4.52,w/n*.70,.12,alu,'rib',0,0,half);
      box(xx,5.2,front+.5,w/n*.84,.2,1,steel);
      for(let j of [-1,1]){
        box(xx+j*w/n*.39,1,front+.34,.17,2,.16,amber);
        box(xx+j*w/n*.39,1.45,front+.34,.18,.29,.17,ink);
      }
      for(let k of [2.8,3.4])box(xx,k,front+.26,w/n*.62,.43,.06,pane,'glass');
    }
    for(const f of [1,-1]){
      face(x,h-.74,z+f*(d*.5+.16),Math.min(w*.75,12),2.65,sign(label),f===1?0:PI);
      box(x,h*.53,z+f*d*.51,w+.2,.24,.33,steel);
    }
    for(let j=0;j<4;j++)grass(x-w*.5+r()*w,z+d*.5+.8,2);
  }
  function stack(x,z,h=34){
    obstacle(x,z,3.3,3.3,h);
    cyl(x,h*.5,z,3.3,h,0xbdb2a1,'rib');
    for(let i=0;i<3;i++)cyl(x,h-i*5-1.4,z,3.38,2.8,red);
    for(let j=0;j<4;j++)cyl(x,h*(j+1)/4,z,3.57,.22,ink);
    cyl(x,h+.12,z,3.06,.18,ink);
  }
  function tank(x,z,h=11,d=8){
    obstacle(x,z,d,d,h);
    cyl(x,.41,z,d+.6,.82,steel);
    cyl(x,h/2,z,d,h,alu);
    for(let i=0;i<4;i++)cyl(x,h*(i+1)/4,z,d+.15,.24,i===2?red:steel);
    cyl(x,h+.25,z,d*.22,.5,ink);
    for(let j of [-1,1])box(x+j*.37,h*.5+.4,z+d*.5+.11,.08,h+.8,.08,ink);
    for(let i=0;i<h*1.7;i++)box(x,.5+i*.58,z+d*.5+.11,.75,.049,.07,ink);
  }
  function wrecks(x,z,n=4){
    obstacle(x,z,5.1,2.25,n*1.23);
    let y=.48;
    for(let j=0;j<n;j++){
      const xx=x+r()*.59-.295,zz=z+r()*.27-.135,c=pick(paint);
      const detail=seeded(139+j*217831+Math.round(100*x+z));
      const h=.28+detail()*.45,cabin=2.63+detail()*.85,shift=detail()*.36-.11;
      const tilt=r()*.10-.05;
      add(shapes.body,'plate',c,xx,y,zz,4.74,.72,1.98,0,0,tilt);
      add(shapes.cab,'glass',pane,xx+shift,y+.3+h*.41,zz,cabin,h,1.82,0,0,tilt);
      box(xx+shift,y+.3+h*.9,zz,cabin*.63,.083,1.65,c,'plate',0,0,tilt*1.2);
      for(let k of [-1,1]){
        box(xx+shift,y+.32+h*.41,zz+k*.86,.13,h,.07,c,'plate',k*-.16);
        box(xx-.24,y+.04,zz+k*.98,.045,.54,.036,ink);
        box(xx-.64,y+.15,zz+k*.969,.24,.08,.056,steel);
        box(xx-.08,y-.26,zz+k*.97,4.55,.14,.08,0x574a41);
        box(xx+k*2.37,y-.14,zz,.17,.17,1.88,ink);
        box(xx+k*2.37,y+.055,zz,.083,.21,.94,ink,'rib');
        for(let g of [-1,1]){
          const cx=xx+k*cabin*.38+shift;
          rod([cx-k*cabin*.087,y+.27+h*.91+k*tilt,zz+g*.791],
              [cx+k*cabin*.107,y+.29+k*tilt,zz+g*.892],.087,c,'plate');
          box(xx+k*2.325,y+.064,zz+g*.676,.102,.17,.44,k===1?red:cream);
          cyl(xx+k*1.49,y-.19,zz+g*.96,.72,.24,tire,'dark',half);
          if(detail()<.68)face(xx+k*1.49,y-.19,zz+g*1.085,.33,.33,'plate',g>0?0:PI,steel);
        }
      }
      y+=h*.9+.666;
    }
  }
  function heap(x,z,size,n=49){
    obstacle(x,z,size*.76,size*.8,size*.38);
    add(shapes.rock,'plate',0x685044,x,size*.08,z,size,size*.55,size*.92);
    for(let i=0;i<n;i++){
      const a=r()*PI*2,d=r()*.48;
      const xx=x+size*d*Math.cos(a),zz=z+size*d*Math.sin(a),y=size*(.36-.62*d)*(.87+.38*r());
      add(r()<.2?shapes.pipe:shapes.box,'plate',pick([rust,steel,alu,ink,0x57453c,0x694131]),xx,y,zz,
        .35+r()*2,.14+r()*.84,.3+r()*1.81,r()*PI,r()*PI,r()*PI);
    }
    grass(x+size*.38,z);grass(x-size*.33,z,3);
  }
  function crane(x,z,dir=1){
    obstacle(x,z,8.3,5.8,6.6);
    for(const f of [-1,1]){
      box(x,.84,z+f*2.18,8.5,1.57,1.31,tire);
      for(let j=-3;j<=3;j++)cyl(x+j*1.12,.8,z+f*2.8,1.02,.17,steel,'plate',half);
    }
    cyl(x,1.91,z,4.5,.88,ink);box(x,2.58,z,8.6,.74,4.92,amber);
    box(x-dir*1.93,4.09,z,4.92,2.6,4.83,amber,'rib');
    box(x-dir*3.78,4.37,z,1.68,3,4.94,ink);
    box(x+dir*1.89,4.25,z+1.89,2.63,3.03,1.96,amber);
    box(x+dir*1.89,4.52,z+1.89,2.69,1.83,2.04,pane,'glass');
    box(x+dir*1.89,5.75,z+1.89,2.83,.21,2.27,ink);
    face(x-dir*1.74,4.1,z+2.43,2.9,.7,sign('HZ-800'));
    const tipX=x+dir*16,tipY=25.6;
    for(let s of [-1,1]){
      const zz=z+s*1.02-.48;
      rod([x-3*dir,4.9,zz],[x-dir,10.4,zz],.31,amber);
      rod([x+2*dir,4.2,zz],[x-dir,10.4,zz],.31,amber);
      rod([x-dir,10.4,zz],[tipX-dir*.8,tipY+.24,zz],.087,ink);
      for(let f of [-1,1])rod([x+dir*(2.91+f*.96),3.24,zz],[tipX+dir*f*.86,tipY,zz],.25,amber);
      for(let j=0;j<13;j++){
        let f=j%2===0?1:-1, xx=x+dir*(2.91+j*1.007),y=3.24+j*1.72;
        rod([xx+dir*f*.92,y,zz],[xx+dir*(1.007-f*.92),y+1.72,zz],.145,j<10?amber:ink);
        rod([xx+dir*f*.92,y,z-1.52],[xx+dir*f*.92,y,z+.57],.14,amber);
      }
      rod([tipX,tipY,zz],[tipX,13,zz],.067,ink);
      rod([tipX,13,zz],[tipX,11.4,z-.48],.081,ink);
    }
    cyl(tipX,tipY,z-.48,1.21,2.6,ink,'plate',half);
    cyl(tipX,11.15,z-.48,.86,.72,ink);
    cyl(tipX,10.6,z-.48,3.67,.67,amber);
    cyl(tipX,10.22,z-.48,3.81,.17,ink);
  }
  // Service hall. The apron and two opposed entrances are both drivable.
  function workshop(x,z){
    flat(x,z,31.6,20.15,0xc9c8be,'plate',0,.025);
    for(const j of [-1,1]){
      const xx=x+j*15.6,zz=z+j*10;
      obstacle(xx,z,.64,20,8);
      box(xx,4,z,.64,8,20,0x809497,'rib');
      box(xx,1.05,z,.75,2.1,20.2,0x576668);
      box(x+j*7.86,8.78,z,16.38,.44,21.3,steel,'rib',0,0,-j*.108);
      box(x,7.49,zz,31.74,1.36,.52,0x35464a);
      face(x,7.7,zz+j*.34,8.8,1.93,sign('SERVICE'),j>0?0:PI);
      flat(x+4*j,z,.19,19.5,amber,'bright',0,.042);
      for(const f of [-1,1]){
        const edge=x+f*13.61;
        box(edge,3.58,zz,4.45,7.16,.58,0x829a9c,'rib');
        obstacle(edge,zz,4.45,.58,7.16);
        box(x+11.33*f,3.37,zz,.46,6.74,.75,amber);
        for(let n=0;n<5;n++)box(x+11.33*f,.66+n*.74,zz,.49,.33,.78,ink);
        rod([x+f*11.3,4.1,zz],[x+f*8.6,6.93,zz],.29,ink);
        box(x+6*f,6.73,zz,3.71,.15,.71,0xffedc5,'bright');
      }
      for(let k=-2;k<=2;k++){
        box(xx,4,z+k*4.6,.93,8.3,.27,ink);
        box(x+11*j,7.96,z+k*4.6,4.77,.15,.37,0xffedd4,'bright');
      }
      // Tool chests, worktop, oxygen bottles, shelves of replacement wheels.
      obstacle(x+j*13.68,z,2.35,15.85,2.41);
      box(x+j*13.76,.86,z-3.14,1.47,1.72,7.11,red);
      box(x+j*13.76,1.8,z-3.14,1.64,.21,7.28,steel);
      for(let n=0;n<5;n++){
        box(x+j*12.99,.37+n*.29,z-3.14,.065,.078,6.7,ink);
        box(x+j*12.94,.48+n*.29,z-2.94,.06,.051,1.74,alu);
        cyl(x+j*13.55,1.94+n*.075,z-2.26+n*.39,.34,.32+n*.15,n%2?blue:alu);
      }
      for(let y of [.27,1.68]) {
        box(x+j*13.64,y,z+5,1.67,.14,6.28,steel);
        for(let k=0;k<5;k++)cyl(x+j*13.58,y+.68,z+2.54+1.19*k,1.16,.57,tire,'dark',0,half);
      }
      for(let k of [2.01,8.01])box(x+j*13.59,1.47,z+k,.22,2.94,.2,steel);
      face(x+j*15.04,4.41,z-1.99,8.62,1.82,sign('WORKSHOP'),-j*half);
    }
    for(let n=-1;n<=1;n++) {
      const zz=z+n*6;
      box(x,7.81,zz,31,.29,.33,ink);
      for(const f of [-1,1]){
        rod([x+14.7*f,7.91,zz],[x,9.41,zz],.24,steel);
        box(x+5*f,7.68,zz,4.16,.16,.44,0xffe8ce,'bright');
      }
    }
  }
  function recycler(){
    const z=-45;
    flat(0,z,16.1,14.75,0x7d8c86,'dirt',0,.03);
    for(let j=-5;j<=5;j++)flat(0,z+j*1.28,14,.044,ink,'dark',0,.043);
    for(let f of [-1,1]){
      flat(f*7.5,z,.38,14.9,lime,'bright',0,.053);
      flat(0,z+f*7.3,15,.21,lime,'bright',0,.053);
      for(let j=-6;j<=6;j++)flat(f*6.3,z+j*1.07,1.61,.45,amber,'plate',f*.55,.054);
      for(let j=0;j<4;j++)flat(f*.96,z+10+2*j,2.52,.57,0xa6e8bb,'stripe',-f*.45,.026);
      for(let g of [-1,1]){
        const xx=f*9.3,zz=z+g*5.85;
        obstacle(xx,zz,1.52,1.52,8);
        box(xx,4,zz,.76,8,.82,amber);
        box(xx,.67,zz,1.5,1.34,1.51,steel);
        for(let k=0;k<4;k++)box(xx,1.53+k*.53,zz,.81,.26,.86,ink);
        box(xx,5.4,zz,.84,1.8,.86,lime,'bright');
        rod([xx,4.3,zz],[xx-2.7*f,7.2,zz],.34,amber);
      }
      box(0,7.78,z+5.85*f,19.5,1.73,.88,ink);
      face(0,7.86,z+6.35*f,8.2,1.96,sign('RECYCLE','#0f3430','#b2ffbf'),f===1?0:PI);
      for(let j of [-1,1]){
        box(6.7*j,7.85,z+6.31*f,4.1,.25,.05,lime,'bright');
        box(6.7*j,7.24,z+6.31*f,4.1,.08,.06,amber);
      }
      box(9.3*f,7.34,z,1.24,.72,12,steel);
      for(let j=-5;j<=5;j++)box(9.3*f,7.44,z+j,.94,.95,.31,amber);
    }
    obstacle(16,z,14.15,3.68,1.75);
    box(16,1.03,z,14,.92,3.6,ink);
    for(let j=-6;j<=6;j++)cyl(16+j,1.46,z,.81,3,steel,'plate',half);
    for(let f of [-1,1]){
      box(16,1.62,z+f*1.79,14,.63,.19,amber);
      for(let j=0;j<5;j++)box(10+j*3,.76,z+f*1.63,.18,1.5,.25,steel);
    }
    obstacle(23,z,5.9,6,8.4);
    box(23,.7,z,5.68,1.43,6,steel);
    box(23,7.24,z,6.24,1.73,6.25,red,'rib');
    for(let f of [-1,1])for(let j of [-1,1])
      box(23+f*2.57,4.12,z+j*2.62,.56,8.21,.57,amber);
    face(23,7.15,z+3.16,4.78,1.07,sign('SHEAR  04'));
    let head=null;
    import('three/addons/loaders/GLTFLoader.js').then(({GLTFLoader})=>{
      new GLTFLoader().load(new URL('../models/world-baler.glb',import.meta.url).href,gltf=>{
        head=gltf.scene;head.position.set(23,4.51,z);group.add(head);
        head.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true;});
      });
    });
    const parcel=new T.Mesh(shapes.box,mats.rib);parcel.scale.set(2.25,.8,2.18);
    parcel.castShadow=true;parcel.visible=false;group.add(parcel);
    let phase=0;
    anim.push((dt,t,active)=>{
      if(active)phase+=dt;
      const f=(phase%1.7)/1.7;
      if(head) head.position.y=active?4.51-1.79*Math.max(0,Math.sin((f-.67)*PI/.33)):4.51;
      parcel.visible=!!active;parcel.position.set(10+13*Math.min(1,f/.73),2.24,z);
      parcel.scale.y=f<.78?.8:.27;
    });
  }
  if(id===0){
    recycler();
    // Two silhouettes frame the working lane on the way in and out.
    crane(-26,-32,1);crane(31,38,-1);
    shed(-38,-68,42,19,10,blue,'IRONWORKS');
    shed(42,23,36,14,10,0xac553b,'FERRO  /  01');
    shed(46,-73,50,18,12,0x789792,'BREAKERS');
    workshop(-55,34);
    for(let q of [-1,1]){
      for(let k=0;k<3;k++)wrecks(-q*(21+r()*2),-20+k*(-2.75),2+Math.floor(r()*3));
      for(let i=0;i<3;i++)wrecks(q*(20+r()*2),17+2.9*i,2+Math.floor(r()*3));
      heap(31*q,-16,11);
      heap(22*q,32,9);
      if(q===-1)for(let j=0;j<3;j++)container(-38,2.59*j,18,pick(paint));
      container(28*q,0,-53,pick(paint));container(28*q,2.61,-53,pick(paint));
      for (let i=0;i<3;i++)tank(q*(57+i*10),-22,13+r()*6,8);
      for (let i=0;i<3;i++)stack(q*(64+i*7),-100,26+r()*18);
      for(let j=0;j<3;j++)container(19*q,j*2.62,-14.5,pick(paint));
      poles(15*q,-104,0,28,8);
      for(let j=0;j<7;j++)grass(q*(9+6*r()),r()*154-76,2);
      for(let i=0;i<6;i++){
        const x=q*(42+i*12),z=56+7*r();
        if(r()<.42)heap(x,z,10,21);
        else {container(x,0,z,pick(paint));container(x,2.65,z,pick(paint));}
      }
      for(let j=0;j<4;j++)heap(q*(76+r()*7),-44+31*j+(j===1?-9:0),9,21);
    }
    // The overpass and the strip of compacted shells mark the south apron.
    truss(0,92,32,7,12,0x9a7152);
    face(0,13,88.35,11.25,2.38,sign('SCRAP  /  01'),PI);
    for(let i=0;i<4;i++){
      wrecks(16.7+i*5.26,13.85,3+Math.floor(r()*3));
      wrecks(16.8+i*5.17,44+2*r(),2+Math.floor(r()*3));
    }
    for(let j=0;j<3;j++){
      wrecks(14.1,26+j*2.85,3+j);
      heap(14.4,39+j*4,5,17);
    }
    heap(25.5,28.9,8.7,38);
    shed(51,92,39,18,12,blue,'METALS');
    shed(-54,92,40,19,11,0xab9980,'SORT  /  03');
    for(let i=0;i<3;i++){tank(-28-i*9,67,11+i*2,8);stack(72+i*8,76,27+i*5);}
    // Lattice pylon beyond the scale, with suspended transmission lines.
    for(let side of [-1,1]){
      const x=side*25,z=-109;
      obstacle(x,z,7.4,6.2,30);
      for(let a of [-1,1]){
        for(let b of [-1,1]) {
          rod([x+3.5*a,0,z+b*2.91],[x+.85*a,27,z+b*1.03],.29,steel);
          for(let k=0;k<9;k++){
            const y=k*3;
            rod([x+a*(3.5-.099*y),y,z+b*(2.91-.07*y)],
                [x-a*(3.5-.099*(y+3)),y+3,z+b*(2.91-.07*(y+3))],.126,steel);
          }
        }
        for(let k of [18,24]){
          rod([x,k+2.41,z],[x+6*a,k,z],.23,steel);
          box(x+a*3,k,z,6,.31,.59,steel);
          cyl(x+5.56*a,k-.82,z,.31,1.62,ink);
          if(side===1)wire([x+5.56*a,k-1.63,z],[x-50+5.56*a,k-1.63,z],2.41);
        }
      }
    }
  }
  function depot(){
    const z=-45;
    flat(0,z,15.5,13,0x658b7b,'dirt',0,.024);
    const lit=sign('RECYCLE','#0f3430','#b2ffbf'),dark=sign('FOR SALE','#31271e','#f2c881');
    const panel=new T.Mesh(shapes.plane,dark);
    const back=panel.clone();panel.scale.set(8,1.72,1);back.scale.copy(panel.scale);
    panel.position.set(0,7.35,z+.74);back.position.set(0,7.35,z-.74);back.rotation.y=PI;
    group.add(panel,back);
    status=owned=>{panel.material=back.material=owned?lit:dark;};
    for(let f of [-1,1]){
      flat(7.45*f,z,.25,13,lime,'bright',0,.042);
      flat(0,z+6.4*f,15,.2,lime,'bright',0,.042);
      obstacle(9*f,z,1.35,1.4,8);
      box(9*f,3.6,z,1,7.2,1,amber);
      box(9*f,4.9,z,1.03,1.36,1.03,lime,'bright');
      box(9*f,.7,z,1.35,1.4,1.4,steel);
      rod([9*f,4.1,z],[6.3*f,7,z],.33,amber);

      box(6.55*f,7.42,z,3.45,.15,1.42,lime,'bright');
      for(let i=0;i<3;i++)flat(f*1,z+10+2*i,2.3,.46,lime,'stripe',-f*.45,.026);
    }
    box(0,7.36,z,19.1,1.26,1.32,ink);
  }
  function railway(x){
    for(let j=-116;j<120;j+=2.2)box(x,.03,j,4.1,.11,.4,0x483a30);
    for(let f of [-1,1])box(x+f*1.24,.104,0,.18,.21,239,steel);
    for(let j=0;j<4;j++){
      const z=-83+j*15,c=pick(paint);
      obstacle(x,z,3.72,14.47,4.54);
      box(x,1.11,z,3.72,.48,14.47,ink);box(x,2.93,z,3.46,3.16,14.29,c,'rib');
      for(let f of [-1,1])for(let g of [-1,1])
        cyl(x+f*1.64,.65,z+g*4.81,1.05,.49,ink,'dark',0,half);
      box(x,4.52,z,3.62,.17,14.37,steel);
    }
  }
  function conifer(x,z,h){
    cyl(x,h*.29,z,.36,h*.57,0x5a4738);
    obstacle(x,z,.56,.61,h*.62,false);
    flat(x,z,4.8,4.8,0xffffff,'shade',0,.026);
    const turn=r()*PI;
    for(let i=0;i<3;i++)face(x,h*.49,z,h*.54,h,id===8?'frost':'fir',turn+i*PI/3);
  }
  function boulder(x,z,w,h,c){
    obstacle(x,z,w*.79,w*.8,h*.9);
    add(shapes.rock,'dirt',c,x,h*.25,z,w,h*1.37,w,r()*.32,r()*PI,r()*.23);
  }
  function truss(x,z,w,d,h,c=amber){
    for(let f of [-1,1])for(let j of [-1,1]){
      const xx=x+w*.5*f, zz=z+d*.5*j;
      obstacle(xx,zz,1.12,1.12,h);
      box(xx,h*.5,zz,1.12,h,1.12,c);box(xx,h-1,zz,1.29,1.5,1.29,steel);
      rod([xx,h*.56,zz],[xx-f*w*.17,h,zz],.51,c);
      if(f>0){
        box(x,h,zz,w+1.8,.86,1.1,c);
        box(x,h+3,zz,w+1.82,.38,.42,c);
        for(let k=0;k<10;k++)rod([x+w*(k/10-.5),h+(k%2)*3,zz],[x+w*((k+1)/10-.5),h+3-(k%2)*3,zz],.27,c);
      }
      if(j>0)box(xx,h,z,1.16,.86,d,c);
    }
  }
  function tower(x,z,w,h,c,garage=false){
    const windows=garage?ink:pick([pane,0x395159,0x233339]);
    obstacle(x,z,w,w,h);
    flat(x,z,w+8,w+8,alu,'plate',0,.013);
    box(x,h*.5,z,w,h,w,c);
    box(x,h+.36,z,w+1,.74,w+1,steel);
    box(x+.1*w,h+1.9,z,w*.4,3.8,w*.4,steel,'rib');
    box(x,2.17,z,w+.33,4.38,w+.36,pane,'glass');
    for(let f of [-1,1]){
      for(let i=6;i<h-1;i+=3.9) {
        box(x+f*w*.5,i,z,.23,garage?3.01:2.32,w-.8,windows,'glass');
        box(x,i,z+f*w*.5,w-.76,garage?3.01:2.32,.23,windows,'glass');
      }
      for(let j=-w/2+.5;j<=w/2;j+=garage?6.75:3.68){
        box(x+f*w*.5,h/2,z+j,.81,h,.62,c);
        box(x+j,h/2,z+f*w*.5,.62,h,.81,c);
      }
      face(x,4.7,z+f*(w*.5+.58),9.1,1.82,sign(garage?'PARK  /  P':pick(['ATLAS','NOVA','CENTRAL']),'#274853','#faf2d3'),f===1?0:PI);
    }
  }
  function plane(x,z,scale,paint){
    const s=scale;
    obstacle(x,z,5.19*s,37*s,5.96*s);
    cyl(x,4.72*s,z,5.44*s,30*s,cream,'plate',half);
    for(let j of [-1,1]){
      add(shapes.rock,'plate',cream,x,4.67*s,z+15*j*s,5.55*s,5.54*s,9*s);
      box(x+10*j*s,3.79*s,z-3.45*s,18.34*s,.56*s,4.14*s,paint,'plate',0,.42*j);
      box(x+5.1*j*s,5.53*s,z-15*s,8.4*s,.47*s,2.77*s,paint,'plate',0,.25*j);
      cyl(x+7.62*j*s,2.35*s,z-1*s,2.52*s,4.96*s,paint,'plate',half);
      cyl(x+7.62*j*s,2.35*s,z+1.52*s,2.04*s,.15*s,ink,'dark',half);
      obstacle(x+7.62*j*s,z-1*s,2.52*s,5*s,3.42*s);
      for(let i=0;i<12;i++)box(x+j*2.64*s,5.21*s,z+(-12+i*2.14)*s,.17*s,.72*s,1.23*s,pane,'glass');
      box(x+j*2.61*s,4.12*s,z,.17*s,.45*s,29.4*s,paint);
      cyl(x+j*2*s,1.34*s,z-3*s,.28*s,2.68*s,steel);
      cyl(x+j*2*s,.64*s,z-3*s,1.22*s,.72*s,tire,'dark',0,half);
    }
    box(x,8.26*s,z-15*s,.47*s,8.06*s,3.92*s,paint,'plate',-.39);
    box(x,5.68*s,z+17.58*s,3.41*s,.85*s,1.44*s,pane,'glass');
    cyl(x,1.52*s,z+13*s,.26*s,3.04*s,steel);
    cyl(x,.53*s,z+13*s,1.08*s,.68*s,tire,'dark',0,half);
  }
  function house(x,z){
    const c=pick([0xdbc397,0xe4d6b7,0x82a4aa,0x9f795e]);
    obstacle(x,z,16,12,6);
    flat(x,z,29,24,0x849058,'dirt');
    flat(x+4,z+9.5,7.5,9.4,0xc6c5c3,'plate',0,.023);
    box(x,2.34,z,16,4.68,12,c);
    box(x,2,z+6,6.2,3.72,.19,cream,'rib');
    box(x+4,2,z+6,7.12,3.99,.22,0xc9bdb0,'rib');
    box(x-6,1.88,z+6,1.86,3.5,.28,ink);
    for(let j of [-1,1]){
      box(x+4*j,5.36,z,9.05,.39,13.5,0x663e2d,'rib',0,0,-j*.27);
      box(x+8*j,2.66,z,.19,1.61,4.18,pane,'glass');
      box(x+j*4.25,2.48,z-6,3.03,1.46,.26,pane,'glass');
    }
    box(x-2.5,2.4,z+6.22,3.14,1.62,.22,pane,'glass');
    box(x+5.4,5.6,z-2,1.22,3,1.29,rust);
    conifer(x-10,z+1,5+r()*6);
  }
  function conveyor(x,z,length,h){
    const top=[x,h,z-length/2],low=[x,1.5,z+length/2];
    obstacle(x,z,4.3,length,h);
    rod(low,top,2.71,ink);
    for(let f of [-1,1]){
      rod([x+f*1.68,2,z+length/2],[x+f*1.68,h+1,z-length/2],.58,amber);
      for(let k=0;k<7;k++){
        const y=1.45+k*h/7;
        box(x+f*1.4,y*.5,z+length/2-k*length/7,.26,y,.26,amber);
      }
    }
  }
  function haulTruck(x,z){
    obstacle(x,z,8,13,7);
    box(x,2.57,z,6.7,1.92,12.53,amber);
    box(x+1.77,4.75,z+4.57,3,2.75,3.44,amber);
    box(x+1.77,5.23,z+4.58,3.16,1.31,3.59,pane,'glass');
    box(x,3.67,z+6,6.85,2.28,1,ink,'rib');
    box(x,4.42,z-1.23,7.73,.75,9.82,amber,'plate',.11);
    for(let j of [-1,1]){
      box(x+j*3.74,5.37,z-1.23,.39,2.63,10.32,amber,'rib',.11);
      for(let k of [-4,-.85,4.2]){
        cyl(x+j*3.37,1.77,z+k,3.52,1.41,tire,'dark',0,half);
        cyl(x+j*4.11,1.77,z+k,1.75,.14,amber,'plate',0,half);
      }
    }
  }
  if(id!==0)depot();
  if(id===1){
    railway(-41);crane(46,-23,-1);
    shed(-77,49,45,23,13,0xad7e58,'MILL  /  12');
    shed(49,78,49,25,15,0x879b9e,'FOUNDRY');
    for(let i=0;i<4;i++){
      stack(64+i*9,-69,39+8*r());
      tank(71+i*11,-42,13+6*r(),9);
      tank(-76,-72+i*12,15,10);
      heap(-26,26+i*21,9,24);
      if(i===0)for(let j=0;j<3;j++)cyl(-65,5.6+j*1.5,-37,1.18,72,j===2?rust:steel,'plate',half);
    }
    for(let i=0;i<5;i++){
      const z=-72+i*16;
      obstacle(-65,z,3.2,1.42,9);
      box(-65,4.45,z,3.2,8.9,1.42,ink);
    }
    conveyor(52,33,32,11);conveyor(34,-69,35,13);truss(-41,43,19,29,11,red);
    poles(15,-96,0,32,7);
  }
  if(id===2){
    for(let x of [-88,-36,36,88])for(let z of [-87,-34,34,87]) {
      if(x===36&&z===34) {
        flat(x,z,39,39,0x6b8c4d,'dirt');
        for(let j=0;j<18;j++)conifer(x+(r()-.5)*33,z+(r()-.5)*33,6+r()*7);
      }
      else tower(x,z,25+r()*10,z===-34?13:20+r()*39,pick([alu,cream,steel,0xa98772]),z===-34);
    }
    for(const f of [-1,1])for(let j=-6;j<=6;j++){
      flat(f*12,j*1.02,3.2,.53,cream,'stripe');
      flat(j*1.02,f*12,.53,3.2,cream,'stripe');
    }
    for(let j of [-1,1])for(let i=-3;i<=3;i++){
      const x=14*j,z=30*i+14;
      obstacle(x,z,.32,.32,7,false);
      cyl(x,3.44,z,.24,6.88,steel);rod([x,6.7,z],[x-3*j,7.3,z],.17,steel);
      box(x-3*j,7.23,z,1.4,.23,.6,ink);
      box(x-3*j,7.09,z,1.23,.08,.58,cream,'bright');
    }
  }
  if(id===3){
    // Flooded slip with shallow margins, barge and dock machinery.
    for(let j of [-1,1])flat(73,62*j,84,106,0xc3e8f4,'water',0,.045);
    flat(73,0,84,17.4,0x787b7f,'plate',0,.005);
    for(const j of [-1,1])flat(73,j*7.17,84,.21,amber,'stripe',0,.018);
    for(let f of [-1,1]){
      box(76,.87,f*57,18.5,2.69,63,0x6d3c31);
      obstacle(76,f*57,18.5,63,3.57);
      box(76,2.27,f*57,18.88,.56,63.4,steel);
      box(76,5.1,f*84,14,5.45,8,cream);
      box(76,6.29,f*84,14.19,1.47,8.28,pane,'glass');
      cyl(76,10,f*84,.48,5.74,steel);
      for(let j=0;j<5;j++)container(76,2.55,f*(33+j*9),pick(paint));
      truss(46,49*f,45,18,19,red);
      box(45,20,f*49,8,3,19,amber);
      for(let j of [-1,1])rod([46,19,49*f+j*4],[46,8,49*f+j*4],.13,ink);
      box(46,8,49*f,4,.48,10,amber);
      for(let i=0;i<10;i++){
        const x=-32-(i%5)*15,z=f*(20+Math.floor(i/5)*8);
        for(let k=0;k<1+Math.floor(r()*3);k++)container(x,k*2.64,z,pick(paint));
      }
      shed(-63,f*79,56,23,12,blue,'PORT  /  4');
    }
    for(let j=-9;j<=9;j++)if(Math.abs(j)>1){
      cyl(31,1,j*12,1.22,2,ink);obstacle(31,j*12,1.2,1.2,2);
      cyl(31,2,j*12,1.37,.24,amber);
    }
    const water=mats.water;
    anim.push((dt,t)=>{water.bumpScale=.017+Math.sin(t*1.4)*.008;});
  }
  if(id===4){
    for(let j=0;j<19;j++) {
      const x=(j%2?1:-1)*(26+r()*76),z=(j%3?1:-1)*(27+r()*68);
      boulder(x,z,6+15*r(),5+13*r(),0xf6b477);grass(x-5,z);
    }
    for(let j of [-1,1]) {
      poles(j*15,-91,0,31,7);
      for(let k=0;k<4;k++)wrecks(j*35,34+k*4,1);
    }
    shed(47,-66,23,13,7,0xd49d69,'FUEL  /  5');
    for(const j of [-1,1]){
      box(49+j*6,2.53,-45,.38,5.03,.39,red);obstacle(49+j*6,-45,.67,.67,5.03);
      box(49+j*6,.89,-45,1.42,1.74,.89,red);
      box(49+j*6,1.59,-45,1.23,.78,.92,ink);
    }
    box(49,5.29,-45,22,.76,9,cream);
    box(49,5.61,-45,22.2,.32,9.15,red);
    stack(84,-82,26);tank(73,-68);
  }
  if(id===5){
    railway(-31);truss(-31,55,12,35,9,0x7c4339);
    shed(56,-55,46,24,9,0xa35237,'RAILWORKS');
    for(let j of [-1,1]){
      for(let k=0;k<10;k++){
        const x=j*(67+r()*32),z=(k<5?-1:1)*(24+(k%5)*18);
        boulder(x,z,22+r()*12,10+r()*27,0xc6bcb3);
        conifer(x-17*j,z,9+r()*6);
      }
      if(j===1)for(let k=0;k<7;k++)conifer(32+21*r(),24+10*k,8+r()*8);
      box(-31+j*5,5,97,4,10,25,steel);obstacle(-31+j*5,97,4,25,10);
    }
    box(-31,10.33,97,15,3.1,25,steel);
    face(-31,9.44,84.4,7.62,1.39,sign('BORE  7'),PI);
  }
  if(id===6){
    for(let x of [-86,-51,-24,24,51,86])for(let z of [-83,-41,26,70]){
      if(x===-24||x===24){if(z===-41)continue;}
      house(x,z);
    }
    poles(-85,-18,34,0,6);
  }
  if(id===7){
    for(let f of [-1,1]){
      shed(59*f,-86,61,23,12,alu,f<0?'HANGAR  01':'HANGAR  02');
      for(let j=0;j<3;j++)plane(f*(43+41*(j%2)),j===0?-42:(j===1?46:80),.82+r()*.28,pick([blue,red,amber]));
      for(let j=-6;j<=6;j++) {
        box(11.4*f,.11,j*16,.32,.22,.42,0x66bfff,'bright');
      }
      for(let j=0;j<12;j++)flat(f*10,-111+j*19,.32,9.1,cream);
      for(let j=0;j<8;j++)flat(f*(1.04+1.29*j),97,.61,13.6,cream);
    }
  }
  if(id===8){
    for(let f of [-1,1]){
      shed(f*48,57,39,26,10,0x8c9ca8,'ARCTIC');
      for(let g of [-1,1])box(f*48+g*9.75,12.41,57,20.8,.39,27,0xe4f1fa,'plate',0,0,-g*.21);
      for(let j=0;j<9;j++){
        boulder(f*(78+21*r()),-86+j*21,8+r()*13,4+r()*8,0xf3fbff);
        conifer(f*(66+r()*18),-90+j*22,8+7*r());
      }
      for(let j=0;j<4;j++)tank(f*(29+j*10),-56,12+r()*5,8);
      wrecks(f*24,-22,2);
    }
    poles(17,-95,0,30,7);
  }
  if(id===9){
    // A level service bore through the upper benches, with a continuous
    // 14 m opening and a return lane round the outer edge.
    for(let i=0;i<5;i++){
      const x=69.4+9.36*i;
      for(const f of [-1,1]){
        const z=-52+f*6.73;
        box(x,3.34,z,.68,6.7,.61,steel);
        box(x,1.4,z,.74,2.8,.67,amber);
        for(let k=0;k<4;k++)box(x,.36+k*.66,z,.77,.27,.69,ink);
        rod([x,4.74,z],[x,6.53,z-1.79*f],.35,steel);
      }
      box(x,6.71,-52,.88,.48,14.26,steel);
      box(x,6.41,-52,.71,.13,4.14,0xffe7a4,'bright');
    }
    face(69.01,7.55,-52,8.33,1.76,sign('BORE  /  09'),-half);
    flat(87.7,-52,41,14,0x8c8379,'plate',0,.013);
    for(const f of [-1,1])flat(87.7,-52+f*5.52,43,.22,amber,'bright',0,.023);

    for(let f of [-1,1]){
      for(let j=0;j<3;j++){
        const x=f*(76+j*12),h=6+j*6;
        for(let k of [-58,58]){
          const tunnel=f===1&&k<0;
          if(tunnel){
            for(const [a,b] of [[-100.5,-59],[-45,-15.5]]){
              box(x,h*.5,(a+b)/2,13,h,b-a,0xb77b4e,'dirt');
              obstacle(x,(a+b)/2,13,b-a,h,false);
            }
            const crown=Math.max(9,h);
            box(x,3.5+crown/2,-52,13,crown-7,14,0xb77b4e,'dirt');
          }else{
            box(x,h*.5,k,13,h,85,0xb77b4e,'dirt');obstacle(x,k,13,85,h,false);
          }
          for(let i=0;i<6;i++){
            const z=k-37+14*i;
            add(shapes.rock,'dirt',0xe6aa76,x,tunnel&&Math.abs(z+52)<14?Math.max(h,16):h,z,12,5+r()*8,15,r()*.35,r()*PI);
          }
        }
      }
      conveyor(32*f,-56,46,16);haulTruck(27*f,31);heap(f*31,-83,13,38);
    }
    crane(-42,73,1);shed(43,88,35,24,13,rust,'ORE  /  09');
    haulTruck(54,53);tank(-58,-74,19,9);
  }

  const levels=[];
  // Place broad silhouettes first so sectors can drop trim without rebuilding
  // buffers or issuing separate draws as the camera moves between districts.
  for(const {geometry,material,m,c} of batches.values()){
    const mesh=new T.InstancedMesh(geometry,material,m.length);
    let lo=0,hi=m.length-1;
    for(let i=0;i<m.length;i++){
      const e=m[i].elements;
      const sizeSq=e[0]**2+e[1]**2+e[2]**2+e[4]**2+e[5]**2+e[6]**2+e[8]**2+e[9]**2+e[10]**2;
      const major=geometry===road||sizeSq>7.2;
      const at=major?lo++:hi--;
      mesh.setMatrixAt(at,m[i]);mesh.setColorAt(at,new T.Color(c[i]));
    }
    mesh.computeBoundingSphere();
    levels.push([mesh,m.length,lo]);
    mesh.castShadow=geometry!==road&&geometry!==shapes.plane;
    mesh.receiveShadow=material!==mats.shade&&material!==mats.bright;
    group.add(mesh);
  }
  let full=true;
  function setDetail(active){
    if(full===active)return;
    full=active;
    for(const [mesh,n,coarse] of levels){
      mesh.count=active?n:coarse;
      mesh.visible=mesh.count>0;
    }
  }
  return {group,anim,ox,oz,status,setDetail};
}

// Concentric terrain strips use continuous periodic octaves for an unbroken
// horizon. The darker seams follow rock strata rather than triangle edges.
function ridge(seed){
  const r=seeded(seed),geo=new T.BufferGeometry(),pts=[],colors=[],indices=[],uv=[];
  const n=320,rings=17;
  const phase=Array.from({length:10},()=>r()*6.28);
  const sin=Math.sin,cos=Math.cos;
  const stone=new T.Color(0x695d53),slate=new T.Color(0x475566),dust=new T.Color(0x988779);
  for(let j=0;j<rings;j++)for(let i=0;i<n;i++){
    const a=i*2*PI/n;
    const t=j/(rings-1),d=156+137*t+r()*3;
    const b=a+.04*sin(7*a+2*t)+.13*t;
    const high=31+8*sin(3*b+phase[0])+14*sin(6*b+phase[1])+6*cos(13*b+phase[2])+3*sin(33*b+phase[5]);
    const lower=14+5*sin(7*b+phase[7])+4*cos(12*b+phase[4])+2*sin(24*b+phase[8]);
    const ledge=Math.abs(sin(21*b+phase[3]+1.7*t))+Math.abs(sin(38*b+phase[9]-1.5*t))*.52;
    const face=1-Math.abs(t-.71+.09*sin(5*a+phase[2]))*2.46;
    const hill=1-Math.abs(t-.34+.07*cos(9*a))*3.4;
    const y=Math.max(0,(high+ledge*6)*face,(lower+ledge*4)*hill)
      +r()*2.5+t*4.7-(j===0?6:0);
    const band=.8+.18*sin(y*2+4*cos(6*a))+.16*r();
    const c=dust.clone().lerp(stone,Math.min(1,y/21)).lerp(slate,Math.min(.9,t*t)).multiplyScalar(band);
    pts.push(cos(a)*d,y,sin(a)*d);colors.push(1.31*c.r,1.31*c.g,1.31*c.b);
    uv.push(cos(a)*d/59+sin(a)*d/37,y/51+d/96);
    if(j>0){
      const p=j*n+i,q=j*n+(i+1)%n;
      indices.push(p-n,q-n,p,p,q-n,q);
    }
  }
  geo.setIndex(indices);geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.computeVertexNormals();
  return new T.Mesh(geo,new T.MeshLambertMaterial({map:getSurfaces().strata,vertexColors:true,side:T.DoubleSide,fog:false,emissive:0x515a63}));
}
export function makeWorld(scene,seed=127){
  const root=new T.Group(),blocks=[],areas=[],mountains=ridge(seed);
  scene.add(root); root.add(mountains);
  const apron=new T.Mesh(new T.PlaneGeometry(2400,1400),new T.MeshLambertMaterial({color:0x99816a}));
  apron.rotation.x=-half;apron.position.set(480,-.08,-120);root.add(apron);
  for(let id=0;id<10;id++)areas.push(district(root,id,seed,blocks));
  function update(dt,x,z,time,processing){
    mountains.position.set(x,0,z);
    for(const {group,anim,ox,oz,setDetail} of areas){
      const dx=Math.max(0,Math.abs(ox-x)-120),dz=Math.max(0,Math.abs(oz-z)-120);
      group.visible=dx*dx+dz*dz<158*158;
      if(group.visible)setDetail(dx*dx+dz*dz<79*79);
      if(group.visible)for(const f of anim)f(dt,time,processing);
    }
  }
  update(0,0,0,0,false);
  const setFacilities=(facilities=[])=>areas.forEach((area,i)=>area.status?.(facilities.includes(i)));
  return {blocks,root,update,setFacilities};
}
