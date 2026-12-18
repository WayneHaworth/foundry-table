import {Color,Vector3} from 'three';
import {escapement} from './escapement.js';
// A day starts and ends at first light. The duplicate endpoint closes the
// cycle without jumping the sky, the switchgear or the shadow direction.
// hour, phase, environment, sun, sun power, azimuth vector, sky power,
// edge light, edge power, exposure, HDR gain, window power, moonlight, shafts
const stops=[
 [6,'Dawn',0,0xffc089,1.92,[32,10,-13],.46,0x95c5fa,1.08,1.02,.85,.68,0,1.4],
 [9,'Morning',1,0xffe5c7,2.95,[22,32,-15],.57,0xb4d8ff,1.12,.96,1,.06,0,1.05],
 [12,'Midday',1,0xfff8ef,3.5,[3,42,-7],.66,0xc5dcf7,1.25,.94,1.06,0,0,.73],
 [15,'Afternoon',1,0xffdfad,3.28,[-17,34,-10],.5,0xffcf9c,1.22,.95,1,.17,0,.92],
 [17,'Dusk',2,0xffa75e,3.92,[-28,14,-19],.37,0xffb67c,1.38,.98,1,.76,0,1.74],
 [18,'Evening',3,0xffe6cc,3.02,[-17,25,-20],.35,0x96c9fc,1.49,.937,1,1,0,1],
 [21,'Night',4,0x89a6f4,1.14,[-11,22,-26],.2,0x90c1f3,.94,1.09,.77,1.13,0,.72],
 [24,'Midnight',4,0x7798ed,.87,[-2,31,-27],.13,0x839edb,.62,1.14,.67,1.04,0,.61],
 [26,'Moonrise',5,0xa2c6e1,1.08,[9,24,-27],.19,0x95bed7,.82,1.17,.72,0,1,.72],
 [27,'Moonlight',5,0x9cc3e5,1.02,[16,22,-23],.19,0x90bcd8,.84,1.17,.72,0,1,.68],
 [29,'First shift',0,0xaec6ff,1.01,[26,12,-17],.22,0x9ab4ff,.88,1.12,.75,.86,0,.9],
 [30,'Dawn',0,0xffc089,1.92,[32,10,-13],.46,0x95c5fa,1.08,1.02,.85,.68,0,1.4]
];
for(const k of stops){k[3]=new Color(k[3]);k[5]=new Vector3(...k[5]);k[7]=new Color(k[7])}
const clamp=x=>Math.min(1,Math.max(0,x));
export function furnaceClock(){
 const $=id=>document.getElementById(id),host=$('furnace'),dial=$('furnaceTime'),gear=$('clockGear'),menu=$('clockSettings'),play=$('clockPlay'),speed=$('cycleMinutes'),sound=$('clockSound');
 const icon=$('clockToggle');
 // An automatic session starts at dawn. A deliberately paused dial keeps its time.
 const key='foundry.clock.2';
 const volume=$('clockVolume');
 let running=true;
 try{
  const prefs=JSON.parse(localStorage.getItem(key));
  if(prefs?.running===false&&Number.isFinite(prefs.time)){
   dial.value=prefs.time;running=false
  }
  if([5,15,30,60].includes(prefs?.speed))speed.value=prefs.speed;
  if(Number.isFinite(prefs?.volume))volume.value=prefs.volume;
  if(typeof prefs?.sound==='boolean')sound.checked=prefs.sound
 }catch{}
 let minute=+dial.value,lastFrame,paint=()=>{},mechanism;
 const state={sun:new Color(),rim:new Color(),dir:new Vector3()};
 function save(){try{localStorage.setItem(key,JSON.stringify({running,time:minute,speed:+speed.value,sound:sound.checked,volume:+volume.value}))}catch{}}
 const axis=$('clockAxis');
 axis.querySelector('.numerals').innerHTML=['VI','IX','XII','III','VI','IX','XII','III','VI'].map((n,i)=>'<i style="left:'+12.5*i+'%">'+n+'</i>').join('');
 $('clockTicks').setAttribute('d',Array.from({length:97},(_,i)=>'M'+5*i+' 43v-'+(i%12===0?12:i%4===0?8:i%2===0?5:3)).join(''));
 $('skyMarks').innerHTML=Array.from({length:51},(_,i)=>'<circle cx="'+(266+i*83%210)+'" cy="'+(3+i*37%21)+'" r="'+(i%7?.53:.88)+'" fill="#f2e1b3" opacity=".56"/>').join('');
 const header=document.querySelector('header');
 new ResizeObserver(()=>{if(header.offsetHeight)host.style.setProperty('--barHeight',header.offsetHeight+'px')}).observe(header);
 let label='';
 function update(){
  const hour=minute/60;
  let i=0;
  while(i<stops.length-2&&hour>=stops[i+1][0])i++;
  const a=stops[i],b=stops[i+1],x=(hour-a[0])/(b[0]-a[0]),t=x*x*(3-2*x);
  const lerp=k=>a[k]+t*(b[k]-a[k]);
  state.sun.copy(a[3]).lerp(b[3],t);state.rim.copy(a[7]).lerp(b[7],t);
  state.dir.copy(a[5]).lerp(b[5],t);
  Object.assign(state,{env:a[2],next:b[2],mix:t,power:lerp(4),sky:lerp(6),edge:lerp(8),
   exposure:lerp(9),gain:lerp(10),windows:lerp(11),moon:lerp(12),shafts:lerp(13),hour});
  const phase=x<.5?a[1]:b[1],m=Math.round(minute)%1440;
  const time=String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
  if(time+phase!==label){
   label=time+phase;dial.value=Math.round(minute);
   icon.title='Furnace Clock (T) · '+time+' · '+phase;
   $('hourNeedle').setAttribute('transform','rotate('+m*.5+' 12 12)');
   $('minuteNeedle').setAttribute('transform','rotate('+m*6+' 12 12)');
   $('dialTime').textContent=time;$('dialPhase').textContent=phase;
   dial.setAttribute('aria-valuetext',phase+' '+time)
  }
  const night=clamp((hour-18.2)/1.9)*clamp((30-hour)/1.5);
  const hand=$('clockHand');
  hand.style.left=((minute-360)/14.4)+'%';
  hand.style.setProperty('--night',night);hand.style.setProperty('--aura',night>.55?'#81a8ff':'#ffac3e');
  paint()
 }
 function engage(){
  if(!sound.checked||!+volume.value||!window.AudioContext)return;
  try{
   mechanism??=escapement(new AudioContext({latencyHint:'interactive'}));
   mechanism.unlock();
   return mechanism
  }catch{return null}
 }
 function level(){
  volume.disabled=!sound.checked;
  $('clockVolumeValue').textContent=volume.value+'%';
 }
 level();
 volume.oninput=()=>{level();save()};
 volume.onchange=()=>engage()?.step(0,60,+volume.value/100);
 function setRunning(value){
  running=value;lastFrame=performance.now();
  icon.classList.toggle('running',value);
  play.setAttribute('aria-pressed',String(value));
  play.title=value?'Pause cycle':'Start automatic cycle';
  play.setAttribute('aria-label',play.title);
  save()
 }
 function setTime(m){
  if(running)setRunning(false);minute=m;update();save()
 }
 function toggle(show=!document.body.classList.contains('showClock')){
  document.body.classList.toggle('showClock',show);
  icon.setAttribute('aria-expanded',String(show));open(false)
 }
 function open(show){menu.hidden=!show;gear.setAttribute('aria-expanded',String(show))}
 function reset(){
  minute=+dial.defaultValue;
  speed.value=[...speed.options].find(o=>o.defaultSelected).value;
  volume.value=volume.defaultValue;sound.checked=sound.defaultChecked;
  level();setRunning(true);update();open(false)
 }
 dial.oninput=()=>{
  const m=+dial.value;
  if(Math.floor(minute/30)!==Math.floor(m/30))engage()?.step(minute,m,+volume.value/100);
  setTime(m)
 };
 dial.onpointerdown=()=>{if(running)setRunning(false);engage()};
 dial.ondblclick=$('dialRead').onclick=$('evening').onclick=()=>{setTime(1080);open(false)};
 play.onclick=()=>setRunning(!running);
 gear.onclick=()=>open(menu.hidden);
 speed.onchange=save;
 sound.onchange=()=>{level();save()};
 document.addEventListener('pointerdown',e=>{
  if(!host.contains(e.target)&&!icon.contains(e.target))toggle(false);
  else if(!menu.contains(e.target)&&!gear.contains(e.target))open(false)
 },true);
 document.addEventListener('keydown',e=>{
  if(e.target.matches?.('#layoutSeed,#detailSeed'))return;
  if(e.key==='Escape'&&!menu.hidden){open(false);gear.focus();e.stopPropagation();return}
  if(e.key==='Escape'&&document.body.classList.contains('showClock')){toggle(false);icon.focus({preventScroll:true});e.stopPropagation();return}
  if(['v','m'].includes(e.key.toLowerCase())&&!e.ctrlKey&&!e.metaKey&&!e.altKey)toggle(false);
  if(e.key.toLowerCase()==='t'&&!e.repeat&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&e.target!==speed){
   toggle()
  }
 },true);
 icon.onclick=()=>toggle();
 document.addEventListener('visibilitychange',()=>{lastFrame=performance.now()});
 setRunning(running);update();
 return {state,reset,bind(fn){paint=fn;lastFrame=performance.now()},advance(now){
  if(!running||document.hidden||now-lastFrame<48)return;
  minute=360+(minute-360+(now-lastFrame)*1440/(+speed.value*60000))%1440;
  lastFrame=now;update();
 }}
}
