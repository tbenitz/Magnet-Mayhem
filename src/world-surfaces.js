// Tiled aggregate, tire wear, corrugation and stencilled signage.
// Built once per session. Colour and relief share the same noise and seam locations.
import * as T from 'three';

export function seeded(n) {
  return () => ((n = Math.imul(n, 1664525) + 1013904223 | 0) >>> 0) / 4294967296;
}
function canvas(w,h=w) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c.getContext('2d',{ willReadFrequently:true });
}
function texture(ctx, color=true) {
  const t = new T.CanvasTexture(ctx.canvas);
  t.wrapS=t.wrapT=T.RepeatWrapping;
  if(color) t.colorSpace=T.SRGBColorSpace;
  t.anisotropy=4;
  return t;
}
function stroke(ctx, p, w, color) {
  ctx.strokeStyle=color; ctx.lineWidth=w;
  ctx.beginPath();ctx.moveTo(...p[0]);
  for(let i=1;i<p.length;i++)ctx.lineTo(...p[i]);
  ctx.stroke();
}
function weather(size,r,metal=false) {
  const a=canvas(size), tmp=canvas(size);
  tmp.fillStyle='#808080'; tmp.fillRect(0,0,size,size);
  for(let k=4;k<=size;k*=2){
    const layer=canvas(k), values=layer.createImageData(k,k);
    for(let j=0;j<values.data.length;j+=4){
      values.data[j]=values.data[j+1]=values.data[j+2]=r()*255;
      values.data[j+3]=255;
    }
    layer.putImageData(values,0,0);
    tmp.globalAlpha= k===size ? .117 : .165;
    // Tile at the edges to keep the octave continuous at the repeat boundary.
    tmp.drawImage(layer.canvas,0,0,size,size);
  }
  const pixels=tmp.getImageData(0,0,size,size), data=pixels.data;
  for(let i=0;i<data.length;i+=4) {
    const n=data[i]-127;
    if(metal) {
      const oxide=Math.min(1,Math.max(0,(n-19)/20));
      data[i]=226+n*.63-42*oxide;
      data[i+1]=223+n*.64-98*oxide;
      data[i+2]=218+n*.69-134*oxide;
    }else{
      const dust=Math.min(1,Math.max(0,n/34)),v=110+n*.79+r()*17;
      data[i]=v+25*dust;data[i+1]=v-2+9*dust;data[i+2]=v-6-7*dust;
    }
  }
  a.putImageData(pixels,0,0);
  if(metal) {
    for(let i=0;i<250;i++){
      let x=r()*size,y=r()*size,w=r()*4;
      stroke(a,[[x,y],[x,y+15+r()*85]],w,'rgba(65,33,12,'+r()*.29+')');
    }
    for(let i=0;i<2000;i++){
      a.fillStyle=r()>.5?'#42170749':'#fff9e660';
      a.fillRect(size*r(),size*r(),1+r()*4,1+r());
    }
  }else{
    for(let i=0;i<42;i++){
      let x=r()*size,y=r()*size,ang=r()*Math.PI*2,p=[[x,y]];
      for(let k=0;k<4+r()*29;k++){
        ang+=r()*.98-.49;
        x+=Math.cos(ang)*(3+r()*12);y+=Math.sin(ang)*(3+r()*13);
        p.push([x,y]);
        if(r()<.2)stroke(a,[[x,y],[x+r()*23-14,y+r()*22-14]],.95,'#25160766');
      }
      stroke(a,p,r()*6+2,'#241a141a');stroke(a,p,.6+r()*1.6,'#25170970');
    }
    for(let i=0;i<9000;i++) {
      const x=r()*size,y=r()*size,w=.9+(r()**5)*4;
      a.fillStyle=r()<.4?'#201b1985':'#fbebd369';a.fillRect(x,y,w,w*.6);
      a.fillStyle='#0c0d0e33';a.fillRect(x,y+w*.56,w,1);
    }
    for(let i=0;i<4;i++){
      const x=r()*size;
      for (let j=0;j<13;j++) {
        const off=x+j*1.5;
        stroke(a,[[off,0],[off,size]],1.6,'rgba(35,28,21,'+r()*.17+')');
      }
    }
  }
  const source=a.getImageData(0,0,size,size).data,b=canvas(size),field=b.createImageData(size,size);
  for(let i=0;i<source.length;i+=4){
    const v=source[i];
    field.data[i]=v;
    field.data[i+1]=metal ? 96+v*.42 : 187+v*.37;
    field.data[i+2]=metal ? v*.77 : 0;
    field.data[i+3]=255;
  }
  b.putImageData(field,0,0);
  return [texture(a),texture(b,false),a,b];
}
function pineTexture(r,frost){
  const ctx=canvas(256,512);
  stroke(ctx,[[128,512],[128,54]],6,'#503d30');
  for(let i=0;i<218;i++){
    const t=1-i/222,y=7+t*417,side=i%2===0?1:-1;
    const width=side*(2+r()*9+t*(37+r()*73)),dy=4+r()*t*32;
    const bx=128+width,by=y+dy;
    stroke(ctx,[[128,y],[bx,by]],2,'#303a29');
    for(let k=0;k<34;k++){
      const p=k/34,x=128+width*p,yy=y+p*dy;
      const reach=(4+r()*15)*(.98-t*.25)*(1.4-p);
      const dark=r()<.52?'#223328':'#36462d';
      stroke(ctx,[[x,yy],[x+side*reach*.64,yy+reach]],2.3,dark);
      stroke(ctx,[[x,yy],[x+side*reach*.54,yy-reach*.72]],2.3,r()<.5?'#506339':'#3e5030');
      if(frost&&r()<.55)stroke(ctx,[[x,yy-4],[x+side*5,yy-reach*.8-4]],3.8,r()<.52?'#cbd9d9':'#e0e8ed');
    }
  }
  return new T.MeshLambertMaterial({map:texture(ctx),alphaTest:.45,side:T.DoubleSide});
}
function surfaceSet(){
  const r=seeded(8820),road=weather(1024,r),paint=weather(512,r,true);
  const rib=canvas(512),relief=canvas(512);
  rib.drawImage(paint[2].canvas,0,0);
  relief.drawImage(paint[3].canvas,0,0);
  for(let x=0;x<512;x+=16) {
    rib.fillStyle='#140c064d'; rib.fillRect(x,0,5,512);
    rib.fillStyle='#fff4df78';rib.fillRect(x+5,0,1,512);
    relief.fillStyle='#459f81';relief.fillRect(x,0,5,512);
  }
  for(let y=0;y<512;y+=124){
    rib.fillStyle='#20140377';rib.fillRect(0,y,512,1);
    for (let x=7;x<512;x+=32) rib.fillRect(x,y+5,2,2);
  }
  const sh=canvas(128);
  const g=sh.createRadialGradient(64,64,0,64,64,64);
  g.addColorStop(0,'#17110af2');g.addColorStop(.57,'#17110ac0');g.addColorStop(1,'#17110a00');
  sh.fillStyle=g;sh.fillRect(0,0,128,128);
  const grass=canvas(128);
  for(let j=0;j<120;j++){
    const x=r()*126,y=(r()**1.5)*112;
    stroke(grass,[[52+r()*24,130],[45+r()*38,107],[x,y+14],[x+r()*13-7,y]],.7+r()*2.3,r()>.5?'#c6a16a':'#766541');
  }
  // Layer horizontal seams over finer gravel, with an anisotropic warp so
  // distant folds do not read as regularly spaced bands.
  const ridge=canvas(512), rock=road[2].getImageData(0,0,512,512);
  for(let y=0;y<512;y++){
    let line=r()*18-9;
    for(let x=0;x<512;x++){
      const j=(y*512+x)*4;
      const v=rock.data[j];
      line=.96*line+4*(r()-.5);
      const color=204+(v-129)*1.25+line+15*Math.cos((y+v*.1)*.39);
      rock.data[j]=rock.data[j+1]=rock.data[j+2]=color;
    }
  }
  ridge.putImageData(rock,0,0);
  const asphalt=new T.MeshStandardMaterial({map:road[0],bumpMap:road[1],bumpScale:.008,roughnessMap:road[1],roughness:1});
  const steel=(map,rough)=>new T.MeshStandardMaterial({map,bumpMap:rough,bumpScale:.007,roughnessMap:rough,metalnessMap:rough,metalness:.6,roughness:1});
  const mats={
    fir:pineTexture(r,false),frost:pineTexture(r,true),
    ice:new T.MeshStandardMaterial({map:paint[0],bumpMap:road[1],bumpScale:.006,roughnessMap:road[1],roughness:.48,metalness:.21}),
    deck:asphalt, plate:steel(paint[0],paint[1]),rib:steel(texture(rib),texture(relief,false)),
    dark:new T.MeshStandardMaterial({roughness:.68,metalness:.33}),
    glass:new T.MeshStandardMaterial({metalness:.6,roughness:.18}),
    bright:new T.MeshBasicMaterial({color:0xffffff}),
    shade:new T.MeshBasicMaterial({map:texture(sh),transparent:true,depthWrite:false,opacity:.86}),
    weed:new T.MeshBasicMaterial({map:texture(grass),alphaTest:.36,side:T.DoubleSide}),
    stripe:new T.MeshStandardMaterial({map:paint[0],alphaMap:paint[1],transparent:true,opacity:.78,depthWrite:false}),
    dirt:new T.MeshStandardMaterial({map:road[0],roughness:1}),
    water:new T.MeshStandardMaterial({color:0x84bdcb,bumpMap:road[1],bumpScale:.024,roughness:.23,metalness:.52}),
  };
  const labels=new Map();
  function sign(label,bg='#162328',fg='#ffca45') {
    const key=[label,bg,fg].join('|');
    if(labels.has(key))return labels.get(key);
    const a=canvas(512,112);
    a.fillStyle=bg;a.fillRect(0,0,512,112);
    a.strokeStyle=fg;a.lineWidth=2;a.strokeRect(5,5,502,102);
    a.textAlign='center';a.textBaseline='middle';a.fillStyle=fg;
    a.font='900 79px Arial, sans-serif';
    a.fillText(label,256,60,459);
    a.globalAlpha=.23;a.globalCompositeOperation='multiply';a.drawImage(rib.canvas,0,0,512,112);
    a.globalCompositeOperation='source-over';
    a.fillStyle='#31231b';for(let k=0;k<1200;k++)a.fillRect(r()*512,r()*112,r()*4,1);
    const m=new T.MeshStandardMaterial({map:texture(a),roughness:.67,emissive:0x14120d});
    labels.set(key,m);return m;
  }
  return {mats,sign,strata:texture(ridge)};
}
let cache;
export const getSurfaces=()=>cache??=surfaceSet();
