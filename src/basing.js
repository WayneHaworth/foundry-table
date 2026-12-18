import * as T from 'three';

// The gaming export appends nine pairs of 112-vertex rings and two caps.
// Keep the original bevel, contact plane and picking geometry intact.
const segments=112, side=segments*6, cap=(segments-2)*3;
const rim=new T.MeshStandardMaterial({color:0x141315,roughness:.53});
const scatter=new T.MeshStandardMaterial({vertexColors:true,roughness:.86,flatShading:true,side:T.DoubleSide});
rim.userData.miniature=scatter.userData.miniature=true;
const chip=new T.IcosahedronGeometry(1,0),strip=new T.BoxGeometry().toNonIndexed();

// The GLB is in metres. Extend only the straight, tapered wall between
// the bevels. Move the sculpt and scenic insert together, without scaling.
function raiseRim(asset,start){
 const {geom}=asset,{position,normal}=geom.attributes;
 const height=.0035, lift=height-position.getY(start+8*segments);
 const wallBottom=start+2*segments,wallTop=wallBottom+segments;
 const wallHeight=position.getY(wallTop)-position.getY(wallBottom);
 const slope=wallHeight/(wallHeight+lift);
 for(let i=0;i<start;i++)position.setY(i,position.getY(i)+lift);
 for(let i=wallTop;i<position.count;i++)position.setY(i,position.getY(i)+lift);
 const n=new T.Vector3();
 for(let i=wallBottom;i<wallTop+segments;i++){
  n.fromBufferAttribute(normal,i);
  n.y*=slope;n.normalize();
  normal.setXYZ(i,n.x,n.y,n.z)
 }
 asset.debris.position.y=lift;
 geom.computeBoundingBox();
 asset.h=geom.boundingBox.max.y/.0254;
 asset.baseHeight=height/.0254;
 asset.sculptVertices=start
}

