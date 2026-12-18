import {Vector2} from 'three';

// World XZ, clockwise from the Sluice edge. One unit is five inches of
// smoke travel. The arrow shows where the air goes, even after orbiting.
export function tableWind(){
 const $=id=>document.getElementById(id);
 const direction=$('windDirection'),strength=$('windStrength'),dial=$('windDial');
 const key='foundry.wind.1';
 const target=new Vector2(),current=new Vector2(),wake=new Vector2(),trail=new Vector2();
 const state={time:0,current,wake,trail,drift:new Vector2(),roll:0};
 const mist=$('fieldMist'),opacity=$('mistOpacity');
 const save=()=>{try{localStorage.setItem(key,JSON.stringify([+direction.value,+strength.value,+mist.value,+opacity.value]))}catch{}};
 try{
  const saved=JSON.parse(localStorage.getItem(key));
  if(Array.isArray(saved)&&saved.length>=2&&saved.every(Number.isFinite)){
   direction.value=saved[0];strength.value=saved[1];
   if(Number.isFinite(saved[2]))mist.value=saved[2];
   if(Number.isFinite(saved[3]))opacity.value=saved[3]
  }else{
   const old=JSON.parse(localStorage.getItem('foundry.fx.1'));
   if(Number.isFinite(old?.[6])&&!(old[4]===60&&old[5]===2.5&&old[6]===-2.25)){
    direction.value=old[6]<0?270:90;strength.value=Math.abs(old[6])*20;
    save()
   }
  }
 }catch{}
 function update(){
  const deg=+direction.value,radians=deg*Math.PI/180,pct=+strength.value;
  target.set(Math.sin(radians),-Math.cos(radians)).multiplyScalar(pct*.01);
  $('fieldMistValue').textContent=+mist.value?mist.value+'%':'Off';
  $('mistOpacityValue').textContent=opacity.value+'%';
  $('mistMode').textContent=+mist.value&&+opacity.value?mist.value+'% · '+opacity.value+'%':'Off';
  const sector=Math.round(deg/45)%8;
  const edges=['Sluice','Sluice / West Lock','West Lock','West Lock / Pump Hall','Pump Hall','Pump Hall / Intake','Intake','Intake / Sluice'];
  $('windArrow').setAttribute('transform','rotate('+deg+' 45 45)');
  $('windMode').textContent=pct?'↑↗→↘↓↙←↖'[sector]+' '+deg+'° · '+pct+'%':'Still';
  $('windDirectionValue').textContent=deg+'°';
  $('windStrengthValue').textContent=pct+'%';
  direction.setAttribute('aria-valuetext',deg+' degrees towards '+edges[sector]);
  strength.setAttribute('aria-valuetext',pct+' percent');
  $('windHint').textContent=pct?'Blowing towards '+edges[sector]:'Still air · smoke rises vertically';
  $('windDrift').textContent='Drift from table wind · '+Number((pct*.05).toFixed(2))+' in'
 }
 update();
 let last;
 function sample(now,moving){
  state.paused=!moving;
  const dt=last===undefined?0:Math.min(.15,(now-last)*.001);
  if(moving)state.time+=dt;
  const t=state.time;
  // Slow shared gusts. Older air responds later, both up the plume and
  // down the length of the cloth. Show the settled pose when paused.
  const gust=.87+.093*Math.sin(.83*t)+.037*Math.sin(2.04*t);
  current.copy(target).multiplyScalar(gust);
  if(!moving||last===undefined||!target.lengthSq()){
   wake.copy(current);trail.copy(current)
  }else{
   wake.lerp(current,1-Math.exp(-dt*4.3));
   trail.lerp(wake,1-Math.exp(-dt*1.8))
  }
  // Integrate air travel, so changing the bearing turns the existing
  // clouds instead of rotating the pattern under the miniatures.
  if(moving){
   state.drift.addScaledVector(wake,dt*1.55);
   state.roll+=dt*wake.length()
  }
  last=now;
  return state
 }
 return {sample,active:()=>+strength.value>0,
  reset(){direction.value=direction.defaultValue;strength.value=strength.defaultValue;mist.value=mist.defaultValue;opacity.value=opacity.defaultValue;update();save()},
  bind(redraw){
   direction.oninput=strength.oninput=mist.oninput=opacity.oninput=()=>{update();save();redraw()};
   function aim(e){
    const r=dial.getBoundingClientRect(),x=e.clientX-r.left-r.width*.5,y=e.clientY-r.top-r.height*.5;
    if(x*x+y*y<16)return;
    direction.value=(360+Math.round(Math.atan2(x,-y)*180/Math.PI))%360;
    direction.oninput()
   }
   dial.onpointerdown=e=>{
    if(e.button!==0)return;
    e.preventDefault();dial.setPointerCapture(e.pointerId);aim(e)
   };
   dial.onpointermove=e=>{if(dial.hasPointerCapture(e.pointerId))aim(e)};
   for(const panel of [$('windPanel'),$('fieldMistControls')]){
    panel.ontoggle=()=>{if(panel.open)panel.scrollIntoView({block:'nearest'})}
   }
  }
 }
}
