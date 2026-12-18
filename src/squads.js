import * as T from 'three';

export function createSquadLinks(scene){
 const okMat=new T.LineDashedMaterial({
  transparent:true,opacity:.62,depthWrite:false,dashSize:.14,gapSize:.16
 });
 const badMat=new T.LineDashedMaterial({
  color:'#ff4747',transparent:true,opacity:.92,depthWrite:false,dashSize:.14,gapSize:.14
 });
 const group=new T.Group();
 group.visible=false;
 group.renderOrder=3;
 scene.add(group);
 let lastKey='';
 function buildMST(nodes){
  if(nodes.length<2)return [];
  const used=new Array(nodes.length).fill(false);
  used[0]=true;
  const edges=[];
  for(let k=1;k<nodes.length;k++){
   let bi=-1,bj=-1,bd=Infinity;
   for(let i=0;i<nodes.length;i++)if(used[i]){
    for(let j=0;j<nodes.length;j++)if(!used[j]){
     const d=nodes[i].p.distanceTo(nodes[j].p);
     if(d<bd){bd=d;bi=i;bj=j}
    }
   }
   if(bi>=0){used[bj]=true;edges.push([nodes[bi],nodes[bj]])}
  }
  return edges
 }
 return {
  show(nodes,colorHex){
   if(nodes.length<2){this.hide();return}
   const key=colorHex+'|'+nodes.map(n=>`${n.p.x.toFixed(2)},${n.p.y.toFixed(2)},${n.p.z.toFixed(2)},${n.r.toFixed(2)}`).join(';');
   okMat.color.set(colorHex);
   if(key!==lastKey){
    lastKey=key;
    for(const c of group.children)c.geometry.dispose();
    group.clear();
    for(const [a,b] of buildMST(nodes)){
     const gap=a.p.distanceTo(b.p)-a.r-b.r;
     const geom=new T.BufferGeometry().setFromPoints([a.p,b.p]);
     const line=new T.Line(geom,gap>2.02?badMat:okMat);
     line.computeLineDistances();
     line.renderOrder=3;
     group.add(line)
    }
   }
   group.visible=true
  },
  hide(){
   group.visible=false;
   lastKey=''
  }
 }
}
