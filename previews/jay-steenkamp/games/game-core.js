/* Creature Game: shared engine (renderer, input, player, skills, world bits) */
import * as THREE from './vendor/three.module.min.js';
import * as E from './creature3d.js?v=51';
export {THREE,E};
import * as ENVM from './env.js?v=7';
export const env=ENVM;
// ground height under any point (flat unless a mode sets rolling ground)
export let gy=(x,z)=>0;
export function setGround(fn){gy=fn||((x,z)=>0);}
THREE.Vector3.prototype.setYg=function(k){this.y=gy(this.x,this.z)+(k||0);return this;};

export const V=(x,y,z)=>new THREE.Vector3(x,y,z);
export const rand=(a,b)=>a+Math.random()*(b-a);
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const $=s=>document.querySelector(s);

/* ---------------- storage ---------------- */
export function load(k){try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}}
export function store(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}}
export function clean(x){
  if(!x||!E.SPECIES[x.species])return null;
  const d=E.defaultCharacter(x.species);const c=Object.assign(d,x);
  c.colors=Object.assign({},d.colors,x.colors||{});c.addons=Object.assign({},d.addons,x.addons||{});
  c.skills=(x.skills||[]).filter(k=>E.SKILLS[k]).slice(0,3);if(!E.TAILS[c.tail])c.tail='none';return c;}
export function savedCreatures(){return(load(E.STORE_KEY)||[]).map(clean).filter(Boolean);}
export function activeCreature(){E.getProgress();const pick=x=>{const c=clean(x);return c&&E.isUnlocked(c.species)?E.allowedCharacter(c):null;};return pick(load(E.ACTIVE_KEY))||pick(load('jsgames.draft'))||null;}
export function randomCreature(exclude){
  let sp=E.ORDER.filter(s=>s!==exclude&&!E.SPECIES[s].locked);const ld=sp.filter(s=>E.hasModel(s));if(ld.length>=2)sp=ld;const c=E.defaultCharacter(sp[Math.floor(Math.random()*sp.length)]);if(E.SKINS[c.species]){const k=Object.keys(E.SKINS[c.species]);c.skin=k[Math.floor(Math.random()*k.length)];}
  const pal=['#e63b2e','#f2c230','#7a4fd1','#3fc1d9','#46b84a','#141416','#f08a24'];
  if(Math.random()<.5)c.colors.accent=pal[Math.floor(Math.random()*pal.length)];
  ['spikes','horns','wings'].forEach(a=>{if(Math.random()<.3)c.addons[a]=true;});
  const ks=Object.keys(E.SKILLS).sort(()=>Math.random()-.5);c.skills=ks.slice(0,3);
  const names=['Rex','Viper','Fang','Shadow','Blaze','Spike','Toxic','Razor','Gnasher','Slither'];c.name='Wild '+names[Math.floor(Math.random()*names.length)];
  return c;
}

/* ---------------- renderer ---------------- */
export const canvas=$('#game');
export const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
const lowPower=/Android|iPhone|iPad/i.test(navigator.userAgent);
renderer.setPixelRatio(Math.min(lowPower?1.25:2,window.devicePixelRatio||1));
renderer.shadowMap.enabled=true;renderer.shadowMap.type=lowPower?THREE.PCFShadowMap:THREE.PCFSoftShadowMap;
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.95;
export const camera=new THREE.PerspectiveCamera(55,1,.1,300);
export let scene=new THREE.Scene();
export function newScene(sky){
  setGround(null);const name=typeof sky==='string'?sky:'forest';
  scene=new THREE.Scene();const P=ENVM.skyPreset(name);scene.background=new THREE.Color(P.fog);scene.fog=new THREE.Fog(P.fog,18,70);
  ENVM.addSky(scene,name);
  scene.add(new THREE.HemisphereLight(P.hemiSky,P.hemiGround,P.hemiI));
  const key=new THREE.DirectionalLight(P.key,P.keyI);key.position.set(8,14,6);key.castShadow=true;key.shadow.mapSize.set(lowPower?1024:2048,lowPower?1024:2048);
  const c=key.shadow.camera;c.left=-16;c.right=16;c.top=16;c.bottom=-16;c.near=1;c.far=60;key.shadow.bias=-.0006;key.shadow.normalBias=.02;scene.add(key);scene.add(key.target);
  const rim=new THREE.DirectionalLight(0xbfe8ff,.7);rim.position.set(-6,5,-8);scene.add(rim);
  scene.userData.key=key;scene.userData.preset=P;return scene;
}
export function followShadow(p){const k=scene.userData.key;if(!k)return;k.position.set(p.x+8,p.y+14,p.z+6);k.target.position.copy(p);}
function resize(){const w=innerWidth,h=innerHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.fov=w<h?68:55;camera.updateProjectionMatrix();}
addEventListener('resize',resize);resize();

