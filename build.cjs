const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),zlib=require('node:zlib');
const read=file=>fs.readFileSync(file,'utf8');
const offline=process.argv[2];
const names=['Sergeant','Rifleman','Rifleman Aiming','Rifleman Kneeling','Lookout','Grenadier','Drum Gunner','Foreman','Kiln','Hook Runner','Stack Jumper I','Stack Jumper II'];
const base64=file=>fs.readFileSync('src/'+file).toString('base64');
const terrain=Object.fromEntries(['deck','tower'].map(k=>[k,base64(k+'.bin')]));
const code=['case','table','minis','physics','dice','fieldbook','sheets','play','field-kit'].map(k=>read('src/'+k+'.js')).join('\n').replace('__CINZEL__',()=>base64('cinzel.ttf')).replace('__TITHE__',()=>JSON.stringify(terrain));
const out=require('esbuild').buildSync({
 stdin:{contents:code.replace('__FIELD_KIT__',()=>JSON.stringify(['Hatch','Seal','Counter','Shaken','Fatigued'].map(n=>base64('kit/'+n+'.glb')))).replace('__DICE_AUDIO__',()=>base64('dice-contacts.wav')),resolveDir:path.resolve('src'),loader:'js'},
 bundle:true,minify:true,write:false,format:'iife',target:'es2022'
}).outputFiles[0].text;
let page=read('src/table-frame.html').replace('</style>',()=>read('src/book.css')+'</style>');
const models=names.map(name=>{
 const slug=name.toLowerCase().replaceAll(' ','-');
 const src='assets/'+slug+'.glb.gz';
 const bytes=fs.readFileSync('docs/'+src);
 const id=crypto.createHash('sha256').update(zlib.gunzipSync(bytes)).digest('hex');
 const marker='__'+name.replaceAll(' ','').toUpperCase()+'__';
 if(!page.includes(marker))throw Error('Missing portrait '+name);
 page=page.replace(marker,()=>base64(slug+'-thumb.png'));
 return offline?{name,id,packed:bytes.toString('base64')}:{name,id,src:src+'?v='+id.slice(0,12)}
});
page=page.replace('__SCENE__',()=>out).replace('__SQUAD__',()=>JSON.stringify(models));
const notices=read('src/cinzel-license.txt')+'\n'+read('node_modules/three/LICENSE')+'\nRapier 3D, @dimforge/rapier3d-compat\n'+read('node_modules/@dimforge/rapier3d-compat/LICENSE');
fs.writeFileSync(offline||'docs/index.html',page+'\n<!--'+notices+'\n'+read('src/dice-credits.txt')+'-->');
