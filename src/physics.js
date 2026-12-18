import R from '@dimforge/rapier3d-compat';
const Q=T.Quaternion,step=1/144;
let run=null,solids=null,solidKey='',blocked=false;
const badRing=ringMat.clone();badRing.color.setHex(0xff6049);
const toWorld=(p,q,local)=>local.clone().applyQuaternion(q).add(p);
function transform(o){
 const {p,q}=pose(o.site);
 if(o.rest){p.add(new V().fromArray(o.rest.d).applyQuaternion(q));q.multiply(new Q().fromArray(o.rest.q))}
 return {p,q:q.multiply(new Q().setFromAxisAngle(up,o.a))}
}
function tipped(o){
 if(!o?.rest)return false;
 const a=new Q().fromArray(o.rest.q);
 return new V(0,1,0).applyQuaternion(a).y<.80
}
// Use the extremal vertices of three slices. This keeps the gun, shoulders
// and helmet in the silhouette without running triangle mesh contacts.
function shapes(a){
 if(a.physics)return a.physics;
 const h=a.h,r=a.r,base=a.baseHeight??Math.min(.15,h*.12),parts=[];
 const add=(shape,y,mass)=>parts.push({shape,off:new V(0,y,0),mass});
 const rim=[];
 for(let i=0;i<24;i++){
  const ang=i*pi/12;
  for(const y of [0,base])rim.push(Math.cos(ang)*r,y,Math.sin(ang)*r)
 }
 add(new R.ConvexPolyhedron(new Float32Array(rim)),0,.26);
 const pos=a.geom.attributes.position.array;
 const slots=Array.from({length:3},()=>Array.from({length:16},(_,i)=>({x:Math.sin(i*pi/8),z:Math.cos(i*pi/8),points:[null,null,null],max:[-Infinity,-Infinity,-Infinity]})));
 // The separate rim collider already accounts for the stock plinth.
 const end=(a.sculptVertices??a.geom.attributes.position.count)*3;
 for(let i=0;i<end;i+=3){
  const x=pos[i]*inch,y=pos[i+1]*inch,z=pos[i+2]*inch;
  if(y<base-.002)continue;
  const layer=slots[y<h*.46?0:y<h*.81?1:2];
  for(const d of layer){
   const dot=x*d.x+z*d.z;
   for(let j=0;j<3;j++){
    const u=dot+(j-1)*y*1.7;
    if(u>d.max[j]){d.max[j]=u;d.points[j]=i}
   }
  }
 }
 for(const [k,row] of slots.entries()){
  const indices=[...new Set(row.flatMap(d=>d.points))].filter(i=>i!==null);
  if(indices.length<4)continue;
  const buf=new Float32Array(indices.flatMap(i=>[pos[i]*inch,pos[i+1]*inch,pos[i+2]*inch]));
  const hull=R.ColliderDesc.convexHull(buf);if(hull)add(hull.shape,0,[.23,.38,.13][k])
 }
 return a.physics=parts
}
function scenery(){
 const signature=JSON.stringify([layout.pieces,layout.links]);
 if(solids&&signature===solidKey)return solids;
 solidKey=signature;solids=[];
 let q=new Q(),p=new V();
 function add(s,x,y,z,size,ground=false){
  solids.push({shape:s,p:toWorld(p,q,new V(x,y,z)),q,size,ground})
 }
 function box(x,y,z,w,h,d,ground=false){add(new R.Cuboid(w*.5,h*.5,d*.5),x,y,z,Math.hypot(w,h,d)*.5,ground)}
 function drum(x,y,z,r,h){add(new R.Cylinder(h*.5,r),x,y,z,Math.hypot(h*.5,r))}
 box(0,-.45,0,42,.9,42,true);
 for(const i of [-1,1]){
  box(i*18.18,6,0,.36,14,40,true);box(0,6,i*18.18,40,14,.36,true)
 }
 for(const o of layout.pieces){
  p=new V(o.x,0,o.z);q=new Q().setFromAxisAngle(up,o.a);
  if(isDeck(o)){
   for(let floor=1;floor<=floorCount(o);floor++){
    const bottom=floor===1?0:floorHeight(o,floor-1);
    const h=floorHeight(o,floor);
    box(0,h-.19,0,6,.434,5);
    for(const i of [-1,1])for(const j of [-1,1]){
     const x=i*2.54,z=j*2.02;
     box(x,(bottom+h)/2,z,.87,h-bottom,.87);box(x,bottom+.29,z,1.09,.58,1.09);
     if(floor===floorCount(o))box(x,h+.23,z,.20,.48,.20)
    }
   }
  }else if(o.kind==='tank')drum(0,2.71,0,2.02,5.42);
  else if(o.kind==='wall') {box(0,1.06,0,5.65,2.12,.98);box(0,.205,0,5.7,.41,1.27)}
  else if(o.kind==='pipe')box(0,.88,0,6,1.74,1.95);
  else if(o.kind==='cargo'){box(-.97,.70,0,1.85,1.4,1.48);box(.97,1.34,0,1.85,2.68,1.48)}
  else if(o.kind==='drums'){for(let i of [-1,1])drum(.61*i,.88,-.48,.57,1.76);drum(.61,.88,.55,.57,1.76)}
  else if(o.kind==='arch'){
   for(let i of [-1,1]){box(i*2.68,2.65,0,1.23,5.3,1.71);box(i*2.68,.23,0,1.7,.46,2.3)}
   box(0,5.34,0,7,1.27,1.86)
  }else if(o.kind==='stairs'){
   for(let j=0;j<9;j++)box(0,(j+1)/3-.09,2.5-(j+.5)*5/9,2.6,.18,5/9);
   q=q.clone().multiply(new Q().setFromAxisAngle(new V(1,0,0),Math.atan(.60)));
   for(let i of [-1,1])box(i*1.3,2.56,0,.09,.10,5.84)
  }
 }
 for(const l of layout.links){
  q=new Q();
  for(const k of [l.p,l.q]){p=end(k);drum(0,.02,0,1.28,.13)}
  const ax=spanAxes(l);if(!ax)continue;
  const {a,b,dir,normal,across,len}=ax;
  p=a.clone().lerp(b,.5);q=new Q().setFromRotationMatrix(new T.Matrix4().makeBasis(dir,normal,across));
  box(0,-.084,0,len+.16,.164,2.28);
  for(const i of [-1,1]){
   box(0,.88,i*1.13,len+.16,.07,.073);box(0,.39,i*1.13,len+.16,.053,.06);
   const n=Math.ceil((len+.16)/1.85);
   for(let j=0;j<=n;j++)box(-len/2+j*len/n,.45,i*1.13,.084,.91,.093)
  }
 }
 return solids
}
// Test a proposed pose against the same volume used by the solver.
function roomFor(o,ignoreTerrain=false,figures=layout.figures){
 const a=assets.get(o.asset),{p,q}=transform(o);
 if(Math.max(Math.abs(p.x),Math.abs(p.z))>18-a.r+.001)return false;
 const body=shapes(a);
 for(const b of figures){
  if(b.id===o.id||!assets.has(b.asset))continue;
  const other=assets.get(b.asset),t=transform(b);
  if(t.p.distanceTo(p)>a.h+other.h+a.r+other.r)continue;
  for(const u of body)for(const v of shapes(other)){
   const hit=u.shape.contactShape(p,q,v.shape,t.p,t.q,0);
   if(hit&&hit.distance<-.002)return false
  }
 }
 if(!ignoreTerrain)for(const s of scenery()){
  if(s.ground||s.p.distanceTo(p)>s.size+a.h+a.r)continue;
  for(const u of body){
   const hit=u.shape.contactShape(p,q,s.shape,s.p,s.q,0);
   if(hit&&hit.distance<-.008)return false
  }
 }
 return true
}

