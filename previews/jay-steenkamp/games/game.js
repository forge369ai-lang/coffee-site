import {THREE,E,V,rand,clamp,$,load,store,savedCreatures,activeCreature,randomCreature,renderer,camera,newScene,followShadow,
  ground,rock,log,fern,mushroom,cricket,fly,beetle,bird,input,readMove,consume,Creature,SKILL_FX,makeShield,
  addFx,updateFx,clearFx,ring,burst,flame,projectile,sparkle,setSkillButtons,updateSkillButtons,say} from './game-core.js?v=8';
import * as core from './game-core.js?v=8';
const sc=()=>core.scene;

/* ================= state ================= */
let char=null,player=null,mode=null,state='menu',T=0,last=performance.now(),slowT=0;
const BEST={runner:'jsgames.best.runner',world:'jsgames.best.world',hunt:'jsgames.best.hunt',battle:'jsgames.best.battle'};

/* ================= skills (shared) ================= */
function useSkill(c,i,ctx){
  const k=c.skills[i];if(!k||c.cd[i]>0||c.stun>0)return false;const fx=SKILL_FX[k];c.cd[i]=fx.cd;if(fx.dur)c.fx[k]=fx.dur;
  const P=c.pos,F=c.facing,mul=c.dmgMul,mouth=P.clone().addScaledVector(F,c.radius+.3).setY(c.height*.5);
  const tg=()=>ctx.targets?ctx.targets(c):[];
  switch(k){
    case 'superjump':c.vel.y=c.jumpV*1.75;c.onGround=false;c.slam=true;ring(P,0xb8f24c,2.4);break;
    case 'tongue':{if(ctx.pull)ctx.pull(c,7.5);let best=null,bd=7.5;for(const t of tg()){if(!t.alive)continue;const d=t.pos.distanceTo(P);if(d<bd){bd=d;best=t;}}
      if(best&&ctx.battle){best.pos.lerp(P.clone().addScaledVector(F,c.radius+best.radius+.2),.85);best.hit(6*mul,c,'tongue');}c.model.userData.flick(T);break;}
    case 'venom':projectile(mouth,F,0x8cff4a,16,.24,(t,p)=>{t.hit(15*mul,c,'venom');burst(p,0x8cff4a,16);},tg);if(ctx.blast)ctx.blast(c,9,'venom');break;
    case 'web':projectile(mouth,F,0xf4f4f4,15,.28,(t,p)=>{t.hit(6*mul,c,'web');t.stunFor&&t.stunFor(1.8);burst(p,0xffffff,16);},tg);if(ctx.blast)ctx.blast(c,9,'web');break;
    case 'tailwhip':ring(P,new THREE.Color(c.char.colors.accent).getHex(),2.8);for(const t of tg()){if(t.alive&&t.pos.distanceTo(P)<2.6+t.radius){t.hit(12*mul,c,'whip');t.knock&&t.knock(t.pos.clone().sub(P).setY(0).normalize(),6);}}if(ctx.blast)ctx.blast(c,3.2,'whip',true);break;
    case 'fire':flame(c);break;
    case 'dash':c._dashHit=new Set();break;
    case 'glide':c.vel.y=Math.max(c.vel.y,5);c.onGround=false;break;
    case 'nightvision':slowT=fx.dur;document.body.classList.add('nv');setTimeout(()=>document.body.classList.remove('nv'),fx.dur*1000);break;
    case 'megabite':c.model.userData.react(T);for(const t of tg()){if(!t.alive)continue;const d=t.pos.clone().sub(P);if(d.length()<2.2+t.radius&&d.setY(0).normalize().dot(F)>.3){t.hit(26*mul,c,'bite');burst(t.pos.clone().setY(.6),0xffffff,20);}}if(ctx.blast)ctx.blast(c,3.4,'bite');break;
  }
  if(c.isPlayer)say(E.SKILLS[k].icon+' '+E.SKILLS[k].name+'!',900);
  return true;
}
function skillTick(c,dt,ctx){
  const tg=()=>ctx.targets?ctx.targets(c):[];
  if(c.has('fire')){for(const t of tg()){if(!t.alive)continue;const d=t.pos.clone().sub(c.pos);if(d.length()<4+t.radius&&d.setY(0).normalize().dot(c.facing)>.55)t.hit(24*c.dmgMul*dt,c,'fire',true);}if(ctx.blast)ctx.blast(c,5,'fire');}
  if(c.has('dash')&&c._dashHit){for(const t of tg()){if(t.alive&&!c._dashHit.has(t)&&t.pos.distanceTo(c.pos)<c.radius+t.radius+.2){c._dashHit.add(t);t.hit(10*c.dmgMul,c,'dash');t.knock&&t.knock(c.facing.clone(),7);}}}
}
function landSlam(c,ctx){c.onLand=()=>{if(!c.slam)return;c.slam=false;ring(c.pos,0xb8f24c,3);const tg=ctx.targets?ctx.targets(c):[];for(const t of tg){if(t.alive&&t.pos.distanceTo(c.pos)<2.2+t.radius)t.hit(12*c.dmgMul,c,'slam');}};}
function bite(c,ctx){if(c.biteCd>0||c.stun>0)return;c.biteCd=.45;c.model.userData.flick(T);
  for(const t of (ctx.targets?ctx.targets(c):[])){if(!t.alive)continue;const d=t.pos.clone().sub(c.pos);if(d.length()<c.radius+t.radius+.9&&d.setY(0).normalize().dot(c.facing)>.2){t.hit(9*c.dmgMul,c,'bite');burst(t.pos.clone().setY(.5),0xffffff,10);}}}

