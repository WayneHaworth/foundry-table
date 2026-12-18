import * as T from 'three';

const lifetime=20_000,limit=64;
const up=new T.Vector3(0,1,0),plane=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
const fresh=(m,now)=>now-m.at>=0&&now-m.at<lifetime;

export function chalkPaper(width,height,seed,draw){
 const paper=document.createElement('canvas');
 paper.width=width;paper.height=height;
 const c=paper.getContext('2d');
 c.lineCap='butt';c.lineJoin='miter';
 draw(c);
 return paper
}
function chalkTexture(...args){
 const texture=new T.CanvasTexture(chalkPaper(...args));
 texture.anisotropy=4;return texture
}
export const outline=chalkTexture(256,256,773,c=>{
 c.strokeStyle='rgba(255,255,255,0.82)';
 c.lineWidth=3.5;
 c.setLineDash([12,10]);
 c.beginPath();c.arc(128,128,116,0,Math.PI*2);c.stroke();
 c.setLineDash([]);
 c.lineWidth=2.5;
 c.strokeStyle='rgba(255,255,255,0.55)';
 for(const a of [0,Math.PI/2,Math.PI,Math.PI*1.5]){
  const x=Math.cos(a),y=Math.sin(a);
  c.beginPath();c.moveTo(128+x*106,128+y*106);c.lineTo(128+x*124,128+y*124);c.stroke()
 }
});
function arrow(length,seed){
 const w=Math.min(2048,Math.max(64,Math.round(length*128)));
 return chalkTexture(w,64,seed,c=>{
  const head=Math.min(22,w*.32),end=w-4;
  c.strokeStyle='rgba(255,255,255,0.78)';
  c.lineWidth=3;
  c.setLineDash([14,12]);
  c.beginPath();c.moveTo(2,32);c.lineTo(Math.max(2,end-head+2),32);c.stroke();
  c.setLineDash([]);
  c.fillStyle='rgba(255,255,255,0.92)';
  c.beginPath();
  c.moveTo(end,32);
  c.lineTo(end-head,32-head*.42);
  c.lineTo(end-head*.78,32);
  c.lineTo(end-head,32+head*.42);
  c.closePath();
  c.fill()
 })
}
function makeTrace(m){
 const g=new T.Group(),from=new T.Vector3().fromArray(m.from),to=new T.Vector3().fromArray(m.to);
 const normal=new T.Vector3().fromArray(m.normal);
 function mark(map){
  const mat=new T.MeshBasicMaterial({map,color:[0xddefff,0xffe2c4,0xfff6df][m.side],
   transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true});
  const mesh=new T.Mesh(plane,mat);g.add(mesh);return mesh
 }
 const ring=mark(outline);
 ring.scale.setScalar(2.17*m.radius);
 ring.position.copy(from).addScaledVector(normal,.034);
 ring.quaternion.setFromUnitVectors(up,normal);
 ring.rotateY((m.at%6283)*.001);
 const dir=to.sub(from),distance=dir.length();dir.normalize();
 // Stop short of the landing rim. Short shuffles can start inside the outline.
 const end=distance-m.radius-.18,start=Math.min(m.radius+.12,Math.max(0,end-.58));
 const length=end-start;
 if(length>.14){
  const path=mark(arrow(length,m.at));
  const across=new T.Vector3().crossVectors(dir,normal);
  if(across.lengthSq()<.001)across.set(1,0,0);
  across.normalize();
  const top=new T.Vector3().crossVectors(across,dir).normalize();
  path.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(dir,top,across));
  path.position.copy(from).addScaledVector(dir,(start+end)/2).addScaledVector(up,.045);
  path.scale.set(length,Math.min(.69,length*1.25),1)
 }
 return g
}

