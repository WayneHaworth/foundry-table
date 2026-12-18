import {makeStand,marks,sheetX,sheetW,sheetH} from './stands.js';
import {teams,guide} from './rosters.js';

// These extensions sit beyond the playing surface. Neither their models nor
// their sample dice participate in physics, saving or range measurements.
import {artwork,W,H} from './dossier.js';
const used=new Set();
import {tabletop} from './oak.js';
const stands=[];
const guardType=new FontFace('Cinzel','url(data:font/ttf;base64,__CINZEL__)',{weight:'400 900'});
function loadType(){return guardType.load().then(font=>document.fonts.add(font)).catch(()=>{})}
function setupStands(){
 const table=tabletop();oakTable=table;scene.add(table);
 const sw=$('oakSwitch'),setting='foundry.sluice.oak';
 try{sw.checked=localStorage.getItem(setting)!=='off'}catch{}
 const toggle=()=>{table.visible=sw.checked;redraw();try{localStorage.setItem(setting,sw.checked?'on':'off')}catch{}};
 sw.onchange=toggle;table.visible=sw.checked;
 $('resetLight').addEventListener('click',()=>{sw.checked=true;toggle()});
 for(const team of teams){
  const stand=makeStand(team,dieGeo,diceMaterials,used);
  scene.add(stand.group);
  for(const slot of stand.slots)slot.id=squadIds.get(slot.name);
  stands.push(stand)
 }
}
function refreshStands(){
 syncSheets();
 const active=new Set(layout.figures.map(o=>o.asset));
 if(deploying)active.add(deploying.asset);
 for(const {slots,group} of stands)for(const slot of slots){
  const asset=assets.get(slot.id);
  if(!slot.display&&asset&&!active.has(slot.id)){
   const m=slot.display=new T.Mesh(asset.geom,asset.mat);
   if(asset.debris)m.add(asset.debris.clone());
   m.scale.setScalar(inch);m.castShadow=m.receiveShadow=true;
   m.position.set(slot.x,-.052,.79);group.add(m)
  }
  if(slot.display)slot.display.visible=!active.has(slot.id)
 }
}
const books=document.createElement('div'),folio=document.createElement('section');
books.id='books';folio.id='folio';folio.hidden=true;
document.body.append(books,folio);
const badge=team=>'<svg aria-hidden="true" viewBox="0 0 100 100"><path fill="currentColor" d="'+marks[team.side]+'"/></svg>';
let openTeam=teams[0];