/* ================= camera helpers ================= */
const camT=V(0,0,0);
function chaseCam(target,dist,h,dt){const yaw=input.camYaw;const want=V(target.x+Math.sin(yaw)*dist,target.y+h,target.z+Math.cos(yaw)*dist);
  camera.position.lerp(want,1-Math.pow(.001,dt));camT.lerp(V(target.x,target.y+.8,target.z),1-Math.pow(.0005,dt));camera.lookAt(camT);}
function moveVec(){const m=readMove(),yaw=input.camYaw;const fx=-Math.sin(yaw),fz=-Math.cos(yaw),rx=Math.cos(yaw),rz=-Math.sin(yaw);return V(rx*m.x+fx*m.z,0,rz*m.x+fz*m.z);}
function standardMove(c,dt,ctx,obstacles,bound){
  let mv=c.stun>0?V(0,0,0):moveVec();const spd=c.speed*(c.has('dash')?2.6:1)*(c.has('climb')?1.15:1);
  if(c.has('dash')&&mv.lengthSq()<.01)mv=c.facing.clone();
  if(mv.lengthSq()>.0001){c.pos.addScaledVector(mv,spd*dt*Math.min(1,mv.length()*1.2));c.face(mv.x,mv.z);}
  if(c.knockV){c.pos.addScaledVector(c.knockV,dt);c.knockV.multiplyScalar(Math.pow(.02,dt));if(c.knockV.length()<.1)c.knockV=null;}
  collide(c,obstacles,bound);
  if(input.jump&&c.stun<=0)c.jump();if(input.bite)bite(c,ctx);for(let i=0;i<3;i++)if(input.skill[i])useSkill(c,i,ctx);
  return mv.length();
}
function collide(c,obstacles,bound){for(const o of obstacles||[]){const d=V(c.pos.x-o.x,0,c.pos.z-o.z),l=d.length(),r=o.r+c.radius*.7;if(l<r&&l>1e-4&&c.pos.y<(o.h||9)){c.pos.addScaledVector(d.normalize(),r-l);}}
  if(bound){const l=Math.hypot(c.pos.x,c.pos.z);if(l>bound){c.pos.x*=bound/l;c.pos.z*=bound/l;}}}

