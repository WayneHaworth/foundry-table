import * as T from 'three';

// Each entry describes a complete moving fixture assembly. Evaluate the closest
// windows in local coordinates, with a cut-off behind each aperture.
const lampTypes={deck:1,tower:2,tank:3,arch:4};
const limit=20;
export const hallUniforms={
 foundryLamp:{value:Array.from({length:limit},()=>new T.Vector4())},
 foundryKind:{value:new Float32Array(limit)},foundryCount:{value:0},
 foundryOn:{value:1}
};
export function gatherLights(scene){
 let n=0;
 if(hallUniforms.foundryOn.value)for(const child of scene.children){
  const type=lampTypes[child.userData.entry?.kind];
  if(!type)continue;
  const {x,z}=child.position,a=child.rotation.y;
  hallUniforms.foundryLamp.value[n].set(x,z,Math.cos(a),Math.sin(a));
  hallUniforms.foundryKind.value[n++]=type;
  if(n===limit)break
 }
 hallUniforms.foundryCount.value=n
}
export const lightPars=`
 uniform vec4 foundryLamp[20];
 uniform float foundryKind[20];
 uniform int foundryCount;
 uniform float foundryOn;
 varying vec3 foundryWorld;
 // Bell-shaped projection from a slim, downward-facing grille.
 float pool(vec2 v,float h) {
  float cone=smoothstep(-.08,.33,v.y);
  float spread=.15+.40*max(0.,v.y);
  float fall=exp(-1.75*abs(v.y-.48)-1.68*pow(abs(v.x)/spread,2.));
  return cone*(fall+.5*exp(-2.3*abs(v.x)-1.2*abs(v.y-.8)))*(1.-smoothstep(.0,1.48,h));
 }
`;
export const localLight=`
 for(int fi=0;fi<20;fi++){
  if(fi>=foundryCount)break;
  vec4 fx=foundryLamp[fi];vec2 off=foundryWorld.xz-fx.xy;
  if(dot(off,off)>49.)continue;
  mat2 rot=mat2(fx.z,-fx.w,fx.w,fx.z);
  vec2 rel=off*rot;
  vec2 here=abs(rel),source=vec2(0.);
  float y=foundryWorld.y;
  float kind=foundryKind[fi],hot=0.,lampY=1.15,spill=0.;
  if(kind<2.5){
   if(min(here.x,here.y)<.52||y>(kind<1.5?2.8:4.8))continue;
   vec2 dx=here-vec2(3.,2.03),dz=here-vec2(2.53,2.5);
   hot=pool(dx.yx,y)+pool(dz,y);
   lampY=kind<1.5?1.36:2.18;
   bool east=dx.x>dz.y;
   source=(east?vec2(3.15,2.03):vec2(2.53,2.65))*sign(rel);
   spill=smoothstep(-.14,.18,max(dx.x,dz.y));
  }else if(kind<3.5){
   float rad=length(rel);
   if(rad<1.91||rad>5.45||y>4.5)continue;
   float angle=(floor(atan(rel.y,rel.x)*1.59154943)+.5)*.62831853;
   vec2 axis=vec2(cos(angle),sin(angle));
   source=axis*2.25;
   vec2 v=vec2(dot(rel,vec2(-axis.y,axis.x)),rad-2.0);
   hot=1.72*pool(v,y);
   spill=smoothstep(1.98,2.26,rad)*1.38;
   lampY=1.75;
  }else{
   if(rel.y<.71||y>5.4)continue;
   source=vec2(2.68*sign(rel.x),1.0);
   hot=.68*pool(here-vec2(2.68,.86),y);
   spill=.84;lampY=2.23;
  }
  vec2 d=rot*source-off;
  vec3 delta=vec3(d.x,lampY-y,d.y);
  float r2=dot(delta,delta);
  if(r2>12.25)continue;
  float fade=1.-smoothstep(3.,12.25,r2);
  IncidentLight lamp;
  lamp.direction=normalize(mat3(viewMatrix)*delta);
  lamp.color=vec3(1.,.306,.022)*fade*(spill*1.9/(.48+r2)+hot*22.4);
  lamp.visible=true;
  RE_Direct(lamp,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
 }
`;

