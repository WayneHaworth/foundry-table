import * as T from 'three';
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js';
import {steamField} from './steam.js';

// Record the actual painted normals and roughness alongside linear radiance.
// Unlit editing aids leave the material buffer alone.
export function recordSurface(s,lit,keepSharp=false){
 s.fragmentShader='layout(location=1) out highp vec4 boardSurface;\n'+s.fragmentShader;
 const i=s.fragmentShader.lastIndexOf('}');
 s.fragmentShader=s.fragmentShader.slice(0,i)+(lit?`boardSurface=vec4(normal*.5+.5,clamp(roughnessFactor,.01,1.)*.48+${keepSharp?'.52':'0.'});`:'boardSurface=vec4(0.);')+s.fragmentShader.slice(i)
}
const common=`
 varying vec2 st;
 uniform sampler2D base,detail,depths,secondary,combined,glow;
 uniform highp sampler2DShadow keyShadow;
 uniform highp sampler3D steam;
 uniform vec2 px;
 uniform mat4 viewToWorld,invProj,proj,shadowSpace;
 uniform float nearPlane,farPlane,parallelView,clockTime,haze,bleed,mirror,focusZ,lens,ev;
 uniform int outletCount;
 uniform float smokeDensity,smokeRise,shaftPower;
 uniform vec3 beamColour,mistColour;
 uniform vec2 windNow,windWake,windTrail;
 uniform vec4 stacks[8];
 float distanceAt(vec2 uv){
  float z=texture2D(depths,uv).r;
  return parallelView>.5?mix(nearPlane,farPlane,z):nearPlane*farPlane/(farPlane-z*(farPlane-nearPlane));
 }
 vec3 positionAt(vec2 uv){
  vec4 v=invProj*vec4(uv*2.-1.,texture2D(depths,uv).r*2.-1.,1.);
  return v.xyz/v.w;
 }
 vec2 projectUV(vec3 p){
  vec4 t=proj*vec4(p,1.);
  return .5+.5*t.xy/t.w;
 }
 float noise2(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.005837))));}
 float rimFade(vec2 uv){vec2 e=min(uv,1.-uv);return smoothstep(.0,.054,min(e.x,e.y));}
`;
// Three independent smoothly filtered fields. The same small tile is
// sampled at different spatial frequencies and advected in board space.
function mistNoise(){
 const side=64,data=new Uint8Array(side**3*4);
 let seed=14417;
 for(let i=0;i<data.length;i++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  data[i]=seed>>>24
 }
 const tex=new T.Data3DTexture(data,side,side,side);
 tex.magFilter=tex.minFilter=T.LinearFilter;
 tex.wrapS=tex.wrapT=tex.wrapR=T.RepeatWrapping;
 tex.needsUpdate=true;
 return tex
}