/* ================= MODE: endless runner ================= */
const Runner={name:'Endless Runner',
  setup(){newScene(0x1f3a28);this.lanes=[-1.7,0,1.7];this.lane=1;this.z=0;this.speed=9;this.dist=0;this.bugs=0;this.hearts=3+(player.stats.defense>=7?1:0);this.items=[];this.tiles=[];this.nextZ=-18;this.decoZ=0;
    sc().add(player.root);player.pos.set(0,0,0);player.setFacingNow(0,-1);
    for(let i=0;i<6;i++)this.addTile(-i*40);
    this.ctx={targets:()=>[],blast:(c,range,kind,around)=>{for(const it of this.items){if(!it.alive||it.kind==='bug')continue;const dz=c.pos.z-it.z;if(dz>-.5&&dz<range&&(around||Math.abs(it.x-c.pos.x)<1.2)){it.alive=false;burst(it.obj.position.clone().setY(.6),kind==='fire'?0xff8a2a:0xdddddd,22);sc().remove(it.obj);}}},
      pull:(c,r)=>{for(const it of this.items)if(it.alive&&it.kind==='bug'&&Math.abs(it.z-c.pos.z)<r+4)it.magnet=true;}};
    landSlam(player,this.ctx);input.allowCamDrag=false;document.body.dataset.mode='runner';
    camera.position.set(0,3.4,7);this.updHud();},
  addTile(z){const g=new THREE.Mesh(new THREE.PlaneGeometry(7.5,40),new THREE.MeshStandardMaterial({map:core.soil(6),roughness:.95}));g.rotation.x=-Math.PI/2;g.position.set(0,0,z-20);g.receiveShadow=true;sc().add(g);
    const side=new THREE.Mesh(new THREE.PlaneGeometry(60,40),new THREE.MeshStandardMaterial({color:0x2c4a2a,roughness:1}));side.rotation.x=-Math.PI/2;side.position.set(0,-.02,z-20);side.receiveShadow=true;sc().add(side);
    const deco=[];for(let i=0;i<7;i++){const f=Math.random()<.5?fern(rand(.9,1.6)):(Math.random()<.5?mushroom(rand(.7,1.4)):rock(rand(.4,.9)));f.position.set((Math.random()<.5?-1:1)*rand(4.6,10),0,z-rand(0,40));sc().add(f);deco.push(f);}
    this.tiles.push({z,objs:[g,side,...deco]});},
  spawn(){const z=this.nextZ;const r=Math.random();
    if(r<.38){const lane=Math.floor(Math.random()*3);const o=rock(rand(.65,.8));o.position.set(this.lanes[lane],.3,z);sc().add(o);this.items.push({kind:'rock',x:this.lanes[lane],z,h:1.0,obj:o,alive:true});
      if(Math.random()<.4){const l2=(lane+1+Math.floor(Math.random()*2))%3;const o2=rock(rand(.65,.8));o2.position.set(this.lanes[l2],.3,z);sc().add(o2);this.items.push({kind:'rock',x:this.lanes[l2],z,h:1.0,obj:o2,alive:true});}}
    else if(r<.62){const o=log(6.2);o.position.set(0,.32,z);sc().add(o);this.items.push({kind:'log',x:0,z,h:.62,wide:true,obj:o,alive:true});}
    const lane=Math.floor(Math.random()*3),n=4+Math.floor(Math.random()*4);
    for(let i=0;i<n;i++){const b=cricket(Math.random()<.15);const bz=z-3-i*1.4;b.position.set(this.lanes[lane],.7,bz);sc().add(b);this.items.push({kind:'bug',gold:!!b.children.find(o=>o.isPointLight),x:this.lanes[lane],z:bz,obj:b,alive:true});}
    this.nextZ-=rand(10,16)*Math.min(1.4,this.speed/9);},
  update(dt){
    const p=player;this.speed=Math.min(24,this.speed+dt*.22);const sp=this.speed*(p.has('dash')?1.6:1);
    p.pos.z-=sp*dt;this.dist+=sp*dt;
    if(input.left||input.swipe==='left')this.lane=Math.max(0,this.lane-1);
    if(input.right||input.swipe==='right')this.lane=Math.min(2,this.lane+1);
    const m=readMove();if(Math.abs(m.x)>.6&&!this._held){this.lane=clamp(this.lane+(m.x>0?1:-1),0,2);this._held=true;}if(Math.abs(m.x)<.3)this._held=false;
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
      if(it.kind==='bug'){it.obj.rotation.y+=dt*3;it.obj.position.y=.7+Math.sin(T*6+it.z)*.12;
        if(it.magnet){it.obj.position.lerp(p.pos.clone().setY(.7),Math.min(1,dt*8));it.x=it.obj.position.x;it.z=it.obj.position.z;}
        if(Math.abs(it.z-p.pos.z)<.9&&Math.abs(it.x-p.pos.x)<.95&&p.pos.y<1.6){it.alive=false;sc().remove(it.obj);this.bugs+=it.gold?5:1;burst(it.obj.position,it.gold?0xffc83a:0xb8f24c,10);}continue;}
      if(Math.abs(it.z-p.pos.z)<.75&&(it.wide||Math.abs(it.x-p.pos.x)<1.0)&&p.pos.y<it.h){
        if(immune||p.has('glide')){continue;}
        it.alive=false;burst(it.obj.position.clone().setY(.6),0xdddddd,18);sc().remove(it.obj);this.hearts--;p.inv=1.3;say('Ouch!',700);
        if(this.hearts<=0){this.over();return;}}}
    for(const it of this.items)if(it.alive&&it.z>p.pos.z+8){it.alive=false;sc().remove(it.obj);}
    this.items=this.items.filter(it=>it.alive);
    // camera
    const want=V(p.pos.x*.55,3.4,p.pos.z+6.8);camera.position.lerp(want,1-Math.pow(.002,dt));camera.lookAt(p.pos.x*.6,.9,p.pos.z-5);
    followShadow(p.pos);this.updHud();},
  score(){return Math.floor(this.dist/2)+this.bugs*10;},
  updHud(){$('#hudMain').innerHTML='<b>'+this.score()+'</b><small>score</small>';$('#hudSub').innerHTML='❤'.repeat(Math.max(0,this.hearts))+'<span class="dim">'+'❤'.repeat(Math.max(0,(3+(player.stats.defense>=7?1:0))-this.hearts))+'</span>  ·  🐛 '+this.bugs;},
  over(){const s=this.score(),b=load(BEST.runner)||0,nb=s>b;if(nb)store(BEST.runner,s);
    showResult(nb?'New high score!':'Game over',`<div class="big">${s}</div><p>Distance ${Math.floor(this.dist)} m · ${this.bugs} bugs</p><p>Best: ${Math.max(s,b)}</p>`);}
};