/* ---------------- textures / scenery ---------------- */
function canvasTex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;}
let soilTex=null;
export function soil(repeat){if(ENVM.NATEX.dirt){const t=ENVM.NATEX.dirt.clone();t.needsUpdate=true;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(repeat*.3,repeat*1.6);return t;}
  if(!soilTex)soilTex=canvasTex(1024,1024,g=>{g.fillStyle='#4a3b28';g.fillRect(0,0,1024,1024);
    for(let i=0;i<9000;i++){g.fillStyle=['#3a2e1f','#5a4830','#6b5838','#2f2618'][i%4];g.globalAlpha=.6;g.fillRect(Math.random()*1024,Math.random()*1024,2+Math.random()*3,2+Math.random()*3);}
    for(let i=0;i<70;i++){const x=Math.random()*1024,y=Math.random()*1024,r=20+Math.random()*70,gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,'rgba(84,120,52,.75)');gr.addColorStop(1,'rgba(84,120,52,0)');g.globalAlpha=1;g.fillStyle=gr;g.beginPath();g.arc(x,y,r,0,7);g.fill();}
    for(let i=0;i<160;i++){g.fillStyle=['#6a604f','#5a5244','#7a705e'][i%3];g.beginPath();g.ellipse(Math.random()*1024,Math.random()*1024,2+Math.random()*6,2+Math.random()*4,Math.random()*3,0,7);g.fill();}});
  const t=soilTex.clone();t.needsUpdate=true;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(repeat,repeat);return t;
}
const M={rock:new THREE.MeshStandardMaterial({color:0x5a554c,roughness:.92}),moss:new THREE.MeshStandardMaterial({color:0x4f7a35,roughness:1}),
  bark:new THREE.MeshStandardMaterial({color:0x5a4330,roughness:.95}),leaf:new THREE.MeshStandardMaterial({color:0x3f7a3a,roughness:.7,side:THREE.DoubleSide}),
  cap:new THREE.MeshStandardMaterial({color:0xc8442e,roughness:.6}),dot:new THREE.MeshStandardMaterial({color:0xf4ecd8,roughness:.6}),stalk:new THREE.MeshStandardMaterial({color:0xeadfc6,roughness:.8})};
export function rock(s){return ENVM.niceRock(s);}
export function rockOld(s){const g=new THREE.IcosahedronGeometry(1,2),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),f=.85+.15*Math.sin(x*3.1+z*2.3)+.08*Math.sin(y*7+x*5);p.setXYZ(i,x*f,y*f*.65,z*f);}g.computeVertexNormals();const m=new THREE.Mesh(g,M.rock);m.scale.setScalar(s);m.castShadow=m.receiveShadow=true;return m;}
export function log(len){return ENVM.niceLog(len);}
export function logOld(len){const w=new THREE.Group();const m=new THREE.Mesh(new THREE.CylinderGeometry(.32,.36,len,14),M.bark);m.rotation.z=Math.PI/2;m.castShadow=m.receiveShadow=true;w.add(m);
  const moss=new THREE.Mesh(new THREE.SphereGeometry(.4,12,8),M.moss);moss.scale.set(len*.45,.35,.7);moss.position.y=.28;w.add(moss);return w;}
export function fern(s){return ENVM.niceFern(s);}
export function fernOld(s){const w=new THREE.Group();for(let i=0;i<10;i++){const sh=new THREE.Shape();sh.moveTo(0,0);sh.quadraticCurveTo(.22,.5,0,1.2);sh.quadraticCurveTo(-.22,.5,0,0);
  const piv=new THREE.Group();piv.rotation.y=i/10*Math.PI*2+Math.random()*.3;const m=new THREE.Mesh(new THREE.ShapeGeometry(sh,6),M.leaf);m.rotation.x=-.55-Math.random()*.4;m.scale.setScalar(.7+Math.random()*.5);m.castShadow=true;piv.add(m);w.add(piv);}w.scale.setScalar(s||1);return w;}
export function mushroom(s){if(ENVM.natureOn())return ENVM.niceMushroom(s);const w=new THREE.Group();const st=new THREE.Mesh(new THREE.CylinderGeometry(.18,.24,1.1,12),M.stalk);st.position.y=.55;w.add(st);
  const cap=new THREE.Mesh(new THREE.SphereGeometry(.7,20,12,0,Math.PI*2,0,Math.PI/2),M.cap);cap.position.y=1.05;cap.scale.y=.7;w.add(cap);
  for(let i=0;i<7;i++){const d=new THREE.Mesh(new THREE.SphereGeometry(.08,8,6),M.dot);const a=i/7*Math.PI*2,r=.45;d.position.set(Math.cos(a)*r,1.05+.32,Math.sin(a)*r);w.add(d);}
  w.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});w.scale.setScalar(s||1);return w;}
