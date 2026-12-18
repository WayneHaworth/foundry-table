
// Rounded bone D6s. BoxGeometry's groups are +X, -X, +Y, -Y, +Z, -Z.
// The same order is used to read the upper face after the rigid body settles.
const values=[3,4,1,6,2,5],dieSize=.81,rounding=.092;
const pipPatterns=[[],[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]];
const icons=[];
function dieFace(value){
 const paint=relief=>map(256,(c,n)=>{
  c.fillStyle=relief?'#fff':'#f7ead1';c.fillRect(0,0,n,n);
  if(!relief){
   for(let i=0;i<2000;i++){
    c.fillStyle=i%3?'#753b1110':'#fff8';
    c.fillRect(i*127.029%n,((i+3)*131.7*Math.sin(i)+270000)%n,1.4,1.4)
   }
  }
  for(const cell of pipPatterns[value]){
   const x=128+(cell%3-1)*63,y=128+(Math.floor(cell/3)-1)*63;
   const r=value===1?34:22;
   const g=c.createRadialGradient(x,y,0,x,y,r);
   g.addColorStop(0,relief?'#111':value===1?'#c32e1a':'#272427');
   g.addColorStop(.8,relief?'#777':value===1?'#9b1a10':'#141217');
   g.addColorStop(.92,relief?'#ddd':'#534136');g.addColorStop(1,relief?'#fff':'#d5bb95');
   c.fillStyle=g;c.beginPath();c.arc(x,y,r,0,2*pi);c.fill()
  }
 });
 const face=paint(false),bump=paint(true);bump.colorSpace=T.NoColorSpace;
 icons[value]=face.image.toDataURL();
 return new T.MeshStandardMaterial({map:face,bumpMap:bump,bumpScale:.023,roughness:.33,metalness:.035})
}
const dieGeo=new RoundedBoxGeometry(dieSize,dieSize,dieSize,5,rounding);
const diceMaterials=values.map(dieFace),diceMeshes=[];
for(const m of diceMaterials)m.userData.tablePiece=true;
let handful=3,shownRoll='',soundOn=true;
const dicePanel=$('dicePanel');
function validateDice(data){
 data.dice??=[];
 if(!Array.isArray(data.dice)||data.dice.length>12)throw Error();
 for(const d of data.dice){
  if(!Array.isArray(d.p)||d.p.length!==3||!Array.isArray(d.q)||d.q.length!==4||
    ![...d.p,...d.q].every(Number.isFinite)||Math.abs(Math.hypot(...d.q)-1)>.001||Math.hypot(...d.p)>50)throw Error()
 }
}
function upperFace(d){
 const n=up.clone().applyQuaternion(new Q().fromArray(d.q).invert());
 const dot=[n.x,-n.x,n.y,-n.y,n.z,-n.z],best=Math.max(...dot);
 return best<.955?0:values[dot.indexOf(best)]
}
function diceView(){
 const dice=layout.dice;
 while(diceMeshes.length>dice.length)scene.remove(diceMeshes.pop());
 while(diceMeshes.length<dice.length){
  const m=new T.Mesh(dieGeo,diceMaterials);m.castShadow=m.receiveShadow=true;
  m.userData.die=diceMeshes.length;diceMeshes.push(m);scene.add(m)
 }
 for(let i=0;i<dice.length;i++){
  const mesh=diceMeshes[i],d=dice[i];mesh.position.fromArray(d.p);mesh.quaternion.fromArray(d.q);mesh.updateMatrixWorld()
 }
}
function syncDice(){
 diceView();
 syncTrays();
 const open=tool==='dice';
 dicePanel.hidden=!open;$('diceTool').classList.toggle('on',open);$('diceTool').setAttribute('aria-expanded',String(open));
 if(!open)return;
 const heldCount=drag?.action==='throw'?(drag.place?1:drag.parts.length):handful;
 $('countDice').textContent=heldCount+(heldCount===1?' die':' dice');
 $('fewer').disabled=handful===1;$('more').disabled=handful===12;
 $('clearDice').hidden=!layout.dice.length;
 const rolling=run?.dice?.some(d=>!d.body.isSleeping()),held=drag?.action==='throw';
 const result=layout.dice.map(upperFace);
 const key=held?'In hand':rolling?'Rolling…':result.join('');
 if(shownRoll===key)return;shownRoll=key;
 const score=$('score');score.replaceChildren();
 if(held||rolling){score.textContent=key;return}
 if(!result.length)return;
 const faces=document.createElement('div');faces.id='faces';
 for(const n of result){
  const tile=document.createElement('i');
  if(n)tile.style.backgroundImage='url('+icons[n]+')';else tile.textContent='?';
  tile.title=n?String(n):'Cocked die';tile.setAttribute('aria-label',tile.title);tile.setAttribute('role','img');faces.append(tile)
 }
 const summary=document.createElement('div');summary.className='dRow';
 const tilted=result.filter(n=>!n).length,total=document.createElement('b');
 summary.textContent=tilted?'Subtotal':'Total';total.textContent=result.reduce((a,b)=>a+b,0);summary.append(total);
 score.append(faces,summary);
 if(tilted){const msg=document.createElement('small');msg.textContent=tilted+' cocked · Alt-drag to reroll';score.append(msg)}
}
$('diceTool').onclick=()=>{if(!drag)setTool(tool==='dice'?'':'dice')};
$('closeDice').onclick=()=>setTool();
$('fewer').onclick=()=>adjustTray(activeTray,-1);
$('more').onclick=()=>adjustTray(activeTray,1);
$('throwTray').onclick=()=>throwTray(activeTray);
$('clearDice').onclick=()=>{remember();layout.dice=[];sync();storeMap()};
// Individual recorded contacts. Six hard landings, six softer bounces,
// then six dice-on-dice clicks. Each slot is 72 ms of mono PCM at 32 kHz.
const dieMass=.44;
let diceAudio,diceBus,diceSamples;
const previousHit=[-1,-1,-1];
function armSound(){
 if(!soundOn||!window.AudioContext)return;
 try{
  if(!diceAudio){
   diceAudio=new AudioContext({latencyHint:'interactive'});
   const bytes=atob('__DICE_AUDIO__');
   diceSamples=Array.from({length:18},(_,k)=>{
    const sample=diceAudio.createBuffer(1,2304,32000),data=sample.getChannelData(0);
    for(let i=0,j=44+k*4608;i<data.length;i++,j+=2){
     data[i]=((bytes.charCodeAt(j)|bytes.charCodeAt(j+1)<<8)<<16)/2147483648
    }
    return sample
   });
   diceBus=diceAudio.createGain();
   // Give the mat a softer top end than bare wood.
   const eq=diceAudio.createBiquadFilter();eq.type='highshelf';
   eq.frequency.value=3100;eq.gain.value=-4;
   diceBus.connect(eq).connect(diceAudio.destination)
  }
  if(diceAudio.state==='suspended')diceAudio.resume().catch(()=>{})
 }catch{soundOn=false}
}
function clack(speed,point,plastic=false,delay=0,scale=1){
 if(!soundOn||!diceSamples||speed<1.5)return;
 const bank=plastic?2:speed>10?0:1;
 let index=Math.floor(Math.random()*6);
 if(index===previousHit[bank])index=(index+1)%6;
 previousHit[bank]=index;
 const source=diceAudio.createBufferSource(),gain=diceAudio.createGain();
 source.buffer=diceSamples[bank*6+index];
 source.playbackRate.value=(plastic?.98:.93)+Math.random()*.10;
 const energy=Math.min(1,(speed-1.3)/33);
 gain.gain.value=(plastic?.14:.26)*scale*Math.pow(energy,.74);
 source.connect(gain);
 if(point&&diceAudio.createStereoPanner){
  const pan=diceAudio.createStereoPanner();
  pan.pan.value=T.MathUtils.clamp(new V().copy(point).project(camera).x*.63,-.68,.68);
  gain.connect(pan).connect(diceBus)
 }else gain.connect(diceBus);
 source.start(diceAudio.currentTime+delay)
}
// Use contact impulses, with a short retrigger guard per die so resting
// corners stay quiet. Preserve the spacing of substeps within a video frame.
function diceContacts(session){
 const {events,dieBodies}=session;
 session.soundTime+=step;
 if(!soundOn||session.silent)return;
 events.drainContactForceEvents(event=>{
  const a=dieBodies.get(event.collider1()),b=dieBodies.get(event.collider2()),hit=a||b;
  if(!hit)return;
  const speed=event.totalForceMagnitude()*step/dieMass;
  if(speed<1.5||session.soundTime-hit.lastHit<.021)return;
  hit.lastHit=session.soundTime;
  if(a&&b)b.lastHit=session.soundTime;
  const now=diceAudio.currentTime;
  if(!session.soundStart||Math.abs(session.soundStart+session.soundTime-now)>.075)
   session.soundStart=now-session.soundTime+.011;
  const delay=Math.max(0,session.soundStart+session.soundTime-now);
  const scale=1/Math.sqrt(1+.20*(session.dice.length-1));
  clack(speed,hit.body.translation(),!!(a&&b),delay,scale)
 })
}
$('soundDice').onclick=()=>{
 soundOn=!soundOn;$('soundDice').textContent=soundOn?'Sound on':'Sound off';
 $('soundDice').setAttribute('aria-pressed',String(soundOn));if(soundOn)armSound();
 if(diceBus)diceBus.gain.setTargetAtTime(soundOn?1:0,diceAudio.currentTime,.004)
};
function resettleDice(){
 if(layout.dice.length&&!run)simulate(null)
}
function dieShape(){
 const side=dieSize*.5-rounding;
 return new R.RoundCuboid(side,side,side,rounding)
}
function makeDice(session,launch){
 if(layout.dice.length&&diceSamples){
  session.events=new R.EventQueue(true);session.dieBodies=new Map();session.soundTime=0
 }
 session.dice=layout.dice.map((d,i)=>{
  const body=session.world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(...d.p)
    .setRotation(new Q().fromArray(d.q)).setCcdEnabled(true).setLinearDamping(.44).setAngularDamping(.68));
  const desc=new R.ColliderDesc(dieShape())
    .setMass(dieMass).setFriction(.50).setRestitution(.48).setRestitutionCombineRule(R.CoefficientCombineRule.Max);
  if(session.events)desc.setActiveEvents(R.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(dieMass*1.5/step);
  const collider=session.world.createCollider(desc,body);
  const item={d,body,launch:launch?.get(i),lastHit:-1};
  session.dieBodies?.set(collider.handle,item);
  return item
 })
}
function fireDice(session){
 for(const {body,launch} of session.dice){
  if(launch){body.setLinvel(launch.v,true);body.setAngvel(launch.w,true)}
 }
}
function readDice(){
 let moving=false;
 for(const {body,d} of run.dice){
  const t=body.translation(),q=body.rotation();
  d.p=[t.x,t.y,t.z];d.q=[q.x,q.y,q.z,q.w];moving||=!body.isSleeping()
 }
 diceView();return moving
}