// A table saved with figures removed still needs those sculpts on its stands.
function fillStands(){
 for(const {slots} of stands)for(const {id} of slots){
  if(assets.has(id)||layout.figures.some(o=>o.asset===id))continue;
  specialist(id).then(()=>{refreshStands();redraw()}).catch(()=>{}); // A click on that space can retry.
 }
}
function closeBook(){
 folio.hidden=true;
 for(const b of books.children)b.setAttribute('aria-expanded','false')
}
function findFigure(name){
 if(drag||!layout)return;
 const id=squadIds.get(name),o=layout.figures.find(f=>f.asset===id);
 closeBook();
 if(!o){deploy(specialists.get(id));return}
 if(!assets.has(id)){hint.textContent='Loading '+name+'…';return}
 setTool();locatePawn(o)
}
// A lookup is temporary. It must not orbit, select or open the edit panel.
const locator=new T.Mesh(ringGeom,ringMat.clone());
locator.material.depthTest=false;locator.material.color.set(0xffd182);
locator.renderOrder=5;locator.position.y=.029;
let located=null,locatorFrame=0;
function endLookup(){
 located=null;cancelAnimationFrame(locatorFrame);locator.removeFromParent()
}
function locatePawn(o){
 const pawn=pawns.get(o.id);if(!pawn)return;
 endLookup();located=o;pawn.g.add(locator);
 const started=performance.now(),still=matchMedia('(prefers-reduced-motion: reduce)').matches;
 function pulse(time){
  const t=(time-started)/2350;
  if(t>=1||selected||pawns.get(o.id)!==pawn){locator.removeFromParent();redraw();return}
  const fade=still?1:Math.min(1,.3+t*10,(1-t)*2.6);
  locator.material.opacity=fade*.86;
  locator.scale.setScalar(pawn.asset.r+.073+(still?0:.054*Math.sin(Math.min(1,2*t)*pi)));
  redraw();locatorFrame=requestAnimationFrame(pulse)
 }
 pulse(started)
}
function focusLocated(){
 if(!selected&&located&&layout.figures.includes(located)){
  selected=located;endLookup();sync()
 }
 focusPawn()
}
function showStand(team){
 if(!layout||drag)return;
 setTool();closeBook();
 theta=team.side?pi:0;tilt=1.02;focus.set(0,.1,(team.side?-1:1)*(boardHalf()+3.2));
 zoom=Math.min(4.2,Math.max(21*canvas.clientWidth/canvas.clientHeight,28)/20.2)*lensScale(camera);
 frame()
}
function turnSheet(stand){
 stand.current=1-stand.current;saveSheets();
 const t=performance.now(),target=stand.current*pi,from=stand.sheet.rotation.z;
 const serial=stand.turn=(stand.turn||0)+1;
 function turn(now){
  if(serial!==stand.turn)return;
  const u=Math.min(1,(now-t)/475);
  const angle=from+(target-from)*u*u*(3-2*u);
  stand.sheet.rotation.z=angle;
  stand.sheet.position.y=stand.restY+Math.abs(Math.sin(angle))*5.88;
  redraw();if(u<1)requestAnimationFrame(turn)
 }
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)turn(t+500);
 else requestAnimationFrame(turn)
}
function updateInk(stand){
 const face=stand.faces[0];
 const {page}=artwork(stand.team,marks[stand.team.side],false,used);
 face.page.getContext('2d').drawImage(page,0,0);
 face.face.material.map.needsUpdate=true;redraw()
}
function openBook(team){
 if(!layout||drag||previousView)return;
 hideCase();if(tool==='dice')setTool();
 openTeam=team;
 const stand=stands[team.side];
 const leaf=stand.current;
 const {page,hot}=stand.faces[leaf];
 folio.hidden=false;folio.classList.toggle('crew',!!team.side);
 folio.setAttribute('aria-label',team.title+' reference sheet');
 for(const b of books.children)b.setAttribute('aria-expanded',String(b===books.children[team.side]));
 folio.innerHTML='<div class="sheetRead"><nav><button data-act="stand">View stand</button><button data-act="flip">↻ Flip to '+(leaf?'roster':'rules')+'</button><button data-act="close" aria-label="Close sheet">×</button></nav><article></article></div>';
 const article=folio.querySelector('article');
 article.append(page);
 for(const {act,label,x,y,w,h,value} of hot){
  const b=document.createElement('button');
  b.dataset.act=act;b.dataset.value=value||'';b.setAttribute('aria-label',label);
  if(act==='use')b.setAttribute('aria-pressed',String(used.has(value)));
  b.title=act==='find'?(layout.figures.some(o=>o.asset===squadIds.get(value))?'Find ':'Place ')+label:label;
  Object.assign(b.style,{left:100*x/W+'%',top:100*y/H+'%',width:100*w/W+'%',height:100*h/H+'%'});
  article.append(b)
 }
}
teams.forEach(team=>{
 const b=document.createElement('button');b.innerHTML=badge(team);
 b.title=team.title+' reference sheet (B)';b.setAttribute('aria-label',b.title);
 b.setAttribute('aria-controls','folio');b.setAttribute('aria-expanded','false');
 b.onclick=()=>{if(!folio.hidden&&team===openTeam)closeBook();else openBook(team)};
 books.append(b)
});
folio.onclick=e=>{
 if(e.target===folio){closeBook();return}
 const {act,value}=e.target.dataset,stand=stands[openTeam.side];
 if(act==='close')closeBook();
 if(act==='find')findFigure(value);
 if(act==='stand')showStand(openTeam);
 if(act==='guide')window.open(guide,'_blank','noopener');
 if(act==='flip'){turnSheet(stand);openBook(openTeam)}
 if(act==='use'||act==='clear')tickUnit(stand,act,value)
};
function tickUnit(stand,act,value){
  if(drag)return;
  const clear=act==='clear';
  if(clear&&!stand.team.units.some(([name])=>used.has(name))&&
   !layout.chalk?.some(m=>m.side===stand.team.side))return;
  remember();
  if(clear){
   for(const [n] of stand.team.units)used.delete(n);
   if(layout.chalk)layout.chalk=layout.chalk.filter(m=>m.side!==stand.team.side)
  }
  else if(used.has(value))used.delete(value);else used.add(value);
  layout.activated=[...used];updateInk(stand);sync();storeMap();
  for(const b of folio.querySelectorAll('[data-act=use]'))b.setAttribute('aria-pressed',String(used.has(b.dataset.value)))
}
window.addEventListener('keydown',e=>{
 if(hand||drag||previousView||e.altKey||e.ctrlKey||e.metaKey||e.repeat||e.target.matches?.('#layoutSeed,#detailSeed'))return;
 if(e.key.toLowerCase()==='b'){if(folio.hidden)openBook(openTeam);else closeBook();return}
 if(!folio.hidden){
  if(e.key==='Escape')closeBook();
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){turnSheet(stands[openTeam.side]);openBook(openTeam)}
  e.stopImmediatePropagation()
 }
},true);
canvas.addEventListener('pointerdown',e=>{
 if(e.button||e.ctrlKey||!layout||previousView||drag||(tool&&tool!=='dice')||deploying||incoming)return;
 ray(e);
 const hit=rc.intersectObjects(stands.map(s=>s.group),true).find(h=>h.object.visible&&h.object.parent.visible);
 if(!hit)return;
 const other=pick(true),floor=rc.intersectObject(mat)[0];
 if((other&&other.distance<hit.distance)||(floor&&floor.distance<hit.distance))return;
 if(hit.object===dialWheel){e.stopImmediatePropagation();roundStep(layout.round===4?-3:1);return}
 const stand=stands.find(s=>s.group===hit.object.parent||s.group===hit.object.parent.parent);
 const {x,z}=stand.group.worldToLocal(hit.point.clone());
 if(stand.trayDice.includes(hit.object)){e.stopImmediatePropagation();takeDie(stand,e);return}
 const key=hit.object.userData.trayKey;
 if(key!==undefined){
  e.stopImmediatePropagation();
  pressKey(stand,key);
  if(key)adjustTray(stand.team.side,key);else throwTray(stand.team.side);
  return
 }
 if(tool==='dice'&&hit.object.parent!==stand.sheet&&x<11.5){e.stopImmediatePropagation();return}
 e.stopImmediatePropagation();
 const slot=stand.slots.find(s=>s.display===hit.object||s.display===hit.object.parent||Math.hypot(x-s.x,z-.79)<(s.name==='Kiln'?1:.9));
 if(hit.object.parent===stand.sheet){if(tool)setTool();grabSheet(stand,e)}
 else if(slot?.display?.visible){
  closeBook();deploy(specialists.get(slot.id),null,stand.team.side*pi);
  drag={action:'deploy',x:e.clientX,y:e.clientY};
  canvas.setPointerCapture(e.pointerId)
 }
 else if(slot)findFigure(slot.name);
 else if(x>11.5){
  const same=activeTray===stand.team.side;activeTray=stand.team.side;
  setTool(tool==='dice'&&same?'':'dice')
 }

},true);