const M2={canopy:new THREE.MeshStandardMaterial({color:0x2f6a32,roughness:.85,flatShading:true}),canopy2:new THREE.MeshStandardMaterial({color:0x3d7f36,roughness:.85,flatShading:true}),crown:new THREE.MeshStandardMaterial({color:0xffc83a,emissive:0x6a4a00,metalness:.6,roughness:.3})};
export function tree(h){return ENVM.niceTree(h);}
export function treeOld(h){const w=new THREE.Group();const tr=new THREE.Mesh(new THREE.CylinderGeometry(.05*h,.08*h,h*.6,10),M.bark);tr.position.y=h*.3;w.add(tr);
  for(let i=0;i<4;i++){const b=new THREE.Mesh(new THREE.IcosahedronGeometry(h*rand(.2,.28),1),i%2?M2.canopy:M2.canopy2);const a=i/4*6.28+Math.random();b.position.set(Math.cos(a)*h*.14,h*(.6+Math.random()*.25),Math.sin(a)*h*.14);w.add(b);}
  const top=new THREE.Mesh(new THREE.IcosahedronGeometry(h*.24,1),M2.canopy);top.position.y=h*.9;w.add(top);
  w.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});return w;}
export function crown(){const g=new THREE.Group();const band=new THREE.Mesh(new THREE.CylinderGeometry(.3,.3,.16,10,1,true),M2.crown);g.add(band);
  for(let i=0;i<5;i++){const sp=new THREE.Mesh(new THREE.ConeGeometry(.07,.25,6),M2.crown);const a=i/5*6.28;sp.position.set(Math.cos(a)*.3,.18,Math.sin(a)*.3);g.add(sp);}return g;}
export const bush=s=>ENVM.bush(s),flowers=s=>ENVM.flowers(s);
export function ground(radius,rep){const g=new THREE.Mesh(new THREE.CircleGeometry(radius,96),ENVM.groundMaterial({tile:7}));g.rotation.x=-Math.PI/2;g.receiveShadow=true;return g;}


/* ---------------- performance helpers ---------------- */
// Merge many small static scenery meshes into one mesh per material (thousands of draw calls -> a handful).
export function bakeStatic(objs,opts){opts=opts||{};const byMat=new Map();
  for(const root of objs){root.updateMatrixWorld(true);root.traverse(o=>{if(!o.isMesh||Array.isArray(o.material))return;
    let g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();g.applyMatrix4(o.matrixWorld);
    const n=g.attributes.position.count;if(!g.attributes.normal)g.computeVertexNormals();
    if(!g.attributes.uv)g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(n*2),2));
    if(o.material.vertexColors&&!g.attributes.color){const c=new Float32Array(n*3).fill(1);g.setAttribute('color',new THREE.BufferAttribute(c,3));}
    const key=o.material.uuid;if(!byMat.has(key))byMat.set(key,{m:o.material,list:[],shadow:o.castShadow});byMat.get(key).list.push(g);});
    if(root.parent)root.parent.remove(root);}
  const out=new THREE.Group();
  for(const {m,list,shadow} of byMat.values()){let tot=0;for(const g of list)tot+=g.attributes.position.count;
    const P=new Float32Array(tot*3),N=new Float32Array(tot*3),U=new Float32Array(tot*2),C=m.vertexColors?new Float32Array(tot*3):null;let off=0;
    for(const g of list){const c=g.attributes.position.count;P.set(g.attributes.position.array.subarray(0,c*3),off*3);N.set(g.attributes.normal.array.subarray(0,c*3),off*3);U.set(g.attributes.uv.array.subarray(0,c*2),off*2);if(C)C.set(g.attributes.color.array.subarray(0,c*3),off*3);off+=c;g.dispose();}
    const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.BufferAttribute(P,3));G.setAttribute('normal',new THREE.BufferAttribute(N,3));G.setAttribute('uv',new THREE.BufferAttribute(U,2));if(C)G.setAttribute('color',new THREE.BufferAttribute(C,3));G.computeBoundingSphere();
    const mesh=new THREE.Mesh(G,m);mesh.castShadow=opts.shadows===false?false:shadow;mesh.receiveShadow=true;mesh.matrixAutoUpdate=false;out.add(mesh);}
  out.matrixAutoUpdate=false;return out;}
// Adaptive resolution: drop the pixel ratio when frames are slow, raise it again when there is room.
const maxPR=Math.min(lowPower?1.35:2,window.devicePixelRatio||1);let curPR=renderer.getPixelRatio(),fpsAcc=0,fpsN=0,fpsT=0;
// Keeps the game smooth: when frames get slow it first thins the grass, then lowers the resolution, then turns off shadows.
let grassLevel=1;
export function perfTick(dt){fpsAcc+=dt;fpsN++;fpsT+=dt;if(fpsT<1.5)return;const avg=fpsN/fpsAcc;fpsAcc=fpsN=fpsT=0;
  const g=scene.userData.grass;
  if(avg<45){if(g&&grassLevel>.35){grassLevel=Math.max(.35,grassLevel-.25);}else if(curPR>.75){curPR=Math.max(.75,curPR-.2);renderer.setPixelRatio(curPR);resize();}
    else if(avg<30&&renderer.shadowMap.enabled){renderer.shadowMap.enabled=false;scene.traverse(o=>{if(o.material)o.material.needsUpdate=true;});}}
  else if(avg>57){if(curPR<maxPR){curPR=Math.min(maxPR,curPR+.15);renderer.setPixelRatio(curPR);resize();}else if(grassLevel<1)grassLevel=Math.min(1,grassLevel+.15);}
  if(g)g.mesh.count=Math.floor(g.mesh.instanceMatrix.count*grassLevel);}
