// All storeys terminate at the same slab and column seats. The physics
// shapes, landing coordinates and walkable area therefore stay interchangeable.
export function makeStoreys({T,cook,box,drum,beam,mesh,turn,iron,edge,black,green,ink}){
 const bronze=0x935636,brass=0xbb9467,steel=0x63676a,blue=0x376465,lamp=0xff952e;
 const cache=new Map();
 function cap(h,style){
  box(0,h-.19,0,5.98,.355,4.98,black,.043);
  // Broken seams on the boiler plates, longitudinal treads on the truss.
  const nx=style==='works'?3:6,nz=style==='works'?4:2;
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
   const w=5.78/nx,d=4.78/nz,x=(i+.5-nx*.5)*w,z=(j+.5-nz*.5)*d;
   box(x,h-.01,z,w-.017,.066,d-.017,(i+j)%3?0x535761:0x424751,.018);
   for(const k of [-1,1])drum(x+k*(w/2-.112),h+.023,z+k*(d/2-.112),.038,.008,edge,'y',8)
  }
  for(const a of [-1,1])for(const b of [-1,1]){
   const x=a*2.54,z=b*2.02;
   box(x,h+.057,z,.44,.073,.44,steel,.02);
   box(x,h+.238,z,.185,.38,.185,black,.021);
   box(x,h+.437,z,.246,.072,.246,brass,.018);
   box(x,.115,z,1.055,.23,1.055,black,.046);
   box(x,.271,z,.98,.104,.98,steel,.018)
  }
 }
 function posts(h,works){
  for(const a of [-1,1])for(const b of [-1,1]){
   const x=a*2.54,z=b*2.02;
   if(works){
    box(x,h/2,z,.846,h-.39,.846,green,.069);
    for(const y of [.43,h-.52])box(x,y,z,.957,.194,.957,black,.028);
    for(const y of [.55,h-.64])box(x,y,z,.941,.049,.941,bronze);
    // Copper riser on the corner, clamped to both sides of the pier.
    drum(x+a*.379,h*.5,z+b*.379,.111,h-.57,bronze,'y',12);
    for(const y of [.55,h*.5,h-.57])drum(x+a*.379,y,z+b*.379,.148,.104,edge,'y',12)
   }else{
    drum(x,h/2,z,.347,h-.35,steel,'y',12);
    for(const y of [.41,h-.54]){
     drum(x,y,z,.496,.231,black,'y',8);
     drum(x,y+.036,z,.505,.074,bronze,'y',8)
    }
    for(const side of [-1,1]){
     drum(x+a*.242,h*.5,z+side*.23,.092,h-.9,iron,'y',10);
     drum(x+side*.231,h*.5,z+b*.246,.086,h-.9,black,'y',10)
    }
    if(h>3)for(const y of [1.08,3.32])drum(x,y,z,.406,.118,brass,'y',8);
   }
  }
 }
 function side(h,w,z,works){
  const pier=w/2-.467,mid=h===3?1.36:2.18;
  const bolt=(x,y,d=z+.041,r=.035)=>drum(x,y,d,r,.045,brass,'z',8);
  box(0,h-.041,z-.052,w-.012,.12,.119,edge,.015);
  if(works){
   box(0,h-.233,z-.046,w-.09,.276,.162,blue,.019);
   box(0,h-.392,z-.041,w-.015,.052,.153,bronze);
   for(let i=-2;i<=2;i++){
    const x=i*(w-.25)/5;
    box(x,h-.238,z+.041,(w-.25)/5-.12,.155,.026,black);
    box(x,h-.233,z+.058,(w-.25)/5-.22,.066,.016,green);
    bolt(x+(w-.25)/10,h-.23,z+.053)
   }
  }else{
   // Warren truss with a dark recessed web and paired rolled flanges.
   const n=w===6?14:12,step=(w-.16)/n;
   box(0,h-.29,z-.063,w-.04,.372,.08,ink);
   for(let j=0;j<n;j++){
    const x=-w/2+.08+step*j;
    beam([x,h-(j%2?.425:.125),z+.02],[x+step,h-(j%2?.125:.425),z+.02],.062,steel);
    if(!(j%2))bolt(x,h-.119,z+.064)
   }
   box(0,h-.456,z-.044,w,.075,.225,edge);
   box(0,h-.514,z-.046,w-.012,.054,.107,black)
  }
  for(const a of [-1,1]){
   const x=a*pier;
   if(works){
    // Stepped machined corbels and a ribbed enamel lamp housing.
    for(let i=0;i<3;i++){
     const len=1.11-i*.275;
     box(x-a*(len*.5+.035),h-.49-i*.145,z-.39,len,.164,.33,i===1?bronze:iron,.024)
    }
    box(x,mid,z-.043,.53,1.365,.19,black,.05);
    box(x,mid,z+.041,.389,1.18,.069,bronze,.022);
    box(x,mid,z+.082,.286,1.015,.041,lamp,.018);
    for(let j=-3;j<=3;j++)box(x,mid+j*.15,z+.113,.371,.047,.051,black);
    box(x,mid,z+.128,.038,1.052,.06,iron);
    for(const s of [-1,1])bolt(x,mid+s*.605,z+.069,.042);
    if(h>3)for(let j=0;j<4;j++)box(x,3.12+j*.154,z-.019,.466,.074,.116,black)
   }else{
    // Riveted knee braces terminate outside the central passage.
    const run=w===6?1.36:1.13;
    const bottom=h-(h>3?2.16:1.48);
    for(const [d,t,c] of [[.38,.181,black],[.268,.074,edge]]){
     beam([x-a*.219,bottom,z-d],[x-a*run,h-.475,z-d],t,c)
    }
    box(x-a*run,h-.445,z-.113,.389,.243,.134,iron,.021);
    for(const k of [-1,1])bolt(x-a*run+k*.103,h-.46,z-.028);
    box(x,mid,z-.108,.432,.93,.237,black,.043);
    box(x,mid,z+.013,.296,.768,.049,lamp,.018);
    for(const k of [-1,1]){
     box(x+k*.09,mid,z+.06,.039,.76,.05,bronze);
     box(x,mid+k*.37,z+.039,.415,.097,.098,edge)
    }
    box(x,mid,z+.06,.347,.048,.052,black);
    box(x,h-.29,z+.046,.47,.396,.092,iron,.013);
    for(const k of [-1,1])bolt(x+k*.14,h-.285,z+.101,.046)
   }
  }
 }
 return (style,h)=>{
  const key=style+h;
  if(!cache.has(key))cache.set(key,cook(()=>{
   cap(h,style);posts(h,style==='works');
   for(let i=0;i<4;i++)turn(i*Math.PI/2,()=>side(h,i%2?5:6,i%2?3:2.5,style==='works'))
  }));
  return cache.get(key)
 }
}