// Paint a distant, defocused machine hall once, independent of the play surface.
export function backdrop(){
 const plate=document.createElement('canvas'),w=2200,h=1140;
 plate.width=w;plate.height=h;plate.id='hallBackdrop';plate.setAttribute('aria-hidden','true');
 document.body.prepend(plate);
 const c=plate.getContext('2d');let seed=72819;
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 function wash(x,y,rx,ry,colour){
  c.save();c.translate(x,y);c.scale(rx,ry);
  const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,colour);g.addColorStop(1,'transparent');
  c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
 }
 function bar(x,y,u,v,width,col){
  c.strokeStyle=col;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
 }
 c.fillStyle='#0a1016';c.fillRect(0,0,w,h);
 wash(-70,-15,1040,870,'#3b607d');
 wash(1370,-160,910,540,'#493128');
 c.filter='blur(2.4px)';
 for(let i=-1;i<12;i++){
  let x=i*216+95,y=122+rand()*138;
  c.fillStyle='#090e13e8';c.fillRect(x-106,-5,35,760);
  bar(x-102,0,x+70,390,12,'#080e13bb');bar(x-89,293,x-2,-12,10,'#070e13bc');
  if(i<1||rand()<.23)continue;
  const height=105+rand()*130;
  wash(x+10,y-75,162,194,'#a44e1736');
  for(let k=-1;k<=1;k++){
   const a=x+40*k,b=y-height+Math.abs(k)*36;
   const g=c.createLinearGradient(0,b,0,y);
   g.addColorStop(0,'#ffa143cf');g.addColorStop(.43,'#cb6c27e0');g.addColorStop(1,'#77442c1a');
   c.fillStyle=g;c.beginPath();c.moveTo(a-15,y);c.lineTo(a-15,b+35);
   c.quadraticCurveTo(a-14,b+15,a,b);c.quadraticCurveTo(a+14,b+15,a+15,b+35);c.lineTo(a+15,y);c.fill();
   bar(a,b+18,a,y,4,'#0b1015dd');
   for(let j=b+40;j<y;j+=51)bar(a-16,j,a+16,j,6,'#080d12eb')
  }
  for(let j=0;j<4;j++)bar(x-91+j*7,0,x-91+j*7,470,3,'#25323a4a')
 }
 for(const x of [92,185,1710,1950,2110]){
  c.fillStyle='#060d13d8';c.fillRect(x,0,28,h);
  bar(x,0,x-55,287,9,'#070b10');
  for(let j=0;j<8;j++){bar(x,j*65,x-62,j*65+65,9,'#080e15');bar(x,j*65,x-62,j*65,8,'#0a121a')}
 }
 for(let b=0;b<4;b++){
  const x=b===0?336:b===1?1880:b===2?1976:1240;
  for(let j=0;j<30;j++){
   c.beginPath();c.ellipse(x+(b%2?1:-1)*j*7,j*16,j%2?5:2,11,(b%2?-1:1)*.41,0,Math.PI*2);c.lineWidth=5;c.strokeStyle='#06090c';c.stroke()
  }
 }
 c.filter='none';
 // Layers of backlit haze, with a blue shaft on the left and warm furnace dust.
 const haze=document.createElement('canvas');haze.width=1100;haze.height=570;
 const hc=haze.getContext('2d'),pixels=hc.createImageData(1100,570);
 const field=Float32Array.from({length:65536},rand);
 const at=(x,y)=>field[(x&255)+((y&255)<<8)];
 function noise(x,y){
  const i=Math.floor(x),j=Math.floor(y);x-=i;y-=j;x=x*x*(3-2*x);y=y*y*(3-2*y);
  return ((1-x)*at(i,j)+x*at(i+1,j))*(1-y)+((1-x)*at(i,j+1)+x*at(i+1,j+1))*y
 }
 for(let j=0;j<570;j++)for(let i=0;i<1100;i++){
  const t=(j*1100+i)*4;
  let n=0;for(let s=1;s<48;s*=2)n+=noise(i*s/126+51,j*s/83+13)/Math.pow(s,.62);
  const shaft=Math.exp(-((i-.55*j-40)**2)/5800)*.5;
  const alpha=Math.max(0,n-.69)*(.245+shaft*.6+.24*Math.exp(-i/217))*Math.exp(-j/240);
  pixels.data.set([100,141,174,255*alpha],t);
 }
 hc.putImageData(pixels,0,0);c.drawImage(haze,0,0,w,h);
 const fade=c.createLinearGradient(0,0,0,h);
 fade.addColorStop(0,'#03050816');fade.addColorStop(.45,'#070b1172');fade.addColorStop(1,'#05090cf5');c.fillStyle=fade;c.fillRect(0,0,w,h);
 for(let i=0;i<170;i++){
  const x=rand()*w,y=rand()*h,r=.5+rand()**3*6;
  wash(x,y,r*4,r*3,'#f37a2421');wash(x,y,r,r,'#ff9b42bc')
 }
 return plate
}

