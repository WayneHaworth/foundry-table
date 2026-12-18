import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
const $=id=>document.getElementById(id), canvas=$('table'),V=T.Vector3,pi=Math.PI;
const render=new T.WebGLRenderer({canvas,antialias:true,alpha:true,preserveDrawingBuffer:true});
render.shadowMap.enabled=true;render.shadowMap.type=T.PCFShadowMap;
render.setPixelRatio(Math.min(2,devicePixelRatio*1.35));
const scene=new T.Scene(),camera=new T.PerspectiveCamera(+$('fov').defaultValue,1,.035,600);
const fovKey='foundry.sluice.fov';
let hoverPoint=null;
try{
 const f=Number(localStorage.getItem(fovKey));if(f>=15&&f<=70)camera.fov=f
}catch{}
import {lightTable} from './light.js';
import {hang,freeCloth} from './hall.js';
const sun=new T.DirectionalLight(0xffead1,2.36);sun.position.set(-21,32,15);
sun.castShadow=true;sun.shadow.mapSize.set(3072,3072);Object.assign(sun.shadow.camera,{left:-27,right:27,top:27,bottom:-27,far:90});sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00015;sun.shadow.normalBias=.021;sun.shadow.radius=3;
const sky=new T.HemisphereLight(0xdce9ff,0xab8276,.54),rim=new T.DirectionalLight(0x96c9fc,1.44);rim.position.set(8,10,-12);scene.add(sun,sky,rim);
const lights=lightTable(render,scene,camera,sun,rim,sky);
let seed=1273;function rnd(){return (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296}
const map=(n,painter)=>{let c=document.createElement('canvas');c.width=c.height=n;painter(c.getContext('2d',{willReadFrequently:n>=2048}),n);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t};
// One continuous surface for both sizes. Leave a margin for texture filtering
// and use whole 128px cells for the coarsest octave of the leather relief.
const matDensity=2048/36,matPixels=2816;
const floorTex=map(matPixels,(c,N)=>{
 const area=(N/2048)**2;
 c.fillStyle='#575856';c.fillRect(0,0,N,N);
 function line(x,y,u,v,width,col){c.strokeStyle=col;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()}
 for(let i=0;i<1150*area;i++){
  const x=N*rnd(),y=N*rnd(),sz=15+rnd()*230;let g=c.createRadialGradient(x,y,0,x,y,sz);
  g.addColorStop(0,['#1914152a','#cc945f16','#10192321','#e2e6eb0e'][i%4]);g.addColorStop(1,'#39363300');c.fillStyle=g;c.fillRect(x-sz,y-sz,2*sz,2*sz)
 }
 for(let i=0;i<70*area;i++){
  let x=rnd()*N,y=rnd()*N,dir=rnd()*6.28;
  for(let j=0;j<17;j++){dir+=rnd()*1.5-.75;let u=x+Math.cos(dir)*rnd()*18,v=y+Math.sin(dir)*rnd()*18;line(x,y,u,v,rnd()*3,'#1d1a19a1');x=u;y=v}
 }
 for(let i=0;i<4200*area;i++){
  const x=rnd()*N,y=rnd()*N;
  line(x,y,x+(rnd()-.5)*95,y+(rnd()-.5)*67,.5+rnd()*2,'#f3ecdf16')
 }
 c.save();c.translate(N/2,N/2);
 for(let j of [-1,1]){
  line(-N/2,245*j,N/2,245*j,8,'#e5c88c92');line(-N/2,261*j,N/2,261*j,3,'#ecdab689');
  for(let x=-950-4*115;x<N/2;x+=115)line(x,207*j,x+60,207*j,6,'#e8e1d561')
 }
 for(const r of [89,185,201]){c.beginPath();c.arc(0,0,r,0,pi*2);c.strokeStyle='#edc17f80';c.lineWidth=r===185?12:3;c.stroke()}
 c.font='bold 110px Arial';c.textAlign='center';c.fillStyle='#e1dbbf98';c.fillText('07',0,38);
 c.font='bold 58px Arial';c.fillText('CAUTION    //    CLEARWAY',-610,-280);c.restore();
 const pix=c.getImageData(0,0,N,N),d=pix.data;
 for(let i=0;i<d.length;i+=4){let l=(rnd()-.5)*38+(rnd()>.973?rnd()*61-46:0);for(let j=0;j<3;j++)d[i+j]+=l}
 c.putImageData(pix,0,0);
 for(let i=0;i<16000*area;i++){c.fillStyle=i%2?'#29262467':'#72736c71';c.fillRect(rnd()*N,rnd()*N,rnd()*6,rnd()*4)}
});
import {finishStock,terrainMetal,matMaterial} from './finish.js';
const mat=new T.Mesh(new T.PlaneGeometry(36,36),matMaterial(floorTex,matDensity));mat.rotation.x=-pi/2;mat.receiveShadow=true;scene.add(mat);
const plinth=new T.Mesh(new RoundedBoxGeometry(36.1,.46,36.1,2,.09),new T.MeshStandardMaterial({color:0x282421}));plinth.position.y=-.242;scene.add(plinth);
// Shared programs and geometry with stable per-piece offsets into the wear volume.
const metals=Array.from({length:31},(_,i)=>terrainMetal(i));
let bits=[];
const iron=0x454951,edge=0x82766c,black=0x24252b,rust=0x914734,amber=0xbc8043,green=0x32666a,cream=0xa3895c,ink=0x1d2122;
function mesh(g,c,x,y,z,rx=0,ry=0,rz=0){
 const source=g;if(g.index)g=g.toNonIndexed();const grain=Math.sin(x*53.2+y*97.5+z*25.3+c*.00017)*4617.41;
 finishStock(g,c,null,source,grain-Math.floor(grain));
 g.rotateX(rx);g.rotateY(ry);g.rotateZ(rz);g.translate(x,y,z);
 let count=g.attributes.position.count,a=new Float32Array(count*3),rgb=new T.Color(c);
 for(let i=0;i<count;i++)rgb.toArray(a,3*i);
 g.setAttribute('color',new T.BufferAttribute(a,3));bits.push(g)
}
function box(x,y,z,w,h,d,c,cut=0,rz=0,ry=0){mesh(cut?new RoundedBoxGeometry(w,h,d,1,cut):new T.BoxGeometry(w,h,d),c,x,y,z,0,ry,rz)}
function drum(x,y,z,r,h,c,axis='y',sides=32){mesh(new T.CylinderGeometry(r,r,h,sides),c,x,y,z,axis==='z'?pi/2:0,0,axis==='x'?pi/2:0)}
function beam(a,b,d,c){let p=new V(...a),q=new V(...b),v=q.clone().sub(p),g=new T.BoxGeometry(d,v.length(),d);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new V(0,1,0),v.normalize()));mesh(g,c,...p.lerp(q,.5).toArray())}
function band(x,y,z,w,h){
 box(x,y,z,w,h,.06,black);
 const n=Math.floor(w/(h*1.4));
 for(let j=0;j<n;j++)box(x-w/2+(j+.5)*w/n,y,z+.038,h*.68,h*.91,.021,amber,0,-.41)
}
function crate(x,y,z,s,col){
 box(x,y+s*.48,z,s*1.3,s*.96,s, col,.1);
 for(const k of [-1,1]){
  box(x,y+s*.48,z+s*.504*k,s*.99,s*.53,.05,black);
  box(x,y+s*.48,z+s*.516*k,s*.9,s*.42,.055,iron);
  for(let j=-2;j<=2;j++)box(x+j*s*.16,y+s*.48,z+s*.538*k,s*.073,s*.38,.042,col);
  for(const i of [-1,1])box(x+s*.60*k,y+s*.5,z+s*.43*i,s*.15,s,s*.18,edge,.025);
  box(x,y+s*.91,z+s*.493*k,s*1.24,s*.11,s*.09,black);
  box(x+k*s*.34,y+s*.985,z,s*.09,.072,s,edge);
 }
 band(x,y+s*.76,z+s*.51,s*.55,.105)
}
function tank(x,z,r,h,col){
 drum(x,h*.5,z,r,h,col,'y',48);
 for(const a of [.05,.19,.75,.94,1])drum(x,a*h,z,r*1.04,a===.05?.34:.13,a===.05?black:iron,'y',48);
 drum(x,h+.09,z,r*.87,.12,edge);drum(x,h+.168,z,r*.77,.09,iron);
 drum(x,h+.28,z,.49,.23,black);drum(x,h+.4,z,.4,.08,amber);
 for(let i=0;i<12;i++){let a=i*pi/6;drum(x+Math.cos(a)*.34,h+.46,z+Math.sin(a)*.34,.038,.055,iron)}
 for(let i=0;i<10;i++){
  let a=i*pi/5;box(x+Math.sin(a)*r,h*.48,z+Math.cos(a)*r,.095,h*.84,.075,edge,0,0,a)
 }
 for(let i of [-1,1])box(x+i*.395,h*.492,z+r+.126,.087,h+.25,.083,black);
 for(let j=.34;j<h+.2;j+=.39)drum(x,j,z+r+.136,.038,.88,amber,'x',10);
 drum(x,h*.695,z,r*1.013,.19,cream,'y',48);
 for(let j=0;j<10;j++){
  const a=(j+.5)*pi/5;
  function plate(y,off,w,hh,d,c){box(x+Math.sin(a)*(r+off),y,z+Math.cos(a)*(r+off),w,hh,d,c,0,0,a)}
  plate(2.22,.015,.52,2.29,.12,black);
  plate(2.2,.084,.354,2.07,.044,0xff952e);
  plate(2.17,.133,.06,2.19,.066,iron);
  for(let k=0;k<6;k++)plate(1.26+k*.36,.127,.386,.043,.068,black);
  for(let k=0;k<3;k++)plate(3.26+k*.076,.084,.45-k*.145,.08,.081,edge);
  for(let y of [.98,3.81,4.78])plate(y,.092,.081,.081,.056,cream)
 }
 for(const j of [-1,1]){
  for(let i=0;i<8;i++){
   let a=j*.51+i*.41;
   drum(x+Math.cos(a)*1.65,h+.386,z+Math.sin(a)*1.65,.036,.63,iron,'y',8)
  }
 }
 for(let y of [h+.398,h+.71])mesh(new T.TorusGeometry(1.65,.031,6,48),cream,x,y,z,pi/2);
 for(let i of [-1,1]){
  drum(x+.85*i,h+.526,z-.36,.229,.872,iron);
  drum(x+.85*i,h+.958,z-.36,.258,.103,edge);
  drum(x+.85*i,h+1.013,z-.36,.188,.01,ink)
 }
}
const deckFiles=__TITHE__;
function deck(key){
 const full=Uint8Array.from(atob(deckFiles[key]),c=>c.charCodeAt(0));
 const data=key==='tower'?freeCloth(full):full,view=new DataView(data.buffer),n=data.length/12;
 const xyz=new Float32Array(n*3),normal=new Float32Array(n*3),col=new Float32Array(n*3),c=new T.Color();
 for(let i=0;i<n;i++){
  const p=i*12;
  for(let j=0;j<3;j++){xyz[i*3+j]=view.getInt16(p+j*2,true)/4000;normal[i*3+j]=view.getInt8(p+6+j)/127}
  c.setRGB(data[p+9]/255,data[p+10]/255,data[p+11]/255,T.SRGBColorSpace).toArray(col,i*3)
 }
 const g=new T.BufferGeometry();
 for(const [name,array] of Object.entries({position:xyz,normal,color:col}))g.setAttribute(name,new T.BufferAttribute(array,3));
 finishStock(g,null,data);bits.push(g)
}
function wall(){
 box(0,.21,0,5.7,.42,1.27,iron,.08);box(0,1.12,0,5.48,1.79,.71,0x827c6e,.13);
 for(let j=-2;j<=2;j++){
  box(j*1.11,1.05,0,.22,2.09,1,iron,.045);
  for(let s of [-1,1])drum(1.11*j,1.72,.52*s,.055,.064,edge,'z',8)
 }
 box(0,2.03,0,5.72,.24,.99,black,.046);band(0,.72,.4,4.12,.21);
 for(let s of [-1,1])box(s*2.5,2.161,0,.52,.05,.9,amber)
}
function stairs(h){
 const n=Math.round(h/.32);
 for(let i=0;i<n;i++){
  const y=(i+1)*h/n,z=2.5-(i+.5)*5/n;
  box(0,y-.093,z,2.6,.18,5/n+.06,iron);box(0,y,z+.2,2.57,.04,.083,amber);
  if(i%3===0)for(let s of [-1,1])box(s*1.3,y+.34,z,.082,.98,.082,iron)
 }
 for(let s of [-1,1]){
  beam([s*1.2,0,2.37],[s*1.2,h-.2,-2.5],.21,black);
  beam([s*1.3,1.07,2.37],[s*1.3,h+.91,-2.5],.09,amber);
  box(s*1.18,h/2-.12,-2.36,.21,h-.25,.21,iron)
 }
}
function pipe(){
 for(const k of [-1,1]){
  drum(0,1.17,k*.48,.44,6,k===1?rust:green,'x');
  for(let j of [-2.93,-2.52,0,2.52,2.93]){
   drum(j,1.17,k*.48,.53,.166,iron,'x');
   drum(j,1.17,k*.48,.55,.057,edge,'x')
  }
 }
 for(let s of [-1,1]){box(s*2.25,.19,0,.75,.38,2.36,black,.072);box(s*2.25,.6,0,.54,.55,1.65,iron)}
}
function arch(ornate=false){
 for(let k of [-1,1]){
  let x=2.68*k;
  box(x,.23,0,1.7,.46,2.3,black,.081);box(x,2.66,0,1.08,5.12,1.54,green,.095);
  for(let j=0;j<4;j++){
   box(x,1.07+j,0,1.21,.14,1.7,iron);
   box(x,1.56+j,.77,.72,.59,.083,0xff952e);
   for(let n=0;n<4;n++)box(x,1.39+j+n*.11,.832,.61,.05,.091,edge)
  }
  for(let s of [-1,1])for(let i=0;i<7;i++){const arc=t=>[k*(2.22-2.22*t*t),2.25+2.54*t,s*.61];beam(arc(i/7),arc((i+1)/7),.26,iron)}
 }
 box(0,5.28,0,6.84,1.04,1.73,iron,.071);box(0,5.87,0,7.05,.21,1.98,edge);
 if(ornate){
  for(const sign of [-1,1]){
   box(0,5.29,sign*.866,6.28,.742,.062,black);
   box(0,5.29,sign*.91,6.19,.58,.058,green);
   for(const k of [-1,1]){
    for(const y of [4.936,5.637])box(k*1.64,y,sign*.929,3.04,.052,.062,edge);
    for(let j=0;j<4;j++){
     const x=k*(1.22+.51*j);
     box(x,5.29,sign*.943,.404,.414,.059,ink);
     for(const dy of [-.12,0,.12])box(x,5.29+dy,sign*.99,.37,.054,.068,iron)
    }
   }
  }
 }else band(0,5.43,.88,5.86,.4);
 for(const k of [-1,1]){
  box(k*3.419,5.29,0,.092,.81,1.48,black);
  box(k*3.476,5.29,0,.04,.63,1.32,ornate?green:iron);
  for(const sign of [-1,1])for(const h of [5.08,5.5])drum(k*3.506,h,sign*.55,.053,.07,cream,'x',8)
 }
 for(let j of [-1,1]){box(j*1.35,4.71,0,.83,.21,.51,black);box(j*1.35,4.59,0,.68,.05,.42,0xfbd78b)}
}
function span(w){
 const n=Math.max(3,Math.floor(w/.36));
 for(let i=0;i<n;i++)box((i+.5)*w/n-w/2,-.055,0,w/n-.029,.104,2.28,i%4?0x656363:iron);
 for(let s of [-1,1]){
  box(0,-.21,s, w,.32,.23,black);
  box(0,.88,s*1.13,w,.065,.067,edge);
  box(0,-.33,s*1.115,w,.054,.043,edge);
  box(0,-.096,s*1.115,w,.055,.043,edge);
  const bays=Math.max(1,Math.round(w/1.6));
  for(let j=0;j<bays;j++){
   const x=(j+.5)*w/bays-w/2;
   box(x,-.225,s*1.119,.60,.198,.035,black);
   for(let k of [-1,0,1])box(x+.18*k,-.225,s*1.144,.092,.16,.021,amber,0,-.46);
   for(let k of [-1,1])drum(x+k*.39,-.218,s*1.15,.039,.05,edge,'z',8)
  }
  box(0,.39,s*1.13,w,.039,.045,iron);
  const m=Math.ceil(w/1.85);
  for(let j=0;j<=m;j++){let x=-w/2+.08+j*(w-.16)/m;box(x,.32,s*1.13,.077,1.18,.09,iron);box(x,.045,s*1.13,.129,.41,.128,black);box(x,.902,s*1.13,.115,.10,.115,amber);box(x,.209,s*1.13,.14,.047,.14,edge)}
 }
}
const types={
 deck:['Low deck',6,5,3,()=>deck('deck')],
 tower:['High deck',6,5,5,()=>deck('tower')],
 tank:['Reactor',4.25,4.9,6.12,()=>tank(0,0,1.95,5.1,green)],
 arch:['Gate',7,2.4,6,arch],
 stairs:['Stairs',2.7,5,3,()=>stairs(3)],
 wall:['Barricade',5.7,1.3,2.1,wall],
 pipe:['Conduit',6.2,2.4,1.74,pipe],
 cargo:['Freight',3.9,1.7,2.9,()=>{crate(-.97,0,0,1.42,green);crate(.97,0,0,1.42,rust);crate(.97,1.4,0,1.25,0x8d8463)}],
 drums:['Drums',2.56,2.43,1.75,()=>{for(let j=0;j<3;j++){let x=[-.61,.61,.02][j],z=j===2?-.55:.48;drum(x,.87,z,.54,1.7,j?rust:green);for(let y of [.08,.52,1.25,1.72])drum(x,y,z,.57,.098,black);drum(x,.92,z,.547,.23,cream);drum(x+.23,1.8,z,.09,.065,edge)}}]
};
function cook(fn){bits=[];fn();let g=mergeGeometries(bits);bits.forEach(b=>b.dispose());bits=[];return g}
const forms={};for(const [key,t] of Object.entries(types))forms[key]=cook(t[4]);
function model(g,id=0){const m=new T.Mesh(g,metals[Math.abs(id)%metals.length]);m.castShadow=true;m.receiveShadow=true;return m}
const aoMap=map(128,c=>{let g=c.createRadialGradient(64,64,7,64,64,64);g.addColorStop(0,'#000a');g.addColorStop(.55,'#0007');g.addColorStop(1,'#0000');c.fillStyle=g;c.fillRect(0,0,128,128)});
const aoMat=new T.MeshBasicMaterial({map:aoMap,transparent:true,depthWrite:false});
function shadow(m,x,z,w,d){const v=new T.Mesh(new T.PlaneGeometry(w,d),aoMat);v.rotation.x=-pi/2;v.position.set(x,.017,z);m.add(v)}
const thumbScene=new T.Scene(),tc=new T.PerspectiveCamera(25,234/143,.1,65);
thumbScene.environment=scene.environment;thumbScene.environmentIntensity=.68;
thumbScene.add(sky.clone(),sun.clone(),rim.clone());render.setSize(234,143,false);render.shadowMap.enabled=false;
for(const [kind,t] of Object.entries(types)){
 const el=document.createElement('button');el.title='Place '+t[0].toLowerCase()+' on the table';el.dataset.kind=kind;
 const m=model(forms[kind]);thumbScene.add(m);const r=Math.max(t[1],t[2],t[3]*1.35,3.8);
 tc.position.set(7,7,12).setLength(.69*r/Math.tan(tc.fov*pi/360));tc.position.y+=t[3]/2;
 tc.lookAt(0,t[3]*.5,0);render.render(thumbScene,tc);
 el.innerHTML='<img alt="" src="'+canvas.toDataURL()+'">'+t[0];thumbScene.remove(m);$('shelf').append(el);el.onclick=()=>setTool(tool===kind?'':kind)
}
render.shadowMap.enabled=true;
let layout,history=[],serial=1,selected,tool='',start,drag,ghost,pending=false;
const objs=new Map(),spans=new Map(),landings=new Map(),byId=id=>layout.pieces.find(o=>o.id===id);
const isDeck=o=>o&&(o.kind==='deck'||o.kind==='tower');
const floorCount=o=>o.floors??1;
const floorHeight=(o,floor=1)=>types[o.kind][3]+(floor-1)*3;
const floorAt=(o,y)=>T.MathUtils.clamp(1+Math.round((y-types[o.kind][3])/3),1,floorCount(o));
function validLevel(o,n){
 return isDeck(o)&&(n===undefined||(Number.isInteger(n)&&n>=1&&n<=floorCount(o)))
}
function add(kind,x,z,a=0){const o={id:serial++,kind,x,z,a};layout.pieces.push(o);return o}
import {planner} from './layouts.js';
function adopt(plan){
 const step=serial-1;
 for(const o of plan.pieces)o.id+=step;
 for(const l of plan.links){l.id+=step;l.p.id+=step;l.q.id+=step}
 serial+=plan.pieces.length+plan.links.length;
 plan.size=layout?.size??36;layout=plan
}
function generate(){adopt(layouts.initial())}
function anchor(o,point){
 const p=new V(point.x-o.x,0,point.z-o.z).applyAxisAngle(new V(0,1,0),-o.a);
 const t=1/Math.max(.0001,Math.abs(p.x)/3,Math.abs(p.z)/2.5);
 if(!p.lengthSq())p.z=2.5;else p.multiplyScalar(t);
 return {id:o.id,x:p.x,z:p.z,floor:floorAt(o,point.y??0)}
}
function end(a){let o=byId(a.id);return new V(a.x,floorHeight(o,a.floor)+.062,a.z).applyAxisAngle(new V(0,1,0),o.a).add(new V(o.x,0,o.z))}

