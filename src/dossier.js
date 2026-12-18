import {traits} from './rosters.js';

// Print the same A4 artwork on the table and in the large reading view.
// Coordinates are in 1/6 mm. Live controls sit over their printed labels.
export const W=1782,H=1260;
export function artwork(team,mark,reverse,used){
 const page=document.createElement('canvas');
 page.width=W;page.height=H;
 const c=page.getContext('2d'),hot=[];
 const dark=team.side?'#62251a':'#133a55',fill=team.side?'#9a3724':'#2479a3',accent=team.side?'#ffc24b':'#f5d280';
 const ink='#192931',muted='#475453',paper='#f8f6ed';
 function rect(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
 function text(s,x,y,size,col=ink,bold=false,face='Arial',align='left'){
  c.textBaseline='middle';c.textAlign=align;c.fillStyle=col;
  c.font=(bold?'bold ':'')+size+'px '+face;c.fillText(s,x,y)
 }
 function wrap(s,x,y,w,size=26,dy=32,color=ink,indent=0){
  c.font=size+'px Arial';let line='';
  for(const word of s.split(' ')){
   if(line&&c.measureText(line+' '+word).width>w-indent){
    text(line,x+indent,y,size,color);indent=0;line='';y+=dy
   }
   line+=(line?' ':'')+word
  }
  text(line,x+indent,y,size,color);return y+dy
 }
 function button(act,label,x,y,w,h,value){hot.push({act,label,x,y,w,h,value})}
 rect(0,0,W,H,'#dadbd0');rect(5,5,W-10,H-10,paper);
 rect(28,28,W-56,153,dark);rect(28,28,162,153,fill);
 c.save();c.translate(57,52);c.scale(1.04,1.04);c.fillStyle=accent;c.fill(new Path2D(mark));c.restore();
 text(team.title,225,91,68,paper,true,team.side?'Arial Black':'Cinzel, Georgia, serif');
 text(team.army.toUpperCase()+'    /    SLUICE 07',228,149,24,accent,true);
 text(reverse?'PLAY REFERENCE':'SQUAD ROSTER',1715,84,40,paper,true,'Arial','right');
 const points=team.units.reduce((sum,row)=>sum+row[2],0);
 text(reverse?'GFF   /   v3.6.1     •     SIDE B':points+' PTS     •     SIDE A',1715,142,25,accent,true,'Arial','right');
 if(!reverse){
  for(const [s,x] of [['ACT',50],['UNIT',148],['Q',531],['D',614],['T',695],['WEAPONS',774],['ABILITIES',1370],['PTS',1650]])text(s,x,228,25,dark,true);
  const h=175;
  team.units.forEach(([label,profile,cost,q,d,t,names,gear,skills],i)=>{
   const y=261+i*h;
   if(i%2===0)rect(32,y,W-64,h,team.side?'#eee5da':'#e5eef0');
   rect(32,y,W-64,2,'#9caeab');
   c.strokeStyle=dark;c.lineWidth=3;c.strokeRect(58,y+65,43,43);
   if(used.has(label))text('✓',58,y+85,51,fill,true);
   button('use','Mark '+label+' activated',38,y+25,89,121,label);
   text(label+(names.length>1?' ×3':''),148,y+44,team.side?34:31,dark,true,team.side?'Arial':'Cinzel, Georgia, serif');
   text(profile,148,y+88,26,muted);
   names.forEach((n,j)=>{
    const x=148+j*111;
    const title=names.length===1?'Locate model  ↗':'Find '+(j+1)+' ↗';
    const w=names.length===1?185:101;
    text(title,x,y+133,23,fill,true);rect(x,y+148,w,1,fill);
    button('find',n,x-5,y+109,w+10,51,n)
   });
   for(const [s,x] of [[q+'+',541],[d+'+',624],[t,703],[cost,1678]])text(s,x,y+84,34,dark,true,'Arial','center');
   let line=y+46;
   for(const item of gear.split('|'))line=wrap(item,774,line,560,26,32)+6;
   skills.split('|').forEach((s,k)=>text(s,1370,y+34+36*k,26,ink));
  });
  text('Tick one box per activation.  Q = Quality     D = Defense     T = Tough per model',51,1188,26,muted);
  text('Clear ticks',1125,1188,26,fill,true);
  button('clear','Clear activation ticks',1105,1153,186,70)
 }else{
  const sections=[
   ['Set up','Place two objectives on the ground and one on an accessible platform. Keep them outside deployment and over 9″ apart. Roll off. The winner chooses an edge, deploys first and takes the first turn. Deploy alternately within 6″ of opposite edges on a 36″ board or 12″ on a 48″ board.'],
   ['Alternate activations','Hold and shoot. Advance 6″ and shoot. Rush 12″ without shooting. Charge 12″ into melee. Whoever finishes activating first starts the next round.'],
   ['Attacks','Roll one die per attack. Meet Quality to hit. Defend each hit by rolling Defense or better after subtracting AP. A failed block costs a wound. Remove a model at its Tough value. Finish allocating wounds to an injured rifleman first.'],
   ['Score after four rounds','Check within 3″ at each round end. One side present claims the marker. Both sides make it neutral. An empty marker keeps its owner. Shaken units cannot claim or contest. Most markers after round four wins.']
  ];
  rect(868,213,2,910,'#b0b9b5');let y=228;
  for(const [heading,body] of sections){
   text(heading,56,y,31,dark,true);
   y=wrap(body,56,y+42,767,26,32)+18
  }
  const qy=Math.max(1026,y+8);
  rect(56,qy,5,80,fill);
  text('SLUICE 07    /    '+team.speaker.toUpperCase(),78,qy+10,21,fill,true);
  wrap('“'+team.dispatch+'”',78,qy+46,734,24,29,dark);
  text('Unit and weapon abilities',913,238,33,dark,true);
  y=300;
  for(const [name,description] of Object.entries(traits)){
   if(!team.units.some(row=>(row[7]+'|'+row[8]).includes(name)))continue;
   text(name,913,y,25,ink,true);
   const indent=c.measureText(name).width+18;
   y=wrap('/   '+description,913,y,800,25,30,ink,indent)+16
  }
  text('GFF v3.6.1    /    Open the official guide online  ↗',56,1188,27,fill,true);
  button('guide','Open the official guide online',48,1150,740,76)
 }
 rect(32,1136,W-64,3,fill);
 rect(1345,1151,398,76,dark);
 text(reverse?'FLIP TO ROSTER   ↻':'FLIP TO RULES   ↻',1544,1190,28,paper,true,'Arial','center');
 button('flip','Turn sheet over',1345,1151,398,76);
 return {page,hot}
}
