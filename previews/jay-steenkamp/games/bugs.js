/* Cartoon bugs for the game: fly, grasshopper, beetle and spider.
   Each bug model is loaded once; its parts are merged into one skinned mesh (plus see-through wings)
   so lots of bugs can be on screen without slowing the phone down. */
import * as THREE from './vendor/three.module.min.js';
import {GLTFLoader} from './vendor/GLTFLoader.js';
import {MeshoptDecoder} from './vendor/meshopt_decoder.module.js';
import * as SkeletonUtils from './vendor/SkeletonUtils.js';
import {mergeGeometries} from './vendor/BufferGeometryUtils.js';

const FILES={fly:'models/bug_fly.glb?v=1',hopper:'models/bug_hopper.glb?v=1',beetle:'models/bug_beetle.glb?v=1',spider:'models/bug_spider.glb?v=1'};
const EXTRA={loki:'models/loki.glb?v=1'}; // loaded only when needed (Loki, the main boss)
// how long the bug is in game units, per unit of mob size
const LEN={fly:1.0,hopper:1.3,beetle:1.05,spider:1.3,loki:1};
// colour variants: tint for the shell/body parts
const VARIANTS={
  fly:{normal:null},
  hopper:{normal:null,gold:[1.0,.78,.22]},
  beetle:{blue:null,purple:[.45,.16,.78],green:[.12,.62,.28],red:[.82,.12,.1]},
  spider:{normal:null,dark:[.32,.3,.38],orange:[1.0,.55,.2]},
  loki:{normal:null}};
const loader=new GLTFLoader();loader.setMeshoptDecoder(MeshoptDecoder);
export const BANK={};
export const bugsReady=Promise.all(Object.keys(FILES).map(k=>loader.loadAsync(new URL(FILES[k],import.meta.url).href).then(gl=>{BANK[k]=prep(k,gl);}).catch(e=>console.warn('bug model',k,e))));
export function hasBug(k){return !!BANK[k];}
const extraP={};export function loadExtra(k){if(!extraP[k])extraP[k]=loader.loadAsync(new URL(EXTRA[k],import.meta.url).href).then(gl=>{BANK[k]=prep(k,gl);}).catch(e=>{console.warn('model',k,e);extraP[k]=null;});return extraP[k];}

// copy an attribute (possibly interleaved / quantized) into a plain array so parts can be merged
const GET=['getX','getY','getZ','getW'];
function plain(attr,intType){const n=attr.count,k=attr.itemSize,out=intType?new Uint16Array(n*k):new Float32Array(n*k);for(let i=0;i<n;i++)for(let j=0;j<k;j++)out[i*k+j]=attr[GET[j]](i);return new THREE.BufferAttribute(out,k);}
function plainGeo(g){const o=new THREE.BufferGeometry();for(const name of ['position','normal','uv','skinIndex','skinWeight'])if(g.attributes[name])o.setAttribute(name,plain(g.attributes[name],name==='skinIndex'));
  if(g.index)o.setIndex(Array.from(g.index.array));
  for(const name in g.morphAttributes){o.morphAttributes[name]=g.morphAttributes[name].map(a=>plain(a,false));}o.morphTargetsRelative=g.morphTargetsRelative;return o;}
function prep(kind,gl){const scene=gl.scene;scene.updateMatrixWorld(true);
  const skinned=[];scene.traverse(o=>{if(o.isSkinnedMesh)skinned.push(o);});
  const wings=skinned.filter(m=>m.material.name==='Wings'),solid=skinned.filter(m=>m.material.name!=='Wings');
  const base=solid.find(m=>m.material.name==='Body')||solid[0];
  // one geometry per colour variant: the material's own colour is baked into vertex colours, the body part takes the variant tint
  const geos={};let ok=true;
  for(const vn in VARIANTS[kind]){const tint=VARIANTS[kind][vn];const parts=[];
    for(const m of solid){const g=plainGeo(m.geometry);
      const c=m.material.color.clone();if(tint&&m.material.name==='Body')c.setRGB(tint[0],tint[1],tint[2]);
      const n=g.attributes.position.count,arr=new Float32Array(n*3);for(let i=0;i<n;i++){arr[i*3]=c.r;arr[i*3+1]=c.g;arr[i*3+2]=c.b;}g.setAttribute('color',new THREE.BufferAttribute(arr,3));parts.push(g);}
    let merged=null;try{merged=mergeGeometries(parts,false);}catch(e){merged=null;}
    if(!merged){ok=false;break;}merged.userData.shared=true;geos[vn]=merged;}
  const mat=base.material.clone();mat.color.set(0xffffff);mat.vertexColors=true;mat.userData.shared=true;
  const gold=mat.clone();gold.emissive=new THREE.Color(0x6a4a00);gold.emissiveIntensity=.6;gold.metalness=.35;gold.roughness=.3;gold.userData.shared=true;
  if(wings[0]){wings[0].material.transparent=true;wings[0].material.depthWrite=false;wings[0].material.side=THREE.DoubleSide;wings[0].material.userData.shared=true;}
  if(ok){base.geometry=geos[Object.keys(geos)[0]];base.material=mat;for(const m of solid)if(m!==base)m.parent.remove(m);}
  scene.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=false;o.frustumCulled=false;if(o.geometry)o.geometry.userData.shared=true;}});
  const box=new THREE.Box3().setFromObject(scene,true),sz=box.getSize(new THREE.Vector3());
  const clips={};for(const a of gl.animations)clips[a.name]=a;
  return {kind,scene,geos,ok,mat,gold,len:Math.max(sz.z,sz.x*.8),clips};}