const transport=common+`
 // Integrate diffuse exchange between nearby visible surfaces with a
 // cosine kernel, normal rejection and a finite world-space support radius.
 vec3 bounce(vec3 P,vec3 N,float jitter){
  vec3 radiance=vec3(0.);
  float angle=jitter*6.283;
  vec2 dir=vec2(cos(angle),sin(angle));
  vec2 radius=min(vec2(.21),.5*vec2(proj[0].x,proj[1].y)*3.3/mix(-P.z,1.,parallelView));
  for(int i=0;i<20;i++){
   float r=(float(i)+.6)/20.;
   vec2 uv=st+dir*radius*r*r;
   dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
   vec3 d=positionAt(uv)-P;
   float dd=dot(d,d);
   if(dd<.002||dd>12.)continue;
   vec3 L=d*inversesqrt(dd);
   float receive=max(0.,dot(N,L)-.055);
   vec3 other=texture2D(detail,uv).xyz*2.-1.;
   float send=max(0.,dot(other,-L));
   float k=receive*send*rimFade(uv)/(1.+.29*dd);
   radiance+=min(texture2D(base,uv).rgb,vec3(3.8))*k;
  }
  return radiance*.219;
 }
 // Short glossy reflection rays. Hit confidence fades to the studio map
 // already present in the PBR shading at silhouettes and screen boundaries.
 vec3 reflected(vec3 P,vec3 N,float rough,float jitter){
  vec3 eye=parallelView>.5?vec3(0.,0.,1.):normalize(-P);
  vec3 D=reflect(-eye,N);
  float f=1.-clamp(dot(N,eye),0.,1.);
  float k=(.09+.50*pow(f,3.))*(1.-smoothstep(.31,.79,rough));
  if(k<.005)return vec3(0.);
  float t=.08,stepSize=.09;
  for(int i=0;i<22;i++){
   t+=stepSize*(.85+jitter*.3);stepSize*=1.128;
   vec3 hit=P+N*.044+D*t;
   if(hit.z>=-nearPlane)break;
   vec2 uv=projectUV(hit);
   if(rimFade(uv)<=.0)break;
   float gap=-hit.z-distanceAt(uv);
   if(gap>0.&&gap<.10+.92*stepSize){
    vec3 other=texture2D(detail,uv).xyz*2.-1.;
    if(dot(D,other)>-.035)continue;
    float weight=rimFade(uv)*k*(1.-smoothstep(3.,10.,t));
    return weight*min(texture2D(base,uv).rgb,vec3(1.35));
   }
  }
  return vec3(0.);
 }
 // Clip the view ray to a world-space box to avoid marching through empty space.
 vec2 bounds(vec3 origin,vec3 ray,vec3 lo,vec3 hi,float stopAt){
  vec3 inv=1./(ray+vec3(.000001));
  vec3 a=(lo-origin)*inv,b=(hi-origin)*inv,v=max(a,b),u=min(a,b);
  return vec2(max(0.,max(max(u.x,u.y),u.z)),min(stopAt,min(min(v.x,v.y),v.z)));
 }
 // Sample the advected volume along a bent centre line. The travelling
 // envelope lets a wisp leave the stack before the next one starts.
 float wisp(vec2 delta,float y,float seed,float side){
  float age=y*2.65;
  float flow=clockTime-age;
  float phase=flow*1.71+seed;
  vec2 wind=mix(mix(windNow,windWake,smoothstep(.0,.28,y)),windTrail,smoothstep(.2,.82,y));
  vec2 drift=wind*5.*y*smoothstep(-.15,.62,y);
  vec2 curl=vec2(sin(phase*1.28)+.52*cos(phase*2.1),cos(phase)+.46*sin(phase*2.26));
  vec2 offset=drift+curl*(.36*y);
  vec2 uv=(delta-offset)/(3.15+3.65*y);
  uv.x*=side;
  float field=texture(steam,vec3(.5+uv.x,y,.5+uv.y)).r;
  float breath=sin(phase)+.48*sin(flow*2.67+seed*1.81);
  float pulse=smoothstep(-.8,.95,breath);
  float continuous=smoothstep(2.5,5.5,smokeRise);
  return field*mix(mix(.12,.64,continuous),1.18,pulse);
 }
 uniform highp sampler3D weather;
 uniform vec2 drift;
 uniform float roll,lowMist,mistAlpha;
 // The large field forms the banks, a smaller one rolls their edges
 // over and the finest breaks the surface into threads of vapour.
 vec4 vapour(vec3 q){
  vec3 f=fract(q);
  return texture(weather,(floor(q)+f*f*(3.-2.*f)+.5)/64.);
 }
 float bank(vec3 p){
  vec2 q=p.xz-drift;
  vec3 u=vec3(q.x*.19,q.y*.26,roll*.118+p.y*.22);
  vec4 broad=vapour(u+vec3(43.,11.,29.));
  vec3 v=u*2.36+1.5*(broad.xyz-.5);
  v.z+=p.y*.47-roll*.52;
  vec4 folds=vapour(v);
  vec3 r=vec3(q.x*.94,q.y*1.53,p.y*1.65+roll*.24);
  r.xy+=2.*(folds.rg-.5)+2.2*(broad.zw-.5);
  vec4 fray=vapour(r);
  float crest=.18+.7*broad.y+.45*(folds.b-.5)+.17*(fray.r-.5);
  float layer=(p.y-crest)/(.16+.41*broad.x);
  float envelope=exp(-1.48*layer*layer);
  float swirls=.52*broad.x+.31*folds.g+.17*fray.b;
  float curl=1.-smoothstep(.018,.19,abs(folds.r-.44+.22*(fray.r-.5)));
  float thread=.45+.55*fray.y+.26*curl;
  // Move the contour through the noise field to grow or separate banks.
  float shift=lowMist-.45;
  swirls+=shift*(shift<0.?.42:.205);
  return smoothstep(.465,.79,swirls)*thread*envelope;
 }
 vec4 groundHaze(vec3 cam,vec3 dir,float dist,float jitter){
  if(lowMist<=0.||mistAlpha<=0.)return vec4(0.);
  vec2 range=bounds(cam,dir,vec3(-18.,.025,-18.),vec3(18.,2.,18.),dist);
  if(range.y<=range.x)return vec4(0.);
  float dt=(range.y-range.x)/12.;
  float fog=0.,sunlight=0.;
  for(int i=0;i<12;i++){
   vec3 p=cam+dir*(range.x+(float(i)+.25+.5*jitter)*dt);
   float edge=1.-smoothstep(15.3,17.94,max(abs(p.x),abs(p.z)));
   float f=bank(p)*edge*smoothstep(.025,.23,p.y);
   if(f<.001)continue;
   fog+=f;
   sunlight+=f*texture(keyShadow,(shadowSpace*vec4(p,1.)).xyz);
  }
  float opacity=mistAlpha*smoothstep(0.,.12,lowMist)*(1.-exp(-fog*dt*.8));
  vec3 colour=mistColour*(.48+.63*sunlight/max(fog,.001));
  return vec4(colour*opacity,opacity);
 }
 vec4 air(vec3 P,float jitter){
  vec3 cam=viewToWorld[3].xyz;
  vec3 point=(viewToWorld*vec4(P,1.)).xyz;
  vec3 dir=parallelView>.5?-viewToWorld[2].xyz:normalize(point-cam);
  if(parallelView>.5)cam=point+P.z*dir;
  float dist=length(point-cam);
  vec2 hit=bounds(cam,dir,vec3(-18.,0.,-18.),vec3(18.,8.,18.),dist);
  float shaft=0.,mist=0.;
  if(hit.y>hit.x){
   float dt=(hit.y-hit.x)/14.;
   for(int i=0;i<14;i++){
    vec3 p=cam+dir*(hit.x+(float(i)+jitter)*dt);
    vec3 shadow=(shadowSpace*vec4(p,1.)).xyz;
    float lit=texture(keyShadow,shadow);
    float g=sin(p.x*.58+p.z*.17+p.y*.53+clockTime*.18);
    float beam=pow(max(0.,g),5.)*.76+.24;
    shaft+=lit*beam*dt*(.54+.46*smoothstep(0.,6.,p.y));
   }
  }
  for(int i=0;i<8;i++){
   if(i>=outletCount)break;
   vec4 pair=stacks[i];
   vec2 center=(pair.xy+pair.zw)*.5;
   vec2 lower=center-3.45+5.*min(vec2(0.),min(windNow,min(windWake,windTrail)));
   vec2 upper=center+3.45+5.*max(vec2(0.),max(windNow,max(windWake,windTrail)));
   vec3 lo=vec3(lower.x,6.11,lower.y);
   vec3 hi=vec3(upper.x,6.11+smokeRise,upper.y);
   vec2 h=bounds(cam,dir,lo,hi,dist);
   if(h.y<=h.x)continue;
   float seed=dot(center,vec2(1.31,2.13))+float(i)*3.9;
   float dt=(h.y-h.x)/26.;
   for(int j=0;j<26;j++){
    vec3 p=cam+dir*(h.x+(float(j)+jitter)*dt);
    float y=clamp((p.y-6.11)/smokeRise,0.,1.);
    float puff=wisp(p.xz-pair.xy,y,seed,1.)+wisp(p.xz-pair.zw,y,seed+2.74,-1.);
    mist+=puff*dt*smoothstep(0.,.035,y)*(1.-smoothstep(.32,.98,y));
   }
  }
  float density=1.-exp(-mist*.74*haze*smokeDensity);
  vec4 low=groundHaze(cam,dir,dist,jitter);
  return vec4(beamColour*shaft*haze*shaftPower+mistColour*density+low.rgb*(1.-density),density+low.a*(1.-density));
 }
 void main(){
  vec3 P=positionAt(st);
  vec4 surface=texture2D(detail,st);
  vec3 N=normalize(surface.rgb*2.-1.);
  float jitter=noise2(gl_FragCoord.xy);
  vec3 indirect=vec3(0.);
  if(-P.z<farPlane-.05&&surface.w>.0){
   vec3 albedo=clamp(.15+texture2D(base,st).rgb*1.9,.15,.94);
   if(bleed>.001)indirect+=bounce(P,N,jitter)*albedo*bleed;
   if(mirror>.001)indirect+=reflected(P,N,clamp((surface.a-step(.5,surface.a)*.52)/.48,.01,1.),jitter)*mirror;
  }
  vec4 volume=haze>0.?air(P,jitter):vec4(0.);
  gl_FragColor=vec4(indirect+volume.rgb,volume.a);
 }
`;

