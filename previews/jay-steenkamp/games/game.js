import {THREE,E,V,rand,clamp,$,load,store,savedCreatures,activeCreature,randomCreature,renderer,camera,newScene,followShadow,
  ground,rock,log,fern,mushroom,bush,flowers,cricket,fly,beetle,bird,input,readMove,consume,Creature,SKILL_FX,makeShield,
  addFx,updateFx,clearFx,ring,burst,flame,projectile,sparkle,setSkillButtons,updateSkillButtons,say,bakeStatic,perfTick,tree,crown} from './game-core.js?v=62';
import * as core from './game-core.js?v=62';
import * as BUGS from './bugs.js?v=4';
const sc=()=>core.scene;
function bakeNow(cell){cell=cell||34;const roots=sc().children.filter(o=>(o.isMesh||o.isGroup)&&!o.userData.dynamic);
  // bake in square chunks so the camera and the shadow only draw the chunks near the player (bigger chunks further out)
  const cells=new Map();for(const o of roots){const d=Math.hypot(o.position.x,o.position.z);const c=d<95?cell:d<210?cell*2.2:cell*3.6;
    const k=c+':'+Math.floor(o.position.x/c)+','+Math.floor(o.position.z/c);if(!cells.has(k))cells.set(k,[]);cells.get(k).push(o);}
  for(const list of cells.values())sc().add(bakeStatic(list));}

function arenaHeight(Rf,hill){const f=core.env.fbm2;return (x,z)=>{const d=Math.hypot(x,z);if(d<Rf)return 0;const k=Math.min(1,(d-Rf)/14);const sm=k*k*(3-2*k);return sm*hill+f(x*.07,z*.07,3)*sm*hill*.45+Math.max(0,d-Rf-30)*.25;};}
function arenaGround(Rf,hill,grassN,keep){const H=arenaHeight(Rf,hill);core.setGround(H);sc().add(core.env.terrain(Rf+120,H,{rings:80,segs:160,hscale:hill}));
  const g=core.env.makeGrass(sc(),{count:grassN||(core.isLowPower?2200:4000),radius:Math.min(26,Rf+6),height:H,keep});sc().userData.grass=g;sc().userData.grassAt=()=>V(0,0,0);return H;}
function addLife(o,at){sc().userData.life=core.env.makeLife(sc(),o);sc().userData.lifeAt=at;}
function liftAll(H){for(const o of sc().children){if(o.userData.dynamic||!(o.isMesh||o.isGroup))continue;o.position.y+=H(o.position.x,o.position.z);}}
/* ================= state ================= */
let char=null,player=null,mode=null,state='menu',T=0,last=performance.now(),slowT=0;
const BEST={runner:'jsgames.best.runner',world:'jsgames.best.grow',hunt:'jsgames.best.hunt',huntLevel:'jsgames.best.huntLevel',battle:'jsgames.best.battle'};
const HUNT_ICON={cricket:{i:'🦗',n:'cricket',p:'crickets'},fly:{i:'🪰',n:'fly',p:'flies'},golden:{i:'🌟',n:'golden hopper',p:'golden hoppers'},beetle:{i:'🪲',n:'beetle',p:'beetles'}};

/* ================= skills (shared) ================= */
function useSkill(c,i,ctx){
  const k=c.skills[i];if(!k||c.cd[i]>0||c.stun>0)return false;const fx=SKILL_FX[k];c.cd[i]=fx.cd*(c.cdMul||1);if(fx.dur)c.fx[k]=fx.dur;
  const P=c.pos,F=c.facing,mul=c.dmgMul,mouth=P.clone().addScaledVector(F,c.radius+.3).setYg(c.height*.5);
  const tg=()=>ctx.targets?ctx.targets(c):[];
  switch(k){
    case 'superjump':c.vel.y=c.jumpV*1.75;c.onGround=false;c.slam=true;ring(P,0xb8f24c,2.4);break;
    case 'tongue':{if(ctx.pull)ctx.pull(c,7.5);let best=null,bd=7.5;for(const t of tg()){if(!t.alive)continue;const d=t.pos.distanceTo(P);if(d<bd){bd=d;best=t;}}
      if(best&&ctx.battle){best.pos.lerp(P.clone().addScaledVector(F,c.radius+best.radius+.2),.85);best.hit(6*mul,c,'tongue');}if(!(c.model.userData.tongue&&c.model.userData.tongue(T)))c.model.userData.flick(T);break;}
    case 'venom':projectile(mouth,F,0x8cff4a,16,.24,(t,p)=>{t.hit(15*mul,c,'venom');burst(p,0x8cff4a,16);},tg);if(ctx.blast)ctx.blast(c,9,'venom');break;
    case 'web':projectile(mouth,F,0xf4f4f4,15,.28,(t,p)=>{t.hit(6*mul,c,'web');t.stunFor&&t.stunFor(1.8);burst(p,0xffffff,16);},tg);if(ctx.blast)ctx.blast(c,9,'web');break;
    case 'tailwhip':if(c.model.userData.swipe)c.model.userData.swipe(T);ring(P,new THREE.Color(c.char.colors.accent).getHex(),2.8);for(const t of tg()){if(t.alive&&t.pos.distanceTo(P)<2.6+t.radius){t.hit(12*mul,c,'whip');t.knock&&t.knock(t.pos.clone().sub(P).setY(0).normalize(),6);}}if(ctx.blast)ctx.blast(c,3.2,'whip',true);break;
    case 'fire':flame(c);break;
    case 'dash':c._dashHit=new Set();if(c.model.userData.dash)c.model.userData.dash(T);break;
    case 'glide':c.vel.y=Math.max(c.vel.y,5);c.onGround=false;if(c.model.userData.glide)c.model.userData.glide(T);break;
    case 'nightvision':slowT=fx.dur;document.body.classList.add('nv');setTimeout(()=>document.body.classList.remove('nv'),fx.dur*1000);break;
    case 'megabite':c.model.userData.react(T);for(const t of tg()){if(!t.alive)continue;const d=t.pos.clone().sub(P);if(d.length()<2.2+t.radius&&d.setY(0).normalize().dot(F)>.3){t.hit(26*mul,c,'bite');burst(t.pos.clone().setYg(.6),0xffffff,20);}}if(ctx.blast)ctx.blast(c,3.4,'bite');break;
    case 'burrow':{const sc=c.root.scale.x||1;burst(P.clone().setYg(.2*sc),0x8a6a3a,26);ring(P,0x8a6a3a,2*sc);c._burrow=true;break;}
    case 'groundpound':if(!c.onGround){c.vel.y=-26;c.slam='pound';}else{c.vel.y=c.jumpV*.7;c.onGround=false;c.slam='pound';setTimeout(()=>{if(!c.onGround)c.vel.y=-26;},220);}break;
    case 'icebreath':flame(c,{colors:[0xbff0ff,0x3aa8ff],light:0x7ad0ff,dur:fx.dur});break;
    case 'sandtornado':sandTornado(c,ctx);break;
    case 'shellspin':ring(P,0x6ad0a0,2.4*(c.root.scale.x||1));break;
    case 'pounce':{let best=null,bd=9*(c.root.scale.x||1);for(const t of tg()){if(!t.alive)continue;const d=t.pos.distanceTo(P);if(d<bd){bd=d;best=t;}}
      const dir=best?best.pos.clone().sub(P).setY(0).normalize():F.clone();if(best&&c.face){c.face(dir.x,dir.z);}c.knockV=dir.multiplyScalar(Math.min(16,4+bd*1.6));c.vel.y=c.jumpV*.85;c.onGround=false;c.slam='pounce';if(c.model.userData.flick)c.model.userData.flick(T);break;}
  }
  if(c.isPlayer)say(E.SKILLS[k].icon+' '+E.SKILLS[k].name+'!',900);
  return true;
}
/* ---------- chests found while playing ---------- */
let TRO=null;import('./trophy.js?v=2').then(m=>{TRO=m;['common','rare','epic','legendary'].forEach(r=>m.loadTrophy('chest_'+r));}).catch(()=>{});
function rollChest(bias){const w=[['common',60-bias*2],['rare',28+bias],['epic',10+bias*.6],['legendary',2+bias*.4]];let r=Math.random()*w.reduce((s,x)=>s+Math.max(0,x[1]),0);for(const [k,v] of w){if((r-=Math.max(0,v))<=0)return k;}return 'common';}
function spawnChest(rarity,pos,size){const g=new THREE.Group();g.position.copy(pos);const col=new THREE.Color(E.RARITY[rarity].color);
  const beam=new THREE.Mesh(new THREE.CylinderGeometry(.22,.32,1,14,1,true),new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:.32,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide}));
  beam.scale.set(size,size*12,size);beam.position.y=size*6;g.add(beam);const ch={obj:g,rarity,mixer:null,r:size*.35,beam};
  if(TRO)TRO.loadTrophy('chest_'+rarity).then(gl=>{const o=TRO.cloneModel(gl.scene);o.scale.setScalar(size/.5);o.traverse(m=>{if(m.isMesh){m.castShadow=true;m.frustumCulled=false;}});g.add(o);ch.mixer=new THREE.AnimationMixer(o);const a=gl.animations.find(x=>x.name==='idle');if(a)ch.mixer.clipAction(a).play();}).catch(()=>{});
  sc().add(g);return ch;}
function foundChest(r){E.addChest(r);if(mode){(mode.found||(mode.found=[])).push(r);}}
function chestName(r){return E.RARITY[r].name+' chest';}
function artTick(c,dt,ctx){if(!c.art)return;const tg=ctx.targets?ctx.targets(c):[];const sc=c.root.scale.x||1;
  if(c.art==='thorn_crown'){c._thT=(c._thT||0)-dt;if(c._thT<=0){c._thT=.5;for(const t of tg){if(!t.alive)continue;if(t.pos.distanceTo(c.pos)<(c.auraR||c.radius+1.2)*sc+t.radius*.5){t.hit(7*c.dmgMul*(c.artK||1),c,'thorns');burst(t.pos.clone().setYg(.4*sc),0xffc83a,8);}}}}
  if(c.art==='lokis_collar'){c._barkT=(c._barkT==null?3:c._barkT)-dt;if(c._barkT<=0){const near=tg.filter(t=>t.alive&&t.pos.distanceTo(c.pos)<(c.radius+3.2)*sc);if(near.length){c._barkT=7/(c.artKd||1);ring(c.pos,0xffc83a,4.5*sc);say('🦴 WOOF!',800);
      for(const t of near){t.hit(6*c.dmgMul,c,'bark');t.knock&&t.knock(t.pos.clone().sub(c.pos).setY(0).normalize(),9);t.stunFor&&t.stunFor(.6);}}else c._barkT=.5;}}
  if(c.art==='bug_magnet'&&ctx.magnet)ctx.magnet(c,dt*(c.artK||1));
  if(c.art==='jungle_vine'&&c.hp>0&&c.hp<c.maxHp){c.hp=Math.min(c.maxHp,c.hp+c.maxHp*.012*(c.artK||1)*dt);}
  if(c.art==='sun_stone'){c._sunT=(c._sunT==null?4:c._sunT)-dt;if(c._sunT<=0){const near=tg.filter(t=>t.alive&&t.pos.distanceTo(c.pos)<(c.radius+3)*sc);if(near.length){c._sunT=6/(c.artKd||1);ring(c.pos,0xffe07a,4.2*sc);burst(c.pos.clone().setYg(1*sc),0xfff0a0,24);for(const t of near)t.hit(11*c.dmgMul*(c.artK||1),c,'sun');}else c._sunT=.5;}}
  if(c.art==='phoenix_feather'&&!c._pfUsed&&c.hp>0&&c.hp<c.maxHp*.3){c._pfUsed=true;flame(c);ring(c.pos,0xff7a2a,4.5*sc);burst(c.pos.clone().setYg(.8*sc),0xffa040,40);if(c.isPlayer)say('🔥 Phoenix Feather!',1200);
    for(const t of tg)if(t.alive&&t.pos.distanceTo(c.pos)<(c.radius+3.4)*sc){t.hit(22*c.dmgMul*(c.artK||1),c,'fire');t.knock&&t.knock(t.pos.clone().sub(c.pos).setY(0).normalize(),8);}setTimeout(()=>{c._pfUsed=false;},60000/(c.artKd||1));}}
function skillTick(c,dt,ctx){
  artTick(c,dt,ctx);
  const tg=()=>ctx.targets?ctx.targets(c):[];
  if(c.has('fire')){for(const t of tg()){if(!t.alive)continue;const d=t.pos.clone().sub(c.pos);if(d.length()<4+t.radius&&d.setY(0).normalize().dot(c.facing)>.55)t.hit(24*c.dmgMul*dt,c,'fire',true);}if(ctx.blast)ctx.blast(c,5,'fire');}
  if(c.has('icebreath')){for(const t of tg()){if(!t.alive)continue;const d=t.pos.clone().sub(c.pos);if(d.length()<(4*(c.root.scale.x||1))+t.radius&&d.setY(0).normalize().dot(c.facing)>.55){t.hit(12*c.dmgMul*dt,c,'ice',true);t.stunFor&&t.stunFor(.5);}}if(ctx.blast)ctx.blast(c,5,'ice');}
  if(c.has('shellspin')){c._spinT=(c._spinT||0)-dt;if(c._spinT<=0){c._spinT=.3;const sc=c.root.scale.x||1;for(const t of tg()){if(t.alive&&t.pos.distanceTo(c.pos)<c.radius+t.radius+.5*sc){t.hit(7*c.dmgMul,c,'spin');t.knock&&t.knock(t.pos.clone().sub(c.pos).setY(0).normalize(),6);burst(t.pos.clone().setYg(.4*sc),0x9fe8c8,6);}}}}
  if(c._burrow&&!c.has('burrow')){c._burrow=false;const sc=c.root.scale.x||1;ring(c.pos,0x8a6a3a,3.2*sc);burst(c.pos.clone().setYg(.3*sc),0x8a6a3a,30);if(c.model.userData.react)c.model.userData.react(T);
    for(const t of tg()){if(t.alive&&t.pos.distanceTo(c.pos)<(2.8*sc)+t.radius){t.hit(16*c.dmgMul,c,'burrow');t.knock&&t.knock(t.pos.clone().sub(c.pos).setY(0).normalize(),9);t.stunFor&&t.stunFor(.5);}}if(ctx.blast)ctx.blast(c,3.4,'burrow',true);}
  if(c.has('dash')&&c._dashHit){for(const t of tg()){if(t.alive&&!c._dashHit.has(t)&&t.pos.distanceTo(c.pos)<c.radius+t.radius+.2){c._dashHit.add(t);t.hit(10*c.dmgMul,c,'dash');t.knock&&t.knock(c.facing.clone(),7);}}}
}
function landSlam(c,ctx){c.onLand=()=>{if(!c.slam)return;const kind=c.slam;c.slam=false;const sc=c.root.scale.x||1,tg=ctx.targets?ctx.targets(c):[];
  if(kind==='pound'){ring(c.pos,0xffb03a,4.5*sc);ring(c.pos,0xffffff,3*sc);burst(c.pos.clone().setYg(.3*sc),0xc8a070,30);
    for(const t of tg){if(t.alive&&t.pos.distanceTo(c.pos)<(3.6*sc)+t.radius){t.hit(18*c.dmgMul,c,'slam');t.stunFor&&t.stunFor(1);t.knock&&t.knock(t.pos.clone().sub(c.pos).setY(0).normalize(),7);}}if(ctx.blast)ctx.blast(c,4.2,'slam',true);return;}
  if(kind==='pounce'){c.knockV=null;ring(c.pos,0xffd447,2.4*sc);for(const t of tg){if(t.alive&&t.pos.distanceTo(c.pos)<(1.9*sc)+t.radius){t.hit(22*c.dmgMul,c,'bite');t.stunFor&&t.stunFor(.6);burst(t.pos.clone().setYg(.5*sc),0xffffff,16);}}if(ctx.blast)ctx.blast(c,2.4,'bite');return;}
  ring(c.pos,0xb8f24c,3);for(const t of tg){if(t.alive&&t.pos.distanceTo(c.pos)<2.2+t.radius)t.hit(12*c.dmgMul,c,'slam');}};}
/* the sand tornado travels forward on its own, dragging and hurting what it touches */
function sandTornado(c,ctx){const sc=c.root.scale.x||1,g=new THREE.Group();const mat=new THREE.MeshBasicMaterial({color:0xe0b878,transparent:true,opacity:.55,depthWrite:false,side:THREE.DoubleSide});
  for(let i=0;i<4;i++){const m=new THREE.Mesh(new THREE.CylinderGeometry(.55+i*.32,.12+i*.18,.9,14,1,true),mat);m.position.y=.45+i*.75;g.add(m);}
  g.scale.setScalar(sc);g.position.copy(c.pos).addScaledVector(c.facing,c.radius+.6*sc);const v=c.facing.clone().setY(0).normalize().multiplyScalar(7*Math.sqrt(sc));const hitT=new Map();
  addFx(g,3,(o,dt,k)=>{o.position.addScaledVector(v,dt);o.position.y=core.gy(o.position.x,o.position.z);o.children.forEach((m,i)=>{m.rotation.y+=dt*(9+i*2);m.position.x=Math.sin(k*40+i)*.12;});mat.opacity=.55*(k>.85?(1-k)/.15:1);
    if(Math.random()<.4)burst(o.position.clone().setYg(.3*sc),0xd8b070,4);
    for(const t of (ctx.targets?ctx.targets(c):[])){if(!t.alive)continue;const d=t.pos.clone().sub(o.position).setY(0);if(d.length()<1.6*sc+t.radius){t.pos.addScaledVector(d.normalize(),-dt*4*sc);t.pos.addScaledVector(v,dt*.8);
      const n=(hitT.get(t)||0)-dt;if(n<=0){hitT.set(t,.45);t.hit(7*c.dmgMul,c,'tornado');t.stunFor&&t.stunFor(.5);}else hitT.set(t,n);}}});
  if(ctx.blast)ctx.blast(c,6,'tornado');}
function bite(c,ctx){if(c.biteCd>0||c.stun>0)return;c.biteCd=.45;c.model.userData.flick(T);
  for(const t of (ctx.targets?ctx.targets(c):[])){if(!t.alive)continue;const d=t.pos.clone().sub(c.pos);if(d.length()<c.radius+t.radius+.9&&d.setY(0).normalize().dot(c.facing)>.2){let bd=9*c.dmgMul;if(c.art==='rhino_horn'){bd*=1+.15*(c.artK||1);t.knock&&t.knock(d.clone(),8);}if(c.art==='celestial_claw'){c._clawN=(c._clawN||0)+1;if(c._clawN%5===0){bd*=3*(c.artKd||1);t.stunFor&&t.stunFor(1);ring(t.pos,0xc8b8ff,2.5*(c.root.scale.x||1));burst(t.pos.clone().setYg(.6),0xffffff,26);if(c.isPlayer)say('✨ Star strike!',700);}}
      t.hit(bd,c,'bite');if((c.art==='frost_crystal'||c.art==='frost_fang')&&t.stunFor){t.stunFor((c.art==='frost_fang'?1.4:.9)*(c.artKd||1));burst(t.pos.clone().setYg(.5),0x9fe8ff,10);}burst(t.pos.clone().setYg(.5),0xffffff,10);}}}

/* ================= camera helpers ================= */
const camT=V(0,0,0);
// the camera swings round behind the creature as it turns (unless you are steering the camera yourself)
function followYaw(c,moving,dt){if(!moving||moving<.2||(input.dragT&&performance.now()-input.dragT<1500))return;
  const want=Math.atan2(-Math.cos(c.heading),Math.sin(c.heading));let d=want-input.camYaw;d=Math.atan2(Math.sin(d),Math.cos(d));
  if(Math.abs(d)>2.3)return; // running towards the camera: leave it
  input.camYaw+=d*Math.min(1,dt*1.6*Math.min(1,moving));}
function chaseCam(target,dist,h,dt){const yaw=input.camYaw;const want=V(target.x+Math.sin(yaw)*dist,target.y+h,target.z+Math.cos(yaw)*dist);
  camera.position.lerp(want,1-Math.pow(.001,dt));{const g=core.gy(camera.position.x,camera.position.z)+.45;if(camera.position.y<g)camera.position.y=g;}camT.lerp(V(target.x,target.y+.8,target.z),1-Math.pow(.0005,dt));camera.lookAt(camT);}
