import * as T from 'three';
import {furnaceClock} from './clock.js';
import {tableWind} from './wind.js';
import {glassLight} from './inscriptions.js';
import {recordSurface,createEffects} from './effects.js';
import {backdrop,lightPars,localLight,gatherLights,hallUniforms,drape} from './hall.js';
import {GTAOPass} from 'three/addons/postprocessing/GTAOPass.js';

// A linear, high dynamic range reflection stage, separate from the visible board.
// Tinted overhead diffusers and light strips give metal a moving specular edge.
function makeStage(pm,mode){
 const studio=new T.Scene();
 studio.background=new T.Color().setRGB(.045,.056,.082);
 const panel=(x,y,z,w,h,r,g,b)=>{
  const light=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({
   color:new T.Color().setRGB(r,g,b),side:T.DoubleSide,toneMapped:false
  }));
  light.position.set(x,y,z);light.lookAt(0,0,0);studio.add(light)
 };
 panel(0,-6,0,90,90,.11,.072,.053);
 panel(-5,7,3,6.7,4.1,5.8,5.35,4.68);
 panel(2,5,-6,7.9,1.25,4.4,5.7,8.9);
 panel(6,1,1,1.5,5.1,1.5,1.93,2.4);
 panel(-6,1,-2,.52,5.2,5.4,2.05,.58);
 panel(1,2,7,5,3,.65,.67,.71);
 panel(0,8,0,5,5,.62,.69,.76);
 // Six reflection probes, in linear light. Their emitters occupy different
 // parts of the room, so highlights travel when the probes crossfade.
 if(mode!==3){
  const colours=[
   [[.11,.18,.3],[.08,.08,.13],[1.1,1.86,3.62],[2,3,6],[7,3.1,1],[.55,.78,1.7],[.62,.78,1.14],[.56,.93,1.7]],
   [[.17,.22,.32],[.16,.135,.11],[3.6,4.4,5.8],[4,5.1,7.3],[2.7,3.2,4.6],[2.1,2.35,2.8],[1.45,1.55,1.88],[6.1,6.55,7.2]],
   [[.11,.061,.065],[.16,.065,.021],[4.9,1.5,.5],[4.8,2.2,1.4],[1.1,1.1,1.8],[14,3.5,.44],[.58,.47,.55],[.65,.6,.82]],
   null,
   [[.019,.028,.07],[.094,.036,.008],[.56,.91,2.02],[1.2,2.2,5.3],[.42,.52,.99],[5.2,1.35,.14],[.14,.21,.5],[.35,.49,1.4]],
   [[.031,.062,.094],[.031,.038,.045],[.42,.87,1.24],[1.1,2.1,3.1],[.32,.55,.79],[1.35,2.7,3.45],[.17,.34,.46],[.31,.61,.93]]
  ][mode];
  studio.background.setRGB(...colours[0]);
  studio.children.forEach((p,i)=>p.material.color.setRGB(...colours[i+1]));
  if(mode===1||mode===0)for(let i=-1;i<=1;i++)panel(6,3.4,i*1.67,1.05,5.6,3.55,4.63,6.2);
  if(mode===2)panel(-5,2,-3,3.4,1.25,12,4.2,.84);
  if(mode===4)for(let i=-1;i<=1;i++)panel(i*2,1,-7,.28,2.75,5,1.35,.028);
  if(mode===5)panel(3,5,-6,2.9,1.8,2.1,3.3,4.45)
 }
 const stage=pm.fromScene(studio,.024,.1,100);
 studio.children.forEach(x=>{x.geometry.dispose();x.material.dispose()});
 return stage.texture
}

