import * as T from 'three';

// Compare two depth-tested silhouettes from exactly the same viewpoint.
// Only run on target changes, never as part of the regular render loop.
export function sightPreview(renderer,drawEye,screen){
 const eye=new T.PerspectiveCamera(20,2,.01,130);
 const mask=new T.Scene(),white=new T.ShaderMaterial({
  vertexShader:'varying float y; void main(){y=position.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying float y;void main(){if(y<0.0035)discard;gl_FragColor=vec4(1.);}',
  side:T.DoubleSide
 });
 const black=new T.MeshBasicMaterial({color:0,side:T.DoubleSide});
 const stencil=new T.WebGLRenderTarget(512,256);
 const view=new T.WebGLRenderTarget(screen.width,screen.height,{samples:2});
 view.texture.colorSpace=T.SRGBColorSpace;
 const pixels=new Uint8Array(screen.width*screen.height*4);
 const ctx=screen.getContext('2d');
 function add(source,material){
  const mesh=new T.Mesh(source.geometry,material);
  mesh.matrixAutoUpdate=false;mesh.matrix.copy(source.matrixWorld);mask.add(mesh)
 }
 function count(){
  renderer.render(mask,eye);
  renderer.readRenderTargetPixels(stencil,0,0,512,256,pixels);
  let n=0;
  for(let i=0;i<512*256*4;i+=4)if(pixels[i])n++;
  return n
 }
 return (from,to,target,blockers,hide)=>{
  eye.position.copy(from);eye.lookAt(to);
  const span=Math.max(target.asset.h,2*target.asset.r);
  eye.fov=T.MathUtils.clamp(2*Math.atan(span*.95/from.distanceTo(to))*180/Math.PI,2,115);
  eye.updateProjectionMatrix();
  const old=renderer.getRenderTarget(),auto=renderer.shadowMap.autoUpdate;
  const visible=hide.filter(o=>o.visible);
  try{
   renderer.shadowMap.autoUpdate=false;
   renderer.setRenderTarget(stencil);
   add(target.mini,white);
   const total=count();
   for(const obj of blockers)add(obj,black);
   const seen=count();
   visible.forEach(o=>o.visible=false);
   renderer.setRenderTarget(view);
   drawEye(eye);
   renderer.readRenderTargetPixels(view,0,0,screen.width,screen.height,pixels);
   ctx.putImageData(new ImageData(new Uint8ClampedArray(pixels.buffer),screen.width,screen.height),0,0);
   return total?seen/total:null
  }finally{
   mask.clear();visible.forEach(o=>o.visible=true);
   renderer.setRenderTarget(old);renderer.shadowMap.autoUpdate=auto
  }
 }
}
