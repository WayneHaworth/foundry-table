import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

// The stamp on the field sheet is also the silhouette used for the small tabs.
export const marks=[
 'M47 2L47 23L20 50L41 71V43L50 34L59 43V71L80 50L53 23V2L100 50L50 100L0 50Z',
 'M45 2V19A31 31 0 0 0 19 45H2A48 48 0 0 1 45 2ZM55 2A48 48 0 0 1 98 45H81A31 31 0 0 0 55 19ZM98 55A48 48 0 0 1 55 98V81A31 31 0 0 0 81 55ZM45 98A48 48 0 0 1 2 55H19A31 31 0 0 0 45 81Z'
];
const tau=2*Math.PI;
import {artwork} from './dossier.js';
const stock=new T.MeshStandardMaterial({color:0xb1a28b,roughness:.93});
const brass=new T.MeshStandardMaterial({color:0xbd8747,metalness:.57,roughness:.46});
const tray=new T.MeshStandardMaterial({color:0x241e1b,roughness:.82});
const boardW=35.6,boardH=8.8;
const paperW=297/25.4,paperH=210/25.4,seal=4/25.4;
export const sheetW=paperW+2*seal,sheetH=paperH+2*seal;
export const sheetX=-11.61,trayX=14.48;
// One transparent envelope surrounds the A4 insert, including on the reverse.
// Keep the film separate from the print so its sealed margin reveals the table.
const sleeve=new T.Shape(),sx=sheetW/2,sy=sheetH/2,r=.145;
sleeve.moveTo(-sx+r,-sy);
sleeve.lineTo(sx-r,-sy);sleeve.absarc(sx-r,-sy+r,r,-tau/4,0);
sleeve.lineTo(sx,sy-r);sleeve.absarc(sx-r,sy-r,r,0,tau/4);
sleeve.lineTo(-sx+r,sy);sleeve.absarc(-sx+r,sy-r,r,tau/4,tau/2);
sleeve.lineTo(-sx,-sy+r);sleeve.absarc(-sx+r,-sy+r,r,tau/2,3*tau/4);
const laminate=new T.ExtrudeGeometry(sleeve,{depth:.036,bevelEnabled:false,curveSegments:7}).translate(0,0,-.018);
const film=new T.ShaderMaterial({
 transparent:true,depthWrite:false,
 uniforms:{halfSize:{value:new T.Vector2(sx,sy)},margin:{value:seal},corner:{value:r}},
 vertexShader:`
  varying vec2 local;
  varying vec3 eye,n;
  void main(){
   local=position.xy;
   vec4 p=modelViewMatrix*vec4(position,1.);
   eye=-p.xyz;n=normalMatrix*normal;
   gl_Position=projectionMatrix*p;
  }`,
 fragmentShader:`
  uniform vec2 halfSize;
  uniform float margin,corner;
  varying vec2 local;
  varying vec3 eye,n;
  void main(){
   vec2 q=abs(local)-halfSize+corner;
   float d=corner-length(max(q,0.))-min(max(q.x,q.y),0.);
   float aa=max(.006,fwidth(d)*.75);
   float rim=1.-smoothstep(.012,.024+aa,d);
   float seam=1.-smoothstep(.003,.012+aa,abs(d-margin+.028));
   float clear=1.-smoothstep(margin-aa,margin+aa,d);
   vec3 N=normalize(n),V=normalize(eye);
   vec3 R=reflect(-V,N);
   // Broad strip light and a faint second catch move with the viewing angle.
   float a=R.x+.48*R.y+.003*sin(2.7*local.y+local.x);
   float band=1.-smoothstep(.026,.073,abs(a+.134));
   float glint=1.-smoothstep(.006,.015,abs(a+.218));
   float fresnel=pow(1.-abs(dot(V,N)),4.);
   float shine=.18*band+.09*glint+.22*fresnel;
   float alpha=.012+.145*clear+.44*rim+.17*seam+shine*(1.+clear);
   vec3 tint=mix(vec3(.54,.72,.77),vec3(.97,1.,1.),clamp(rim+seam+shine*7.,0.,1.));
   gl_FragColor=vec4(tint,min(alpha,.89));
   #include <colorspace_fragment>
  }`
});
function printCard(team,slots){
 const {side,title}=team,cvs=document.createElement('canvas');
 const unit=108,w=cvs.width=Math.round(boardW*unit),h=cvs.height=Math.round(boardH*unit);
 const c=cvs.getContext('2d'),gold=side?'#d49a4c':'#c8a567',cream=side?'#efe4d2':'#e8e0cf';
 const base=side?'#5e2119':'#163a50',dark=side?'#2b100d':'#0c202e';
 const mid=w/2+2.76*unit;
 const serif="Georgia, 'Times New Roman', serif";
 const crewFont="'Bahnschrift', 'DIN Alternate', 'Arial Narrow', Arial, sans-serif";
 const titleFont=side?crewFont:serif;
 function rect(x,y,a,b,color){c.fillStyle=color;c.fillRect(x,y,a,b)}
 function print(s,x,y,size,color=gold,face){
  c.textBaseline='middle';c.textAlign='center';
  c.font='bold '+size+'px '+(face||titleFont);
  c.fillStyle=color;c.fillText(s,x,y)
 }
 function stamp(x,y,size,col){
  c.save();c.translate(x,y);c.scale(size/100,size/100);if(side)c.rotate(-.17);
  c.translate(-50,-50);c.fillStyle=col;c.fill(new Path2D(marks[side]));c.restore()
 }
 rect(0,0,w,h,base);
 const tx=w/2+trayX*unit;
 rect(tx-320,0,680,h,dark);
 rect(0,0,1333,h,dark);
 c.globalAlpha=.55;
 rect(1338,0,2,h,gold);rect(tx-326,0,2,h,gold);
 c.lineWidth=2;c.strokeStyle=gold;c.strokeRect(20,20,w-40,h-40);
 c.globalAlpha=.42;
 for(const dir of [-1,1])rect(mid+dir*(side?76:72),162,dir*606,1.5,gold);
 c.globalAlpha=1;
 stamp(mid,162,side?88:82,gold);
 c.save();
 c.letterSpacing=side?'11px':'16px';
 print(title.toUpperCase(),mid,304,side?76:72,cream,titleFont);
 c.restore();
 // Minimal printed underline bracket below multi-model squad labels.
 const slotByName=new Map(slots.map(s=>[s.name,s]));
 for(const [unitName,,,,,,names] of team.units){
  if(names.length<2)continue;
  const xs=names.map(n=>slotByName.get(n)?.x).filter(Number.isFinite);
  if(xs.length<2)continue;
  const left=w/2+Math.min(...xs)*unit-86,right=w/2+Math.max(...xs)*unit+86;
  const by=746;
  c.save();
  c.strokeStyle=gold;c.lineWidth=2;
  c.beginPath();
  c.moveTo(left,by-14);c.lineTo(left,by);c.lineTo(right,by);c.lineTo(right,by-14);
  c.stroke();
  c.restore()
 }
 for(const {name,x} of slots){
  const u=w/2+x*unit,y=560,r=name==='Kiln'?105:89;
  c.beginPath();c.arc(u,y,r,0,tau);c.fillStyle=dark;c.fill();c.strokeStyle=gold;c.lineWidth=2.5;c.stroke();
  c.beginPath();c.arc(u,y,r-10,0,tau);c.lineWidth=1;c.globalAlpha=.45;c.stroke();c.globalAlpha=1;
  const labels={'Rifleman Aiming':'RIFLEMAN','Rifleman Kneeling':'RIFLEMAN','Drum Gunner':'GUNNER','Hook Runner':'HOOK RUNNER','Stack Jumper I':'JUMPER','Stack Jumper II':'JUMPER'};
  print(labels[name]||name.toUpperCase(),u,715,26,cream,titleFont)
 }
 c.save();
 c.globalAlpha=.4;
 rect(mid-460,794,920,1.5,gold);
 c.globalAlpha=.88;
 c.textBaseline='middle';c.textAlign='center';
 c.fillStyle=cream;
 if(side){
  c.letterSpacing='6px';
  c.font=`600 25px ${crewFont}`;
  c.fillText(team.inscription.toUpperCase(),mid,852)
 }else{
  c.letterSpacing='5px';
  c.font=`italic 27px ${serif}`;
  c.fillText(team.inscription,mid,852)
 }
 c.restore();
 print('D I C E',tx,151,52);

 const a=c.getImageData(0,0,w,h);
 let seed=8476;
 for(let i=0;i<a.data.length;i+=4){
  seed=Math.imul(seed,16807)>>>0;
  const grain=(seed/4294967296-.5)*16;
  a.data[i]+=grain;a.data[i+1]+=grain;a.data[i+2]+=grain
 }
 c.putImageData(a,0,0);
 const map=new T.CanvasTexture(cvs);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
 return new T.MeshStandardMaterial({map,roughness:.89})
}

