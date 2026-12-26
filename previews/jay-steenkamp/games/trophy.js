/* Trophies: the celestial feathers and the golden egg, drawn in 3D.
   One small hidden renderer draws every viewer, then copies the picture into each viewer's own canvas. */
import * as THREE from './vendor/three.module.min.js';
import {GLTFLoader} from './vendor/GLTFLoader.js';
import {MeshoptDecoder} from './vendor/meshopt_decoder.module.js';
import * as SkeletonUtils from './vendor/SkeletonUtils.js';
export const cloneModel=o=>SkeletonUtils.clone(o);

const loader=new GLTFLoader();loader.setMeshoptDecoder(MeshoptDecoder);
const cache={};
export function loadTrophy(name){
  if(!cache[name])cache[name]=loader.loadAsync(new URL('models/trophy_'+name+'.glb',import.meta.url).href);
  return cache[name];}

let R=null,envTex=null,envReady=null;
function renderer(){
  if(R)return R;
  const cv=document.createElement('canvas');
  R=new THREE.WebGLRenderer({canvas:cv,alpha:true,antialias:true,preserveDrawingBuffer:true});
  R.setClearColor(0x000000,0);R.outputColorSpace=THREE.SRGBColorSpace;R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1.1;
  envReady=import('./vendor/RoomEnvironment.js').then(m=>{const pm=new THREE.PMREMGenerator(R);envTex=pm.fromScene(new m.RoomEnvironment(),.04).texture;viewers.forEach(v=>v.scene.environment=envTex);}).catch(()=>{});
  return R;}

function makeScene(){
  const scene=new THREE.Scene();if(envTex)scene.environment=envTex;
  scene.add(new THREE.HemisphereLight(0xfff4d6,0x2a3a2a,1.4));
  const key=new THREE.DirectionalLight(0xffffff,2.2);key.position.set(1.5,2.5,2);scene.add(key);
  const rim=new THREE.DirectionalLight(0xffe08a,1.4);rim.position.set(-2,1,-2);scene.add(rim);
  return scene;}

function frameObject(obj,cam,fill){
  const box=new THREE.Box3().setFromObject(obj),c=box.getCenter(new THREE.Vector3()),s=box.getSize(new THREE.Vector3());
  const r=Math.max(s.x,s.y,s.z)*.5*(fill||1.25);const d=r/Math.tan(THREE.MathUtils.degToRad(cam.fov/2));
  cam.position.set(c.x,c.y+r*.15,c.z+d);cam.lookAt(c);cam.near=d/50;cam.far=d*10;cam.updateProjectionMatrix();}

const viewers=new Set();let running=false,last=0;
function tick(now){
  const dt=Math.min(.05,(now-(last||now))/1000);last=now;
  for(const v of viewers){
    if(!v.canvas.isConnected){v.dispose();continue;}
    if(!v.obj||v.canvas.offsetParent===null)continue;
    v.mixer&&v.mixer.update(dt);if(v.spin)v.obj.rotation.y+=dt*v.spin;
    const w=v.canvas.clientWidth||v.canvas.width,h=v.canvas.clientHeight||v.canvas.height;if(!w||!h)continue;
    const pr=Math.min(2,devicePixelRatio||1),W=Math.round(w*pr),H=Math.round(h*pr);
    if(v.canvas.width!==W||v.canvas.height!==H){v.canvas.width=W;v.canvas.height=H;}
    const r=renderer();r.setSize(W,H,false);v.cam.aspect=W/H;v.cam.updateProjectionMatrix();r.render(v.scene,v.cam);
    const g=v.ctx;g.clearRect(0,0,W,H);g.drawImage(r.domElement,0,0);}
  if(viewers.size)requestAnimationFrame(tick);else running=false;}

/* a live viewer in a canvas: viewTrophy(canvas,'egg',{clip:'idle',spin:.6}) */
export function viewTrophy(canvas,name,opts={}){
  const v={canvas,ctx:canvas.getContext('2d'),scene:makeScene(),cam:new THREE.PerspectiveCamera(30,1,.01,100),obj:null,mixer:null,spin:opts.spin||0,actions:{},
    play(clip,once){const a=v.actions[clip];if(!a)return 0;v.mixer.stopAllAction();a.reset();if(once){a.setLoop(THREE.LoopOnce,1);a.clampWhenFinished=true;}a.play();return a.getClip().duration;},
    dispose(){viewers.delete(v);}};
  viewers.add(v);
  v.ready=loadTrophy(name).then(gl=>{
    const obj=SkeletonUtils.clone(gl.scene);v.obj=obj;v.scene.add(obj);v.mixer=new THREE.AnimationMixer(obj);
    for(const c of gl.animations)v.actions[c.name]=v.mixer.clipAction(c);
    v.mixer.update(0);frameObject(obj,v.cam,opts.fill);
    if(opts.clip!==false)v.play(opts.clip||'idle',opts.once);return v;});
  if(!running){running=true;last=0;requestAnimationFrame(tick);}
  return v;}

/* a still picture (for small icons) */
const stills={};
export function trophyImage(name,w=96,h=160){
  const key=name+w+'x'+h;
  renderer();if(!stills[key])stills[key]=Promise.all([loadTrophy(name),envReady]).then(([gl])=>{
    const r=renderer(),scene=makeScene(),cam=new THREE.PerspectiveCamera(30,w/h,.01,100);
    const obj=SkeletonUtils.clone(gl.scene);scene.add(obj);const mx=new THREE.AnimationMixer(obj);const idle=gl.animations.find(a=>a.name==='idle');if(idle){mx.clipAction(idle).play();mx.update(.4);}
    frameObject(obj,cam,1.1);r.setSize(w*2,h*2,false);cam.aspect=w/h;cam.updateProjectionMatrix();r.render(scene,cam);return r.domElement.toDataURL('image/png');});
  return stills[key];}