/* ================= MODE: world adventure ================= */
function makeEnemy(obj,hp,radius){const e={obj,pos:obj.position,hp,maxHp:hp,radius,alive:true,stun:0,knockV:null,
  hit(d,from,kind,cont){if(!this.alive)return;this.hp-=d;if(!cont)this.flash=.15;if(this.hp<=0){this.alive=false;burst(this.pos.clone().setY(.5),0xb8f24c,24);sc().remove(this.obj);if(this.onDie)this.onDie();}},
  stunFor(t){this.stun=Math.max(this.stun,t);},knock(dir,f){this.knockV=dir.clone().setY(0).normalize().multiplyScalar(f);}};return e;}
const World={name:'World Adventure',
  setup(){newScene(0x1b3324);const R=this.R=27;sc().add(ground(R+12,10));this.obs=[];this.crickets=[];this.enemies=[];this.time=0;this.found=0;this.portal=null;
    // border
    for(let i=0;i<46;i++){const a=i/46*Math.PI*2,r=R+rand(.5,2.5);const o=Math.random()<.6?rock(rand(1.2,2.2)):fern(rand(1.6,2.6));o.position.set(Math.cos(a)*r,0,Math.sin(a)*r);sc().add(o);}
    const free=(r)=>{for(let k=0;k<50;k++){const a=Math.random()*Math.PI*2,d=Math.sqrt(Math.random())*(R-3);const x=Math.cos(a)*d,z=Math.sin(a)*d;if(Math.hypot(x,z)<4)continue;if(this.obs.every(o=>Math.hypot(o.x-x,o.z-z)>o.r+r+1))return[x,z];}return[rand(-10,10),rand(-10,10)];};
    for(let i=0;i<14;i++){const s=rand(.8,1.8),[x,z]=free(s);const o=rock(s);o.position.set(x,s*.2,z);sc().add(o);this.obs.push({x,z,r:s*.95,h:s*1.1});}
    for(let i=0;i<8;i++){const s=rand(1.2,2.2),[x,z]=free(s*.4);const o=mushroom(s);o.position.set(x,0,z);sc().add(o);this.obs.push({x,z,r:s*.25,h:s*1.4});}
    for(let i=0;i<5;i++){const [x,z]=free(1.5);const o=log(rand(3,5));o.position.set(x,.32,z);o.rotation.y=Math.random()*3;sc().add(o);}
    for(let i=0;i<26;i++){const [x,z]=free(.5);const f=fern(rand(.8,1.5));f.position.set(x,0,z);sc().add(f);}
    for(let i=0;i<8;i++){const [x,z]=free(.6);const c=cricket(true);c.position.set(x,.9,z);sc().add(c);this.crickets.push({obj:c,alive:true,base:Math.random()*6});}
    for(let i=0;i<5;i++)this.spawnBeetle(free);
    this.free=free;sc().add(player.root);player.pos.set(0,0,0);player.setFacingNow(0,-1);input.camYaw=0;camera.position.set(0,4,7);
    // arrow to nearest cricket
    const ar=new THREE.Mesh(new THREE.ConeGeometry(.22,.6,3),new THREE.MeshBasicMaterial({color:0xffc83a,transparent:true,opacity:.85}));ar.rotation.x=Math.PI/2;this.arrow=new THREE.Group();this.arrow.add(ar);sc().add(this.arrow);
    this.ctx={targets:()=>this.enemies.filter(e=>e.alive),pull:(c,r)=>{for(const k of this.crickets)if(k.alive&&k.obj.position.distanceTo(c.pos)<r+3)k.magnet=true;}};
    landSlam(player,this.ctx);makeShield(player);input.allowCamDrag=true;document.body.dataset.mode='world';say('Find the 8 golden crickets!',2200);},
  spawnBeetle(free){const [x,z]=free(1);const b=beetle([0x2a3550,0x4a2a50,0x2a503a,0x5a3a1a][Math.floor(Math.random()*4)]);b.position.set(x,0,z);sc().add(b);
    const e=makeEnemy(b,55,.75);e.wander=Math.random()*6;e.atk=0;e.onDie=()=>{setTimeout(()=>{if(mode===World&&state!=='menu')this.spawnBeetle(this.free);},12000);};this.enemies.push(e);},
  update(dt){const p=player;this.time+=dt;
    const moving=standardMove(p,dt,this.ctx,this.obs,this.R);skillTick(p,dt,this.ctx);p.update(dt,T,Math.min(1,moving*1.2));
    const es=slowT>0?.4:1;
    for(const e of this.enemies){if(!e.alive)continue;e.stun=Math.max(0,e.stun-dt);e.atk=Math.max(0,e.atk-dt);const legs=e.obj.getObjectByName('legs');
      const d=p.pos.clone().sub(e.pos).setY(0),dist=d.length();let v=V(0,0,0);
      const sees=dist<(8.5*p.detect)&&!p.has('camo');
      if(e.stun<=0){if(sees){v=d.normalize().multiplyScalar(3.1*es);}else{e.wander+=dt*.6;v=V(Math.cos(e.wander),0,Math.sin(e.wander*1.3)).multiplyScalar(1.2*es);}}
      if(e.knockV){v.add(e.knockV);e.knockV.multiplyScalar(Math.pow(.02,dt));if(e.knockV.length()<.1)e.knockV=null;}
      e.pos.addScaledVector(v,dt);if(v.lengthSq()>.01)e.obj.rotation.y=Math.atan2(-v.z,v.x);collide({pos:e.pos,radius:e.radius},this.obs,this.R);
      if(legs)legs.position.y=Math.abs(Math.sin(T*12))*.03;e.obj.scale.setScalar(e.flash>0?1.15:1);e.flash=Math.max(0,(e.flash||0)-dt);
      if(dist<e.radius+p.radius&&e.atk<=0&&e.stun<=0&&p.pos.y<.8){e.atk=1;const dmg=p.damage(10);if(dmg){p.knockV=d.clone().normalize().multiplyScalar(-5);say('-'+dmg,600);}}}
    for(const k of this.crickets){if(!k.alive)continue;k.obj.position.y=.9+Math.sin(T*3+k.base)*.2;k.obj.rotation.y+=dt*1.5;if(k.magnet)k.obj.position.lerp(p.pos.clone().setY(.9),Math.min(1,dt*6));
      if(k.obj.position.distanceTo(p.pos.clone().setY(.9))<p.radius+.6){k.alive=false;sc().remove(k.obj);this.found++;burst(k.obj.position,0xffc83a,24);say(this.found<8?`Golden cricket ${this.found}/8`:'All 8! Find the portal!',1500);if(this.found>=8)this.openPortal();}}
    // arrow
    const tgt=this.portal?this.portal.position:(this.crickets.filter(k=>k.alive).sort((a,b)=>a.obj.position.distanceTo(p.pos)-b.obj.position.distanceTo(p.pos))[0]||{obj:{position:p.pos}}).obj.position;
    const dir=tgt.clone().sub(p.pos).setY(0);this.arrow.visible=dir.length()>2.5;this.arrow.position.copy(p.pos).addScaledVector(dir.normalize(),p.radius+1).setY(.15);this.arrow.rotation.y=Math.atan2(dir.x,dir.z);
    if(this.portal){this.portal.rotation.y+=dt*2;this.portal.children[0].material.opacity=.6+Math.sin(T*5)*.2;if(this.portal.position.distanceTo(p.pos.clone().setY(0))<1.6)return this.win();}
    if(p.hp<=0)return this.lose();
    chaseCam(p.pos,7.5,4.2,dt);followShadow(p.pos);
    $('#hudMain').innerHTML=`<b>${this.found}/8</b><small>crickets</small>`;$('#hudSub').innerHTML=`⏱ ${fmt(this.time)}`;hpBar(p.hp/p.maxHp,null);},
  openPortal(){const g=new THREE.Group();const r=new THREE.Mesh(new THREE.TorusGeometry(1.4,.18,16,48),new THREE.MeshBasicMaterial({color:0xb8f24c,transparent:true,opacity:.8}));
    const disc=new THREE.Mesh(new THREE.CircleGeometry(1.3,40),new THREE.MeshBasicMaterial({color:0x7fffb0,transparent:true,opacity:.35,side:THREE.DoubleSide}));g.add(r,disc);
    const l=new THREE.PointLight(0xb8f24c,4,10,1.5);g.add(l);g.position.set(0,1.5,0);sc().add(g);this.portal=g;},
  win(){const t=this.time,b=load(BEST.world),nb=!b||t<b;if(nb)store(BEST.world,t);showResult(nb?'New best time!':'You made it!',`<div class="big">${fmt(t)}</div><p>All 8 golden crickets found</p><p>Best time: ${fmt(nb?t:b)}</p>`);},
  lose(){showResult('The beetles got you!','<p>Try again, use your skills on the beetles!</p>');}
};
function fmt(t){const m=Math.floor(t/60),s=Math.floor(t%60);return m+':'+String(s).padStart(2,'0');}

