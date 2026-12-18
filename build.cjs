const fs=require('node:fs');
const read=(path)=>fs.readFileSync(path,'utf8');
const model='assets/warden.glb';
const guard=fs.readFileSync('docs/'+model);
const guardId=require('node:crypto').createHash('sha256').update(guard).digest('hex');
const packed='assets/warden-'+guardId.slice(0,10)+'.glb.gz';
fs.writeFileSync('docs/'+packed,require('node:zlib').gzipSync(guard,{level:9}));
const base64=file=>fs.readFileSync('src/'+file).toString('base64');
const terrain=Object.fromEntries(['deck','tower'].map(k=>[k,base64(k+'.bin')]));
const code=['case','table','minis','physics','dice'].map(k=>read('src/'+k+'.js')).join('\n').replace('__TITHE__',()=>JSON.stringify(terrain));
const out=require('esbuild').buildSync({
  stdin:{contents:code,resolveDir:require('node:path').resolve('src'),loader:'js'},
  bundle:true,minify:true,write:false,format:'iife',target:'es2022'
}).outputFiles[0].text;
const page=read('src/table-frame.html').replace('__SCENE__',()=>out)
  .replace('__THUMB__',()=>base64('guard-thumb.png')).replace('__GUARDID__',guardId)
  .replace('id=guardData','id=guardData data-src="'+model+'?v='+guardId.slice(0,10)+'" data-packed="'+packed+'"').replace('__GUARD__','');
const notices=read('node_modules/three/LICENSE')+'\nRapier 3D, @dimforge/rapier3d-compat\n'+read('node_modules/@dimforge/rapier3d-compat/LICENSE');
fs.writeFileSync('docs/index.html',page+'\n<!--'+notices+'-->');
