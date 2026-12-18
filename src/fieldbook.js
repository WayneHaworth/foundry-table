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
function openBook(team,face){
 if(!layout||drag||previousView)return;
 hideCase();if(tool==='dice')setTool();
 openTeam=team;
 const stand=stands[team.side];
 const leaf=face??stand.current;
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
const guideTabs=[
 ['Overview','<h4>Core principle</h4><p>All rolls use six-sided dice (D6). To succeed, roll equal to or higher than the target number (<strong>Quality</strong> or <strong>Defense</strong>). A natural <strong>6</strong> always succeeds; a natural <strong>1</strong> always fails.</p><h4>Measuring & coherency</h4><p>Measure distances between the closest points of bases. Models in the same unit must stay within <strong>2″</strong> of at least one other model (and within <strong>6″</strong> of all others in the unit).</p><h4>Game length</h4><p>Play <strong>4 rounds</strong>. Players alternate activating one unit at a time. Whoever finishes activating first starts the next round.</p>'],
 ['Actions','<h4>Choose one per activation</h4><ul><li><strong>Hold</strong> — Stay still, then shoot.</li><li><strong>Advance</strong> — Move up to <strong>6″</strong>, then shoot.</li><li><strong>Rush</strong> — Move up to <strong>12″</strong> (cannot shoot).</li><li><strong>Charge</strong> — Move up to <strong>12″</strong> into base contact to fight in melee.</li></ul><h4>Shaken units</h4><p>Shaken units must spend their entire activation doing nothing to recover (removing Shaken). They cannot capture or contest objectives while Shaken.</p>'],
 ['Shooting','<h4>Line of Sight & range</h4><p>Use <strong>Hold H</strong> (click to pin) to check true eye-level Line of Sight and range. Any model that can see a target within weapon range may fire.</p><h4>Resolving shots</h4><ol><li><strong>To hit:</strong> Roll one die per attack. Meet or beat the shooter’s <strong>Quality</strong>.</li><li><strong>To block:</strong> For each hit, the target rolls a die against <strong>Defense − AP</strong>.</li><li><strong>Wounds:</strong> Each failed block inflicts 1 wound. Finish wounds on an already-injured model first, removing it when wounds reach its <strong>Tough</strong> value.</li></ol><h4>Cover</h4><p>If most of the target is obscured by terrain, the target adds <strong>+1 to Defense</strong> against shooting (unless the weapon ignores cover, e.g. Blast).</p>'],
 ['Melee','<h4>Fighting</h4><ol><li>The charging unit strikes first using its melee weapons (meet <strong>Quality</strong> to hit, defender rolls <strong>Defense − AP</strong>).</li><li>If the defender survives and isn’t Shaken, it may strike back (becomes <strong>Fatigued</strong>).</li><li>Fatigued units only hit on natural <strong>6s</strong> in melee until the next round.</li></ol><h4>After combat</h4><p>Count total wounds dealt. The loser takes a morale test if it lost the fight. If the fight was a tie or the loser passes, pull the charging unit back <strong>1″</strong> to separate.</p>'],
 ['Morale','<h4>When to test</h4><p>Test morale when a unit drops to <strong>half or fewer</strong> of its starting models/Tough (from shooting) or <strong>loses a melee</strong>.</p><h4>Resolving</h4><p>Roll one die against the unit’s <strong>Quality</strong> (add <strong>+1</strong> with <em>Hold the Line</em> before activating or if it held still).</p><ul><li><strong>Pass:</strong> No effect.</li><li><strong>Fail (shooting):</strong> Unit becomes <strong>Shaken</strong>.</li><li><strong>Fail (melee):</strong> Unit is <strong>Shaken</strong>, or if already Shaken, <strong>Routed</strong> (removed from play).</li></ul>'],
 ['Objectives','<h4>Setup</h4><p>Place <strong>3 objective markers</strong> outside deployment zones and at least <strong>9″</strong> apart (on Sluice Works: two on the ground, one on an accessible platform).</p><h4>Claiming</h4><p>Check within <strong>3″</strong> of each marker at the end of every round:</p><ul><li>One side present (not Shaken) → claims the marker.</li><li>Both sides present → becomes neutral.</li><li>No units present → keeps its current owner.</li></ul><p>Most markers controlled at the end of <strong>Round 4</strong> wins.</p>']
];
const guideModal=document.createElement('section'),pdfModal=document.createElement('section');
guideModal.id='guideModal';guideModal.setAttribute('aria-label','GFF Beginner Guide');guideModal.setAttribute('aria-hidden','true');
pdfModal.id='pdfModal';pdfModal.setAttribute('aria-label','Official GFF Beginner Guide PDF');pdfModal.setAttribute('aria-hidden','true');
guideModal.innerHTML=`<div class="refCard"><div class="refHead"><div><strong>Beginner’s Guide</strong><span>GFF v3.6.1</span></div><div class="refHeadBtns"><button type="button" class="refLink" data-g="pdf">PDF ↗</button><button type="button" class="refClose" data-g="close" aria-label="Close guide"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M4 4l8 8M12 4l-8 8"/></svg></button></div></div><div class="refTabs" role="tablist">${guideTabs.map(([t],i)=>`<button type="button" role="tab" data-tab="${i}" aria-selected="${i===0}">${t}</button>`).join('')}</div><div class="refBody"></div></div>`;
pdfModal.innerHTML=`<div class="refCard refPdfCard"><div class="refHead"><div><strong>Beginner’s Guide</strong><span>GFF v3.6.1 · Official PDF</span></div><div class="refHeadBtns"><a class="refLink" href="${guide}" target="_blank" rel="noopener">New tab ↗</a><button type="button" class="refClose" data-p="close" aria-label="Close PDF"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M4 4l8 8M12 4l-8 8"/></svg></button></div></div><iframe title="GFF Beginner's Guide PDF" src="about:blank"></iframe></div>`;
document.body.append(guideModal,pdfModal);
const guideBody=guideModal.querySelector('.refBody'),pdfFrame=pdfModal.querySelector('iframe');
function showGuideTab(i){
 guideModal.querySelectorAll('[role=tab]').forEach((b,idx)=>b.setAttribute('aria-selected',String(idx===i)));
 guideBody.innerHTML=guideTabs[i][1]
}
showGuideTab(0);
function closeModals(){
 guideModal.classList.remove('open');pdfModal.classList.remove('open');
 guideModal.setAttribute('aria-hidden','true');pdfModal.setAttribute('aria-hidden','true');
 if(guideBtn)guideBtn.setAttribute('aria-expanded','false');
 if(pdfBtn)pdfBtn.setAttribute('aria-expanded','false')
}
function openGuide(){
 closeBook();closeModals();guideModal.classList.add('open');guideModal.setAttribute('aria-hidden','false');guideBtn.setAttribute('aria-expanded','true')
}
function openPdf(){
 closeBook();closeModals();
 if(pdfFrame.src!==guide)pdfFrame.src=guide;
 pdfModal.classList.add('open');pdfModal.setAttribute('aria-hidden','false');pdfBtn.setAttribute('aria-expanded','true')
}
guideModal.onclick=e=>{
 if(e.target===guideModal||e.target.dataset.g==='close'){closeModals();return}
 if(e.target.dataset.g==='pdf'){openPdf();return}
 if(e.target.dataset.tab!==undefined)showGuideTab(Number(e.target.dataset.tab))
};
pdfModal.onclick=e=>{if(e.target===pdfModal||e.target.dataset.p==='close')closeModals()};
const guideBtn=document.createElement('button'),pdfBtn=document.createElement('button');
guideBtn.type='button';pdfBtn.type='button';
guideBtn.innerHTML='<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4.5C5.2 3.5 7.8 3.5 10 5c2.2-1.5 4.8-1.5 7-.5v11c-2.2-1-4.8-1-7 .5-2.2-1.5-4.8-1.5-7-.5z"/><path d="M10 5v11"/></svg><span>Guide</span>';
pdfBtn.innerHTML='<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 2.5h7l4 4V17a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V3.5a1 1 0 0 1 1-1z"/><path d="M12 2.5v4h4M7.5 11h5M7.5 14h3.5"/></svg><span>PDF</span>';
guideBtn.title='GFF Quick Guide';guideBtn.setAttribute('aria-controls','guideModal');guideBtn.setAttribute('aria-expanded','false');
pdfBtn.title='Official GFF Beginner’s Guide PDF';pdfBtn.setAttribute('aria-controls','pdfModal');pdfBtn.setAttribute('aria-expanded','false');
guideBtn.onclick=()=>{if(guideModal.classList.contains('open'))closeModals();else openGuide()};
pdfBtn.onclick=()=>{if(pdfModal.classList.contains('open'))closeModals();else openPdf()};
books.append(guideBtn,pdfBtn);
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
 if(guideModal.classList.contains('open')||pdfModal.classList.contains('open')){
  if(e.key==='Escape')closeModals();
  e.stopImmediatePropagation();return
 }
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