function moveVec(){const m=readMove(),yaw=input.camYaw;const fx=-Math.sin(yaw),fz=-Math.cos(yaw),rx=Math.cos(yaw),rz=-Math.sin(yaw);return V(rx*m.x+fx*m.z,0,rz*m.x+fz*m.z);}
function standardMove(c,dt,ctx,obstacles,bound){
  let mv=c.stun>0?V(0,0,0):moveVec();const spd=c.speed*(c.has('dash')?2.6:1)*(c.has('climb')?1.15:1);
  if(c.has('dash')&&mv.lengthSq()<.01)mv=c.facing.clone();
  if(mv.lengthSq()>.0001){c.pos.addScaledVector(mv,spd*dt*Math.min(1,mv.length()*1.2));c.face(mv.x,mv.z);}
  if(c.knockV&&c.art==='ancient_shell'&&c.slam!=='pounce')c.knockV=null;
  if(c.knockV){c.pos.addScaledVector(c.knockV,dt);c.knockV.multiplyScalar(Math.pow(.02,dt));if(c.knockV.length()<.1)c.knockV=null;}
  collide(c,obstacles,bound);
  if(input.jump&&c.stun<=0)c.jump();if(input.bite)bite(c,ctx);for(let i=0;i<3;i++)if(input.skill[i])useSkill(c,i,ctx);
  return mv.length();
}
function collide(c,obstacles,bound){for(const o of obstacles||[]){const d=V(c.pos.x-o.x,0,c.pos.z-o.z),l=d.length(),r=o.r+c.radius*.7;if(l<r&&l>1e-4&&c.pos.y-(o.y||0)<(o.h||9)){c.pos.addScaledVector(d.normalize(),r-l);}}
  if(bound){const l=Math.hypot(c.pos.x,c.pos.z);if(l>bound){c.pos.x*=bound/l;c.pos.z*=bound/l;}}}

/* ================= MODE: endless runner ================= */
const Runner={name:'Endless Runner',
  setup(){newScene('forest');const fb=core.env.fbm2;this.H=(x,z)=>{const a=Math.abs(x);if(a<3.9)return 0;const k=Math.min(1,(a-3.9)/9),sm=k*k*(3-2*k);return sm*4.5+fb(x*.08,z*.08,3)*1.6*sm;};core.setGround(this.H);
    this.grass=core.env.makeGrass(sc(),{count:core.isLowPower?2400:4200,radius:22,height:this.H,keep:(x,z)=>Math.abs(x)>4.1});sc().userData.grass=this.grass;sc().userData.grassAt=()=>V(0,0,player.pos.z-10);
    addLife({butterflies:10,birds:5,motes:45,height:this.H},()=>[V(0,0,player.pos.z-12),1]);
    this.lanes=[-1.7,0,1.7];this.lane=1;this.z=0;this.speed=9;this.dist=0;this.bugs=0;this.hearts=3+(player.stats.defense>=7?1:0);this.items=[];this.tiles=[];this.nextZ=-18;this.decoZ=0;
    sc().add(player.root);player.pos.set(0,0,0);player.setFacingNow(0,-1);
    // every creature can clear the logs: same jump in the runner, whatever its stats
    player.jumpV=Math.max(player.jumpV,9.6);
    for(let i=0;i<6;i++)this.addTile(-i*40);
    this.ctx={targets:()=>[],blast:(c,range,kind,around)=>{for(const it of this.items){if(!it.alive||it.kind==='bug'||it.kind==='chest')continue;const dz=c.pos.z-it.z;if(dz>-.5&&dz<range&&(around||Math.abs(it.x-c.pos.x)<1.2)){it.alive=false;burst(it.obj.position.clone().setYg(.6),kind==='fire'?0xff8a2a:0xdddddd,22);sc().remove(it.obj);}}},
      pull:(c,r)=>{for(const it of this.items)if(it.alive&&it.kind==='bug'&&Math.abs(it.z-c.pos.z)<r+4)it.magnet=true;},
      magnet:(c,dt)=>{for(const it of this.items)if(it.alive&&it.kind==='bug'&&it.z<c.pos.z+1&&c.pos.z-it.z<7&&Math.abs(it.x-c.pos.x)<2.2)it.magnet=true;}};
    this.nextChest=350;
    landSlam(player,this.ctx);input.allowCamDrag=false;document.body.dataset.mode='runner';
    camera.position.set(0,3.4,7);this.updHud();},
  addTile(z){const g=new THREE.Mesh(new THREE.PlaneGeometry(7.5,40),new THREE.MeshStandardMaterial({map:core.soil(6),roughness:.95}));g.rotation.x=-Math.PI/2;g.position.set(0,0,z-20);g.receiveShadow=true;sc().add(g);
    if(!this.sideMat)this.sideMat=core.env.groundMaterial({tile:7});const sg=new THREE.PlaneGeometry(60,40,40,20);sg.rotateX(-Math.PI/2);sg.translate(0,0,z-20);{const pa=sg.attributes.position;for(let i=0;i<pa.count;i++){const x=pa.getX(i),zz=pa.getZ(i);pa.setY(i,Math.abs(x)<3.75?-.03:this.H(x,zz)-.01);}sg.computeVertexNormals();}const side=new THREE.Mesh(sg,this.sideMat);side.receiveShadow=true;sc().add(side);
    const deco=[];for(let i=0;i<9;i++){const tz=z-rand(0,40),tx=(Math.random()<.5?-1:1)*rand(8,22);const t=tree(rand(8,15));t.position.set(tx,this.H(tx,tz)-.1,tz);t.rotation.y=Math.random()*6;sc().add(t);deco.push(t);}
    for(let i=0;i<8;i++){const tz=z-rand(0,40),tx=(Math.random()<.5?-1:1)*rand(4.4,9);const f=Math.random()<.5?bush(rand(.7,1.3)):flowers(rand(.9,1.3));f.position.set(tx,this.H(tx,tz),tz);sc().add(f);deco.push(f);}
    for(let i=0;i<7;i++){const f=Math.random()<.5?fern(rand(.9,1.6)):(Math.random()<.5?mushroom(rand(.7,1.4)):rock(rand(.4,.9)));const fx=(Math.random()<.5?-1:1)*rand(4.6,10),fz=z-rand(0,40);f.position.set(fx,this.H(fx,fz),fz);sc().add(f);deco.push(f);}
    const baked=bakeStatic(deco);sc().add(baked);this.tiles.push({z,objs:[g,side,baked]});},
  spawn(){const z=this.nextZ;const r=Math.random();
    if(r<.38){const lane=Math.floor(Math.random()*3);const rs=rand(.65,.8),o=rock(rs);o.position.set(this.lanes[lane],rs*.2,z);sc().add(o);this.items.push({kind:'rock',x:this.lanes[lane],z,h:1.0,obj:o,alive:true});
      if(Math.random()<.4){const l2=(lane+1+Math.floor(Math.random()*2))%3;const rs2=rand(.65,.8),o2=rock(rs2);o2.position.set(this.lanes[l2],rs2*.2,z);sc().add(o2);this.items.push({kind:'rock',x:this.lanes[l2],z,h:1.0,obj:o2,alive:true});}}
    else if(r<.62){const o=log(6.2);o.position.set(0,.32,z);sc().add(o);this.items.push({kind:'log',x:0,z,h:.62,wide:true,obj:o,alive:true});}
    if(this.dist>this.nextChest&&TRO){this.nextChest=this.dist+rand(700,1100);const cl=Math.floor(Math.random()*3),cz=z-7;const ch=spawnChest(rollChest(Math.min(10,this.dist/600)),V(this.lanes[cl],0,cz),.9);this.items.push({kind:'chest',x:this.lanes[cl],z:cz,obj:ch.obj,ch,alive:true});}
    const lane=Math.floor(Math.random()*3),n=4+Math.floor(Math.random()*4);
    for(let i=0;i<n;i++){const b=cricket(Math.random()<.15);const bz=z-3-i*1.4;b.position.set(this.lanes[lane],.7,bz);sc().add(b);this.items.push({kind:'bug',gold:!!b.children.find(o=>o.isPointLight),x:this.lanes[lane],z:bz,obj:b,alive:true});}
    this.nextZ-=rand(10,16)*Math.min(1.4,this.speed/9);},
  update(dt){
    const p=player;this.speed=Math.min(24,this.speed+dt*.22);const sp=this.speed*(p.has('dash')?1.6:1);
    p.pos.z-=sp*dt;this.dist+=sp*dt;
    if(input.left||input.swipe==='left')this.lane=Math.max(0,this.lane-1);
    else if(input.right||input.swipe==='right')this.lane=Math.min(2,this.lane+1);
    p.pos.x+=(this.lanes[this.lane]-p.pos.x)*Math.min(1,dt*12);
    if(input.jump||input.swipe==='up'||input.upTap||input.tap)p.jump();
    if(input.bite)bite(p,this.ctx);for(let i=0;i<3;i++)if(input.skill[i])useSkill(p,i,this.ctx);
    skillTick(p,dt,this.ctx);
    p.update(dt,T,1);
    // spawn & cleanup
    while(this.nextZ>p.pos.z-90)this.spawn();
    const lastTile=this.tiles[this.tiles.length-1];if(lastTile.z>p.pos.z-160)this.addTile(lastTile.z-40);
    while(this.tiles.length&&this.tiles[0].z>p.pos.z+60){this.tiles.shift().objs.forEach(o=>sc().remove(o));}
    // collisions
    const immune=p.has('armour')||p.has('dash')||p.has('camo')||p.inv>0;
    for(const it of this.items){if(!it.alive)continue;
      if(it.kind==='chest'){it.ch.mixer&&it.ch.mixer.update(dt);if(Math.abs(it.z-p.pos.z)<1&&Math.abs(it.x-p.pos.x)<1.1){it.alive=false;sc().remove(it.obj);foundChest(it.ch.rarity);burst(it.obj.position.clone().setYg(.6),new THREE.Color(E.RARITY[it.ch.rarity].color).getHex(),30);say('📦 '+chestName(it.ch.rarity)+'!',1400);}continue;}
      if(it.kind==='bug'){it.obj.rotation.y+=dt*3;it.obj.position.y=.7+Math.sin(T*6+it.z)*.12;
        if(it.magnet){it.obj.position.lerp(p.pos.clone().setYg(.7),Math.min(1,dt*8));it.x=it.obj.position.x;it.z=it.obj.position.z;}
        if(Math.abs(it.z-p.pos.z)<.9&&Math.abs(it.x-p.pos.x)<.95&&p.pos.y<1.6){it.alive=false;sc().remove(it.obj);this.bugs+=it.gold?5:1;burst(it.obj.position,it.gold?0xffc83a:0xb8f24c,10);}continue;}
      if(Math.abs(it.z-p.pos.z)<.75&&(it.wide||Math.abs(it.x-p.pos.x)<1.0)&&p.pos.y<it.h){
        if(immune||p.has('glide')){continue;}
        it.alive=false;burst(it.obj.position.clone().setYg(.6),0xdddddd,18);sc().remove(it.obj);this.hearts--;p.inv=1.3;say('Ouch!',700);
        if(this.hearts<=0){if(p.art==='phoenix_ember'&&!this.phoenix){this.phoenix=true;this.hearts=1;p.inv=2.5;burst(p.pos.clone().setYg(.8),0xff7a2a,40);say('🔥 Phoenix Ember! Back in the race!',1800);}else{this.over();return;}}}}
    for(const it of this.items)if(it.alive&&it.z>p.pos.z+8){it.alive=false;sc().remove(it.obj);}
    this.items=this.items.filter(it=>it.alive);
    // camera
    const want=V(p.pos.x*.55,3.4,p.pos.z+6.8);camera.position.lerp(want,1-Math.pow(.002,dt));camera.lookAt(p.pos.x*.6,.9,p.pos.z-5);
    followShadow(p.pos);this.updHud();},
  score(){return Math.floor(this.dist/2)+this.bugs*10;},
  updHud(){$('#hudMain').innerHTML='<b>'+this.score()+'</b><small>score</small>';$('#hudSub').innerHTML='❤'.repeat(Math.max(0,this.hearts))+'<span class="dim">'+'❤'.repeat(Math.max(0,(3+(player.stats.defense>=7?1:0))-this.hearts))+'</span>  ·  🐛 '+this.bugs;},
  over(){const s=this.score(),b=load(BEST.runner)||0,nb=s>b;if(nb)store(BEST.runner,s);const fresh=E.recordStat('runner',s);
    showResult(nb?'New high score!':'Game over',`<div class="big">${s}</div><p>Distance ${Math.floor(this.dist)} m · ${this.bugs} bugs</p><p>Best: ${Math.max(s,b)}</p>`+unlockHtml(fresh));}
};

function makeEnemy(obj,hp,radius){const e={obj,pos:obj.position,hp,maxHp:hp,radius,alive:true,stun:0,knockV:null,
  hit(d,from,kind,cont){if(!this.alive)return;this.hp-=d;if(!cont){this.flash=.15;if(this.bug)this.bug.hurt(T);}if(this.hp<=0){this.alive=false;burst(this.pos.clone().setYg(.5),0xb8f24c,24);sc().remove(this.obj);if(this.onDie)this.onDie();}},
  stunFor(t){this.stun=Math.max(this.stun,t);},knock(dir,f){this.knockV=dir.clone().setY(0).normalize().multiplyScalar(f);}};return e;}
/* ================= MODE: open world (eat and grow) ================= */
function headSpot(c){const r=c.root,ry=r.rotation.y,sc0=r.scale.x;r.rotation.y=0;r.scale.setScalar(1);const pp=r.position.clone();r.position.set(0,0,0);r.updateMatrixWorld(true);
  const b=new THREE.Box3().setFromObject(c.model||r);r.rotation.y=ry;r.scale.setScalar(sc0);r.position.copy(pp);r.updateMatrixWorld(true);
  const len=b.max.x-b.min.x;return {x:b.max.x-len*.13,y:b.max.y+.02,w:Math.max(.12,(b.max.z-b.min.z)*.35)};}

const MAXSIZE=40;
// 60 levels from a tiny hatchling (size .6) to the Forest King (size 40); a new title every 5 levels
const TITLES=['Hatchling','Young','Grown','Big','Huge','Giant','Legend','Titan','Colossus','Monster','Kaiju','Forest King'];
// levels 1-30 grow as before; Titan Mode (30-80) spreads the rest of the growth over 50 slower levels
const MAXLVL=80,OLD30=0.6*Math.pow(40/0.6,29/59);
const LEVELS=Array.from({length:MAXLVL},(_,n)=>[n===0?0:+(n<=29?0.6*Math.pow(40/0.6,n/59):OLD30*Math.pow(39.9/OLD30,(n-29)/(MAXLVL-30))).toFixed(3),TITLES[Math.min(11,Math.floor(n*12/MAXLVL))]]);LEVELS[MAXLVL-1][0]=39.9;
const TITAN_XP=.06; // XP orbs are worth a fifth of what food used to give, so Titan levels take real effort
// the prey ladder: you start with flies; each power orb adds the next, bigger kind. band = size range compared to you
const TIERS=[
  {key:'fly',name:'Flies',band:[.12,.55]},
  {key:'hopper',name:'Grasshoppers',band:[.3,1.05]},
  {key:'beetle',name:'Beetles',band:[.45,1.45]},
  {key:'spider',name:'Spiders and Scorpions',band:[.6,1.9],species:['jerry','snips']},
  {key:'frog',name:'Frogs',band:[.7,2.2],species:['toonFrog','bunny']},
  {key:'lizard',name:'Lizards',band:[.85,2.6],species:['toonChameleon','gecko','spike','axolotl']},
  {key:'snake',name:'Snakes',band:[1,3],species:['toonCobra','fox']},
  {key:'giant',name:'Crocodiles',band:[1.3,3.4],species:['chomper','rhino','goat','panda','turtle','phoenix']}];
const ORB_LEVELS=[3,8,14,21,29,38,48]; // the level (as shown on screen) where each next orb appears
function wildCreature(sp){const c=E.defaultCharacter(sp);if(E.SKINS[sp]){const k=Object.keys(E.SKINS[sp]);c.skin=k[Math.floor(Math.random()*k.length)];}const pal=['#e63b2e','#f2c230','#7a4fd1','#3fc1d9','#46b84a','#141416','#f08a24'];if(Math.random()<.5)c.colors.accent=pal[Math.floor(Math.random()*pal.length)];['spikes','horns','wings'].forEach(a=>{if(Math.random()<.2)c.addons[a]=true;});c.skills=[];return c;}
function levelOf(s){let i=0;while(i<LEVELS.length-1&&s>=LEVELS[i+1][0])i++;return i;}
/* ---------- Titan Mode (level 30+): cards, auto-powers, XP orbs ---------- */
const sc_=()=>core.scene;
const TGEO={ball:new THREE.SphereGeometry(.16,10,8),disc:new THREE.CircleGeometry(1,20),gem:new THREE.OctahedronGeometry(.3,0)};
const TMAT={venom:new THREE.MeshBasicMaterial({color:0x9aff5a}),fire:new THREE.MeshBasicMaterial({color:0xff3a00,transparent:true,opacity:.4,depthWrite:false,blending:THREE.AdditiveBlending}),
  xp:new THREE.MeshStandardMaterial({color:0x5affd0,emissive:0x2ac8a0,emissiveIntensity:1.4,roughness:.3}),xpBig:new THREE.MeshStandardMaterial({color:0xffd25a,emissive:0xd8a020,emissiveIntensity:1.4,roughness:.3})};
const TITAN_CARDS={
  spikes:{pw:1,icon:'🌀',name:'Spike Orbit',desc:l=>`${1+l} golden spikes spin around you and hurt anything they touch`},
  venom:{pw:1,icon:'🟢',name:'Venom Shots',desc:l=>`Fire ${1+Math.floor(l/2)} homing venom shot${l>=2?'s':''} every ${(2.1-.2*l).toFixed(1)}s`},
  shock:{pw:1,icon:'💥',name:'Shockwave',desc:l=>`A blast knocks back everything near you every ${(4.4-.4*l).toFixed(1)}s`},
  bolt:{pw:1,icon:'⚡',name:'Chain Lightning',desc:l=>`Lightning jumps between ${2+l} enemies every ${(3.1-.2*l).toFixed(1)}s`},
  fire:{pw:1,icon:'🔥',name:'Fire Trail',desc:l=>`Leave burning ground behind you for ${(2+.3*l).toFixed(1)}s`},
  speed:{icon:'👟',name:'Swift Feet',desc:l=>`+${8*l}% speed`},
  hp:{icon:'❤️',name:'Big Heart',desc:l=>`+${15*l}% max health`},
  magnet:{icon:'🧲',name:'Magnet',desc:l=>`Pull in XP orbs from much further away (level ${l})`},
  power:{icon:'💪',name:'Power',desc:l=>`All powers do +${12*l}% damage`},
  haste:{icon:'⏩',name:'Haste',desc:l=>`Powers recharge ${10*l}% faster`},
  armor:{icon:'🛡️',name:'Armour',desc:l=>`Take ${7*l}% less damage`},
  jump:{icon:'🦘',name:'Extra Jump',max:2,desc:l=>l===1?'Double jump! Press jump again in the air':'Triple jump! Jump twice more in the air'}};
/* a creature from the Lab acting as a world boss (same controls the Loki boss uses) */
function creatureBoss(sp,L,o){o=o||{};const ch=E.defaultCharacter(sp);if(o.skin)ch.skin=o.skin;const model=E.build(ch);const sz=model.userData.size;const k=L/Math.max(sz.x,sz.z);model.scale.setScalar(k);
  const obj=new THREE.Group();obj.add(model);if(o.angry){model.userData.holdMood&&model.userData.holdMood('angry');const gl=new THREE.PointLight(0xff3020,6,L*.9,1.6);gl.position.set(0,L*.35,0);obj.add(gl);}obj.traverse(o=>{if(o.isMesh){o.frustumCulled=false;}});const u=model.userData;
  return{obj,play(n,t){if(n==='bark'){u.react&&u.react(t);}else if(n==='attack'){u.flick&&u.flick(t);}else if(n==='death'){u.die&&u.die(t);}},hurt(t){u.hurt&&u.hurt(t);},clip(r,t){return u.clip?u.clip(r,t):false;},
    update(dt,mv,t){u.setGait&&u.setGait(mv);u.update&&u.update(t);},setShadow(on){obj.traverse(o=>{if(o.isMesh)o.castShadow=on;});}};}
function artUpHtml(u){if(!u)return '';const A=E.ARTIFACTS[u.key];return u.levelUp?`<p class="featherNote">⬆️ ${A.name} reached <b>Level ${u.level}</b>!</p>`:u.dust?`<p class="featherNote">${A.name} is maxed: +${u.dust} ✨ dust</p>`:`<p class="featherNote">+1 ${A.name} copy (Level ${u.level})</p>`;}
function starsHtml(wr){if(!wr)return '';const st=wr.stars.map((s,i)=>`<span class="st${s?' on':''}" title="${['Beat the boss','Never lost a life','Under 20 minutes'][i]}">★</span>`).join('');
  return `<p class="starRow">${st}</p><p style="font-size:13px;opacity:.85">★ Beat the boss · ★ Never lost a life · ★ Under 20 minutes${wr.newStars?` · <b style="color:#ffd447">+${wr.newStars} new star${wr.newStars>1?'s':''}!</b>`:''}</p>${wr.openedWorld?`<p class="featherNote">${wr.openedWorld.icon} New world unlocked: <b>${wr.openedWorld.name}</b>!</p>`:''}`;}
