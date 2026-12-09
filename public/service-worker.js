const C='fueltrack-v1';
const cp=(r,x)=>{if(x&&x.ok){const y=x.clone();caches.open(C).then(c=>c.put(r,y))}};
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(['./','manifest.webmanifest','icons/icon-192.png'])))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||!r.url.startsWith(self.location.origin))return;
 const net=r.mode==='navigate'||r.url.includes('/data/'); // réseau d'abord : app et prix toujours frais si en ligne
 e.respondWith(net?fetch(r).then(x=>{cp(r,x);return x}).catch(()=>caches.match(r,{ignoreSearch:true}).then(m=>m||caches.match('./')))
 :caches.match(r).then(m=>m||fetch(r).then(x=>{cp(r,x);return x})))});