// Hold a compact, staggered cluster. Measure velocity from recent mouse
// samples so stopping before release produces a drop, not a long throw.
function beginThrow(e,die){
 settleNow();armSound();
 const one=die!==undefined&&!e.shiftKey;
 const prev=JSON.stringify(layout);
 if(tool!=='dice')setTool('dice');
 if(one&&!e.altKey){
  // A move is a placement, not a launch. Keep the actual orientation and score.
  drag={action:'throw',before:prev,place:true,id:die,x:e.clientX,y:e.clientY,
   q:new Q().fromArray(layout.dice[die].q),shape:dieShape()};
  canvas.style.cursor='grabbing';sync();return
 }
 if(!one)layout.dice=Array.from({length:handful},()=>({p:[0,0,0],q:[0,0,0,1]}));
 const ids=one?[die]:layout.dice.map((_,i)=>i);
 const parts=diceCluster(ids,theta);
 drag={action:'throw',before:prev,parts,samples:[],start:e.timeStamp,one,object:new R.Ball(.704)};
 canvas.style.cursor='grabbing';swingDice(e);sync()
}
function diceCluster(ids,angle){
 const cols=Math.ceil(Math.sqrt(ids.length)),rows=Math.ceil(ids.length/cols);
 return ids.map((id,j)=>{
  const row=Math.floor(j/cols),n=Math.min(cols,ids.length-row*cols);
  return {id,offset:new V((j%cols-(n-1)*.5)*1.16,Math.random()*.15,(row-(rows-1)*.5)*1.16).applyAxisAngle(up,angle),
   r:new Q().random(),speed:new V().randomDirection()}
 })
}
function moveDie(e,d){
 const die=layout.dice[d.id];
 const site=surface(e,null,null,.55);
 d.ok=false;
 if(site){
  const anchor=pose(site),n=up.clone().applyQuaternion(anchor.q),p=anchor.p;
  // A cube's support distance depends on its current orientation, even on a flat mat.
  const axis=n.clone().applyQuaternion(d.q.clone().invert());
  const h=rounding+(dieSize/2-rounding)*(Math.abs(axis.x)+Math.abs(axis.y)+Math.abs(axis.z));
  if(site.type==='mat'){
   const aim=rc.ray.intersectPlane(new T.Plane(up,-h),new V());
   if(aim){p.x=aim.x;p.z=aim.z}
   p.y=0
  }
  p.addScaledVector(n,h+.002);
  const hits=(shape,pos,q)=>(d.shape.contactShape(p,d.q,shape,pos,q,0)?.distance??0)<-.004;
  d.ok=Math.max(Math.abs(p.x),Math.abs(p.z))<boardHalf()-.4&&!scenery().some(s=>!(s.ground&&s.p.y<0)&&s.p.distanceTo(p)<s.size+.72&&hits(s.shape,s.p,s.q))
    &&!layout.dice.some((other,i)=>i!==d.id&&hits(d.shape,new V().fromArray(other.p),new Q().fromArray(other.q)))
    &&!layout.figures.some(f=>{
     const a=assets.get(f.asset);if(!a)return false;
     const t=transform(f);return shapes(a).some(part=>hits(part.shape,t.p,t.q))
    });
  die.p=p.addScaledVector(up,.16).toArray();
  d.drop=p.addScaledVector(up,-.16).toArray();
  diceView();redraw()
 }
 canvas.style.cursor=d.ok?'grabbing':'not-allowed';
 hint.textContent=d.ok?'Release to place   ·   Esc to cancel':'Move to a clear spot   ·   Esc to cancel'
}
function swingDice(e){
 if(drag.place){moveDie(e,drag);return}
 const d=drag,t=e.timeStamp;
 const floor=ray(e);
 const height=Math.min(focus.y+2.45,camera.position.y-.8);
 let centre=rc.ray.intersectPlane(new T.Plane(up,-height),new V())||floor||focus.clone();
 if(!Number.isFinite(centre.x)||centre.distanceTo(focus)>55)centre=focus.clone();
 const extent=d.parts.length===1 ? .74 : 2.99;
 centre.x=limit(centre.x,boardHalf()-extent);centre.z=limit(centre.z,boardHalf()-extent);centre.y=Math.max(2.15,centre.y);
 positionCluster(d,centre,t,extent);
 d.samples.push({t,x:e.clientX,y:e.clientY});
 while(d.samples.length>2&&d.samples[1].t<t-98)d.samples.shift();
 diceView();redraw()
}
function positionCluster(d,centre,t,extent){
 // Lift over solid obstacles instead of releasing inside a deck or miniature.
 let y=centre.y;
 const near=scenery().filter(s=>!s.ground&&Math.hypot(s.p.x-centre.x,s.p.z-centre.z)<extent+s.size);
 for(const part of d.parts){
  const p=centre.clone().add(part.offset);
  for(const f of layout.figures){
   const a=assets.get(f.asset);if(!a)continue;
   const w=transform(f).p;
   if(Math.hypot(w.x-p.x,w.z-p.z)<a.r+.75)y=Math.max(y,w.y+a.h+.78)
  }
  if(d.one)for(const [i,die] of layout.dice.entries())if(!d.parts.some(p=>p.id===i)&&Math.hypot(die.p[0]-p.x,die.p[2]-p.z)<1.43)y=Math.max(y,die.p[1]+1.43)
 }
 const unit=new Q();
 for(let k=0;k<24;k++){
  const blocked=d.parts.some(part=>{
   const p=centre.clone().add(part.offset);p.y=y+part.offset.y;
   return near.some(s=>s.p.distanceTo(p)<s.size+.72&&d.object.intersectsShape(p,unit,s.shape,s.p,s.q))
  });
  if(!blocked)break;
  y+=.32
 }
 centre.y=y;
 for(const part of d.parts){
  const die=layout.dice[part.id];die.p=centre.clone().add(part.offset).toArray();
  die.q=part.r.clone().multiply(new Q().setFromAxisAngle(part.speed,(t-d.start)*.005)).toArray()
 }
}
function releaseDice(d,e){
 canvas.style.cursor='grab';
 if(e?.type!=='pointerup'){
  const prior=JSON.parse(d.before);layout.dice=prior.dice||[];layout.trays=prior.trays;sync();return
 }
 if(d.place){
  if(Math.hypot(e.clientX-d.x,e.clientY-d.y)>3)moveDie(e,d);else d.ok=false;
  if(d.ok){
   remember(d.before);layout.dice[d.id].p=d.drop;clack(4.5,new V().fromArray(d.drop));storeMap()
  }else layout.dice=JSON.parse(d.before).dice;
  canvas.style.cursor='grab';sync();return
 }
 const t=e.timeStamp,last=d.samples.at(-1),a=d.samples[0];
 const elapsed=Math.max(16,t-a.t);
 const factor=T.MathUtils.clamp(1-(t-last.t-32)/90,0,1);
 const scale=2*Math.max(21/canvas.clientHeight,28/canvas.clientWidth)*lensScale(camera)/zoom;
 const v=new V(e.clientX-a.x,0,(e.clientY-a.y)/Math.max(.55,Math.sin(tilt)))
  .applyAxisAngle(up,theta).multiplyScalar(1000*scale*factor/elapsed);
 // Compress the fastest flicks while keeping the release direction.
 const speed=39*Math.tanh(v.length()/52);
 if(speed)v.setLength(speed);
 launchCluster(d,v)
}
function launchCluster(d,v){
 const speed=v.length(),launch=new Map();
 for(const part of d.parts){
  const velocity=v.clone().applyAxisAngle(up,(Math.random()-.5)*.25).multiplyScalar(.85+Math.random()*.28);
  velocity.x+=part.offset.x*1.2+(Math.random()-.5)*3;
  velocity.z+=part.offset.z*1.2+(Math.random()-.5)*3;
  velocity.y=2+Math.random()*3+speed*.18;
  const spin=new V().randomDirection().multiplyScalar(14+18*Math.random());
  spin.addScaledVector(up.clone().cross(v),.69);
  launch.set(part.id,{v:velocity,w:spin})
 }
 remember(d.before);simulate(null,launch);sync()
}