const Grow={name:'Open World',worldKey:'forest',
  get W(){if(this.worldKey==='throne')return E.MAIN_STAGES[(this.mainStage||1)-1];return E.WORLDS.find(w=>w.key===this.worldKey)||E.WORLDS[0];},
  setup(){const W=this.W;core.env.setFlavor(W.flavor||W.key);newScene(W.sky);const R=this.R=360;core.scene.fog.near=30;core.scene.fog.far=120;
    const H=this.H=core.env.worldHeight(R);core.setGround(H);{const tm=core.env.terrain(R+170,H,{hscale:6,rings:core.isLowPower?80:110,segs:core.isLowPower?150:200});const F=core.env.flavor();
      if(F.key&&core.env.NATEX[F.key+'_ground']){tm.material.map=core.env.NATEX[F.key+'_ground'];tm.material.color.set(0xffffff);}tm.material.needsUpdate=true;sc().add(tm);}this.obs=[];this.mobs=[];this.time=0;this.eaten=0;this.buildQ=0;this.lives=3;this.ate={};this.alphaT=40;this.crownObj=null;
    this.size=.6;this.lvl=0;this.legend=false;this.fresh=[];this.boss=false;this.bossDead=false;this.bossM=null;
    // the forest gets bigger the further out you go: small stuff in the middle, giant trees and boulders at the edge
    for(let i=0;i<70;i++){const a=i/70*Math.PI*2,r=R+rand(6,30);const o=Math.random()<.5?rock(rand(18,40)):tree(rand(60,110));o.position.set(Math.cos(a)*r,0,Math.sin(a)*r);o.rotation.y=Math.random()*6;sc().add(o);}
    for(let i=0;i<0;i++){const a=i/70*Math.PI*2,r=R+rand(1,5);const o=Math.random()<.6?rock(rand(2.5,5)):mushroom(rand(3,6));o.position.set(Math.cos(a)*r,0,Math.sin(a)*r);o.rotation.y=Math.random()*6;sc().add(o);}
    const place=(r,r0=0,r1=88)=>{for(let k=0;k<40;k++){const a=Math.random()*Math.PI*2,d=Math.sqrt(r0*r0/(r1*r1)+Math.random()*(1-r0*r0/(r1*r1)))*(r1-4);const x=Math.cos(a)*d,z=Math.sin(a)*d;if(Math.hypot(x,z)<6)continue;if(this.obs.every(o=>Math.hypot(o.x-x,o.z-z)>o.r+r+1.5))return[x,z];}return null;};
    for(let i=0;i<60;i++){const s=Math.random()<.7?rand(.6,1.8):rand(2.5,5);const p=place(s);if(!p)continue;const o=rock(s);o.position.set(p[0],s*.2,p[1]);o.rotation.y=Math.random()*6;sc().add(o);this.obs.push({x:p[0],z:p[1],r:s*.95,h:s*1.1});}
    for(let i=0;i<30;i++){const s=rand(1.2,6);const p=place(s*.3);if(!p)continue;const o=mushroom(s);o.position.set(p[0],0,p[1]);sc().add(o);this.obs.push({x:p[0],z:p[1],r:s*.22,h:s*1.4});}
    for(let i=0;i<22;i++){const p=place(1.5);if(!p)continue;const o=log(rand(3,9));o.position.set(p[0],.32,p[1]);o.rotation.y=Math.random()*3;sc().add(o);}
    for(let i=0;i<90;i++){const p=place(.3);if(!p)continue;const f=fern(rand(.8,3));f.position.set(p[0],0,p[1]);sc().add(f);}
    // middle ring
    for(let i=0;i<55;i++){const s=rand(4,12);const p=place(s,85,205);if(!p)continue;const o=rock(s);o.position.set(p[0],s*.2,p[1]);o.rotation.y=Math.random()*6;sc().add(o);this.obs.push({x:p[0],z:p[1],r:s*.95,h:s*1.1});}
    for(let i=0;i<35;i++){const s=rand(6,16);const p=place(s*.3,85,205);if(!p)continue;const o=mushroom(s);o.position.set(p[0],0,p[1]);sc().add(o);this.obs.push({x:p[0],z:p[1],r:s*.22,h:s*1.4});}
    for(let i=0;i<22;i++){const h=rand(14,30);const p=place(h*.25,85,205);if(!p)continue;const o=tree(h);o.position.set(p[0],0,p[1]);o.rotation.y=Math.random()*6;sc().add(o);this.obs.push({x:p[0],z:p[1],r:h*.07,h:h});}
    for(let i=0;i<40;i++){const p=place(2,85,205);if(!p)continue;const f=fern(rand(4,9));f.position.set(p[0],0,p[1]);sc().add(f);}
    for(let i=0;i<12;i++){const p=place(4,85,205);if(!p)continue;const o=log(rand(12,24));o.scale.set(1,3,3);o.position.set(p[0],.9,p[1]);o.rotation.y=Math.random()*3;sc().add(o);}
    // outer ring: giant land
    for(let i=0;i<45;i++){const s=rand(12,28);const p=place(s,200,R);if(!p)continue;const o=rock(s);o.position.set(p[0],s*.2,p[1]);o.rotation.y=Math.random()*6;sc().add(o);this.obs.push({x:p[0],z:p[1],r:s*.95,h:s*1.1});}
    for(let i=0;i<32;i++){const h=rand(40,90);const p=place(h*.25,200,R);if(!p)continue;const o=tree(h);o.position.set(p[0],0,p[1]);o.rotation.y=Math.random()*6;sc().add(o);this.obs.push({x:p[0],z:p[1],r:h*.07,h:h});}
    for(let i=0;i<25;i++){const s=rand(16,34);const p=place(s*.3,200,R);if(!p)continue;const o=mushroom(s);o.position.set(p[0],0,p[1]);sc().add(o);this.obs.push({x:p[0],z:p[1],r:s*.22,h:s*1.4});}
    for(let i=0;i<40;i++){const p=place(5,200,R);if(!p)continue;const f=fern(rand(10,22));f.position.set(p[0],0,p[1]);sc().add(f);}
    // undergrowth: bushes and ferns gather round trees and rocks, flowers grow in open patches
    const tierS=d=>d<88?1:d<205?3.2:8;
    for(const o of this.obs.slice()){if(Math.random()<.45)continue;const ts=tierS(Math.hypot(o.x,o.z)),n=1+Math.floor(Math.random()*3);
      for(let k=0;k<n;k++){const a=Math.random()*6.28,r=o.r+ts*rand(.6,1.6);const x=o.x+Math.cos(a)*r,z=o.z+Math.sin(a)*r;if(Math.hypot(x,z)>R-4)continue;const b=Math.random()<.6?bush(ts*rand(.6,1.2)):fern(ts*rand(.7,1.3));b.position.set(x,0,z);b.rotation.y=Math.random()*6;sc().add(b);}}
    for(let i=0;i<70;i++){const a=Math.random()*6.28,d=Math.sqrt(Math.random())*(R-10),ts=tierS(d);const cx=Math.cos(a)*d,cz=Math.sin(a)*d;if(d<5)continue;
      for(let k=0;k<5;k++){const x=cx+rand(-3,3)*ts,z=cz+rand(-3,3)*ts;if(this.obs.some(o=>Math.hypot(o.x-x,o.z-z)<o.r+.5))continue;const f=flowers(ts*rand(.8,1.3));f.position.set(x,0,z);sc().add(f);}}
    // sit everything on the rolling ground
    for(const o of sc().children){if(o.userData.dynamic||!(o.isMesh||o.isGroup))continue;const x=o.position.x,z=o.position.z;let h=H(x,z);
      if(o.userData.foot){const r=o.userData.foot*o.scale.x*.8;h=Math.min(h,H(x+r,z),H(x-r,z),H(x,z+r),H(x,z-r),H(x+r*.7,z+r*.7),H(x-r*.7,z-r*.7),H(x+r*.7,z-r*.7),H(x-r*.7,z+r*.7));}
      o.position.y+=h-.04*Math.max(1,o.scale.x);}
    for(const o of this.obs)o.y=H(o.x,o.z);
    bakeNow();
    // build the wild creatures once and reuse them (building and shader set-up is what caused the lag)
    this.pool=[];this.unlocked=1;this.orb=null;this.orbWait=0;
    this.ringGeo=new THREE.RingGeometry(.85,1,32);
    sc().add(player.root);player.pos.set(0,0,0);player.setFacingNow(0,-1);input.camYaw=0;
    try{renderer.compile(sc(),camera);}catch(e){}
    player.base={r:player.radius,h:player.height,speed:player.speed,dmg:player.dmgMul,hp:player.maxHp,jump:player.jumpV};
    this.applySize(true);camera.position.set(0,3,5);
    const me=this;
    this.ctx={targets:()=>this.mobs.filter(m=>m.alive),pull:(c,r)=>{for(const m of this.mobs)if(m.alive&&m.size<this.size*.5&&m.pos.distanceTo(c.pos)<r*this.scaleK())m.pos.lerp(c.pos,.8);},
      magnet:(c,dt)=>{const k=this.scaleK();for(const m of this.mobs)if(m.alive&&!m.boss&&m.size<this.size*.35&&m.pos.distanceTo(c.pos)<5*k)m.pos.lerp(c.pos,Math.min(1,dt*1.6));}};
    this.chest=null;this.chestT=25;
    this.pw={};this.bo={};this.xp=[];this.shots=[];this.patches=[];this.bolts=[];this.pending=0;this.picking=false;this.swarmT=3;this.titanSaid=false;this.picks=0;if(this.spk){this.spk=null;}
    player.base.def=player.defMul;
    player.onAirJump=()=>{const z=this.size;ring(player.pos,0x9fe8ff,1.2*z);burst(player.pos.clone().setYg(.3*z),0xdff8ff,12);};
    this.renderPw();$('#cards').hidden=true;
    {const F=core.env.flavor();this.grass=core.env.makeGrass(sc(),{count:Math.round((core.isLowPower?2600:4800)*(F.grassN||1)),radius:16,height:H,hsl:F.hsl});}sc().userData.grass=this.grass;sc().userData.grassAt=()=>player.pos;
    addLife({butterflies:16,birds:7,motes:70,height:H},()=>[player.pos,this.size]);
    landSlam(player,this.ctx);makeShield(player);input.allowCamDrag=true;document.body.dataset.mode='world';
    for(let i=0;i<40;i++)this.spawn(true);
    if(W.main){this.size=39.9;this.lvl=MAXLVL-1;for(let i=0;i<10;i++){const o=this.cardOptions(1)[0];if(o)this.applyCard(o.k);}this.applySize&&this.applySize(true);this.renderPw();setTimeout(()=>{if(mode===Grow&&state==='play'&&!this.boss)this.startBoss();},2500);say('👑 The Mantis King awaits. Good luck!',2500);return;}
    say(W.key==='forest'?'Eat the flies to grow! Reach level 3 for a power orb.':W.icon+' '+W.name+': grow to level 80 to face '+W.bossName+'!',2800);},
  scaleK(){return this.size;},
  // build the wild creatures of a tier once and reuse them
  async addPool(tier){if(!tier.species)return;const list=tier.species.slice().sort(()=>Math.random()-.5);const n=Math.min(4,Math.max(3,list.length));
    try{await Promise.all(list.slice(0,n).map(s=>E.whenModel(s)));}catch(e){}if(mode!==Grow)return;
    for(let i=0;i<n;i++){const sp=list[i%list.length];const c=new Creature(wildCreature(sp),{size:1.9});c.pos.set(0,-50,0);sc().add(c.root);c.root.visible=false;this.pool.push({c,used:false,ready:false,tier:tier.key,name:E.SPECIES[sp].name});}
    // prepare their shaders in the background; they join the world once ready, so collecting an orb doesn't freeze the game
    const fresh=this.pool.filter(q=>!q.ready);const done=()=>fresh.forEach(q=>q.ready=true);
    if(renderer.compileAsync){const tmp=new THREE.Scene();tmp.fog=sc().fog;sc().traverse(o=>{if(o.isLight){const l=o.clone();tmp.add(l);if(l.target){tmp.add(l.target);}}});
      for(const q of fresh){q.c.root.visible=true;tmp.add(q.c.root);}
      const back=()=>{for(const q of fresh){q.c.root.visible=false;if(mode===Grow)sc().add(q.c.root);}done();};
      renderer.compileAsync(tmp,camera).then(back,back);}else{try{renderer.compile(sc(),camera);}catch(e){}done();}},
  /* ---------- power orb ---------- */
  orbLevel(){return ORB_LEVELS[this.unlocked-1];},
  placeOrb(){const p=player,s=this.size;let x=0,z=0;for(let k=0;k<30;k++){const a=Math.random()*6.283,d=rand(14,26)*Math.max(1,Math.pow(s,.75));x=p.pos.x+Math.cos(a)*d;z=p.pos.z+Math.sin(a)*d;
      if(Math.hypot(x,z)<this.R-8&&this.obs.every(o=>Math.hypot(o.x-x,o.z-z)>o.r+1.5*Math.max(1,s*.5)))break;}
    if(Math.hypot(x,z)>this.R-8){const l=Math.hypot(x,z);x*=(this.R-8)/l;z*=(this.R-8)/l;}
    const o=this.orb.obj,k=Math.max(1,s*.7);o.scale.setScalar(k);o.position.set(x,this.H(x,z),z);this.orb.t=60;this.orb.k=k;},
  makeOrb(){const g=new THREE.Group();
    const core_=new THREE.Mesh(new THREE.SphereGeometry(.45,24,16),new THREE.MeshStandardMaterial({color:0xc9a0ff,emissive:0x9a4dff,emissiveIntensity:1.6,roughness:.2,metalness:.1}));core_.position.y=1.1;g.add(core_);
    const shell=new THREE.Mesh(new THREE.IcosahedronGeometry(.7,1),new THREE.MeshBasicMaterial({color:0xe6c8ff,wireframe:true,transparent:true,opacity:.55}));shell.position.y=1.1;g.add(shell);
    const halo=new THREE.Mesh(new THREE.SphereGeometry(1.1,20,14),new THREE.MeshBasicMaterial({color:0xb07aff,transparent:true,opacity:.18,depthWrite:false,blending:THREE.AdditiveBlending}));halo.position.y=1.1;g.add(halo);
    const beam=new THREE.Mesh(new THREE.CylinderGeometry(.3,.7,60,16,1,true),new THREE.MeshBasicMaterial({color:0xd0a0ff,transparent:true,opacity:.42,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,fog:false}));beam.position.y=30;g.add(beam);
    const base=new THREE.Mesh(new THREE.RingGeometry(.9,1.25,40),new THREE.MeshBasicMaterial({color:0xd8b0ff,transparent:true,opacity:.7,side:THREE.DoubleSide,depthWrite:false}));base.rotation.x=-Math.PI/2;base.position.y=.06;g.add(base);
    sc().add(g);this.orb={obj:g,core:core_,shell,halo,beam,base,t:60,k:1};this.placeOrb();say('🔮 A power orb appeared! Follow the purple light and grab it within a minute!',3200);},
  orbTick(dt){const lvl=this.lvl+1;
    if(!this.orb){if(this.unlocked<TIERS.length&&lvl>=this.orbLevel()){this.orbWait-=dt;if(this.orbWait<=0)this.makeOrb();}return;}
    const o=this.orb,p=player;o.t-=dt;o.core.position.y=1.1+Math.sin(T*2.4)*.15;o.shell.position.y=o.core.position.y;o.halo.position.y=o.core.position.y;o.shell.rotation.y+=dt*1.2;o.shell.rotation.x+=dt*.7;
    o.halo.scale.setScalar(1+Math.sin(T*4)*.12);o.base.scale.setScalar(1+((T*.8)%1)*.6);o.base.material.opacity=.7*(1-((T*.8)%1));
    const d=Math.hypot(p.pos.x-o.obj.position.x,p.pos.z-o.obj.position.z);
    if(d<p.radius+.9*o.k){this.collectOrb();return;}
    if(o.t<=0){burst(o.obj.position.clone().setYg(1.1*o.k),0xc08aff,24);this.placeOrb();say('🔮 Too slow! The orb moved somewhere else.',2200);}},
  collectOrb(){const o=this.orb;burst(o.obj.position.clone().setYg(1.1*o.k),0xd8b0ff,60);ring(o.obj.position,0xc08aff,5*o.k);sc().remove(o.obj);o.obj.traverse(q=>{if(q.geometry)q.geometry.dispose();if(q.material)q.material.dispose();});this.orb=null;this.orbWait=4;
    const tier=TIERS[this.unlocked];this.unlocked++;this.addPool(tier);this.newTierT=40;this.newTier=tier.key;
    if(player.model.userData.happy)player.model.userData.happy(T);
    say(`🔮 New creatures: ${tier.name}!`+(tier.band[1]>1.3?' Watch out, some are bigger than you!':''),3400);
    for(let i=0;i<5;i++)this.spawn(false,tier);},
  applySize(full){const p=player,s=this.size,b=p.base;p.root.scale.setScalar(s);p.radius=b.r*s;p.height=b.h*s;
    p.speed=b.speed*(.55+.45*Math.pow(s,.88))*1.3;p.dmgMul=b.dmg*Math.pow(s,1.25);p.jumpV=b.jump*(.8+.2*Math.sqrt(s));
    const oldMax=p.maxHp;p.maxHp=Math.round(b.hp*(.5+.5*s));if(full)p.hp=p.maxHp;else p.hp=Math.min(p.maxHp,p.hp+(p.maxHp-oldMax));
    if(p.shield)p.shield.scale.setScalar(Math.max(1.1,b.r*1.7));
    const bo=this.bo||{};p.speed*=1+.08*(bo.speed||0);if(bo.hp){const om=p.maxHp;p.maxHp=Math.round(p.maxHp*(1+.15*bo.hp));p.hp=Math.min(p.maxHp,p.hp+(full?p.maxHp:p.maxHp-om));}if(b.def!=null)p.defMul=b.def*(1-.07*(bo.armor||0));p.airJumps=bo.jump||0;},
  pickTier(){const open=TIERS.slice(0,this.unlocked);if(open.length===1)return open[0];
    // flies stay common as snacks; a newly unlocked kind shows up more for a while
    const w=open.map((t,i)=>i===0?1.2:t.key===this.newTier&&this.newTierT>0?2.2:1);let r=Math.random()*w.reduce((a,b)=>a+b,0);for(let i=0;i<open.length;i++){r-=w[i];if(r<=0)return open[i];}return open[open.length-1];},
  pickSize(tier){const s=this.size,b=tier.band;return clamp(s*rand(b[0],b[1]),.12,95);},
  spawn(initial,forceTier){const s=this.size,ps=player.pos;let x,z;for(let k=0;k<20;k++){const a=Math.random()*Math.PI*2,d=initial?rand(5,45):rand(20+s*3.5,40+s*7);x=ps.x+Math.cos(a)*d;z=ps.z+Math.sin(a)*d;if(Math.hypot(x,z)<this.R-3)break;}
    if(Math.hypot(x,z)>this.R-3){const l=Math.hypot(x,z);x*=(this.R-3)/l;z*=(this.R-3)/l;}
    let tier=forceTier||this.pickTier();if(this._forceCr){const ct=TIERS.slice(0,this.unlocked).filter(t=>t.species);tier=ct[Math.floor(Math.random()*ct.length)]||tier;}
    let size=this._alphaSize?this._alphaSize():this.pickSize(tier);let m;
    const beetleCols=[0x2a3550,0x4a2a50,0x2a503a,0x5a3a1a,0x6a1a1a];
    const cartoonSpider=tier.key==='spider'&&BUGS.hasBug('spider')&&!this._forceCr&&Math.random()<.7;
    if(tier.species&&!cartoonSpider){const pe=this.pool.filter(q=>!q.used&&q.ready!==false&&q.tier===tier.key)[0];
      if(pe){pe.used=true;const c=pe.c;c.root.visible=true;c.root.scale.setScalar(size/1.9);c.vel.set(0,0,0);c.setFacingNow(rand(-1,1),rand(-1,1));m={kind:'creature',obj:c.root,cr:c,pe,name:pe.name};}
      else{if(this._forceCr)return;tier=TIERS[Math.floor(Math.random()*Math.min(3,this.unlocked))];size=this.pickSize(tier);}}
    if(!m){const pickV=o=>{const k=Object.keys(o);return k[Math.floor(Math.random()*k.length)];};
      if(tier.key==='fly'){const b=BUGS.makeBug('fly',size);if(b)m={kind:'fly',obj:b.obj,bug:b,name:'Fly',fly:true};else{const o=fly();o.scale.setScalar(size/.32);m={kind:'fly',obj:o,name:'Fly',fly:true};}}
      else if(tier.key==='hopper'){const gold=Math.random()<.08;const b=BUGS.makeBug('hopper',size,gold?'gold':'normal');if(b)m={kind:'cricket',obj:b.obj,bug:b,name:gold?'Golden Grasshopper':'Grasshopper',gold};else{const o=cricket(gold);o.scale.setScalar(size/.32);m={kind:'cricket',obj:o,name:gold?'Golden Grasshopper':'Grasshopper',gold};}}
      else if(tier.key==='spider'){const v=['normal','normal','dark','orange'][Math.floor(Math.random()*4)];const b=BUGS.makeBug('spider',size,v);m={kind:'spider',obj:b.obj,bug:b,name:'Spider'};}
      else{const v=['blue','purple','green','red'][Math.floor(Math.random()*4)];const b=BUGS.makeBug('beetle',size,v);if(b)m={kind:'beetle',obj:b.obj,bug:b,name:'Beetle'};else{const o=beetle(beetleCols[Math.floor(Math.random()*beetleCols.length)]);o.scale.setScalar(size/1.4);m={kind:'beetle',obj:o,name:'Beetle'};}}}
    m.size=size;m.pos=m.obj.position;m.pos.set(x,(m.fly?size*2.2:0)+this.H(x,z),z);m.alive=true;m.maxHp=Math.round(14*Math.pow(size,1.6)+6);m.hp=m.maxHp;
    m.radius=size*.45;m.speed=(m.kind==='creature'?2.6:m.kind==='beetle'||m.kind==='spider'?2.2:m.fly?2.6:1.6)*(.6+.4*Math.sqrt(size));m.wander=Math.random()*6;m.atk=0;m.stun=0;m.aggro=0;m.hop=0;
    m.hit=(d,from,kind,cont)=>this.hitMob(m,d,cont);m.stunFor=t=>{m.stun=Math.max(m.stun,t);};m.knock=(dir,f)=>{m.knockV=dir.clone().setY(0).normalize().multiplyScalar(f/Math.sqrt(Math.max(.5,m.size/this.size)));};
    const ring=new THREE.Mesh(this.ringGeo,new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.0,depthWrite:false,side:THREE.DoubleSide}));ring.rotation.x=-Math.PI/2;sc().add(ring);m.ring=ring;
    if(!m.cr)sc().add(m.obj);this.mobs.push(m);},
  drop(m){m.alive=false;if(m.crown){m.cr.root.remove(m.crown);m.crown=null;}sc().remove(m.ring);m.ring.material.dispose();if(m.pe){m.pe.used=false;m.obj.visible=false;}else{sc().remove(m.obj);if(m.bug)m.bug.dispose();}},
  hitMob(m,d,cont){if(!m.alive)return;if(m.boss){if(this.bossDead)return;m.hp-=d;if(!cont&&Math.random()<.35)m.bug.hurt(T);if(m.hp<=0)this.bossDown(m);return;}m.hp-=d;m.aggro=4;if(!cont){m.flash=.15;if(m.bug)m.bug.hurt(T);}
    if(m.hp<=0){this.eat(m);}},
  chestTick(dt){const p=player,k=this.scaleK();
    if(this.boss){if(this.chest){sc().remove(this.chest.obj);this.chest=null;}return;}
    if(!this.chest){this.chestT-=dt;if(this.chestT<=0&&TRO){const a=Math.random()*6.283,d=rand(12,22)*k;let x=p.pos.x+Math.cos(a)*d,z=p.pos.z+Math.sin(a)*d;const l=Math.hypot(x,z),lim=this.R*.92;if(l>lim){x*=lim/l;z*=lim/l;}
      const r=rollChest(Math.min(12,this.lvl/4));this.chest=spawnChest(r,V(x,this.H(x,z),z),1.1*k);say('📦 A '+chestName(r)+' appeared nearby! Follow the light.',2600);}return;}
    const c=this.chest;c.mixer&&c.mixer.update(dt);c.obj.rotation.y+=dt*.4;
    if(Math.hypot(p.pos.x-c.obj.position.x,p.pos.z-c.obj.position.z)<p.radius+c.r+.5*k){sc().remove(c.obj);this.chest=null;this.chestT=rand(55,85);foundChest(c.rarity);ring(c.obj.position,new THREE.Color(E.RARITY[c.rarity].color).getHex(),3*k);burst(c.obj.position.clone().setYg(.6*k),0xffc83a,40);say('📦 '+chestName(c.rarity)+'! Open it in 🎒 Creatures',2400);}},
  eat(m){this.drop(m);this.eaten++;if(player.model.userData.eat)player.model.userData.eat(T);
    if(this.lvl>=45)BUGS.loadExtra('loki');
    const gain=Math.pow(m.size,1.5)*.16/Math.sqrt(this.size)*(m.gold?3:1)*(player.art==='lucky_clover'?1+.2*(player.artK||1):1)*(m.alpha?2:1)*(m.swarm?.3:1);this.ate[m.name]=(this.ate[m.name]||0)+1;
    player.hp=Math.min(player.maxHp,player.hp+player.maxHp*(m.swarm?.02:.08)+m.size*(m.swarm?.5:4));
    burst(m.pos.clone().setY(Math.max(.4,m.pos.y)),m.gold?0xffc83a:0xb8f24c,10+Math.min(30,m.size*6));
    if(this.titan())this.dropXP(m.pos,gain*TITAN_XP);else this.grow(gain,m);},
  /* growth: straight from food early on, from XP orbs in Titan Mode */
  grow(gain,m){const before=this.lvl;this.size=Math.min(MAXSIZE,this.size+gain);this.lvl=levelOf(this.size);this.applySize(false);
    if(this.lvl>before){ring(player.pos,0xffc83a,4*this.size);{const fresh=E.recordStat('world',this.lvl+1);if(fresh.length){(this.fresh||(this.fresh=[])).push(...fresh);setTimeout(()=>{if(mode===Grow&&state==='play')say('🔓 Unlocked: '+fresh.map(u=>u.name).join(', ')+'!',2600);},2000);}}{const newTitle=LEVELS[this.lvl][1]!==LEVELS[before][1];const nxt=this.unlocked<TIERS.length&&this.lvl+1===this.orbLevel();if(this.lvl+1>=30&&this.lvl+1<MAXLVL&&!this.W.main){this.pending+=this.lvl-Math.max(before,28);}say(newTitle?`Level ${this.lvl+1}! You are now ${LEVELS[this.lvl][1]}!`:`Level ${this.lvl+1}!`+(nxt?' A power orb is coming...':''),1800);}if(player.model.userData.happy)setTimeout(()=>player.model.userData.happy(T),900);if(this.lvl===LEVELS.length-1&&!this.legend){this.legend=true;this.crownUp();setTimeout(()=>{if(mode===Grow&&!this.boss)this.startBoss();},3800);}}
    else if(m&&m.size>this.size*.6)say('Yum! '+m.name,700);},
  titan(){return this.lvl+1>=30||!!this.W.main;},
  camZ(){return 1.45+Math.min(.75,Math.max(0,this.lvl-15)*.012);},
  /* ----- level-up cards ----- */
  cardOptions(n){const all=Object.keys(TITAN_CARDS).filter(k=>((TITAN_CARDS[k].pw?this.pw[k]:this.bo[k])||0)<(TITAN_CARDS[k].max||5));
    for(let i=all.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[all[i],all[j]]=[all[j],all[i]];}
    // make sure a fresh run gets an auto-power early
    if(!Object.keys(this.pw).length){const pws=all.filter(k=>TITAN_CARDS[k].pw);if(pws.length&&!all.slice(0,n).some(k=>TITAN_CARDS[k].pw)){all.splice(all.indexOf(pws[0]),1);all.unshift(pws[0]);}}
    return all.slice(0,n).map(k=>({k,lv:((TITAN_CARDS[k].pw?this.pw[k]:this.bo[k])||0)+1}));},
  openCards(){const opts=this.cardOptions(3);if(!opts.length){this.pending=0;return;}$('#hudMain').innerHTML=`<b>${this.W.icon} Level ${this.lvl+1}</b><small>${LEVELS[this.lvl][1]} · size ${this.size.toFixed(1)}</small>`;this.picking=true;this.cardOpts=opts;const ov=$('#cards');
    ov.querySelector('.cardTitle').innerHTML=`⚡ LEVEL ${this.lvl+1}! <small>Pick a power${this.pending>1?' ('+this.pending+' to pick)':''}</small>`;
    ov.querySelector('.cardRow').innerHTML=opts.map((o,i)=>{const C=TITAN_CARDS[o.k];return `<button type="button" class="tcard ${C.pw?'pw':'bo'}" data-card="${i}"><span class="tcN">${i+1}</span><span class="tcI">${C.icon}</span><b>${C.name}</b><span class="tcL">${o.lv===1?'NEW':'Level '+o.lv}</span><small>${C.desc(o.lv)}</small><span class="tcT">${C.pw?'Auto-power':'Boost'}</span></button>`;}).join('');
    ov.hidden=false;if(player.model.userData.happy)player.model.userData.happy(T);},
  pickCard(i){if(!this.picking||!this.cardOpts)return;const o=this.cardOpts[i];if(!o)return;this.applyCard(o.k);this.applySize(false);this.renderPw();this.picks++;
    $('#cards').hidden=true;this.picking=false;this.pending=Math.max(0,this.pending-1);const C=TITAN_CARDS[o.k];say(C.icon+' '+C.name+(o.lv>1?' level '+o.lv:'')+'!',1200);ring(player.pos,C.pw?0xffa03a:0x5ac8ff,3*this.size);consume();},
  applyCard(k){const C=TITAN_CARDS[k];if(C.pw)this.pw[k]=(this.pw[k]||0)+1;else this.bo[k]=(this.bo[k]||0)+1;},
  renderPw(){const el=$('#pwBar');if(!el)return;const all=[...Object.keys(this.pw),...Object.keys(this.bo)];el.innerHTML=all.map(k=>`<span title="${TITAN_CARDS[k].name}">${TITAN_CARDS[k].icon}<i>${this.pw[k]||this.bo[k]}</i></span>`).join('');el.hidden=!all.length;},
  /* ----- auto-powers ----- */
  powersTick(dt){const p=player,s=this.size,pw=this.pw,haste=1-.1*(this.bo.haste||0),B=9*p.dmgMul*(1+.12*(this.bo.power||0));
    const live=this.mobs.filter(m=>m.alive&&(!m.boss||!this.bossDead));const sc=sc_();
    const nearest=(from,r,skip)=>{let best=null,bd=r;for(const m of live){if(skip&&skip.has(m))continue;const d=m.pos.distanceTo(from)-m.radius;if(d<bd){bd=d;best=m;}}return best;};
    // spike orbit
    if(pw.spikes){const n=1+pw.spikes;if(!this.spk||this.spk.children.length!==n){if(this.spk)sc.remove(this.spk);const g=new THREE.Group();const geo=new THREE.ConeGeometry(.13,.5,6),mat=new THREE.MeshStandardMaterial({color:0xffd25a,emissive:0xb07010,emissiveIntensity:.8,metalness:.5,roughness:.3});
        for(let i=0;i<n;i++){const c=new THREE.Mesh(geo,mat);c.castShadow=false;g.add(c);}sc.add(g);this.spk=g;}
      const g=this.spk,R=p.radius*1.6+.35*s;g.position.set(p.pos.x,p.pos.y+p.height*.35,p.pos.z);g.scale.setScalar(1);this.spkA=(this.spkA||0)+dt*(2.4+.25*pw.spikes);
      g.children.forEach((c,i)=>{const a=this.spkA+i/n*6.283;c.position.set(Math.cos(a)*R,0,Math.sin(a)*R);c.scale.setScalar(s*.45);c.rotation.set(0,-a,-Math.PI/2);});
      for(const c of g.children){const wp=c.position.clone().add(g.position);for(const m of live){if((m.spk||0)>T)continue;if(m.pos.distanceTo(wp)<m.radius+.3*s+(m.boss?m.radius*.2:0)){m.spk=T+.45;this.hitMob(m,B*(.4+.1*pw.spikes),true);burst(wp,0xffd25a,4);}}}}
    // venom shots
    if(pw.venom){this.venT=(this.venT||0)-dt;if(this.venT<=0){this.venT=(2.1-.2*pw.venom)*haste;const used=new Set();const k=1+Math.floor(pw.venom/2);
        for(let i=0;i<k;i++){const t=nearest(p.pos,16*s,used);if(!t)break;used.add(t);const o=new THREE.Mesh(TGEO.ball,TMAT.venom);o.scale.setScalar(s*.9);o.position.copy(p.pos).setY(p.pos.y+p.height*.5);sc.add(o);this.shots.push({o,t,dmg:B*(.8+.12*pw.venom),life:3});}}}
    for(const sh of this.shots){sh.life-=dt;if(!sh.t.alive){const t=nearest(sh.o.position,10*s);if(t)sh.t=t;else sh.life=0;}
      if(sh.life>0){const to=sh.t.pos.clone().setY(sh.t.pos.y+sh.t.size*.4).sub(sh.o.position);const d=to.length();const step=(14+6*Math.sqrt(s))*s**.5*dt*2;
        if(d<sh.t.radius+.3*s||d<step){this.hitMob(sh.t,sh.dmg);burst(sh.o.position,0x9aff5a,10);sh.life=0;}else sh.o.position.addScaledVector(to.normalize(),step);}
      if(sh.life<=0)sc.remove(sh.o);}
    this.shots=this.shots.filter(x=>x.life>0);
    // shockwave
    if(pw.shock){this.shkT=(this.shkT==null?1:this.shkT)-dt;if(this.shkT<=0){this.shkT=(4.4-.4*pw.shock)*haste;const R=p.radius*(3+.6*pw.shock)+.8*s;ring(p.pos,0xffe08a,R);ring(p.pos,0xffffff,R*.7);
        for(const m of live)if(m.pos.distanceTo(p.pos)<R+m.radius){this.hitMob(m,B*(.65+.15*pw.shock));if(!m.boss&&m.knock)m.knock(m.pos.clone().sub(p.pos),6+pw.shock);}}}
    // chain lightning
    if(pw.bolt){this.bltT=(this.bltT==null?.5:this.bltT)-dt;if(this.bltT<=0){this.bltT=(3.1-.2*pw.bolt)*haste;const hit=new Set();let from=p.pos.clone().setY(p.pos.y+p.height*.6);const pts=[from.clone()];
        for(let i=0;i<2+pw.bolt;i++){const t=nearest(from,(i?7:13)*s,hit);if(!t)break;hit.add(t);const tp=t.pos.clone().setY(t.pos.y+t.size*.5);
          const seg=4;for(let j=1;j<=seg;j++){const q=from.clone().lerp(tp,j/seg);if(j<seg)q.add(V(rand(-.4,.4)*s,rand(-.3,.3)*s,rand(-.4,.4)*s));pts.push(q);}
          this.hitMob(t,B*(.55+.1*pw.bolt));if(t.stunFor&&!t.boss)t.stunFor(.4);burst(tp,0x9fe8ff,8);from=tp;}
        if(pts.length>1){const ln=new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),new THREE.LineBasicMaterial({color:0xbff4ff,transparent:true,opacity:1}));sc.add(ln);this.bolts.push({o:ln,life:.22});}}}
    for(const b of this.bolts){b.life-=dt;b.o.material.opacity=Math.max(0,b.life/.22);if(b.life<=0){sc.remove(b.o);b.o.geometry.dispose();b.o.material.dispose();}}
    this.bolts=this.bolts.filter(b=>b.life>0);
    // fire trail
    if(pw.fire){this.firT=(this.firT||0)-dt;const lf=this.lastFire;const movedF=!lf||Math.hypot(p.pos.x-lf.x,p.pos.z-lf.z)>p.radius*.9;if(this.firT<=0&&movedF&&this.patches.length<40){this.firT=.15;this.lastFire={x:p.pos.x,z:p.pos.z};const o=new THREE.Mesh(TGEO.disc,TMAT.fire.clone());o.rotation.x=-Math.PI/2;o.position.set(p.pos.x,this.H(p.pos.x,p.pos.z)+.05*s,p.pos.z);o.scale.setScalar(p.radius*1.05);sc.add(o);this.patches.push({o,life:2+.3*pw.fire,max:2+.3*pw.fire,tick:0});}}
    for(const f of this.patches){f.life-=dt;f.o.material.opacity=(.32+.08*Math.sin(T*20+f.max))*Math.min(1,f.life/.5);f.tick-=dt;if(f.tick<=0){f.tick=.4;const R=f.o.scale.x;for(const m of live)if(Math.hypot(m.pos.x-f.o.position.x,m.pos.z-f.o.position.z)<R+m.radius*.6)this.hitMob(m,B*(.14+.05*pw.fire),true);}
      if(f.life<=0){sc.remove(f.o);f.o.material.dispose();}}
    this.patches=this.patches.filter(f=>f.life>0);},
  /* ----- XP orbs ----- */
  dropXP(pos,val){const s=this.size;if(this.xp.length>=140){const o=this.xp[0];o.val+=val;return;}const big=val>s*.08;const o=new THREE.Mesh(TGEO.gem,big?TMAT.xpBig:TMAT.xp);o.scale.setScalar(s*(big?.55:.38));
    o.position.set(pos.x+rand(-.3,.3)*s,this.H(pos.x,pos.z)+.4*s,pos.z+rand(-.3,.3)*s);sc_().add(o);this.xp.push({o,val,pull:false,t:Math.random()*6});},
  xpTick(dt){const p=player,s=this.size,mag=p.radius*3+s*(1.5+1.2*(this.bo.magnet||0));let got=0;
    for(const x of this.xp){x.t+=dt;const d=Math.hypot(p.pos.x-x.o.position.x,p.pos.z-x.o.position.z);if(d<mag)x.pull=true;
      if(x.pull){const to=p.pos.clone().setY(p.pos.y+p.height*.4).sub(x.o.position);const L=to.length();x.sp=(x.sp||4*s)+dt*30*s;if(L<p.radius+.3*s||L<x.sp*dt){got+=x.val;x.val=0;sc_().remove(x.o);continue;}x.o.position.addScaledVector(to.normalize(),x.sp*dt);}
      else{x.o.position.y=this.H(x.o.position.x,x.o.position.z)+(.4+.15*Math.sin(x.t*3))*s;}x.o.rotation.y+=dt*2;}
    this.xp=this.xp.filter(x=>x.val>0);if(got>0){this.grow(got,null);}},
  /* ----- swarms ----- */
  swarmTick(dt){const p=player,s=this.size;this.swarmT-=dt;const cur=this.mobs.filter(m=>m.swarm).length;const cap=core.isLowPower?24:36;if(this.swarmT>0||cur>=cap)return;
    const L=this.lvl+1;this.swarmT=rand(5,8)*(L>50?.8:1);const n=Math.min(cap-cur,5+Math.floor((L-30)/5));const a0=Math.random()*6.283,dist=(16+s*2.2);
    for(let i=0;i<n;i++){const a=a0+rand(-.5,.5),d=dist*rand(.9,1.2);let x=p.pos.x+Math.cos(a)*d,z=p.pos.z+Math.sin(a)*d;const l=Math.hypot(x,z);if(l>this.R-3){x*=(this.R-3)/l;z*=(this.R-3)/l;}this.spawnSwarmer(x,z);}
    if(cur===0&&L<34)say('🐜 A swarm is coming! Your powers will fight back.',1800);},
  spawnSwarmer(x,z){const s=this.size,size=s*rand(.42,.52),kind=Math.random()<.5?'beetle':'spider';const b=BUGS.makeBug(kind,size,kind==='beetle'?['red','purple'][Math.floor(Math.random()*2)]:['dark','orange'][Math.floor(Math.random()*2)]);if(!b)return;
    const m={kind,obj:b.obj,bug:b,name:kind==='beetle'?'Swarm Beetle':'Swarm Spider',swarm:true};sc_().add(b.obj);m.size=size;m.pos=m.obj.position;m.pos.set(x,this.H(x,z),z);m.alive=true;
    const B=9*player.dmgMul;m.maxHp=Math.round(B*(1.1+(this.lvl-29)*.03)*rand(.85,1.15));m.hp=m.maxHp;m.radius=size*.45;m.speed=player.speed*rand(.55,.68);m.wander=0;m.atk=0;m.stun=0;m.aggro=9;m.hop=0;
    m.hit=(d,from,k,cont)=>this.hitMob(m,d,cont);m.stunFor=t=>{m.stun=Math.max(m.stun,t);};m.knock=(dir,f)=>{m.knockV=dir.clone().setY(0).normalize().multiplyScalar(f*Math.sqrt(s));};
    const ring=new THREE.Mesh(this.ringGeo,new THREE.MeshBasicMaterial({color:0xff4a3a,transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide}));ring.rotation.x=-Math.PI/2;sc_().add(ring);m.ring=ring;this.mobs.push(m);},
  relation(m){if(m.swarm)return 'danger';if(m.boss)return 'danger';const r=m.size/this.size;return r<.8?'prey':r<=1.25?'equal':'danger';},
  update(dt){const p=player,s=this.size;if(this.picking){chaseCam(V(p.pos.x,p.pos.y+(s-1)*.35,p.pos.z),(3+s*2.6)*this.camZ(),(1.3+s*1.7)*this.camZ(),dt);return;}this.time+=dt;
    if(this.pending>0&&!this.boss&&!this.picking){this.openCards();return;}
    const moving=standardMove(p,dt,this.ctx,this.obs.filter(o=>o.r>p.radius*.6),this.R);followYaw(p,moving,dt);skillTick(p,dt,this.ctx);this.chestTick(dt);p.update(dt,T,Math.min(1,moving*1.2));
    if(p.hp<=0)return this.die();
    p.hp=Math.min(p.maxHp,p.hp+dt*p.maxHp*.012);
    if(this.titan()){this.powersTick(dt);this.xpTick(dt);if(!this.boss)this.swarmTick(dt);if(!this.titanSaid&&!this.W.main){this.titanSaid=true;{const reg=this.mobs.filter(m=>!m.swarm&&!m.boss&&!m.alpha).sort((a,b)=>b.pos.distanceTo(p.pos)-a.pos.distanceTo(p.pos));for(const m of reg.slice(0,Math.max(0,reg.length-12)))this.drop(m);this.mobs=this.mobs.filter(m=>m.alive);}say('⚡ TITAN MODE! Pick a new power every level. Collect the glowing orbs to grow!',3200);}}
    this.buildQ=Math.max(0,this.buildQ-dt);
    const es=slowT>0?.4:1;
    // rocks, trunks and mushrooms near the player: wild things walk around them, not through them
    const nr=90+s*8;const nObs=this.obs.filter(o=>Math.abs(o.x-p.pos.x)<nr&&Math.abs(o.z-p.pos.z)<nr);
    for(const m of this.mobs){if(!m.alive)continue;
      if(m.boss){this.bossTick(m,dt);continue;}
      // bugs spawned before the bug models finished loading get their proper model as soon as it arrives
      if(!m.bug&&!m.cr){const bk=m.kind==='fly'?'fly':m.kind==='cricket'?'hopper':m.kind==='beetle'?'beetle':null;if(bk&&BUGS.hasBug(bk)){const b=BUGS.makeBug(bk,m.size,bk==='hopper'?(m.gold?'gold':'normal'):bk==='beetle'?['blue','purple','green','red'][Math.floor(Math.random()*4)]:null);
        if(b){b.obj.position.copy(m.obj.position);b.obj.rotation.y=m.obj.rotation.y;sc().remove(m.obj);sc().add(b.obj);m.obj=b.obj;m.pos=b.obj.position;m.bug=b;}}}
      m.stun=Math.max(0,m.stun-dt);m.atk=Math.max(0,m.atk-dt);m.aggro=Math.max(0,m.aggro-dt);
      const d=p.pos.clone().sub(m.pos).setY(0),dist=d.length(),rel=this.relation(m);const see=dist<(9+m.size*2.5)*(m.alpha?1.6:1)*p.detect&&!p.has('camo');
      let v=V(0,0,0);
      if(m.stun<=0){
        if(m.swarm)v=d.clone().normalize().multiplyScalar(m.speed);
        else if(rel==='danger'&&see)v=d.clone().normalize().multiplyScalar(m.speed*1.05);
        else if(rel==='equal'&&(m.aggro>0||(see&&dist<4&&Math.random()<.003)))v=d.clone().normalize().multiplyScalar(m.speed);
        else if(rel==='prey'&&dist<6+s*2&&!p.has('camo'))v=d.clone().normalize().multiplyScalar(-m.speed*(m.fly?1:.95));
        else{m.wander+=dt*rand(-.8,.8);v=V(Math.cos(m.wander),0,Math.sin(m.wander)).multiplyScalar(m.speed*.4);}
        v.multiplyScalar(es);}
      if(m.knockV){v.add(m.knockV);m.knockV.multiplyScalar(Math.pow(.02,dt));if(m.knockV.length()<.1)m.knockV=null;}
      if(m.kind==='cricket'){m.hop-=dt;const hopping=m.hop>0;if(!hopping&&v.lengthSq()>.5&&Math.random()<dt*3){m.hop=.4;if(m.bug)m.bug.play('jump',T);}m.pos.y=this.H(m.pos.x,m.pos.z)+(hopping?Math.sin((m.hop/.4)*Math.PI)*m.size*1.8:0);if(!hopping&&v.lengthSq()>.5)v.multiplyScalar(.3);else v.multiplyScalar(2);}
      if(m.fly){m.pos.y=this.H(m.pos.x,m.pos.z)+m.size*2.2+Math.sin(T*3+m.wander)*m.size*.5;m.obj.children.filter(c=>c.name==='wing').forEach(x=>x.rotation.y=Math.sin(T*60)*.6*x.userData.sd);}
      m.pos.addScaledVector(v,dt);const l=Math.hypot(m.pos.x,m.pos.z);if(l>this.R-1){m.pos.x*=(this.R-1)/l;m.pos.z*=(this.R-1)/l;m.wander+=Math.PI;}
      if(!m.fly){for(const o of nObs){if(o.r<m.radius*.35)continue;const ox=m.pos.x-o.x,oz=m.pos.z-o.z,od=Math.hypot(ox,oz),need=o.r+m.radius*.7;
          if(od<need&&od>.001){m.pos.x=o.x+ox/od*need;m.pos.z=o.z+oz/od*need;m.wander+=dt*3;}}}
      if(v.lengthSq()>.01){if(m.cr){m.cr.face(v.x,v.z);}else m.obj.rotation.y=Math.atan2(-v.z,v.x);}
      if(m.kind==='beetle'||m.kind==='spider'||(m.cr&&!(dist<42+s*5)))m.pos.y=this.H(m.pos.x,m.pos.z);
      // only draw things big enough to see from here; only bigger bugs cast shadows
      const vis=dist<Math.min((42+s*7)*this.camZ(),10+m.size*55);m.obj.visible=vis;if(m.bug&&vis)m.bug.setShadow(m.size>s*.55&&dist<20+s*6);
      if(m.cr&&vis)m.cr.update(dt,T,Math.min(1,v.length()/m.speed));
      else if(m.bug){if(vis&&dist<26+s*6)m.bug.update(dt,Math.min(1,v.length()/m.speed),T);}
      else if(m.kind==='beetle'){const legs=m.obj.getObjectByName('legs');if(legs)legs.position.y=Math.abs(Math.sin(T*12))*.03;}
      if(m.flash>0){m.flash-=dt;}
      // ring indicator near the player
      const near=dist<14+s*4;m.ring.position.set(m.pos.x,this.H(m.pos.x,m.pos.z)+.06*Math.max(1,s),m.pos.z);m.ring.scale.setScalar(Math.max(.35,m.radius*1.5));
      m.ring.material.color.setHex(rel==='prey'?0x7cff6a:rel==='equal'?0xffc83a:0xff4a3a);m.ring.material.opacity=near?(rel==='prey'?.45:.7):0;m.ring.visible=near;
      // contact
      const touch=dist<p.radius+m.radius+.15&&Math.abs(m.pos.y-p.pos.y)<Math.max(p.height,m.size)+.3;
      if(touch&&m.swarm){if(m.atk<=0){m.atk=.9;const dmg=p.damage(p.maxHp*.065,m);if(dmg&&m.bug)m.bug.play('attack',T);if(p.hp<=0){this.killer=m;return this.die();}}}
      else if(touch&&m.size<s*.35){this.eat(m);continue;}
      if(touch&&rel!=='prey'&&m.atk<=0&&m.stun<=0&&(rel==='danger'||m.aggro>0)){m.atk=1.1;const dmg=p.damage(20*m.size/Math.sqrt(s),m);
        if(dmg){p.knockV=d.clone().normalize().multiplyScalar(4+m.size);if(m.cr)m.cr.model.userData.flick(T);if(m.bug)m.bug.play(m.kind==='spider'&&Math.random()<.4?'rear_up':'attack',T);if(p.hp<=0){this.killer=m;return this.die();}}}
      if(m.swarm&&dist>60+s*6){this.drop(m);continue;}
      if((dist>70+s*10&&!m.alpha)||dist>220+s*12||(m.size<s*.18&&dist>22+s*3)){this.drop(m);}}
    this.mobs=this.mobs.filter(m=>m.alive);
    // keep wild things from piling up on top of each other
    {const ms=this.mobs;for(let i=0;i<ms.length;i++){const a=ms[i];if(a.boss||a.fly)continue;for(let j=i+1;j<ms.length;j++){const b=ms[j];if(b.boss||b.fly)continue;
      const dx=b.pos.x-a.pos.x,dz=b.pos.z-a.pos.z,need=(a.radius+b.radius)*.85;if(Math.abs(dx)>need||Math.abs(dz)>need)continue;const d=Math.hypot(dx,dz);if(d<need&&d>.001){const push=(need-d)*.5/d;a.pos.x-=dx*push;a.pos.z-=dz*push;b.pos.x+=dx*push;b.pos.z+=dz*push;}}}}
    // fewer, more spread-out creatures as you grow huge (the world was getting crowded and slow past level 50)
    const want=this.titan()?12:s<3?38+Math.floor(s*2):Math.max(22,Math.round(44-(s-3)*1.1));if(!this.boss&&this.mobs.filter(m=>!m.swarm).length<want&&(this.buildQ<=0||Math.random()<.3))this.spawn(false);
    this.newTierT=Math.max(0,(this.newTierT||0)-dt);if(!this.boss)this.orbTick(dt);
    this.alphaT-=dt;if(!this.boss&&this.alphaT<=0&&s>=1.5&&this.unlocked>3&&!this.mobs.some(m=>m.alpha)){this.alphaT=rand(50,80);this.spawnAlpha();}
    if(p.hp<=0)return this.die();
    this.grass.radius=Math.min(70,15+s*3);this.grass.scale=Math.min(3.2,.85+s*.14);
    if(this.boss&&this.bossM){const bm=this.bossM;const toB=bm.pos.clone().sub(p.pos).setY(0);const fdist=(3+s*2.6)*1.5;
      // keep both you and Loki in view: look from behind you towards him
      chaseCam(V(p.pos.x+toB.x*.3,p.pos.y+this.bossLen*.32,p.pos.z+toB.z*.3),fdist,(1.3+s*1.7)*.95,dt);}
    else chaseCam(V(p.pos.x,p.pos.y+(s-1)*.35,p.pos.z),(3+s*2.6)*this.camZ(),(1.3+s*1.7)*this.camZ(),dt);
    const fNear=(30+s*3)*this.camZ(),fFar=(120+s*11)*this.camZ();const fog=core.scene.fog;fog.near+=(fNear-fog.near)*Math.min(1,dt*2);fog.far+=(fFar-fog.far)*Math.min(1,dt*2);
    const cf=fog.far*1.08+10;if(Math.abs(camera.far-cf)>cf*.04){camera.far=cf;camera.updateProjectionMatrix();} // nothing past the fog is visible, so don't draw it
    const k=core.scene.userData.key;if(k&&k.shadow){const f=Math.max(1,s*.7);k.position.set(p.pos.x+8*f,p.pos.y+14*f,p.pos.z+6*f);k.target.position.copy(p.pos);
      const ext=Math.round((10+s*6)*Math.min(1.5,this.camZ()));const c=k.shadow.camera;if(c.right!==ext){c.left=c.bottom=-ext;c.right=c.top=ext;c.far=60*f+ext*2;c.updateProjectionMatrix();}}
    const lo=LEVELS[this.lvl][0],hi=this.lvl<LEVELS.length-1?LEVELS[this.lvl+1][0]:MAXSIZE+1;
    $('#hudMain').innerHTML=`<b>${this.W.icon} Level ${this.lvl+1}</b><small>${LEVELS[this.lvl][1]} · size ${s.toFixed(1)}</small>`;
    $('#hudSub').innerHTML=`<span class="grow"><i style="width:${s>=MAXSIZE?100:Math.min(100,(s-lo)/(hi-lo)*100)}%"></i></span><span class="lives">${'❤'.repeat(this.lives)}<span class="dim">${'❤'.repeat(3-this.lives)}</span></span>${this.orb?`<span class="orbT">🔮 ${Math.ceil(this.orb.t)}s</span>`:''}`;
    this.radar();
    hpBar(p.hp/p.maxHp,null);},
  die(){const p=player;if(p.art==='phoenix_ember'&&!this.phoenix&&!this.bossDead){this.phoenix=true;p.hp=Math.round(p.maxHp*Math.min(1,.6*(p.artKd||1)));p.inv=3;p.stun=0;p.knockV=null;this.killer=null;ring(p.pos,0xff7a2a,4+this.size*2);burst(p.pos.clone().setYg(p.height*.6),0xff7a2a,50);say('🔥 Phoenix Ember! You rise again!',2400);return;}if(this.boss&&this.lives>1&&!this.bossDead){this.lives--;p.hp=p.maxHp;p.pos.set(0,0,this.bossLen*1.8);p.vel.set(0,0,0);p.knockV=null;p.inv=3;p.stun=0;p.pos.set(0,0,this.bossLen*1.25);ring(p.pos,0xffffff,this.bossLen);say(`Loki got you! ${this.lives} ${this.lives>1?'lives':'life'} left`,2200);return;}
    if(this.lives>1){this.lives--;const by=this.killer?this.killer.name:'a bigger creature';
      this.size=Math.max(.6,this.size*.8);this.lvl=levelOf(this.size);this.applySize(true);
      const a=Math.random()*6.28,d=Math.min(this.R-20,Math.hypot(p.pos.x,p.pos.z)+rand(-20,20));p.pos.set(Math.cos(a)*Math.max(0,d),0,Math.sin(a)*Math.max(0,d));p.vel.set(0,0,0);p.knockV=null;
      for(const m of this.mobs)if(m.pos.distanceTo(p.pos)<10+this.size*3&&this.relation(m)!=='prey')this.drop(m);
      p.inv=3;p.stun=0;this.killer=null;ring(p.pos,0xffffff,3+this.size*2);say(`Eaten by ${by}! ${this.lives} ${this.lives>1?'lives':'life'} left`,2400);return;}
    this.lives=0;this.lose();},
  crownUp(){if(this.crownObj)return;const hs=headSpot(player),c=crown();c.scale.setScalar(hs.w/.4);c.position.set(hs.x,hs.y+hs.w*.3,0);player.root.add(c);this.crownObj=c;
    for(let i=0;i<5;i++)setTimeout(()=>{if(mode===Grow&&state==='play'){ring(player.pos,[0xffc83a,0xb8f24c,0xff7a5a][i%3],(6+i*4)*this.size*.3);burst(player.pos.clone().setYg(player.height),0xffc83a,40);}},i*300);
    say('👑 FOREST KING! You rule the forest!',3500);},
  radar(){const cv=$('#radar');if(!cv)return;const x=cv.getContext('2d'),W=cv.width,H=cv.height,cx=W/2,cy=H/2,rad=W/2-3,s=this.size,range=30+s*6,p=player;
    x.clearRect(0,0,W,H);x.fillStyle='rgba(10,24,15,.72)';x.beginPath();x.arc(cx,cy,rad,0,6.283);x.fill();x.strokeStyle='rgba(184,242,76,.35)';x.lineWidth=2;x.stroke();
    x.beginPath();x.arc(cx,cy,rad*.5,0,6.283);x.strokeStyle='rgba(255,255,255,.08)';x.stroke();
    const yaw=input.camYaw,cs=Math.cos(yaw),sn=Math.sin(yaw);
    const ex=-p.pos.x,ez=-p.pos.z,ed=Math.hypot(ex,ez);if(this.R-ed<range){x.save();x.beginPath();x.arc(cx,cy,rad,0,6.283);x.clip();const sc2=rad/range;const rx=(ex*cs-ez*sn)*sc2,ry=(ex*sn+ez*cs)*sc2;x.beginPath();x.arc(cx+rx,cy+ry,this.R*sc2,0,6.283);x.strokeStyle='rgba(255,90,74,.6)';x.lineWidth=3;x.stroke();x.restore();}
    for(const m of this.mobs){if(!m.alive)continue;const dx=m.pos.x-p.pos.x,dz=m.pos.z-p.pos.z,d=Math.hypot(dx,dz)||1;let k=d/range;if(k>1&&!m.alpha)continue;k=Math.min(k,1);
      const rx=(dx*cs-dz*sn)/d*k*rad,ry=(dx*sn+dz*cs)/d*k*rad,rel=this.relation(m);
      x.fillStyle=rel==='prey'?'#7cff6a':rel==='equal'?'#ffc83a':'#ff4a3a';const r=Math.max(2,Math.min(7,2+m.size/s*2));
      x.beginPath();x.arc(cx+rx,cy+ry,r,0,6.283);x.fill();if(m.alpha){x.font='13px sans-serif';x.textAlign='center';x.fillText('👑',cx+rx,cy+ry-6);}}
    if(this.orb){const o=this.orb.obj.position,dx=o.x-p.pos.x,dz=o.z-p.pos.z,d=Math.hypot(dx,dz)||1,k=Math.min(1,d/range);const rx=(dx*cs-dz*sn)/d*k*rad,ry=(dx*sn+dz*cs)/d*k*rad;
      const pu=1+Math.sin(T*6)*.25;x.fillStyle='#c08aff';x.strokeStyle='#fff';x.lineWidth=1.5;x.beginPath();x.moveTo(cx+rx,cy+ry-7*pu);x.lineTo(cx+rx+6*pu,cy+ry);x.lineTo(cx+rx,cy+ry+7*pu);x.lineTo(cx+rx-6*pu,cy+ry);x.closePath();x.fill();x.stroke();}
    x.fillStyle='#fff';x.beginPath();x.moveTo(cx,cy-6);x.lineTo(cx+4.5,cy+5);x.lineTo(cx-4.5,cy+5);x.closePath();x.fill();},
  spawnAlpha(){if(!this.pool.some(q=>!q.used&&q.ready!==false))return;const before=this.mobs.length;this._alphaSize=()=>clamp(this.size*rand(1.6,2.2),2.5,95);this._forceCr=true;this.spawn(false);this._forceCr=false;this._alphaSize=null;
    const m=this.mobs[this.mobs.length-1];if(!m||!m.cr||this.mobs.length===before){return;}m.alpha=true;m.name='Alpha '+m.name;m.maxHp*=1.8;m.hp=m.maxHp;m.speed*=1.1;
    const hs=headSpot(m.cr),c=crown();c.scale.setScalar(hs.w/.4);c.position.set(hs.x,hs.y+hs.w*.3,0);m.cr.root.add(c);m.crown=c;say('👑 An '+m.name+' has appeared! Beat it for a big boost!',3000);},
  /* ---------- the main boss: Loki the Boston Terrier ---------- */
  async startBoss(){if(this.boss)return;this.boss=true;const p=player;
    for(const m of this.mobs.slice())if(m.alive)this.drop(m);this.mobs=[];
    if(this.orb){sc().remove(this.orb.obj);this.orb=null;}
    say('Everything went quiet…',2200);ring(p.pos,0xffffff,this.size*3);
    const W=this.W;if(W.boss==='loki')await BUGS.loadExtra('loki');else await E.whenModel(W.boss);if(mode!==Grow||state==='result')return;
    await new Promise(r=>setTimeout(r,1800));if(mode!==Grow)return;
    // Loki is about one and a half times the size of a full-grown Forest King
    const bb=new THREE.Box3().setFromObject(p.model);const pl=Math.max(bb.max.x-bb.min.x,bb.max.z-bb.min.z);
    const L=Math.max(30,pl*1.6);this.bossLen=L;const b=W.boss==='loki'?BUGS.makeBug('loki',L):creatureBoss(W.boss,L,{skin:W.skin,angry:W.angry});if(!b){say(W.bossName+' is asleep…',2000);return;}
    // never let the renderer hide him mid-attack (his animations move him outside his resting bounds)
    b.obj.traverse(o=>{o.frustumCulled=false;});
    b.obj.position.set(0,this.H(0,0),0);sc().add(b.obj);b.setShadow(true);
    this.bossWarn=new THREE.Mesh(new THREE.RingGeometry(.7,1,48),new THREE.MeshBasicMaterial({color:0xff3a2a,transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide}));this.bossWarn.rotation.x=-Math.PI/2;this.bossWarn.renderOrder=3;sc().add(this.bossWarn);
    const m={boss:true,kind:'boss',obj:b.obj,bug:b,pos:b.obj.position,name:W.bossName,size:this.size*1.6,radius:L*.32,alive:true,maxHp:Math.round(9*p.dmgMul*48*W.hp),cd:1.5,barkT:5,chargeT:12,charge:0,wind:0,phase:1,face:0};
    m.hp=m.maxHp;m.hit=(d,from,kind,cont)=>this.hitMob(m,d,cont);m.stunFor=t=>{m.stunT=Math.max(m.stunT||0,Math.min(t,.6));};m.knock=()=>{};
    m.ring=new THREE.Mesh(this.ringGeo,new THREE.MeshBasicMaterial({visible:false}));sc().add(m.ring);
    this.mobs.push(m);this.bossM=m;
    p.pos.set(0,this.H(0,L*1.25),L*1.25);p.vel.set(0,0,0);p.setFacingNow(0,-1);input.camYaw=0;
    b.obj.rotation.y=-Math.PI/2; // face the player
    b.play('bark',T);ring(b.obj.position,0xff5a3a,L*1.2);burst(b.obj.position.clone().setYg(L*.3),0xffffff,60);
    const bar=$('#bossBar');if(bar){{const bb=bar.querySelector('b');bb.textContent=W.bossName.toUpperCase();bb.style.fontSize=W.bossName.length>12?'clamp(14px,2.4vw,22px)':'';bb.style.whiteSpace='nowrap';}bar.querySelector('small').textContent=W.bossTitle+' · '+W.name+' Boss';bar.hidden=false;}
    this.bossStartT=this.time;say(W.icon+' BOSS: '+W.bossName.toUpperCase()+'!',3000);},
  bossTick(m,dt){const p=player,L=this.bossLen,b=m.bug;const d=p.pos.clone().sub(m.pos).setY(0),dist=d.length();
    if(this.bossDead){b.update(dt,0,T);return;}
    const frac=m.hp/m.maxHp,ph=this.W.angry?3:frac<.33?3:frac<.66?2:1;if(ph>m.phase){m.phase=ph;say(ph===2?m.name+' is getting mad!':m.name+' is FURIOUS!',1800);b.play('bark',T);}
    const spd=player.speed*(ph===3?1.05:ph===2?.92:.8)*this.W.spd;m.cd-=dt;m.barkT-=dt;m.chargeT-=dt;m.stunT=Math.max(0,(m.stunT||0)-dt);
    let v=V(0,0,0);const reach=m.radius+p.radius+L*.12;
    if(m.wind>0){m.wind-=dt;if(m.wind<=0){m.charge=1.1;}}
    else if(m.charge>0){m.charge-=dt;v=m.chargeDir.clone().multiplyScalar(spd*2.6);if(dist<reach&&m.cd<=0){m.cd=1;this.bossHurt(.16,d);}}
    else if(m.stunT>0){}
    else if(this.W.main&&this.mantisTick(m,dt,d,dist,reach,ph,spd)){}
    else{
      if(dist>reach*.85)v=d.clone().normalize().multiplyScalar(spd);
      if(dist<reach&&m.cd<=0){m.cd=ph===3?1.1:1.5;m.warnT=.5;m.warnR=reach*1.15;b.play('attack',T);setTimeout(()=>{if(this.bossM===m&&!this.bossDead){const dd=player.pos.clone().sub(m.pos).setY(0);if(dd.length()<reach*1.15)this.bossHurt(.12,dd);}},450);}
      if(m.barkT<=0){m.barkT=ph===3?4.5:ph===2?6:8;m.warnT=.45;m.warnR=L*1.5;b.play('bark',T);say(this.W.shout+' Jump!',700);setTimeout(()=>{if(this.bossM!==m||this.bossDead)return;ring(m.pos,0xfff0a0,L*1.5);const dd=player.pos.clone().sub(m.pos).setY(0);if(dd.length()<L*1.5&&player.onGround)this.bossHurt(.08,dd,2.2);},300);}
      if(ph>=2&&m.chargeT<=0&&dist>reach*1.5){m.chargeT=ph===3?7:10;m.wind=.7;m.chargeDir=d.clone().normalize();b.play('bark',T);say(m.name+' is charging! Jump aside!',1200);}}
    if(v.lengthSq()>.01){m.pos.addScaledVector(v,dt);m.face=Math.atan2(-v.z,v.x);}else if(dist>1)m.face=Math.atan2(-d.z,d.x);
    let df=m.face-m.obj.rotation.y;df=Math.atan2(Math.sin(df),Math.cos(df));m.obj.rotation.y+=df*Math.min(1,dt*6);
    const l=Math.hypot(m.pos.x,m.pos.z);if(l>this.R-L*.6){m.pos.x*=(this.R-L*.6)/l;m.pos.z*=(this.R-L*.6)/l;}
    m.pos.y=this.H(m.pos.x,m.pos.z);b.update(dt,Math.min(1,v.length()/Math.max(.01,spd)),T);
    const w=this.bossWarn;if(w){m.warnT=Math.max(0,(m.warnT||0)-dt);const on=m.warnT>0||m.wind>0;const wp=m.leap?m.leap.to:m.pos;w.position.set(wp.x,this.H(wp.x,wp.z)+.2,wp.z);const R=m.wind>0?m.radius*1.6:(m.warnR||reach);w.scale.setScalar(R);w.material.opacity=on?(.45+.4*Math.sin(T*30)):0;}
    // you can't walk through Loki
    if(dist<m.radius+p.radius*.6&&dist>.01){p.pos.addScaledVector(d.clone().normalize(),(m.radius+p.radius*.6-dist));}
    const bar=$('#bossBar i');if(bar)bar.style.width=Math.max(0,frac*100)+'%';const bt=$('#bossBar .hpTxt');if(bt)bt.textContent=Math.max(0,Math.ceil(frac*100))+'%';},
  /* the Mantis King's own moves: slash combo up close, a leap strike, and blades that burst from the ground */
  mantisTick(m,dt,d,dist,reach,ph,spd){const b=m.bug,L=this.bossLen,p=player;const tp=this.W.tempo||1;m.leapT=(m.leapT==null?6/tp:m.leapT)-dt;m.sumT=(m.sumT==null?9/tp:m.sumT)-dt;
    if(m.leap){const lp=m.leap;lp.t+=dt;const k=Math.min(1,Math.max(0,(lp.t-.35)/1.05));m.pos.x=lp.from.x+(lp.to.x-lp.from.x)*k;m.pos.z=lp.from.z+(lp.to.z-lp.from.z)*k;
      if(k>=1&&!lp.hit){lp.hit=true;ring(lp.to,0x7ad850,L*.9);ring(lp.to,0xffc83a,L*.6);burst(lp.to.clone().setYg(1),0x9ae070,40);const dd=p.pos.clone().sub(m.pos).setY(0);if(dd.length()<L*.9&&p.onGround)this.bossHurt(.15,dd,1.8);}
      if(lp.t>1.9)m.leap=null;return true;}
    if(m.busy>0){m.busy-=dt;return true;}
    if(ph>=2&&m.leapT<=0&&dist>reach){m.leapT=(ph===3?6:8)/tp;const to=p.pos.clone();to.y=0;m.leap={from:m.pos.clone(),to,t:0};m.warnT=1.4;m.warnR=L*.9;
      if(this.bossWarn){m.warnAt=to;}b.clip('leap',T)||b.play('attack',T);say('The Mantis King leaps! Jump or run!',1100);return true;}
    if(m.sumT<=0){m.sumT=(ph===3?8:11)/tp;m.busy=1.2/Math.sqrt(tp);b.clip('summon',T)||b.play('bark',T);say('Blades from the ground! Move!',1100);const n=(ph===3?5:3)+(this.W.stage||1)-1;
      for(let i=0;i<n;i++){const a=Math.random()*6.28,r=i===0?0:rand(2,6)*this.size*.35;const at=p.pos.clone().add(V(Math.cos(a)*r,0,Math.sin(a)*r));at.y=this.H(at.x,at.z);const R=Math.max(2.5,this.size*.55);
        const w=new THREE.Mesh(new THREE.RingGeometry(.8,1,40),new THREE.MeshBasicMaterial({color:0x7ad850,transparent:true,opacity:.7,side:THREE.DoubleSide,depthWrite:false}));w.rotation.x=-Math.PI/2;w.position.copy(at).setYg(.25);w.scale.setScalar(R);sc().add(w);
        setTimeout(()=>{sc().remove(w);if(mode!==Grow||this.bossDead)return;ring(at,0x9ae070,R*1.2);burst(at.clone().setYg(R*.4),0xd8f0a0,26);if(player.pos.clone().sub(at).setY(0).length()<R)this.bossHurt(.09,player.pos.clone().sub(at),1.2);},1000+i*120);}return true;}
    if(dist<reach&&m.cd<=0&&Math.random()<.6){m.cd=(ph===3?1.6:2.2)/tp;m.busy=1.5/Math.sqrt(tp);m.warnT=1.4;m.warnR=reach*1.2;b.clip('slash',T)||b.play('attack',T);
      [.27,.8,1.33].forEach((tm,i)=>setTimeout(()=>{if(this.bossM!==m||this.bossDead)return;const dd=player.pos.clone().sub(m.pos).setY(0);if(dd.length()<reach*1.2)this.bossHurt(i===2?.09:.06,dd);},tm*1000));return true;}
    return false;},
  bossHurt(f,dir,kb){const p=player;const dmg=p.damage(p.maxHp*f/Math.max(.2,p.defMul||1),this.bossM);if(dmg){p.knockV=dir.clone().normalize().multiplyScalar((6+this.size*.35)*(kb||1));if(p.hp<=0){this.killer=this.bossM;this.die();}}},
  bossDown(m){this.bossDead=true;if(this.bossWarn)this.bossWarn.visible=false;m.bug.play('death',T);say('🎉 You beat '+m.name.toUpperCase()+'!',3000);const bar=$('#bossBar');
    for(let i=0;i<8;i++)setTimeout(()=>{if(mode!==Grow)return;ring(m.pos,[0xffc83a,0xb8f24c,0xff7a5a,0x7ad8ff][i%4],this.bossLen*(.6+i*.25));burst(m.pos.clone().setYg(this.bossLen*.4),[0xffc83a,0xb8f24c,0xff7a5a][i%3],50);},i*280);
    if(player.model.userData.happy)setTimeout(()=>player.model.userData.happy(T),600);
    setTimeout(()=>{if(mode!==Grow||state!=='play')return;if(bar)bar.hidden=true;this.bossWin();},4200);},
  bossWin(){const W=this.W;if(W.key!=='forest')return this.worldWin();store(BEST.world,40);const first=!E.isUnlocked('loki');this.artUp=first?null:E.bossCopy('lokis_collar');E.recordStat('boss',1);const wr=E.recordWorldWin('forest',char.species,{flawless:this.lives===3&&!this.phoenix,fast:this.time<1200});const top=Object.entries(this.ate).sort((a,b)=>b[1]-a[1]).slice(0,6).map(([n,c])=>`<span>${esc(n)} ×${c}</span>`).join('');
    showResult('You beat Loki! 🐶👑',`<div class="big">Level 80</div><p>Ultimate Forest King · ate ${this.eaten} things</p><div class="atelist">${top}</div><p>Loki says: good game, woof!</p><p class="unlockNote">🔓 ${first?'You unlocked LOKI! Find him in 🎒 Creatures.':'Loki is already on your team.'}</p>${starsHtml(wr)}${artUpHtml(this.artUp)}`);},
  mainWin(){const W=this.W,st=W.stage||1;const before=E.mantisStage();E.recordStat('mantis',1);E.recordStat('mantisStage',st);const nowS=E.mantisStage();const up=nowS>before;
    const who=esc(char.name||E.SPECIES[char.species].name);let note='';
    if(up&&st===1)note='<p class="unlockNote">👑 You won the Mantis Crown, the only Mythic artifact!</p><p class="featherNote">The Main Boss button now says STAGE 2. The Orchid Mantis King is coming…</p>';
    else if(up&&st===2)note='<p class="unlockNote">👑 Your Mantis Crown is now ★★! +5% speed, damage and toughness.</p><p class="featherNote">STAGE 3 is open. The Angry Mantis King is waiting…</p>';
    else if(up&&st===3)note='<p class="unlockNote">🔓 The MANTIS KING joined your team, in all three colours! Find him in 🎒 Creatures.</p><p class="unlockNote">👑 Your Mantis Crown is now ★★★!</p><p class="featherNote">You can now replay any stage from the Main Boss button.</p>';
    else note='<p>Beaten again. A true champion!</p>';
    showResult(st===3?'You beat the ANGRY MANTIS KING! 😡🏆':st===2?'You beat the ORCHID MANTIS KING! 💜🏆':'You beat the MANTIS KING! 👑🏆',`<div class="big">${st===3?'Ultimate Champion':'Champion'}</div><p>${who} ${st===3?'conquered every stage of the throne!':'is the ruler of all the worlds!'}</p>${note}`);},
  worldWin(){const W=this.W;if(W.main)return this.mainWin();const was=E.worldBeaten(W.key);const wr=E.recordWorldWin(W.key,char.species,{flawless:this.lives===3&&!this.phoenix,fast:this.time<1200});this.artUp=was&&E.BOSS_ART[W.key]?E.bossCopy(E.BOSS_ART[W.key]):null;const top=Object.entries(this.ate).sort((a,b)=>b[1]-a[1]).slice(0,6).map(([n,c])=>`<span>${esc(n)} ×${c}</span>`).join('');
    showResult(`You beat ${W.bossName}! ${W.icon}👑`,`<div class="big">${W.name}</div><p>Level 80 · ate ${this.eaten} things</p><div class="atelist">${top}</div>${wr.bossJoined?`<p class="unlockNote">🔓 ${E.SPECIES[wr.bossJoined].name} joined your team!</p>`:''}${starsHtml(wr)}${artUpHtml(this.artUp)}`);},
  lose(){const bar=$('#bossBar');if(bar)bar.hidden=true;const s=this.size,b=load(BEST.world)||0,nb=s>b;if(nb)store(BEST.world,+s.toFixed(1));
    const by=this.killer?'Eaten by a '+this.killer.name:'A bigger creature got you';
    const top=Object.entries(this.ate).sort((a,b)=>b[1]-a[1]).slice(0,6).map(([n,c])=>`<span>${esc(n)} ×${c}</span>`).join('');
    showResult(nb?'New record size!':'Out of lives!',`<div class="big">${s.toFixed(1)}</div><p>${LEVELS[this.lvl][1]} · ate ${this.eaten} things</p><div class="atelist">${top}</div><p>${esc(by)}</p><p>Biggest ever: ${Math.max(+s.toFixed(1),b)}</p>`+unlockHtml(this.fresh));}
};
function fmt(t){const m=Math.floor(t/60),s=Math.floor(t%60);return m+':'+String(s).padStart(2,'0');}

