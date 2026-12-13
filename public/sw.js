// Simple offline cache: pages try the network first, everything else is cache-first.
const C="vmdocspace-v1";
self.addEventListener("install",()=>self.skipWaiting());
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{
  const r=e.request;
  if(r.method!=="GET"||!r.url.startsWith(self.location.origin))return;
  const put=res=>{if(res.ok){const c=res.clone();caches.open(C).then(x=>x.put(r,c))}return res};
  if(r.mode==="navigate")e.respondWith(fetch(r).then(put).catch(()=>caches.match(r).then(h=>h||caches.match("./index.html"))));
  else e.respondWith(caches.match(r).then(h=>h||fetch(r).then(put)));
});
