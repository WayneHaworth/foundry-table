export function overlaps(p,q,gap){
  const x=p.x-q.x,z=p.z-q.z,c=Math.abs(q.c*p.c+q.s*p.s),s=Math.abs(q.c*p.s-q.s*p.c);
  return Math.abs(x*p.c-z*p.s)<p.u+q.u*c+q.v*s+gap&&Math.abs(z*p.c+x*p.s)<p.v+q.v*c+q.u*s+gap&&
   Math.abs(x*q.c-z*q.s)<q.u+p.u*c+p.v*s+gap&&Math.abs(z*q.c+x*q.s)<q.v+p.v*c+p.u*s+gap
 }
// A plan is data only. No meshes, physics bodies or undo entries until it is used.
export function makePlan(level,types,anchor,seed,size=36){
 const half=size/2;
 const layoutSeed=seed;
 const random=(()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296));
 const range=(a,b)=>a+(b-a)*random();
 const plan={size,layoutSeed,density:level,detailSeed:layoutSeed,pieces:[],links:[],figures:[],dice:[]},blocked=[];
 let next=1;
 function footprint(o,w=types[o.kind][1],h=types[o.kind][2]){
  const c=Math.cos(o.a),s=Math.sin(o.a);
  return {x:o.x,z:o.z,u:w/2,v:h/2,c,s}
 }
 function inside(p){
  return Math.abs(p.x)+Math.abs(p.c)*p.u+Math.abs(p.s)*p.v<half-.17&&
   Math.abs(p.z)+Math.abs(p.c)*p.v+Math.abs(p.s)*p.u<half-.17
 }
 function add(kind,x,z,a){
  const o={id:next++,kind,x,z,a};
  if(kind==='deck'||kind==='tower')o.detailKey=o.id;
  plan.pieces.push(o);blocked.push(footprint(o));return o
 }
 // Centre each landing in a clear bay. At the two outer junctions
 // reserve the side facing away from the main loop for the diagonal.
 function landing(o,target,axis){
  const pad=anchor(o,target),outer=axis!==undefined;
  const side=outer?axis==='x':Math.abs(pad.x/3)>=Math.abs(pad.z/2.5);
  const inset=v=>Math.max(-.33,Math.min(.33,v*.3));
  pad.x=side?3*Math.sign(pad.x):inset(pad.x);
  pad.z=side?inset(pad.z):2.5*Math.sign(pad.z);
  return pad
 }
 function connect(a,b,axisA,axisB){
  const p=landing(a,b,axisA),q=landing(b,a,axisB);
  plan.links.push({id:next++,p,q});
  const A=planPoint(plan,p),B=planPoint(plan,q);
  const dx=B.x-A.x,dz=B.z-A.z;
  blocked.push(footprint({x:(A.x+B.x)/2,z:(A.z+B.z)/2,a:Math.atan2(-dz,dx)},Math.hypot(dx,dz),2.32))
 }
 const decks=level<15?2:level<35?3:level<70?4:level<90?5:6;
 const crowded=decks>=5;
 const a=add('deck',crowded?range(-6.35,-5):range(-10,-7),range(crowded?-9:-6,crowded?-7.75:-4),range(-.37,.12));
 const b=add('tower',range(crowded?4.8:3.5,crowded?6.5:7.6),decks===2?range(1,4):range(-10,crowded?-7.8:-6),range(-.2,.3));
 const c=decks>=3&&add('deck',crowded?range(5,6.35):range(7,10),range(crowded?7.65:3,crowded?8.5:6),range(-.26,.24));
 const d=decks>=4&&add('deck',range(crowded?-6.35:-7,-4),range(crowded?7.65:6,crowded?8.5:8),range(-.21,.31));
 const shape=decks<4?0:Math.floor(random()*4);
 if(shape!==1||crowded)connect(a,b);
 if(c&&(shape!==2||crowded))connect(b,c);
 if(d&&(shape!==3||crowded))connect(a,d);
 if(d&&shape&&!crowded)connect(d,c);
 if(crowded){
  const l=add('tower',range(-14.4,-14.1),range(-.32,.32),range(-.12,.12));
  connect(l,d,'z','x');
  if(level>=80)connect(a,l,'x','z')
 }
 if(decks===6){
  const r=add('tower',range(14.1,14.4),range(-.32,.32),range(-.12,.12));
  connect(b,r,'x','z');
  if(level===100)connect(r,c,'z','x')
 }
 assignLevels(plan,types,level,random,()=>next++);
 // Leave the near edge clear for two staggered ranks.
 blocked.push(footprint({x:0,z:half-3.85,a:0},7.2,3.7),footprint({x:0,z:3.85-half,a:0},7.2,3.7));
 for(const o of d?[d,c]:c?[c]:[a,b]){
  const x=o.x+Math.sin(o.a)*5,z=o.z+Math.cos(o.a)*5;
  const stair=footprint({kind:'stairs',x,z,a:o.a});
  if(inside(stair)&&!blocked.some(q=>overlaps(stair,q,-.03)))add('stairs',x,z,o.a)
 }
 const zones=[[-13,-12],[13,-11],[-13,3],[1,1],[13,12],[-12,12],[0,-13],[14,-3],[.6,11],[-4,-.5],[1,-5],[-13,-3],[5,-14],[-7,-12],[12,1]];
 const kinds=['tank','tank','arch','wall','pipe','wall','arch','pipe','cargo','cargo','drums','drums','drums','cargo','drums'];
 const pick=list=>list[Math.floor(random()*list.length)];
 const count=5+Math.round(.28*level*size*size/1296);
 const gap=.68-level*.005;
 function scatter(kind,x,z,a){
  const p=footprint({kind,x,z,a});
  if(inside(p)&&!blocked.some(q=>overlaps(p,q,gap)))add(kind,x,z,a)
 }
 for(let j=0;j<zones.length&&plan.pieces.length<count;j++){
  const [x,z]=zones[j].map(v=>v*size/36);
  let kind=kinds[j];if(j>=3&&j<=8&&random()<.65)kind=pick(['cargo','pipe','wall','tank','arch']);
  const prior=plan.pieces.length;
  for(let k=0;k<30&&prior===plan.pieces.length;k++)
   scatter(kind,x+range(-1.6,1.6),z+range(-1.6,1.6),range(-Math.PI,Math.PI))
 }
 for(let i=0;i<3000&&plan.pieces.length<count;i++){
  const kind=pick(i<400?['tank','arch','pipe','wall','cargo','drums']:['cargo','drums','wall']);
  scatter(kind,range(1.5-half,half-1.5),range(1.5-half,half-1.5),range(-Math.PI,Math.PI))
 }
 return plan
}
// Each main landing meets the roof, so a route through a junction never
// requires jumping between floors. Search at most 4^6 roof combinations.
function assignLevels(plan,types,level,random,serial){
 const platforms=plan.pieces;
 const peak=platforms.length<3?2:level>=70&&random()<.42?4:random()<.32?2:3;
 const edges=plan.links.map(link=>{
  const a=planPoint(plan,link.p),b=planPoint(plan,link.q);
  const run=Math.hypot(a.x-b.x,a.z-b.z);
  return {link,i:platforms.findIndex(o=>o.id===link.p.id),j:platforms.findIndex(o=>o.id===link.q.id),run}
 });
 const base=platforms.map(o=>types[o.kind][3]),levels=[];
 const rise=(i,j)=>Math.abs(base[i]-base[j]+3*(levels[i]-levels[j]));
 let score=-Infinity,chosen;
 function search(k){
  if(k===platforms.length){
   const low=Math.min(...levels),high=Math.max(...levels);
   if(low===high)return;
   // Favour a varied skyline with a low approach and a pair of
   // elevated platforms that can carry a second crossing underneath.
   const pair=edges.some(({i,j})=>levels[i]>1&&levels[j]>1);
   const value=random()*3.6-4*(peak-high)-1.4*(low-1)+(pair?2.7:0);
   if(value>score){chosen=levels.slice();score=value}
   return
  }
  for(let f=1;f<=peak;f++){
   levels[k]=f;
   if(edges.every(({i,j,run})=>i>k||j>k||rise(i,j)<=.46*run))search(k+1)
  }
 }
 search(0);
 if(!chosen)throw Error('No accessible deck heights');
 platforms.forEach((o,i)=>o.floors=chosen[i]);
 let underpasses=0;
 for(const {link:{p,q},i,j,run} of edges){
  p.floor=chosen[i];q.floor=chosen[j];
  if(Math.min(p.floor,q.floor)<2||underpasses>=(level>=75?2:1))continue;
  // An equal drop preserves the grade. Prefer a connection between
  // first floors when it will still leave headroom for the entire span.
  const bothLow=Math.abs(base[i]-base[j])<=.46*run;
  const drop=Math.min(p.floor,q.floor)-1;
  plan.links.push({id:serial(),p:{...p,floor:bothLow?1:p.floor-drop},q:{...q,floor:bothLow?1:q.floor-drop}});
  underpasses++
 }
}
function planPoint(plan,p){
 const o=plan.pieces.find(o=>o.id===p.id),c=Math.cos(o.a),s=Math.sin(o.a);
 return {x:o.x+p.x*c+p.z*s,z:o.z+p.z*c-p.x*s}
}

