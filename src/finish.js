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

export function finishStock(g,hex,raw,source=g,part=0){
 const n=g.attributes.position.count,s=new Float32Array(n*4),trim=new Float32Array(n*4);
 const seeds=new Float32Array(n);
 const uv=g.attributes.uv,params=source.parameters||{},kind=source.type;
 const {width:w,height:h,depth:d}=params;
 const base=stock.get(hex)||[.62,.12,.4,0];
 const faces=[[d,h],[d,h],[w,d],[w,d],[w,h],[w,h]];
 for(let i=0;i<n;i++){
  const offset=i*4,j=i*12+9;
  const spec=raw?stock.get((raw[j]<<16)|(raw[j+1]<<8)|raw[j+2]):base;
  s.set(spec||base,offset);
  seeds[i]=raw?(raw[j]*.157+raw[j+1]*.033+raw[j+2]*.07)%1:part;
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
 g.setAttribute('stockSeed',new T.BufferAttribute(seeds,1));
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
// A repeatable physical scratch tile. A light lip follows each dark score.
// Hardware mipmaps handle the transition from a groove to a single glint.
function scores(){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=768;
 const c=canvas.getContext('2d');c.fillStyle='#808080';c.fillRect(0,0,768,768);
 let state=71461;const rnd=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
 for(let i=0;i<840;i++){
  const l=4+108*rnd()**4,x=l+3+(762-2*l)*rnd(),y=l+3+(762-2*l)*rnd();
  c.save();c.translate(x,y);c.rotate(3.14*rnd());
  const w=.45+rnd()*.94;
  for(let j=0;j<(i%7?1:5);j++){
   c.translate(0,j?rnd()*2:0);
   const bend=rnd()*3-1.5;
   for(let sign of [-1,1]){
    c.beginPath();c.moveTo(-l*.5,sign*w*.48);c.quadraticCurveTo(0,bend+sign*w*.48,l*.5,sign*w*.48);
    c.strokeStyle=sign<0?'#191919':'#eeeeee';c.lineWidth=w;c.globalAlpha=.2+rnd()*.64;c.stroke()
   }
  }
  c.restore()
 }
 const t=new T.CanvasTexture(canvas);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;return t
}
const scratch=scores();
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
 if(terrain)s.uniforms.scores={value:scratch};
 const attrs=terrain?'varying vec4 patina;varying vec4 border;varying float grainSeed;':'';
 s.vertexShader='varying vec3 localSpot;'+attrs+(terrain?'attribute vec4 finish;attribute vec4 trim;attribute float stockSeed;':'')+'\n'+s.vertexShader.replace('#include <begin_vertex>',
 '#include <begin_vertex>\nlocalSpot=position;'+(terrain?'patina=finish;border=trim;grainSeed=stockSeed;':''));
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
  s.fragmentShader='uniform vec3 wearOrigin;uniform sampler2D scores;\n'+s.fragmentShader;
  s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec3 loc=localSpot+wearOrigin+grainSeed*vec3(26.1,17.4,11.53);
   vec3 panelDX=dFdx(localSpot),panelDY=dFdy(localSpot);
   float pitch=max(.00001,min(length(panelDX),length(panelDY)));
   float closeUp=1.-smoothstep(.005,.029,pitch);
   vec4 broad=texture(pits,loc*.031);
   vec4 flakes=texture(pits,loc*.179);
   vec4 grit=texture(pits,loc*.747);
   vec4 fine=vec4(.5);
   float score=0.;
   if(closeUp>.001){
    fine=mix(fine,textureLod(pits,loc*2.83,max(0.,log2(pitch*181.))),closeUp);
    mat3x2 plane=mat3x2(1.,.27,-.28,1.,.66,-.84);
    score=closeUp*(textureGrad(scores,plane*loc*.41,plane*panelDX*.41,plane*panelDY*.41).r-.502);
   }
   float edgeDist=min(border.z-abs(border.x),border.w-abs(border.y));
   float rim=1.-smoothstep(.0,.028+fwidth(edgeDist)*.6,edgeDist);
   float small=.60*(grit.r-.5)+.40*(fine.b-.5);
   float scar=.42*broad.r+.32*flakes.r+.17*grit.r+.09*fine.b;
   float attack=scar+.042*rim+.026*(flakes.g-.5);
   float chip=rim*smoothstep(.29,.63,.59*flakes.b+.41*grit.g+small*.24)*min(1.,patina.z*1.65);
   float undercoat=smoothstep(.602,.65,attack)*patina.z;
   float oxide=smoothstep(.63,.69,attack)*patina.z;
   float bare=max(.86*chip,undercoat*.88)*(1.-oxide);
   float dust=(1.-smoothstep(.0,.76,localSpot.y))*(.15+.27*broad.b);
   float pitsInSteel=smoothstep(.71,.92,grit.a*.48+fine.a*.52);
   vec3 coat=diffuseColor.rgb;
   coat*=.78+.29*broad.g+.12*flakes.a+small*.24+.25*(fine.g-.5);
   coat=mix(coat,coat*1.45+vec3(.039,.044,.052),patina.y);
   coat=mix(coat,vec3(.38,.393,.41)*(.56+.68*grit.b),bare);
   vec3 rust=mix(vec3(.039,.012,.006),vec3(.34,.101,.027),smoothstep(.19,.86,flakes.g*.32+grit.g*.46+fine.r*.22));
   coat=mix(coat,rust,oxide);
   coat*=1.-pitsInSteel*(.12+.47*oxide);
   coat+=score*(.22*coat+vec3(.027))*(1.-oxide)*patina.z;
   coat=mix(coat,coat*.50+vec3(.025,.016,.009),dust);
   diffuseColor.rgb=max(coat,vec3(.001));
   float raised=grit.r*(.0014+.002*oxide)+fine.r*(.00078+.0011*oxide)+score*.0016
    +oxide*.0024-undercoat*.0019-bare*.0013-pitsInSteel*.0017;
   `).replace('#include <roughnessmap_fragment>',`
   float micro=(flakes.a-.5)*.18+(grit.g-.5)*.13+(broad.g-.5)*.2+(fine.r-.5)*.14;
   float roughnessFactor=clamp(mix(mix(patina.x,.30,bare),.87,oxide)+micro+dust*.32-score*.16,.245,.96);
   `).replace('#include <metalnessmap_fragment>',`
   float metalnessFactor=mix(patina.y,.945,bare)*(1.-oxide)*(1.-dust*.63);
   `).replace('#include <normal_fragment_maps>',`
   normal=grainNormal(normal,raised);
   `).replace('#include <emissivemap_fragment>',`
   vec3 lampPower=vec3(1.);
   #ifdef FOUNDRY_CLOCK
    if(patina.w>.0){
     lampPower=circuit(${variant}.0,localSpot.xz);
     diffuseColor.rgb*=mix(vec3(.047,.065,.084),vec3(1.),min(lampPower,vec3(1.)));
    }
   #endif
   totalEmissiveRadiance+=patina.w*lampPower*vec3(5.2,.69,.012)*(.76+.44*broad.b);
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
 for(let k=0;k<91*(n/2048)**2;k++)fault(random()*n,random()*n,random()*6.283,8+random()*37,.9+random()*2.35,true);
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
// Four independent strips of edge print. As the mat opens, more ticks are
// revealed at the far end of each strip. The type stays at its original size.
function edgePrint(width){
 const canvas=document.createElement('canvas');
 canvas.width=width;canvas.height=4*160;
 const c=canvas.getContext('2d');
 for(const name of ['WEST LOCK','PUMP HALL','INTAKE 03','SLUICE  /  07']){
  c.fillStyle='#ded2b36a';c.fillRect(49,45.5,width,5);
  c.beginPath();
  for(let x=58;x<width;x+=21){c.moveTo(x,23);c.lineTo(x-7,37)}
  c.strokeStyle='#d5ae63aa';c.lineWidth=8;c.stroke();
  c.font='bold 46px Consolas';c.fillStyle='#d7ccb582';c.fillText(name,82,113);
  c.translate(0,160)
 }
 const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;
 return t
}
export function matMaterial(tex,density){
 const m=new T.MeshStandardMaterial({map:tex,color:0x9ca2a9,normalMap:leather(tex)});
 const width=tex.image.width,edge={value:18*density},print=edgePrint(width);
 m.userData.setMatHalf=h=>{
  edge.value=h*density;
  const span=2*edge.value/width,pad=(1-span)/2;
  for(const t of [tex,m.normalMap]){
   t.repeat.set(span,span);t.offset.set(pad,pad)
  }
 };
 m.userData.setMatHalf(18);
 const control=document.getElementById('matGrain');
 function grain(){
  m.normalScale.setScalar(.85*control.value/100);
  document.getElementById('grainValue').textContent=control.value+'%'
 }
 control.addEventListener('input',grain);grain();
 m.onBeforeCompile=s=>{
  start(s,false);
  s.uniforms.matExtent=edge;s.uniforms.edgeArt={value:print};
  s.vertexShader=s.vertexShader.replace('localSpot=position;', 'localSpot=vec3((modelMatrix*vec4(position,1.)).xz,0.);');
  s.fragmentShader=`
   uniform float matExtent;
   uniform sampler2D edgeArt;
   vec4 rimInk(vec2 p,float row,vec2 footprint){
    if(p.y>145.||p.x>2.*matExtent-47.)return vec4(0.);
    vec2 scale=vec2(1./${width}.0,-1./640.);
    vec2 uv=vec2(0.,1.)+(p+vec2(0.,row*160.))*scale;
    return textureGrad(edgeArt,uv,vec2(footprint.x*scale.x,0.),vec2(0.,footprint.y*scale.y));
   }
  `+s.fragmentShader.replace('#include <map_fragment>',`
   vec2 surfacePx=localSpot.xy*${density};
   vec2 edgePx=matExtent-abs(surfacePx);
   vec2 footprint=fwidth(surfacePx);
   vec2 baseUv=vMapUv;
   // Leave bare leather between the ends of the road paint and the outer rail.
   if(edgePx.x<48. && abs(surfacePx.y)>190. && abs(surfacePx.y)<275.)
    baseUv.y+=sign(surfacePx.y)*90./${width}.0;
   vec3 baseInk=textureGrad(map,baseUv,dFdx(vMapUv),dFdy(vMapUv)).rgb;
   if(min(edgePx.x,edgePx.y)<145.){
    vec2 a=matExtent+surfacePx,b=matExtent-surfacePx;
    vec4 ink=rimInk(a,3.,footprint)+rimInk(vec2(a.y,b.x),0.,footprint.yx)
            +rimInk(b,1.,footprint)+rimInk(vec2(b.y,a.x),2.,footprint.yx);
    baseInk=mix(baseInk,ink.rgb*(.74+2.5*baseInk.g),min(1.,ink.a));
   }
   // Opposing deployment edges stay 24 inches apart at either mat size.
   vec2 aa=max(fwidth(localSpot.xy),vec2(.001));
   float dist=abs(abs(localSpot.y)-12.);
   float stroke=clamp((.052-dist)/aa.y+.5,0.,1.)*min(1.,.104/aa.y);
   float dash=clamp((.32-abs(fract(localSpot.x+.5)-.5))/aa.x+.5,0.,1.);
   float ends=smoothstep(48.,56.,edgePx.x);
   baseInk=mix(baseInk,vec3(.78,.62,.36)*(.65+2.5*baseInk.g),.58*stroke*dash*ends);
   diffuseColor.rgb*=baseInk;
  `);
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