/* ================= MODE: bug hunt ================= */
const Hunt={name:'Bug Hunt',
  setup(){newScene(0x223a26);this.R=13;sc().add(ground(this.R+10,7));this.obs=[];this.bugs=[];this.birds=[];this.score=0;this.time=60;this.nextBird=5;
    for(let i=0;i<30;i++){const a=i/30*Math.PI*2,r=this.R+rand(.6,2);const o=Math.random()<.55?rock(rand(1,1.8)):fern(rand(1.4,2.2));o.position.set(Math.cos(a)*r,0,Math.sin(a)*r);sc().add(o);}
    for(let i=0;i<5;i++){const a=Math.random()*6.28,d=rand(4,this.R-2),s=rand(.6,1.1);const o=rock(s);o.position.set(Math.cos(a)*d,s*.2,Math.sin(a)*d);sc().add(o);this.obs.push({x:o.position.x,z:o.position.z,r:s*.95,h:s});}
    for(let i=0;i<10;i++){const f=fern(rand(.8,1.4));const a=Math.random()*6.28,d=rand(3,this.R-1);f.position.set(Math.cos(a)*d,0,Math.sin(a)*d);sc().add(f);}
    sc().add(player.root);player.pos.set(0,0,0);player.setFacingNow(0,-1);input.camYaw=0;camera.position.set(0,6,9);
    this.ctx={targets:()=>[],pull:(c,r)=>{for(const b of this.bugs)if(b.alive&&b.obj.position.distanceTo(c.pos)<r)b.magnet=true;},
      blast:(c,range,kind,around)=>{for(const b of this.bugs){if(!b.alive)continue;const d=b.obj.position.clone().sub(c.pos);if(d.length()<range&&(around||d.setY(0).normalize().dot(c.facing)>.3))b.snap=true;}}};
    landSlam(player,this.ctx);makeShield(player);input.allowCamDrag=true;document.body.dataset.mode='hunt';say('Catch as many bugs as you can!',2000);},
  addBug(){const r=Math.random();const type=r<.55?'cricket':r<.9?'fly':'golden';const o=type==='fly'?fly():cricket(type==='golden');
    const a=Math.random()*6.28,d=rand(2,this.R-1.5);o.position.set(Math.cos(a)*d,type==='fly'?rand(.6,1.3):0,Math.sin(a)*d);sc().add(o);
    this.bugs.push({type,obj:o,alive:true,t:Math.random()*3,hop:0,tgt:o.position.clone(),pts:type==='fly'?20:type==='golden'?50:10});},
  update(dt){const p=player;this.time-=dt;if(this.time<=0)return this.end();
    const catchR=p.radius+(p.has('dash')?.9:.55);
    const moving=standardMove(p,dt,this.ctx,this.obs,this.R);skillTick(p,dt,this.ctx);p.update(dt,T,Math.min(1,moving*1.2));
    while(this.bugs.filter(b=>b.alive).length<9)this.addBug();
    const es=slowT>0?.4:1;
    for(const b of this.bugs){if(!b.alive)continue;const o=b.obj;b.t+=dt*es;
      if(b.type==='fly'){const w=o.children.filter(c=>c.name==='wing');w.forEach(x=>x.rotation.y=Math.sin(T*60)*.6*x.userData.sd);
        if(o.position.distanceTo(b.tgt)<.5){const a=Math.random()*6.28,d=rand(1,this.R-1);b.tgt=V(Math.cos(a)*d,rand(.5,1.3),Math.sin(a)*d);}
        const v=b.tgt.clone().sub(o.position).normalize().multiplyScalar(2.2*es);o.position.addScaledVector(v,dt);o.rotation.y=Math.atan2(-v.z,v.x);}
      else{b.hop-=dt*es;if(b.hop<=0){b.hop=rand(.9,2);let away=b.type==='golden'?o.position.clone().sub(p.pos).setY(0).normalize():V(rand(-1,1),0,rand(-1,1)).normalize();b.from=o.position.clone();b.to=o.position.clone().addScaledVector(away,rand(1.5,3));const l=Math.hypot(b.to.x,b.to.z);if(l>this.R-1)b.to.multiplyScalar((this.R-1)/l);b.k=0;o.rotation.y=Math.atan2(-away.z,away.x);}
        if(b.k!=null&&b.k<1){b.k=Math.min(1,b.k+dt*2.2*es);o.position.lerpVectors(b.from,b.to,b.k);o.position.y=Math.sin(b.k*Math.PI)*.8;}}
      if(b.magnet)o.position.lerp(p.pos.clone().setY(.4),Math.min(1,dt*7));
      const near=o.position.clone().sub(p.pos);const bigBite=input.bite&&near.clone().setY(0).normalize().dot(p.facing)>.2&&near.length()<catchR+1.1;
      if((near.setY(near.y*.6).length()<catchR+.25)||bigBite||b.snap){b.alive=false;sc().remove(o);this.score+=b.pts;burst(o.position,b.type==='golden'?0xffc83a:0xb8f24c,12);say('+'+b.pts,500);}}
    this.bugs=this.bugs.filter(b=>b.alive);
    // birds
    this.nextBird-=dt;if(this.nextBird<=0){this.nextBird=rand(4,7);const target=p.pos.clone().setY(0);const sh=new THREE.Mesh(new THREE.CircleGeometry(1.4,32),new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:0,depthWrite:false}));sh.rotation.x=-Math.PI/2;sh.position.copy(target).setY(.05);sc().add(sh);
      const bd=bird();bd.position.copy(target).add(V(-14,9,0));sc().add(bd);this.birds.push({sh,bd,target,t:0});say('Bird! Watch the shadow!',1000);}
    for(const b of this.birds){b.t+=dt*es;const k=b.t/1.6;b.sh.material.opacity=Math.min(.55,k*.55);b.sh.scale.setScalar(.6+k*.6);
      const w=b.bd.children.filter(c=>c.name==='wing');w.forEach(x=>x.rotation.x=x.userData.sd*(Math.PI/2+Math.sin(T*14)*.5));
      if(k<1){b.bd.position.lerpVectors(b.target.clone().add(V(-14,9,0)),b.target.clone().setY(.6),k);b.bd.rotation.z=-.5;}
      else{b.bd.position.add(V(14*dt,9*dt*(k-1)*2,0));b.bd.rotation.z=.5;
        if(!b.hit){b.hit=true;if(p.pos.distanceTo(b.target)<1.6&&!p.has('armour')&&!p.has('camo')&&!p.has('dash')&&p.pos.y<1.2){this.score=Math.max(0,this.score-20);p.stun=1;p.inv=1;burst(p.pos.clone().setY(.8),0xffffff,20);say('Caught by the bird! -20',1200);}}}
      if(k>2.2){sc().remove(b.sh);sc().remove(b.bd);b.done=true;}}
    this.birds=this.birds.filter(b=>!b.done);
    chaseCam(p.pos,8.5,6,dt);followShadow(p.pos);
    $('#hudMain').innerHTML=`<b>${this.score}</b><small>points</small>`;$('#hudSub').innerHTML=`⏱ ${Math.ceil(this.time)}s`;$('#hudSub').classList.toggle('warn',this.time<10);},
  end(){const s=this.score,b=load(BEST.hunt)||0,nb=s>b;if(nb)store(BEST.hunt,s);showResult(nb?'New high score!':'Time\u2019s up!',`<div class="big">${s}</div><p>points</p><p>Best: ${Math.max(s,b)}</p>`);}
};

