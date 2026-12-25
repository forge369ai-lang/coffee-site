/* Creature Lab offline support */
const CACHE='creature-lab-v40';
const CORE=['/games/creature-lab','/games/creature-game','/previews/jay-steenkamp/games/creature-lab.js?v=29','/previews/jay-steenkamp/games/creature3d.js?v=28','/previews/jay-steenkamp/games/models/pip.glb?v=2','/previews/jay-steenkamp/games/models/chameleon_toon.glb?v=1','/previews/jay-steenkamp/games/models/frog_toon.glb?v=1','/previews/jay-steenkamp/games/bugs.js?v=4','/previews/jay-steenkamp/games/models/bug_fly.glb?v=1','/previews/jay-steenkamp/games/models/bug_hopper.glb?v=1','/previews/jay-steenkamp/games/models/bug_beetle.glb?v=1','/previews/jay-steenkamp/games/models/bug_spider.glb?v=1','/previews/jay-steenkamp/games/models/loki.glb?v=1','/previews/jay-steenkamp/games/models/jerry.glb?v=1','/previews/jay-steenkamp/games/models/chomper.glb?v=1','/previews/jay-steenkamp/games/models/gryff.glb?v=1','/previews/jay-steenkamp/games/models/spike.glb?v=1','/previews/jay-steenkamp/games/models/spike_ember.webp','/previews/jay-steenkamp/games/models/snips.glb?v=1','/previews/jay-steenkamp/games/models/gecko_toon.glb?v=1','/previews/jay-steenkamp/games/models/gecko_jade.webp','/previews/jay-steenkamp/games/models/gecko_lagoon.webp','/previews/jay-steenkamp/games/models/gecko_mango.webp','/previews/jay-steenkamp/games/models/gecko_leopard.webp','/previews/jay-steenkamp/games/models/gecko_galaxy.webp','/previews/jay-steenkamp/games/vendor/meshopt_decoder.module.js',
  '/previews/jay-steenkamp/games/vendor/GLTFLoader.js','/previews/jay-steenkamp/games/vendor/BufferGeometryUtils.js','/previews/jay-steenkamp/games/vendor/SkeletonUtils.js',
  '/previews/jay-steenkamp/games/game.js?v=40','/previews/jay-steenkamp/games/env.js?v=3','/previews/jay-steenkamp/games/game-core.js?v=35',
  '/previews/jay-steenkamp/games/vendor/three.module.min.js','/previews/jay-steenkamp/games/vendor/OrbitControls.js','/previews/jay-steenkamp/games/vendor/RoomEnvironment.js',
  '/previews/jay-steenkamp/games/icon-192.png','/previews/jay-steenkamp/games/icon-512.png','/previews/jay-steenkamp/games/manifest.webmanifest'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('creature-lab-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);if(e.request.method!=='GET')return;
  const mine=u.pathname.startsWith('/games')||u.pathname.startsWith('/previews/jay-steenkamp/games')||u.hostname.includes('fonts.g');
  if(!mine)return;
  if(e.request.mode==='navigate'){ // page: network first, fall back to cache
    e.respondWith(fetch(e.request).then(r=>{const cp=r.clone();caches.open(CACHE).then(c=>c.put(e.request,cp));return r;}).catch(()=>caches.match(e.request).then(r=>r||caches.match('/games/creature-lab'))));return;}
  e.respondWith(caches.match(e.request).then(hit=>hit||fetch(e.request).then(r=>{if(r.ok||r.type==='opaque'){const cp=r.clone();caches.open(CACHE).then(c=>c.put(e.request,cp));}return r;})));
});