// Extract just the luminous parts at quarter resolution, before tone mapping.
const bright=common+`
 void main(){
  vec3 c=vec3(0.);
  for(int i=0;i<4;i++)for(int j=0;j<4;j++){
   vec3 a=texture2D(base,st+vec2(float(i)-1.5,float(j)-1.5)*px).rgb;
   c+=min(a,vec3(2.1))*smoothstep(.7,1.8,max(max(a.r,a.g),a.b));
  }
  gl_FragColor=vec4(c/16.,1.);
 }
`;
const mixLight=common+`
 void main(){
  vec4 original=texture2D(base,st);
  float depth=distanceAt(st);
  vec4 add=vec4(0.);float w=.0001;
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
   vec2 uv=st+vec2(float(i),float(j))*px*2.;
   float bilateral=1./(1.+abs(distanceAt(uv)-depth)*6.);
   float weight=bilateral/(1.+float(i*i+j*j)*.6);
   add+=texture2D(secondary,uv)*weight;w+=weight;
  }
  add/=w;
  vec3 bloom=vec3(0.);
  if(haze>.0){
   vec2 dir=vec2(1.,0.);
   for(int i=0;i<16;i++){
    dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
    bloom+=texture2D(glow,st+dir*px*(2.+float(i)*1.28)).rgb;
   }
   bloom*=.009*haze;
  }
  float alpha=original.a+add.a*(1.-original.a);
  vec3 outgoing=original.rgb*(1.-add.a*.59)+add.rgb+bloom;
  gl_FragColor=vec4(outgoing,alpha);
 }
`;
// Circle of confusion in image pixels, with a foreground occlusion check
// to stop a far, out-of-focus window painting over an in-focus helmet.
const lensPass=common+`
 uniform float tableBlur,orbitDepth,guardPieces;
 uniform vec4 tiltPlane; // projected normal, shift and half-width in viewport heights
 // Keep the focal plane and foreground crisp. Ignore nearer samples
 // when filtering distant surfaces to protect rails and figure outlines.
 vec4 playFocus(vec4 original){
  float z=distanceAt(st);
  if(z>=farPlane-.1||(guardPieces>.5&&texture2D(detail,st).w>.5))return original;
  float r;
  if(tiltPlane.w>0.){
   // Plane in view space, divided by depth for perspective defocus.
   // At the orbit target the sliders describe the band exactly.
   vec2 frame=(st-.5)*vec2(px.y/px.x,1.);
   float separation=dot(frame,tiltPlane.xy)-tiltPlane.z+.16*(1.-orbitDepth/max(z,.01));
   r=tableBlur*smoothstep(0.,.32,abs(separation)-tiltPlane.w);
  }else{
   float focus=min(distanceAt(vec2(.5)),orbitDepth);
   r=tableBlur*smoothstep(.024,.185,(z-focus)/max(focus,.1));
  }
  if(r<.28)return original;
  float mip=max(0.,log2(max(r*.34,1.)));
  vec4 result=textureLod(combined,st,mip);float weight=1.;
  vec2 d=vec2(.7071,.7071);
  for(int j=0;j<12;j++){
   d=mat2(-.73737,.67549,-.67549,-.73737)*d;
   vec2 uv=st+d*(r*sqrt((float(j)+.5)/12.))*px;
   float depth=distanceAt(uv);
   float keep=smoothstep(-max(.28,z*.02),-.02,depth-z);
   float w=keep*(1.-float(j)*.046);
   result+=textureLod(combined,uv,mip)*w;
   weight+=w;
  }
  return mix(original,result/weight,smoothstep(.28,.98,r));
 }

 float circle(float z){return clamp((z-focusZ)/max(.01,z)*lens,-28.,28.);}
 void main(){
  vec4 colour=texture2D(combined,st);
  if(tableBlur>0.)colour=playFocus(colour);
  if(lens>0.){
   float center=distanceAt(st),radius=abs(circle(center));
   float area=max(radius,4.);
   float level=max(0.,log2(max(1.,radius*.249)));
   vec4 sum=colour;float weights=1.;
   float seedAngle=noise2(gl_FragCoord.xy)*.74;
   vec2 dir=vec2(cos(seedAngle),sin(seedAngle));
   for(int j=0;j<40;j++){
    dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
    float t=area*sqrt((float(j)+.25)/40.);
    vec2 uv=st+dir*t*px;
    float depth=distanceAt(uv),coc=abs(circle(depth));
    float range=depth>center+.14?min(radius,coc):depth<center-.14?coc:max(radius,coc);
    float influence=1.-smoothstep(max(.0,range-.85),range+.65,t);
    if(radius<1.&&depth>=center-.12)influence=0.;
    float mip=depth>=farPlane-.1?0.:min(level,max(0.,log2(max(1.,coc*.21))));
    sum+=textureLod(combined,uv,mip)*influence;weights+=influence;
   }
   colour=sum/weights;
  }
  gl_FragColor=vec4(max(vec3(0.),colour.rgb*ev/max(.001,colour.a)),colour.a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb*=gl_FragColor.a;
 }
`;
function airParticles(scene){
 let seed=6729;
 const r=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const points=new T.BufferGeometry();
 const positions=new Float32Array(470*3);
 for(let i=0;i<positions.length;i+=3)positions.set([(r()-.5)*40,r()*9,(r()-.5)*40],i);
 points.setAttribute('position',new T.BufferAttribute(positions,3));
 const uniforms={flow:{value:0},intensity:{value:1},pixels:{value:1}};
 const dust=new T.Points(points,new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
  vertexShader:`
  uniform float flow,pixels;
  varying float light;
  void main(){
   vec3 p=position;
   p.xy+=vec2(.33*sin(p.z+flow*.41),.19*cos(p.x*1.4+flow*.62));
   p.z+=.16*sin(p.x+flow*.21);
   float v=sin(p.x*.58+p.z*.17+p.y*.53+flow*.18);
   light=(.25+.75*pow(max(v,0.),4.))*(.46+.54*sin(p.z*14.+flow*.48));
   vec4 mv=modelViewMatrix*vec4(p,1.);
   gl_Position=projectionMatrix*mv;
   gl_PointSize=clamp(.025*pixels*projectionMatrix[1][1]/gl_Position.w,2.25,7.);
  }`,
  fragmentShader:`
  uniform float intensity;
  varying float light;
  void main(){
   float a=max(light,0.)*(1.-smoothstep(.08,.5,length(gl_PointCoord-.5)));
   gl_FragColor=vec4(.84,.61,.35,a*intensity*.38);
  }`
 }));
 dust.frustumCulled=false;scene.add(dust);
 return (time,amount,h)=>{
  dust.visible=amount>0;
  uniforms.flow.value=time;uniforms.intensity.value=amount;uniforms.pixels.value=h
 }
}
export function createEffects(renderer,scene,sun){
 const $=id=>document.getElementById(id);
 const particles=airParticles(scene);
 const beam=new T.Vector3(),warmBeam=new T.Vector3(.0031,.00145,.00066),moonBeam=new T.Vector3(.00078,.0018,.0025);
 const mist=new T.Color(),silverMist=new T.Color(.13,.21,.26);
 const vapor=steamField(),cfg=['bounce','specular','air','matGrain','smokeDensity','smokeRise'];
 const key='foundry.fx.1';
 const options=cfg.map($),defocus=$('fieldDepth');
 const tiltKey='foundry.tilt.1',tilt=$('tiltEnabled'),guard=$('tiltGuard'),plane=new T.Vector4();
 const sliders=['tiltPower','tiltPosition','tiltWidth','tiltAngle'].map($);
 const [power,position,width,angle]=sliders;
 try{
  const prefs=JSON.parse(localStorage.getItem(tiltKey));
  tilt.checked=prefs?.enabled===true;guard.checked=prefs?.guard!==false;
  for(const el of sliders)if(Number.isFinite(prefs?.[el.id]))el.value=prefs[el.id]
 }catch{}
 function tiltLabels(){
  $('standardDOF').hidden=tilt.checked;
  $('tiltSettings').hidden=!tilt.checked;
  $('tiltMode').textContent=tilt.checked&&+power.value?power.value+'%':'Off';
  for(const el of sliders)$(el.id+'Value').textContent=el.value+(el===angle?'°':'%');
 }
 function tiltChanged(){
  tiltLabels();
  const prefs={enabled:tilt.checked,guard:guard.checked};
  for(const el of sliders)prefs[el.id]=+el.value;
  try{localStorage.setItem(tiltKey,JSON.stringify(prefs))}catch{}
 }
 const depthKey='foundry.playFocus.1';
 try{const value=localStorage.getItem(depthKey);if(value!==null&&Number.isFinite(+value))defocus.value=value}catch{}
 function depthLabel(){$('fieldDepthValue').textContent=+defocus.value?defocus.value+'%':'Off'}
 const save=()=>{try{localStorage.setItem(key,JSON.stringify(options.map(x=>+x.value)))}catch{}};
 try{const prefs=JSON.parse(localStorage.getItem(key));
  if(prefs?.[4]===60&&prefs[5]===2.5&&prefs[6]===-2.25)prefs.length=4;
  options.forEach((el,i)=>{if(Number.isFinite(prefs?.[i]))el.value=prefs[i]})}catch{}
 const main=new T.WebGLRenderTarget(2,2,{type:T.HalfFloatType,count:2,samples:Math.min(4,renderer.capabilities.maxSamples),depthTexture:new T.DepthTexture(2,2,T.UnsignedIntType)});
 main.textures[1].type=T.UnsignedByteType;
 main.textures[1].minFilter=main.textures[1].magFilter=T.NearestFilter;
 const make=()=>new T.WebGLRenderTarget(2,2,{type:T.HalfFloatType,depthBuffer:false});
 const gi=make(),glints=make(),final=make();
 final.texture.generateMipmaps=true;final.texture.minFilter=T.LinearMipmapLinearFilter;
 const renderSize=new T.Vector2(),px=new T.Vector2(),stacks=Array.from({length:8},()=>new T.Vector4());
 const u={};
 function params(p){for(const [k,v] of Object.entries(p)){if(!u[k])u[k]={value:v};else u[k].value=v}}
 params({base:main.texture,depths:main.depthTexture,detail:main.textures[1],secondary:gi.texture,glow:glints.texture,combined:final.texture,px,steam:vapor.texture,weather:mistNoise(),stacks});
 const quad=new FullScreenQuad(null);
 const shaders=[transport,bright,mixLight,lensPass].map(fragmentShader=>new T.ShaderMaterial({depthTest:false,depthWrite:false,blending:T.NoBlending,uniforms:u,
  vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader}));
 const otherMaterials=new WeakSet();
 function prepare(){
  scene.traverseVisible(o=>{
   if(!o.material)return;
   const m=o.material;
   if(Array.isArray(m)||otherMaterials.has(m)||(m.isMeshStandardMaterial&&!m.transparent))return;
   const old=m.onBeforeCompile;
   m.onBeforeCompile=function(s,r){old.call(this,s,r);recordSurface(s,false)};
   otherMaterials.add(m);m.needsUpdate=true
  })
 }
 function run(i,target){renderer.setRenderTarget(target);quad.material=shaders[i];quad.render(renderer)}
 const lensModel={active:false,focus:new T.Vector3(),aperture:3.5,exposure:0};
 const smoke=options.slice(4);
 const presets={Off:[0],Wisps:smoke.map(el=>+el.defaultValue),Plume:[105,5.5]};
 function readouts(){
  const [density,rise]=smoke.map(el=>+el.value);
  let mode='Custom';
  for(const [name,settings] of Object.entries(presets)){
   const selected=settings.every((value,i)=>+smoke[i].value===value);
   $('smoke'+name).setAttribute('aria-pressed',String(selected));
   if(selected)mode=name
  }
  $('smokeMode').textContent=mode;
  $('smokeDensityValue').textContent=density?density+'%':'Off';
  $('smokeRiseValue').textContent=rise+' in';
  const note=$('smokeNote');
  note.textContent=!density?'':!$('hallSwitch').checked?'Enable Furnace hall to see smoke.':
   !+options[2].value?'Raise Atmosphere to see smoke.':!$('flagMotion').checked?'Banners & steam is paused.':'';
  const warning=$('fieldMistNote');
  warning.textContent=!$('hallSwitch').checked?'Enable Furnace hall to see mist.':
   !+options[2].value?'Raise Atmosphere to see mist.':!$('flagMotion').checked?'Mist movement is paused.':'';
  warning.hidden=!warning.textContent;
  note.hidden=!note.textContent;
  $('steamInfo').hidden=!density||!note.hidden;
  options.forEach((el,i)=>{if(i<3)$(el.id+'Value').textContent=+el.value?el.value+'%':'Off'})
 }
 return {
  lensModel,active:()=>+options[2].value>0&&$('hallSwitch').checked,
  bind(redraw){
   defocus.oninput=()=>{depthLabel();try{localStorage.setItem(depthKey,defocus.value)}catch{}redraw()};
   depthLabel();tiltLabels();
   for(const el of [guard,tilt,...sliders])el.oninput=()=>{tiltChanged();redraw()};
   tilt.onchange=()=>{if(tilt.checked)$('tiltPanel').scrollIntoView({block:'nearest'})};
   $('tiltPanel').ontoggle=()=>{if($('tiltPanel').open)$('tiltPanel').scrollIntoView({block:'nearest'})};
   readouts(); // The hall and motion preferences have now been restored.
   const refresh=()=>{readouts();save();redraw()};
   options.forEach(el=>el.addEventListener('input',refresh));
   for(const id of ['hallSwitch','flagMotion'])$(id).addEventListener('change',readouts);
   for(const [name,settings] of Object.entries(presets)){
    $('smoke'+name).onclick=()=>{
     settings.forEach((value,i)=>smoke[i].value=value);
     refresh()
    }
   }
   $('smokePanel').ontoggle=()=>{
    if($('smokePanel').open)$('smokePanel').scrollIntoView({block:'nearest'})
   }
  },
  reset(){tilt.checked=false;guard.checked=true;for(const el of sliders)el.value=el.defaultValue;tiltChanged();defocus.value=defocus.defaultValue;defocus.oninput();options.forEach(el=>{el.value=el.defaultValue;el.dispatchEvent(new Event('input'))})},
  draw(cam,moving,aoSize,air,cycle){
   const [bleed,mirror,haze]=options.slice(0,3).map(x=>+x.value*.01);
   const [density,smokeRise]=smoke.map(el=>+el.value);
   const fog=$('hallSwitch').checked?haze:0;
   const now=performance.now();
   const t=air.time;
   let count=0;
   if(fog&&density)for(const m of scene.children){
    if(m.userData.entry?.kind!=='tank')continue;
    const a=m.rotation.y,c=Math.cos(a),s=Math.sin(a),x=m.position.x-s*.36,z=m.position.z-c*.36;
    stacks[count++].set(x+c*.85,z-s*.85,x-c*.85,z+s*.85);
    if(count===8)break
   }
   if(count&&moving)vapor.tick(now);
   particles(t,fog,renderer.domElement.height);
   const playDOF=cam.isPerspectiveCamera&&!lensModel.active?+(tilt.checked?power:defocus).value*.01:0;
   const rad=+angle.value*Math.PI/180;
   plane.set(Math.sin(rad),Math.cos(rad),.5-position.value*.01,tilt.checked?width.value*.005:0);
   if(!bleed&&!mirror&&!fog&&!lensModel.active&&!playDOF){renderer.render(scene,cam);return}
   prepare();
   renderer.getDrawingBufferSize(renderSize);
   const scale=Math.min(1,Math.sqrt(4100000/(renderSize.x*renderSize.y)));
   const w=Math.max(2,Math.round(renderSize.x*scale)),h=Math.max(2,Math.round(renderSize.y*scale));
   aoSize.set(w,h);px.set(1/w,1/h);
   if(w!==main.width||h!==main.height){
    main.setSize(w,h);final.setSize(w,h);gi.setSize(Math.ceil(w/2),Math.ceil(h/2));glints.setSize(Math.ceil(w/4),Math.ceil(h/4))
   }
   renderer.setRenderTarget(main);renderer.render(scene,cam);
   const target=lensModel.focus.clone().applyMatrix4(cam.matrixWorldInverse);
   const focusZ=Math.max(cam.near,-target.z);
   const lens=lensModel.active?Math.min(460,(h*.30/lensModel.aperture)*Math.sqrt(25/focusZ)):0;
   if(lensModel.active)$('focusText').textContent=focusZ.toFixed(1)+' in';
   params({nearPlane:cam.near,farPlane:cam.far,parallelView:cam.isOrthographicCamera?1:0,
    invProj:cam.projectionMatrixInverse,proj:cam.projectionMatrix,viewToWorld:cam.matrixWorld,
    keyShadow:sun.shadow.map.depthTexture,shadowSpace:sun.shadow.matrix,depths:main.depthTexture,
    shaftPower:cycle.shafts,beamColour:beam.set(.00097,.00166,.00276).lerp(warmBeam,Math.max(0,1-Math.abs(17-cycle.hour))).lerp(moonBeam,cycle.moon),
    mistColour:mist.setRGB(.24,.3,.36).multiplyScalar(.35+.65*cycle.power/3.02).lerp(cycle.sun,.085).lerp(silverMist,cycle.moon*.62),
    lowMist:+$('fieldMist').value*.01,mistAlpha:+$('mistOpacity').value*.01*Math.min(1,fog),drift:air.drift,roll:air.roll,
    smokeDensity:density*.01,smokeRise,windNow:air.current,windWake:air.wake,windTrail:air.trail,
    tiltPlane:plane,guardPieces:(!tilt.checked||guard.checked)?1:0,
    tableBlur:playDOF*(tilt.checked?Math.min(22,h*.015):Math.min(7,h*.005)),orbitDepth:cam.userData.orbitDepth||50,clockTime:t,haze:fog,mirror,bleed,outletCount:count,focusZ,lens,ev:lensModel.active?Math.pow(2,lensModel.exposure):1});
   run(0,gi);
   if(fog)run(1,glints);
   run(2,final);run(3,null)
  }
 }
}