export const isLowPower=lowPower;

/* ---------------- critters ---------------- */
const glowGold=new THREE.MeshStandardMaterial({color:0xffc83a,emissive:0xffa400,emissiveIntensity:.9,roughness:.3,metalness:.3});
export function cricket(gold){const g=new THREE.Group();const mat=gold?glowGold:new THREE.MeshStandardMaterial({color:0x6b8a2a,roughness:.5});
  const b=new THREE.Mesh(new THREE.SphereGeometry(.18,14,10),mat);b.scale.set(1.6,.8,.8);g.add(b);
  const h=new THREE.Mesh(new THREE.SphereGeometry(.11,10,8),mat);h.position.set(.26,.03,0);g.add(h);
  const lm=new THREE.LineBasicMaterial({color:gold?0xffd76a:0x3b4a18});const pts=[];
  for(const sd of[-1,1]){pts.push(-.05,0,sd*.1,-.25,.25,sd*.2,-.25,.25,sd*.2,-.4,-.12,sd*.24);pts.push(.1,0,sd*.1,.15,-.14,sd*.2);pts.push(.3,.1,sd*.05,.55,.3,sd*.18);}
  const lg=new THREE.BufferGeometry();lg.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));g.add(new THREE.LineSegments(lg,lm));
  if(gold){const l=new THREE.PointLight(0xffb020,1.4,3.5,2);l.position.y=.3;g.add(l);}
  g.traverse(o=>{if(o.isMesh)o.castShadow=true;});return g;}
export function fly(){const g=new THREE.Group();const b=new THREE.Mesh(new THREE.SphereGeometry(.12,12,8),new THREE.MeshStandardMaterial({color:0x1d2a3a,roughness:.3,metalness:.4}));b.scale.set(1.4,1,1);g.add(b);
  const wm=new THREE.MeshBasicMaterial({color:0xcfe8ff,transparent:true,opacity:.55,side:THREE.DoubleSide});
  for(const sd of[-1,1]){const w=new THREE.Mesh(new THREE.CircleGeometry(.16,12),wm);w.position.set(-.02,.1,sd*.12);w.rotation.x=Math.PI/2;w.name='wing';w.userData.sd=sd;g.add(w);}
  const e=new THREE.Mesh(new THREE.SphereGeometry(.06,8,6),new THREE.MeshStandardMaterial({color:0xb22222}));e.position.set(.14,.03,0);g.add(e);return g;}
export function beetle(color){const g=new THREE.Group();const mat=new THREE.MeshPhysicalMaterial({color:color||0x2a3550,roughness:.25,metalness:.5,clearcoat:1});
  const sh=new THREE.Mesh(new THREE.SphereGeometry(.5,24,16),mat);sh.scale.set(1.25,.65,.95);sh.position.y=.42;g.add(sh);
  const hd=new THREE.Mesh(new THREE.SphereGeometry(.24,14,10),new THREE.MeshStandardMaterial({color:0x151515,roughness:.4}));hd.position.set(.62,.36,0);g.add(hd);
  const horn=new THREE.Mesh(new THREE.ConeGeometry(.07,.4,8),new THREE.MeshStandardMaterial({color:0x151515}));horn.position.set(.86,.5,0);horn.rotation.z=-1.1;g.add(horn);
  for(const sd of[-1,1]){const e=new THREE.Mesh(new THREE.SphereGeometry(.05,8,6),new THREE.MeshStandardMaterial({color:0xff3a2a,emissive:0x800000}));e.position.set(.78,.44,sd*.12);g.add(e);}
  const lm=new THREE.LineBasicMaterial({color:0x111111}),pts=[];for(let i=0;i<3;i++)for(const sd of[-1,1]){const x=.3-i*.3;pts.push(x,.3,sd*.35,x+.1,.35,sd*.7,x+.1,.35,sd*.7,x+.15,0,sd*.85);}
  const lg=new THREE.BufferGeometry();lg.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));const legs=new THREE.LineSegments(lg,lm);legs.name='legs';g.add(legs);
  g.traverse(o=>{if(o.isMesh)o.castShadow=true;});return g;}