// Each stand keeps its own next throw. Dice on the board only change at release.
let activeTray=0;
function trayCounts(){
 if(!Array.isArray(layout.trays)||layout.trays.length!==2||!layout.trays.every(n=>Number.isInteger(n)&&n>=1&&n<=12))layout.trays=[3,3];
 return layout.trays
}
function syncTrays(){
 const counts=trayCounts();
 handful=counts[activeTray];
 $('trayName').textContent=activeTray?'Crew dice':'Guard dice';
 for(const s of stands){
  const n=counts[s.team.side];
  if(s.trayDice.length!==n)s.fillTray(n);
  for(const b of s.buttons)b.top.material.color.setScalar((n===1&&b.action===-1)||(n===12&&b.action===1) ? .38 : 1)
 }
}
function pressKey(s,action){
 const b=s.buttons.find(v=>v.action===action);
 b.top.position.y=.075;b.key.position.y=-.02;redraw();
 clearTimeout(b.reset);
 b.reset=setTimeout(()=>{b.top.position.y=.15;b.key.position.y=.055;redraw()},115)
}
function adjustTray(side,delta){
 if(drag||!layout)return;
 activeTray=side;
 const counts=trayCounts();
 counts[side]=T.MathUtils.clamp(counts[side]+delta,1,12);
 syncDice();redraw();storeMap()
}
function throwTray(side){
 if(drag||!layout)return;
 activeTray=side;settleNow();armSound();setTool('dice');
 const before=JSON.stringify(layout),sign=side?-1:1;
 layout.dice=Array.from({length:handful},()=>({p:[0,0,0],q:[0,0,0,1]}));
 const parts=diceCluster(layout.dice.map((_,i)=>i),side?pi:0);
 const d={parts,before,object:new R.Ball(.704),start:0};
 positionCluster(d,new V(sign*12.6,2.7,sign*(boardHalf()-3.2)),0,3);
 launchCluster(d,new V(-sign*(13+Math.random()*4),0,-sign*(12+Math.random()*4)))
}

