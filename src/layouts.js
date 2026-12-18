// A plan is data only. No meshes, physics bodies or undo entries until it is used.
export function makePlan(level,types,anchor,seed,firstRandom){
 const random=firstRandom||(()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296));
 const range=(a,b)=>a+(b-a)*random();
 const plan={pieces:[],links:[],figures:[],dice:[]},blocked=[];
 let next=1;
 function footprint(o,w=types[o.kind][1],h=types[o.kind][2]){
  const c=Math.cos(o.a),s=Math.sin(o.a);
  return {x:o.x,z:o.z,u:w/2,v:h/2,c,s}
 }
 function inside(p){
  return Math.abs(p.x)+Math.abs(p.c)*p.u+Math.abs(p.s)*p.v<17.83&&
   Math.abs(p.z)+Math.abs(p.c)*p.v+Math.abs(p.s)*p.u<17.83
 }
 function overlaps(p,q,gap){
  const x=p.x-q.x,z=p.z-q.z,c=Math.abs(q.c*p.c+q.s*p.s),s=Math.abs(q.c*p.s-q.s*p.c);
  return Math.abs(x*p.c-z*p.s)<p.u+q.u*c+q.v*s+gap&&Math.abs(z*p.c+x*p.s)<p.v+q.v*c+q.u*s+gap&&
   Math.abs(x*q.c-z*q.s)<q.u+p.u*c+p.v*s+gap&&Math.abs(z*q.c+x*q.s)<q.v+p.v*c+p.u*s+gap
 }
 function add(kind,x,z,a){
  const o={id:next++,kind,x,z,a};
  plan.pieces.push(o);blocked.push(footprint(o));return o
 }
 function connect(a,b){
  const p=anchor(a,b),q=anchor(b,a);
  plan.links.push({id:next++,p,q});
  const A=planPoint(plan,p),B=planPoint(plan,q);
  const dx=B.x-A.x,dz=B.z-A.z;
  blocked.push(footprint({x:(A.x+B.x)/2,z:(A.z+B.z)/2,a:Math.atan2(-dz,dx)},Math.hypot(dx,dz),2.32))
 }
 const decks=level<15?2:level<35?3:level<70?4:level<90?5:6;
 const crowded=decks>=5;
 const a=add('deck',crowded?range(-6.35,-5):range(-10,-7),range(crowded?-9:-6,crowded?-7.75:-4),range(-.37,.12));
 const b=add(decks===2?'deck':'tower',range(crowded?4.8:3.5,crowded?6.5:7.6),decks===2?range(1,4):range(-10,crowded?-7.8:-6),range(-.2,.3));
 const c=decks>=3&&add('deck',crowded?range(5,6.35):range(7,10),range(crowded?7.65:3,crowded?8.5:6),range(-.26,.24));
 const d=decks>=4&&add('deck',range(crowded?-6.35:-7,-4),range(crowded?7.65:6,crowded?8.5:8),range(-.21,.31));
 const shape=decks<4||firstRandom?0:Math.floor(random()*4);
 if(shape!==1||crowded)connect(a,b);
 if(c&&(shape!==2||crowded))connect(b,c);
 if(d&&(shape!==3||crowded))connect(a,d);
 if(d&&shape&&!crowded)connect(d,c);
 if(crowded){
  const l=add('tower',range(-14.4,-14.1),range(-.32,.32),range(-.12,.12));
  connect(l,d);
  if(level>=80)connect(a,l)
 }
 if(decks===6){
  const r=add('tower',range(14.1,14.4),range(-.32,.32),range(-.12,.12));
  connect(b,r);
  if(level===100)connect(r,c)
 }
 for(const o of d?[d,c]:c?[c]:[a,b]){
  const x=o.x+Math.sin(o.a)*5,z=o.z+Math.cos(o.a)*5;
  const stair=footprint({kind:'stairs',x,z,a:o.a});
  if(inside(stair)&&!blocked.some(q=>overlaps(stair,q,-.03)))add('stairs',x,z,o.a)
 }
 const zones=[[-13,-12],[13,-11],[-13,3],[1,1],[13,12],[-12,12],[0,-13],[14,-3],[.6,11],[-4,-.5],[1,-5],[-13,-3],[5,-14],[-7,-12],[12,1]];
 const kinds=['tank','tank','arch','wall','pipe','wall','arch','pipe','cargo','cargo','drums','drums','drums','cargo','drums'];
 const pick=list=>list[Math.floor(random()*list.length)];
 const count=5+Math.round(.28*level);
 const gap=.68-level*.005;
 function scatter(kind,x,z,a){
  const p=footprint({kind,x,z,a});
  if(inside(p)&&!blocked.some(q=>overlaps(p,q,gap)))add(kind,x,z,a)
 }
 for(let j=0;j<zones.length&&plan.pieces.length<count;j++){
  const [x,z]=zones[j];
  let kind=kinds[j];if(!firstRandom&&j>=3&&j<=8&&random()<.65)kind=pick(['cargo','pipe','wall','tank','arch']);
  const prior=plan.pieces.length;
  for(let k=0;k<30&&prior===plan.pieces.length;k++)
   scatter(kind,x+range(-1.6,1.6),z+range(-1.6,1.6),range(-Math.PI,Math.PI))
 }
 for(let i=0;i<3000&&plan.pieces.length<count;i++){
  const kind=pick(i<400?['tank','arch','pipe','wall','cargo','drums']:['cargo','drums','wall']);
  scatter(kind,range(-16.5,16.5),range(-16.5,16.5),range(-Math.PI,Math.PI))
 }
 return plan
}
function planPoint(plan,p){
 const o=plan.pieces.find(o=>o.id===p.id),c=Math.cos(o.a),s=Math.sin(o.a);
 return {x:o.x+p.x*c+p.z*s,z:o.z+p.z*c-p.x*s}
}