/* ================= MODE: creature battles ================= */
const Battle={name:'Creature Battles',
  setup(){newScene(0x2a2a1e);this.R=9;sc().add(ground(this.R+10,6));
    const ringM=new THREE.Mesh(new THREE.RingGeometry(this.R-.15,this.R+.15,64),new THREE.MeshBasicMaterial({color:0xb8f24c,transparent:true,opacity:.35}));ringM.rotation.x=-Math.PI/2;ringM.position.y=.02;sc().add(ringM);
    for(let i=0;i<28;i++){const a=i/28*Math.PI*2,r=this.R+rand(.8,2.2);const o=rock(rand(1,1.9));o.position.set(Math.cos(a)*r,0,Math.sin(a)*r);sc().add(o);}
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
        const ok={superjump:dist<3,tongue:dist<7&&dist>2.5,camo:o.hp<o.maxHp*.6,venom:dist<9,web:dist<9,tailwhip:dist<2.6,fire:dist<4,dash:dist<6,armour:o.hp<o.maxHp*.7,glide:dist<3,nightvision:true,climb:true,megabite:dist<2.2}[k];
        if(ok){o.face(d.x,d.z);o.root.rotation.y=o.heading=Math.atan2(-d.z,d.x);o.facing.set(Math.cos(o.heading),0,-Math.sin(o.heading));useSkill(o,i,this.ctxO);}}}}
    if(o.knockV){o.pos.addScaledVector(o.knockV,dt);o.knockV.multiplyScalar(Math.pow(.02,dt));if(o.knockV.length()<.1)o.knockV=null;}
    collide(o,[],this.R);skillTick(o,dt,this.ctxO);o.update(dt,T,Math.min(1,mv.length()));
    // keep apart
    const sep=p.pos.clone().sub(o.pos).setY(0),sl=sep.length(),mn=p.radius+o.radius*.9;if(sl<mn&&sl>1e-4){sep.normalize().multiplyScalar((mn-sl)/2);p.pos.add(sep);o.pos.sub(sep);}
    this.cam(dt);hpBar(p.hp/p.maxHp,o.hp/o.maxHp);
    $('#hudMain').innerHTML=`<b>${this.wins[0]} - ${this.wins[1]}</b><small>round ${this.round}</small>`;$('#hudSub').innerHTML='';
    if(!this.done&&(p.hp<=0||o.hp<=0)){this.done=true;const youWon=o.hp<=0;this.wins[youWon?0:1]++;say(youWon?'You win the round!':'Round lost!',1600);
      setTimeout(()=>{if(mode!==Battle||state!=='play')return;if(this.wins[0]>=2||this.wins[1]>=2)return this.finish();this.round++;this.startRound();},1800);}},
  cam(dt){const mid=player.pos.clone().lerp(this.opp.pos,.5);const sep=player.pos.distanceTo(this.opp.pos);chaseCam(mid,7+sep*.55,4.5+sep*.25,dt);followShadow(mid);},
  finish(){const won=this.wins[0]>this.wins[1];if(won){const n=(load(BEST.battle)||0)+1;store(BEST.battle,n);}
    showResult(won?'Victory! 🏆':'Defeated!',`<div class="big">${this.wins[0]} - ${this.wins[1]}</div><p>vs ${this.oppChar.name} the ${E.SPECIES[this.oppChar.species].name}</p><p>Battles won: ${load(BEST.battle)||0}</p>`);}
};

