import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

// Board units are always inches. Only the support surfaces change dimensions.
let oakTable,boardMotion=0,shownHalf=18,placingObjective=false,kitModels;
const boardHalf=(data=layout)=>data?.size===48?24:18;
function displaySize(h){
 shownHalf=h;
 mat.scale.set(h/18,h/18,1);
 mat.material.userData.setMatHalf(h);
 plinth.scale.set((2*h+.1)/36.1,1,(2*h+.1)/36.1);
 oakTable.scale.set((2*h+7.8)/43.8,1,(2*h+24.8)/60.8);
 for(const s of stands){
  s.group.position.z=(s.team.side?-1:1)*(h+4.75);
  s.group.updateMatrixWorld(true)
 }
 const extent=h+9;
 Object.assign(sun.shadow.camera,{left:-extent,right:extent,top:extent,bottom:-extent});
 sun.shadow.camera.updateProjectionMatrix();
 camera.userData.boardEdge=h;
 frame()
}
function fitBoard(animate=false){
 const to=boardHalf(),from=shownHalf,t0=performance.now();
 cancelAnimationFrame(boardMotion);boardMotion=0;
 $('boardLabel').textContent=to*2+' × '+to*2+' in';
 $('boardSwitch').textContent=to*2+'″ × '+to*2+'″';
 $('boardSwitch').title=to===18?'Expand to 48″ × 48″':'Return to 36″ × 36″';
 const duration=animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches?560:0;
 function tick(now){
  const t=duration?Math.min(1,(now-t0)/duration):1;
  const h=from+(to-from)*t*t*(3-2*t);
  displaySize(h);boardMotion=t<1?requestAnimationFrame(tick):0
 }
 if(from!==to){tick(t0);layouts.current()}
}
// Plan translations before touching the live table so an overfull board stays intact.
import {overlaps} from './layouts.js';
function inwardMoves(){
 const groups=[],owners=new Map();
 function group(){
  const g={boxes:[],moves:[],area:0};groups.push(g);return g
 }
 function box(g,p,u,v,a=0){
  const c=Math.cos(a),s=Math.sin(a);
  g.boxes.push({x:p.x,z:p.z,u,v,c,s,rx:Math.abs(c)*u+Math.abs(s)*v,rz:Math.abs(s)*u+Math.abs(c)*v});
  g.area+=u*v
 }
 function translate(g,p){g.moves.push((x,z)=>{p.x+=x;p.z+=z})}
 for(const o of layout.pieces){
  const g=group(),[,w,d]=types[o.kind];owners.set(o.id,g);
  box(g,o,w/2,d/2,o.a);translate(g,o)
 }
 // Treat a connected set of decks as one piece so bridges keep their lengths.
 for(const l of layout.links){
  const g=owners.get(l.p.id),h=owners.get(l.q.id);
  if(g!==h){
   g.boxes.push(...h.boxes);g.moves.push(...h.moves);g.area+=h.area;
   groups.splice(groups.indexOf(h),1);
   for(const [id,v] of owners)if(v===h)owners.set(id,g)
  }
  owners.set(l.id,g);
  const p=end(l.p),q=end(l.q),x=q.x-p.x,z=q.z-p.z;
  box(g,p.clone().lerp(q,.5),Math.hypot(x,z)/2,1.1,Math.atan2(-z,x))
 }
 function mark(site,p,r){
  const g=site.type==='mat'?group():owners.get(site.id);
  box(g,p,r,r);
  if(site.type==='mat')translate(g,site)
 }
 for(const o of layout.figures)mark(o.site,transform(o).p,assets.get(o.asset)?.r??.7);
 for(const o of layout.objectives||[])mark(o.site,pose(o.site).p,.64);
 for(const d of layout.dice){
  const p=new V().fromArray(d.p),r=dieSize/Math.sqrt(2);
  const support=p.y>dieSize&&groups.find(g=>g.boxes.some(b=>overlaps(b,{x:p.x,z:p.z,c:1,s:0,u:0,v:0},0)));
  const g=support||group();box(g,p,r,r);
  g.moves.push((x,z)=>{d.p[0]+=x;d.p[2]+=z;if(!support)d.p[1]=dieSize/2})
 }
 const occupied=[],moving=[],moves=[];
 for(const g of groups){
  g.left=Math.max(...g.boxes.map(b=>-18+b.rx-b.x));
  g.right=Math.min(...g.boxes.map(b=>18-b.rx-b.x));
  g.top=Math.max(...g.boxes.map(b=>-18+b.rz-b.z));
  g.bottom=Math.min(...g.boxes.map(b=>18-b.rz-b.z));
  if(g.left>0||g.right<0||g.top>0||g.bottom<0)moving.push(g);
  else occupied.push(...g.boxes)
 }
 for(const g of moving.sort((a,b)=>b.area-a.area)){
  const {left,right,top,bottom}=g;
  if(left>right||top>bottom)return null;
  let best=Infinity,dx,dz;
  function trySpot(x,z){
   const dist=x*x+z*z;if(dist>=best)return;
   for(const b of g.boxes){
    const test={...b,x:b.x+x,z:b.z+z};
    if(occupied.some(o=>overlaps(test,o,.06)))return
   }
   best=dist;dx=x;dz=z
  }
  trySpot(T.MathUtils.clamp(0,left,right),T.MathUtils.clamp(0,top,bottom));
  if(!Number.isFinite(best)){
   for(let x=left;x<=right;x+=.25)for(let z=top;z<=bottom;z+=.25)trySpot(x,z)
  }
  if(!Number.isFinite(best))return null;
  for(const b of g.boxes)occupied.push({...b,x:b.x+dx,z:b.z+dz});
  moves.push(()=>g.moves.forEach(move=>move(dx,dz)))
 }
 return moves
}
$('boardSwitch').onclick=()=>{
 if(!layout||drag||previousView||boardMotion||hand)return;
 settleNow();
 const moves=boardHalf()===24?inwardMoves():[];
 if(!moves){hint.textContent='No clear space on the smaller mat. Remove some scenery or shorten the bridges first.';return}
 remember();setTool();
 for(const move of moves)move();
 const delta=boardHalf()===18?6:-6;
 // Keep loose sheets over the mat in world space. The others travel with their stand.
 for(const p of layout.sheets||[])if(Math.abs(p.z+boardHalf()+4.75)<=boardHalf())p.z-=delta;
 layout.size=2*(boardHalf()+delta);
 sheetLayout=null;syncSheets();saveSheets();
 fitBoard(true);
 if(moves.length){
  for(const o of layout.pieces)objs.get(o.id).position.set(o.x,0,o.z);
  renewBridges()
 }
 sync();layouts.current();storeMap();
 if(moves.length)hint.textContent='Moved edge pieces inward to fit 36″ · Undo to restore the 48″ layout'
};
function validateKit(data){
 if(![36,48].includes(data.size??36)||![1,2,3,4].includes(data.round??1))throw Error();
 const items=data.objectives??[];
 if(!Array.isArray(items)||items.length>5||items.some(m=>![0,1,2].includes(m.owner)))throw Error();
 // Sites use the same mat, deck and bridge coordinate system as figures.
 validateFigures({...data,figures:items.map(({site},id)=>({id,site,asset:'0'.repeat(64),kind:'mini',a:0}))},new Set());
 for(const o of data.figures||[])for(const prop of ['shaken','fatigued'])if(prop in o&&typeof o[prop]!=='boolean')throw Error()
}
const objectiveNames=['Neutral','Tithe Guard','Cinderjaw Crew'],hatches=[];
let dialWheel,kitState='';
const roundInk={value:null},roundFaces=[];
async function prepareKit(){
 const loader=new GLTFLoader(),names=['Hatch','Seal','Counter','Shaken','Fatigued'];
 const files=__FIELD_KIT__;
 const models=await Promise.all(files.map(async data=>{
  const item=(await loader.parseAsync(Uint8Array.from(atob(data),k=>k.charCodeAt(0)).buffer,'')).scene.children[0];
  item.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=true;o.material.userData.tablePiece=true}});
  return item
 }));
 kitModels=Object.fromEntries(names.map((k,i)=>[k,models[i]]));
 dialWheel=kitModels.Counter;dialWheel.scale.setScalar(2.75);
 dialWheel.position.set(19.32,-.14,.15);stands[0].group.add(dialWheel);
 for(let n=1;n<=4;n++)roundFaces.push(map(256,x=>{
  x.fillStyle='#f6e2b9';x.fillRect(0,0,256,256);x.fillStyle='#201e1d';x.font='bold 216px Georgia';x.textAlign='center';x.fillText(n,128,200)
 }));
 dialWheel.material.onBeforeCompile=p=>{
  p.uniforms.dial=roundInk;
  p.vertexShader='varying vec3 localPt;\n'+p.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlocalPt=position;');
  p.fragmentShader='varying vec3 localPt;uniform sampler2D dial;\n'+p.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
  vec2 q=vec2((localPt.x+.054)/.212+.5,.5-(localPt.z-.003)/.286);
  if(localPt.y>.40&&all(greaterThan(q,vec2(0.)))&&all(lessThan(q,vec2(1.))))diffuseColor.rgb=texture2D(dial,q).rgb;
  else if(localPt.y<.219)diffuseColor.rgb*=vec3(.27,.37,.52);`)
 };
 dialWheel.material.customProgramCacheKey=()=>'round-wheel';
 for(let i=0;i<5;i++){
  const g=new T.Group(),coin=kitModels.Seal.clone();
  g.add(kitModels.Hatch.clone(),coin);coin.position.y=.198;
  g.scale.set(1.28,.63,1.28);g.visible=false;scene.add(g);hatches.push(g)
 }
 kitState='';sync()
}
const kitButton=$('kitOpen');
function kitPanel(open){
 $('kitPanel').hidden=!open;kitButton.setAttribute('aria-expanded',String(open));
 if(open){terrainDrawer(false);syncKit()}
}
kitButton.onclick=()=>kitPanel($('kitPanel').hidden);
$('kitClose').onclick=()=>kitPanel(false);
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#kitOpen,#kitPanel'))kitPanel(false)});
function changeKit(f){
 if(!layout||drag||previousView)return;
 remember();f();sync();storeMap()
}
function roundStep(by){
 changeKit(()=>layout.round=T.MathUtils.clamp((layout.round||1)+by,1,4))
}
$('backRound').onclick=()=>roundStep(-1);
$('nextRound').onclick=()=>roundStep(1);
for(const state of ['shaken','fatigued'])$(state).onclick=()=>{
 if(selected?.kind!=='mini')return;
 const unit=rosterByAsset.get(selected.asset)?.unit,value=!selected[state];
 changeKit(()=>{for(const o of layout.figures)if(o===selected||unit&&rosterByAsset.get(o.asset)?.unit===unit)o[state]=value})
};
function syncKit(){
 if(!layout)return;
 const items=layout.objectives||[],round=layout.round||1;
 roundInk.value=roundFaces[round-1];
 for(const [i,g] of hatches.entries()){
  const m=items[i];g.visible=!!m;if(!m)continue;
  const {p,q}=pose(m.site);g.position.copy(p);g.quaternion.copy(q);
  const coin=g.children[1];coin.visible=m.owner!==0;coin.rotation.x=m.owner===2?pi:0;
  g.updateMatrixWorld(true)
 }
 const key=[round,...items.map(m=>m.owner)].join('/');
 if(kitState===key)return;
 kitState=key;
 $('roundLabel').textContent='Round '+round+' / 4';
 $('backRound').disabled=round===1;$('nextRound').disabled=round===4;
 $('addObjective').disabled=!kitModels||items.length>=5;
 $('scoreKit').replaceChildren(...[1,2].map(owner=>{
  const span=document.createElement('span');span.style.color=owner===1?'#8cd6ef':'#ff9c82';
  span.textContent=objectiveNames[owner]+'  '+items.filter(m=>m.owner===owner).length;return span
 }));
 $('claims').replaceChildren(...items.map((m,i)=>{
  const row=document.createElement('div'),claim=document.createElement('button'),remove=document.createElement('button');
  claim.textContent=(i+1)+'  ·  '+objectiveNames[m.owner];claim.dataset.owner=m.owner;
  claim.onclick=()=>claimObjective(i);
  remove.textContent='×';remove.title='Remove objective '+(i+1);
  remove.onclick=()=>changeKit(()=>layout.objectives.splice(i,1));
  row.append(claim,remove);return row
 }))
}
function claimObjective(i){
 changeKit(()=>{const m=layout.objectives[i];m.owner=(m.owner+1)%3})
}
$('addObjective').onclick=()=>{
 if(drag||!kitModels||(layout.objectives?.length||0)>=5)return;
 setTool();kitPanel(false);placingObjective=true;hint.textContent='Place objective · Alt for mat · Esc to cancel'
};
function objectiveSite(e){
 const site=surface(e,null,null,.64);if(!site)return;
 const p=pose(site).p;
 if(Math.max(Math.abs(p.x),Math.abs(p.z))<=boardHalf()-.64)return site
}
function previewObjective(e){
 const site=objectiveSite(e),g=hatches[layout.objectives?.length||0];
 if(!g)return;
 g.visible=!!site;g.children[1].visible=false;
 if(site){
  const {p,q}=pose(site);g.position.copy(p);g.position.y+=.18;g.quaternion.copy(q)
 }
 canvas.style.cursor=site?'crosshair':'not-allowed';redraw()
}
function kitPress(e,hit){
 if(!kitModels||tool||incoming||deploying)return false;
 if(placingObjective){
  const site=objectiveSite(e);
  if(site&&(layout.objectives?.length||0)<5){placingObjective=false;changeKit(()=>(layout.objectives??=[]).push({site,owner:0}))}
  return true
 }
 const h=rc.intersectObjects(hatches.filter(g=>g.visible),true).find(h=>h.object.parent.visible);
 if(!h||hit&&hit.distance<h.distance)return false;
 const i=hatches.findIndex(g=>g===h.object.parent||g===h.object.parent.parent||g===h.object.parent.parent?.parent);
 if(i<0)return false;
 drag={action:'objective',i,x:e.clientX,y:e.clientY};return true
}
function kitMove(e){
 if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<4&&!drag.moved)return;
 drag.moved=true;drag.site=objectiveSite(e);
 if(!drag.site){syncKit();redraw();return}
 const g=hatches[drag.i],{p,q}=pose(drag.site);g.position.copy(p);g.position.y+=.2;g.quaternion.copy(q);redraw()
}
function kitDrop(d,e){
 if(e?.type==='pointerup'){
  if(!d.moved){claimObjective(d.i);return}
  if(d.site){changeKit(()=>layout.objectives[d.i].site=d.site);return}
 }
 syncKit();redraw()
}
