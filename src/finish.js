import * as T from 'three';

// Surface stock is independent of the mesh colour. Keeping it in vertex
// attributes lets an entire assembly stay in a single draw call.
// roughness, metal fraction, wear affinity, emissive window
const stock=new Map();
function assign(rgb,r,m,wear,lit=0){for(let c of rgb)stock.set(c,[r,m,wear,lit])}
assign([0x454951,0x535761,0x424751],.52,.50,.87); // plate and truss
assign([0x656363,0x63676a],.46,.68,.88); // tread steel
assign([0x82766c,0x83736a],.345,.91,.38); // exposed edges
assign([0x765642,0x935636],.42,.79,.59); // bronze rail and copper
assign([0xbb9467],.295,.92,.27); // brass hardware
assign([0x24252b,0x292e35],.49,.32,.76); // black oxide
assign([0x1d2122,0x171c23],.86,.07,.08);
assign([0x32666a,0x376465,0x914734,0x8d8463],.365,.035,.88); // enamel
assign([0xbc8043,0xa3895c,0xbd8541],.41,.04,.61); // safety stripes
assign([0x827c6e],.87,0,0); // cast concrete
assign([0x873630],.94,0,0); // fabric
assign([0xff952e,0xfbd78b],.27,0,0,1);

export function finishStock(g,hex,raw,source=g){
 const n=g.attributes.position.count,s=new Float32Array(n*4),trim=new Float32Array(n*4);
 const uv=g.attributes.uv,params=source.parameters||{},kind=source.type;
 const {width:w,height:h,depth:d}=params;
 const base=stock.get(hex)||[.62,.12,.4,0];
 const faces=[[d,h],[d,h],[w,d],[w,d],[w,h],[w,h]];
 for(let i=0;i<n;i++){
  const offset=i*4,j=i*12+9;
  const spec=raw?stock.get((raw[j]<<16)|(raw[j+1]<<8)|raw[j+2]):base;
  s.set(spec||base,offset);
  // Store metric, face-centred coordinates before baking mesh transforms.
  // Measuring in inches keeps a chip the same size on a pillar or a rivet.
  if(kind==='BoxGeometry'||kind==='RoundedBoxGeometry'){
   const [a,b]=faces[Math.floor(i*6/n)];
   trim[offset]=(uv.getX(i)-.5)*a;trim[offset+1]=(uv.getY(i)-.5)*b;
   trim[offset+2]=a*.5;trim[offset+3]=b*.5
  }else if(kind==='CylinderGeometry'&&i<params.radialSegments*6){
   trim[offset+1]=(uv.getY(i)-.5)*h;trim[offset+2]=20;trim[offset+3]=h*.5
  }else{trim[offset+2]=trim[offset+3]=20}
 }
 g.setAttribute('finish',new T.BufferAttribute(s,4));
 g.setAttribute('trim',new T.BufferAttribute(trim,4))
}

// Seamless filtered volumes follow the local part through rotation and panning.
// They supply pits, clustered oxide and small variations in the paint film.
function noiseVolume(){
 const n=64,data=new Uint8Array(n*n*n*4);
 let seed=9028;
 for(let i=0;i<data.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;data[i]=seed>>>24}
 const t=new T.Data3DTexture(data,n,n,n);
 t.wrapR=t.wrapT=t.wrapS=T.RepeatWrapping;t.generateMipmaps=true;
 t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.needsUpdate=true;
 return t
}
const volume=noiseVolume();
const detail=`
 uniform highp sampler3D pits;
 varying vec3 localSpot;
 // Height gradient in view space. Derivatives scale relief with projected texel size.
 vec3 grainNormal(vec3 N,float height){
  vec3 x=dFdx(-vViewPosition),y=dFdy(-vViewPosition);
  vec3 a=cross(y,N),b=cross(N,x);
  float det=dot(x,a);
  vec3 slope=(dFdx(height)*a+dFdy(height)*b)*sign(det)/max(1.e-8,abs(det));
  return normalize(N-slope*min(1.,.27/max(1.e-6,length(slope))));
 }`;