export function recordMove(layout,pickup,dest,radius,side,supports){
 if(pickup.p.distanceTo(dest)<.09)return;
 const now=Date.now();
 const traces=(layout.chalk||[]).filter(m=>fresh(m,now)).slice(1-limit);
 traces.push({at:now,from:pickup.p.toArray(),to:dest.toArray(),
  normal:up.clone().applyQuaternion(pickup.q).toArray(),radius,side,supports});
 layout.chalk=traces
}
export function validateChalk(layout){
 const list=layout.chalk;
 if(list===undefined)return;
 const vector=a=>Array.isArray(a)&&a.length===3&&a.every(n=>Number.isFinite(n)&&Math.abs(n)<100);
 if(!Array.isArray(list)||list.length>limit||list.some(m=>
  !Number.isSafeInteger(m.at)||!vector(m.from)||!vector(m.to)||!vector(m.normal)||
  Math.abs(Math.hypot(...m.normal)-1)>.001||![0,1,2].includes(m.side)||
  !Number.isFinite(m.radius)||m.radius<=0||m.radius>18||
  !Array.isArray(m.supports)||m.supports.length>4||!m.supports.every(Number.isSafeInteger)))throw Error()
}

// A slow timer also fades marks when wind, mist and the clock are all paused.
export function chalkLayer(scene,redraw){
 const drawn=new Map();
 let timer;
 const key='foundry.chalk.opacity.v2',slider=document.getElementById('chalkOpacity');
 const toggle=document.getElementById('chalkToggle'),panel=document.getElementById('chalkPanel');
 try{
  const v=localStorage.getItem(key);
  if(v!==null&&Number.isFinite(+v))slider.value=v
 }catch{}
 function label(){
  const text=slider.value==='0'?'Off':slider.value+'%';
  document.getElementById('chalkValue').textContent=text;
  slider.setAttribute('aria-valuetext',text)
 }
 label();
 slider.oninput=()=>{
  label();clearTimeout(timer);fade();
  try{localStorage.setItem(key,slider.value)}catch{}
 };
 document.getElementById('resetChalk').onclick=()=>{slider.value=slider.defaultValue;slider.oninput()};
 function open(show){
  panel.hidden=!show;toggle.setAttribute('aria-expanded',String(show));
  if(show)slider.focus({preventScroll:true})
 }
 toggle.onclick=()=>open(panel.hidden);
 document.addEventListener('pointerdown',e=>{
  if(!panel.hidden&&!panel.contains(e.target)&&!toggle.contains(e.target))open(false)
 });
 document.addEventListener('keydown',e=>{
  if(panel.hidden)return;
  if(e.key==='Escape'){open(false);toggle.focus();e.stopPropagation()}
  else if(e.key==='v'||e.key==='m')open(false)
 },true);
 function remove(m,g){
  scene.remove(g);drawn.delete(m);
  for(const {material} of g.children){
   if(material.map!==outline)material.map.dispose();
   material.dispose()
  }
 }
 function fade(){
  timer=null;
  const now=Date.now();
  let delay=200;
  for(const [m,g] of drawn){
   if(!fresh(m,now)){remove(m,g);continue}
   delay=Math.min(delay,m.at+lifetime-now);
   const age=(now-m.at)/lifetime;
   // Light chalk on the dark mat stays prominent after tone mapping.
   const opacity=(+slider.value/100)*(.76+.24*Math.exp(-age*16))*(1-age*age*(3-2*age));
   g.visible=opacity>0;
   for(const mesh of g.children)mesh.material.opacity=opacity
  }
  redraw();
  if(drawn.size)timer=setTimeout(fade,delay)
 }
 return function syncChalk(layout){
  if(!layout.chalk&&!drawn.size)return;
  const now=Date.now(),active=new Set((layout.chalk||[]).filter(m=>fresh(m,now)));
  let added=false;
  for(const [m,g] of drawn)if(!active.has(m))remove(m,g);
  for(const m of active)if(!drawn.has(m)){
   const g=makeTrace(m);scene.add(g);drawn.set(m,g);added=true
  }
  if(added){clearTimeout(timer);fade()}
 }
}