export function bird(){const g=new THREE.Group();const m=new THREE.MeshStandardMaterial({color:0x4a3a2a,roughness:.7});
  const b=new THREE.Mesh(new THREE.SphereGeometry(.4,16,10),m);b.scale.set(1.6,.8,.8);g.add(b);
  const h=new THREE.Mesh(new THREE.SphereGeometry(.25,12,8),m);h.position.set(.6,.15,0);g.add(h);
  const bk=new THREE.Mesh(new THREE.ConeGeometry(.08,.3,8),new THREE.MeshStandardMaterial({color:0xe0a030}));bk.position.set(.88,.1,0);bk.rotation.z=-Math.PI/2;g.add(bk);
  const wm=new THREE.MeshStandardMaterial({color:0x3a2c20,side:THREE.DoubleSide});
  for(const sd of[-1,1]){const sh=new THREE.Shape();sh.moveTo(0,0);sh.quadraticCurveTo(.3,.6,0,1.4);sh.lineTo(-.4,1.1);sh.lineTo(-.4,0);sh.closePath();
    const w=new THREE.Mesh(new THREE.ShapeGeometry(sh),wm);w.rotation.x=sd*Math.PI/2;w.name='wing';w.userData.sd=sd;g.add(w);}
  g.traverse(o=>{if(o.isMesh)o.castShadow=true;});return g;}

/* ---------------- input ---------------- */
export const input={mx:0,mz:0,jump:false,bite:false,skill:[false,false,false],left:false,right:false,camYaw:0,_keys:new Set(),touch:false};
const keymap={KeyW:'up',ArrowUp:'up',KeyS:'down',ArrowDown:'down',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right'};
addEventListener('keydown',e=>{if(e.target.tagName==='INPUT')return;const k=keymap[e.code];if(k){input._keys.add(k);if(k==='left')input.left=true;if(k==='right')input.right=true;if(k==='up')input.upTap=true;e.preventDefault();}
  if(e.code==='Space'){if(!e.repeat)input.jump=true;e.preventDefault();}if(e.code==='KeyJ'||e.code==='KeyF')input.bite=true;
  if(e.code==='Digit1'||e.code==='KeyK')input.skill[0]=true;if(e.code==='Digit2'||e.code==='KeyL')input.skill[1]=true;if(e.code==='Digit3'||e.code==='Semicolon')input.skill[2]=true;
  if(e.code==='Escape'||e.code==='KeyP')input.pause=true;});
addEventListener('keyup',e=>{const k=keymap[e.code];if(k)input._keys.delete(k);});
export function readMove(){ // returns x (right) / z (forward) from keys + joystick
  let x=0,z=0;const k=input._keys;if(k.has('left'))x-=1;if(k.has('right'))x+=1;if(k.has('up'))z+=1;if(k.has('down'))z-=1;
  x+=joy.x;z+=joy.y;const l=Math.hypot(x,z);if(l>1){x/=l;z/=l;}return{x,z};}
export function consume(){input.jump=false;input.bite=false;input.skill=[false,false,false];input.left=false;input.right=false;input.upTap=false;input.pause=false;input.swipe=null;}
// joystick
const joy={x:0,y:0,id:null,cx:0,cy:0};
const joyEl=$('#joy'),knob=$('#knob');
function joyStart(e){const t=e.changedTouches?e.changedTouches[0]:e;joy.id=t.identifier??'m';const r=joyEl.getBoundingClientRect();joy.cx=r.left+r.width/2;joy.cy=r.top+r.height/2;joyMove(e);e.preventDefault();}
function joyMove(e){if(joy.id==null)return;const ts=e.changedTouches?[...e.changedTouches]:[e];for(const t of ts){if((t.identifier??'m')!==joy.id)continue;
  let dx=t.clientX-joy.cx,dy=t.clientY-joy.cy;const R=50,l=Math.hypot(dx,dy);if(l>R){dx*=R/l;dy*=R/l;}joy.x=dx/R;joy.y=-dy/R;knob.style.transform=`translate(${dx}px,${dy}px)`;}e.preventDefault();}
function joyEnd(e){const ts=e.changedTouches?[...e.changedTouches]:[e];for(const t of ts){if((t.identifier??'m')===joy.id){joy.id=null;joy.x=joy.y=0;knob.style.transform='';}}}
joyEl.addEventListener('touchstart',joyStart,{passive:false});joyEl.addEventListener('touchmove',joyMove,{passive:false});joyEl.addEventListener('touchend',joyEnd);joyEl.addEventListener('touchcancel',joyEnd);
// buttons
document.querySelectorAll('[data-btn]').forEach(b=>{const fire=e=>{e.preventDefault();const v=b.dataset.btn;
  if(v==='jump')input.jump=true;else if(v==='bite')input.bite=true;else if(v==='left')input.left=true;else if(v==='right')input.right=true;else if(v.startsWith('s'))input.skill[+v[1]]=true;b.classList.add('down');setTimeout(()=>b.classList.remove('down'),120);};
  b.addEventListener('touchstart',fire,{passive:false});b.addEventListener('mousedown',fire);});
// camera drag + swipes on the canvas
let drag=null;
canvas.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,t:performance.now(),moved:false};});
addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x;if(Math.abs(dx)>4||Math.abs(e.clientY-drag.y)>4)drag.moved=true;
  if(input.allowCamDrag){if(drag.moved){input.camYaw-=(e.clientX-(drag.lx??drag.x))*.008;input.dragT=performance.now();}drag.lx=e.clientX;return;}
  if(!drag.swiped){const sx=e.clientX-drag.x,sy=e.clientY-drag.y;if(Math.max(Math.abs(sx),Math.abs(sy))>36){drag.swiped=true;input.swipe=Math.abs(sx)>Math.abs(sy)?(sx>0?'right':'left'):(sy<0?'up':'down');}}});
