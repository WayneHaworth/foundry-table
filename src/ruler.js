import {chalkPaper} from './chalk.js';

// Small hand-lettered strokes in a 10 × 16 unit box.
const digits={
 '0':'M5 0 C-1 0 -2 16 4 16 C11 16 12 0 5 0Z',
 '1':'M2 4 L6 0 L5 16 M1 16 L9 16',
 '2':'M0 4 Q2 -1 6 0 Q12 1 7 8 L0 16 L10 15',
 '3':'M0 2 Q5 -1 9 1 L4 7 Q11 6 9 12 Q7 18 0 15',
 '4':'M7 0 L0 10 L10 10 M8 4 L7 16',
 '5':'M10 0 L2 1 L1 8 C12 3 11 19 0 15',
 '6':'M9 0 Q2 1 0 11 C-1 18 9 18 9 11 Q8 5 1 9',
 '7':'M0 1 L10 0 L3 16 M3 8 L8 8',
 '8':'M6 0 C-2 0 0 6 5 8 C13 11 8 17 3 16 C-3 15 0 10 5 8 Q14 2 6 0Z',
 '9':'M9 7 C10 -4 -1 -1 0 6 Q1 12 9 6 L4 16',
 '.':'M1 15 l.1 .6',
 '″':'M2 0 l-1 4 M7 0 l-1 4'
};
// Stamp the same dry pigment as the resting trail. Build once so dragging
// changes the measurement without resampling the chalk grain each frame.
const letters={};
for(const [k,v] of Object.entries(digits)){
 letters[k]=chalkPaper(54,72,k.charCodeAt(0),stroke=>{
  const path=new Path2D();
  path.addPath(new Path2D(v),new DOMMatrix().translate(12,12).scale(3));
  stroke(path)
 })
}
const dashes=Array.from({length:6},(_,i)=>chalkPaper(48,16,319+i*43,stroke=>{
 stroke([[4,8],[21,7+i%3],[44,8]])
}));
const tip=chalkPaper(52,62,104,stroke=>{
 stroke([[3,31],[47,31]]);stroke([[7,8],[47,31],[7,52]])
});
const advance=k=>k==='.'?7:k==='″'?10:14;

export function chalkRuler(layer,table,camera){
 const c=layer.getContext('2d');
 let line=null,side=1;
 function draw(){
  if(!line)return;
  const {a,b,r}=line,rect=table.getBoundingClientRect(),w=rect.width,h=rect.height;
  const scale=Math.min(2,devicePixelRatio||1);
  const width=Math.round(w*scale),height=Math.round(h*scale);
  if(!w||!h)return;
  if(layer.width!==width||layer.height!==height){layer.width=width;layer.height=height}
  Object.assign(layer.style,{left:rect.left+'px',top:rect.top+'px',width:w+'px',height:h+'px'});
  c.setTransform(scale,0,0,scale,0,0);c.clearRect(0,0,w,h);
  const project=p=>{
   const v=p.clone().project(camera);
   return {x:(1+v.x)*w/2,y:(1-v.y)*h/2}
  };
  const start=project(a),end=project(b);
  const dx=end.x-start.x,dy=end.y-start.y,L=Math.hypot(dx,dy),angle=Math.atan2(dy,dx);
  const text=a.distanceTo(b).toFixed(2)+'″';
  layer.textContent=text;layer.setAttribute('aria-label',text);
  const size=Math.min(1.22,Math.max(.95,h/730));
  const half=[...text].reduce((n,k)=>n+advance(k),0)*size/2;
  // Project the base edges independently so an angled view still meets both rims.
  function inset(p,other){
   if(!r)return 0;
   const edge=project(p.clone().lerp(other,Math.min(.5,r/Math.max(.001,a.distanceTo(b)))));
   const centre=project(p);
   return Math.hypot(edge.x-centre.x,edge.y-centre.y)+4
  }
  const left=inset(a,b),right=L-inset(b,a),mid=L/2;
  const horizontal=Math.abs(dx)<Math.abs(dy)*.58;
  const gap=horizontal?22:half+8;
  const fits=!r&&mid-gap>left+12&&mid+gap<right-16;
  const pitch=Math.max(.43,Math.min(.65,L/Math.max(.01,a.distanceTo(b))/150));
  c.imageSmoothingQuality='high';c.globalAlpha=.9;
  function stamp(image,x,y,w,h){
   c.drawImage(image,x,y,w,h);
   c.drawImage(image,x+.38,y+.48,w,h)
  }
  c.save();c.translate(start.x,start.y);c.rotate(angle);
  function dash(x,to){
   for(let i=0;x<to-3;i++){
    const width=Math.min(to-x,pitch*(36+(i*13)%12));
    stamp(dashes[i%dashes.length],x,-8*pitch,width,16*pitch);
    x+=width+pitch*9
   }
  }
  const head=r&&right-left>14?Math.min(46*pitch,(right-left)*.45):0;
  if(fits){dash(left,mid-gap);dash(mid+gap,right-head)}
  else dash(left,right-head);
  if(!r){
   c.rotate(Math.PI/2);
   for(const x of [0,L])stamp(dashes[1],-8,-x-3,16,6)
  }else if(head){
   stamp(tip,right-head,-head*.6,head,head*1.2)
  }
  c.restore();
  const clamp=(x,n,max)=>Math.max(n,Math.min(max-n,x));
  const labelAngle=horizontal||!fits?0:dx<0?angle-Math.sign(angle)*Math.PI:angle;
  let x=start.x+dx/2,y=start.y+dy/2;
  if(r){
   // Keep the distance just outside the landing ring, clear of the lifted figure.
   const depth=-b.clone().applyMatrix4(camera.matrixWorldInverse).z;
   const radius=r*camera.projectionMatrix.elements[5]*h/(2*Math.max(.01,depth));
   const offset=radius+half+12;
   // Keep the same side through small changes in direction.
   if(Math.abs(dx)>Math.max(10,Math.abs(dy)*.55))side=Math.sign(dx);
   if(end.x+offset+half>w-6)side=-1;
   else if(end.x-offset-half<6)side=1;
   x=end.x+side*offset;
   y=end.y;
   if(side*dx<0&&Math.abs(dy)<Math.abs(dx)*.55){
    x=end.x;
    y+=end.y+radius+40<h?radius+22:-radius-22
   }
  }else if(!fits){
   if(horizontal||L<16){
    const offset=half+16;
    x+=x+offset+half<w?offset:-offset
   }else{
    const offset=Math.abs(dy)/2+24;
    y+=y+offset<h-15?offset:-offset
   }
  }
  c.save();c.translate(clamp(x,half+6,w),clamp(y,17+Math.abs(Math.sin(labelAngle))*half,h));
  c.rotate(labelAngle);c.translate(-half,-8*size);c.scale(size,size);c.transform(1,0,-.075,1,1,0);
  for(const k of text){stamp(letters[k],-4,-4,18,24);c.translate(advance(k),0)}
  c.restore()
 }
 return {draw,set(a,b,r=0){
  line=a&&b?{a,b,r}:null;layer.hidden=!line;
  if(!line){layer.textContent='';side=1}
  else draw()
 }}
}
