import * as T from 'three';
const art=new Map(),plane=new T.PlaneGeometry(1,1);
function graphic(name,n){
 const id=name+'-'+n;
 if(art.has(id))return art.get(id);
 const canvas=document.createElement('canvas'),glass=name==='glass',sign=name==='sign';
 const w=canvas.width=sign?1024:384,h=canvas.height=sign?224:glass?1344:512;
 const c=canvas.getContext('2d');
 let seed=98471+n;const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const ivory='#ead5a0',black='#191b20',red='#9c3424';
 const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
 function poly(points,fill,stroke,line=1){
  c.beginPath();for(const [x,y] of points)c.lineTo(x,y);c.closePath();
  c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=line;c.stroke()}
 }
 function text(s,x,y,size,color,max=w){
  c.fillStyle=color;c.font='900 '+size+'px Arial Black, Arial';c.textAlign='center';c.fillText(s,x,y,max)
 }
 function disc(x,y,r,fill){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=fill;c.fill()}
 function star(x,y,r,color){
  c.save();c.translate(x,y);
  for(let j=0;j<8;j++){poly([[-.14*r,0],[0,-r*(j%2?.69:1)],[.14*r,0]],color);c.rotate(Math.PI/4)}
  disc(0,0,r*.33,color);disc(0,0,r*.16,black);c.restore()
 }
 if(glass){
  // Backlit leadwork with a pointed arch, a rose and graduated lozenges.
  const lead='#211b20',gold='#f7ac42',wine='#af281b',blue='#135685',jade='#3193a0';
  rect(0,0,w,h,'#302b28');
  for(const x of [7,w-19])rect(x,0,12,h,'#b68447');
  c.beginPath();c.moveTo(26,h-35);c.lineTo(26,314);c.quadraticCurveTo(34,152,192,33);
  c.quadraticCurveTo(350,152,358,314);c.lineTo(358,h-35);c.closePath();c.save();c.clip();
  rect(0,0,w,h,lead);
  for(let i=0;i<7;i++)for(let j=-2;j<17;j++){
   const x=i*64,y=j*104+(i%2)*52;
   poly([[x,y-52],[x+64,y],[x,y+52],[x-64,y]],i===3&&j%3===0?wine:[blue,'#144767',jade,'#246e83'][Math.floor(4*rnd())],lead,7)
  }
  for(const x of [48,336])for(let j=0;j<20;j++)rect(x-12,71*j,24,62,j%3===0?wine:gold);
  for(const y of [700,1038]){
   poly([[192,y-193],[295,y],[192,y+193],[89,y]],gold,lead,14);
   poly([[192,y-139],[263,y],[192,y+139],[121,y]],wine,lead,8);star(192,y,75,ivory)
  }
  c.translate(192,341);disc(0,0,157,lead);disc(0,0,147,gold);disc(0,0,132,lead);
  for(let i=0;i<12;i++){
   poly([[0,-25],[27,-89],[0,-129],[-27,-89]],i%2?wine:ivory,lead,6);c.rotate(Math.PI/6)
  }
  disc(0,0,48,lead);disc(0,0,35,gold);c.restore();
  c.strokeStyle='#ac7e46';c.lineWidth=9;c.stroke();
  for(let j=0;j<3900;j++)rect(rnd()*w,rnd()*h,2+rnd()*11,1+rnd()*8,rnd()<.5?'#ffeaba23':'#130e1628')
 }else if(sign){
  rect(0,0,w,h,black);rect(10,10,w-20,h-20,'#aa7840');rect(15,15,w-30,h-30,'#212d31');
  for(const x of [30,w-113])for(let i=0;i<5;i++){
   const y=43+i*34;poly([[x,y],[x+83,y-17],[x+83,y+4],[x,y+21]],'#d89139')
  }
  text('SECTOR',405,166,157,ivory,501);rect(697,24,4,176,ivory);
  text(String(n).padStart(2,'0'),802,171,177,'#f3b247',173);
  for(const x of [18,w-18])for(const y of [18,h-18]){disc(x,y,10,black);disc(x,y,7,'#957e66')}
 }else{
  const ground=n%2?'#af3320':'#165262';
  rect(0,0,w,h,ivory);rect(12,12,w-24,h-24,black);rect(17,16,w-34,h-34,ivory);
  c.save();c.beginPath();c.rect(26,29,w-52,325);c.clip();
  rect(18,18,w,h,ground);c.translate(192,196);
  for(let i=0;i<18;i++){
   poly([[-24,-317],[0,0],[24,-317]],'#e6b361');c.rotate(Math.PI/9)
  }
  disc(0,0,109,black);disc(0,0,91,ivory);disc(0,0,84,ground);
  if(n===1){star(0,0,82,ivory)}
  else if(n===0){
   poly([[-34,144],[-25,40],[-70,15],[-43,-49],[0,-80],[43,-49],[70,15],[25,40],[34,144]],black);
   for(const x of [-28,28]){disc(x,-10,17,ivory);disc(x,-10,12,ground)}
   for(let i=-2;i<=2;i++)rect(i*10-3,17,6,29,ivory)
  }else{
   for(let k=-1;k<=1;k++){rect(k*41-16,-48+k*21,32,121,black);rect(k*41-9,-24+k*21,17,38,ivory)}
  }
  c.restore();
  text(['ENLIST','HOLD FAST','WORK'][n],192,438,88,black,324);
  text(['THE NINTH CALLS','THE LINE ENDURES','FEED THE FURNACE'][n],192,479,30,red,320);
 }
 if(!glass){
  for(let i=0;i<11500;i++){
   const x=rnd()*w,y=rnd()*h;
   rect(x,y,1+5*rnd(),1+3*rnd(),rnd()<.5?'#221b1866':'#ffe7aa48')
  }
  for(let i=0;i<125;i++)rect(rnd()*w,rnd()*h,.7+rnd()*2,rnd()*75,'#281e1a42');
  for(let i=0;i<250;i++){
   const x=rnd()*w,y=rnd()<.5?0:h;
   if(!sign)c.globalCompositeOperation='destination-out';
   disc(x,y,rnd()**3*(sign?15:28),black)
  }
 }
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;
 const m=new T.MeshStandardMaterial({map:tex,roughness:glass?.26:sign?.58:.88,metalness:sign?.16:0,alphaTest:.42});
 if(glass){m.emissiveMap=tex;m.emissive.set(0xffffff)}
 art.set(id,m);return m
}
export function markScenery(m,o,index,ornate){
 if(m.userData.mark===index)return;
 m.userData.mark=index;
 for(const child of [...m.children])if(child.userData.print)m.remove(child);
 function label(name,n,x,y,z,w,h,a=0,r=0){
  const item=new T.Mesh(plane,graphic(name,n));
  item.userData.shared=item.userData.print=true;
  item.scale.set(w,h,1);item.position.set(x,y,z);item.rotation.order='YXZ';item.rotation.set(0,a,r);
  item.receiveShadow=true;m.add(item)
 }
 if(o.kind==='wall'){
  const side=index%2?1:-1;
  label('poster',index%3,.555*side,1.36,.361,.71,.952,0,side*.047);
  if(index%3!==1)label('poster',(index+1)%3,side*1.665,1.344,.36,.636,.856,0,-side*.051);
  label('poster',(index+2)%3,-side*1.665,1.31,-.361,.72,.987,Math.PI,-side*.075)
 }else if(ornate){
  for(const x of [-2.68,2.68])label('glass',0,x,2.86,.91,.948,3.67)
 }else{
  for(const s of [-1,1])label('sign',1+index%98,0,5.335,s*.956,4.05,.885,s===1?0:Math.PI)
 }
}
export function glassLight(power){
 const glass=art.get('glass-0');if(glass)glass.emissiveIntensity=.105+1.03*power
}
