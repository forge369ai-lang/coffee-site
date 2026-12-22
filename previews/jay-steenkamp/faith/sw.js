// Service worker for Jay's faith pages: offline access for /catholic, /bookshelf and /signs.
const V='faith-v4';
const PRE=['/catholic','/previews/jay-steenkamp/catholic/world.json','/bookshelf','/signs','/signs/temple','/previews/jay-steenkamp/faith/manifest.webmanifest','/previews/jay-steenkamp/faith/icon-192.png','/previews/jay-steenkamp/faith/apple-touch-icon.png'];
const MINE=/^\/(catholic|bookshelf|signs)(\/|$)|^\/previews\/jay-steenkamp\/(catholic|bookshelf|signs|faith)\/|^\/previews\/jay-steenkamp\/favicon/;
const CDN=/(^|\.)(fonts\.googleapis\.com|fonts\.gstatic\.com|cdn\.jsdelivr\.net|wikimedia\.org)$/;
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>Promise.all(PRE.map(u=>c.add(u).catch(()=>{})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('faith-')&&k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);
 if(u.origin===location.origin&&MINE.test(u.pathname)){const key=u.origin+u.pathname.replace(/\/$/,'');
  e.respondWith(fetch(r).then(res=>{if(res.ok){const cl=res.clone();caches.open(V).then(c=>c.put(key,cl))}return res}).catch(()=>caches.match(key).then(m=>m||caches.match(r,{ignoreSearch:true}))));return}
 if(CDN.test(u.hostname)){e.respondWith(caches.open(V).then(c=>c.match(r).then(m=>{const net=fetch(r).then(res=>{if(res.ok||res.type==='opaque')c.put(r,res.clone());return res}).catch(()=>m);return m||net})))}
});
