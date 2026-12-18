// Both offline pages use the same browser-local collection.
async function caseId(blob){
 const hash=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer());
 return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')
}
function caseDB(action,write=false){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('foundry.miniatures',1);
  req.onupgradeneeded=()=>{for(const k of ['figures','labels'])req.result.createObjectStore(k)};
  req.onerror=()=>reject(req.error);
  req.onsuccess=()=>{
   const db=req.result;
   try{
    const tx=db.transaction(['figures','labels'],write?'readwrite':'readonly');
    const result=action(tx.objectStore('figures'),tx.objectStore('labels'));
    tx.oncomplete=()=>resolve(result?.result);tx.onabort=()=>reject(tx.error)
   }catch(err){reject(err)}finally{db.close()}
  }
 })
}
const casePut=(id,name,blob)=>caseDB((f,l)=>{f.put(blob,id);l.put({id,name,date:Date.now()},id)},true);
const caseList=()=>caseDB((f,l)=>l.getAll());
const caseRead=id=>caseDB(f=>f.get(id));