/* ================= MODE: bug hunt ================= */
const Hunt={name:'Bug Hunt',
  setup(){newScene('jungle');this.R=28;const H=arenaGround(this.R+1.5,7,core.isLowPower?3400:6000);addLife({butterflies:18,birds:4,motes:60,height:H},()=>[player.pos,1]);this.obs=[];this.bugs=[];this.birds=[];this.enemies=[];this.score=0;this.level=0;this.time=0;this.nextBird=8;
    for(let i=0;i<56;i++){const a=i/56*Math.PI*2,r=this.R+rand(.6,2.4);const o=Math.random()<.55?rock(rand(1.2,2.2)):fern(rand(1.6,2.6));o.position.set(Math.cos(a)*r,0,Math.sin(a)*r);sc().add(o);}
    const free=(r)=>{for(let k=0;k<50;k++){const a=Math.random()*6.28,d=Math.sqrt(Math.random())*(this.R-2.5);const x=Math.cos(a)*d,z=Math.sin(a)*d;if(Math.hypot(x,z)<3.5)continue;if(this.obs.every(o=>Math.hypot(o.x-x,o.z-z)>o.r+r+1))return[x,z];}return[rand(-8,8),rand(-8,8)];};this.free=free;
    for(let i=0;i<15;i++){const s=rand(.7,1.5),[x,z]=free(s);const o=rock(s);o.position.set(x,s*.2,z);sc().add(o);this.obs.push({x,z,r:s*.95,h:s*1.1});}
    for(let i=0;i<10;i++){const s=rand(1.2,2.2),[x,z]=free(s*.4);const o=mushroom(s);o.position.set(x,0,z);sc().add(o);this.obs.push({x,z,r:s*.25,h:s*1.4});}
    for(let i=0;i<6;i++){const [x,z]=free(1.5);const o=log(rand(3,5));o.position.set(x,.32,z);o.rotation.y=Math.random()*3;sc().add(o);}
    for(let i=0;i<36;i++){const [x,z]=free(.4);const f=fern(rand(.8,1.5));f.position.set(x,0,z);sc().add(f);}
    for(let i=0;i<16;i++){const [x,z]=free(.8);const b=bush(rand(.6,1.1));b.position.set(x,0,z);sc().add(b);}
    for(let i=0;i<24;i++){const [x,z]=free(.3);const f=flowers(rand(.8,1.2));f.position.set(x,0,z);sc().add(f);}
    for(let i=0;i<34;i++){const a=i/34*6.28+rand(-.1,.1),r=this.R+rand(5,14);const t=tree(rand(7,13));t.position.set(Math.cos(a)*r,0,Math.sin(a)*r);t.rotation.y=Math.random()*6;sc().add(t);}
    for(let i=0;i<30;i++){const a=Math.random()*6.28,r=this.R+rand(2.5,9);const b=Math.random()<.6?bush(rand(1,2)):fern(rand(1.4,2.4));b.position.set(Math.cos(a)*r,0,Math.sin(a)*r);sc().add(b);}
    liftAll(H);bakeNow();
    this.nextLevel(true);
    sc().add(player.root);player.pos.set(0,0,0);player.setFacingNow(0,-1);input.camYaw=0;camera.position.set(0,6,9);
    this.ctx={targets:()=>this.enemies.filter(e=>e.alive),pull:(c,r)=>{for(const b of this.bugs)if(b.alive&&b.obj.position.distanceTo(c.pos)<r)b.magnet=true;},magnet:(c,dt)=>{for(const b of this.bugs)if(b.alive&&b.obj.position.distanceTo(c.pos)<4.5)b.magnet=true;},
      blast:(c,range,kind,around)=>{for(const b of this.bugs){if(!b.alive)continue;const d=b.obj.position.clone().sub(c.pos);if(d.length()<range&&(around||d.setY(0).normalize().dot(c.facing)>.3))b.snap=true;}}};
    landSlam(player,this.ctx);makeShield(player);input.allowCamDrag=true;document.body.dataset.mode='hunt';document.body.dataset.mode='hunt';},
  /* levels: each one has a shopping list of bugs. Catch them all to go up */
  goalsFor(L){const t=L<=1?{cricket:5}:L===2?{cricket:6,fly:2}:L===3?{cricket:6,fly:3,golden:1}:L===4?{cricket:7,fly:3,beetle:1}:L===5?{cricket:8,fly:4,golden:1,beetle:1}:
      {cricket:Math.min(14,6+L),fly:Math.min(9,2+Math.floor(L/2)),golden:Math.min(4,Math.floor(L/3)),beetle:Math.min(4,Math.floor((L-2)/2))};return t;},
  nextLevel(first){this.level++;const L=this.level;this.goal=this.goalsFor(L);this.got={};for(const k in this.goal)this.got[k]=0;const n=Object.values(this.goal).reduce((a,b)=>a+b,0);
    const add=Math.round(40+n*5.5);this.time=Math.min(180,(first?0:this.time)+add);
    const wantB=L<4?0:L<7?1:L<10?2:3;const curB=this.enemies.filter(e=>e.alive).length;for(let i=curB;i<Math.max(wantB,this.goal.beetle?1:0);i++)this.spawnBeetle();
    this.renderGoals();if(first)say('Level 1: catch 5 crickets! 🦗',2600);else{say(`+${add}s`,1600);ring(player.pos,0xffd447,5);burst(player.pos.clone().setYg(1),0xffd447,40);if(player.model.userData.happy)player.model.userData.happy(T);
      const b=$('#huntBanner');if(b){b.innerHTML=`<b>LEVEL ${L}</b><small>${this.goalText()}</small>`;b.classList.remove('show');void b.offsetWidth;b.classList.add('show');}}},
  goalText(){return Object.entries(this.goal).map(([k,v])=>v+' '+(v>1?HUNT_ICON[k].p:HUNT_ICON[k].n)).join(', ');},
  renderGoals(){const el=$('#huntGoals');if(!el)return;el.innerHTML=`<div class="hgT">LEVEL ${this.level}</div>`+Object.entries(this.goal).map(([k,v])=>{const g=Math.min(v,this.got[k]),done=g>=v;
      return `<div class="hgR${done?' done':''}"><span class="hgI">${HUNT_ICON[k].i}</span><span class="hgB"><i style="width:${g/v*100}%"></i></span><span class="hgN">${done?'✓':g+'/'+v}</span></div>`;}).join('');el.hidden=false;},
  caught(type){if(this.goal[type]!=null&&this.got[type]<this.goal[type]){this.got[type]++;this.renderGoals();if(Object.keys(this.goal).every(k=>this.got[k]>=this.goal[k]))setTimeout(()=>{if(mode===Hunt&&state==='play')this.nextLevel(false);},400);}},
  spawnBeetle(){const [x,z]=this.free(1);const bb=BUGS.makeBug('beetle',1.35,['blue','purple','green','red'][Math.floor(Math.random()*4)]);const b=bb?bb.obj:beetle([0x2a3550,0x4a2a50,0x2a503a,0x5a3a1a][Math.floor(Math.random()*4)]);b.position.set(x,0,z);sc().add(b);
    const e=makeEnemy(b,45+this.level*3,.75);e.bug=bb;e.wander=Math.random()*6;e.atk=0;e.onDie=()=>{this.score+=40;say('Beetle beaten! +40',900);this.caught('beetle');setTimeout(()=>{if(mode===Hunt&&state==='play'){const L=this.level,want=Math.max(L<4?0:L<7?1:L<10?2:3,(this.goal.beetle&&this.got.beetle<this.goal.beetle)?1:0);if(this.enemies.filter(x=>x.alive).length<want)this.spawnBeetle();}},5000);};this.enemies.push(e);},
  addBug(){const r=Math.random();const need=k=>this.goal&&this.goal[k]&&this.got[k]<this.goal[k];const alive=k=>this.bugs.filter(b=>b.alive&&b.type===k).length;
    let type=r<.55?'cricket':r<.9?'fly':'golden';if(need('golden')&&alive('golden')<1&&Math.random()<.5)type='golden';else if(need('fly')&&alive('fly')<3&&Math.random()<.4)type='fly';const bb=type==='fly'?BUGS.makeBug('fly',.34):BUGS.makeBug('hopper',.32,type==='golden'?'gold':'normal');const o=bb?bb.obj:(type==='fly'?fly():cricket(type==='golden'));
    const [bx,bz]=this.free(.3);o.position.set(bx,type==='fly'?rand(.6,1.3):0,bz);sc().add(o);
    this.bugs.push({type,obj:o,bug:bb,alive:true,t:Math.random()*3,hop:0,tgt:o.position.clone(),pts:type==='fly'?20:type==='golden'?50:10});},
  update(dt){const p=player;this.time-=dt;if(this.time<=0)return this.end();
    const catchR=p.radius+(p.has('dash')?.9:.55);
    const moving=standardMove(p,dt,this.ctx,this.obs,this.R);followYaw(p,moving,dt);skillTick(p,dt,this.ctx);p.update(dt,T,Math.min(1,moving*1.2));
    while(this.bugs.filter(b=>b.alive).length<18)this.addBug();
    for(const e of this.enemies){if(!e.alive)continue;e.stun=Math.max(0,e.stun-dt);e.atk=Math.max(0,e.atk-dt);const legs=e.obj.getObjectByName('legs');
      const d=p.pos.clone().sub(e.pos).setY(0),dist=d.length();let v=V(0,0,0);const esl=slowT>0?.4:1;
      if(e.stun<=0){if(dist<7*p.detect&&!p.has('camo'))v=d.normalize().multiplyScalar(2.8*esl);else{e.wander+=dt*.6;v=V(Math.cos(e.wander),0,Math.sin(e.wander*1.3)).multiplyScalar(1.1*esl);}}
      if(e.knockV){v.add(e.knockV);e.knockV.multiplyScalar(Math.pow(.02,dt));if(e.knockV.length()<.1)e.knockV=null;}
      e.pos.addScaledVector(v,dt);if(v.lengthSq()>.01)e.obj.rotation.y=Math.atan2(-v.z,v.x);collide({pos:e.pos,radius:e.radius},this.obs,this.R);
      if(legs)legs.position.y=Math.abs(Math.sin(T*12))*.03;if(e.bug)e.bug.update(dt,Math.min(1,v.length()/2.8),T);e.obj.scale.setScalar(e.flash>0?1.15:1);e.flash=Math.max(0,(e.flash||0)-dt);
      if(dist<e.radius+p.radius&&e.atk<=0&&e.stun<=0&&p.pos.y<.8&&!p.has('armour')&&!p.has('dash')&&p.inv<=0){e.atk=1.2;this.score=Math.max(0,this.score-15);p.stun=.6;p.inv=1;p.knockV=d.clone().normalize().multiplyScalar(-5);if(e.bug)e.bug.play('attack',T);say('Beetle pinch! -15',900);}}
    const es=slowT>0?.4:1;
    for(const b of this.bugs){if(!b.alive)continue;const o=b.obj;b.t+=dt*es;
      if(b.type==='fly'){const w=o.children.filter(c=>c.name==='wing');w.forEach(x=>x.rotation.y=Math.sin(T*60)*.6*x.userData.sd);
        if(o.position.distanceTo(b.tgt)<.5){const a=Math.random()*6.28,d=rand(1,this.R-1);b.tgt=V(Math.cos(a)*d,rand(.5,1.3),Math.sin(a)*d);}
        const v=b.tgt.clone().sub(o.position).normalize().multiplyScalar(2.2*es);o.position.addScaledVector(v,dt);o.rotation.y=Math.atan2(-v.z,v.x);}
      else{b.hop-=dt*es;if(b.hop<=0){b.hop=rand(.9,2);let away=b.type==='golden'?o.position.clone().sub(p.pos).setY(0).normalize():V(rand(-1,1),0,rand(-1,1)).normalize();b.from=o.position.clone();b.to=o.position.clone().addScaledVector(away,rand(1.5,3));const l=Math.hypot(b.to.x,b.to.z);if(l>this.R-1)b.to.multiplyScalar((this.R-1)/l);b.k=0;o.rotation.y=Math.atan2(-away.z,away.x);if(b.bug)b.bug.play('jump',T);}
        if(b.k!=null&&b.k<1){b.k=Math.min(1,b.k+dt*2.2*es);o.position.lerpVectors(b.from,b.to,b.k);o.position.y=Math.sin(b.k*Math.PI)*.8;}}
      if(b.bug)b.bug.update(dt,b.type==='fly'?1:(b.k!=null&&b.k<1?1:0),T);
      if(b.magnet)o.position.lerp(p.pos.clone().setYg(.4),Math.min(1,dt*7));
      const near=o.position.clone().sub(p.pos);const bigBite=input.bite&&near.clone().setY(0).normalize().dot(p.facing)>.2&&near.length()<catchR+1.1;
      if((near.setY(near.y*.6).length()<catchR+.25)||bigBite||b.snap){b.alive=false;sc().remove(o);if(b.bug)b.bug.dispose();this.score+=b.pts;this.caught(b.type);if(p.model.userData.eat)p.model.userData.eat(T);burst(o.position,b.type==='golden'?0xffc83a:0xb8f24c,12);say('+'+b.pts,500);}}
    this.bugs=this.bugs.filter(b=>b.alive);
    // birds
    if(this.level>=3)this.nextBird-=dt;if(this.nextBird<=0){this.nextBird=Math.max(3.5,rand(6,9)-this.level*.3);const target=p.pos.clone().setY(0);const sh=new THREE.Mesh(new THREE.CircleGeometry(1.4,32),new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:0,depthWrite:false}));sh.rotation.x=-Math.PI/2;sh.position.copy(target).setYg(.05);sc().add(sh);
      const bd=bird();bd.position.copy(target).add(V(-14,9,0));sc().add(bd);this.birds.push({sh,bd,target,t:0});say('Bird! Watch the shadow!',1000);}
    for(const b of this.birds){b.t+=dt*es;const k=b.t/1.6;b.sh.material.opacity=Math.min(.55,k*.55);b.sh.scale.setScalar(.6+k*.6);
      const w=b.bd.children.filter(c=>c.name==='wing');w.forEach(x=>x.rotation.x=x.userData.sd*(Math.PI/2+Math.sin(T*14)*.5));
      if(k<1){b.bd.position.lerpVectors(b.target.clone().add(V(-14,9,0)),b.target.clone().setYg(.6),k);b.bd.rotation.z=-.5;}
      else{b.bd.position.add(V(14*dt,9*dt*(k-1)*2,0));b.bd.rotation.z=.5;
        if(!b.hit){b.hit=true;if(p.pos.distanceTo(b.target)<1.6&&!p.has('armour')&&!p.has('camo')&&!p.has('dash')&&p.pos.y<1.2){this.score=Math.max(0,this.score-20);p.stun=1;p.inv=1;burst(p.pos.clone().setYg(.8),0xffffff,20);say('Caught by the bird! -20',1200);}}}
      if(k>2.2){sc().remove(b.sh);sc().remove(b.bd);b.done=true;}}
    this.birds=this.birds.filter(b=>!b.done);
    chaseCam(p.pos,10.5,7.2,dt);followShadow(p.pos);
    $('#hudMain').innerHTML=`<b>Level ${this.level}</b><small>${this.score} points</small>`;$('#hudSub').innerHTML=`⏱ ${Math.ceil(this.time)}s`;$('#hudSub').classList.toggle('warn',this.time<10);},
  end(){const s=this.score,L=this.level,b=load(BEST.hunt)||0,nb=s>b,bl=load(BEST.huntLevel)||0,nl=L>bl;$('#huntGoals').hidden=true;if(L>=6)foundChest('rare');else if(L>=3)foundChest('common');if(nb)store(BEST.hunt,s);if(nl)store(BEST.huntLevel,L);const fresh=E.recordStat('hunt',s);E.recordStat('huntLevel',L);
    showResult(nl&&bl?'New best level!':'Time\u2019s up!',`<div class="big">Level ${L}</div><p>${s} points</p><p>Best: Level ${Math.max(L,bl)}</p>`+unlockHtml(fresh));}
};

