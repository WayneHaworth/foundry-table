// Choose the structure and the dressings in local space so that rotating
// the camera never swaps a facade. Every three levels use all three frames.
export function dressing(seed,key,blocked,tall,mast){
 let n=seed^Math.imul(key,0x9e3779b1);
 function draw(){
  n=(n+0x6d2b79f5)|0;
  let t=Math.imul(n^(n>>>15),1|n);
  t^=t+Math.imul(t^(t>>>7),61|t);
  return ((t^(t>>>14))>>>0)/4294967296
 }
 const pick=a=>a[Math.floor(draw()*a.length)];
 const styles=['arcade','works','truss'],start=pick([0,1,2]),stride=pick([1,2]);
 const levels=blocked.map((b,i)=>({style:styles[(start+i*stride)%3],parts:[],used:new Set(b)}));
 const top=levels.length-1,motif=pick([0,1,2]),flip=pick([-1,1]);
 const put=(i,part)=>{levels[i].parts.push(part);levels[i].used.add(part.face)};
 const free=(i,face)=>i>=0&&!levels[i].used.has(face);
 // Long standards reserve the bay below them, including its bridge head.
 function standard(face,reverse){
  let i=top;
  while(i>=0&&!free(i,face))i--;
  if(i<0)return false;
  const drop=!reverse&&i>0&&free(i-1,face)&&draw()<.82;
  const high=tall&&i===0;
  const flanking=i>0&&blocked[i-1].has(face);
  const width=flanking?.79:drop?1.19:reverse?.84:pick([.94,1.09]);
  const length=drop?4.46:high?3.26:reverse?1.44:pick([1.68,2.13,2.32]);
  const offset=flip*(flanking?(face%2?1.54:1.91):face%2?.69:1.01);
  put(i,{kind:'flag',face,motif,phase:draw()*6.28,offset,width,length,drop});
  if(drop)levels[i-1].used.add(face);
  return true
 }
 // Give the two broad elevations a focal point. A clear side can carry
 // the standard instead if the entire front is committed to landings.
 const heraldry=mast||top>0||draw()<.64;
 const side=flip===1?1:3;
 if(heraldry){
  if(mast){
   levels[top].parts.push({kind:'flag',face:0,mast:true,offset:flip*2.27,width:.99,length:2.26,phase:draw()*6.28,motif});
  }else if(!standard(0,false)){
   standard(side,false)||standard(4-side,false)
  }
  if(top>0||draw()<.58)standard(2,true)
 }
 // A raised heraldic shield is a different silhouette from hanging cloth.
 for(const face of [0,2]){
  const bays=levels.map((_,i)=>i).filter(i=>free(i,face));
  if(bays.length&&(mast||!heraldry||top>0||draw()<.45))put(pick(bays),{kind:'crest',face})
 }
 const order=['vent','swag','cog'],shift=pick([0,1,2]);
 for(let i=0;i<=top;i++){
  const remaining=[side,4-side,2,0].filter(face=>free(i,face));
  if(remaining.length&&draw()<(levels[i].parts.length?.48:.78)){
   put(i,{kind:order[(i+shift)%3],face:pick(remaining)})
  }
 }
 // Hang one piece in a free bay. A suspended vessel can also share the
 // opposite end of a standard's rail, clear of the fabric and landing.
 const bays=[];
 for(let i=0;i<=top;i++)for(const face of [0,1,3,2]){
  const flag=levels[i].parts.find(p=>p.kind==='flag'&&!p.mast&&p.face===face);
  if(!free(i,face)&&!flag)continue;
  if(i&&blocked[i-1].has(face))continue;
  bays.push({face,i,flag,score:(face===0?5:face===2?0:2)+draw()*2})
 }
 const bay=bays.sort((a,b)=>b.score-a.score)[0];
 if(bay){
  const {i,face,flag}=bay,kind=flag||draw()<.68?'censer':'swag';
  put(i,{kind,face,offset:kind==='swag'?0:flag?-flag.offset:flip*.79,phase:draw()*6.28});
 }
 for(const level of levels)for(const p of level.parts)if(p.kind==='swag'&&p.phase===undefined){p.phase=draw()*6.28;p.offset=0}
 return levels.map(({style,parts})=>({style,parts}))
}