export function dressBase(asset,role){
 const {geom,id}=asset,{position:p,uv}=geom.attributes;
 const start=p.count-18*segments, offset=geom.index.count-9*side-2*cap;
 if(offset<0||geom.index.getX(offset)!==start||Math.abs(p.getY(start+16*segments)-.0018)>.00001)return;
 const width=role==="Kiln"?1.25:1;
 // Keep the same groundwork through changes to the Cinderjaw paint.
 const baseSeed={
  'Foreman':0x9bee315a,
  'Hook Runner':0xd99e807c,
  'Kiln':0x1d0bea3f,
  'Stack Jumper I':0x913249af,
  'Stack Jumper II':0x66d87d49,
 };
 let seed=baseSeed[role]??parseInt(id.slice(0,8),16);
 const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
 // Work in millimetres. Bin the soles, knees and any low gear at half-mm intervals.
 const cells=new Set(),feet=[];
 for(let i=0;i<start;i++)if(p.getY(i)<.0031){
  const x=Math.round(p.getX(i)*2000/width),z=Math.round(p.getZ(i)*2000/width),key=x*128+z;
  if(!cells.has(key)){cells.add(key);feet.push([x/2,z/2])}
 }
 const clear=(x,z,r)=>feet.every(([a,b])=>(x-a)**2+(z-b)**2>r*r);
 const size=384,canvas=document.createElement('canvas');
 canvas.width=canvas.height=size;
 const ctx=canvas.getContext('2d'),image=ctx.createImageData(size,size);
 // Soot, patchy powder and sharp grains. The colour field also gives the ash a fine bump.
 const field=n=>{
  const data=Float32Array.from({length:(n+1)**2},()=>rand()-.5);
  return (x,z)=>{
   const u=x*n/size,v=z*n/size,i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,k=j*(n+1)+i;
   return (1-b)*((1-a)*data[k]+a*data[k+1])+b*((1-a)*data[k+n+1]+a*data[k+n+2])
  }
 };
 const clouds=field(6),dust=field(22),grain=field(90);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const k=(y*size+x)*4,c=clouds(x,y),shade=88+c*89+dust(x,y)*47+grain(x,y)*49+(rand()-.5)*68+(rand()>.969?54:0);
  image.data[k]=shade+7-c*9;image.data[k+1]=shade;image.data[k+2]=shade-5+c*10;image.data[k+3]=255
 }
 ctx.putImageData(image,0,0);
 ctx.translate(size/2,size/2);ctx.scale(size/28.4,size/28.4);
 function shadow(x,z,r,opacity){
  const g=ctx.createRadialGradient(x,z,0,x,z,r);
  g.addColorStop(0,'rgba(20,13,10,'+opacity+')');g.addColorStop(1,'rgba(20,13,10,0)');
  ctx.fillStyle=g;ctx.fillRect(x-r,z-r,2*r,2*r)
 }
 for(const [x,z] of feet)shadow(x,z,1.45,.23);

 // Batch all the raised details into a single mesh, shared across copies.
 const positions=[],colours=[],colour=new T.Color();
 function detail(shape,x,y,z,w,h,d,angle,tint){
  const pos=shape.attributes.position,cs=Math.cos(angle),sn=Math.sin(angle);
  for(let i=0;i<pos.count;i++){
   const u=pos.getX(i)*w,v=pos.getZ(i)*d;
   positions.push(x+u*cs-v*sn,y+pos.getY(i)*h,z+u*sn+v*cs);
   if(i%3===0)colour.setHex(tint).multiplyScalar(.7+rand()*.53);
   colours.push(colour.r,colour.g,colour.b)
  }
 }
 const scraps=[],grated=role==='Drum Gunner'||role==='Rifleman';
 for(let j=0;grated&&j<120&&!scraps.length;j++){
  const a=rand()*Math.PI*2,r=9.3+rand()*1.3,x=r*Math.cos(a),z=r*Math.sin(a);
  if(!clear(x,z,3.6))continue;
  scraps.push([x,z]);
  const angle=a+Math.PI/2+rand()*.9-.45,cs=Math.cos(angle),sn=Math.sin(angle);
  shadow(x,z,3.6,.82);
  function bar(u,v,w,d,y){
   const bx=x+u*cs-v*sn,bz=z+u*sn+v*cs;
   detail(strip,bx,y,bz,w,.18,d,angle,rand()<.5?0x874331:0x9b5534);
   for(let i=0;i<5;i++){
    const dx=(rand()-.5)*w*.86,dz=(rand()-.5)*d*.86;
    detail(strip,bx+dx*cs-dz*sn,y+.09,bz+dx*sn+dz*cs,w*.15,.025,d*.15,angle,rand()<.7?0xd78848:0x452f28)
   }
  }
  // Break a corner off one end and shorten its matching crossbars.
  const end=rand()<.5?-1:1,cut=rand()<.5?-1:1,loss=.6+rand()*1.65;
  for(let i=-1;i<=1;i++){
   const gap=i===cut?loss:rand()*.52;
   bar(-end*gap/2,i*1.12,5.1-gap,.32,1.88)
  }
  for(let i=-2;i<=2;i++){
   const gap=i*end>2.5-loss?1.2:rand()*.4;
   bar(i,-cut*gap/2,.24,3.15-gap,2.04)
  }
 }
 const tones=[0x48423d,0x71685d,0xa19987,0x514d4c,0x848078,0xb0aa98,0x934f31];
 for(let i=0;i<300;i++){
  const a=rand()*Math.PI*2,r=13.5*Math.sqrt(rand()),x=r*Math.cos(a),z=r*Math.sin(a);
  const s=.08+.46*rand()**4;
  if(!clear(x,z,s+.32)||scraps.some(([u,v])=>(x-u)**2+(z-v)**2<6))continue;
  shadow(x,z,s*1.85,.75);
  detail(chip,x,1.82,z,s*1.2,s*(.48+rand()*.44),s*.79,rand()*6.28,tones[Math.floor(rand()*tones.length)])
 }
 // Static grass fibres fan out from irregular clumps, dark at the glue line.
 // Long outer blades bend away from the centre and shorter shoots fill the gaps.
 function tuft(x,z,scale){
  shadow(x,z,scale*1.96,.97);
  const lean=rand()*6.28;
  const green=rand()*.25;
  const blades=Math.floor(112*scale);
  for(let i=0;i<blades;i++){
   const a=rand()*6.28,t=rand()**.68,dx=Math.cos(a),dz=Math.sin(a);
   const reach=scale*(.13+1.53*t)*(.65+.45*rand());
   const bx=x+.56*scale*t*dx,bz=z+.44*scale*t*dz;
   const h=scale*(2.95-1.47*t)*(.55+rand()*.66);
   const vx=dx*reach+.22*scale*Math.cos(lean),vz=dz*reach+.22*scale*Math.sin(lean);
   const w=scale*(.041+.044*rand()),rot=a+(rand()-.5)*1.6;
   const wx=-Math.sin(rot)*w,wz=Math.cos(rot)*w;
   const straw=rand()<.12,light=.68+.6*rand();
   const root=new T.Color(0x32331a);
   const mid=new T.Color(straw?0xa28c49:0x8ea93d).lerp(new T.Color(0x48712b),green).multiplyScalar(light);
   const tip=new T.Color(straw?0xf1d887:0xd3e480).multiplyScalar(light);
   function point(f,side,c){
    positions.push(bx+vx*f*f+wx*side,1.79+h*f,bz+vz*f*f+wz*side);
    colours.push(c.r,c.g,c.b)
   }
   point(0,-1,root);point(0,1,root);point(.56,.68,mid);
   point(0,-1,root);point(.56,.68,mid);point(.56,-.68,mid);
   point(.56,-.68,mid);point(.56,.68,mid);point(1,0,tip)
  }
 }
 const tufts=[],count=grated?1:role==='Sergeant'||role==='Lookout'?3:2;
 for(let j=0;j<150&&tufts.length<count;j++){
  const bearing=role==='Sergeant'?1.95:role==='Rifleman'?-.42:role==='Rifleman Kneeling'?.58:.24;
  const arc=count===1?1.04:count===3?.64:2.14;
  const a=j<24&&!tufts.length ? bearing+rand()*arc : rand()*6.28;
  const r=7.35+rand()*3.94,x=r*Math.cos(a),z=r*Math.sin(a);
  const s=tufts.length ? .5+rand()*.34 : 1.06+rand()*.23;
  if(!clear(x,z,2*s)||scraps.some(([u,v])=>(x-u)**2+(z-v)**2<22)||
     tufts.some(([u,v])=>(x-u)**2+(z-v)**2<18))continue;
  tufts.push([x,z]);tuft(x,z,s);
  const u=x-1.63*Math.sin(a),v=z+1.63*Math.cos(a);
  if(s>.8&&clear(u,v,1.2))tuft(u,v,s*.52)
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geo.setAttribute('color',new T.Float32BufferAttribute(colours,3));
 geo.computeVertexNormals();
 asset.debris=new T.Mesh(geo,scatter);
 asset.debris.scale.set(.001*width,.001,.001*width);asset.debris.receiveShadow=true;

 const map=new T.CanvasTexture(canvas);
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
 const ash=new T.MeshStandardMaterial({map,roughness:.94,bumpMap:map,bumpScale:.00014});
 ash.userData.miniature=true;
 for(let i=start+16*segments;i<p.count;i++)uv.setXY(i,.5+p.getX(i)/(.0284*width),.5-p.getZ(i)/(.0284*width));
 // Move the underside cap beside the bevel to batch each finish into one draw.
 const indices=geom.index.array,top=offset+8*side;
 const underside=indices.slice(top+side,top+side+cap);
 indices.copyWithin(top+cap,top,top+side);
 indices.set(underside,top);
 geom.addGroup(0,offset,0);
 geom.addGroup(offset,8*side+cap,1);
 geom.addGroup(top+cap,side+cap,2);
 asset.mat=[asset.mat,rim,ash];
 raiseRim(asset,start)
}
