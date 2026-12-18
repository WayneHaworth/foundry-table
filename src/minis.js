
import {dressBase} from './basing.js';
// A single indexed mesh and embedded maps, as written by the workbench.
const assets=new Map(),pawns=new Map(),up=new V(0,1,0),inch=1000/25.4;
let deploying=null,loading=0,incoming=null;

const specialists=new Map(JSON.parse($('squadData').textContent).map(record=>[record.id,record]));
$('squadData').textContent='';
for(const record of specialists.values())$('place'+record.name.replaceAll(' ','')).onclick=()=>deploy(record);
// The offline edition embeds the same gzip bytes that Pages serves separately.
const loads=new Map();
function specialist(id){
 if(assets.has(id))return Promise.resolve(assets.get(id));
 if(!loads.has(id))loads.set(id,loadFigure(specialists.get(id)).finally(()=>loads.delete(id)));
 return loads.get(id)
}
async function loadFigure(record){
 let file;
 if(record.src){
  const res=await fetch(record.src);
  if(!res.ok)throw Error('Missing '+record.name);
  file=await res.blob()
 }else{
  const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(record.packed):Uint8Array.from(atob(record.packed),c=>c.charCodeAt(0));
  file=new Blob([bytes])
 }
 const header=new Uint8Array(await file.slice(0,2).arrayBuffer());
 if(header[0]===31&&header[1]===139)file=await new Response(file.stream().pipeThrough(new DecompressionStream('gzip'))).blob();
 if(await caseId(file)!==record.id)throw Error('Incomplete '+record.name);
 return prepare(file,record.name,record.id)
}
const squadIds=new Map([...specialists.values()].map(r=>[r.name,r.id]));
const loadPatrol=()=>Promise.all([...specialists.keys()].map(specialist));
// Centre spacing is in inches. Leave gaps for the muzzles of both long rifles.
function formation(first,cx=0,cz=14.15){
 return [
  ['Sergeant',0,.58,.13],['Rifleman',1.68,.76,.32],['Rifleman Kneeling',-1.68,.83,.14],
  ['Drum Gunner',-2.52,-.76,.15],['Rifleman Aiming',-.84,-.9,.33],
  ['Lookout',.84,-.85,.26],['Grenadier',2.52,-.72,-.15]
 ].map(([name,x,z,a],i)=>({id:first+i,kind:'mini',site:{type:'mat',x:cx+x,z:cz+z},a,asset:squadIds.get(name)}))
}
function crewFormation(first,cx=0,cz=-14.15){
 return [
  ['Foreman',0,-.77,-.08],['Kiln',2.04,-.82,-.24],['Hook Runner',-2,-.79,.19],
  ['Stack Jumper I',-.98,.94,.23],['Stack Jumper II',1.02,.96,-.28]
 ].map(([name,x,z,a],i)=>({id:first+i,kind:'mini',site:{type:'mat',x:cx+x,z:cz+z},a:pi+a,asset:squadIds.get(name)}))
}
function bothForces(first,front=14.15){
 const guard=formation(first,0,front);
 return guard.concat(crewFormation(first+guard.length))
}
$('regroup').onclick=()=>regroup(false);
$('regroupCrew').onclick=()=>regroup(true);
$('returnSquads').onclick=()=>{
 if(drag)return;
 // Match Regroup's one copy per stand slot and keep all imported figures.
 const slots=new Set(specialists.keys());
 const remaining=layout.figures.filter(o=>!slots.delete(o.asset));
 if(remaining.length===layout.figures.length)return;
 remember();layout.figures=remaining;setTool();storeMap();fillStands()
};
async function regroup(crew){
 if(drag)return;
 setTool();const token=loading;
 const assemble=crew?crewFormation:formation;
 hint.textContent=crew?'Gathering the Cinderjaw Crew…':'Gathering the Tithe Guard…';
 try{
  const wanted=new Set(assemble(0).map(o=>o.asset));
  await Promise.all([...wanted].map(specialist));if(token!==loading||drag)return;
  const others=layout.figures.filter(o=>!wanted.delete(o.asset));
  if(others.length+assemble(0).length>350){hint.textContent='No room for more figures.';return}
  let group;
  for(const cz of [boardHalf()-3.85,14.15,11,8,5,2,-1,-4,-7,-10,-13,-15]){
   for(const cx of [0,-4,4,-8,8,-12,12]){
    const row=assemble(serial,cx,crew?-cz:cz);
    if(row.every(o=>roomFor(o,false,others)&&!layout.dice.some(d=>Math.hypot(o.site.x-d.p[0],o.site.z-d.p[2])<1.2))){
     group=row;break
    }
   }
   if(group)break
  }
  if(!group){hint.textContent='Clear a little more space on the mat to regroup.';return}
  remember();serial+=group.length;
  for(const o of group)o.wounds=layout.figures.find(f=>f.asset===o.asset)?.wounds??0;
  layout.figures=[...others,...group];sync();storeMap()
 }catch(err){console.error(err);hint.textContent='Could not load the squad. Check your connection and retry.'}
};
async function prepare(blob,label,id){
 if(!blob||blob.size>250000000)throw Error('Missing or oversized miniature');
 id=id||await caseId(blob);
 if(assets.has(id))return assets.get(id);
 const buf=await blob.arrayBuffer(),header=new DataView(buf),n=header.getUint32(12,true),offset=28+n;
 if(header.getUint32(0,true)!==0x46546c67||header.getUint32(4,true)!==2||n>500000)throw Error('Invalid GLB');
 const d=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,n))),modelName=d.nodes[0].name;
 if(!['Warden','Vesper','Toll','Cinder','Marshal','Gunner','Lock Sergeant','Lock Rifleman','Lock Rifleman Aiming','Lock Rifleman Kneeling','Lock Lookout','Lock Grenadier','Lock Drum Gunner','Cinderjaw Foreman','Cinderjaw Kiln','Cinderjaw Hookrunner','Cinderjaw JumperI','Cinderjaw JumperII'].includes(modelName)||d.meshes.length!==1)throw Error('Not a Foundry miniature');
 function bytes(i){
  const v=d.bufferViews[i],start=offset+(v.byteOffset??0);
  if(!Number.isSafeInteger(start)||start<offset||!Number.isSafeInteger(v.byteLength)||v.byteLength<1||start+v.byteLength>buf.byteLength)throw Error();
  return [start,v.byteLength]
 }
 const geom=new T.BufferGeometry();
 for(const [i,key,w] of [[0,'position',3],[1,'normal',3],[2,'uv',2],[3,'index',1]]){
  const a=d.accessors[i], [start,length]=bytes(a.bufferView);
  if(a.count*w*4!==length||a.componentType!==(i===3?5125:5126))throw Error();
  const C=i===3?Uint32Array:Float32Array,attr=new T.BufferAttribute(new C(buf,start,a.count*w),w);
  if(i===3)geom.setIndex(attr);else geom.setAttribute(key,attr)
 }
 geom.computeBoundingBox();
 const box=geom.boundingBox,h=(box.max.y-box.min.y)*inch;
 if(!(h>.05&&h<6))throw Error();
 geom.translate(0,-box.min.y,0);
 let r=.15;
 const pos=geom.attributes.position;
 for(let i=0;i<pos.count;i++)if(pos.getY(i)*inch<.09)r=Math.max(r,Math.hypot(pos.getX(i),pos.getZ(i))*inch);
 async function texture(i){
  const img=d.images[i];if(!img)return null;
  const [start,length]=bytes(img.bufferView);
  const size=/^(Lock|Cinderjaw) /.test(modelName)?[1024,modelName==='Lock Sergeant'?4096:2048,modelName==='Lock Sergeant'?2048:1024][i]:['Marshal','Gunner'].includes(modelName)?256:2048;
  const bitmap=await createImageBitmap(blob.slice(start,start+length,img.mimeType==='image/jpeg'?'image/jpeg':'image/png'),{resizeWidth:size,resizeHeight:size,resizeQuality:'high',colorSpaceConversion:'none',premultiplyAlpha:'none'});
  const t=new T.Texture(bitmap);t.flipY=false;t.anisotropy=4;
  if(i===1)t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;return t
 }
 const aoMap=await texture(0),map=await texture(1),orm=await texture(2);
 const mat=new T.MeshStandardMaterial({color:map?0xffffff:0xbfb8ad,map,aoMap,aoMapIntensity:.84,metalnessMap:orm,roughnessMap:orm,metalness:orm?1:0,roughness:orm?1:.6});
 mat.userData.miniature=true;
 const asset={id,name:(label||modelName).slice(0,60),geom,mat,blob,h,r};
 if(specialists.has(id))dressBase(asset,specialists.get(id).name);
 assets.set(id,asset);return asset
}
function validateFigures(data,ids){
 data.figures??=[];
 if(!Array.isArray(data.figures)||data.figures.length>350)throw Error();
 for(const o of data.figures){
  const s=o.site;
  if(o.wounds!==undefined&&(!Number.isInteger(o.wounds)||o.wounds<0||o.wounds>9))throw Error();
  if(o.rest){
   const {q,d}=o.rest;
   if(!Array.isArray(q)||q.length!==4||!Array.isArray(d)||d.length!==3||![...d,...q].every(Number.isFinite)||Math.abs(Math.hypot(...q)-1)>.001||Math.hypot(...d)>36)throw Error()
  }
  if(o.kind!=='mini'||!Number.isSafeInteger(o.id)||ids.has(o.id)||typeof o.asset!=='string'||!/^[0-9a-f]{64}$/.test(o.asset)||!Number.isFinite(o.a))throw Error();
  if(s.type==='bridge'){
   if(!data.links.some(l=>l.id===s.id)||!Number.isFinite(s.t)||s.t<0||s.t>1||!Number.isFinite(s.side)||Math.abs(s.side)>1.15)throw Error()
  }else{
   if(![s.x,s.z].every(Number.isFinite)||Math.max(Math.abs(s.x),Math.abs(s.z))>boardHalf(data))throw Error();
   if(s.type==='pad'){if(!data.links.some(l=>l.id===s.id)||!['p','q'].includes(s.end))throw Error()}
   else if(s.type==='deck'){if(!validLevel(data.pieces.find(p=>p.id===s.id),s.floor))throw Error()}
   else if(s.type!=='mat')throw Error()
  }
  ids.add(o.id)
 }
}
const limit=(x,r)=>Math.min(r,Math.max(-r,x)),ground=p=>({type:'mat',x:clamp(p.x),z:clamp(p.z)});
function spanAxes(l){
 const a=end(l.p),b=end(l.q),v=b.clone().sub(a),len=v.length(),dir=v.clone().normalize();
 const across=new V(-dir.z,0,dir.x).normalize();
 if(across.lengthSq()<.01||len<.28)return null;
 const normal=across.clone().cross(dir).normalize();
 return {a,b,dir,across,len,normal}
}
function pose(site){
 const s=site,q=new T.Quaternion();let p;
 if(s.type==='mat')p=new V(s.x,.009,s.z);
 if(s.type==='deck'){
  const d=byId(s.id);q.setFromAxisAngle(up,d.a);
  p=new V(s.x,floorHeight(d,s.floor)+.029,s.z).applyQuaternion(q).add(new V(d.x,0,d.z))
 }
 if(s.type==='pad'||s.type==='bridge'){
  const l=layout.links.find(l=>l.id===s.id);
  if(s.type==='pad'){
   const a=l[s.end];q.setFromAxisAngle(up,byId(a.id).a);p=end(a).add(new V(s.x,.087,s.z).applyQuaternion(q))
  }else{
   const ax=spanAxes(l);
   if(ax){const {a,b,dir,across,normal}=ax;
    p=a.clone().lerp(b,s.t).addScaledVector(across,s.side);
    q.setFromRotationMatrix(new T.Matrix4().makeBasis(dir,normal,across))
   }else p=end(l.p).addScaledVector(up,.087)
  }
 }
 return {p,q}
}
function surface(e,asset,at,radius){
 const cast=at?new T.Ray(new V(at.x,at.y+.14,at.z),new V(0,-1,0)):rc.ray;
 const f=at?cast.intersectPlane(plane,new V()):ray(e),r=radius??assets.get(asset).r,hits=[];
 if(f&&Math.max(Math.abs(f.x),Math.abs(f.z))<=boardHalf())hits.push([f,ground(f)]);
 if(!e?.altKey){
  const hit=(n,p)=>cast.intersectPlane(new T.Plane().setFromNormalAndCoplanarPoint(n,p),new V());
  for(const o of layout.pieces){
   if(!isDeck(o))continue;
   for(let floor=floorCount(o);floor>=1;floor--){
    const a=new V(o.x,floorHeight(o,floor)+.029,o.z),p=hit(up,a);if(!p)continue;
    const t=p.clone().sub(a).applyAxisAngle(up,-o.a);
    if(Math.abs(t.x)<=3&&Math.abs(t.z)<=2.5)hits.push([p,{type:'deck',id:o.id,floor,x:limit(t.x,3-r),z:limit(t.z,2.5-r)}])
   }
  }
  for(const l of layout.links){
   for(const k of ['p','q']){
    const a=end(l[k]).addScaledVector(up,.087),p=hit(up,a);if(!p)continue;
    const t=p.clone().sub(a).applyAxisAngle(up,-byId(l[k].id).a);
    if(t.length()<=1.25){t.clampLength(0,Math.max(0,1.25-r));hits.push([p,{type:'pad',id:l.id,end:k,x:t.x,z:t.z}])}
   }
   const ax=spanAxes(l);if(!ax)continue;
   const {a,dir,across,len,normal}=ax,p=hit(normal,a);if(!p)continue;
   const u=p.clone().sub(a),t=u.dot(dir)/len,side=u.dot(across);
   if(t>=0&&t<=1&&Math.abs(side)<=1.15)hits.push([p,{type:'bridge',id:l.id,t,side:limit(side,Math.max(0,1.07-r))}])
  }
 }
 hits.sort((a,b)=>b[0].y-a[0].y);
 const s=hits[0]?.[1];
 // A base on a deck must clear the raised steel rim of each landing.
 if(s?.type==='deck'){
  for(const l of layout.links)for(const pad of [l.p,l.q]){
   if(pad.id!==s.id||(pad.floor??1)!==(s.floor??1))continue;
   const dx=s.x-pad.x,dz=s.z-pad.z,d=Math.hypot(dx,dz);
   if(d>=r+1.29)continue;
   const push=(r+1.29)/Math.max(d,.001);
   s.x=limit(pad.x+dx*push,3-r);s.z=limit(pad.z+dz*push,2.5-r);
   const gap=Math.hypot(s.x-pad.x,s.z-pad.z);
   if(gap<r+1.29){
    if(Math.abs(pad.x)>2.99)s.x=pad.x-Math.sign(pad.x)*Math.sqrt(Math.max(0,(1.29+r)**2-(s.z-pad.z)**2));
    else s.z=pad.z-Math.sign(pad.z)*Math.sqrt(Math.max(0,(1.29+r)**2-(s.x-pad.x)**2))
   }
  }
 }
 return s
}
const ringMat=new T.MeshBasicMaterial({color:0xffc466,transparent:true,opacity:.96,depthWrite:false,side:T.DoubleSide});
const ringGeom=new T.RingGeometry(1,1.09,64).rotateX(-pi/2),bodyGeom=new T.CylinderGeometry(.82,1,1,16).translate(0,.5,0),footGeom=new T.PlaneGeometry(1,1).rotateX(-pi/2);
const proxyMat=new T.MeshBasicMaterial({visible:false});
function createPawn(asset){
 const g=new T.Group(),mini=new T.Mesh(asset.geom,asset.mat),proxy=new T.Mesh(bodyGeom,proxyMat),ring=new T.Mesh(ringGeom,ringMat),shade=new T.Mesh(footGeom,aoMat);
 mini.scale.setScalar(inch);mini.castShadow=mini.receiveShadow=true;
 if(asset.debris)mini.add(asset.debris.clone());
 proxy.scale.set(asset.r,asset.h,asset.r);ring.scale.setScalar(asset.r+.06);ring.position.y=.024;
 shade.scale.setScalar(asset.r*3.5);shade.position.y=.008;
 g.add(mini,proxy,ring,shade);scene.add(g);
 return {g,mini,proxy,ring,asset}
}
function syncPawns(){
 const wanted=new Set();
 for(const o of [...layout.figures,deploying]){
  if(!o?.site||!assets.has(o.asset))continue;
  wanted.add(o.id);let obj=pawns.get(o.id);
  if(!obj||obj.asset.id!==o.asset){
   if(obj)scene.remove(obj.g);
   pawns.set(o.id,obj=createPawn(assets.get(o.asset)))
  }
  const {p,q}=transform(o),{g,mini,proxy,ring}=obj;
  proxy.userData.entry=mini.userData.entry=o;
  g.position.copy(p);g.quaternion.copy(q);
  obj.g.children[3].visible=!o.rest||(!tipped(o)&&Math.abs(o.rest.d[1])<.05);
  ring.material=blocked?badRing:ringMat;
  ring.visible=o===selected||o===deploying;
  mini.position.y=o===deploying?.18:o===selected&&drag?.action==='carry'&&drag.moved?drag.lift:0;
  syncChips(obj,o);g.updateMatrixWorld(true)
 }
 for(const [id,obj] of pawns)if(!wanted.has(id)){scene.remove(obj.g);pawns.delete(id)}
}
const miniSites={mat:'Mat',bridge:'Bridge',pad:'Landing',deck:'Platform'};
function describe(o){
 return (tipped(o)?'Fallen  ·  ':'')+(o.site.type==='deck'?types[byId(o.site.id).kind][0]+' · Floor '+(o.site.floor??1):miniSites[o.site.type])+'  ·  '+pose(o.site).p.y.toFixed(2)+' in'
}
function yaw(site){const v=new V(0,0,1).applyQuaternion(pose(site).q);return Math.atan2(v.x,v.z)}
function relocate(o,site){
 delete o.rest;
 if(o.site)o.a+=yaw(o.site)-yaw(site);
 else o.a-=yaw(site);
 o.site=site
}
function place(site){
 if(!site)return;
 const o=deploying;relocate(o,site);
 if(!roomFor(o)){blocked=true;syncPawns();redraw();hint.textContent='That spot is occupied. Click a clear spot to place the figure.';return}
 remember();o.id=serial++;layout.figures.push(o);
 setTool();selected=o;sync();storeMap()
}
function duplicate(o){
 const s={...o.site},dist=assets.get(o.asset).r*2+.14;
 if(s.type==='bridge'){
  const step=dist/(spanAxes(layout.links.find(l=>l.id===s.id))?.len||dist);
  s.t=T.MathUtils.clamp(s.t+(s.t>.5?-step:step),0,1)
 }else if(s.type==='pad'){
  const a=layout.links.find(l=>l.id===s.id)[s.end];
  s.type='deck';s.id=a.id;s.floor=a.floor??1;s.x=a.x;s.z=a.z;
  if(Math.abs(a.x)>2.99)s.x-=Math.sign(a.x)*2.1;else s.z-=Math.sign(a.z)*2.1;
  delete s.end
 }
 else s.x=clamp(s.x+(s.x>0?-dist:dist));
 const copy={...o,id:serial,site:s};delete copy.rest;delete copy.wounds;
 const candidates=[s];
 if(s.type==='mat'||s.type==='deck'){
  for(let i=0;i<12;i++){
   const x=o.site.x+dist*Math.cos(i*pi/6),z=o.site.z+dist*Math.sin(i*pi/6);
   if(s.type==='deck'&&(Math.abs(x)>3-dist/2||Math.abs(z)>2.5-dist/2))continue;
   candidates.push({...s,x,z})
  }
 }else if(s.type==='bridge')candidates.push({...s,t:2*o.site.t-s.t});
 const free=candidates.find(site=>{
  if(site.type==='bridge'&&(site.t<0||site.t>1))return false;
  if(site.type==='deck'&&(Math.abs(site.x)>3-dist/2||Math.abs(site.z)>2.5-dist/2))return false;
  copy.site=site;return roomFor(copy)
 });
 if(!free){deploying={...copy,id:-1,site:null};selected=null;sync();return}
 remember();serial++;selected=copy;layout.figures.push(selected);sync();storeMap()
}
function focusPawn(){
 if(selected?.kind!=='mini')return;
 const a=assets.get(selected.asset);const {p,q}=transform(selected);focus.copy(p).addScaledVector(up.clone().applyQuaternion(q),a.h*.48);
 zoom=7.8;tilt=.39;frame()
}
$('focus').onclick=focusPawn;
canvas.ondblclick=e=>{if(e.button===0&&!e.ctrlKey){if(lights.lens?.active)chooseFocus(e,true);else toggleSquadLinks()}};
function hideCase(){
 $('casePanel').hidden=true;$('minis').classList.remove('on');$('minis').setAttribute('aria-expanded','false')
}
$('caseClose').onclick=hideCase;
$('minis').onclick=async()=>{
 if(!$('casePanel').hidden)return hideCase();
 setTool();$('casePanel').hidden=false;$('minis').classList.add('on');$('minis').setAttribute('aria-expanded','true');
 $('returnSquads').disabled=!layout.figures.some(o=>specialists.has(o.asset));
 const roster=$('roster');roster.replaceChildren();$('caseMsg').textContent='Opening…';
 let list=[];
 try{list=(await caseList()).filter(l=>!specialists.has(l.id));$('caseMsg').textContent=''}
 catch{$('caseMsg').textContent='You can still place either squad or import a saved model here.'}
 for(const a of assets.values())if(!specialists.has(a.id)&&!list.some(l=>l.id===a.id))list.push(a);
 if(list.length)$('caseMsg').textContent='Choose a model, then click the board.';
 for(const a of list.sort((a,b)=>b.date-a.date)){
  const btn=document.createElement('button'),meta=document.createElement('small');
  btn.textContent=a.name;
  meta.textContent=a.date?new Date(a.date).toLocaleString():'This session';
  btn.append(meta);btn.onclick=()=>deploy(a);roster.append(btn)
 }
};
async function persist(a){
 if(specialists.has(a.id))return true;
 try{await casePut(a.id,a.name,a.blob);return true}catch{return false}
}
async function deploy(record,drop,facing=0){
 setTool();const token=loading;const job=incoming={drop};sync();
 try{
  const a=specialists.has(record.id)?await specialist(record.id):assets.get(record.id)||await prepare(record.blob||await caseRead(record.id),record.name,record.id);
  if(record.blob)a.temporary=!(await persist(a));
  if(token!==loading)return;
  incoming=null;deploying={kind:'mini',id:-1,asset:a.id,a:facing};
  const s=job.drop&&surface(job.drop,a.id);
  if(s)place(s);else{
   sync();
   if(job.pointer)updatePreview(job.pointer);
   if(job.drop)hint.textContent='Click inside the board to place '+a.name+'   ·   Esc cancels'
  }
 }catch(err){
  if(token!==loading)return;
  incoming=null;sync();
  hint.textContent=specialists.has(record.id)?'Could not load '+record.name+'. Check your connection and try again.':'Choose a GLB saved in Foundry.'
 }
}
function fileMini(blob,e){return deploy({name:blob.name.replace(/\.glb$/i,''),blob},e)}
$('import').onclick=()=>$('glb').click();
$('glb').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)fileMini(f)};
window.ondragover=e=>e.preventDefault();
window.ondrop=e=>{e.preventDefault();const f=e.dataTransfer.files[0];if(f)openFile(f,e)};
const unique=data=>[...new Set(data.figures.map(o=>o.asset))];
// Migrate only retired stock IDs in browser layouts. Portable saves and
// individually painted GLBs still supply their own geometry and textures.
const factoryUpdates=new Map([
 ['9bee315a38a4dae0b5309550e249e8adaefdc287cdabd4917aefeba8bf9b782f','Foreman'],
 ['d99e807cf08cb846cedbea5e9859a14ff6125ac7374290fdc29c60309cfd27b5','Hook Runner'],
 ['1d0bea3f208fbfd2b085ad562a00f690f38c95d9c31ac968d0cb2c98da1b8f3d','Kiln'],
 ['913249af15124914212c0de68f82dc76245373da364d3794e9150bf6d7d0d79a','Stack Jumper I'],
 ['66d87d4935fc7b5ec2ac9d332a3d074748152b3353207b1f66df09656c39151e','Stack Jumper II'],
 ['985b20e25f70797924dc9523dded10beedb46cd1cf1e439037ee9604280eb8e7','Rifleman'],
 ['ae04bc122d61b133e4d0caf3fbd691d57e06a6bfa6c48baed2e4c988683055f2','Rifleman'],
 ['de1e563031b6d0a1d98c23e491950c7a268c59574a2726cd32b30ee8a984114c','Sergeant'],
 ['37f3d4422b8d259de4ba05513c011c3d3eb45a5afd8bc19086ff12e514a65acc','Sergeant'],
 ['f24c8cba28be9bc548a8c2eab78cc90015507e066f640a5d3038cfb2ebf847f5','Drum Gunner'],
 ['b196dfe82c96835dfbc8ad68b7b13f6427b11035fcfd8ef8025e880303f433a3','Drum Gunner']
]);
async function resumeCase(){
 const table=layout;
 for(const o of table.figures)if(factoryUpdates.has(o.asset))o.asset=squadIds.get(factoryUpdates.get(o.asset));
 fillStands();
 const ids=unique(table);
 if(!ids.length)return;
 let count=0;
 const progress=()=>{if(layout===table&&!drag&&!selected&&!tool&&!deploying&&!incoming)hint.textContent='Loading miniatures · '+count+' / '+ids.length};
 progress();
 const labels=await caseList().catch(()=>[]);
 const results=await Promise.allSettled(ids.map(async id=>{
  if(specialists.has(id))await specialist(id);
  else if(!assets.has(id))await prepare(await caseRead(id),labels.find(l=>l.id===id)?.name,id);
  count++;progress();syncPawns();redraw()
 }));
 if(layout!==table)return;
 resolveCrowding();sync();
 if(results.some(r=>r.status==='rejected'))hint.textContent='Some models could not load. Try Miniatures → Regroup Guard or Regroup Crew or open your saved table.'
}
// Array of original GLBs after one small JSON header. Duplicates share one payload.
const magic=0x31544246;
$('save').onclick=()=>{
 if(drag)return;
 settleNow();const a=document.createElement('a'),items=unique(layout).map(id=>assets.get(id));
 if(items.some(x=>!x)){hint.textContent='Waiting for miniatures. Try saving again after loading.';return}
 let blob;
 if(items.length){
  const files=items.map(({id,name,blob})=>({id,name,size:blob.size}));
  const bytes=new TextEncoder().encode(JSON.stringify({layout,files}));
  blob=new Blob([new Uint32Array([magic,bytes.length]),bytes,...items.map(a=>a.blob)]);
  a.download='Sluice Works.foundry'
 }else{blob=new Blob([JSON.stringify(layout)],{type:'application/json'});a.download='Sluice Works.json'}
 a.href=URL.createObjectURL(blob);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
};
$('load').onclick=()=>$('file').click();
$('file').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)openFile(f)};
async function openFile(file,e){
 if(/\.glb$/i.test(file.name))return fileMini(file,e);
 setTool();const token=loading;hint.textContent='Opening table…';
 try{
  const h=new DataView(await file.slice(0,8).arrayBuffer());
  let data;
  if(h.getUint32(0,true)===magic){
   let off=8+h.getUint32(4,true);if(off>2000000)throw Error();
   const pack=JSON.parse(await file.slice(8,off).text());data=pack.layout;
   restore(data,true);
   const pending=new Set(unique(data));
   for(const f of pack.files){
    if(!pending.delete(f.id)||!Number.isSafeInteger(f.size)||f.size<=0||f.size>250000000||off+f.size>file.size)throw Error();
    const blob=file.slice(off,off+f.size);off+=f.size;
    if(await caseId(blob)!==f.id)throw Error();
    const a=await prepare(blob,f.name,f.id);
    a.temporary=!(await persist(a))
   }
   if(pending.size||off!==file.size)throw Error()
  }else{
   if(file.size>2000000)throw Error();
   data=JSON.parse(await file.text());restore(data,true);
   if(data.figures.length)throw Error()
  }
  if(token!==loading)return;
  remember();restore(data);setTool();recollect();storeMap();fillStands()
 }catch{hint.textContent='Could not open that file. Choose a saved Foundry table or painted GLB.'}
}