export function lightTable(renderer,scene,camera,sun,rim,sky){
 const clock=furnaceClock(),back=backdrop(),hall=document.getElementById('hallSwitch'),motion=document.getElementById('flagMotion');
 motion.checked=!matchMedia('(prefers-reduced-motion: reduce)').matches;
 const capable=renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float');
 renderer.toneMapping=T.ACESFilmicToneMapping;
 renderer.toneMappingExposure=.89;
 const stages=[];
 if(capable){
  const pm=new T.PMREMGenerator(renderer);
  for(let i=0;i<6;i++)stages.push(makeStage(pm,i));
  pm.dispose();scene.environment=stages[3]
 }
 const wind=tableWind();
 const fx=capable?createEffects(renderer,scene,sun):null;
 const uniforms={
  otherProbe:{value:stages[3]},probeBlend:{value:0},
  uOcclusion:{value:null},uScreen:{value:new T.Vector2()},uShade:{value:0}
 };
 const patched=new WeakSet();
 // Inject at the lighting stage, so we retain native MSAA, emitted light,
 // the canvas alpha channel and the miniature's own baked cavity information.
 function receive(m){
  if(patched.has(m))return;
  const previous=m.onBeforeCompile,key=m.customProgramCacheKey();
  const keepSharp=!!(m.userData.miniature||m.userData.tablePiece);
  m.customProgramCacheKey=()=>key+'-indirect'+(keepSharp?'-piece':'');
  m.onBeforeCompile=function(s,r){
   previous.call(this,s,r);
   if(fx)recordSurface(s,true,keepSharp);
   Object.assign(s.uniforms,uniforms,hallUniforms);
   if(capable){
    const ibl=T.ShaderChunk.envmap_physical_pars_fragment.replaceAll('textureLod( envMap,','blendProbe(');
    s.fragmentShader=s.fragmentShader.replace('#include <envmap_physical_pars_fragment>',`
     #ifdef USE_ENVMAP
     uniform samplerCube otherProbe;
     uniform float probeBlend;
     vec4 blendProbe(vec3 dir,float level){
      vec4 a=textureLod(envMap,dir,level);
      if(probeBlend<=0.)return a;
      return mix(a,textureLod(otherProbe,dir,level),probeBlend);
     }
     #endif
    `+ibl)
   }
   s.vertexShader='varying vec3 foundryWorld;\n'+s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nfoundryWorld=(modelMatrix*vec4(transformed,1.)).xyz;');
   s.fragmentShader=(m.userData.miniature?'#define FOUNDRY_MINI\n':'')+lightPars+s.fragmentShader.replace('#include <lights_fragment_end>','#include <lights_fragment_end>\n'+localLight);
   s.fragmentShader='uniform sampler2D uOcclusion;uniform vec2 uScreen;uniform float uShade;\n'+s.fragmentShader.replace('#include <aomap_fragment>',`#include <aomap_fragment>
    if(uShade>0.){
     float vis=texture2D(uOcclusion,gl_FragCoord.xy/uScreen).r;
     float occ=clamp((1.-vis)*uShade,0.,.94);
     reflectedLight.indirectDiffuse*=1.-occ;
     reflectedLight.indirectSpecular*=1.-occ*.91;
     reflectedLight.directDiffuse*=1.-occ*.24;
    }`);
  };
  m.needsUpdate=true;patched.add(m)
 }

 const pass=capable?new GTAOPass(scene,camera,16,16,undefined,
  {radius:1.12,thickness:1.65,distanceExponent:1.65,distanceFallOff:1,scale:1.45,samples:18},
  {radius:4,depthPhi:.18,normalPhi:7,lumaPhi:8,samples:12}):null;
 if(pass)pass.output=GTAOPass.OUTPUT.Off;
 function occlude(){
  const size=renderer.getDrawingBufferSize(uniforms.uScreen.value);
  const factor=Math.min(1,Math.sqrt(2300000/(size.x*size.y)));
  const w=Math.round(size.x*factor),h=Math.round(size.y*factor);
  if(w!==pass.width||h!==pass.height)pass.setSize(w,h);
  // Keep overlays, hitboxes, tool previews and contact decals out of the depth prepass.
  const hidden=[];
  scene.traverseVisible(o=>{
   if(!o.isMesh)return;
   const m=o.material;
   if(!Array.isArray(m)&&(!m.isMeshStandardMaterial||m.transparent)){
    o.visible=false;hidden.push(o);return
   }
   if(Array.isArray(m))m.forEach(receive);else receive(m)
  });
  const shadows=renderer.shadowMap.enabled;
  try{
   renderer.shadowMap.enabled=false;
   pass.render(renderer,null,null);
   uniforms.uOcclusion.value=pass.gtaoMap
  }finally{
   renderer.setRenderTarget(null);
   renderer.shadowMap.enabled=shadows;
   hidden.forEach(o=>o.visible=true)
  }
 }
 const $=id=>document.getElementById(id);
 const ao=$('ambient'),light=$('reflection'),panel=$('lightPanel'),toggle=$('lightToggle');
 const key='foundry.sluice.lighting.1';
 try{
  const [a,l,h,b]=JSON.parse(localStorage.getItem(key))||[];
  if(typeof h==="boolean")hall.checked=h;if(typeof b==="boolean")motion.checked=b;
  if(Number.isFinite(a)&&Number.isFinite(l)){ao.value=a;light.value=l}
 }catch{}
 if(!capable){ao.value=light.value=0;ao.disabled=light.disabled=$('resetLight').disabled=true;$('lightHelp').textContent='HDR and ambient occlusion require floating-point render targets.'}
 const studioOffset=new T.Vector3(-4,7,35);
 const veil=document.createElement('div');veil.id='hallSky';back.after(veil);
 function update(){
  hallUniforms.foundryOn.value=hall.checked?1:0;
  back.hidden=!hall.checked;
  const d=clock.state,active=hall.checked;
  if(capable){
   scene.environment=stages[d.env];uniforms.otherProbe.value=stages[d.next];uniforms.probeBlend.value=d.mix
  }
  scene.environmentIntensity=+light.value*(active?.0066:.0068)*d.gain;
  sun.color.copy(d.sun);sun.position.copy(d.dir);sun.intensity=d.power;
  sky.intensity=d.sky;rim.color.copy(d.rim);rim.position.set(-21,10,10);rim.intensity=d.edge;
  renderer.toneMappingExposure=d.exposure;
  if(!active){
   sun.position.add(studioOffset);sun.intensity*=2.36/3.02;sky.intensity*=.54/.35;
   rim.position.set(8,10,-12);rim.intensity*=1.44/1.49;renderer.toneMappingExposure*=.89/.937
  }
  hallUniforms.breaker.value.set(d.windows,d.moon,d.hour);
  const day=Math.max(0,1-d.windows),night=Math.max(0,Math.min(1,(d.hour-18)/3,(30-d.hour)/3));
  const warm=Math.max(0,Math.min(1,(d.hour-14)/3,18-d.hour));
  const cool=Math.max(0,Math.min(1,(16-d.hour)/7,(d.hour-3)/3),Math.min(1,(d.hour-28)/2));
  veil.hidden=!active;
  veil.style.setProperty('--warm',warm*.83);
  veil.style.setProperty('--cool',cool*.76+day*.28*(1-d.moon));
  back.style.filter='blur(1.5px) brightness('+(1+day*.87*(1-d.moon)-night*.29-d.moon*.1)+') saturate('+(1-day*.54-d.moon*.14-warm*.34)+')';
  uniforms.uShade.value=+ao.value*.012;
  $('ambientValue').textContent=+ao.value?ao.value+'%':'Off';
  $('reflectionValue').textContent=+light.value?light.value+'%':'Off'
 }
 update();
 const open=show=>{panel.hidden=!show;toggle.setAttribute('aria-expanded',String(show))};
 toggle.onclick=()=>open(panel.hidden);
 document.addEventListener('pointerdown',e=>{if(!$('lights').contains(e.target))open(false)});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden){e.stopPropagation();open(false);toggle.focus()}},true);
 return {
  lens:fx?.lensModel,
  drawSight(eye){
   const shade=uniforms.uShade.value;
   uniforms.uShade.value=Math.min(shade,.32);
   try{renderer.render(scene,eye)}finally{uniforms.uShade.value=shade}
  },
  bind(redraw){
   clock.bind(()=>{update();redraw()});
   wind.bind(redraw);
   if(fx)fx.bind(redraw);
   else{
    for(const id of ['macro','bounce','specular','air','fieldDepth','tiltEnabled','tiltGuard','tiltPosition','tiltAngle','tiltPower','tiltWidth','smokeDensity','smokeRise','smokeOff','smokeWisps','smokePlume'])$(id).disabled=true;
    $('smokePanel').hidden=true;
    $('fieldMistControls').hidden=true;
    $('matGrain').addEventListener('input',redraw)
   }
   function apply(){
    update();redraw();
    try{localStorage.setItem(key,JSON.stringify([+ao.value,+light.value,hall.checked,motion.checked]))}catch{}
   }
   ao.oninput=light.oninput=hall.onchange=motion.onchange=apply;
   let previous=0;
   function flutter(t){
    requestAnimationFrame(flutter);
    clock.advance(t);
    if(!document.hidden&&motion.checked&&t-previous>=45&&(fx?.active()||wind.active()&&scene.children.some(o=>['deck','tower','arch'].includes(o.userData.entry?.kind)))){
     previous=t;redraw()
    }
   }
   requestAnimationFrame(flutter);
   $('resetLight').onclick=()=>{ao.value=ao.defaultValue;light.value=light.defaultValue;hall.checked=hall.defaultChecked;motion.checked=!matchMedia('(prefers-reduced-motion: reduce)').matches;wind.reset();clock.reset();fx?.reset();apply()}
  },
  draw(cam,contact){
   const air=wind.sample(performance.now(),motion.checked);
   glassLight(hallUniforms.breaker.value.x);
   drape(scene,air,cam,renderer.domElement.height);
   gatherLights(scene);
   if(!pass||!uniforms.uShade.value)scene.traverseVisible(o=>{
    if(o.isMesh)for(const m of Array.isArray(o.material)?o.material:[o.material])if(m.isMeshStandardMaterial&&!m.transparent)receive(m)
   });
   if(pass&&uniforms.uShade.value>0)occlude();
   contact.opacity=pass?1-.85*Math.min(uniforms.uShade.value,1):1;
   if(fx)fx.draw(cam,motion.checked,uniforms.uScreen.value,air,clock.state);else renderer.render(scene,cam)
  }
 }
}