addEventListener('pointerup',e=>{if(!drag)return;const dt=performance.now()-drag.t;
  if(!drag.moved&&!drag.swiped&&dt<300)input.tap=true;drag=null;});
addEventListener('touchstart',()=>{if(!input.touch){input.touch=true;document.body.classList.add('touch');}},{passive:true});

/* ---------------- player ---------------- */
export const SKILL_FX={superjump:{cd:4},tongue:{cd:5},camo:{cd:10,dur:4},venom:{cd:2.5},tailwhip:{cd:4},climb:{cd:10,dur:8},fire:{cd:6,dur:1.4},
  dash:{cd:4,dur:.9},armour:{cd:12,dur:5},glide:{cd:8,dur:3},nightvision:{cd:12,dur:4},web:{cd:5},megabite:{cd:5},burrow:{cd:9,dur:2.2},groundpound:{cd:6},icebreath:{cd:7,dur:1.3},sandtornado:{cd:8},shellspin:{cd:9,dur:2.4},pounce:{cd:4.5}};
export class Creature{
  constructor(char,opts){opts=opts||{};this.char=char;this.S=E.SPECIES[char.species];
    this.root=new THREE.Group();this.model=E.build(char);
    const size=this.model.userData.size,L=Math.max(size.x,size.z);this.scale=(opts.size||1.9)/L*(E.GAME_SCALE[char.species]||1);this.model.scale.setScalar(this.scale);
    this.root.add(this.model);this.height=size.y*this.scale;this.radius=Math.max(.55,Math.min(size.x,size.z)*this.scale*.45);
    const st=E.computeStats(char);this.stats=st;
    this.speed=3.6+st.speed*.42;this.jumpV=7.5+st.jump*.42;this.dmgMul=.7+st.strength*.07;this.defMul=1.25-st.defense*.065;this.detect=1-st.stealth*.05;
    this.maxHp=Math.round(90+st.defense*4);this.hp=this.maxHp;
    this.vel=V(0,0,0);this.onGround=true;this.heading=0;this.cd=[0,0,0];this.fx={};this.jumps=0;this.biteCd=0;this.stun=0;this.inv=0;
    this.skills=char.skills.slice(0,3);this.facing=V(1,0,0);this.isPlayer=!!opts.player;
    // artifact worn by the player
    this.cdMul=1;this.art=(opts.player&&char.artifact&&E.ARTIFACTS[char.artifact]&&E.ownsArtifact(char.artifact))?char.artifact:null;
    {const lv=this.art?Math.max(1,E.artLevel(this.art)):1;this.artLv=lv;this.artK=1+(lv-1)*.2;this.artKd=1+(lv-1)*.1;}const K=this.artK,Kd=this.artKd;
    if(this.art==='swift_feather')this.speed*=1+.1*K;if(this.art==='shell_charm')this.defMul*=1-.2*Kd;if(this.art==='thunder_fang')this.dmgMul*=1+.25*K;
    if(this.art==='sand_hourglass')this.cdMul=1-.25*K;if(this.art==='ancient_shell')this.defMul*=1-.4*Kd;if(this.art==='phoenix_feather')this.cdMul=1-.4*Kd;if(this.art==='frost_fang')this.dmgMul*=1+.08*K;if(this.art==='mantis_crown'){const b=(Math.min(3,this.artLv||1)-1)*.05;this.speed*=1.15+b;this.dmgMul*=1.25+b;this.defMul*=.75-b;}if(this.art==='shadow_cloak')this.detect*=Math.max(.3,1-.45*Kd);
    if(this.art)this.makeAura();
  }
  makeAura(){const A=E.ARTIFACTS[this.art],col=E.RARITY[A.rarity].color,thorns=this.art==='thorn_crown';
    const cv=document.createElement('canvas');cv.width=cv.height=256;const g=cv.getContext('2d');
    const gr=g.createRadialGradient(128,128,60,128,128,126);gr.addColorStop(0,'rgba(0,0,0,0)');gr.addColorStop(.7,col+'55');gr.addColorStop(.86,col+'cc');gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(0,0,256,256);
    const mat=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(cv),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});mat.map.colorSpace=THREE.SRGBColorSpace;
    const R=thorns?this.radius+1.2:this.radius*1.25;const m=new THREE.Mesh(new THREE.PlaneGeometry(R*2,R*2),mat);m.rotation.x=-Math.PI/2;m.position.y=.04;m.renderOrder=2;this.root.add(m);this.aura=m;this.auraR=R;
    if(thorns){new THREE.TextureLoader().load(E.artIcon('thorn_crown'),t=>{t.colorSpace=THREE.SRGBColorSpace;const tm=new THREE.Mesh(new THREE.PlaneGeometry(R*2.1,R*2.1),new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,opacity:.9}));tm.rotation.x=-Math.PI/2;tm.position.y=.05;tm.renderOrder=3;this.root.add(tm);this.thornMesh=tm;});}}
  get pos(){return this.root.position;}
  has(fx){return this.fx[fx]>0;}
  face(dx,dz){if(Math.abs(dx)+Math.abs(dz)<1e-4)return;const target=Math.atan2(-dz,dx);let d=target-this.heading;d=Math.atan2(Math.sin(d),Math.cos(d));this.heading+=d*.25;this.root.rotation.y=this.heading;
    this.facing.set(Math.cos(this.heading),0,-Math.sin(this.heading));}
  setFacingNow(dx,dz){this.heading=Math.atan2(-dz,dx);this.root.rotation.y=this.heading;this.facing.set(Math.cos(this.heading),0,-Math.sin(this.heading));}
  update(dt,t,moving){
    for(const k in this.fx)this.fx[k]=Math.max(0,this.fx[k]-dt);
    for(let i=0;i<3;i++)this.cd[i]=Math.max(0,this.cd[i]-dt);this.biteCd=Math.max(0,this.biteCd-dt);this.stun=Math.max(0,this.stun-dt);this.inv=Math.max(0,this.inv-dt);
    // gravity
    const g=this.has('glide')?4:24;this.vel.y-=g*dt;if(this.has('glide')&&this.vel.y<-1.2)this.vel.y=-1.2;
    this.pos.y+=this.vel.y*dt;const fl=gy(this.pos.x,this.pos.z);const stick=this.onGround&&this.vel.y<=0&&this.pos.y-fl<.35*Math.max(1,this.root.scale.x);if(this.pos.y<=fl||stick){this.pos.y=fl;if(this.vel.y<0){if(!this.onGround&&this.onLand)this.onLand();this.vel.y=0;}this.onGround=true;this.jumps=0;}else this.onGround=false;
    this._t=t;this.model.userData.setGait(moving);this.model.userData.update(t);
    // camo look
    const camo=this.has('camo');if(camo!==this._camo){this._camo=camo;this.model.traverse(o=>{const m=o.material;if(m&&!Array.isArray(m)){if(!m.userData.orig)m.userData.orig={t:m.transparent,o:m.opacity};m.transparent=camo||m.userData.orig.t;m.opacity=camo?.2:m.userData.orig.o;m.needsUpdate=true;}});}
    if(this.shield)this.shield.visible=this.has('armour');
    this.model.visible=this.has('burrow')?false:this.inv>0?(Math.floor(t*14)%2===0):true;
    if(this.has('shellspin')){this.model.rotation.y+=dt*20;this._spun=true;}else if(this._spun){this._spun=false;this.model.rotation.y=0;}
    if(this.aura){this.aura.material.opacity=.65+Math.sin(t*3)*.25;this.aura.rotation.z+=dt*.4;if(this.thornMesh)this.thornMesh.rotation.z-=dt*.7;}
  }
  jump(power){const canDouble=(this.has('climb')&&this.jumps<2)||(!this.onGround&&this.jumps<1+(this.airJumps||0));if(this.onGround||canDouble){if(!this.onGround&&this.onAirJump)this.onAirJump();this.vel.y=this.jumpV*(power||1)*(this.onGround?1:.9);this.onGround=false;this.jumps++;const u=this.model.userData;if(u.jump)u.jump(this._t||0);return true;}return false;}
  damage(n,from){if(this.has('armour')||this.has('dash')||this.has('burrow')||this.inv>0)return 0;if(this.has('shellspin'))n*=.3;if(this.has('camo')&&Math.random()<.6)return 0;const d=Math.round(n*this.defMul);this.hp=Math.max(0,this.hp-d);this.inv=.35;if(d>0){const u=this.model.userData;if(u.hurt)u.hurt(this._t||0);}return d;}
}
export function makeShield(c){const m=new THREE.Mesh(new THREE.SphereGeometry(1,24,16),new THREE.MeshBasicMaterial({color:0x7fd8ff,transparent:true,opacity:.22,depthWrite:false}));
  m.scale.setScalar(Math.max(1.1,c.radius*1.7));m.position.y=c.height*.5;m.visible=false;c.root.add(m);c.shield=m;}

