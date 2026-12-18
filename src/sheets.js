// Stand-local coordinates keep a sheet upright for the player on either edge.
let sheetLayout;
function syncSheets(){
 if(sheetLayout===layout)return;
 sheetLayout=layout;
 for(const s of stands){
  const p=layout.sheets?.[s.team.side];
  const valid=p&&[p.x,p.z,p.a].every(Number.isFinite)&&Math.abs(p.x)<22&&Math.abs(p.z+22.75)<31;
  s.turn=(s.turn||0)+1;
  s.current=valid&&p.face===1?1:0;
  s.sheet.rotation.set(0,valid?p.a:0,s.current*pi,'YXZ');
  placeSheet(s,valid?p.x:sheetX,valid?p.z:0)
 }
}
function placeSheet(s,x,z,lift=0){
 const m=s.sheet,a=m.rotation.y,c=Math.abs(Math.cos(a)),v=Math.abs(Math.sin(a));
 const rx=(sheetW*c+sheetH*v)/2,rz=(sheetW*v+sheetH*c)/2;
 // Let the laminate lie on top of the board or the stand, with its edges
 // inside the oak tabletop. The raised play surface ends at 18 inches.
 x=T.MathUtils.clamp(x,rx-21.7,21.7-rx);
 z=T.MathUtils.clamp(z,rz-53,7.5-rz);
 const board=Math.abs(z+22.75)<18.04+rz&&Math.abs(x)<18.04+rx;
 s.restY=board?.36:-.027;
 m.position.set(x,s.restY+lift,z);
 m.updateWorldMatrix(true,true);redraw()
}
function saveSheets(){
 layout.sheets=stands.map(({sheet:m,current})=>({x:m.position.x,z:m.position.z,a:m.rotation.y,face:current}));
 storeMap()
}
function sheetHit(){
 const hit=rc.intersectObjects(stands.map(s=>s.sheet),true)[0];
 if(!hit)return null;
 return stands.find(s=>s.sheet===hit.object.parent)
}
function sheetPoint(s,e){
 ray(e);
 const p=rc.ray.intersectPlane(new T.Plane(up,-(s.group.position.y+s.restY)),new V());
 return p?s.group.worldToLocal(p):null
}
function grabSheet(s,e){
 hideCase();terrainDrawer(false);stopWalk();
 const start=sheetPoint(s,e);
 if(!start)return;
 const m=s.sheet;
 s.turn=(s.turn||0)+1;m.rotation.z=s.current*pi;m.position.y=s.restY;
 drag={action:'sheet',s,start,origin:m.position.clone(),a:m.rotation.y,x:e.clientX,y:e.clientY,pointer:e.pointerId};
 canvas.setPointerCapture(e.pointerId);
 canvas.style.cursor='grabbing'
}
function moveSheet(e){
 const d=drag;if(d.pointer!==e.pointerId)return;
 if(!d.moved&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<4)return;
 const p=sheetPoint(d.s,e);if(!p)return;
 d.moved=true;
 placeSheet(d.s,d.origin.x+p.x-d.start.x,d.origin.z+p.z-d.start.z,.38);
 hint.textContent='Q / E rotate   ·   Release to set down   ·   Esc to cancel'
}
function dropSheet(d,e){
 const m=d.s.sheet;
 if(e?.type!=='pointerup'){
  m.rotation.y=d.a;placeSheet(d.s,d.origin.x,d.origin.z)
 }else if(d.moved){
  remember();placeSheet(d.s,m.position.x,m.position.z);saveSheets()
 }else liftSheet(d.s);
 canvas.style.cursor='grab';sync()
}
function rotateSheet(s,amount){
 if(!drag)remember();
 const m=s.sheet;
 m.rotation.y=(m.rotation.y+amount)%(2*pi);
 if(drag)drag.moved=true;
 placeSheet(s,m.position.x,m.position.z,drag ? .38 : 0);
 if(!drag)saveSheets()
}