/* ================= MODE: creature battles ================= */
const Battle={name:'Creature Battles',
  setup(){newScene('dusk');this.R=9;const H=arenaGround(this.R+2.2,6,core.isLowPower?1600:3000,(x,z)=>Math.hypot(x,z)>this.R-1.2);addLife({birds:4,motes:70,fireflies:true,height:H},()=>[V(0,0,0),1]);
    const ringM=new THREE.Mesh(new THREE.RingGeometry(this.R-.15,this.R+.15,64),new THREE.MeshBasicMaterial({color:0xb8f24c,transparent:true,opacity:.35}));ringM.rotation.x=-Math.PI/2;ringM.position.y=.02;sc().add(ringM);
    for(let i=0;i<28;i++){const a=i/28*Math.PI*2,r=this.R+rand(.8,2.2);const o=rock(rand(1,1.9));o.position.set(Math.cos(a)*r,0,Math.sin(a)*r);sc().add(o);}
    for(let i=0;i<16;i++){const a=i/16*6.28+rand(-.15,.15),r=this.R+rand(7,15);const t=tree(rand(7,12));t.position.set(Math.cos(a)*r,0,Math.sin(a)*r);sc().add(t);}
    for(let i=0;i<22;i++){const a=Math.random()*6.28,r=this.R+rand(2.6,7);const b=bush(rand(.9,1.7));b.position.set(Math.cos(a)*r,0,Math.sin(a)*r);sc().add(b);}
    liftAll(H);bakeNow();
    this.round=1;this.wins=[0,0];this.oppChar=randomCreature(char.species);this.startRound();document.body.dataset.mode='battle';input.allowCamDrag=true;},
  startRound(){if(this.opp)sc().remove(this.opp.root);sc().remove(player.root);
    player.hp=player.maxHp;player.cd=[0,0,0];player.fx={};player.stun=0;player.vel.set(0,0,0);player.pos.set(0,0,4);player.setFacingNow(0,-1);sc().add(player.root);
    this.opp=new Creature(this.oppChar,{});const o=this.opp;o.pos.set(0,0,-4);o.setFacingNow(0,1);sc().add(o.root);makeShield(o);if(!player.shield)makeShield(player);
    o.ai={t:0,strafe:Math.random()<.5?1:-1};
    const wrapT=c=>({get pos(){return c.pos;},get radius(){return c.radius;},get alive(){return c.hp>0;},hit:(d,from,kind,cont)=>{const r=c.damage(cont?d:d);if(r&&!cont)c.knockV=c.pos.clone().sub(from.pos).setY(0).normalize().multiplyScalar(3);},stunFor:t=>{c.stun=Math.max(c.stun,t);},knock:(dir,f)=>{c.knockV=dir.clone().setY(0).normalize().multiplyScalar(f);}});
    this.tP=wrapT(player);this.tO=wrapT(o);
    this.ctxP={battle:true,targets:()=>[this.tO]};this.ctxO={battle:true,targets:()=>[this.tP]};landSlam(player,this.ctxP);landSlam(o,this.ctxO);
    // damage over time from fire must not use invulnerability frames
    for(const c of[player,o]){const orig=c.damage.bind(c);c.damage=(n,from)=>{if(c.has('armour')||c.has('dash'))return 0;if(c.has('camo')&&Math.random()<.6)return 0;const d=n*c.defMul;c.hp=Math.max(0,c.hp-d);return d;};}
    input.camYaw=0;camera.position.set(0,6,12);this.roundT=0;this.done=false;this.countdown=2.2;say(`Round ${this.round}`,1400);
    $('#oppName').textContent=o.char.name+' · '+E.SPECIES[o.char.species].name;hpBar(1,1);$('#hudMain').innerHTML=`<b>${this.wins[0]} - ${this.wins[1]}</b><small>round ${this.round}</small>`;$('#hudSub').innerHTML='';},
  update(dt){const p=player,o=this.opp;if(this.countdown>0){this.countdown-=dt;p.update(dt,T,0);o.update(dt,T,0);this.cam(dt);if(this.countdown<=0)say('FIGHT!',800);return;}
    const moving=standardMove(p,dt,this.ctxP,[],this.R);skillTick(p,dt,this.ctxP);p.update(dt,T,Math.min(1,moving*1.2));
    // AI
    const es=slowT>0?.45:1,ai=o.ai;ai.t-=dt;const d=p.pos.clone().sub(o.pos).setY(0),dist=d.length();let mv=V(0,0,0);
    if(o.stun<=0){if(dist>2.1)mv=d.clone().normalize();else{mv=V(-d.z,0,d.x).normalize().multiplyScalar(ai.strafe*.6);if(Math.random()<dt*.5)ai.strafe*=-1;}
      if(p.has('camo'))mv.multiplyScalar(.3);
      if(o.hp<o.maxHp*.35&&dist<3)mv=d.clone().normalize().multiplyScalar(-1);
      const spd=o.speed*.82*es*(o.has('dash')?2.6:1);o.pos.addScaledVector(mv,spd*dt);o.face(d.x,d.z);
      if(dist<o.radius+p.radius+.9&&Math.random()<dt*2.2)bite(o,this.ctxO);
      if(ai.t<=0){ai.t=rand(.8,1.8);const i=Math.floor(Math.random()*3),k=o.skills[i];if(k&&o.cd[i]<=0){
        const ok={superjump:dist<3,tongue:dist<7&&dist>2.5,camo:o.hp<o.maxHp*.6,venom:dist<9,web:dist<9,tailwhip:dist<2.6,fire:dist<4,dash:dist<6,armour:o.hp<o.maxHp*.7,glide:dist<3,nightvision:true,climb:true,megabite:dist<2.2,burrow:o.hp<o.maxHp*.7&&dist<5,groundpound:dist<3.2,icebreath:dist<4,sandtornado:dist<10,shellspin:dist<2.8,pounce:dist<9&&dist>2.5}[k];
        if(ok){o.face(d.x,d.z);o.root.rotation.y=o.heading=Math.atan2(-d.z,d.x);o.facing.set(Math.cos(o.heading),0,-Math.sin(o.heading));useSkill(o,i,this.ctxO);}}}}
    if(o.knockV){o.pos.addScaledVector(o.knockV,dt);o.knockV.multiplyScalar(Math.pow(.02,dt));if(o.knockV.length()<.1)o.knockV=null;}
    collide(o,[],this.R);skillTick(o,dt,this.ctxO);o.update(dt,T,Math.min(1,mv.length()));
    // keep apart
    const sep=p.pos.clone().sub(o.pos).setY(0),sl=sep.length(),mn=p.radius+o.radius*.9;if(sl<mn&&sl>1e-4){sep.normalize().multiplyScalar((mn-sl)/2);p.pos.add(sep);o.pos.sub(sep);}
    this.cam(dt);hpBar(p.hp/p.maxHp,o.hp/o.maxHp);
    $('#hudMain').innerHTML=`<b>${this.wins[0]} - ${this.wins[1]}</b><small>round ${this.round}</small>`;$('#hudSub').innerHTML='';
    if(!this.done&&p.hp<=0&&p.art==='phoenix_ember'&&!this.phoenix){this.phoenix=true;p.hp=Math.round(p.maxHp*Math.min(1,.5*(p.artKd||1)));p.inv=2;burst(p.pos.clone().setYg(p.height*.6),0xff7a2a,50);say('🔥 Phoenix Ember! You rise again!',2000);}
    if(!this.done&&(p.hp<=0||o.hp<=0)){this.done=true;const youWon=o.hp<=0;this.wins[youWon?0:1]++;{const w=youWon?p:o,l=youWon?o:p;if(w.model.userData.happy)w.model.userData.happy(T);if(l.model.userData.hurt)l.model.userData.hurt(T);}say(youWon?'You win the round!':'Round lost!',1600);
      setTimeout(()=>{if(mode!==Battle||state!=='play')return;if(this.wins[0]>=2||this.wins[1]>=2)return this.finish();this.round++;this.startRound();},1800);}},
  cam(dt){const mid=player.pos.clone().lerp(this.opp.pos,.5);const sep=player.pos.distanceTo(this.opp.pos);chaseCam(mid,7+sep*.55,4.5+sep*.25,dt);followShadow(mid);},
  finish(){const won=this.wins[0]>this.wins[1];let fresh=[];E.battleResult(won);if(won){const r=Math.random();if(r<.15)foundChest('rare');else if(r<.55)foundChest('common');}if(won){const n=(load(BEST.battle)||0)+1;store(BEST.battle,n);fresh=E.recordStat('wins',1,true);}
    showResult(won?'Victory! 🏆':'Defeated!',`<div class="big">${this.wins[0]} - ${this.wins[1]}</div><p>vs ${esc(this.oppChar.name)} · ${E.SPECIES[this.oppChar.species].name}</p><p>Battles won: ${load(BEST.battle)||0}</p>`+unlockHtml(fresh));}
};