// A mouse-driven body has effectively infinite mass. Bound the energy it
// can inject when a figure is momentarily pinched against another collider.
function advanceWorld(){
 run.world.step(run.events);
 if(run.events)diceContacts(run);
 for(const {body:b} of run.entries){
  if(b.isSleeping())continue;
  const v=b.linvel(),w=b.angvel(),lateral=Math.hypot(v.x,v.z);
  const cap=run.held?23:16;
  if(lateral>cap||v.y>10){
   const t=cap/Math.max(lateral,cap);
   b.setLinvel({x:v.x*t,y:Math.min(10,v.y),z:v.z*t},true)
  }
  if(Math.hypot(w.x,w.y,w.z)>19)b.setAngvel(new V().copy(w).setLength(19),true)
 }
}
function settleNow(){
 if(!run||run.held)return;
 run.silent=true;
 for(let i=0;i<720;i++){
  if(run.entries.every(e=>e.body.isSleeping())&&run.dice.every(e=>e.body.isSleeping()))break;
  advanceWorld()
 }
 // Only write transforms for bodies that actually woke up.
 captureMotion();endSimulation();syncDice();syncPawns();redraw();storeMap()
}
function endSimulation(){
 if(!run)return;
 cancelAnimationFrame(run.frame);
 run.events?.free();run.world.free();run=null
}
function simulate(hand,launch){
 endSimulation();
 const world=new R.World({x:0,y:-106,z:0});
 world.timestep=step;world.numSolverIterations=7;world.maxCcdSubsteps=3;
 const session=run={world,entries:[],held:null,hit:new Set(),frame:0,acc:0,elapsed:0,last:performance.now()};
 for(const s of scenery()){
  world.createCollider(new R.ColliderDesc(s.shape).setTranslation(...s.p.toArray()).setRotation(s.q).setFriction(.82).setRestitution(.08))
 }
 for(const o of layout.figures){
  const a=assets.get(o.asset);if(!a)continue;
  const {p,q}=transform(o);
  const desc=o===hand?R.RigidBodyDesc.kinematicPositionBased():R.RigidBodyDesc.dynamic().setAngularDamping(1.43).setLinearDamping(1.65).setCcdEnabled(true);
  const body=world.createRigidBody(desc.setTranslation(...p.toArray()).setRotation(q));
  for(const {shape,mass} of shapes(a))world.createCollider(new R.ColliderDesc(shape).setMass(mass).setFriction(.79).setRestitution(.095),body);
  if(o===hand)session.held=body;
  else{if(hand)body.sleep();session.entries.push({o,body})}
 }
 makeDice(session,launch);
 world.step();
 if(hand||launch)for(const e of session.entries)e.body.sleep();
 if(hand)for(const e of session.dice)e.body.sleep();
 if(launch)fireDice(session);
 session.frame=requestAnimationFrame(tickWorld);return session
}
// Keep the final transform in the local coordinates of the surface below it,
// so even a toppled figure rides along if its platform is moved later.
function captureMotion(){
 let moving=readDice();
 for(const entry of run.entries){
  const {o,body}=entry;
  if(body.isSleeping()&&!entry.moving)continue;
  const p=new V().copy(body.translation()),q=new Q().copy(body.rotation()).normalize();
  const site=surface(null,o.asset,p)||ground(p);
  const anchor=pose(site),inv=anchor.q.invert();
  const d=p.clone().sub(anchor.p).applyQuaternion(inv);
  const rel=inv.multiply(q).multiply(new Q().setFromAxisAngle(up,-o.a)).normalize();
  o.site=site;
  if(Math.abs(rel.w)>.999999&&d.lengthSq()<.00015)delete o.rest;
  else o.rest={d:d.toArray(),q:rel.toArray()};
  entry.moving=!body.isSleeping();moving||=entry.moving
 }
 return moving
}
function tickWorld(){
 if(!run)return;
 const now=performance.now(),dt=Math.min(.1,(now-run.last)*.001);
 run.last=now;run.acc+=dt;run.elapsed+=dt;
 while(run.acc>=step){advanceWorld();run.acc-=step}
 const moving=captureMotion();
 if(!run.held&&moving&&run.elapsed>(run.savedAt||0)+.2){run.savedAt=run.elapsed;storeMap()}
 if(!run.held&&(!moving||run.elapsed>6)){
  endSimulation();sync();storeMap();return
 }
 if(run.held&&drag?.action==='carry'){
  const invalid=!roomFor(selected);
  if(blocked!==invalid){blocked=invalid;sync()}
 }
 syncPawns();redraw();run.frame=requestAnimationFrame(tickWorld)
}
function grab(e){
 const d=drag;
 settleNow();d.moved=true;d.before=JSON.stringify(layout);d.safe=structuredClone(selected);
 delete selected.rest;
 d.high=e.shiftKey;d.lift=d.high?2.2:.55;
 const session=simulate(selected),{p,q}=transform(selected);
 d.angle=selected.a;
 d.lift*=reach(p,q,new V(0,d.lift,0));
 if(d.high)setHigh(session.held,true);
 session.held.setTranslation(p.addScaledVector(up,d.lift),true);
 session.held.setRotation(q,true);
 d.stamp=d.startTime
}
// A solid hit with the raised base catches a shoulder. Apply the extra
// leverage once per strike, on actual collider contacts only.
function shoulderHit(velocity){
 const h=run.held,world=run.world;
 velocity.y=0;
 if(velocity.lengthSq()<81)return;
 const touched=new Set();
 for(let i=0;i<h.numColliders();i++)world.contactPairsWith(h.collider(i),collider=>{
  const other=collider.parent();
  if(other&&other.handle!==h.handle)touched.add(other)
 });
 for(const b of touched){
  if(run.hit.has(b.handle)||!run.entries.some(e=>e.body.handle===b.handle))continue;
  const away=new V().subVectors(b.translation(),h.translation());away.y=0;away.normalize();
  const strength=Math.min(1,(velocity.dot(away)-8)/10);
  if(strength<=0)continue;
  run.hit.add(b.handle);
  const axis=new V().crossVectors(up,away);
  const spin=axis.dot(b.angvel());
  const torque=Math.max(0,14*strength-spin)*.32*b.mass();
  b.applyTorqueImpulse(axis.multiplyScalar(torque),true)
 }
}
function setHigh(body,high){
 for(let i=0;i<body.numColliders();i++)body.collider(i).setSensor(high)
}
// Cast the actual base, limbs and equipment against scenery only. Moving
// figures and dice still receive impulses from the hand in the solver.
function reach(p,q,delta){
 const distance=delta.length();
 if(distance<.00001)return 1;
 let t=1;
 for(const {shape} of shapes(assets.get(selected.asset))){
  const hit=run.world.castShape(p,q,delta,shape,0,t,false,R.QueryFilterFlags.ONLY_FIXED);
  if(hit)t=Math.max(0,hit.time_of_impact-.012/distance);
  if(!t)break
 }
 return t
}
function clearTurn(p,q){
 return shapes(assets.get(selected.asset)).every(({shape})=>
  !run.world.intersectionWithShape(p,q,shape,R.QueryFilterFlags.ONLY_FIXED))
}
function carryPath(s,high,from,rot){
 const start=selected.site,candidate={...selected};
 relocate(candidate,s);
 const {p,q}=transform(candidate);
 const bottom=pose(start).p;
 const lift=high?2.2:.55;
 const local=start.type===s.type&&start.id===s.id&&start.floor===s.floor&&start.end===s.end;
 const level=local||Math.abs(bottom.y-p.y)<.001;
 const to=p.clone().addScaledVector(up,lift);
 // When changing floors, pick up before crossing the deck edge and
 // descend only once clear. Never cut diagonally through a platform.
 const begin=from.clone(),end=to.clone();
 const crossesRail=start.type==='bridge'||s.type==='bridge';
 if(!level)begin.y=end.y=Math.max(bottom.y,p.y)+Math.max(lift,crossesRail?1.12:0);
 else begin.y=bottom.y+lift;
 const rise=begin.clone().sub(from);
 const upTo=reach(from,rot,rise);
 if(upTo<1){
  if(!level||rise.y<0)return null;
  begin.copy(from).addScaledVector(rise,upTo);
  end.y+=begin.y-bottom.y-lift
 }
 const delta=end.clone().sub(begin);
 let t=reach(begin,rot,delta);
 // The wider plinth must also fit where the piece will be put down.
 if(!high&&local&&s.type==='mat')t=Math.min(t,reach(bottom,rot,delta));
 if(t<1){
  if(!local)return null;
  const stop={...start};
  for(const k of s.type==='bridge'?['t','side']:['x','z'])stop[k]=T.MathUtils.lerp(start[k],s[k],t);
  candidate.site=stop;
  end.copy(begin).addScaledVector(delta,t)
 }
 const last=level?end:to;
 if(!level&&reach(end,q,to.clone().sub(end))<1)return null;
 if(rot.angleTo(q)>.0001&&!clearTurn(last,q))return null;
 const route=[];
 if(begin.distanceToSquared(from)>1e-8)route.push(begin);
 route.push(end);
 if(!level&&end.distanceToSquared(to)>1e-8)route.push(to);
 return {candidate,q,route,stopped:t<1,lift:last.y-pose(candidate.site).p.y}
}
function sweep(s,e){
 const d=drag,body=run.held;
 const from=new V().copy(body.translation()),rot=new Q().copy(body.rotation());
 const path=carryPath(s,!!e.shiftKey,from,rot);
 const duration=Math.max(0,Math.min(.064,(e.timeStamp-d.stamp)*.001));
 d.stamp=e.timeStamp;
 if(!path){
  selected.a=d.angle;d.stopped=true;sync();
  hint.textContent='Terrain blocks this move. Move around it or lift clear.';return
 }
 const {candidate,q,route}=path;
 Object.assign(selected,candidate);
 d.angle=selected.a;d.lift=path.lift;d.stopped=path.stopped;
 const high=!!e.shiftKey;
 if(high!==!!d.high)setHigh(body,high);
 // Subdivide the reachable part of the path for collisions with loose pieces.
 const at=new V(),orient=new Q();
 for(const p of route){
  const dist=from.distanceTo(p);
  if(d.high||high){
   body.setTranslation(p,true);body.setRotation(q,true)
  }else if(dist>.0001||rot.angleTo(q)>.0001){
   const n=Math.max(1,Math.ceil(dist/.156),Math.ceil(rot.angleTo(q)/.1),Math.round(duration/step));
   const velocity=p.clone().sub(from).multiplyScalar(1/(n*step));
   for(let i=1;i<=n;i++){
    body.setNextKinematicTranslation(at.lerpVectors(from,p,i/n));
    body.setNextKinematicRotation(orient.slerpQuaternions(rot,q,i/n));
    advanceWorld();shoulderHit(velocity)
   }
  }
  from.copy(p);rot.copy(q)
 }
 if(!d.high&&!high){run.last=performance.now();captureMotion()}
 d.high=high;
 blocked=!roomFor(selected);
 if(!blocked)d.safe=structuredClone(selected);
 sync();
 if(d.stopped)hint.textContent='Terrain blocks this move. Move around it or lift clear.'
}
function releaseHand(d,e){
 // Pointer-up may be on the far side of a wall. Only commit the position
 // actually reached by the hand, keeping off-board release as cancellation.
 const s=e?.type==='pointerup'&&(d.turnOnly||surface(e,selected.asset))?selected.site:null;
 blocked=false;
 if(!s){
  const id=selected.id;endSimulation();restore(JSON.parse(d.before));selected=layout.figures.find(f=>f.id===id);sync();return
 }
 relocate(selected,s);
 let rejected=false;
 if(!roomFor(selected)){
  rejected=true;
  // Find the last clear position on this pass even when the browser
  // only reported two widely spaced mouse coordinates.
  let free=d.safe;
  const previous=d.safe.site;
  if(!d.high&&previous.type===s.type&&previous.id===s.id&&previous.end===s.end&&previous.floor===s.floor){
   const dist=pose(s).p.distanceTo(pose(previous).p);
   const n=Math.min(30,Math.ceil(dist/.07));
   for(let i=1;i<n;i++){
    const site={...s};
    for(const k of s.type==='bridge'?['t','side']:['x','z'])site[k]=T.MathUtils.lerp(s[k],previous[k],i/n);
    const candidate={...selected,site};
    if(roomFor(candidate)){free=candidate;break}
   }
  }
  Object.assign(selected,free);
  if(!roomFor(selected)){
   const id=selected.id;endSimulation();restore(JSON.parse(d.before));selected=layout.figures.find(f=>f.id===id);
   sync();hint.textContent='No space to set it down. Move to a clear spot.';return
  }
 }
 remember(d.before);
 const body=run.held,{p,q}=transform(selected);
 body.setTranslation(p,true);body.setRotation(q,true);
 if(d.high)setHigh(body,false);
 body.setBodyType(R.RigidBodyType.Dynamic,true);body.setLinvel(new V(),true);body.setAngvel(new V(),true);
 body.setLinearDamping(1.65);body.setAngularDamping(1.43);body.enableCcd(true);body.sleep();
 run.entries.push({body,o:selected});run.held=null;run.elapsed=0;run.last=performance.now();
 sync();storeMap();
 if(rejected)hint.textContent='That spot was occupied. Set down at the last clear spot.'
}
function standUp(){
 if(!selected?.rest||drag)return;
 const upright={...selected,rest:null};
 if(!roomFor(upright)){hint.textContent='No room to stand here. Drag the figure to a clear spot.';return}
 remember();delete selected.rest;sync();storeMap()
}
$('stand').onclick=standUp;
function tryRotate(a){
 if(selected.kind==='mini'&&!roomFor({...selected,a})){hint.textContent='Rotation blocked. Move the figure clear first.';return}
 selected.a=a;moveSelected();if(isDeck(selected))resolveCrowding();if(selected.kind!=='mini')resettleDice();storeMap()
}

function resolveCrowding(){
 if(run||!layout.figures.length)return;
 const ready=layout.figures.filter(o=>assets.has(o.asset));
 if(ready.some(o=>!roomFor(o,true)))simulate(null)
}
hint.textContent='Preparing the table…';
Promise.all([R.init(),Promise.resolve().then(loadType)]).then(()=>{
 setupStands();
 try{
  const previous=JSON.parse(localStorage.getItem(key));
  restore(previous)
 }catch{generate(true)}
 resize();recollect();setTool();resumeCase()
}).catch(err=>{console.error(err);hint.textContent='Physics could not start. Reopen Foundry Table in Chrome or Edge.'})
