// Fixed Sluice 07 playtest rosters. Each row is an activation, not a sculpt.
export const teams=[
 {side:0,title:'Tithe Guard',army:'Human Defense Force',
  inscription:'Every tenth ingot belongs to the Crown.',
  dispatch:'The ash barge is riding low again. Shut the lock before she clears the yard.',
  speaker:'Lock Sergeant',units:[
  ['Lock Sergeant','Company Leader',100,4,5,9,['Sergeant'],'Pistol · 12″ A2 Assault|Hand weapon · A6','Hero|Hold the Line'],
  ['Rifle section','Infantry Squad',85,5,5,3,['Rifleman','Rifleman Aiming','Rifleman Kneeling'],'Battle rifle · 24″ A2|Strike · A2','Hold the Line'],
  ['Lookout','Sniper',75,5,5,3,['Lookout'],'Wrecker-Sniper Carbine · 18″ A2 Deadly (2), Ignores Cover, Reliable, Fracture|Strike · A2','Scout|Stealth|Hold the Line'],
  ['Lockbreaker','Sapper',50,5,5,3,['Grenadier'],'Grenade launcher · 24″ A2 Blast (3)|Strike · A2','Relentless|Hold the Line'],
  ['Drum Gunner','Storm Trooper',90,4,4,3,['Drum Gunner'],'Shredder Drum-Rifle · 18″ A6 Rending|Strike · A2','Strider|Hold the Line']
 ]},
 {side:1,title:'Cinderjaw Crew',army:'Orc Marauders',
  inscription:'Keep the ingots. We’re taking the furnace.',
  dispatch:'Last one fit under a load of ash. This time we’ll have to take the chimney off.',
  speaker:'The Foreman',units:[
  ['The Foreman','Berserker Leader',130,4,6,9,['Foreman'],'Dual berserker claws · A8','Hero|Protected|Ferocious|Strider'],
  ['Stack Jumper I','Jump Pack Orc',50,4,5,3,['Stack Jumper I'],'Pistol · 12″ A2 Assault|Hand weapon · A2','Flying|Bad Shot|Ferocious'],
  ['Stack Jumper II','Jump Pack Orc',50,4,5,3,['Stack Jumper II'],'Pistol · 12″ A2 Assault|Hand weapon · A2','Flying|Bad Shot|Ferocious'],
  ['Hook Runner','Berserker',45,4,6,3,['Hook Runner'],'Berserker spear · A2 Counter','Protected|Ferocious|Strider'],
  ['The Kiln','Ultra Veteran',125,3,4,9,['Kiln'],'Carbine · 18″ A4|Heavy flamer-mod · 12″ A2 AP (1), Blast (3), Limited, Reliable|Hand weapon · A2','Bad Shot|Ferocious']
 ]}
].map(t=>({...t,names:t.units.flatMap(row=>row[6])}));

export const traits={
 'Hero':'Friendly units within 6″ may use the Hero’s Quality for morale while the Hero is not Shaken.',
 'Hold the Line':'Add 1 to morale tests before activating or if the unit stayed still in its activation.',
 'Assault':'Use this weapon for both shooting and melee.',
 'Deadly':'Resolve these hits first. Double each wound on one model. Excess damage is lost.',
 'Reliable':'Use Quality 2+ for this weapon, then apply modifiers.',
 'Fracture':'Natural sixes to hit get +2 AP.',
 'Scout':'You may hold back during deployment, then set up fully within 9″ of your zone and over 9″ from enemy non-Scouts.',
 'Stealth':'Enemies shooting at this unit from over 9″ suffer −1 to hit.',
 'Relentless':'When shooting beyond 9″, natural sixes to hit score one extra hit.',
 'Blast':'Ignore cover. Triple each hit and divide hits evenly among the target and other enemy units within 3″ of it.',
 'Rending':'Ignore Regeneration. Natural sixes to hit gain +4 AP.',
 'Strider':'Ignore difficult terrain and halve jumping dice, rounding up.',
 'Protected':'Roll for each wound and ignore it on a 6+.',
 'Ferocious':'When shooting at or charging the closest valid target, each natural six to hit scores one extra hit. Only the original counts as a six.',
 'Flying':'Pass through terrain and units, ignore difficult and dangerous terrain, and pass jumping rolls automatically.',
 'Bad Shot':'Subtract 1 from shooting rolls to hit.',
 'Counter':'When charged, you may strike first with this weapon unless Fatigued.',
 'Limited':'Fire this weapon once per game.'
};
export const guide='https://cdn.prod.website-files.com/636c3b6dcdb4eb2dce722889/6b084aaafa86d4069bad93ae_GFF%20-%20Beginner%27s%20Guide%20v3.6.1.pdf';
