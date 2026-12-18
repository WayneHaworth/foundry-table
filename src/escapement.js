import recordings from './clockSamples.js';

// Each winding tooth is a short sampled movement. Accents follow the
// hour marks, with a lighter return stroke and less force during fast drags.
export function escapement(ctx){
 const clips=recordings.map(data=>{
  const raw=atob(data),buf=ctx.createBuffer(1,raw.length/2,24000);
  const out=buf.getChannelData(0);
  for(let i=0;i<out.length;i++){
   const s=raw.charCodeAt(i*2)+256*raw.charCodeAt(i*2+1);
   out[i]=(s>32767?s-65536:s)/32768
  }
  return buf
 });
 const bus=ctx.createGain(),cut=ctx.createBiquadFilter();
 cut.type='lowpass';cut.frequency.value=6800;cut.Q.value=.48;
 bus.connect(cut);cut.connect(ctx.destination);
 // Short, soft reflections from the inside of the case.
 for(const [time,level] of [[.013,.12],[.029,.065],[.051,.029]]){
  const delay=ctx.createDelay(.1),gain=ctx.createGain();
  delay.delayTime.value=time;gain.gain.value=level;
  cut.connect(delay);delay.connect(gain);gain.connect(ctx.destination)
 }
 let last=-1,previous=-1;
 return {
  unlock(){if(ctx.state==='suspended')ctx.resume().catch(()=>{})},
  step(from,to,volume,at=ctx.currentTime){
   const a=Math.floor(from/30),b=Math.floor(to/30);
   if(a===b||volume<=0||at-last<.075)return;
   const tooth=to>from?b:b+1,heavy=tooth%2===0;
   let index=(tooth*5+(to>from?0:1))%3;
   if(index===previous)index=(index+1)%3;
   const note=ctx.createBufferSource(),gain=ctx.createGain(),pan=ctx.createStereoPanner();
   note.buffer=clips[index];
   note.playbackRate.value=(heavy?.77:.93)*(from>to?.955:1)+.022*Math.sin(tooth*13);
   const strength=(heavy?.63:.35)*(.62+.38*Math.min(1,(at-last)/.24));
   gain.gain.value=volume*strength*(index===1?1.22:1);
   pan.pan.value=.32*((to-360)/720-1);
   note.connect(gain);gain.connect(pan);pan.connect(bus);note.start(at);
   previous=index;last=at
  }
 }
}
