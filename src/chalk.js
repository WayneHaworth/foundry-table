import * as T from 'three';

const lifetime=20_000,limit=64;
const up=new T.Vector3(0,1,0),plane=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
const fresh=(m,now)=>now-m.at>=0&&now-m.at<lifetime;

// A broken edge, a second pass and a little loose dust on the mat.
export function chalkPaper(width,height,seed,draw){
 const paper=document.createElement('canvas');
 paper.width=width;paper.height=height;
 const c=paper.getContext('2d');
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 c.lineCap='round';c.lineJoin='round';
 function stroke(points){
  for(let pass=0;pass<12;pass++){
   const offset=(random()-.5)*5;
   const path=new Path2D();
   if(points instanceof Path2D)path.addPath(points,new DOMMatrix().translate(random()*2-1,offset));
   else for(const [x,y] of points)path.lineTo(x+random()*2-1,y+offset+random()*2-1);
   c.lineWidth=pass===0?5:1+random()*2;
   c.strokeStyle=pass===0?'#ffffff94':'#ffffff39';
   c.stroke(path)
  }
 }
 draw(stroke,random);
 const image=c.getImageData(0,0,width,height),data=image.data;
 for(let i=3;i<data.length;i+=4)if(data[i]){
  data[i]*=.38+.86*random();
  // Retain the white pigment at subpixel widths in the mip chain.
  data[i-3]=data[i-2]=data[i-1]=255
 }
 c.putImageData(image,0,0);
 return paper
}
function chalkTexture(...args){
 const texture=new T.CanvasTexture(chalkPaper(...args));
 texture.anisotropy=4;return texture
}
export const outline=chalkTexture(192,192,773,(stroke,random)=>{
 const points=[];
 for(let i=0;i<=113;i++){
  const angle=i*.056,r=88+Math.sin(angle*5)*.8+random()*1.4;
  points.push([96+Math.cos(angle)*r,96+Math.sin(angle)*r])
 }
 stroke(points);stroke(points.slice(23,49));stroke(points.slice(81,94))
});
function arrow(length,seed){
 const w=Math.min(2048,Math.max(50,Math.round(length*116)));
 return chalkTexture(w,80,seed,(stroke,random)=>{
  const head=Math.min(40,w*.4),end=w-5;
  let x=4;
  while(x<end-head-7){
   const next=Math.min(end-head-7,x+25+random()*16);
   if(next-x>9)stroke([[x,40],[x+(next-x)*.5,39+random()*2],[next,40]]);
   x=next+10+random()*7
  }
  stroke([[end-head-4,40],[end,40]]);
  stroke([[end-head,40-head*.56],[end,40],[end-head,40+head*.49]])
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