/* ---------------- effects ---------------- */
export const effects=[];
export function addFx(o,life,upd){o.userData.life=life;o.userData.age=0;o.userData.upd=upd;scene.add(o);effects.push(o);return o;}
export function updateFx(dt){for(let i=effects.length-1;i>=0;i--){const o=effects[i];o.userData.age+=dt;if(o.userData.upd)o.userData.upd(o,dt,o.userData.age/o.userData.life);if(o.userData.age>=o.userData.life){scene.remove(o);effects.splice(i,1);}}}
export function clearFx(){effects.length=0;}
export function ring(pos,color,maxR){const m=new THREE.Mesh(new THREE.RingGeometry(.8,1,40),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.8,side:THREE.DoubleSide,depthWrite:false}));
  m.rotation.x=-Math.PI/2;m.position.copy(pos).setYg(.06);return addFx(m,.45,(o,dt,k)=>{o.scale.setScalar(.3+k*maxR);o.material.opacity=.8*(1-k);});}
export function burst(pos,color,n){const g=new THREE.BufferGeometry(),p=[],vs=[];for(let i=0;i<(n||18);i++){p.push(pos.x,pos.y,pos.z);vs.push(V(rand(-1,1),rand(.5,2),rand(-1,1)).multiplyScalar(rand(1.5,3.5)));}
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));const pts=new THREE.Points(g,new THREE.PointsMaterial({color,size:.18,transparent:true,depthWrite:false}));
  return addFx(pts,.6,(o,dt,k)=>{const a=o.geometry.attributes.position;for(let i=0;i<vs.length;i++){vs[i].y-=9*dt;a.setXYZ(i,a.getX(i)+vs[i].x*dt,a.getY(i)+vs[i].y*dt,a.getZ(i)+vs[i].z*dt);}a.needsUpdate=true;o.material.opacity=1-k;});}
