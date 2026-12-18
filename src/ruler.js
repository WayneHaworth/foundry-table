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
  function inset(p,other){
   if(!r)return 0;
   const edge=project(p.clone().lerp(other,Math.min(.5,r/Math.max(.001,a.distanceTo(b)))));
   const centre=project(p);
   return Math.hypot(edge.x-centre.x,edge.y-centre.y)+4
  }
  const left=inset(a,b),right=L-inset(b,a);
  const head=r&&right-left>14?Math.min(11,(right-left)*.4):0;

  // Clean precision dashed vector line + subtle contrast shadow
  c.save();
  c.translate(start.x,start.y);
  c.rotate(angle);
  c.lineCap='butt';
  const drawPath=()=>{
   if(right-left>2){
    c.beginPath();
    c.moveTo(left,0);
    c.lineTo(Math.max(left,right-head+1),0);
    c.stroke()
   }
  };
  c.setLineDash([6,5]);
  c.lineWidth=3.5;c.strokeStyle='rgba(8,12,15,0.45)';drawPath();
  c.lineWidth=1.5;c.strokeStyle='rgba(235,240,244,0.92)';drawPath();
  c.setLineDash([]);
  if(!r){
   for(const x of [0,L]){
    c.lineWidth=3;c.strokeStyle='rgba(8,12,15,0.45)';
    c.beginPath();c.moveTo(x,-6);c.lineTo(x,6);c.stroke();
    c.lineWidth=1.5;c.strokeStyle='rgba(235,240,244,0.92)';
    c.beginPath();c.moveTo(x,-5.5);c.lineTo(x,5.5);c.stroke()
   }
  }else if(head){
   c.fillStyle='rgba(235,240,244,0.95)';
   c.beginPath();
   c.moveTo(right,0);
   c.lineTo(right-head,-head*.42);
   c.lineTo(right-head*.75,0);
   c.lineTo(right-head,head*.42);
   c.closePath();
   c.fill()
  }
  c.restore();

  // Crisp frosted-style pill readout matching the Foundry HUD
  c.font='600 12px Consolas, monospace';
  const tw=c.measureText(text).width;
  const pw=tw+16,ph=22,half=pw/2;
  const clamp=(x,n,max)=>Math.max(n,Math.min(max-n,x));
  let x=start.x+dx/2,y=start.y+dy/2;
  if(r){
   const depth=-b.clone().applyMatrix4(camera.matrixWorldInverse).z;
   const radius=r*camera.projectionMatrix.elements[5]*h/(2*Math.max(.01,depth));
   const offset=radius+half+12;
   if(Math.abs(dx)>Math.max(10,Math.abs(dy)*.55))side=Math.sign(dx);
   if(end.x+offset+half>w-6)side=-1;
   else if(end.x-offset-half<6)side=1;
   x=end.x+side*offset;
   y=end.y;
   if(side*dx<0&&Math.abs(dy)<Math.abs(dx)*.55){
    x=end.x;
    y+=end.y+radius+40<h?radius+22:-radius-22
   }
  }
  x=clamp(x,half+6,w);
  y=clamp(y,ph/2+6,h);
  c.save();
  c.translate(Math.round(x-half)+.5,Math.round(y-ph/2)+.5);
  c.beginPath();c.roundRect(0,0,pw,ph,6);
  c.fillStyle='rgba(14,18,22,0.82)';c.fill();
  c.lineWidth=1;c.strokeStyle='rgba(255,255,255,0.14)';c.stroke();
  c.fillStyle='#f2ede2';
  c.textAlign='center';c.textBaseline='middle';
  c.fillText(text,pw/2,ph/2+.5);
  c.restore()
 }
 return {draw,set(a,b,r=0){
  line=a&&b?{a,b,r}:null;layer.hidden=!line;
  if(!line){layer.textContent='';side=1}
  else draw()
 }}
}
