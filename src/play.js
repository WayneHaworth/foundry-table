// Movement is measured between the two resting base centres. Hand lift is visual only.
import {outline} from './chalk.js';
const footprint=new T.Mesh(footGeom,new T.MeshBasicMaterial({map:outline,color:0xfff9e7,transparent:true,depthWrite:false,side:T.DoubleSide}));
footprint.visible=false;scene.add(footprint);
function moveGuide(e){
 const origin=drag?.pickup;
 footprint.visible=!!(e&&origin&&!drag.turnOnly);
 if(!footprint.visible){ruler.set(null);return}
 const dest=pose(selected.site).p,r=assets.get(selected.asset).r;
 footprint.scale.setScalar(2.17*r);
 footprint.quaternion.copy(origin.q);
 footprint.position.copy(origin.p).addScaledVector(up,.034);
 ruler.set(origin.p,dest,r);
 if(linkedUnit&&selected?.kind==='mini')syncSquadLinks(selected,rosterByAsset.get(selected.asset))
}

import {chalkLayer,recordMove,validateChalk} from './chalk.js';
const syncChalk=chalkLayer(scene,redraw);
function moveSupports(site){
 if(site.type==='mat')return [];
 if(site.type==='deck')return [site.id];
 const link=layout.links.find(l=>l.id===site.id);
 return [link.p.id,link.q.id]
}
function forgetSupport(id){
 if(layout.chalk)layout.chalk=layout.chalk.filter(m=>!m.supports.includes(id))
}

// Lock the editor without taking scenery out of the raycasts for play.
const lockButton=$('terrainLock');
function lockTerrain(){
 if(!layout||drag||previousView)return;
 layout.terrainLocked=!layout.terrainLocked;
 if(tool==='bridge'||ghost||selected&&selected.kind!=='mini')setTool();
 else{terrainDrawer(false);sync()}
 storeMap()
}
lockButton.onclick=lockTerrain;
function lockControls(){
 const locked=!!layout.terrainLocked;
 if(lockButton.getAttribute('aria-pressed')===String(locked))return;
 lockButton.setAttribute('aria-pressed',String(locked));
 lockButton.title=(locked?'Unlock':'Lock')+' terrain (L)';
 lockButton.setAttribute('aria-label',lockButton.title);
 $('terrainLabel').textContent=locked?'Terrain locked':'Terrain';
 for(const id of ['bridge','shuffle','densityToggle','clear','terrainTab','useLayout','watch','redress','detailSeed']){
  $(id).disabled=locked
 }
 if(locked){
  terrainDrawer(false);
  $('layoutPanel').hidden=true;$('densityToggle').setAttribute('aria-expanded','false')
 }
}
// Undo still works for game moves on the current board.
let checkedSnapshot,checkedLayout,undoSafe;
function canUndo(){
 const last=history.at(-1);
 if(!last||!layout.terrainLocked)return !!last;
 if(last!==checkedSnapshot||layout!==checkedLayout){
  const previous=JSON.parse(last);
  const scenery=data=>JSON.stringify([data.pieces,data.links,data.detailSeed]);
  undoSafe=scenery(previous)===scenery(layout);
  checkedSnapshot=last;checkedLayout=layout
 }
 return undoSafe
}

// A small enamel token clips to the near edge of each base. The face turns
// with the viewer so the numeral stays legible from either player's side.
import {createSquadLinks} from './squads.js';
const squadLinks=createSquadLinks(scene);
let linkedUnit=null;
function syncSquadLinks(o,roster){
 if(!o||!roster||deploying||linkedUnit!==roster.unit){
  if(!o||!roster||roster.unit!==linkedUnit)linkedUnit=null;
  squadLinks.hide();return
 }
 const mates=layout.figures.filter(f=>rosterByAsset.get(f.asset)?.unit===roster.unit);
 if(mates.length<2){linkedUnit=null;squadLinks.hide();return}
 const nodes=mates.map(f=>({p:pose(f.site).p.clone().addScaledVector(up,.065),r:assets.get(f.asset).r}));
 const color=roster.team.side===0?'#5ebee8':'#e5b869';
 squadLinks.show(nodes,color)
}
function toggleSquadLinks(){
 if(selected?.kind!=='mini')return;
 const roster=rosterByAsset.get(selected.asset);
 if(!roster)return;
 linkedUnit=linkedUnit===roster.unit?null:roster.unit;
 syncSquadLinks(selected,roster);
 redraw()
}
const rosterByAsset=new Map();
for(const team of teams)for(const [unit,,,,,tough,names] of team.units)
 for(const name of names)rosterByAsset.set(squadIds.get(name),{team,unit,tough});