function takeDie(s,e){
 activeTray=s.team.side;
 setTool('dice');canvas.setPointerCapture(e.pointerId);
 drag={action:'tray',x:e.clientX,y:e.clientY};
 canvas.style.cursor='grabbing';
 hint.textContent='Drag to throw one die   ·   Wheel changes handful'
}
function startTrayThrow(e){
 settleNow();armSound();
 const before=JSON.stringify(layout);
 layout.dice=[{p:[0,0,0],q:[0,0,0,1]}];
 drag={action:'throw',before,parts:diceCluster([0],theta),samples:[],start:e.timeStamp,one:false,object:new R.Ball(.704)};
 swingDice(e);sync()
}
function wheelDice(e){
 if(!e.deltaY)return;
 if(drag.action==='tray')startTrayThrow(e);
 const d=drag;
 const n=d.place?1:d.parts.length;
 const next=T.MathUtils.clamp(n+(e.deltaY<0?1:-1),1,12-layout.dice.length+n);
 if(next===n){
  hint.textContent=n+' in hand   ·   '+(n===1&&e.deltaY>0?'Minimum one die':'12 dice maximum on the table');
  return
 }
 // The original die retains its index. Only extras appended to this hand
 // can be removed, so previously set-aside results stay on the board.
 const ids=d.place?[d.id]:d.parts.map(p=>p.id);
 if(next>n)ids.push(layout.dice.push({p:[0,0,0],q:[0,0,0,1]})-1);
 else{ids.pop();layout.dice.pop()}
 d.place=false;d.parts=diceCluster(ids,theta);d.one=!!d.one||d.id!==undefined;
 d.samples??=[];d.start=e.timeStamp;d.object??=new R.Ball(.704);
 trayCounts()[activeTray]=next;
 swingDice(e);sync();
 hint.textContent=next+' in hand   ·   Wheel to adjust   ·   Release to throw'
}
