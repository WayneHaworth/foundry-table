import * as T from 'three';
import {tableWind} from './wind.js';
import {recordSurface,createEffects} from './effects.js';
import {backdrop,lightPars,localLight,gatherLights,hallUniforms,drape} from './hall.js';
import {GTAOPass} from 'three/addons/postprocessing/GTAOPass.js';

// A linear, high dynamic range reflection stage, separate from the visible board.
// Tinted overhead diffusers and light strips give metal a moving specular edge.
function makeStage(renderer){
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
 const pm=new T.PMREMGenerator(renderer);
 const stage=pm.fromScene(studio,.024,.1,100);
 studio.children.forEach(x=>{x.geometry.dispose();x.material.dispose()});
 pm.dispose();
 return stage.texture
}

export function lightTable(renderer,scene,camera,sun,rim,sky){
 const back=backdrop(),hall=document.getElementById('hallSwitch'),motion=document.getElementById('flagMotion');
 motion.checked=!matchMedia('(prefers-reduced-motion: reduce)').matches;
 const capable=renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float');
 renderer.toneMapping=T.ACESFilmicToneMapping;
 renderer.toneMappingExposure=.89;
 if(capable)scene.environment=makeStage(renderer);
 const wind=tableWind();
 const fx=capable?createEffects(renderer,scene,sun):null;
 const uniforms={
  uOcclusion:{value:null},uScreen:{value:new T.Vector2()},uShade:{value:0}
 };
 const patched=new WeakSet();
 // Inject at the lighting stage, so we retain native MSAA, emitted light,
 // the canvas alpha channel and the miniature's own baked cavity information.
 function receive(m){
  if(patched.has(m))return;
  const previous=m.onBeforeCompile,key=m.customProgramCacheKey();
  m.customProgramCacheKey=()=>key+'-indirect';
  m.onBeforeCompile=function(s,r){
   previous.call(this,s,r);
   if(fx)recordSurface(s,true);
   Object.assign(s.uniforms,uniforms,hallUniforms);
   s.vertexShader='varying vec3 foundryWorld;\n'+s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nfoundryWorld=(modelMatrix*vec4(transformed,1.)).xyz;');
   s.fragmentShader=lightPars+s.fragmentShader.replace('#include <lights_fragment_end>','#include <lights_fragment_end>\n'+localLight);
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
 function occlude(cam){
  const size=renderer.getDrawingBufferSize(uniforms.uScreen.value);
  const factor=Math.min(1,Math.sqrt(2300000/(size.x*size.y)));
  const w=Math.round(size.x*factor),h=Math.round(size.y*factor);
  if(pass.camera!==cam){
   pass.camera=cam;
   pass.gtaoMaterial.defines.PERSPECTIVE_CAMERA=cam.isPerspectiveCamera?1:0;
   pass.gtaoMaterial.needsUpdate=true
  }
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
 function update(){
  hallUniforms.foundryOn.value=hall.checked?1:0;
  back.hidden=!hall.checked;
  scene.environmentIntensity=+light.value*(hall.checked?.0066:.0068);
  sun.color.setHex(hall.checked?0xffe6cc:0xffead1);
  sun.position.set(hall.checked?-17:-21,hall.checked?25:32,hall.checked?-20:15);sun.intensity=hall.checked?3.02:2.36;
  sky.intensity=hall.checked?.35:.54;
  rim.position.set(hall.checked?-21:8,10,hall.checked?10:-12);rim.intensity=hall.checked?1.49:1.44;
  renderer.toneMappingExposure=hall.checked?.937:.89;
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
  bind(redraw){
   wind.bind(redraw);
   if(fx)fx.bind(redraw);
   else{
    for(const id of ['macro','bounce','specular','air','smokeDensity','smokeRise','smokeOff','smokeWisps','smokePlume'])$(id).disabled=true;
    $('smokePanel').hidden=true;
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
    if(!document.hidden&&motion.checked&&t-previous>=45&&(fx?.active()||wind.active()&&scene.children.some(o=>o.userData.entry?.kind==='tower'||o.userData.entry?.kind==='deck'))){
     previous=t;redraw()
    }
   }
   requestAnimationFrame(flutter);
   $('resetLight').onclick=()=>{ao.value=ao.defaultValue;light.value=light.defaultValue;hall.checked=hall.defaultChecked;motion.checked=!matchMedia('(prefers-reduced-motion: reduce)').matches;wind.reset();fx?.reset();apply()}
  },
  draw(cam,contact){
   const air=wind.sample(performance.now(),motion.checked);
   drape(scene,air);
   gatherLights(scene);
   if(!pass||!uniforms.uShade.value)scene.traverseVisible(o=>{
    if(o.isMesh)for(const m of Array.isArray(o.material)?o.material:[o.material])if(m.isMeshStandardMaterial&&!m.transparent)receive(m)
   });
   if(pass&&uniforms.uShade.value>0)occlude(cam);
   contact.opacity=pass?1-.85*Math.min(uniforms.uShade.value,1):1;
   if(fx)fx.draw(cam,motion.checked,uniforms.uScreen.value,air);else renderer.render(scene,cam)
  }
 }
}