function start(s,terrain){
 s.uniforms.pits={value:volume};
 const attrs=terrain?'varying vec4 patina;varying vec4 border;':'';
 s.vertexShader='varying vec3 localSpot;'+attrs+(terrain?'attribute vec4 finish;attribute vec4 trim;':'')+'\n'+s.vertexShader.replace('#include <begin_vertex>',
 '#include <begin_vertex>\nlocalSpot=position;'+(terrain?'patina=finish;border=trim;':''));
 s.fragmentShader=s.fragmentShader.replace('void main() {',attrs+detail+'\nvoid main() {')
}
export function terrainMetal(variant){
 const m=new T.MeshStandardMaterial({vertexColors:true});
 m.onBeforeCompile=s=>{
  start(s,true);
  s.fragmentShader=s.fragmentShader.replace('#include <lights_fragment_end>',`
   reflectedLight.directSpecular/=1.+1.65*reflectedLight.directSpecular;
   #include <lights_fragment_end>`);
  s.uniforms.wearOrigin={value:new T.Vector3(11.73*variant,4.87*variant,17.37*variant)};
  s.fragmentShader='uniform vec3 wearOrigin;\n'+s.fragmentShader;
  s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec3 loc=localSpot+wearOrigin;
   vec4 broad=texture(pits,loc*.026);
   vec4 flakes=texture(pits,loc*.145);
   vec4 grit=texture(pits,loc*.673);
   float pitsField=.45*broad.r+.32*flakes.r+.23*grit.r;
   float edgeDist=min(border.z-abs(border.x),border.w-abs(border.y));
   float rim=1.-smoothstep(.0,.033+fwidth(edgeDist)*.65,edgeDist);
   float chip=rim*smoothstep(.32,.64,.53*flakes.b+.47*grit.g)*min(1.,patina.z*1.75);
   float oxide=smoothstep(.594,.76,pitsField)*patina.z*(1.-.68*chip);
   float dust=(1.-smoothstep(.0,.76,localSpot.y))*(.15+.27*broad.b);
   vec3 coat=diffuseColor.rgb;
   coat*=.82+.26*broad.g+.10*grit.b;
   // Bare metal reflects more light than its oxidised or painted counterparts.
   coat=mix(coat,coat*1.45+vec3(.039,.044,.052),patina.y);
   coat=mix(coat,vec3(.39,.409,.43),chip*.82);
   coat=mix(coat,mix(vec3(.076,.023,.009),vec3(.395,.109,.026),flakes.g),oxide);
   coat=mix(coat,coat*.50+vec3(.025,.016,.009),dust);
   diffuseColor.rgb=coat;
   float raised=grit.r*(.00065+.0019*oxide+.0011*(1.-patina.z))+
    flakes.g*.0012+oxide*.0025-chip*.002;
   `).replace('#include <roughnessmap_fragment>',`
   float micro=(flakes.a-.5)*.18+(grit.g-.5)*.10+(broad.g-.5)*.2;
   float roughnessFactor=clamp(mix(mix(patina.x,.31,chip),.89,oxide)+micro+dust*.32,.26,.96);
   `).replace('#include <metalnessmap_fragment>',`
   float metalnessFactor=mix(patina.y,.945,chip)*(1.-oxide)*(1.-dust*.63);
   `).replace('#include <normal_fragment_maps>',`
   normal=grainNormal(normal,raised);
   `).replace('#include <emissivemap_fragment>',`
   totalEmissiveRadiance+=patina.w*vec3(5.2,.69,.012)*(.76+.44*broad.b);
   `)
 };
 return m
}

// Board-space relief is authored in texels. The same faults cut the colour,
// tangent-space normals and surface finish without moving the physics plane.
function leather(tex){
 const canvas=tex.image,n=canvas.width,ctx=canvas.getContext('2d');
 const source=ctx.getImageData(0,0,n,n),rgb=source.data;
 const count=n*n,heights=new Float32Array(count),packed=new Uint8ClampedArray(count*4);
 let seed=847199;
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 // Broad low ripples, flaked patches and the fine tooth of a coated mat.
 for(const [period,gain] of [[128,.65],[64,.52],[32,.47],[16,.331],[8,.238],[4,.164],[2,.119]]){
  const size=n/period+1,grid=Float32Array.from({length:size*size},()=>random()-.5);
  for(let j=0;j<n;j++){
   const row=(j/period|0)*size,y=(j%period)/period,fy=y*y*(3-2*y);
   for(let i=0;i<n;i++){
    const k=row+(i/period|0),x=(i%period)/period,fx=x*x*(3-2*x);
    const a=grid[k]+fx*(grid[k+1]-grid[k]),b=grid[k+size]+fx*(grid[k+size+1]-grid[k+size]);
    const sample=a+fy*(b-a),id=j*n+i;
    heights[id]+=gain*sample;
    if(period===32)packed[id*4+3]=145+sample*52;
    if(period===8||period===4)heights[id]-=Math.max(0,.22-Math.abs(sample+.21))*gain*1.3
   }
  }
 }
 const mask=document.createElement('canvas');mask.width=mask.height=n;
 const c=mask.getContext('2d',{willReadFrequently:true});c.lineCap=c.lineJoin='round';
 function fault(x,y,a,steps,r,branch){
  const pts=[[x,y]];
  for(let i=0;i<steps;i++){
   a+=(random()-.5)*1.25;
   const len=2+random()*8;
   x+=Math.cos(a)*len;y+=Math.sin(a)*len;
   pts.push([x,y]);
   if(branch&&random()<.055)fault(x,y,a+(random()>.5?1:-1),4+random()*11,.59*r,false)
  }
  for(const [scale,opacity] of [[4,.19],[1,.75]]){
   c.strokeStyle='rgba(255,255,255,'+opacity+')';
   for(let i=1;i<pts.length;i++){
    c.beginPath();c.lineWidth=scale*r*(.3+random()*.75)*(1.22-i/pts.length);
    c.moveTo(...pts[i-1]);c.lineTo(...pts[i]);c.stroke()
   }
  }
 }
 for(let k=0;k<91;k++)fault(random()*n,random()*n,random()*6.283,8+random()*37,.9+random()*2.35,true);
 const fissures=c.getImageData(0,0,n,n).data;
 for(let i=0;i<count;i++){
  const k=i*4,f=fissures[k+3]/255,ink=Math.max(0,Math.min(1,(rgb[k+1]-114)*.014));
  const cavity=Math.max(0,random()-.976)*14;
  heights[i]+=(random()-.5)*.072-.19*f-.38*cavity+.051*ink;
  const tone=1+.08*heights[i]-.38*f-.48*cavity;
  for(let channel=k;channel<k+3;channel++)rgb[channel]*=tone;
  packed[k+3]+=41*f+39*cavity+24*(random()-.5)-ink*16
 }
 // The shallow valleys between irregular leather grains stay matte. The
 // crowns polish first, especially on rubbed patches of printed pigment.
 const seeds=new Float32Array(512*512*2);
 for(let j=0;j<seeds.length;j++)seeds[j]=random()*.8+.1;
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=y*n+x,u=x/6.7+heights[i]*.26,v=y/4.95+heights[i]*.24;
  const a=Math.floor(u),b=Math.floor(v);
  let d=5,s=5;
  for(let j=b-1;j<=b+1;j++)for(let l=a-1;l<=a+1;l++){
   const p=((j&511)*512+(l&511))*2;
   const dx=l+seeds[p]-u,dy=j+seeds[p+1]-v,r=dx*dx+dy*dy;
   if(r<d){s=d;d=r}else s=Math.min(s,r)
  }
  const crease=Math.max(0,1-(s-d)*3.2);
  heights[i]+=.044-.112*crease*crease-.069*d;
  packed[4*i+3]+=23*crease-8-Math.max(-8,Math.min(12,heights[i]*22))
 }
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=y*n+x,k=i*4;
  const a=(heights[x===0?i:i-1]-heights[x===n-1?i:i+1])*.69;
  const b=(heights[y===n-1?i:i+n]-heights[y===0?i:i-n])*.69;
  const z=127.5/Math.sqrt(1+a*a+b*b);
  packed[k]=127.5+z*a;packed[k+1]=127.5+z*b;packed[k+2]=127.5+z
 }
 ctx.putImageData(source,0,0);tex.needsUpdate=true;
 const normalMap=new T.DataTexture(new Uint8Array(packed.buffer),n,n);
 normalMap.flipY=true;normalMap.generateMipmaps=true;normalMap.anisotropy=8;
 normalMap.magFilter=T.LinearFilter;normalMap.minFilter=T.LinearMipmapLinearFilter;
 normalMap.needsUpdate=true;
 return normalMap
}
export function matMaterial(tex){
 const m=new T.MeshStandardMaterial({map:tex,color:0x9ca2a9,normalMap:leather(tex)});
 const control=document.getElementById('matGrain');
 function grain(){
  m.normalScale.setScalar(.85*control.value/100);
  document.getElementById('grainValue').textContent=control.value+'%'
 }
 control.addEventListener('input',grain);grain();
 m.onBeforeCompile=s=>{
  start(s,false);
  s.fragmentShader=s.fragmentShader.replace('#include <lights_fragment_end>',`
   reflectedLight.directSpecular/=(1.+5.5*reflectedLight.directSpecular);
   #include <lights_fragment_end>`);
  s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`
   vec4 tooth=texture(pits,localSpot*.93);
   float scuff=texture(pits,localSpot*.031).b;
   float slateFinish=texture2D(normalMap,vNormalMapUv).w;
   float roughnessFactor=clamp(slateFinish+.085-.106*foundryOn+.11*(scuff-.5)+.081*(tooth.r-.5),.391,.89);
   float fiber=tooth.g*.0018*normalScale.x;
   `).replace('#include <normal_fragment_maps>',`
   #include <normal_fragment_maps>
   normal=grainNormal(normal,fiber);
   `)
 };
 return m
}