/* ================= HUD ================= */
function hpBar(a,b){$('#hpMe i').style.width=(Math.max(0,a)*100)+'%';$('#hpOpp').hidden=b==null;if(b!=null)$('#hpOpp i').style.width=(Math.max(0,b)*100)+'%';}

/* ================= flow ================= */
const MODES={runner:Runner,world:Grow,hunt:Hunt,battle:Battle};
// Building the world and preparing its shaders happens behind a loading screen, so the game is smooth once you can move
const nextFrame=()=>new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0)));
const LOAD_LINES={world:'Growing the forest…',runner:'Clearing the trail…',hunt:'Waking up the bugs…',battle:'Building the arena…'};
function unlockHtml(list){return list&&list.length?`<p class="unlockNote">🔓 Unlocked: ${list.map(u=>esc(u.name)).join(', ')}!</p><p style="opacity:.8;font-size:13px">Find them in 🎒 Creatures.</p>`:'';}
async function startMode(key){
  if(!char){openLab('edit');return;}
  if(state==='loading')return;state='loading';
  {const bb=$('#bossBar');if(bb)bb.hidden=true;}
  const ld=$('#loading');if(ld){$('#loadMsg').textContent=LOAD_LINES[key]||'Loading…';ld.hidden=false;}
  $('#menu').hidden=true;$('#result').hidden=true;$('#pause').hidden=true;
  await nextFrame();await nextFrame();
  try{await Promise.race([core.env.natureReady,new Promise(r=>setTimeout(r,8000))]);}catch(e){}
  try{await Promise.race([E.whenChar(char),new Promise(r=>setTimeout(r,12000))]);}catch(e){}
  if(key==='world'){const W=Grow.W;try{await Promise.race([core.env.worldPack(W.flavor||W.key),new Promise(r=>setTimeout(r,12000))]);}catch(e){}}
  // battles: fetch a few opponents' models first (models load on demand now)
  if(key==='battle'){const pool=E.ORDER.filter(s=>!E.SPECIES[s].locked&&s!==char.species).sort(()=>Math.random()-.5).slice(0,3);try{await Promise.race([Promise.all(pool.map(s=>E.whenModel(s))),new Promise(r=>setTimeout(r,8000))]);}catch(e){}}
  try{
    clearFx();camera.far=300;camera.updateProjectionMatrix();player=new Creature(char,{player:true});mode=MODES[key];mode.key=key;mode.found=[];mode.phoenix=false;slowT=0;
    $('#hudSub').classList.remove('warn');hpBar(1,null);if(key!=='world')core.env.setFlavor('forest');core.setGround(null);mode.setup();setSkillButtons(player);
    $('#hpMe .nm').innerHTML=esc(char.name||E.SPECIES[char.species].name)+(player.art?' <img class="artIc" alt="" src="'+E.artIcon(player.art)+'">':'');
    // let the graphics card prepare every material now (in parallel where the phone supports it), then draw once to warm up shadows
    if(renderer.compileAsync){try{await Promise.race([renderer.compileAsync(core.scene,camera),new Promise(r=>setTimeout(r,8000))]);}catch(e){}}
    await nextFrame();renderer.render(core.scene,camera);await nextFrame();
  }finally{if(ld)ld.hidden=true;}
  document.body.classList.add('playing');
  state='play';consume();
}
function showResult(title,html){state='result';$('#resTitle').textContent=title;
  let a=null;try{a=E.afterGame();}catch(e){}
  if(mode&&mode.found&&mode.found.length){html+=`<p class="featherNote" style="color:#7fd8ff">📦 Found: ${mode.found.map(chestName).join(', ')}. Open ${mode.found.length>1?'them':'it'} in 🎒 Creatures!</p>`;mode.found=[];}
  try{const na=E.checkArtifactGoals();if(na.length)html+=na.map(k=>`<p class="featherNote">🎁 New artifact: <b>${E.ARTIFACTS[k].name}</b>!</p>`).join('');}catch(e){}
  if(a){if(a.fresh.length)html+=a.fresh.map(k=>`<p class="featherNote">🪶 Celestial Feather: <b>${E.FEATHERS[k].name}</b></p>`).join('')+`<p style="opacity:.85;font-size:13px">${a.count} of 5 feathers collected</p>`;
    if(a.eggNew)html+='<p class="featherNote">🥚 All 5 feathers! A <b>golden egg</b> appeared in 🎒 Creatures!</p>';
    else if(a.ready)html+='<p class="featherNote">🥚 Your golden egg is ready to hatch! Go to 🎒 Creatures.</p>';
    else if(a.cracked)html+=`<p class="featherNote">🥚 Your golden egg cracked a little more! (${a.games} / ${E.EGG_GAMES})</p>`;
    if(a.fresh.length||a.eggNew)featherPop(a);}
  $('#resBody').innerHTML=html;$('#result').hidden=false;document.body.classList.remove('playing');}