const chipFaces=new Map();
const chipEdge=new T.MeshStandardMaterial({color:0xd8a557,metalness:.43,roughness:.4});
const chipGeo=new T.CylinderGeometry(.25,.26,.077,32).rotateY(pi/2);
function chipFace(value){
 if(!chipFaces.has(value)){
  const texture=map(128,c=>{
   c.fillStyle=value==='guard'?'#11567c':value==='crew'?'#a63220':'#761722';c.fillRect(0,0,128,128);
   c.strokeStyle='#f8cc7b';c.lineWidth=6;c.beginPath();c.arc(64,64,59,0,pi*2);c.stroke();
   if(typeof value==='number'){
    c.fillStyle='#fff5d8';c.font='bold 92px Arial';c.textAlign='center';c.fillText(value,64,96)
   }else{
    c.translate(21,21);c.scale(.86,.86);c.fillStyle='#ffdd8c';c.fill(new Path2D(marks[Number(value==='crew')]))
   }
  });
  const face=new T.MeshStandardMaterial({map:texture,roughness:.55,emissive:0xffffff,emissiveMap:texture,emissiveIntensity:.48});
  face.userData.tablePiece=true;
  chipFaces.set(value,face)
 }
 return chipFaces.get(value)
}
function syncChips(obj,o){
 const roster=rosterByAsset.get(o.asset);
 const badge=roster&&used.has(roster.unit)?(roster.team.side?'crew':'guard'):null;
 const values=[o.wounds,badge,kitModels&&o.shaken&&'Shaken',kitModels&&o.fatigued&&'Fatigued'].filter(Boolean);
 if(!values.length&&!obj.chips)return;
 if(!obj.chips){obj.chips=new T.Group();obj.g.add(obj.chips)}
 const rack=obj.chips;
 rack.visible=values.length>0;
 if(!rack.visible)return;
 if(rack.userData.key!==values.join('-')){
  rack.userData.key=values.join('-');
  rack.clear();
  values.forEach((value,i)=>{
   const x=(i-(values.length-1)/2)*.555;
   if(value==='Shaken'||value==='Fatigued'){
    const token=kitModels[value].clone();token.scale.setScalar(.57);token.position.set(x,.105,obj.asset.r+.19);token.rotation.x=.46;rack.add(token);return
   }
   const chip=new T.Mesh(chipGeo,[chipEdge,chipFace(value),chipEdge]);
   chip.rotation.x=.49;chip.position.set(x,.16,obj.asset.r+.13);
   rack.add(chip)
  })
 }
 faceChips(obj)
}
function faceChips(obj){
 const rack=obj.chips;
 if(!rack?.visible)return;
 // Keep the rack flush with sloping bridges, including during hand lift.
 const normal=up.clone().applyQuaternion(obj.g.quaternion);
 const face=new Q().setFromAxisAngle(up,theta);
 if(normal.y>.8)face.premultiply(new Q().setFromUnitVectors(up,normal));
 rack.quaternion.copy(obj.g.quaternion).invert().multiply(face);
 rack.position.y=obj.mini.position.y
}
function syncCounters(){
 const asideEl=document.querySelector('aside');
 const o=selected?.kind==='mini'?selected:null;
 $('counters').hidden=!o;
 const portrait=$('unitPortrait');
 if(!o){
  asideEl.removeAttribute('data-team');
  portrait.hidden=true;
  squadLinks.hide();
  return
 }
 const roster=rosterByAsset.get(o.asset);
 const assetName=assets.get(o.asset)?.name||'';
 const teamKey=roster?roster.team.side===0?'guard':'crew':'';
 if(teamKey)asideEl.dataset.team=teamKey;else asideEl.removeAttribute('data-team');
 const thumbBtn=$('place'+assetName.replaceAll(' ',''));
 const thumbImg=thumbBtn?.querySelector('img');
 if(thumbImg?.src){portrait.src=thumbImg.src;portrait.hidden=false}else portrait.hidden=true;
 for(const state of ['shaken','fatigued'])$(state).setAttribute('aria-pressed',String(!!o[state]));
 const count=o.wounds||0,max=roster?.tough??9;
 $('wounds').textContent=count+(roster?' / '+roster.tough:'');
 const pips=$('woundPips');
 pips.textContent='';
 for(let i=0;i<max;i++){
  const pip=document.createElement('i');
  if(i<count)pip.className='hit';
  pips.append(pip)
 }
 $('woundLess').disabled=count===0;
 $('woundMore').disabled=count>=max;
 $('activation').hidden=!roster;
 if(roster){
  const active=used.has(roster.unit);
  $('activation').setAttribute('aria-pressed',String(active));
  $('activation').querySelector('span').textContent=active?'Activated':'Mark activated';
  $('activation').title=roster.unit+' · '+(active?'Clear activation (X)':'Mark activated (X)')
 }
 syncSquadLinks(o,roster)
}
function wound(delta){
 if(drag||selected?.kind!=='mini')return;
 const n=(selected.wounds||0)+delta;
 if(n<0||n>(rosterByAsset.get(selected.asset)?.tough??9))return;
 remember();selected.wounds=n;sync();storeMap()
}
$('woundLess').onclick=()=>wound(-1);
$('woundMore').onclick=()=>wound(1);
$('activation').onclick=()=>{
 if(drag||selected?.kind!=='mini')return;
 const entry=rosterByAsset.get(selected.asset);
 if(entry)tickUnit(stands[entry.team.side],'use',entry.unit)
};
function restoreTicks(){
 const next=new Set(layout.activated||[]);
 if(used.size===next.size&&[...used].every(name=>next.has(name)))return;
 used.clear();for(const name of next)used.add(name);
 for(const stand of stands)updateInk(stand)
}