function sketch(canvas,plan,types){
 const c=canvas.getContext('2d'),scale=canvas.width/(plan.size||36),h=canvas.width/2;
 c.setTransform(scale,0,0,scale,h,h);
 c.fillStyle='#252a2d';c.fillRect(-h/scale,-h/scale,plan.size,plan.size);
 c.strokeStyle='#756547';c.lineWidth=.11;c.strokeRect(.4-h/scale,.4-h/scale,plan.size-.8,plan.size-.8);
 c.beginPath();c.arc(0,0,3.3,0,Math.PI*2);c.stroke();
 for(const z of [-4.3,4.3]){c.beginPath();c.moveTo(-h/scale,z);c.lineTo(h/scale,z);c.stroke()}
 for(const o of plan.pieces){
  const [,w,h]=types[o.kind];c.save();c.translate(o.x,o.z);c.rotate(-o.a);
  c.beginPath();
  if(o.kind==='tank')c.arc(0,0,w*.5,0,Math.PI*2);
  else c.rect(-w/2,-h/2,w,h);
  const deck=o.kind==='tower'||o.kind==='deck';
  c.fillStyle=deck?['','#765230','#9b6131','#b8702f','#d39144'][o.floors]:o.kind==='tank'?'#32696b':'#525f67';
  c.strokeStyle=deck?'#ffce80':'#9caeb3';c.lineWidth=.15;
  c.fill();c.stroke();
  if(o.kind==='stairs')for(let i=-2;i<=2;i+=.66)c.fillRect(-1,i,2,.2),c.strokeRect(-1,i,2,.01);
  if(o.kind==='tower')c.strokeRect(-w/2+.45,-h/2+.45,w-.9,h-.9);
  c.restore()
 }
 for(const l of plan.links){
  const a=planPoint(plan,l.p),b=planPoint(plan,l.q);
  c.beginPath();c.moveTo(a.x,a.z);c.lineTo(b.x,b.z);c.lineCap='round';
  c.strokeStyle='#e3b677';c.lineWidth=2.22;c.stroke();c.strokeStyle='#715641';c.lineWidth=1.91;c.stroke();
  if(plan.links.some(other=>other!==l&&other.p.id===l.p.id&&other.q.id===l.q.id)){
   c.strokeStyle='#ffce80';c.lineWidth=.22;c.stroke()
  }
 }
 c.font='bold 1.96px Consolas, monospace';c.textAlign='center';c.textBaseline='middle';
 for(const o of plan.pieces)if(o.floors){
  const label=(types[o.kind][3]+3*(o.floors-1))+'″';
  c.fillStyle='#201e1b';c.fillRect(o.x-1.77,o.z-1.1,3.54,2.2);
  c.fillStyle='#ffe2ac';c.fillText(label,o.x,o.z+.08)
 }
}
export function planner(types,anchor,apply,active,redress){
 const $=id=>document.getElementById(id),toggle=$('densityToggle'),slider=$('density'),panel=$('layoutPanel');
 const key='foundry.sluice.density.1',fresh=()=>Math.floor(Math.random()*1000000);
 const field=$('layoutSeed'),details=$('detailSeed');
 let seed=fresh(),next;
 const digits=n=>String(n).padStart(6,'0');
 function current(){
  const map=active();
  $('boardDetails').hidden=!map?.pieces.some(o=>o.kind==='deck'||o.kind==='tower');
  if(!map)return;
  if(next&&next.size!==(map.size||36))update();
  $('activeMap').textContent=Number.isInteger(map.layoutSeed)?'On table · '+digits(map.layoutSeed)+' / '+map.density+'%':'On table · Custom';
  details.value=digits(map.detailSeed??4197)
 }
 try{const v=localStorage.getItem(key);if(v!==null&&Number.isFinite(+v))slider.value=v}catch{}
 function build(){return makePlan(+slider.value,types,anchor,seed,active()?.size)}
 function update(){
  next=build();
  if(document.activeElement!==field)field.value=digits(seed);
  const v=+slider.value;
  $('densityValue').textContent=v+'%';
  slider.setAttribute('aria-valuetext',v+'% density, '+next.pieces.length+' terrain pieces');
  $('layoutCount').textContent=next.pieces.length+' pieces  /  '+next.links.length+(next.links.length===1?' bridge':' bridges');
  sketch($('layoutPlan'),next,types);
  toggle.title='Layout density · '+v+'%';
 }
 function open(value){
  panel.hidden=!value;toggle.setAttribute('aria-expanded',String(value));
  if(value){current();update();slider.focus({preventScroll:true})}
 }
 for(const input of [field,details]){
  input.onfocus=()=>input.select();
  input.onkeydown=e=>{
   if(e.key==='Enter'){e.preventDefault();input.blur()}
   if(e.key!=='Escape')e.stopPropagation()
  };
  input.oninput=()=>{
   input.value=input.value.replace(/[^0-9]/g,'');
   if(input===field&&input.value!==''){seed=+input.value;update()}
  }
 }
 field.onblur=()=>field.value=digits(seed);
 details.onchange=()=>{if(details.value!=='')redress(+details.value);current()};
 $('redress').onclick=()=>{redress(fresh());current()};
 update();toggle.onclick=()=>open(panel.hidden);
 slider.oninput=()=>{update();try{localStorage.setItem(key,slider.value)}catch{}};
 $('different').onclick=()=>{seed=fresh();update()};
 $('resetDensity').onclick=()=>{slider.value=50;slider.oninput()};
 $('useLayout').onclick=$('shuffle').onclick=()=>{open(false);if(next.size!==(active()?.size||36))update();apply(next);seed=fresh();update()};
 document.addEventListener('pointerdown',e=>{if(!$('layoutTools').contains(e.target))open(false)});
 document.addEventListener('keydown',e=>{
  if(!panel.hidden&&e.key==='Escape'){e.stopPropagation();open(false);toggle.focus()}
 },true);
 return {initial:()=>makePlan(+slider.value,types,anchor,100212),current}
}
