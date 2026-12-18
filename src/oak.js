import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

// Smoked oak, with long growth lines and small pores running down the grain.
export function tabletop(){
 const group=new T.Group(),c=document.createElement('canvas');
 c.width=1024;c.height=2048;
 const ctx=c.getContext('2d'),image=ctx.createImageData(c.width,c.height),a=image.data;
 let seed=101;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const bands=Array.from({length:2048},()=>rand()-.5);
 function band(t){const n=Math.floor(t),q=t-n;return bands[n&2047]*(1-q)+bands[(n+1)&2047]*q}
 for(let y=0;y<2048;y++){
  const s=y*Math.PI/1024,turn=3*Math.sin(s)+1.25*Math.sin(3*s)+.3*Math.cos(s*7);
  for(let x=0;x<1024;x++){
   const t=x+turn+Math.sin(x*.063+2*s)*1.4+Math.sin(x*.031-s)*3;
   const pore=band(2*t);
   const v=9*band(t*.0625)+8*band(t*.25)+12*band(t)+7*band(2*t)+11*(rand()-.5)-Math.max(0,pore-.28)*62;
   const i=(y*1024+x)*4;
   a[i]=58+v;a[i+1]=45+v*.88;a[i+2]=39+v*.8;a[i+3]=255
  }
 }
 ctx.putImageData(image,0,0);
 const map=new T.CanvasTexture(c);map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(4,1);
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
 const wood=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.037,roughness:.62});
 const trim=new T.MeshStandardMaterial({color:0x291f1b,roughness:.53});
 const metal=new T.MeshStandardMaterial({color:0x936d46,roughness:.44,metalness:.68});
 function box(w,h,d,x,y,z,r,material){
  const mesh=new T.Mesh(new RoundedBoxGeometry(w,h,d,3,r),material);
  mesh.position.set(x,y,z);mesh.receiveShadow=true;group.add(mesh)
 }
 const top=-.478;
 // Match the underside of the plinth. The grain belongs only on the top.
 box(43.8,1.37,60.8,0,top-.71,0,.28,trim);
 box(43.62,.22,60.62,0,top-.11,0,.1,wood);
 box(43.67,.052,60.67,0,top-.46,0,.02,metal);
 for(const sign of [-1,1]){
  box(.035,.009,59.12,sign*21,top,0,.004,metal);
  box(42,.009,.035,0,top,sign*29.56,.004,metal);
  for(const end of [-1,1]){
   const pin=new T.Mesh(new T.CylinderGeometry(.137,.137,.014,20),metal);
   pin.position.set(21*sign,top,29.56*end);group.add(pin)
  }
 }
 return group
}