// Camera-plane directions follow the orbit yaw, even when looking straight down.
const walkKeys=new Set();
let walkFrame=0,walkTime=0,quick=false;
function stopWalk(){
 walkKeys.clear();quick=false;
 cancelAnimationFrame(walkFrame);walkFrame=0
}
function walk(now){
 if(!walkKeys.size||drag||!folio.hidden||document.hidden)return stopWalk();
 const dt=Math.min(.06,Math.max(0,(now-walkTime)/1000));walkTime=now;
 const x=Number(walkKeys.has('d'))-Number(walkKeys.has('a'));
 const z=Number(walkKeys.has('s'))-Number(walkKeys.has('w'));
 if(x||z){
  const distance=dt*(quick?2.35:1)*16*lensScale(camera)/Math.max(.7,zoom)/Math.hypot(x,z);
  focus.x+=distance*(Math.cos(theta)*x+Math.sin(theta)*z);
  focus.z+=distance*(Math.cos(theta)*z-Math.sin(theta)*x);
  frame();
  if(!previousView&&hoverPoint&&(deploying||tool))updatePreview(hoverPoint)
 }
 walkFrame=requestAnimationFrame(walk)
}
window.addEventListener('keydown',e=>{
 if(!layout||drag||!folio.hidden||e.ctrlKey||e.altKey||e.metaKey||
  e.target.matches?.('textarea,select,input:not([type=range]):not([type=checkbox]),[contenteditable=true]'))return;
 quick=e.shiftKey;
 const k=e.key.toLowerCase();
 if(!['w','a','s','d'].includes(k))return;
 e.preventDefault();
 if(!walkKeys.has(k)){
  walkKeys.add(k);
  if(!walkFrame){walkTime=performance.now()-12;walk(walkTime+12)}
 }
});
window.addEventListener('keyup',e=>{
 quick=e.shiftKey;
 const k=e.key.toLowerCase();
 if(walkKeys.delete(k)&&!walkKeys.size)stopWalk()
});
window.addEventListener('blur',stopWalk);
document.addEventListener('visibilitychange',stopWalk);