export function makeStand(team,die,materials,used){
 const group=new T.Group(),sign=team.side?-1:1;
 group.position.set(0,-.336,sign*22.75);group.rotation.y=team.side?Math.PI:0;
 const slots=team.names.map((name,i)=>({name,x:2.76+(i-(team.names.length-1)/2)*(team.side?2.92:2.08)}));
 function add(geo,mat,x,y,z,flat=false,parent=group){
  const m=new T.Mesh(geo,mat);m.position.set(x,y,z);
  if(flat)m.rotation.x=-Math.PI/2;
  m.receiveShadow=true;m.castShadow=!flat;parent.add(m);return m
 }
 const slab=(w,d,h,mat,x,y,z,r=.04)=>add(new RoundedBoxGeometry(w,h,d,2,r),mat,x,y,z);
 slab(boardW,boardH,.084,stock,0,-.10,0,.027);
 add(new T.PlaneGeometry(boardW-.03,boardH-.03),printCard(team,slots),0,-.054,0,true);
 const sheet=new T.Group();sheet.position.set(sheetX,-.027,0);group.add(sheet);
 add(laminate,film,0,0,0,true,sheet);
 add(new T.BoxGeometry(paperW,paperH,.013),new T.MeshStandardMaterial({color:0xc7cdc9,roughness:.27}),0,0,0,true,sheet);
 const faces=[0,1].map(side=>{
  const print=artwork(team,marks[team.side],side,used);
  const map=new T.CanvasTexture(print.page);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
  const mat=new T.MeshPhysicalMaterial({map,roughness:.58,clearcoat:.68,clearcoatRoughness:.19});
  const face=add(new T.PlaneGeometry(paperW,paperH),mat,0,side?-.012:.012,0,true,sheet);
  if(side)face.rotation.set(-Math.PI/2,Math.PI,0);
  return {...print,face}
 });
 const dx=trayX;
 slab(5,4.48,.12,tray,dx,.015,0);
 for(const i of [-1,1]){
  slab(5.17,.17,.35,tray,dx,.137,i*2.25);
  slab(.17,4.51,.35,tray,dx+i*2.5,.137,0);
  for(const j of [-1,1])slab(.24,.24,.37,brass,dx+i*2.46,.14,j*2.22)
 }
 const trayDice=[];
 function fillTray(count){
  while(trayDice.length>count)group.remove(trayDice.pop());
  while(trayDice.length<count)trayDice.push(add(die,materials,dx,.481,0));
  const cols=Math.ceil(Math.sqrt(count)),rows=Math.ceil(count/cols);
  trayDice.forEach((m,i)=>{
   const j=Math.floor(i/cols),n=Math.min(count-j*cols,cols);
   const spacing=cols===4?1.12:1.34;
   const x=(i%cols-(n-1)/2)*spacing,z=(j-(rows-1)/2)*1.22;
   m.position.set(dx+x+.066*Math.sin(3.8*i),.481,z+.115*Math.sin(1.53*i));
   m.rotation.set((i%3)*Math.PI/2,.22*Math.sin(3+i*4.6),(i%4)*Math.PI/2,'YXZ')
  })
 }
 fillTray(3);
 const buttons=[];
 for(const [label,x,w,action] of [['−',-1.98,1.08,-1],['THROW',0,2.56,0],['+',1.98,1.08,1]]){
  const el=document.createElement('canvas');el.width=Math.round(180*w);el.height=180;
  const ctx=el.getContext('2d');
  ctx.fillStyle=action?'#232328':'#e3ad5e';ctx.fillRect(0,0,el.width,180);
  ctx.fillStyle=action?'#ffe0a2':'#301e16';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.font=action?'bold 136px Arial':'bold 92px Arial';
  ctx.fillText(label,el.width/2,97);
  const tex=new T.CanvasTexture(el);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;
  const key=slab(w,1.04,.18,brass,dx+x,.055,3.21,.077);
  const top=add(new T.PlaneGeometry(w-.095,.94),new T.MeshStandardMaterial({map:tex,roughness:.5}),dx+x,.15,3.21,true);
  top.userData.trayKey=key.userData.trayKey=action;
  buttons.push({key,top,action})
 }
 return {group,slots,team,sheet,faces,current:0,buttons,fillTray,trayDice}
}