// Carry the same two-sided object into a separately lit foreground pass.
// Its initial transform in camera space exactly matches the tabletop pose.
const handScene=new T.Scene(),handRay=new T.Raycaster();
let handCam;
const readingLight=new T.DirectionalLight(0xfff8ed,1.64);
readingLight.position.set(-3,5,7);
handScene.add(new T.HemisphereLight(0xfffefe,0xeee6d7,1.83),readingLight);
const veil=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
 transparent:true,depthWrite:false,depthTest:false,uniforms:{amount:{value:0}},
 vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
 fragmentShader:'uniform float amount; void main(){gl_FragColor=vec4(.015,.021,.032,amount*.53);}'
}));
veil.frustumCulled=false;veil.renderOrder=-1;
const veilScene=new T.Scene();veilScene.add(veil);
let hand=null;
const reading=document.createElement('div');
reading.id='reading';reading.hidden=true;
reading.innerHTML='<div><button data-read="flip">Flip · F</button><button data-read="down">Put down · Esc</button></div>';
document.body.append(reading);
function liftSheet(s){
 if(hand)return;
 handScene.environment=scene.environment;
 handScene.environmentIntensity=.16;
 stopWalk();openTeam=s.team;saveSheets();handCam=camera.isPerspectiveCamera?new T.PerspectiveCamera():new T.OrthographicCamera();
 const m=s.sheet;
 const root=new T.Group();handScene.add(root);
 const start=m.matrixWorld.clone().premultiply(camera.matrixWorldInverse);
 const pos=new V(),rot=new T.Quaternion();
 start.decompose(pos,rot,new V());
 // The upper face at rest can be either side. Animate the base pose and
 // keep the page turn separate from the travel to and from the table.
 rot.multiply(new T.Quaternion().setFromAxisAngle(new V(0,0,1),-s.current*pi));
 const original=m.children.map(child=>{
  const mat=child.material;
  child.material=mat.clone();child.material.toneMapped=false;
  // Keep the small type crisp in hand without changing distant tabletop mipmaps.
  if(mat.map)child.material.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
    T.ShaderChunk.map_fragment.replace('texture2D( map, vMapUv )','texture2D( map, vMapUv, -0.48 )'))
  };
  return mat
 });
 root.add(m);m.position.set(0,0,0);m.rotation.set(0,0,s.current*pi,'YXZ');
 const now=performance.now();
 hand={s,root,pos,rot,original,start:now,from:0,to:1,u:0,angle:s.current*pi,tx:0,ty:0,dx:0,dy:0};
 reading.hidden=false;redraw()
}
function lowerSheet(flat=false){
 if(!hand)return;
 if(flat){
  const team=hand.s.team;
  returnSheet();openBook(team);return
 }
 if(!hand.to)return;
 hand.from=hand.u;hand.to=0;hand.start=performance.now();redraw()
}
function returnSheet(){
 const {s,root,original}=hand,m=s.sheet;
 m.children.forEach((child,i)=>{child.material.dispose();child.material=original[i]});
 s.group.add(m);handScene.remove(root);
 const {x,z,a}=layout.sheets[s.team.side];
 m.rotation.set(0,a,s.current*pi,'YXZ');placeSheet(s,x,z);
 hand=null;reading.hidden=true;redraw()
}
function flipHeld(){
 if(!hand?.to)return;
 const s=hand.s;
 s.current=1-s.current;
 layout.sheets[s.team.side].face=s.current;storeMap();
 hand.flipping=performance.now();hand.angle=s.sheet.rotation.z;redraw()
}
function drawSheet(){
 if(!hand)return;
 const h=hand,m=h.s.sheet,now=performance.now();
 const instant=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const ease=t=>t*t*(3-2*t);
 const time=instant?1:T.MathUtils.clamp((now-h.start)/(h.to?300:330),0,1);
 h.u=T.MathUtils.lerp(h.from,h.to,ease(time));
 if(!h.to&&time===1){returnSheet();return}
 const u=h.u;
 handCam.projectionMatrix.copy(camera.projectionMatrix);
 handCam.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
 const p=camera.projectionMatrix.elements;
 const fit=Math.max(sheetW*p[0]/1.77,sheetH*p[5]/1.74);
 const dist=camera.isPerspectiveCamera?fit:36;
 const scale=camera.isPerspectiveCamera?1:1/fit;
 const depth=Math.max(.1,-h.pos.z);
 const z=depth*Math.pow(dist/depth,u);
 const fade=camera.isPerspectiveCamera?(1-u)*z/depth:1-u;
 h.root.position.set(h.pos.x*fade,h.pos.y*fade+Math.sin(u*pi)*.064*(camera.isPerspectiveCamera?z:1)/p[5],-z);
 h.root.scale.setScalar(T.MathUtils.lerp(1,scale,u));
 h.dx+=.19*(h.tx-h.dx);h.dy+=.19*(h.ty-h.dy);
 const target=new T.Quaternion().setFromEuler(new T.Euler(pi/2-.053+h.dy,-.038+h.dx,-.012,'ZYX'));
 h.root.quaternion.copy(h.rot).slerp(target,u);
 if(h.flipping){
  const t=instant?1:Math.min(1,(now-h.flipping)/395);
  m.rotation.z=T.MathUtils.lerp(h.angle,h.s.current*pi,ease(t));
  h.root.position.z-=Math.abs(Math.sin(m.rotation.z))*4;
  if(t===1)h.flipping=0
 }
 const auto=render.autoClear;render.autoClear=false;
 veil.material.uniforms.amount.value=u;
 render.clearDepth();render.render(veilScene,handCam);render.render(handScene,handCam);
 render.autoClear=auto;
 if(time<1||h.flipping||Math.abs(h.dx-h.tx)+Math.abs(h.dy-h.ty)>.00015)redraw()
}

