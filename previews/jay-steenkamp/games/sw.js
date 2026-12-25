/* Creature Lab offline support */
const CACHE='creature-lab-v28';
const CORE=['/games/creature-lab','/games/creature-game','/previews/jay-steenkamp/games/creature-lab.js?v=17','/previews/jay-steenkamp/games/creature3d.js?v=17','/previews/jay-steenkamp/games/models/bearded.glb?v=3','/previews/jay-steenkamp/games/models/blackspider.glb?v=3','/previews/jay-steenkamp/games/models/chameleon.glb?v=3','/previews/jay-steenkamp/games/models/cobra.glb?v=4','/previews/jay-steenkamp/games/models/croc.glb?v=3','/previews/jay-steenkamp/games/models/dartfrog.glb?v=3','/previews/jay-steenkamp/games/models/frilled.glb?v=3','/previews/jay-steenkamp/games/models/gecko.glb?v=3','/previews/jay-steenkamp/games/models/goliath.glb?v=3','/previews/jay-steenkamp/games/models/komodo.glb?v=3','/previews/jay-steenkamp/games/models/python.glb?v=3','/previews/jay-steenkamp/games/models/redknee.glb?v=3','/previews/jay-steenkamp/games/models/tokay.glb?v=3','/previews/jay-steenkamp/games/models/treefrog.glb?v=3','/previews/jay-steenkamp/games/models/viper.glb?v=3','/previews/jay-steenkamp/games/models/pip.glb?v=2','/previews/jay-steenkamp/games/models/chameleon_toon.glb?v=1','/previews/jay-steenkamp/games/models/frog_toon.glb?v=1','/previews/jay-steenkamp/games/bugs.js?v=4','/previews/jay-steenkamp/games/models/bug_fly.glb?v=1','/previews/jay-steenkamp/games/models/bug_hopper.glb?v=1','/previews/jay-steenkamp/games/models/bug_beetle.glb?v=1','/previews/jay-steenkamp/games/models/bug_spider.glb?v=1','/previews/jay-steenkamp/games/models/loki.glb?v=1','/previews/jay-steenkamp/games/vendor/meshopt_decoder.module.js',
  '/previews/jay-steenkamp/games/vendor/GLTFLoader.js','/previews/jay-steenkamp/games/vendor/BufferGeometryUtils.js','/previews/jay-steenkamp/games/vendor/SkeletonUtils.js',
  '/previews/jay-steenkamp/games/game.js?v=28','/previews/jay-steenkamp/games/env.js?v=3','/previews/jay-steenkamp/games/game-core.js?v=24',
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
