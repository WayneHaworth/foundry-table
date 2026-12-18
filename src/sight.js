import * as T from 'three';

// Compare two depth-tested silhouettes from exactly the same viewpoint.
// Only run on target changes, never as part of the regular render loop.
export function sightPreview(renderer,drawEye,screen){
 const stencilW=512,stencilH=256,stencilCount=stencilW*stencilH;
 const eye=new T.PerspectiveCamera(20,2,.01,130);
 const mask=new T.Scene(),white=new T.ShaderMaterial({
  vertexShader:'varying float y; void main(){y=position.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying float y;void main(){if(y<0.0035)discard;gl_FragColor=vec4(1.);}',
  side:T.DoubleSide
 });
 const black=new T.MeshBasicMaterial({color:0,side:T.DoubleSide});
 const stencil=new T.WebGLRenderTarget(stencilW,stencilH);
 let view=new T.WebGLRenderTarget(screen.width,screen.height,{samples:2});
 view.texture.colorSpace=T.SRGBColorSpace;
 const maskPixels=new Uint8Array(stencilCount*4);
 const totalMask=new Uint8Array(stencilCount);
 const overlayPixels=new Uint8ClampedArray(stencilCount*4);
 const overlay=document.createElement('canvas');
 overlay.width=stencilW;overlay.height=stencilH;
 const octx=overlay.getContext('2d');
 let viewPixels=new Uint8Array(screen.width*screen.height*4);
 const ctx=screen.getContext('2d');
 const savedClear=new T.Color();
 function add(source,material){
  const mesh=new T.Mesh(source.geometry,material);
  mesh.matrixAutoUpdate=false;mesh.matrix.copy(source.matrixWorld);mask.add(mesh)
 }
 function sample(record){
  renderer.render(mask,eye);
  renderer.readRenderTargetPixels(stencil,0,0,stencilW,stencilH,maskPixels);
  let n=0;
  for(let p=0,i=0;p<stencilCount;p++,i+=4){
   const on=maskPixels[i]?1:0;
   if(record)totalMask[p]=on;
   if(on)n++;
  }
  return n
 }
 function drawOccluded(){
  let any=false;
  for(let y=0;y<stencilH;y++){
   for(let x=0;x<stencilW;x++){
    const p=y*stencilW+x,i=p*4;
    if(totalMask[p]&&!maskPixels[i]){
     any=true;
     const edge=x===0||x===stencilW-1||y===0||y===stencilH-1||
      !totalMask[p-1]||!totalMask[p+1]||!totalMask[p-stencilW]||!totalMask[p+stencilW]||
      maskPixels[i-4]||maskPixels[i+4]||maskPixels[i-stencilW*4]||maskPixels[i+stencilW*4];
     overlayPixels[i]=edge?148:92;
     overlayPixels[i+1]=edge?236:212;
     overlayPixels[i+2]=255;
     overlayPixels[i+3]=edge?224:58;
    }else{
     overlayPixels[i+3]=0;
    }
   }
  }
  if(!any)return;
  octx.putImageData(new ImageData(overlayPixels,stencilW,stencilH),0,0);
  ctx.drawImage(overlay,0,0,screen.width,screen.height)
 }
 return (from,to,target,blockers,hide)=>{
  if(view.width!==screen.width||view.height!==screen.height){
   view.dispose();
   view=new T.WebGLRenderTarget(screen.width,screen.height,{samples:2});
   view.texture.colorSpace=T.SRGBColorSpace;
   viewPixels=new Uint8Array(screen.width*screen.height*4);
  }
  eye.position.copy(from);eye.lookAt(to);
  const span=Math.max(target.asset.h,2*target.asset.r);
  eye.fov=T.MathUtils.clamp(2*Math.atan(span*.95/from.distanceTo(to))*180/Math.PI,2,115);
  eye.updateProjectionMatrix();
  const old=renderer.getRenderTarget(),auto=renderer.shadowMap.autoUpdate;
  renderer.getClearColor(savedClear);
  const savedAlpha=renderer.getClearAlpha();
  const visible=hide.filter(o=>o.visible);
  try{
   renderer.shadowMap.autoUpdate=false;
   renderer.setClearColor(0,0);
   renderer.setRenderTarget(stencil);
   add(target.mini,white);
   const total=sample(true);
   for(const obj of blockers)add(obj,black);
   const seen=sample(false);
   renderer.setClearColor(savedClear,savedAlpha);
   visible.forEach(o=>o.visible=false);
   renderer.setRenderTarget(view);
   drawEye(eye);
   renderer.readRenderTargetPixels(view,0,0,screen.width,screen.height,viewPixels);
   ctx.putImageData(new ImageData(new Uint8ClampedArray(viewPixels.buffer),screen.width,screen.height),0,0);
   if(total&&seen<total)drawOccluded();
   return total?seen/total:null
  }finally{
   mask.clear();visible.forEach(o=>o.visible=true);
   renderer.setClearColor(savedClear,savedAlpha);
   renderer.setRenderTarget(old);renderer.shadowMap.autoUpdate=auto
  }
 }
}
