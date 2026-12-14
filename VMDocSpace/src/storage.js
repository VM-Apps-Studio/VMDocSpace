// Saved copies of opened files live in IndexedDB on the device only.
const dbp=new Promise((res,rej)=>{try{const r=indexedDB.open("vmdocspace",1);r.onupgradeneeded=()=>r.result.createObjectStore("files",{keyPath:"id"});r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}catch(e){rej(e)}});
const tx=async(m,f)=>{const d=await dbp;return new Promise((res,rej)=>{const q=f(d.transaction("files",m).objectStore("files"));q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)})};
export const dbAll=()=>tx("readonly",s=>s.getAll());
export const dbGet=id=>tx("readonly",s=>s.get(id));
export const dbPut=o=>tx("readwrite",s=>s.put(o));
export const dbDel=id=>tx("readwrite",s=>s.delete(id));
export const dbClear=()=>tx("readwrite",s=>s.clear());