/* ================= HUD ================= */
function hpBar(a,b){$('#hpMe i').style.width=(Math.max(0,a)*100)+'%';$('#hpOpp').hidden=b==null;if(b!=null)$('#hpOpp i').style.width=(Math.max(0,b)*100)+'%';}

/* ================= flow ================= */
const MODES={runner:Runner,world:World,hunt:Hunt,battle:Battle};
function startMode(key){
  if(!char){location.href='/games/creature-lab';return;}
  clearFx();player=new Creature(char,{player:true});mode=MODES[key];mode.key=key;slowT=0;
  $('#hudSub').classList.remove('warn');hpBar(1,null);mode.setup();setSkillButtons(player);
  document.body.classList.add('playing');$('#menu').hidden=true;$('#result').hidden=true;$('#pause').hidden=true;
  $('#hpMe .nm').textContent=char.name||E.SPECIES[char.species].name;
  state='play';consume();
}
function showResult(title,html){state='result';$('#resTitle').textContent=title;$('#resBody').innerHTML=html;$('#result').hidden=false;document.body.classList.remove('playing');}
function toMenu(){state='menu';if(core.scene){}document.body.classList.remove('playing');$('#result').hidden=true;$('#pause').hidden=true;$('#menu').hidden=false;renderMenu();showcase();}
$('#again').addEventListener('click',()=>startMode(mode.key));
$('#toMenu').addEventListener('click',toMenu);$('#pMenu').addEventListener('click',toMenu);
$('#pauseBtn').addEventListener('click',()=>{if(state==='play'){state='paused';$('#pause').hidden=false;}});
$('#resume').addEventListener('click',()=>{state='play';$('#pause').hidden=true;last=performance.now();});
document.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>startMode(b.dataset.mode)));
addEventListener('visibilitychange',()=>{if(document.hidden&&state==='play'){state='paused';$('#pause').hidden=false;}});