// Remove the rigid cloth and its diamond from the tall deck, retaining its brass rail.
export function freeCloth(data){
 const out=new Uint8Array(data.length),v=new DataView(data.buffer);let n=0;
 for(let p=0;p<data.length;p+=36){
  let x=0,y=0,z=0;
  for(let k=p;k<p+36;k+=12){x+=v.getInt16(k,true);y+=v.getInt16(k+2,true);z+=v.getInt16(k+4,true)}
  x/=12000;y/=12000;z/=12000;
  if(y<4.60&&y>3.04&&((Math.abs(z)>2.626&&Math.abs(x*Math.sign(z)-.98)<.41)||
   (Math.abs(x)>3.126&&Math.abs(-z*Math.sign(x)-.98)<.41)))continue;
  out.set(data.subarray(p,p+36),n);n+=36
 }
 return out.subarray(0,n)
}
const silk=document.createElement('canvas');silk.width=256;silk.height=400;
const ink=silk.getContext('2d');
ink.fillStyle='#a62721';ink.fillRect(0,0,256,400);
ink.strokeStyle='#eeac4c';ink.lineWidth=4;ink.strokeRect(10,-24,236,464);
function diamond(s){
 ink.beginPath();ink.moveTo(128,173-s*1.42);ink.lineTo(128+s,173);ink.lineTo(128,173+s*1.42);ink.lineTo(128-s,173);ink.closePath()
}
ink.lineWidth=12;diamond(76);ink.stroke();ink.fillStyle='#f7bf56';diamond(34);ink.fill();
for(let i=0;i<400;i+=3){ink.fillStyle='#3a000012';ink.fillRect(0,i,256,1)}
const clothTex=new T.CanvasTexture(silk);clothTex.colorSpace=T.SRGBColorSpace;clothTex.anisotropy=8;
const velvet=new T.MeshStandardMaterial({map:clothTex,side:T.DoubleSide,roughness:.91,emissive:0x350703});
const brass=new T.MeshStandardMaterial({color:0xd29953,metalness:.81,roughness:.35});
export function hang(parent,entry){
 const tall=entry.kind==='tower',h=tall?5:3;
 for(let face=0;face<4;face++){
  const angle=face*Math.PI/2,depth=(face%2?3:2.5)+.153;
  const cloth=new T.Mesh(new T.PlaneGeometry(1,1,14,18),velvet);
  cloth.position.set(.98,h-.4,depth).applyAxisAngle(new T.Vector3(0,1,0),angle);cloth.rotation.y=angle;
  cloth.userData.flag={phase:entry.id*13.27+face*2.05,length:tall?1.52:1.29};
  cloth.frustumCulled=false;
  cloth.castShadow=cloth.receiveShadow=true;parent.add(cloth);
  if(!tall){
   const rod=new T.Mesh(new T.CylinderGeometry(.041,.041,1.07,12).rotateZ(Math.PI/2),brass);
   rod.position.copy(cloth.position);rod.rotation.y=angle;parent.add(rod)
  }
 }
}
export function drape(scene,air){
 const sin=Math.sin;
 for(const m of scene.children){
  if(!m.userData.entry)continue;
  for(const flag of m.children){
   const data=flag.userData.flag;if(!data)continue;
   const g=flag.geometry,pos=g.attributes.position,uv=g.attributes.uv;
   // Inverse yaw projects the shared board wind onto the rod and the
   // outward normal. A wall shelters the reverse side of each banner.
   const yaw=m.rotation.y+flag.rotation.y,c=Math.cos(yaw),s=sin(yaw);
   const along=c*air.wake.x-s*air.wake.y,front=s*air.wake.x+c*air.wake.y;
   const load=Math.hypot(along,front),press=Math.max(0,front);
   const flutter=load*(.85+.15*press+.48*Math.min(0,front));
   const t=air.time*3.5+data.phase;
   // A fixed top seam, travelling folds and a delayed, lighter notched hem.
   // Integrate each column downwards at constant segment length.
   for(let j=0;j<=14;j++){
    const u=uv.getX(j),tooth=1-Math.abs(2*((u*3)%1)-1);
    const len=(data.length-.18*tooth-.052*sin(Math.PI*u*8)**8)/18;
    let y=0,z=0,x=.415*(2*u-1);
    for(let i=0;i<=18;i++){
     const v=i/18;
     if(i){
      const wave=t-v*5.2+u*(.7-2.8*along);
      const ripple=.19*sin(wave)+.105*sin(1.74*wave+u*3);
      const fold=.041*sin(13*u+data.phase)+flutter*.096*sin(13*u+t*.6);
      const bow=(.24+.76*v)*(.93*press+.25*Math.min(0,front));
      const dz=len*Math.max(-.064,Math.min(.88,.039+fold+bow+v*flutter*ripple));
      const dx=len*(along*(.13+.51*v)+v*flutter*(.076*sin(t*.65-v*2)+.04*sin(wave*1.3)));
      const shorten=Math.min(1,.96*len/Math.max(.00001,Math.hypot(dx,dz)));
      y-=Math.sqrt(len*len-(dz*dz+dx*dx)*shorten*shorten);z+=dz*shorten;x+=dx*shorten
     }
     pos.setXYZ(i*15+j,x,y,z)
    }
   }
   pos.needsUpdate=true;g.computeVertexNormals()
  }
 }
}