// All fittings use local coordinates relative to the outside lip of the deck.
// Bake the small parts once per design, sharing the same weathered metal finish.
export function makeFittings({cook,box,drum,beam,band,mesh,T,iron,black,amber,edge,green,cream}){
 const bolt=(x,y,z)=>drum(x,y,z,.043,.06,cream,'z',8);
 const vent=cook(()=>{
  box(0,-.36,.065,1.52,.83,.23,black,.046);
  box(0,-.34,.19,1.34,.65,.09,green,.025);
  box(-.12,-.31,.244,.88,.34,.035,black);
  for(let j=0;j<4;j++)box(-.12,-.19-j*.081,.277,.81,.036,.056,edge);
  for(let j=0;j<3;j++)drum(.48,-.2-j*.12,.266,.043,.048,j?iron:0xff952e,'z',10);
  band(0,-.6,.24,1.16,.118);
  for(const x of [-.69,.69])for(const y of [-.09,-.65])bolt(x,y,.188)
 });
 const loops=cook(()=>{
  for(const x of [-1.38,1.38]){
   box(x,-.08,.082,.31,.41,.25,iron,.04);
   box(x,-.22,.12,.33,.076,.25,amber);bolt(x,-.064,.22)
  }
  for(let i=0;i<2;i++){
   const path=t=>[1.36*t,-.21-(.51+.33*i)*(1-t*t),.097+i*.093];
   for(let j=0;j<18;j++)beam(path(j/9-1),path((j+1)/9-1),i?.089:.059,i?black:edge);
   for(const t of [-.58,.36])beam(path(t-.023),path(t+.023),i?.129:.092,amber)
  }
 });
 const cog=cook(()=>{
  box(0,-.15,.06,.48,.52,.19,black,.04);
  for(const x of [-.53,.53]){
   box(x,-.105,.06,.54,.16,.18,edge,.015);
   box(x*.89,-.28,.06,.39,.1,.18,amber);bolt(x*1.24,-.105,.17)
  }
  drum(0,-.28,.15,.39,.2,black,'z',16);
  for(let i=0;i<12;i++){
   const a=i*Math.PI/6;
   box(.373*Math.sin(a),-.28+.373*Math.cos(a),.25,.093,.14,.086,amber,0,-a)
  }
  mesh(new T.TorusGeometry(.325,.047,6,24),cream,0,-.28,.275);
  drum(0,-.28,.28,.232,.061,green,'z',20);
  box(0,-.28,.327,.206,.206,.042,amber,.014,Math.PI/4);
  bolt(0,-.28,.37)
 });
 const crest=cook(()=>{
  const brass=0xbb9467,copper=0x935636;
  function relief(points,z,depth,colour){
   const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
   const g=new T.ExtrudeGeometry(shape,{depth,bevelThickness:.013,bevelSize:.012,bevelSegments:2,steps:1});
   mesh(g,colour,0,-.205,z)
  }
  // Three swept feathers on either side of a spined heater shield.
  for(const sign of [-1,1])for(let i=0;i<3;i++){
   const y=.13-.145*i,r=1.2-.195*i;
   const feather=[[.21,y-.14],[r-.16,y-.018],[r,y+.14],[.21,y+.026]];
   relief(feather.map(([x,y])=>[sign*x,y]),.03,.097,black);
   relief(feather.map(([x,y])=>[sign*x*.975,y*.94]),.126,.045,i===0?brass:copper);
   beam([sign*.35,y-.237,.181],[sign*(r-.145),y-.143,.181],.033,brass)
  }
  const shield=[[-.434,.207],[0,.335],[.434,.207],[.365,-.24],[.259,-.419],[0,-.638],[-.259,-.419],[-.365,-.24]];
  relief(shield,.057,.155,black);
  relief(shield.map(([x,y])=>[.94*x,.94*y]),.209,.048,brass);
  relief(shield.map(([x,y])=>[.795*x,.795*y-.005]),.26,.024,0x70201f);
  relief([[0,.194],[.058,-.034],[.258,-.105],[.059,-.152],[0,-.46],[-.059,-.152],[-.258,-.105],[-.058,-.034]],.289,.052,brass);
  drum(0,-.302,.362,.078,.064,edge,'z',12);
  for(const k of [-1,1])bolt(k*.273,-.108,.303)
 });
 return {vent,loops,cog,crest}
}