// Viewpoints are personal preferences, independent of shared battle saves.
const viewKey='foundry.sluice.views.1',bookmarks=[null,null,null];
try{
 const saved=JSON.parse(localStorage.getItem(viewKey));
 bookmarks.forEach((_,i)=>{
  const v=saved?.[i];
  if(v&&Array.isArray(v.focus)&&v.focus.length===3&&[...v.focus,v.theta,v.tilt,v.zoom,v.fov].every(Number.isFinite)
    &&v.fov>=15&&v.fov<=70&&v.zoom>=.36&&v.zoom<=14&&v.tilt>=.16&&v.tilt<=pi/2)bookmarks[i]=v
 })
}catch{}
function showSlots(){
 const box=$('viewSlots');box.replaceChildren();
 bookmarks.forEach((view,i)=>{
  const row=document.createElement('div');
  const slot=i+1;
  const recall=document.createElement('button'),save=document.createElement('button');
  recall.textContent=slot+'   '+(view?'Go to view':'Empty');recall.disabled=!view;
  recall.title='Recall view '+slot+' ('+slot+')';
  recall.onclick=()=>recallView(i);
  save.textContent=view?'Replace':'Save';
  save.title='Save view '+slot+' (Shift + '+slot+')';
  save.setAttribute('aria-label',save.title);
  save.onclick=()=>saveView(i);
  row.append(recall,save);box.append(row)
 })
}
let flashTimer;
function flashView(text){
 const label=$('viewNotice');
 label.textContent=text;label.hidden=false;hint.style.visibility='hidden';
 clearTimeout(flashTimer);flashTimer=setTimeout(()=>{label.hidden=true;hint.style.visibility=''},1550)
}
function saveView(i){
 if(!layout||drag||previousView)return;
 bookmarks[i]={theta,tilt,zoom,focus:focus.toArray(),fov:camera.fov};
 showSlots();
 try{localStorage.setItem(viewKey,JSON.stringify(bookmarks));flashView('View '+(i+1)+' saved')}
 catch{flashView('View '+(i+1)+' saved for this session')}
}
function recallView(i){
 if(!layout||drag||previousView)return;
 const v=bookmarks[i];
 if(!v){flashView('Shift + '+(i+1)+' to save this view');return}
 stopWalk();theta=v.theta;tilt=v.tilt;zoom=v.zoom;focus.fromArray(v.focus);
 lensOpen(false);changeFov(v.fov);
 if(hoverPoint&&(deploying||tool))updatePreview(hoverPoint)
}
showSlots();
function playShortcut(e,k){
 if(!layout||e.ctrlKey||e.metaKey||e.altKey||!folio.hidden||hand||e.target.matches?.('textarea,select,input:not([type=range]):not([type=checkbox]),[contenteditable=true]'))return false;
 if(!e.repeat&&/^Digit[1-3]$/.test(e.code)){
  const index=Number(e.code.slice(-1))-1;
  if(e.shiftKey)saveView(index);else recallView(index);
  return true
 }
 if(k==='escape'&&sighting){closeSight();return true}
 if(k==='tab'&&sighting?.dest){e.preventDefault();swapSight();return true}
 if(k==='l'&&!e.repeat){lockTerrain();return true}
 if(selected?.kind!=='mini')return false;
 if(k==='h'){if(!e.repeat){if(sighting?.pinned)closeSight();else openSight()}return true}
 if(k==='x'&&!e.repeat){$('activation').click();return true}
 if(k==='+'||k==='='||k==='-'){wound(k==='-'?-1:1);return true}
 return false
}