function toMenu(){state='menu';{const hg=$('#huntGoals');if(hg)hg.hidden=true;}{const c=$('#cards');if(c)c.hidden=true;Grow.picking=false;}{const bb=$('#bossBar');if(bb)bb.hidden=true;}if(core.scene){}document.body.classList.remove('playing');$('#result').hidden=true;$('#pause').hidden=true;$('#menu').hidden=false;renderMenu();showcase();}
$('#again').addEventListener('click',()=>startMode(mode.key));
$('#toMenu').addEventListener('click',toMenu);$('#pMenu').addEventListener('click',toMenu);
$('#pauseBtn').addEventListener('click',()=>{if(state==='play'){state='paused';$('#pause').hidden=false;}});
$('#resume').addEventListener('click',()=>{state='play';$('#pause').hidden=true;last=performance.now();});
document.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.mode==='world')openWorlds();else startMode(b.dataset.mode);}));
/* ---------- world picker ---------- */
function openWorlds(){if(!char){openLab('edit');return;}const ov=$('#worlds');const p=E.getProgress();
  ov.querySelector('.wgrid').innerHTML=E.WORLDS.map((w,i)=>{const open=E.worldOpen(i,p),beat=E.worldBeaten(w.key,p),st=E.worldStars(char.species,w.key,p);const soon=w.soon;
    const bossImg=`<img alt="" src="${E.thumbUrl(w.boss)}" class="${beat?'':'sil'}">`;
    return `<button type="button" class="wcard w-${w.key}${open&&!soon?'':' locked'}" data-w="${w.key}"${open&&!soon?'':' aria-disabled="true"'}><span class="wi">${w.icon}</span><b>${w.name}</b><small>${w.desc}</small>
      <span class="wboss">${bossImg}<span>Boss: <b>${beat?w.bossName:'???'}</b></span></span>
      <span class="wstars">${st.map(s=>`<i class="${s?'on':''}">★</i>`).join('')}</span>
      <em>${soon?'Coming soon':open?(beat?'Beaten ✓ · play again':'Play'):'🔒 Beat '+E.WORLDS[i-1].bossName+' to unlock'}</em></button>`;}).join('');
  $('#worldsSub').textContent=`Stars for ${char.name||E.SPECIES[char.species].name}: ${E.WORLDS.reduce((a,w)=>a+E.worldStars(char.species,w.key,p).filter(Boolean).length,0)} / ${E.WORLDS.length*3}`;
  ov.hidden=false;}
