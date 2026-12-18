// Movement is measured between the two resting base centres. Hand lift is visual only.
const footprint=new T.Group();
const footprintInk=map(256,c=>{
 c.translate(128,128);
 c.fillStyle='#2a20199c';c.strokeStyle='#ffcf7e';
 c.beginPath();c.arc(0,0,123,0,2*pi);c.fill();c.lineWidth=7;c.stroke();
 c.beginPath();c.arc(0,0,108,0,2*pi);c.lineWidth=2;c.stroke();
 for(let i=0;i<16;i++){
  c.fillStyle='#ffe2a3';c.fillRect(-2,85+(i%4?12:0),4,i%4?11:23);c.rotate(pi/8)
 }
 c.beginPath();c.arc(0,0,7,0,2*pi);c.fill()
});
const imprint=new T.Mesh(footGeom,new T.MeshBasicMaterial({map:footprintInk,transparent:true,depthWrite:false,side:T.DoubleSide}));
const tape=new T.Line(new T.BufferGeometry().setFromPoints([new V(),new V()]),
 new T.LineDashedMaterial({color:0xffdb94,transparent:true,depthWrite:false,depthTest:false,dashSize:.22,gapSize:.09}));
tape.frustumCulled=false;tape.renderOrder=6;
footprint.add(imprint,tape);footprint.visible=false;scene.add(footprint);
function moveGuide(e){
 const label=$('dist'),origin=drag?.pickup;
 footprint.visible=!!(e&&origin&&!drag.turnOnly);
 label.hidden=!footprint.visible;
 if(!footprint.visible){label.classList.remove('moving');return}
 const dest=pose(selected.site).p,r=assets.get(selected.asset).r;
 imprint.scale.setScalar(2*r);
 imprint.quaternion.copy(origin.q);
 imprint.position.copy(origin.p).addScaledVector(up,.028);
 tape.geometry.setFromPoints([imprint.position,dest.clone().addScaledVector(up,.028)]);
 tape.computeLineDistances();
 const dist=origin.p.distanceTo(dest);
 label.textContent=dist.toFixed(2)+' in';
 label.classList.add('moving');
 label.style.left=T.MathUtils.clamp(e.clientX,57,innerWidth-57)+'px';
 label.style.top=T.MathUtils.clamp(e.clientY-12,120,innerHeight-5)+'px'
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
 const values=[o.wounds,badge].filter(Boolean);
 if(!values.length&&!obj.chips)return;
 if(!obj.chips){obj.chips=new T.Group();obj.g.add(obj.chips)}
 const rack=obj.chips;
 rack.visible=values.length>0;
 if(!rack.visible)return;
 if(rack.userData.key!==values.join('-')){
  rack.userData.key=values.join('-');
  rack.clear();
  values.forEach((value,i)=>{
   const chip=new T.Mesh(chipGeo,[chipEdge,chipFace(value),chipEdge]);
   chip.rotation.x=.49;chip.position.set(values.length===2?(i?.28:-.28):0,.16,obj.asset.r+.13);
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
 const o=selected?.kind==='mini'?selected:null;
 $('counters').hidden=!o;
 if(!o)return;
 const roster=rosterByAsset.get(o.asset);
 const count=o.wounds||0;
 $('wounds').textContent=count+(roster?' / '+roster.tough:'');
 $('woundLess').disabled=count===0;
 $('woundMore').disabled=count>=(roster?.tough??9);
 $('activation').hidden=!roster;
 if(roster){
  const active=used.has(roster.unit);
  $('activation').setAttribute('aria-pressed',String(active));
  $('activation').textContent=(active?'✓ Activated':'Mark activated')+'  ·  X';
  $('activation').title=roster.unit+' · '+(active?'Clear activation':'Activate unit')
 }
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
 if(k==='l'&&!e.repeat){lockTerrain();return true}
 if(selected?.kind!=='mini')return false;
 if(k==='x'&&!e.repeat){$('activation').click();return true}
 if(k==='+'||k==='='||k==='-'){wound(k==='-'?-1:1);return true}
 return false
}