import {sightPreview} from './sight.js';
let sighting=null,inspectShot;
const sightBeam=new T.Line(new T.BufferGeometry().setFromPoints([new V(),new V()]),
 new T.LineBasicMaterial({transparent:true,opacity:.94,depthFunc:T.LessEqualDepth,depthWrite:false}));
const hiddenBeam=new T.Line(sightBeam.geometry,new T.LineDashedMaterial({
 transparent:true,opacity:.68,depthTest:true,depthFunc:T.GreaterDepth,depthWrite:false,dashSize:.10,gapSize:.10
}));
sightBeam.add(hiddenBeam);sightBeam.visible=false;scene.add(sightBeam);
function syncScopeUi(){
 const scope=$('scope'),pinned=!!sighting?.pinned,hasDest=!!sighting?.dest;
 scope.classList.toggle('pinned',pinned);
 $('sightSwap').hidden=!hasDest;
 $('sightClose').hidden=!pinned;
 const hint=$('sightHint');
 if(!hasDest){hint.hidden=true;return}
 hint.hidden=false;
 hint.innerHTML=pinned?'<span class=scopePin>Pinned</span><span>Tab swap · Esc close</span>':'<span>Click to pin · Tab swap</span>';
}
function closeSight(){
 if(!sighting)return;
 sightBeam.visible=false;
 sighting=null;$('scope').classList.remove('open','pinned');canvas.style.cursor='';
 redraw()
}
function pinSight(){
 if(!sighting?.dest)return;
 sighting.pinned=true;
 canvas.style.cursor='';
 syncScopeUi()
}
function swapSight(){
 if(!sighting?.dest)return;
 const {source,dest,pinned}=sighting;
 sighting={source:dest,dest:null,pinned,ready:false};
 renderSight(dest,source);
 syncScopeUi();redraw()
}
function openSight(){
 if(sighting||tipped(selected))return;
 sighting={source:selected,pinned:false};
 canvas.style.cursor='crosshair';
 $('scope').classList.add('open');
 syncScopeUi();
 aimSight(hoverPoint)
}
function sightParticipants(source){
 const unit=rosterByAsset.get(source.asset)?.unit;
 const ignored=[],others=[];
 for(const obj of pawns.values()){
  const f=obj.mini.userData.entry;
  if(f===source||unit&&unit===rosterByAsset.get(f.asset)?.unit)ignored.push(obj.g);
  else others.push(obj)
 }
 return {ignored,others}
}
function renderSight(source,dest){
 sighting.dest=dest;sighting.ready=true;
 sightBeam.visible=false;redraw();
 const photo=$('sightPhoto'),frame=$('sightFrame'),readout=$('sightReadout'),meter=$('sightMeter'),empty=$('sightEmpty'),result=$('sightResult'),badge=$('sightBadge'),distEl=$('sightDist'),bar=$('sightBar');
 const srcRoster=rosterByAsset.get(source.asset);
 const scope=$('scope');
 if(srcRoster)scope.dataset.team=srcRoster.team.side===0?'guard':'crew';
 else scope.removeAttribute('data-team');
 frame.hidden=!dest;readout.hidden=!dest;meter.hidden=!dest;empty.hidden=!!dest;
 const fromName=assets.get(source.asset).name;
 const title=$('sightTitle');
 title.textContent='';
 const srcEl=document.createElement('span');srcEl.textContent=fromName;title.append(srcEl);
 if(dest){
  const arrow=document.createElement('span');arrow.className='scopeArrow';arrow.textContent='→';
  const dstEl=document.createElement('span');dstEl.className='scopeDest';dstEl.textContent=assets.get(dest.asset).name;
  title.append(arrow,dstEl)
 }else{
  const sub=document.createElement('span');sub.className='scopeDest';sub.textContent='Sight';
  title.append(sub)
 }
 if(!dest){
  distEl.textContent='';
  syncScopeUi();
  return
 }
 const {ignored,others}=sightParticipants(source);
 const shooter=pawns.get(source.id),target=pawns.get(dest.id);
 // The GLBs have no rig or eye sockets. Estimate eye height per sculpt.
 const height={'Sergeant':.85,'Stack Jumper I':.7,'Stack Jumper II':.7,'Foreman':.78};
 const from=shooter.g.localToWorld(new V(0,shooter.asset.h*(height[shooter.asset.name]??.88),0));
 const to=target.g.localToWorld(new V(0,target.asset.h*.53,0));
 distEl.textContent=from.distanceTo(to).toFixed(1)+'″';
 const obstacles=[mat,...sceneryTargets(),...others.filter(o=>o!==target).map(o=>o.proxy)];
 inspectShot??=sightPreview(render,lights.drawSight,photo);
 const fraction=inspectShot(from,to,target,obstacles,[...ignored,cue,...[...pawns.values()].flatMap(o=>[o.ring,o.chips].filter(Boolean))]);
 const pct=fraction===null?null:Math.round(fraction*100);
 const [label,tint]=fraction===null?['Check view','#edbd76']:fraction===0?['Blocked','#ff937c']:fraction<.5?['Cover','#ffc46c']:fraction<.80?['Partial','#ffda93']:['Clear','#91dfbc'];
 badge.style.color=tint;
 badge.style.background=tint+'24';
 result.textContent=pct===null||pct===0||pct===100?label:`${label} · ${pct}%`;
 bar.style.width=(pct??0)+'%';bar.style.background=tint;
 sightBeam.geometry.setFromPoints([from,to]);sightBeam.geometry.computeBoundingSphere();
 hiddenBeam.computeLineDistances();
 sightBeam.material.color.set(tint);
 hiddenBeam.material.color.set('#6cd8ff');
 sightBeam.visible=true;
 syncScopeUi()
}
function aimSight(e){
 if(!sighting||sighting.pinned)return;
 const {source}=sighting;
 $('scope').style.left=e&&e.clientX<Math.min(445,innerWidth*.42)?'45vw':'18px';
 const {others}=sightParticipants(source);
 if(e)ray(e);
 const dest=e&&rc.intersectObjects(others.map(o=>o.proxy),false)[0]?.object.userData.entry;
 if(sighting.dest===dest&&sighting.ready)return;
 renderSight(source,dest)
}
$('sightSwap').onclick=e=>{e.stopPropagation();swapSight()};
$('sightClose').onclick=e=>{e.stopPropagation();closeSight()};
window.addEventListener('keyup',e=>{if(e.key.toLowerCase()==='h'&&!sighting?.pinned)closeSight()});
window.addEventListener('blur',()=>{if(!sighting?.pinned)closeSight()});
canvas.addEventListener('pointerleave',()=>{if(!sighting?.pinned)closeSight()});