document.addEventListener('click',e=>{const tc=e.target.closest('.tcard');if(tc&&mode===Grow){Grow.pickCard(+tc.dataset.card);return;}});
addEventListener('keydown',e=>{if(mode===Grow&&Grow.picking&&/^[123]$/.test(e.key))Grow.pickCard(+e.key-1);});
document.addEventListener('click',e=>{if(e.target.closest('#mainBoss')){if(!char){openLab('edit');return;}const sb=e.target.closest('[data-stage]');if(E.mantisStage()>=3&&!sb)return;Grow.mainStage=sb?+sb.dataset.stage:E.nextMantisStage();Grow.worldKey='throne';startMode('world');return;}});
document.addEventListener('click',e=>{const c=e.target.closest('.wcard');if(c){if(c.classList.contains('locked')){c.classList.remove('shake');void c.offsetWidth;c.classList.add('shake');return;}$('#worlds').hidden=true;Grow.worldKey=c.dataset.w;startMode('world');return;}
  if(e.target.closest('#worldsClose')||e.target.id==='worlds')$('#worlds').hidden=true;});
addEventListener('visibilitychange',()=>{if(document.hidden&&state==='play'){state='paused';$('#pause').hidden=false;}});

function renderMenu(){
  const list=savedCreatures();char=char||activeCreature()||list[0]||null;
  if(!char){$('#menuCreature').innerHTML='<p class="none">You need a creature first!</p><button type="button" class="labBtn" data-lab="edit">🎨 Design your creature →</button>';document.querySelectorAll('[data-mode]').forEach(b=>b.disabled=true);return;}
  document.querySelectorAll('[data-mode]').forEach(b=>b.disabled=false);
  const st=E.computeStats(char);
  const S=E.SPECIES[char.species];const idx=Math.max(0,list.findIndex(x=>x.id===char.id));
  $('#menuCreature').innerHTML=`<div class="ptop"><span class="cname">${esc(char.name||S.name)}</span>${S.legendary?'<span class="badge leg">★ Legendary</span>':''}${list.length>1?`<span class="badge">${idx+1} / ${list.length}</span>`:''}</div>
   <div class="csp">${char.name?esc(S.name):S.blurb}</div>
   <div class="cskills">${char.skills.map(k=>'<span>'+E.SKILLS[k].icon+' '+E.SKILLS[k].name+'</span>').join('')||'<span>No skills yet</span>'}</div>
   <div class="cstats">${E.STATS.map(k=>`<div><small>${k}</small><div class="bar"><i style="width:${st[k]*10}%"></i></div></div>`).join('')}</div>
   <div class="pbtns"><button type="button" class="labBtn" data-lab="mine">🎒 Creatures</button><button type="button" class="labBtn alt" data-lab="edit">🎨 Edit</button></div>`;
  $('#showPrev').disabled=$('#showNext').disabled=list.length<2;
  const b=k=>load(BEST[k]);
  {const mb=$('#mainBoss');if(mb){mb.hidden=!E.allWorldsBeaten();const done=E.mantisStage(),nx=E.nextMantisStage();const S=E.MAIN_STAGES;
    mb.className='mainBoss st'+(done>=3?'all':nx);
    mb.innerHTML=done>=3?`<span class="mbI">🏆</span><span><b>MAIN BOSS</b><small>You beat all three stages! Pick one to replay:</small><span class="mbStages">${S.map(x=>`<span class="mbS s${x.stage}" data-stage="${x.stage}">${x.stage}. ${x.bossName}</span>`).join('')}</span></span>`
      :`<span class="mbI">${nx===3?'😡':'👑'}</span><span><b>MAIN BOSS${nx>1?' · STAGE '+nx:''}</b><small>${nx===1?'The Mantis King is waiting on his throne. All five worlds beaten. Are you ready?':nx===2?'The Orchid Mantis King is back, stronger and faster. Win to upgrade your crown!':'The ANGRY Mantis King is furious. Beat him to make him yours!'}</small></span>`;}}
  $('#best-runner').textContent=b('runner')?'Best: '+b('runner'):'';$('#best-world').textContent=b('world')?'Biggest: '+b('world'):'';
  {const hl=load(BEST.huntLevel)||0;$('#best-hunt').textContent=hl?'Best: Level '+hl:b('hunt')?'Best: '+b('hunt'):'';}$('#best-battle').textContent=b('battle')?'Wins: '+b('battle'):'';
}
function esc(s){return String(s).replace(/[&<>"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]));}
let show=null;
function showcase(){core.env.setFlavor('forest');newScene('forest');sc().add(ground(30,8));{const g=core.env.makeGrass(sc(),{count:1400,radius:9,keep:(x,z)=>Math.hypot(x,z)>1.6});sc().userData.grass=g;sc().userData.grassAt=()=>V(0,0,-1);}addLife({butterflies:6,birds:3,motes:30},()=>[V(0,0,-1),1]);for(let i=0;i<8;i++){const f=i%2?fern(rand(1,1.6)):rock(rand(.5,1));const a=i/8*6.28;f.position.set(Math.cos(a)*5,0,Math.sin(a)*5-2);sc().add(f);}
  for(let i=0;i<7;i++){const a=i/7*6.28+.3,t=tree(rand(6,10));t.position.set(Math.cos(a)*14,0,Math.sin(a)*14-6);sc().add(t);}for(let i=0;i<6;i++){const a=rand(0,6.28),b=i%2?bush(rand(.8,1.3)):flowers(1);b.position.set(rand(-7,7),0,-rand(5,9));sc().add(b);}
  core.setGround((x,z)=>Math.hypot(x,z)<1.3?POD_H+.05:0);sc().add(podium());placeShow();
  const narrow=innerWidth/innerHeight<1;camera.position.set(0,narrow?2.6:2.2,narrow?7.4:6.1);camera.lookAt(0,narrow?.9:.85,0);}
/* the stone stage the chosen creature stands on */
const POD_H=.32;let podRing=null;
function podium(){const g=new THREE.Group();
  const stone=new THREE.MeshStandardMaterial({color:0x7d847a,roughness:.92,flatShading:true});const top=new THREE.MeshStandardMaterial({color:0x9aa394,roughness:.85,flatShading:true});
  const base=new THREE.Mesh(new THREE.CylinderGeometry(1.32,1.5,POD_H,9),stone);base.position.y=POD_H/2;base.castShadow=base.receiveShadow=true;g.add(base);
  const cap=new THREE.Mesh(new THREE.CylinderGeometry(1.2,1.28,.06,9),top);cap.position.y=POD_H+.02;cap.receiveShadow=true;g.add(cap);
  const rim=new THREE.Mesh(new THREE.TorusGeometry(1.26,.035,8,48),new THREE.MeshStandardMaterial({color:0xffc83a,metalness:.6,roughness:.3,emissive:0x6a4a10,emissiveIntensity:.6}));rim.rotation.x=Math.PI/2;rim.position.y=POD_H+.05;g.add(rim);
  for(let i=0;i<9;i++){const a=i/9*6.28+.35,gem=new THREE.Mesh(new THREE.OctahedronGeometry(.07),new THREE.MeshStandardMaterial({color:0x7ad8ff,emissive:0x2a8ab0,emissiveIntensity:1.2,roughness:.2}));gem.position.set(Math.cos(a)*1.42,POD_H*.5,Math.sin(a)*1.42);g.add(gem);}
  podRing=new THREE.Mesh(new THREE.RingGeometry(1.55,1.85,64),new THREE.MeshBasicMaterial({color:0xffd86a,transparent:true,opacity:.35,depthWrite:false,blending:THREE.AdditiveBlending}));podRing.rotation.x=-Math.PI/2;podRing.position.y=.03;g.add(podRing);
  return g;}
function placeShow(){if(show){sc().remove(show.root);show=null;}if(!char)return;
  {const want=char,f=E.MODEL_FILES&&E.MODEL_FILES[char.species];const alt=f&&f.alt&&f.alt[char.skin];if(!E.hasModel(char.species)||(alt&&!E.hasModel(alt))){E.whenChar(char).then(()=>{if(char===want&&state==='menu')placeShow();});return;}}show=new Creature(char,{});show.pos.set(0,POD_H+.05,0);show.root.position.copy(show.pos);show.setFacingNow(1,.55);show.spin=-.5;sc().add(show.root);}
function stepShow(dir){const list=savedCreatures();if(list.length<2)return;const i=list.findIndex(x=>x.id===char.id);char=list[(i+dir+list.length)%list.length];store(E.ACTIVE_KEY,char);renderMenu();placeShow();if(show&&show.model.userData.happy)show.model.userData.happy(T);}
$('#showPrev').addEventListener('click',()=>stepShow(-1));$('#showNext').addEventListener('click',()=>stepShow(1));
addEventListener('keydown',e=>{if(state!=='menu'||$('#menu').hidden)return;if(e.key==='ArrowLeft'&&e.shiftKey)stepShow(-1);if(e.key==='ArrowRight'&&e.shiftKey)stepShow(1);});
{let drag=null,moved=0;const cv=$('#game');
  cv.addEventListener('pointerdown',e=>{if(state!=='menu')return;drag=e.clientX;moved=0;});
  addEventListener('pointermove',e=>{if(drag==null||!show)return;const dx=e.clientX-drag;drag=e.clientX;moved+=Math.abs(dx);show.spin=dx*.012;show.root.rotation.y+=dx*.012;show.dragT=1.5;});
  addEventListener('pointerup',()=>{if(drag!=null&&moved<6&&show&&state==='menu'){const u=show.model.userData;(Math.random()<.5&&u.happy?u.happy:u.react||u.happy)(T);}drag=null;});}
/* in the menu the 3D scene is shifted so the creature stands in the right half */
let viewOn=false;function menuView(){const W=innerWidth,H=innerHeight,want=state==='menu'&&!$('#menu').hidden;
  if(want){const wide=W>=760&&W>H;const left=Math.min(560,W*.5)+36,cx=wide?(left+W)/2:W/2;camera.setViewOffset(W,H,-(cx-W/2),wide?H*.1:H*.14,W,H);viewOn=true;}else if(viewOn){camera.clearViewOffset();viewOn=false;}}

/* ================= loop ================= */
function frame(now){const dt=Math.min(.05,(now-last)/1000);last=now;if(state==='lab'){requestAnimationFrame(frame);return;}T+=dt;
  if(state==='play'){if(input.pause){state='paused';$('#pause').hidden=false;}else{slowT=Math.max(0,slowT-dt);mode.update(dt);updateFx(dt);perfTick(dt);updateSkillButtons(player);}consume();input.tap=false;}
  else if(state==='menu'&&show){show.dragT=Math.max(0,(show.dragT||0)-dt);if(!show.dragT){show.spin+=(-.35-show.spin)*Math.min(1,dt*1.5);show.root.rotation.y+=show.spin*dt;}show.update(dt,T,0);if(podRing){podRing.material.opacity=.25+.15*Math.sin(T*2);podRing.scale.setScalar(1+.03*Math.sin(T*2));}}
  else if(state==='result'||state==='paused'){consume();}
  menuView();
  core.env.envTick(T,camera,core.scene);{const ud=core.scene.userData;if(ud.life&&ud.lifeAt){const [c,sz]=ud.lifeAt();ud.life.update(T,c,sz);}
    if(state==='play'&&player){const pp=player.pos;if(ud.lastP){const mv=Math.hypot(pp.x-ud.lastP.x,pp.z-ud.lastP.z);ud.dustT=(ud.dustT||0)-dt;if(player.onGround&&mv>dt*1.5*player.root.scale.x&&ud.dustT<=0){ud.dustT=.14;const s=player.root.scale.x*player.scale*1.4;(ud.puffs||(ud.puffs=[])).push(core.env.dustPuff(core.scene,pp.clone().addScaledVector(player.facing,-player.radius*.6),Math.max(.25,s*.25)));}}ud.lastP=pp.clone();}
    if(ud.puffs)ud.puffs=ud.puffs.filter(p=>!p.userData.tick(dt));}if(core.scene.userData.grass&&core.scene.userData.grassAt){const g=core.scene.userData.grassAt();core.scene.userData.grass.update(g.x,g.z);}
  if(state!=='loading')renderer.render(core.scene,camera);requestAnimationFrame(frame);}
addEventListener('creaturemodel',e=>{if(state==='menu'&&char&&char.species===e.detail)showcase();});
function featherPop(a){const el=document.createElement('div');el.className='featherPop';
  const k=a.fresh[a.fresh.length-1];el.innerHTML='<canvas class="popArt"></canvas>'+'<div class="fpTxt"><b>'+(a.eggNew?'The Golden Egg!':'Celestial Feather!')+'</b><span>'+(a.eggNew?'Something legendary is inside…':(E.FEATHERS[k].name+' · '+a.count+' of 5'))+'</span><small>Tap to continue</small></div>';
  document.body.appendChild(el);el.addEventListener('click',()=>el.remove());setTimeout(()=>el.classList.add('out'),5200);setTimeout(()=>el.remove(),5800);
  import('./trophy.js?v=2').then(T=>{const v=T.viewTrophy(el.querySelector('canvas'),a.eggNew?'egg':k,{clip:a.eggNew?'idle':'collect',once:!a.eggNew,spin:.9,fill:1.15});v.ready.then(()=>{if(!a.eggNew)setTimeout(()=>v.play('idle'),800);});}).catch(()=>{});}
/* ================= creatures screen (the Lab, inside the game) ================= */
function openLab(tab){
  if(state!=='menu'&&state!=='result')return;
  state='lab';$('#result').hidden=true;$('#menu').hidden=true;
  const w=$('#labWrap'),f=$('#labFrame');
  if(!f.getAttribute('src'))f.setAttribute('src',(location.pathname.startsWith('/games/')?'/games/creature-lab':'creature-lab.html')+'?embed=1'+(tab?'&tab='+tab:''));
  else try{f.contentWindow.postMessage({type:'labOpen',tab},location.origin);}catch(e){}
  w.hidden=false;requestAnimationFrame(()=>requestAnimationFrame(()=>w.classList.add('on')));
}
function closeLab(){const w=$('#labWrap');w.classList.remove('on');setTimeout(()=>{if(state!=='lab')w.hidden=true;},300);
  state='menu';char=null;$('#menu').hidden=false;last=performance.now();renderMenu();showcase();}
addEventListener('message',e=>{if(e.origin!==location.origin||!e.data)return;if(e.data.type==='labClose'&&state==='lab')closeLab();});
document.addEventListener('click',e=>{const b=e.target.closest('[data-lab]');if(b){e.preventDefault();openLab(b.dataset.lab);}});
renderMenu();showcase();requestAnimationFrame(frame);
core.env.natureReady.then(ok=>{if(ok&&state==='menu')showcase();});
if(!E.hasStarter()||!char)setTimeout(()=>openLab('edit'),400);
window.__game={core,renderer,startMode,openLab,Grow,get player(){return player;},get mode(){return mode;},input};