function renderMenu(){
  const list=savedCreatures();char=char||activeCreature()||list[0]||null;
  if(!char){$('#menuCreature').innerHTML='<p class="none">You need a creature first!</p><a class="btn" href="/games/creature-lab">Design one in the Creature Lab →</a>';document.querySelectorAll('[data-mode]').forEach(b=>b.disabled=true);return;}
  document.querySelectorAll('[data-mode]').forEach(b=>b.disabled=false);
  const st=E.computeStats(char);
  $('#menuCreature').innerHTML=`<div class="cname">${esc(char.name||E.SPECIES[char.species].name)}</div><div class="csp">${E.SPECIES[char.species].name}</div>
   <div class="cskills">${char.skills.map(k=>'<span>'+E.SKILLS[k].icon+' '+E.SKILLS[k].name+'</span>').join('')||'<span>No skills yet</span>'}</div>
   <div class="cstats">${E.STATS.map(k=>`<div><small>${k}</small><i style="width:${st[k]*10}%"></i></div>`).join('')}</div>
   ${list.length>1?'<label class="pick">Play as <select id="pickC">'+list.map((x,i)=>`<option value="${i}" ${x.id===char.id?'selected':''}>${esc(x.name||E.SPECIES[x.species].name)}</option>`).join('')+'</select></label>':''}`;
  const sel=$('#pickC');if(sel)sel.addEventListener('change',()=>{char=list[+sel.value];store(E.ACTIVE_KEY,char);renderMenu();showcase();});
  const b=k=>load(BEST[k]);
  $('#best-runner').textContent=b('runner')?'Best: '+b('runner'):'';$('#best-world').textContent=b('world')?'Best: '+fmt(b('world')):'';
  $('#best-hunt').textContent=b('hunt')?'Best: '+b('hunt'):'';$('#best-battle').textContent=b('battle')?'Wins: '+b('battle'):'';
}
function esc(s){return String(s).replace(/[&<>"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]));}
let show=null;
function showcase(){newScene(0x16301f);sc().add(ground(30,8));for(let i=0;i<8;i++){const f=i%2?fern(rand(1,1.6)):rock(rand(.5,1));const a=i/8*6.28;f.position.set(Math.cos(a)*5,0,Math.sin(a)*5-2);sc().add(f);}
  if(char){show=new Creature(char,{});show.pos.set(0,0,0);show.setFacingNow(1,.4);sc().add(show.root);}else show=null;
  const narrow=innerWidth/innerHeight<.8;camera.position.set(0,narrow?2.6:1.9,narrow?5.6:4.6);camera.lookAt(0,narrow?-1.3:.6,0);}

/* ================= loop ================= */
function frame(now){const dt=Math.min(.05,(now-last)/1000);last=now;T+=dt;
  if(state==='play'){if(input.pause){state='paused';$('#pause').hidden=false;}else{slowT=Math.max(0,slowT-dt);mode.update(dt);updateFx(dt);updateSkillButtons(player);}consume();input.tap=false;}
  else if(state==='menu'&&show){show.root.rotation.y+=dt*.5;show.update(dt,T,0);}
  else if(state==='result'||state==='paused'){consume();}
  renderer.render(core.scene,camera);requestAnimationFrame(frame);}
renderMenu();showcase();requestAnimationFrame(frame);
window.__game={startMode,get player(){return player;},get mode(){return mode;},input};