function handAction(e){
 if(!hand?.to||hand.flipping||hand.u<.98)return;
 const r=canvas.getBoundingClientRect();
 handRay.setFromCamera({x:2*(e.clientX-r.left)/r.width-1,y:1-2*(e.clientY-r.top)/r.height},handCam);
 const {face,hot}=hand.s.faces[hand.s.current];
 const hit=handRay.intersectObject(face,false)[0];
 if(!hit)return;
 const x=hit.uv.x*W,y=(1-hit.uv.y)*H;
 return hot.find(b=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h)
}
reading.onpointermove=e=>{
 if(!hand)return;
 reading.style.cursor=handAction(e)?'pointer':'default';
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 hand.tx=(e.clientX/innerWidth-.5)*.082;hand.ty=(e.clientY/innerHeight-.5)*.055;redraw()
};
reading.oncontextmenu=e=>e.preventDefault();
reading.onclick=e=>{
 if(!hand)return;
 const b=handAction(e),act=e.target.dataset.read||b?.act;
 if(act==='flip')flipHeld();
 else if(act==='find'){returnSheet();findFigure(b.value)}
 else if(act==='guide')window.open(guide,'_blank','noopener');
 else if(act==='clear'||act==='use')tickUnit(hand.s,act,b.value);
 else if(!hand.flipping)lowerSheet()
};
window.addEventListener('keydown',e=>{
 const k=e.key.toLowerCase();
 if(hand){
  e.stopImmediatePropagation();
  if(e.repeat)return;
  if(k==='escape')lowerSheet();
  if(k==='b')lowerSheet(true);
  if(['f','arrowleft','arrowright'].includes(k))flipHeld();
  return
 }
 if(drag?.action==='sheet'){
  if(k==='escape')finishDrag();
  else if(k==='q'||k==='e')rotateSheet(drag.s,(k==='q'?1:-1)*pi/36);
  e.stopImmediatePropagation();return
 }
 if((k!=='q'&&k!=='e')||!hoverPoint||drag||tool||previousView||deploying||incoming||!folio.hidden||e.ctrlKey||e.metaKey||e.altKey||e.target.matches?.('input,textarea'))return;
 ray(hoverPoint);
 const s=sheetHit();
 if(s&&!pick(true)){
  e.stopImmediatePropagation();rotateSheet(s,(k==='q'?1:-1)*pi/36)
 }
},true);
window.addEventListener('blur',()=>{if(drag?.action==='sheet')finishDrag()});