function sketch(canvas,plan,types){
 const c=canvas.getContext('2d'),scale=canvas.width/36;
 c.setTransform(scale,0,0,scale,18*scale,18*scale);
 c.fillStyle='#252a2d';c.fillRect(-18,-18,36,36);
 c.strokeStyle='#756547';c.lineWidth=.11;c.strokeRect(-17.6,-17.6,35.2,35.2);
 c.beginPath();c.arc(0,0,3.3,0,Math.PI*2);c.stroke();
 for(const z of [-4.3,4.3]){c.beginPath();c.moveTo(-18,z);c.lineTo(18,z);c.stroke()}
 for(const o of plan.pieces){
  const [,w,h]=types[o.kind];c.save();c.translate(o.x,o.z);c.rotate(-o.a);
  c.beginPath();
  if(o.kind==='tank')c.arc(0,0,w*.5,0,Math.PI*2);
  else c.rect(-w/2,-h/2,w,h);
  const deck=o.kind==='tower'||o.kind==='deck';
  c.fillStyle=deck?'#966437':o.kind==='tank'?'#32696b':'#525f67';
  c.strokeStyle=deck?'#ffce80':'#9caeb3';c.lineWidth=.15;
  c.fill();c.stroke();
  if(o.kind==='stairs')for(let i=-2;i<=2;i+=.66)c.fillRect(-1,i,2,.2),c.strokeRect(-1,i,2,.01);
  if(o.kind==='tower')c.strokeRect(-w/2+.45,-h/2+.45,w-.9,h-.9);
  c.restore()
 }
 for(const l of plan.links){
  const a=planPoint(plan,l.p),b=planPoint(plan,l.q);
  c.beginPath();c.moveTo(a.x,a.z);c.lineTo(b.x,b.z);c.lineCap='round';
  c.strokeStyle='#e3b677';c.lineWidth=2.22;c.stroke();c.strokeStyle='#715641';c.lineWidth=1.91;c.stroke()
 }
}
export function planner(types,anchor,apply){
 const $=id=>document.getElementById(id),toggle=$('densityToggle'),slider=$('density'),panel=$('layoutPanel');
 const key='foundry.sluice.density.1',fresh=()=>Math.floor(Math.random()*4294967296);
 let seed=fresh(),next;
 try{const v=localStorage.getItem(key);if(v!==null&&Number.isFinite(+v))slider.value=v}catch{}
 function build(first){return makePlan(+slider.value,types,anchor,seed,first)}
 function update(){
  next=build();
  const v=+slider.value;
  $('densityValue').textContent=v+'%';
  slider.setAttribute('aria-valuetext',v+'% density, '+next.pieces.length+' terrain pieces');
  $('layoutCount').textContent=next.pieces.length+' pieces  /  '+next.links.length+(next.links.length===1?' bridge':' bridges');
  sketch($('layoutPlan'),next,types);
  toggle.title='Layout density · '+v+'%';
 }
 function open(value){
  panel.hidden=!value;toggle.setAttribute('aria-expanded',String(value));
  if(value){update();slider.focus({preventScroll:true})}
 }
 update();toggle.onclick=()=>open(panel.hidden);
 slider.oninput=()=>{update();try{localStorage.setItem(key,slider.value)}catch{}};
 $('different').onclick=()=>{seed=fresh();update()};
 $('resetDensity').onclick=()=>{slider.value=50;slider.oninput()};
 $('useLayout').onclick=$('shuffle').onclick=()=>{open(false);apply(next);seed=fresh();update()};
 document.addEventListener('pointerdown',e=>{if(!$('layoutTools').contains(e.target))open(false)});
 document.addEventListener('keydown',e=>{
  if(!panel.hidden&&e.key==='Escape'){e.stopPropagation();open(false);toggle.focus()}
 },true);
 return {initial:rnd=>build(rnd)}
}
