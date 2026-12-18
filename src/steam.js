import * as T from 'three';

// Three's scene stays in WebGL. Only the small, local density field crosses
// the API boundary. One asynchronous transfer at a time avoids blocking play.
const W=64,H=64,D=32;
const evolve=`
struct Clock { now:f32, dt:f32, first:f32, pad:f32 };
@group(0) @binding(0) var old:texture_3d<f32>;
@group(0) @binding(1) var linearFilter:sampler;
@group(0) @binding(2) var nextField:texture_storage_3d<rgba8unorm,write>;
@group(0) @binding(3) var<uniform> tick:Clock;
@compute @workgroup_size(4,4,4)
fn step(@builtin(global_invocation_id) id:vec3u){
 let p=(vec3f(id)+.5)/vec3f(64,64,32);
 let t=tick.now;
 let y=p.y;
 let u=p.x*14.0+t*1.6;
 let v=p.z*11.0-t;
 let phase=y*14.-t*4.3;
 let w=vec2f(.033+.064*sin(phase+v)+.046*sin(u+v+phase),
              .048*cos(u+phase)+.053*sin(phase*1.8+u-v));
 let vel=vec3f(w.x,.38+.069*cos(u+v+t),w.y);
 let src=p-vel*tick.dt;
 let a=textureSampleLevel(old,linearFilter,src,0.).r;
 let offset=vec3f(.011,.008,.017);
 let b=textureSampleLevel(old,linearFilter,src+offset,0.).r;
 let c=textureSampleLevel(old,linearFilter,src-offset,0.).r;
 let spread=.063+.093*y;
 let plume=length(p.xz-vec2f(.5)-y*w);
 let vent=exp(-plume*plume/(spread*spread))*(.84+.14*sin(14.*t+u+v));
 let fresh=vent*(1.-smoothstep(.012,.077,y));
 let advected=mix(a,.5*(b+c),.145)*exp(-tick.dt*(.59+.77*y));
 let density=select(max(fresh,advected),vent*exp(-y*3.2),tick.first>0.);
 textureStore(nextField,vec3i(id),vec4f(density,0.,0.,1.));
}`;

export function steamField(){
 const data=new Uint8Array(W*H*D*4);
 // Static initial conditions and an offline fallback for browsers without WebGPU.
 for(let z=0;z<D;z++)for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const v=y/H,d=((x/W-.5)**2+(z/D-.5)**2)/(.065+.095*v)**2;
  data[((z*H+y)*W+x)*4]=Math.floor(235*Math.exp(-d-v*3.2))
 }
 const texture=new T.Data3DTexture(data,W,H,D);
 texture.magFilter=texture.minFilter=T.LinearFilter;texture.needsUpdate=true;
 let busy=false,started=false,advance,previous=0;
 const status=document.getElementById('steamInfo');
 function fallback(){advance=null;status.textContent='Procedural steam'}
 async function start(){
  if(!navigator.gpu)return fallback();
  const adapter=await navigator.gpu.requestAdapter();
  if(!adapter||adapter.info?.isFallbackAdapter)return fallback();
  const device=await adapter.requestDevice();
  device.lost.then(fallback);
  const code=device.createShaderModule({code:evolve});
  const pipeline=await device.createComputePipelineAsync({layout:'auto',compute:{module:code,entryPoint:'step'}});
  const size=[W,H,D],bytes=W*H*D*4;
  const fields=[0,1].map(()=>device.createTexture({size,dimension:'3d',format:'rgba8unorm',
   usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.STORAGE_BINDING|GPUTextureUsage.COPY_SRC}));
  const sampler=device.createSampler({magFilter:'linear',minFilter:'linear'});
  const clock=device.createBuffer({size:16,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
  const read=device.createBuffer({size:bytes,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST});
  const groups=fields.map((f,i)=>device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[
   {binding:0,resource:f.createView()},{binding:1,resource:sampler},{binding:2,resource:fields[1-i].createView()},{binding:3,resource:{buffer:clock}}
  ]}));
  let index=0;
  advance=async now=>{
   const dt=Math.min(.095,(now-previous)*.001);
   device.queue.writeBuffer(clock,0,new Float32Array([now*.001,dt,previous?0:1,0]));
   previous=now;
   const enc=device.createCommandEncoder(),p=enc.beginComputePass();
   p.setPipeline(pipeline);p.setBindGroup(0,groups[index]);p.dispatchWorkgroups(W/4,H/4,D/4);p.end();
   index=1-index;
   enc.copyTextureToBuffer({texture:fields[index]},{buffer:read,bytesPerRow:W*4,rowsPerImage:H},size);
   device.queue.submit([enc.finish()]);
   await read.mapAsync(GPUMapMode.READ);
   data.set(new Uint8Array(read.getMappedRange()));read.unmap();texture.needsUpdate=true;
   status.textContent='WebGPU steam'
  }
 }
 return {texture,tick(now){
  if(!started){started=true;start().catch(fallback)}
  if(!advance||busy||now-previous<48)return;
  busy=true;advance(now).catch(fallback).finally(()=>{busy=false})
 }}
}