const landingGeometry=cook(()=>{
 drum(0,0,0,1.29,.086,iron,'y',16);
 drum(0,.052,0,1.18,.032,edge,'y',16);
 for(let j=-4;j<=4;j++)box(0,.076,j*.225,2*Math.sqrt(1.12**2-(j*.225)**2),.018,.166,iron);
 for(let k=0;k<8;k++)drum(1.21*Math.cos(k*pi/4),.064,1.21*Math.sin(k*pi/4),.051,.044,amber,'y',8)
});
import {makeFittings,dressing} from './dress.js';
const fittings=makeFittings({cook,box,drum,beam,band,mesh,T,iron,black,amber,edge,green,cream});
import {suspend} from './relics.js';
import {markScenery} from './inscriptions.js';
import {makeStoreys} from './storeys.js';
function turn(angle,build){
 const first=bits.length;build();
 if(angle)for(let i=first;i<bits.length;i++)bits[i].rotateY(angle)
}
const storey=makeStoreys({T,cook,box,drum,beam,mesh,turn,iron,edge,black,green,ink});
function blockedFaces(o,floor){
 const tall=o.kind==='tower'&&floor===1;
  // Leave a clear bay over and under each bridge landing.
  const occupied=new Set();
  for(const l of layout.links)for(const a of [l.p,l.q]){
   if(a.id!==o.id||![(a.floor??1),(a.floor??1)+1].includes(floor))continue;
   occupied.add(Math.abs(a.x)/3>Math.abs(a.z)/2.5?(a.x>0?1:3):(a.z>0?0:2))
  }
  // Stairs meet a Low deck at its first floor. The top step would
  // otherwise cut through trim hanging below that landing.
  if(floor===1&&!tall)for(const stair of layout.pieces){
   if(stair.kind!=='stairs')continue;
   const dx=stair.x-2.5*Math.sin(stair.a)-o.x,dz=stair.z-2.5*Math.cos(stair.a)-o.z;
   const x=dx*Math.cos(o.a)-dz*Math.sin(o.a),z=dx*Math.sin(o.a)+dz*Math.cos(o.a);
   if(Math.abs(Math.abs(z)-2.5)<.45&&Math.abs(x)<2.5)occupied.add(z>0?0:2);
   if(Math.abs(Math.abs(x)-3)<.45&&Math.abs(z)<2.1)occupied.add(x>0?1:3)
  }
 return occupied
}
function dressLevel(m,o,floor,design){
 const mark=JSON.stringify(design);
 if(m.userData.dressing===mark)return;
 m.userData.dressing=mark;
 for(const child of [...m.children])if(child.userData.decor){
  m.remove(child);if(!child.userData.shared)child.geometry.dispose()
 }
 const tall=o.kind==='tower'&&floor===1;
 const h=tall?5:3;
 m.geometry=design.style==='arcade'?(tall?forms.tower:forms.deck):storey(design.style,h);
 for(const part of design.parts){
  if(part.kind==='flag'){hang(m,tall,part);continue}
  if(part.kind==='censer'||part.kind==='swag'){suspend(m,part,h);continue}
  const {kind,face}=part,angle=face*pi/2;
  const trim=model(fittings[kind],o.detailKey??o.id);
  trim.position.set(0,h-.244,(face%2?3:2.5)+.071).applyAxisAngle(new V(0,1,0),angle);
  trim.rotation.y=angle;trim.userData.shared=trim.userData.decor=true;
  m.add(trim)
 }
}
// One roof standard per board. Keep the pole clear of off-centre
// bridge landings and give first choice to a roof over a stair approach.
function standardBearer(){
 const eligible=layout.pieces.filter(o=>isDeck(o)&&floorCount(o)>1&&!blockedFaces(o,floorCount(o)).has(0));
 const stairs=eligible.filter(o=>blockedFaces(o,1).has(0));
 const candidates=stairs.length?stairs:eligible;
 if(candidates.length)return candidates[(layout.detailSeed??4197)%candidates.length]
}
function dressStack(m,o,bearer){
 const levels=[m,...m.userData.layers];
 const plan=dressing(layout.detailSeed??4197,o.detailKey??o.id,levels.map((_,i)=>blockedFaces(o,i+1)),o.kind==='tower',o===bearer);
 levels.forEach((tier,i)=>dressLevel(tier,o,i+1,plan[i]))
}
let ornateGate;
function oPhase(m){return (m.userData.entry.id*2.41)%6.28}
function dressGate(m,ornate){
 if(m.userData.ornate===ornate)return;
 m.userData.ornate=ornate;
 for(const child of [...m.children])if(child.userData.decor)m.remove(child);
 suspend(m,{kind:ornate?'censer':'swag',face:0,offset:ornate?-1.28:0,phase:oPhase(m)},5.19,true);
 if(!ornate){m.geometry=forms.arch;return}
 m.geometry=ornateGate??=cook(()=>arch(true));
 for(const sign of [-1,1]){
  const crest=model(fittings.crest,3);
  crest.userData.shared=crest.userData.decor=true;
  crest.position.set(0,5.63,sign*.944);crest.rotation.y=sign===1?0:pi;
  crest.scale.setScalar(1.27);m.add(crest)
 }
}
function dressTable(){
 const bearer=standardBearer();
 let gateIndex=layout.detailSeed??4197;
 let wallIndex=gateIndex;
 for(const o of layout.pieces){
  const m=objs.get(o.id);
  if(o.kind==='arch'){
   const ornate=gateIndex%2===1;dressGate(m,ornate);markScenery(m,o,gateIndex++,ornate)
  }else if(o.kind==='wall')markScenery(m,o,wallIndex++,false)
 }
 for(const o of layout.pieces)if(isDeck(o))dressStack(objs.get(o.id),o,bearer)
}
function renewBridges(){
 dressTable();
 for(let pair of landings.values())for(let pad of pair)scene.remove(pad);
 landings.clear();
 for(let m of spans.values()){scene.remove(m);m.geometry.dispose()}spans.clear();
 for(const l of layout.links){
  const a=end(l.p),b=end(l.q),v=b.clone().sub(a),length=v.length();
  const pads=[a,b].map((p,index)=>{let pad=model(landingGeometry,l.id+index);pad.position.copy(p);pad.userData.entry=l;scene.add(pad);return pad});landings.set(l.id,pads);
  if(length<.28)continue;
  const m=model(cook(()=>span(length+.16)),l.id);
  m.rotation.order='YXZ';m.rotation.y=Math.atan2(-v.z,v.x);m.rotation.z=Math.asin(v.y/length);
  m.position.copy(a).lerp(b,.5);m.userData.original=length+.16;m.userData.entry=l;scene.add(m);spans.set(l.id,m)
 }
}
function redraw(){if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;lights.draw(camera,aoMat);drawSheet()})}
lights.bind(redraw);
// The base and its upper storeys share geometry. Only the rods, cloth
// and contact decals belong to individual instances.
function releaseStorey(m){
 for(const child of m.children){
  if(child.userData.storey)releaseStorey(child);
  else if(!child.userData.shared)child.geometry.dispose()
 }
}
function buildFloors(m,o,animate=false){
 const layers=m.userData.layers??=[];
 const wanted=floorCount(o)-1;
 while(layers.length>wanted){
  const top=layers.pop();
  m.remove(top);releaseStorey(top)
 }
 const first=layers.length;
 while(layers.length<wanted){
  const floor=layers.length+2;
  const tier=model(forms.deck,(o.detailKey??o.id)+floor-1);
  tier.position.y=floorHeight(o,floor-1);
  tier.userData.storey=floor;tier.userData.entry=o;
  layers.push(tier);m.add(tier)
 }
 if(!animate||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const fresh=layers.slice(first);
 if(!fresh.length)return;
 const start=performance.now();
 function pop(now){
  if(!m.parent)return;
  let again=false;
  fresh.forEach((layer,i)=>{
   if(!layer.parent)return;
   const t=T.MathUtils.clamp((now-start-60*i)/195,0,1);
   layer.scale.y=1-.48*(1-t)**3+.095*Math.sin(Math.PI*t)*(1-t);
   layer.visible=t>0;
   if(t<1)again=true
  });
  redraw();if(again)requestAnimationFrame(pop)
 }
 pop(start)
}
function recollect(){
 for(let m of objs.values()){scene.remove(m);releaseStorey(m)}objs.clear();
 for(let o of layout.pieces){
  const m=model(forms[o.kind],o.detailKey??o.id),t=types[o.kind];m.position.set(o.x,0,o.z);m.rotation.y=o.a;m.userData.entry=o;
  scene.add(m);objs.set(o.id,m);
  if(isDeck(o)){buildFloors(m,o);for(let i of [-1,1])for(let j of [-1,1])shadow(m,i*2.54,j*2.02,2.33,2.33)}
  else shadow(m,0,0,t[1]*1.68,t[2]*1.85)
 }
 renewBridges();sync();resolveCrowding()
}
const key='foundry.sluice.layout.1';
function storeMap(){
 if(layout.figures.some(o=>assets.get(o.asset)?.temporary)){hint.textContent='Case storage unavailable. Save the table to keep these figures.';return}
 try{localStorage.setItem(key,JSON.stringify(layout))}catch{hint.textContent='Use Save to keep this table. Local storage unavailable.'}
}
function remember(snapshot){if(!snapshot)settleNow();history.push(snapshot||JSON.stringify(layout));if(history.length>40)history.shift();$('undo').disabled=false}
function restore(data,check=false){
 if(!check)endSimulation();
 for(const n of [data.detailSeed,data.layoutSeed])if(n!==undefined&&(!Number.isInteger(n)||n<0||n>999999))throw Error();
 if(data.layoutSeed!==undefined&&(!Number.isInteger(data.density)||data.density<0||data.density>100))throw Error();
 if(!Array.isArray(data.pieces)||!Array.isArray(data.links)||data.pieces.length>350||data.links.length>200)throw Error();
 const ids=new Set();
 for(let o of data.pieces){if(o.detailKey!==undefined&&!Number.isSafeInteger(o.detailKey))throw Error();if(o.floors!==undefined&&(!isDeck(o)||!Number.isInteger(o.floors)||o.floors<1||o.floors>4))throw Error();if(!Object.hasOwn(types,o.kind)||!Number.isSafeInteger(o.id)||ids.has(o.id)||![o.x,o.z,o.a].every(Number.isFinite)||Math.max(Math.abs(o.x),Math.abs(o.z))>boardHalf(data))throw Error();ids.add(o.id)}
 for(let l of data.links){
  if(!Number.isSafeInteger(l.id)||ids.has(l.id)||l.p.id===l.q.id)throw Error();ids.add(l.id);
  for(let p of [l.p,l.q])if(!validLevel(data.pieces.find(o=>o.id===p.id),p.floor)||![p.x,p.z].every(Number.isFinite)||Math.abs(p.x)>3.01||Math.abs(p.z)>2.51)throw Error()
 }
 if(data.terrainLocked!==undefined&&typeof data.terrainLocked!=='boolean')throw Error();
 if(data.activated!==undefined&&(!Array.isArray(data.activated)||data.activated.length>10||
    data.activated.some(name=>!teams.some(team=>team.units.some(([unit])=>name===unit)))))throw Error();
 validateKit(data);validateChalk(data);validateFigures(data,ids);validateDice(data);if(check)return;
 serial=Math.max(0,...ids)+1;layout=data;restoreTicks();fitBoard()

}
let theta=.43,tilt=.714,zoom=1,focus=new V(0,1.45,0);
// Reserve extra room for the near edge of the mat with wide lenses.
function lensScale(cam){
 return 1+.9*Math.max(0,Math.tan(cam.fov*pi/360)-Math.tan(25*pi/360))
}
function frame(){
 let w=canvas.clientWidth,h=canvas.clientHeight;
 if(!w||!h)return;
 const half=Math.max(21,28*h/w)*lensScale(camera)/zoom;
 camera.aspect=w/h;
 const distance=half/Math.tan(camera.fov*pi/360);
 // Keep enough depth precision to separate the mat from its plinth.
 camera.near=Math.max(.035,distance*.02);camera.far=distance+150;
 const label=tilt>1.56?'Angled view':'Overhead';
 if($('top').textContent!==label)$('top').textContent=label;
 camera.userData.orbitDepth=distance;
 camera.position.setFromSphericalCoords(distance,pi/2-tilt,theta).add(focus);camera.lookAt(focus);
 camera.updateProjectionMatrix();camera.updateMatrixWorld();
 for(const pawn of pawns.values())faceChips(pawn);
 ruler.draw();
 redraw()
}
function resize(){render.setSize(canvas.clientWidth,canvas.clientHeight,false);frame()}
window.onresize=resize;
function lensOpen(open){
 $('fovPanel').hidden=!open;$('fovButton').setAttribute('aria-expanded',String(open))
}
function lensValue(){
 $('fov').value=camera.fov;$('fovValue').textContent=camera.fov+'°'
}
function changeFov(f){
 camera.fov=f;lensValue();frame();try{localStorage.setItem(fovKey,f)}catch{}
}
$('fov').oninput=e=>changeFov(+e.target.value);
$('fovButton').onclick=()=>lensOpen($('fovPanel').hidden);
$('resetFov').onclick=()=>changeFov(+$('fov').defaultValue);
document.addEventListener('pointerdown',e=>{if(!$('lens').contains(e.target))lensOpen(false)});
lensValue();
const rc=new T.Raycaster(),plane=new T.Plane(new V(0,1,0),0);
function ray(e){
 const r=canvas.getBoundingClientRect();
 rc.setFromCamera({x:2*(e.clientX-r.left)/r.width-1,y:1-2*(e.clientY-r.top)/r.height},camera);
 return rc.ray.intersectPlane(plane,new V())
}
function sceneryTargets(){
 const targets=[...objs.values(),...spans.values()];
 for(const m of objs.values())if(m.userData.layers)targets.push(...m.userData.layers);
 return targets
}
function pick(exact=false){
 const targets=sceneryTargets();
 if(!tool&&!deploying)for(const pawn of pawns.values())targets.push(exact?pawn.mini:pawn.proxy);
 if(!deploying&&(!tool||tool==='dice'))targets.push(...diceMeshes);
 const hit=rc.intersectObjects(targets,false)[0];
 if(exact&&!tool&&!deploying&&hit?.object.userData.entry?.kind!=='mini'&&hit?.object.userData.die===undefined){
  const near=rc.intersectObjects([...pawns.values()].map(o=>o.proxy),false)[0];
  if(near&&(!hit||near.distance<hit.distance))return near
 }
 return hit
}
import {chalkRuler} from './ruler.js';
const ruler=chalkRuler($('dist'),canvas,camera);
const cue=new T.Group(),pointerDot=new T.Mesh(new T.SphereGeometry(.085,16,12),new T.MeshBasicMaterial({color:0xfff9e7,depthTest:false}));
pointerDot.renderOrder=5;scene.add(cue,pointerDot);
const side=document.querySelector('aside'),hint=$('note');
function sync(){
 closeSight();syncKit();
 syncChalk(layout);lockControls();syncCounters();syncDice();syncPawns();refreshStands();$('focus').hidden=true;$('stand').hidden=!tipped(selected);
 cue.traverse(o=>{if(o.geometry){o.geometry.dispose();o.material.dispose()}});cue.clear();side.classList.toggle('open',!!selected);
 if(selected){
  const o=selected,t=types[o.kind],mini=o.kind==='mini',bridge=!t&&!mini;
  $('rotate').hidden=$('copy').hidden=bridge||mini;
  $('dims').hidden=mini;
  $('floorControl').hidden=!isDeck(o);
  if(isDeck(o)){
   $('floors').value=floorCount(o);$('floorCount').textContent=floorCount(o);
   $('floors').setAttribute('aria-valuetext',floorCount(o)+(floorCount(o)===1?' floor, ':' floors, ')+floorHeight(o,floorCount(o))+' inches high')
  }
  $('name').textContent=bridge?'Footbridge':mini?assets.get(o.asset).name:t[0];
  if(bridge){
   const a=end(o.p),b=end(o.q);$('dims').textContent=a.distanceTo(b).toFixed(2)+' in span';
   const m=spans.get(o.id);if(m)cue.add(new T.BoxHelper(m,0xfbc373))
  }else{
   const deg=((o.a+(mini?yaw(o.site):0))*180/pi%360+360)%360;
   $('turn').value=deg;$('angle').textContent=deg.toFixed(1)+'°';
   if(mini)$('dims').textContent=describe(o);else{
   $('dims').textContent=[t[1],t[2],floorHeight(o,floorCount(o))].join(' × ')+' in';
   const c=new T.Group();c.position.set(o.x,.054,o.z);c.rotation.y=o.a;
   for(let i of [-1,1])for(let j of [-1,1]){
    const x=i*(t[1]/2+.27),z=j*(t[2]/2+.27);
    let l=new T.Line(new T.BufferGeometry().setFromPoints([new V(x-i*.69,0,z),new V(x,0,z),new V(x,0,z-j*.69)]),new T.LineBasicMaterial({color:0xffc266,depthTest:false}));
    l.renderOrder=3;c.add(l)
   }
   cue.add(c)}
  }
 }
 $('undo').disabled=!canUndo();
 hint.classList.toggle('active',!!deploying||!!incoming||blocked);
 hint.textContent=tool==='dice'?(drag?.action==='throw'?(drag.place?'Move die   ·   Esc to cancel':'Release to throw   ·   Esc to cancel'):'Drag and release to throw   ·   G closes tray'):blocked?'No room here   ·   Move the base to a clear spot':incoming?'Loading miniature… Click a spot on the board to place it.':deploying?'Click to place '+assets.get(deploying.asset).name+'   ·   Alt for mat   ·   Q / E rotate   ·   Esc cancel':selected?.kind==='mini'?'Hold & wheel to rotate   ·   Shift to lift high   ·   Alt for mat   ·   F focus   ·   Hold H for sight (click to pin)':tool==='bridge'?(start?'Choose an edge on another deck':'Choose the first deck edge'):tool==='measure'?(start?'Click to finish measuring · Esc to close':'Click two points to measure in inches'):tool?'Click to place '+types[tool][0].toLowerCase()+'   ·   Q / E rotate   ·   Esc cancel':selected?.kind?'Wheel or Q / E to rotate   ·   Shift for 1°   ·   C duplicate   ·   Delete remove':(layout.terrainLocked?'Terrain locked':'Drag scenery')+'   ·   Right drag to orbit   ·   Middle drag / WASD to pan   ·   Ctrl + left drag to measure   ·   Wheel to zoom';
 redraw()
}
const ghostMat=new T.MeshStandardMaterial({vertexColors:true,transparent:true,opacity:.68,depthWrite:false});
function terrainDrawer(open){
 if(open&&layout?.terrainLocked)return;
 $('shelf').hidden=!open;
 $('terrainTab').setAttribute('aria-expanded',String(open))
}
$('terrainTab').onclick=()=>terrainDrawer($('shelf').hidden);
document.addEventListener('pointerdown',e=>{
 if(!$('shelf').hidden&&!e.target.closest('#terrainTab,#shelf'))terrainDrawer(false)
});
function setTool(k=''){
 if(layout?.terrainLocked&&(k==='bridge'||types[k]))return;
 terrainDrawer(false);
 endLookup();
 ++loading;incoming=null;deploying=null;blocked=false;hideCase();
 placingObjective=false;tool=k;selected=null;start=null;pointerDot.visible=false;ruler.set(null);
 if(ghost)scene.remove(ghost);ghost=null;
 for(let el of document.querySelectorAll('#bridge,#measure,#shelf button'))el.classList.toggle('on',!!k&&(el.dataset.kind||el.id)===k);
 if(types[k]){ghost=new T.Mesh(forms[k],ghostMat);scene.add(ghost);ghost.visible=false}
 sync()
}
function moveSelected(){
 syncKit();
 if(!selected?.kind)return;
 if(selected.kind==='mini'){sync();return}
 forgetSupport(selected.id);
 const m=objs.get(selected.id);m.position.set(selected.x,0,selected.z);m.rotation.y=selected.a;
 if(isDeck(selected))for(const l of layout.links){
  const b=spans.get(l.id);if(!b)continue;
  const a=end(l.p),q=end(l.q),v=q.clone().sub(a),len=v.length();
  const pads=landings.get(l.id);pads[0].position.copy(a);pads[1].position.copy(q);
  b.scale.x=(len+.16)/b.userData.original;b.visible=len>.27;
  b.position.copy(a).lerp(q,.5);b.rotation.y=Math.atan2(-v.z,v.x);b.rotation.z=Math.asin(v.y/Math.max(.001,len))
 }
 sync()
}
function showDistance(a,p){
 pointerDot.visible=!!p&&!a;
 if(pointerDot.visible)pointerDot.position.copy(p);
 ruler.set(a,p);redraw()
}
function updatePreview(e){
 if(placingObjective){previewObjective(e);return}
 if(incoming){incoming.pointer=e;canvas.style.cursor='progress';return}
 if(deploying){
  const s=surface(e,deploying.asset);if(s)relocate(deploying,s);
  if(!s)deploying.site=null;
  const invalid=!!s&&!roomFor(deploying);if(invalid!==blocked){blocked=invalid;sync()}
  canvas.style.cursor=s&&!blocked?'grabbing':'not-allowed';syncPawns();redraw();return
 }
 const f=ray(e),hit=pick(),o=hit?.object.userData.entry;
 if(ghost){ghost.visible=!!f&&Math.max(Math.abs(f.x),Math.abs(f.z))<=boardHalf();if(f)ghost.position.copy(f)}
 if(tool==='bridge'||tool==='measure'){
  const p=tool==='bridge'?(isDeck(o)?end(anchor(o,hit.point)):null):hit?.point||f;
  if(start)showDistance(tool==='bridge'?end(start):start,p);
  else if($('dist').hidden){pointerDot.visible=!!p;if(p)pointerDot.position.copy(p)}
 }
 canvas.style.cursor=tool==='dice'||hit?.object.userData.die!==undefined?'grab':tool?'crosshair':(o&&(!layout.terrainLocked||o.kind==='mini'))||sheetHit()?'grab':'default';
 if(ghost||tool==='measure'||tool==='bridge')redraw()
}
const clamp=x=>limit(x,boardHalf()-.05);
canvas.oncontextmenu=e=>e.preventDefault();
canvas.onauxclick=e=>{if(e.button===1)e.preventDefault()};
window.addEventListener('blur',()=>{if(['ruler','carry','objective'].includes(drag?.action))finishDrag()});
canvas.onpointerdown=e=>{
 if(boardMotion)return;
 if(sighting&&!sighting.pinned){if(sighting.dest){pinSight();return}closeSight();return}
 if(drag)return;
 hideCase();canvas.setPointerCapture(e.pointerId);
 const f=ray(e),hit=pick(true),o=hit?.object.userData.entry;
 if(e.button===0&&e.ctrlKey&&!previousView){
  e.preventDefault();
  const origin=hit?.point||f;
  drag={action:'ruler',origin,pointer:e.pointerId};
  canvas.style.cursor='crosshair';showDistance(origin,origin);return
 }
 const base={x:e.clientX,y:e.clientY,theta,tilt,focus:focus.clone(),f};
 if(e.button!==0||previousView){
  drag={...base,action:e.button!==1?'orbit':'pan'};
  if(drag.action==='pan'){
   e.preventDefault();
   // Near the horizon the ground plane may be miles from the cursor.
   drag.screen=new T.Plane().setFromNormalAndCoplanarPoint(camera.getWorldDirection(new V()),focus);
   drag.f=rc.ray.intersectPlane(drag.screen,new V())
  }
  return
 }
 if(kitPress(e,hit))return;
 if(incoming){incoming.drop=e;hint.textContent='Placing miniature…';return}
 if(deploying){const target=surface(e,deploying.asset);if(target)place(target);else hint.textContent='Click inside the board to place the miniature   ·   Esc cancels';return}
 if(tool==='dice'||(!tool&&hit?.object.userData.die!==undefined)){beginThrow(e,hit?.object.userData.die);return}
 if(tool==='measure'){
  if(start){updatePreview(e);start=null;hint.textContent='Click to start another measurement   ·   Esc to close'}
  else{start=hit?.point||f;sync();updatePreview(e)}
  return
 }
 if(tool==='bridge'){
  if(!isDeck(o)){hint.textContent='Pick a low or high deck to attach the bridge';return}
  const p=anchor(o,hit.point);
  if(!start){start=p;sync();return}
  if(start.id===o.id){hint.textContent='Pick a different deck';return}
  remember();const l={id:serial++,p:start,q:p};layout.links.push(l);setTool();selected=l;renewBridges();sync();storeMap();return
 }
 if(ghost){
  if(!f||Math.max(Math.abs(f.x),Math.abs(f.z))>boardHalf())return;
  remember();let n=add(tool,f.x,f.z,ghost.rotation.y);setTool();selected=n;recollect();storeMap();return
 }
 if(layout.terrainLocked&&o&&o.kind!=='mini'){selected=null;sync();return}
 selected=o||null;sync();
 if(o?.kind==='mini')drag={...base,action:'carry',startTime:e.timeStamp};
 else if(o?.kind&&f)drag={...base,action:'slide',ox:o.x-f.x,oz:o.z-f.z};
};
canvas.onpointermove=e=>{
 hoverPoint=e;
 if(drag?.action==='objective'){kitMove(e);return}
 if(sighting&&!sighting.pinned){aimSight(e);return}
 if(drag?.action==='ruler'){
  if(e.pointerId!==drag.pointer)return;
  if(!(e.buttons&1)){finishDrag();return}
  const floor=ray(e);
  showDistance(drag.origin,pick(true)?.point||floor);return
 }
 if(!drag){
  if(previousView){canvas.style.cursor=lights.lens?.active?'crosshair':'grab';return}
  updatePreview(e);return
 }
 let dx=e.clientX-drag.x,dy=e.clientY-drag.y;
 if(drag.action==='deploy'){updatePreview(e);return}
 if(drag.action==='tray'){
  if(Math.hypot(dx,dy)>4)startTrayThrow(e);
  return
 }
 if(drag.action==='sheet'){moveSheet(e);return}
 if(drag.action==='throw'){swingDice(e);return}
 if(drag.action==='orbit'){
  theta=drag.theta-dx*.007;tilt=Math.min(pi/2-.001,Math.max(.16,drag.tilt+dy*.006));frame()
 }else if(drag.action==='pan'&&drag.f){
  let q=ray(e);if(drag.screen)q=rc.ray.intersectPlane(drag.screen,new V());
  if(q){focus.add(drag.f.clone().sub(q));focus.y=T.MathUtils.clamp(focus.y,0,16);frame()}
 }else if(drag.action==='carry'&&selected){
  if((!drag.moved||drag.turnOnly)&&Math.hypot(dx,dy)<3)return;
  drag.turnOnly=false;
  const s=surface(e,selected.asset);if(!drag.moved)grab(e);
  canvas.style.cursor=s?'grabbing':'not-allowed';
  if(s)sweep(s,e);else{moveGuide(null);redraw()}
  if(!s)hint.textContent='Release outside the table to cancel'
 }else if(drag.action==='slide'&&selected){
  const f=ray(e);if(!f||Math.hypot(dx,dy)<2)return;
  if(!drag.moved){remember();drag.moved=true}
  selected.x=clamp(f.x+drag.ox);selected.z=clamp(f.z+drag.oz);moveSelected()
 }
};
function finishDrag(e){
 if(drag?.action==='ruler'&&e&&e.pointerId!==drag.pointer)return;
 const d=drag;drag=null;
 if(d?.action==='objective'){kitDrop(d,e);return}
 if(d?.action==='ruler'){
  showDistance(null,null);
  canvas.style.cursor=tool?'crosshair':'grab';
  return
 }
 if(d?.action==='deploy'){
  canvas.style.cursor='grab';
  if(e?.type!=='pointerup'){setTool();return}
  // A tap leaves the figure on the pointer for click-to-place.
  if(Math.hypot(e.clientX-d.x,e.clientY-d.y)<4)return;
  if(incoming){incoming.drop=e;return}
  const site=deploying&&surface(e,deploying.asset);
  if(site)place(site);else setTool();
  return
 }
 if(d?.action==='tray'){canvas.style.cursor='grab';sync();return}
 if(d?.action==='sheet'){dropSheet(d,e);return}
 if(d?.action==='orbit'&&lights.lens?.active&&e?.type==='pointerup'&&e.button===0&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<4){
  chooseFocus(e,false);return
 }
 if(d?.action==='throw'){releaseDice(d,e);return}
 if(d?.action==='carry'&&d.moved){
  moveGuide(null);releaseHand(d,e);canvas.style.cursor='grab'
 }else if(d?.moved){renewBridges();resolveCrowding();resettleDice();storeMap()}
 redraw()
}
canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=finishDrag;
canvas.onpointerleave=()=>{hoverPoint=null;if(placingObjective){syncKit();redraw()}if(deploying){deploying.site=null;blocked=false;sync()}if(ghost){ghost.visible=false;redraw()}};
function spin(v){
 if(drag)return;
 if(deploying){deploying.a+=v;blocked=!!deploying.site&&!roomFor(deploying);sync();return}
 if(ghost){ghost.rotation.y+=v;redraw()}
 else if(selected?.kind){remember();tryRotate(selected.a+v)}
}
canvas.onwheel=e=>{
 e.preventDefault();
 if(drag?.action==='throw'||drag?.action==='tray'){wheelDice(e);return}
 if(drag?.action==='sheet'||drag?.action==='ruler')return;
 if(drag?.action==='deploy'){
  if(deploying&&e.deltaY){deploying.a-=Math.sign(e.deltaY)*(e.shiftKey?1:5)*pi/180;updatePreview(e)}
  return
 }
 if(drag?.action==='carry'){
  if(!e.deltaY)return;
  if(!drag.moved){grab(e);drag.turnOnly=true}
  selected.a-=Math.sign(e.deltaY)*(e.shiftKey?1:5)*pi/180;
  sweep(selected.site,e);return
 }
 if(!previousView&&selected?.kind&&selected.kind!=='mini'&&(!drag||drag.action==='slide')){
  if(!e.deltaY)return;
  const angle=selected.a-Math.sign(e.deltaY)*(e.shiftKey?1:5)*pi/180;
  if(drag){
   if(!drag.moved){remember();drag.moved=true}
   selected.a=angle;moveSelected()
  }else{
   remember();tryRotate(angle)
  }
  return
 }
 if(e.shiftKey&&(ghost||deploying||selected?.kind)){spin(-Math.sign(e.deltaY)*pi/180);return}
 const floor=ray(e),hit=pick(),next=T.MathUtils.clamp(zoom*Math.exp(-e.deltaY*.0013),.36,14);
 // Scale the camera offset about the object under the pointer. This also
 // keeps its height in the orbit target when zooming in on raised decks.
 const p=hit?.point||floor;
 if(p&&p.distanceTo(focus)<Math.max(60,80/zoom)){
  focus.lerp(p,1-zoom/next);
  focus.y=T.MathUtils.clamp(focus.y,0,16)
 }
 zoom=next;frame();
 if(deploying||tool)updatePreview(e)
};
const floorSlider=$('floors');
let floorGesture=null;
floorSlider.onpointerdown=()=>{floorGesture={piece:selected,recorded:false}};
floorSlider.onpointerup=floorSlider.onpointercancel=floorSlider.onblur=()=>{floorGesture=null};
floorSlider.oninput=()=>{
 const o=selected,wanted=+floorSlider.value;
 if(!isDeck(o)||drag||floorCount(o)===wanted)return;
 settleNow();
 const before=JSON.stringify(layout),previous=floorCount(o);
 // Existing landings stay on their level. Move only those losing their
 // support. Reject a collapse if it would stack two bases on one spot.
 const shifted=[];
 const clampFloor=site=>{
  if(site.id===o.id&&site.floor>wanted){
   shifted.push([site,site.floor]);site.floor=wanted
  }
 };
 const onDeck=layout.figures.filter(f=>f.site.type==='deck'&&f.site.id===o.id);
 const standing=onDeck.filter(f=>assets.has(f.asset)&&roomFor(f));
 o.floors=wanted;
 for(const l of layout.links){clampFloor(l.p);clampFloor(l.q)}
 for(const f of onDeck)clampFloor(f.site);
 for(const item of layout.objectives||[])if(item.site.type==='deck')clampFloor(item.site);
 if(standing.some(f=>!roomFor(f))){
  for(const [site,floor] of shifted)site.floor=floor;
  o.floors=previous;floorSlider.value=previous;
  hint.textContent='Move the miniature clear before changing these floors.';return
 }
 if(floorGesture?.piece!==o||!floorGesture.recorded)remember(before);
 if(floorGesture?.piece===o)floorGesture.recorded=true;
 forgetSupport(o.id);buildFloors(objs.get(o.id),o,true);
 if(shifted.length)renewBridges();else dressTable();
 sync();resolveCrowding();resettleDice();storeMap()
};
$('turn').onpointerdown=()=>remember();
$('turn').oninput=()=>{if(selected?.kind){tryRotate(Number($('turn').value)*pi/180-(selected.kind==='mini'?yaw(selected.site):0))}};
$('close').onclick=()=>setTool();
$('remove').onclick=()=>{
 if(!selected)return;
 remember();let id=selected.id;
 if(selected.kind!=='mini'){
  if(selected.kind)forgetSupport(id);
  else{forgetSupport(selected.p.id);forgetSupport(selected.q.id)}
 }
 layout.figures=layout.figures.filter(o=>o.id!==id);
 const removed=new Set([id,...layout.links.filter(l=>l.p.id===id||l.q.id===id).map(l=>l.id)]);
 for(const item of layout.objectives||[])if(removed.has(item.site.id))item.site=ground(pose(item.site).p);
 for(const o of layout.figures)if(removed.has(o.site.id))relocate(o,ground(pose(o.site).p));
 layout.pieces=layout.pieces.filter(o=>o.id!==id);
 layout.links=layout.links.filter(l=>l.id!==id&&l.p.id!==id&&l.q.id!==id);selected=null;recollect();resettleDice();storeMap()
};
$('copy').onclick=()=>{
 if(!selected?.kind)return;const o=selected;
 if(o.kind==='mini')return duplicate(o);
 remember();
 selected=add(o.kind,clamp(o.x+(o.x<14?2:-2)),clamp(o.z+1.34),o.a);
 if(isDeck(o))selected.floors=floorCount(o);
 recollect();storeMap()
};
$('top').onclick=()=>{
 const flat=tilt>1.56;theta=flat?.43:0;tilt=flat?.714:pi/2-.001;focus.set(0,flat?1.45:0,0);zoom=(flat?1:.69)*18/boardHalf();
 frame()
};
for(let k of ['measure','bridge'])$(k).onclick=()=>setTool(tool===k?'':k);
const layouts=planner(types,anchor,plan=>{
 if(layout.terrainLocked||drag)return;
 remember();const {figures:team,activated,round,objectives}=layout;
 for(const item of objectives||[])item.site=ground(pose(item.site).p);
 for(const o of team)relocate(o,ground(pose(o.site).p));
 adopt(plan);
 Object.assign(layout,{figures:team,activated,round,objectives});
 setTool();recollect();storeMap();resumeCase()
},()=>layout,seed=>{
 if(!layout||layout.terrainLocked||drag||seed===(layout.detailSeed??4197))return;
 remember();layout.detailSeed=seed;dressTable();redraw();storeMap()
});
$('clear').onclick=()=>{if(layout.terrainLocked||drag)return;remember();layout={size:layout.size,pieces:[],links:[],figures:[],dice:[]};restoreTicks();setTool();recollect();storeMap()};
$('undo').onclick=()=>{
 if(!canUndo()||drag)return;
 const previous=JSON.parse(history.pop());
 previous.terrainLocked=layout.terrainLocked;
 restore(previous);setTool();recollect();layouts.current();storeMap()
};

// A reversible low-angle camera. Entering this view never overwrites the saved lens.
let previousView=null;
const stops=[1.4,2,2.8,3.5,4.5,5.6,8,11,16];
let focusTimer;
function chooseFocus(e,frameIt){
 if(!lights.lens?.active)return;
 const floor=ray(e);
 const hit=rc.intersectObjects([...sceneryTargets(),...diceMeshes,...[...pawns.values()].map(o=>o.mini),mat],false)[0];
 if(!hit)return;
 const p=hit.point;
 lights.lens.focus.copy(p);
 if(frameIt){
  focus.copy(p);zoom=Math.max(6.7,zoom);
  tilt=Math.min(tilt,.44);frame()
 }else{
  const mark=$('focusMark');mark.hidden=false;
  mark.style.left=e.clientX+'px';mark.style.top=e.clientY+'px';
  clearTimeout(focusTimer);focusTimer=setTimeout(()=>mark.hidden=true,580)
 }
 redraw()
}
function setPhoto(on){
 if(!lights.lens)return;
 lights.lens.active=on;
 document.body.classList.toggle('photo',on);
 $('focusMark').hidden=true;
 if(on){lights.lens.focus.copy(focus);canvas.style.cursor='crosshair'}
 else canvas.style.cursor='default';
 redraw()
}
function togglePhoto(){
 if(drag||!lights.lens)return;
 if(!previousView)showcase(true);
 setPhoto(!lights.lens.active)
}
$('macro').onclick=togglePhoto;
$('exitLens').onclick=()=>showcase();
$('fStop').oninput=e=>{
 const f=stops[e.target.value];lights.lens.aperture=f;$('stopText').textContent='f/'+f;redraw()
};
$('ev').oninput=e=>{
 const v=+e.target.value;lights.lens.exposure=v;$('evText').textContent=(v>0?'+':'')+v.toFixed(1)+' EV';redraw()
};
$('snap').onclick=()=>{
 const shot=document.createElement('canvas');shot.width=canvas.width;shot.height=canvas.height;
 const ctx=shot.getContext('2d'),plate=$('hallBackdrop');
 ctx.fillStyle='#121517';ctx.fillRect(0,0,shot.width,shot.height);
 if(!plate.hidden){
  ctx.filter='blur(2px)';ctx.drawImage(plate,0,0,shot.width,shot.height);ctx.filter='none'
 }
 ctx.drawImage(canvas,0,0);
 shot.toBlob(blob=>{
  if(!blob)return;
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='Foundry - macro.png';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 })
};
function showcase(keep=false){
 terrainDrawer(false);
 if(drag)return;
 $('layoutPanel').hidden=$('lightPanel').hidden=true;
 $('densityToggle').setAttribute('aria-expanded','false');$('lightToggle').setAttribute('aria-expanded','false');
 if(!previousView){
  setTool();previousView={theta,tilt,zoom,focus:focus.clone(),fov:camera.fov};
  document.body.classList.add('viewing');
  if(keep===true&&zoom>1.35)zoom=Math.min(14,zoom*canvas.clientHeight/Math.max(1,canvas.clientHeight-177));
  else{
   camera.fov=16;theta=.082;tilt=.414;focus.set(0,.61,1.6);
   zoom=Math.min(2.01,canvas.clientWidth/canvas.clientHeight*1.098)
  }
 }else{
  setPhoto(false);
  ({theta,tilt,zoom,focus}=previousView);camera.fov=previousView.fov;
  previousView=null;document.body.classList.remove('viewing')
 }
 lensValue();lensOpen(false);resize()
}
$('leaveView').onclick=$('show').onclick=showcase;
$('watch').onclick=async()=>{
 if(drag)return;
 $('layoutPanel').hidden=true;$('densityToggle').setAttribute('aria-expanded','false');
 setTool();const token=loading;
 hint.textContent='Opening Furnace Watch…';
 try{
  await loadPatrol();if(token!==loading||layout.terrainLocked)return;
  const piece=(id,kind,x,z,a=0)=>({id,kind,x,z,a});
  const pieces=[piece(1,'deck',-8.3,6.8,-.04),piece(2,'deck',8.65,6.8,.24),piece(3,'deck',-8.3,-10.25,-.07),
   piece(4,'arch',-.47,-1.5,.015),piece(5,'tank',10.8,-9.1,.09),piece(6,'wall',-12.7,.55,-.035),piece(7,'wall',4.1,-10.1,.21)];
  const links=[{id:8,p:{id:1,x:0,z:-2.5},q:{id:3,x:0,z:2.5}}];
  const figures=bothForces(9,11.4);
  remember();restore({size:layout.size,pieces,links,figures,dice:[]});setTool();recollect();storeMap();
  showcase()
 }catch(err){console.error(err);hint.textContent='Could not open Furnace Watch.'}
};

window.onkeydown=e=>{
 if(e.target.matches?.('#layoutSeed,#detailSeed'))return;
 if(e.key==='Alt'&&(deploying||drag?.action==='carry'))e.preventDefault();
 if(drag){if(e.key==='Escape'&&['objective','carry','throw','tray','deploy','ruler'].includes(drag.action))finishDrag();return}
 let k=e.key.toLowerCase();
 if(k==='escape'&&!$('kitPanel').hidden){kitPanel(false);return}
 if(k==='escape'&&!$('shelf').hidden){terrainDrawer(false);$('terrainTab').focus();return}
 if(k==='m'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.repeat){togglePhoto();return}
 if(k==='v'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.repeat){showcase();return}
 if(previousView){if(k==='escape')showcase();return}
 if(playShortcut(e,k)){e.preventDefault();return}
 if(k==='escape'&&!$('fovPanel').hidden){lensOpen(false);return}
 if(k==='g'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.repeat){$('diceTool').click();return}
 if(k==='f'&&!e.ctrlKey)focusLocated();
 if(k==='s'&&e.ctrlKey){e.preventDefault();$('save').click()}
 if(k==='escape')setTool();
 if(k==='q'||k==='e')spin((k==='q'?1:-1)*pi/36);
 if(k==='r')standUp();
 if(k==='c'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.repeat)$('copy').click();
 if(k==='delete'||k==='backspace')$('remove').click();
 if(k==='z'&&e.ctrlKey){e.preventDefault();$('undo').click()}
};