// make one bug. size is the mob size; returns {obj, update(dt,move,t), play(name), hurt(), dispose()}
export function makeBug(kind,size,variant){const B=BANK[kind];if(!B)return null;
  const inner=SkeletonUtils.clone(B.scene);inner.rotation.y=Math.PI/2; // models face +Z, the game faces +X
  let body=null;inner.traverse(o=>{if(o.isSkinnedMesh&&o.material.name!=='Wings'&&!body)body=o;});
  const vn=variant&&B.geos[variant]?variant:Object.keys(B.geos)[0];
  if(B.ok&&body){body.geometry=B.geos[vn];body.material=vn==='gold'?B.gold:B.mat;}
  const k=size*LEN[kind]/B.len;inner.scale.setScalar(k);
  const obj=new THREE.Group();obj.add(inner);
  const mixer=new THREE.AnimationMixer(inner),act={};for(const n in B.clips)act[n]=mixer.clipAction(B.clips[n]);
  const idle=act.idle,move=act.move;if(idle){idle.play();}if(move){move.play();move.setEffectiveWeight(0);}
  for(const n of ['attack','hurt','death','eat','happy','jump','fly','rear_up','bark'])if(act[n]){act[n].setLoop(THREE.LoopOnce,1);act[n].clampWhenFinished=n==='death';}
  mixer.update(Math.random()*2);
  let one=null,oneEnd=0,mw=0,lastT=null,blinkAt=1+Math.random()*3,blinkT=-1,hurtT=0;
  const morph=body&&body.morphTargetDictionary?body:null;
  let shadow=null;
  const api={obj,kind,
    setShadow(on){if(on===shadow)return;shadow=on;inner.traverse(o=>{if(o.isMesh)o.castShadow=on;});},
    play(n,t){const a=act[n];if(!a)return;if(one&&one!==a)one.fadeOut(.08);a.reset().setEffectiveWeight(1).fadeIn(.06).play();one=a;oneEnd=n==='death'?1e9:(t||0)+a.getClip().duration*.95;},
    hurt(t){api.play('hurt',t);hurtT=(t||0)+.5;},
    update(dt,mv,t){dt=Math.min(.1,dt);mw+=((mv>.15?1:0)-mw)*Math.min(1,dt*8);
      if(one&&t>oneEnd){one.fadeOut(.15);one=null;}
      const w=one?.15:1;if(idle)idle.setEffectiveWeight((1-mw)*w);if(move){move.setEffectiveWeight(mw*w);move.timeScale=.8+mv*.6;}
      mixer.update(dt);
      if(morph){const d=morph.morphTargetDictionary,inf=morph.morphTargetInfluences;if(t>blinkAt&&blinkT<0){blinkT=t;blinkAt=t+2+Math.random()*3;}
        let bl=0;if(blinkT>=0){const e=(t-blinkT)/.16;bl=e<1?Math.sin(e*Math.PI):0;if(e>=1)blinkT=-1;}
        if(d.blink!=null)inf[d.blink]=bl;if(d.hurt!=null)inf[d.hurt]=t<hurtT?1:0;if(d.angry!=null)inf[d.angry]=one===act.attack?1:0;}},
    dispose(){mixer.stopAllAction();mixer.uncacheRoot(inner);}};
  return api;}
