import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
const pi=Math.PI, V=T.Vector3, up=new V(0,1,0);
const brass=0xc69653, dark=0x342624, steel=0x6c645b, copper=0x965132;
const alloy=new T.MeshStandardMaterial({vertexColors:true,metalness:.73,roughness:.41});
const fire=new T.MeshStandardMaterial({color:0xd34212,emissive:0xff6216,emissiveIntensity:2.25,roughness:.87});
const kit=new Map();
// Oval interlocked links. The far mesh follows the same suspension line
// but represents the subpixel metal with a single low-sided sweep.
function shape(kind,near){
 const key=kind+near;
 if(kit.has(key))return kit.get(key);
 const parts=[];
 function add(g,color,x=0,y=0,z=0){
  if(g.index)g=g.toNonIndexed();
  g.deleteAttribute('uv');g.translate(x,y,z);
  const n=g.attributes.position.count,attr=new Float32Array(n*3),rgb=new T.Color(color);
  for(let j=0;j<n;j++)rgb.toArray(attr,j*3);
  g.setAttribute('color',new T.BufferAttribute(attr,3));parts.push(g)
 }
 function ring(y,r,t,color){
  add(new T.TorusGeometry(r,t,near?6:4,near?24:10).rotateX(pi/2),color,0,y)
 }
 function chain(path,spacing=.124){
  const len=path.getLength(),count=Math.max(3,Math.round(len/spacing));
  if(!near){add(new T.TubeGeometry(path,kind==='swag'?14:2,.027,5,false),steel);return}
  for(let i=0;i<count;i++){
   const f=(i+.5)/count,q=new T.Quaternion().setFromUnitVectors(up,path.getTangentAt(f));
   const link=new T.TorusGeometry(.052,.0155,5,12).scale(.91,len/count/.078,1);
   link.rotateY(.27+(i%2)*pi/2).applyQuaternion(q);
   add(link,i%6===0?brass:steel,...path.getPointAt(f).toArray())
  }
 }
 if(kind==='swag'){
  const curve=new T.QuadraticBezierCurve3(new V(-1.42,0,0),new V(0,-1.49,0),new V(1.42,0,0));
  chain(curve);
  chain(new T.QuadraticBezierCurve3(new V(-1.42,0,0),new V(-.8,-.97,.035),curve.getPoint(.4)),.108);
  chain(new T.LineCurve3(new V(.29,-.71,0),new V(.29,-1.17,0)),.117);
  add(new T.OctahedronGeometry(.087).scale(1,1.85,1),brass,.29,-1.27)
 }else if(kind==='hook'){
  add(new T.BoxGeometry(.24,.296,.124),dark,0,0,-.357);
  add(new T.CylinderGeometry(.057,.057,.388,10).rotateX(pi/2),brass,0,.02,-.191);
  add(new T.TorusGeometry(.091,.026,6,14),brass)
 }else{
  chain(new T.LineCurve3(new V(),new V(0,-.65,0)));
  add(new T.CylinderGeometry(.091,.061,.109,10),brass,0,-.67);
  for(let i=0;i<3;i++){
   const a=i*2*pi/3+.24,x=Math.cos(a)*.293,z=Math.sin(a)*.293;
   chain(new T.LineCurve3(new V(0,-.7,0),new V(x,-1.46,z)),.11);
   add(new T.SphereGeometry(.052,8,6),brass,x,-1.459,z)
  }
  const profile=[[.045,-1.91],[.118,-1.85],[.157,-1.81],[.273,-1.68],[.305,-1.55],[.296,-1.47],[.211,-1.45],[.15,-1.65],[0,-1.73]];
  add(new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),near?24:10),copper);
  ring(-1.49,.303,.034,brass);ring(-1.58,.293,.017,dark);ring(-1.795,.173,.024,brass);
  ring(-1.29,.204,.02,brass);
  for(let i=0;i<(near?12:6);i++){
   const a=i*2*pi/(near?12:6);
   add(new T.BoxGeometry(.036,.265,.038).rotateZ(.43).translate(.237,-1.382,0).rotateY(a),brass);
   if(near){
    add(new T.BoxGeometry(.044,.29,.036).rotateZ(-.47).translate(.249,-1.682,0).rotateY(a),dark);
    add(new T.SphereGeometry(.025,6,4),brass,.304*Math.cos(a),-1.56,.304*Math.sin(a))
   }
  }
  add(new T.CylinderGeometry(.088,.222,.134,12),dark,0,-1.22);
  ring(-1.155,.083,.019,brass);
  add(new T.OctahedronGeometry(.077).scale(1,1.68,1),brass,0,-1.94)
 }
 const geometry=mergeGeometries(parts);for(const g of parts)g.dispose();
 kit.set(key,geometry);return geometry
}
const coal=new T.CylinderGeometry(.175,.249,.21,12);
function solid(parent,geo,material=alloy){
 const m=new T.Mesh(geo,material);m.castShadow=m.receiveShadow=true;parent.add(m);return m
}
function bracket(parent,face,x,y,z){
 const g=new T.Group();g.userData.decor=g.userData.shared=true;
 g.rotation.y=face*pi/2;g.position.set(x,y,z).applyAxisAngle(up,g.rotation.y);parent.add(g);return g
}
export function suspend(parent,part,h,gate=false){
 const {face,kind,phase,offset}=part;
 const origin=bracket(parent,face,offset,h-.245,(gate?.911:face%2?3:2.5)+.414);
 const swag=kind==='swag';
 for(const x of swag?[-1.42,1.42]:[0])solid(origin,shape('hook',false)).position.x=x;
 const pivot=new T.Group();origin.add(pivot);
 const mesh=solid(pivot,shape(kind,false));
 if(!swag)solid(pivot,coal,fire).position.y=-1.39;
 origin.userData.suspended={pivot,phase,kind,mesh,near:false,last:undefined,ax:0,az:0,vx:0,vz:0}
}
const wp=new V();
export function swing(o,air,rootYaw,cam,pixels){
 const b=o.userData.suspended;
 const {pivot,kind,phase,mesh}=b,swag=kind==='swag';
 const depth=cam.isPerspectiveCamera?Math.max(.01,-o.getWorldPosition(wp).applyMatrix4(cam.matrixWorldInverse).z):1;
 const scale=pixels/depth;
 // Hysteresis avoids flicker as the view crosses the link threshold.
 const detailed=scale>(b.near?41:54);
 if(detailed!==b.near){mesh.geometry=shape(kind,detailed);b.near=detailed}
 const t=air.time,dt=Math.min(.15,t-(b.last??t)),yaw=rootYaw+o.rotation.y;
 const c=Math.cos(yaw),s=Math.sin(yaw),wind=air.wake;
 const along=wind.x*c-wind.y*s,front=wind.x*s+wind.y*c;
 const wave=Math.sin(t*(swag?2.5:1.9)+phase)+.31*Math.sin(t*3.14+phase*2);
 const gain=(swag?.19:.109)*(1+.68*wave),cross=.047*wind.length()*Math.sin(t*1.76+phase);
 const tx=-(front*gain+cross),tz=swag?0:along*gain+cross;
 if(b.last===undefined||!wind.lengthSq()||air.paused){b.ax=tx;b.az=tz;b.vx=b.vz=0}
 b.last=t;
 // Heavier censers lag behind the shorter, double-anchored chains.
 const k=swag?23:10,steps=Math.ceil(dt*90);
 for(let j=0;j<steps;j++){
  const d=dt/steps;
  b.vx+=d*(k*(tx-b.ax)-2.65*b.vx);b.ax+=d*b.vx;
  b.vz+=d*(k*(tz-b.az)-2.65*b.vz);b.az+=d*b.vz
 }
 pivot.rotation.set(Math.min(swag?.24:.087,b.ax),0,b.az)
}