const _puffG=new THREE.SphereGeometry(1,10,8);
export function flame(c,o){o=o||{};const cols=o.colors||[0xffd040,0xff6a10],l=new THREE.PointLight(o.light||0xff8a2a,5,8,1.5);l.position.set(1.2,c.height*.6,0);c.root.add(l);let acc=0;
  return addFx(new THREE.Object3D(),o.dur||SKILL_FX.fire.dur,(ob,dt,k)=>{acc+=dt;l.intensity=4+Math.random()*2;
    while(acc>.018){acc-=.018;const p=new THREE.Mesh(_puffG,new THREE.MeshBasicMaterial({color:Math.random()<.4?cols[0]:cols[1],transparent:true,opacity:.85,blending:THREE.AdditiveBlending,depthWrite:false}));
      const F=c.facing,side=V(-F.z,0,F.x);p.position.copy(c.pos).addScaledVector(F,c.radius+.2).setY(c.pos.y+c.height*.55);
      const v=F.clone().multiplyScalar(rand(7,10)).addScaledVector(side,rand(-1.6,1.6)).add(V(0,rand(-.3,1),0));p.scale.setScalar(.12);
      addFx(p,.42,(q,dt2,kk)=>{q.position.addScaledVector(v,dt2);q.scale.setScalar(.12+kk*.7);q.material.opacity=.85*(1-kk);});}
    if(k>=.98)c.root.remove(l);});}
export function projectile(from,dir,color,speed,size,onHit,targets,life){
  const m=new THREE.Mesh(new THREE.SphereGeometry(size||.22,14,10),new THREE.MeshBasicMaterial({color}));m.position.copy(from);
  const v=dir.clone().setY(0).normalize().multiplyScalar(speed||14);
  return addFx(m,life||1.4,(o,dt)=>{o.position.addScaledVector(v,dt);for(const t of targets()){if(!t.alive)continue;if(t.pos.distanceTo(o.position)<t.radius+.35){onHit(t,o.position);o.userData.age=o.userData.life;break;}}});
}
export function sparkle(c,color){burst(c.pos.clone().setYg(c.height*.6),color,24);}

/* ---------------- HUD helpers ---------------- */
export function setSkillButtons(c){
  document.querySelectorAll('.skillbtn').forEach((b,i)=>{const k=c.skills[i];if(!k){b.hidden=true;return;}b.hidden=false;
    b.querySelector('.ic').textContent=E.SKILLS[k].icon;b.querySelector('.nm').textContent=E.SKILLS[k].name;b.querySelector('.key').textContent=String(i+1);});
}
export function updateSkillButtons(c){document.querySelectorAll('.skillbtn').forEach((b,i)=>{const k=c.skills[i];if(!k)return;const cd=SKILL_FX[k].cd,left=c.cd[i];
  b.style.setProperty('--p',left>0?(left/cd*100).toFixed(1)+'%':'0%');b.classList.toggle('ready',left<=0);b.classList.toggle('active',c.fx[k]>0);});}
let toastT=null;export function say(t,ms){const el=$('#say');el.textContent=t;el.classList.add('show');clearTimeout(toastT);toastT=setTimeout(()=>el.classList.remove('show'),ms||1600);}
