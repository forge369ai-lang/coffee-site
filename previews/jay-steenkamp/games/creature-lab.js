import * as E from './creature3d.js?v=50';
import {OrbitControls} from './vendor/OrbitControls.js';

const $=s=>document.querySelector(s);
const EMBED=new URLSearchParams(location.search).has('embed');if(EMBED)document.body.classList.add('embed');
let labPaused=false;
const PALETTE=['#46b84a','#2e7a3a','#b8f24c','#1f62c9','#3fc1d9','#7a4fd1','#e63b2e','#f08a24','#f2c230','#c9a26a','#7a4f2a','#2f2a24','#6e6a5a','#efe0bf','#f4f1ea','#ff6fae','#141416'];
const COLOR_ROWS=[['body','Body'],['belly','Belly'],['pattern','Pattern'],['eye','Eyes'],['accent','Extras (spikes, wings, horns)']];
const NAMES_A=['Spike','Ziggy','Blaze','Shadow','Rex','Turbo','Fang','Bolt','Viper','Moss','Ember','Storm','Jet','Rocky','Slick','Nova','Gizmo','Comet','Thunder','Pebble','Fuzz','Hairy Larry'];
const NAMES_B=['the Brave','the Swift','the Mighty','the Sneaky','Jr','the Great','of the Forest','the Wild','Max','the Bold'];

function load(k){try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}}
function store(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}}
function toast(t){const el=$('#toast');el.textContent=t;el.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>el.classList.remove('show'),2200);}
function esc(s){return String(s).replace(/[&<>"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]));}
function clean(x){ // upgrade older saves
  if(!x||!E.SPECIES[x.species])return null;
  const d=E.defaultCharacter(x.species);const c=Object.assign(d,x);
  c.colors=Object.assign({},d.colors,x.colors||{});c.addons=Object.assign({},d.addons,x.addons||{});
  c.skills=(x.skills||[]).filter(k=>E.SKILLS[k]).slice(0,3);if(!E.PATTERNS[c.pattern])c.pattern=d.pattern;
  if(!E.TAILS[c.tail])c.tail='none';return c;}

const PROG=E.getProgress(); // also starts everyone fresh the first time this version runs
const startSp=PROG.starter||'toonCobra';
let c=clean(load('jsgames.draft'));if(c&&!E.isUnlocked(c.species))c=null;c=E.allowedCharacter(c||E.defaultCharacter(startSp));
const lockTip=(type,key)=>'🔒 '+E.goalText(type,key);

/* ---------- 3D stage ---------- */
const canvas=$('#view'),stageEl=$('#stage');
const st=E.makeStage(canvas,{preserve:true,env:true,angle:.65,terrarium:true});
const controls=new OrbitControls(st.cam,canvas);
controls.enableDamping=true;controls.dampingFactor=.08;controls.autoRotate=true;controls.autoRotateSpeed=1.4;
controls.maxPolarAngle=Math.PI*.49;controls.minPolarAngle=.15;controls.enablePan=false;
let autoSpin=true,idleT=null;
controls.addEventListener('start',()=>{controls.autoRotate=false;clearTimeout(idleT);});
controls.addEventListener('end',()=>{clearTimeout(idleT);if(autoSpin)idleT=setTimeout(()=>controls.autoRotate=true,5000);});
function fit(){const r=stageEl.getBoundingClientRect();st.resize(Math.max(1,r.width),Math.max(1,r.height));}
new ResizeObserver(fit).observe(stageEl);fit();
let current=null;
function setView(reset){
  const f=st.frame(current,.65);controls.target.copy(f.ctr);
  controls.minDistance=f.d*.35;controls.maxDistance=f.d*2.2;controls.update();
}
let firstView=true,pending=false;
function rebuild(){if(!E.hasModel(c.species))E.whenModel(c.species);
  if(pending)return;pending=true;
  requestAnimationFrame(()=>{pending=false;
    const keepCam=!firstView&&current&&current.userData.species===c.species;
    const camPos=st.cam.position.clone(),tgt=controls.target.clone();
    const obj=E.build(c);obj.userData.species=c.species;
    st.set(obj);current=obj;obj.userData.setMoving(moving);
    if(keepCam){st.cam.position.copy(camPos);controls.target.copy(tgt);controls.update();}
    else{setView();firstView=false;}
    $('#loading').classList.add('off');});
}
const clock={t0:performance.now()};window.__lab={get current(){return current;},clock};
function loop(){if(!labPaused){const t=(performance.now()-clock.t0)/1000;if(current)current.userData.update(t);controls.update();st.render();}requestAnimationFrame(loop);}
requestAnimationFrame(loop);
// tap = tongue flick (only if it wasn't a drag)
let down=null;
canvas.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY];});
canvas.addEventListener('pointerup',e=>{if(down&&Math.hypot(e.clientX-down[0],e.clientY-down[1])<6&&current)current.userData.flick((performance.now()-clock.t0)/1000);down=null;});
let moving=true;
$('#move').addEventListener('click',()=>{moving=!moving;if(current)current.userData.setMoving(moving);$('#move').setAttribute('aria-pressed',moving);});
$('#spin').addEventListener('click',()=>{autoSpin=!autoSpin;controls.autoRotate=autoSpin;$('#spin').setAttribute('aria-pressed',autoSpin);});
$('#resetview').addEventListener('click',()=>{if(current)setView();});

/* ---------- species list (thumbnails rendered one by one) ---------- */
const thumbCache=new Map();
// sculpted models arrive in the background: swap them in when they land
addEventListener('creaturemodel',e=>{const sp=e.detail;for(const k of [...thumbCache.keys()])if(k.startsWith('["'+sp+'"'))thumbCache.delete(k);
  const b=document.querySelector('.sp[data-sp="'+sp+'"]');if(b){const im=b.querySelector('img');if(im){const d=E.defaultCharacter(sp);d.seed=777;im.src=thumb(d,240,150);}}
  try{if(c.species===sp)rebuild();renderSaved();}catch(err){}});
function thumb(ch,w,h){const key=JSON.stringify([ch.species,ch.skin,ch.colors,ch.pattern,ch.patternSize,ch.seed,ch.addons,ch.tail,w,h]);
  if(!thumbCache.has(key))thumbCache.set(key,E.snapshot(ch,w,h,.85));return thumbCache.get(key);}
function buildSpecies(){
  $('#species').innerHTML=E.ORDER.map(sp=>{const open=E.isUnlocked(sp);const secret=sp==='loki'||sp==='gryff';return '<button class="sp'+(open?'':' locked')+(secret&&!open?' secret':'')+'" type="button" data-sp="'+sp+'" aria-pressed="'+(sp===c.species)+'" title="'+(open?'':E.goalText('species',sp))+'"><div class="ph" id="ph-'+sp+'">…</div><b>'+(open?E.SPECIES[sp].name:secret?'🔒 Secret':'🔒 '+E.SPECIES[sp].name)+'</b>'+(open?'':'<small class="lockNote">'+E.goalText('species',sp)+'</small>')+'</button>';}).join('');
  let i=0;const next=()=>{if(i>=E.ORDER.length){renderSaved();return;}const sp=E.ORDER[i++];const d=E.defaultCharacter(sp);d.seed=777;
    const ph=$('#ph-'+sp);if(ph)ph.outerHTML='<img alt="" src="'+(E.hasModel(sp)?thumb(d,240,150):E.thumbUrl(sp))+'">';setTimeout(next,16);};
  setTimeout(next,60);
}
$('#species').addEventListener('click',e=>{const b=e.target.closest('.sp');if(!b)return;if(b.classList.contains('locked')){b.classList.remove('shake');void b.offsetWidth;b.classList.add('shake');toast(lockTip('species',b.dataset.sp));return;}
  const keep={name:(c.name&&!/^(Pip|Cam|Larry|Bolt|Gus|Ollie|Finn|Spike|Jerry|Snips|Gruff|Bao|Shellby|Chomper|Rocco|Blaze|Gryff|Loki|Tigress|Celestial Tigress|Mantis|Mantis King)$/i.test(c.name.trim()))?c.name:'',skills:c.skills,addons:c.addons,tail:c.tail};const sp=b.dataset.sp;
  c=E.defaultCharacter(sp);c.name=keep.name;c.skills=keep.skills;
  for(const k in keep.addons)if(keep.addons[k]&&k!=='frill'&&k!=='beard')c.addons[k]=true;
  if(E.hasTail(sp))c.tail=keep.tail;
  update(true);});

/* ---------- colours ---------- */
function buildColours(){
  $('#pane-colours').innerHTML='<div id="skinRow"></div>'+COLOR_ROWS.map(([k,l])=>'<div class="row"><div class="lbl">'+l+'</div><div class="sw" data-k="'+k+'">'+
    PALETTE.map(p=>'<button type="button" style="background:'+p+'" data-c="'+p+'" aria-label="'+l+' colour '+p+'"></button>').join('')+
    '<label title="Pick any colour">+<input type="color" data-k="'+k+'" aria-label="Pick any '+l+' colour"></label></div></div>').join('')+
    '<button class="big alt" type="button" id="natural" style="width:100%">🌿 Back to natural colours</button>';
}
$('#pane-colours').addEventListener('click',e=>{const sk=e.target.closest('[data-skin]');if(sk){if(sk.dataset.lock){toast(lockTip('skins',sk.dataset.skin));return;}c.skin=sk.dataset.skin;update();return;}const b=e.target.closest('button[data-c]');if(b){c.colors[b.parentElement.dataset.k]=b.dataset.c;update();}
  if(e.target.id==='natural'){c.colors=Object.assign({},E.SPECIES[c.species].colors);update();}});
$('#pane-colours').addEventListener('input',e=>{if(e.target.type==='color'){c.colors[e.target.dataset.k]=e.target.value;update();}});

/* ---------- pattern ---------- */
function buildPattern(){
  const spider=E.SPECIES[c.species].plan==='spider';
  $('#pane-pattern').innerHTML='<div class="row"><div class="lbl">Pattern</div><div class="opts" id="patopts">'+
    Object.keys(E.PATTERNS).filter(p=>p!=='knees'||spider).map(p=>{const ok=p===E.SPECIES[c.species].pattern||E.itemUnlocked('patterns',p);return '<button class="opt'+(ok?'':' locked')+'" type="button" data-p="'+p+'"'+(ok?'':' data-lock="patterns"')+'>'+(ok?'':'🔒 ')+E.PATTERNS[p]+(ok?'':'<small>'+E.goalText('patterns',p)+'</small>')+'</button>';}).join('')+'</div></div>'+
    '<div class="row"><div class="lbl">Size</div><div class="seg" id="patsize">'+[['.7','Small'],['1','Medium'],['1.4','Big']].map(s=>'<button class="opt" type="button" data-s="'+s[0]+'">'+s[1]+'</button>').join('')+'</div></div>'+
    '<button class="big alt" type="button" id="shuffle" style="width:100%">🔀 Shuffle the pattern</button>';
}
$('#pane-pattern').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.lock){toast(lockTip('patterns',b.dataset.p));return;}
  if(b.dataset.p){c.pattern=b.dataset.p;}else if(b.dataset.s){c.patternSize=+b.dataset.s;}else if(b.id==='shuffle'){c.seed=Math.floor(Math.random()*1e9)+1;}update();});

/* ---------- add-ons ---------- */
function statText(o){const p=[];for(const k in o)if(o[k])p.push((o[k]>0?'+':'')+o[k]+' '+k);return p.join(', ')||'Looks cool';}
function buildAddons(){
  const tail=E.hasTail(c.species),plan=E.SPECIES[c.species].plan;
  $('#pane-addons').innerHTML='<div class="row"><div class="lbl">Add to your creature</div><div class="opts">'+
    Object.keys(E.ADDONS).map(a=>{const S=E.SPECIES[c.species];const ok=(a==='frill'&&S.frill)||(a==='beard'&&S.beard)||E.itemUnlocked('addons',a);const own=a==='wings'&&S.ownWings;return '<button class="opt'+(ok?'':' locked')+'" type="button" data-a="'+a+'"'+(own?' disabled':'')+(ok?'':' data-lock="addons"')+'>'+(ok?'':'🔒 ')+E.ADDONS[a].name+'<small>'+(own?'Has his own wings':ok?statText(E.ADDONS[a].stat):E.goalText('addons',a))+'</small></button>';}).join('')+'</div></div>'+
    '<div class="row"><div class="lbl">Tail tip'+(tail?'':' <small style="text-transform:none;letter-spacing:0">('+(plan==='frog'?'frogs':'tarantulas')+' have no tail)</small>')+'</div><div class="opts">'+
    Object.keys(E.TAILS).map(t=>{const ok=E.itemUnlocked('tails',t);return '<button class="opt'+(ok?'':' locked')+'" type="button" data-t="'+t+'" '+(!tail&&t!=='none'?'disabled':'')+(ok?'':' data-lock="tails"')+'>'+(ok?'':'🔒 ')+E.TAILS[t]+(ok?'':'<small>'+E.goalText('tails',t)+'</small>')+'</button>';}).join('')+'</div></div>';
}
$('#pane-addons').addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.disabled)return;if(b.dataset.lock){toast(lockTip(b.dataset.lock,b.dataset.a||b.dataset.t));return;}
  if(b.dataset.a){c.addons[b.dataset.a]=!c.addons[b.dataset.a];}else if(b.dataset.t){c.tail=b.dataset.t;}update();});

/* ---------- skills ---------- */
function buildSkills(){
  $('#pane-skills').innerHTML='<div class="row"><div class="lbl">Pick 3 super skills <span id="skillcount"></span></div><div class="skills">'+
    Object.keys(E.SKILLS).map(k=>{const s=E.SKILLS[k],ok=E.itemUnlocked('skills',k);return '<button class="opt skill'+(ok?'':' locked')+'" type="button" data-k="'+k+'"'+(ok?'':' data-lock="skills"')+'><span class="ic">'+(ok?s.icon:'🔒')+'</span><span><b>'+s.name+'</b><small>'+(ok?s.desc:E.goalText('skills',k))+'</small></span></button>';}).join('')+'</div></div>';
}
$('#pane-skills').addEventListener('click',e=>{const b=e.target.closest('button[data-k]');if(!b)return;if(b.dataset.lock){toast(lockTip('skills',b.dataset.k));return;}const k=b.dataset.k,i=c.skills.indexOf(k);
  if(i>=0)c.skills.splice(i,1);else{if(c.skills.length>=3){toast('Only 3 skills! Tap one to swap it out.');return;}c.skills.push(k);}update(false,true);});

/* ---------- name ---------- */
function buildName(){
  $('#pane-name').innerHTML='<div class="row"><div class="lbl">Give it a nickname</div><div class="namerow"><input type="text" id="nameIn" maxlength="22" placeholder="'+esc(E.SPECIES[c.species].name)+'" autocomplete="off"><button class="big alt" type="button" id="dice" aria-label="Random name">🎲</button></div></div><p class="note">Optional. Leave it empty and your creature keeps its own name. Tap the dice for ideas.</p><button class="big alt" type="button" id="clearName" style="width:100%">↺ Use its own name</button>';
  $('#nameIn').value=c.name||'';
}
$('#pane-name').addEventListener('input',e=>{if(e.target.id==='nameIn'){c.name=e.target.value.slice(0,22);update(false,true);}});
$('#pane-name').addEventListener('click',e=>{if(e.target.closest('#clearName')){c.name='';$('#nameIn').value='';update(false,true);return;}if(e.target.closest('#dice')){const r=a=>a[Math.floor(Math.random()*a.length)];c.name=Math.random()<.5?r(NAMES_A):r(NAMES_A)+' '+r(NAMES_B);$('#nameIn').value=c.name;update(false,true);}});

/* ---------- tabs ---------- */
$('#tabs').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  $('#tabs').querySelectorAll('button').forEach(x=>x.setAttribute('aria-selected',x===b));
  document.querySelectorAll('.pane').forEach(p=>p.hidden=p.id!=='pane-'+b.dataset.pane);});

$('#surprise').addEventListener('click',()=>{
  const r=a=>a[Math.floor(Math.random()*a.length)],sp=r(E.openOrder());c=E.defaultCharacter(sp);
  ['body','pattern','accent','eye'].forEach(k=>{if(Math.random()<.6)c.colors[k]=r(PALETTE);});
  const pats=Object.keys(E.PATTERNS).filter(p=>(p!=='knees'||E.SPECIES[sp].plan==='spider')&&E.itemUnlocked('patterns',p));c.pattern=r(pats);c.patternSize=r([.7,1,1.4]);
  Object.keys(c.addons).forEach(a=>{if(Math.random()<.28)c.addons[a]=true;});
  if(E.hasTail(sp)&&Math.random()<.5)c.tail=r(Object.keys(E.TAILS));
  if(E.SKINS[sp]){const ks=Object.keys(E.SKINS[sp]).filter(k=>E.itemUnlocked('skins',k));c.skin=r(ks);}c.skills=Object.keys(E.SKILLS).filter(k=>E.itemUnlocked('skills',k)).sort(()=>Math.random()-.5).slice(0,3);E.allowedCharacter(c);c.name='';update(true);});
$('#reset').addEventListener('click',()=>{c=E.defaultCharacter(c.species);update(true);});

/* ---------- update ---------- */
let lastSpecies=null;
function update(rebuildUI,textOnly){
  if(rebuildUI||lastSpecies!==c.species){buildAddons();buildName();buildPattern();lastSpecies=c.species;}
  const S=E.SPECIES[c.species];
  if(!textOnly)rebuild();
  $('#plateName').textContent=c.name||S.name;
  $('#plateSpecies').textContent=S.name+' · '+S.blurb;
  document.querySelectorAll('.sp').forEach(b=>b.setAttribute('aria-pressed',b.dataset.sp===c.species));
  document.querySelectorAll('.sw').forEach(sw=>{const v=(c.colors[sw.dataset.k]||'').toLowerCase();sw.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.c.toLowerCase()===v));const ci=sw.querySelector('input');if(ci&&/^#[0-9a-f]{6}$/.test(v))ci.value=v;});
  document.querySelectorAll('#patopts .opt').forEach(b=>b.setAttribute('aria-pressed',b.dataset.p===c.pattern));
  document.querySelectorAll('#patsize .opt').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.s===+c.patternSize));
  document.querySelectorAll('#pane-addons [data-a]').forEach(b=>b.setAttribute('aria-pressed',!!c.addons[b.dataset.a]));
  document.querySelectorAll('#pane-addons [data-t]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.t===c.tail));
  document.querySelectorAll('#pane-skills [data-k]').forEach(b=>b.setAttribute('aria-pressed',c.skills.includes(b.dataset.k)));
  {const sr=$('#skinRow'),SK=E.SKINS[c.species];if(sr){if(!SK)sr.innerHTML='';else{const cur=(c.skin&&SK[c.skin])?c.skin:E.defaultSkin(c.species);
    sr.innerHTML='<div class="row"><div class="lbl">Skin</div><div class="skins">'+Object.keys(SK).map(k=>{const ok=E.itemUnlocked('skins',k),sw=E.SKIN_SWATCH[k];return '<button type="button" class="skin'+(ok?'':' locked')+'" data-skin="'+k+'"'+(ok?'':' data-lock="1"')+' aria-pressed="'+(k===cur)+'" title="'+(ok?SK[k]:E.goalText('skins',k))+'"><i style="background:radial-gradient(circle at 30% 35%,'+sw[1]+' 0 18%,transparent 19%),radial-gradient(circle at 70% 65%,'+sw[1]+' 0 14%,transparent 15%),'+sw[0]+'"></i><b>'+(ok?'':'🔒 ')+SK[k]+'</b>'+(ok?'':'<small>'+E.goalText('skins',k)+'</small>')+'</button>';}).join('')+'</div></div>';}}}
  const sc=$('#skillcount');if(sc)sc.textContent=c.skills.length+' / 3';
  const stt=E.computeStats(c);
  $('#stats').innerHTML=E.STATS.map(k=>'<div class="stat"><div class="lbl"><span>'+k+'</span><span>'+stt[k]+'</span></div><div class="bar"><i style="width:'+stt[k]*10+'%"></i></div></div>').join('');
  const artChip=c.artifact&&E.ARTIFACTS[c.artifact]?'<span class="artChip"><img alt="" src="'+E.artIcon(c.artifact)+'"> '+E.ARTIFACTS[c.artifact].name+'</span>':'';
  $('#skillchips').innerHTML=artChip+(c.skills.length?c.skills.map(k=>'<span>'+E.SKILLS[k].icon+' '+E.SKILLS[k].name+'</span>').join(''):'<span style="background:none;border-color:var(--line);color:var(--mute)">No skills yet. Pick 3 in Skills.</span>');
  store('jsgames.draft',c);
}

/* ---------- saving ---------- */
function savedList(){return(load(E.STORE_KEY)||[]).map(clean).filter(Boolean);}
function renderSaved(){
  const list=savedList(),active=load(E.ACTIVE_KEY);list.forEach(x=>{if(x&&E.SPECIES[x.species]&&!E.hasModel(x.species))E.whenModel(x.species);});
  $('#saved').innerHTML=list.length?list.map((x,i)=>'<div class="card'+(active&&active.id===x.id?' active':'')+'" data-i="'+i+'" role="button" tabindex="0" aria-label="Open '+esc(x.name||E.SPECIES[x.species].name)+'">'+
    '<img alt="" src="'+thumb(x,260,160)+'"><b>'+(active&&active.id===x.id?'⭐ ':'')+esc(x.name||E.SPECIES[x.species].name)+'</b><button class="del" type="button" data-del="'+i+'" aria-label="Delete">✕</button></div>').join('')
   :'<p class="empty">Nothing saved yet. Design a creature and tap Save.</p>';
}
$('#saved').addEventListener('click',e=>{const d=e.target.closest('[data-del]');const list=savedList();
  if(d){const i=+d.dataset.del;const nm=list[i].name||'this creature';
    if(!d.dataset.sure){d.dataset.sure='1';d.textContent='?';toast('Tap ✕ again to delete '+nm);setTimeout(()=>{d.dataset.sure='';d.textContent='✕';},2500);return;}
    const gone=list.splice(i,1)[0];store(E.STORE_KEY,list);const a=load(E.ACTIVE_KEY);if(a&&gone&&a.id===gone.id)localStorage.removeItem(E.ACTIVE_KEY);renderSaved();toast('Deleted');return;}
  const card=e.target.closest('.card');if(!card)return;const x=list[+card.dataset.i];c=JSON.parse(JSON.stringify(x));store(E.ACTIVE_KEY,x);firstView=true;update(true);renderSaved();toast('⭐ '+(x.name||'Creature')+' is ready for the game');});
$('#save').addEventListener('click',()=>{
  const list=savedList();if(!c.id)c.id='c'+Date.now().toString(36);
  c.stats=E.computeStats(c);c.saved=new Date().toISOString();
  const i=list.findIndex(x=>x.id===c.id);const copy=JSON.parse(JSON.stringify(c));if(i>=0)list[i]=copy;else list.unshift(copy);
  if(list.length>24)list.length=24;
  if(!store(E.STORE_KEY,list)){toast('Could not save on this browser');return;}
  store(E.ACTIVE_KEY,c);renderSaved();update(false,true);toast('Saved! '+(c.name||E.SPECIES[c.species].name)+' is ready for the game 🎉');});
$('#download').addEventListener('click',()=>{
  const S=E.SPECIES[c.species],W=1600,H=1000,cv=document.createElement('canvas');cv.width=W;cv.height=H;const g=cv.getContext('2d');
  const bg=g.createRadialGradient(W/2,H*.3,50,W/2,H*.4,W*.7);bg.addColorStop(0,'#3a6a45');bg.addColorStop(.5,'#24452f');bg.addColorStop(1,'#152a1d');g.fillStyle=bg;g.fillRect(0,0,W,H);
  const gr=g.createLinearGradient(0,H*.62,0,H);gr.addColorStop(0,'rgba(60,50,34,0)');gr.addColorStop(1,'rgba(46,40,28,.95)');g.fillStyle=gr;g.fillRect(0,H*.62,W,H*.38);
  const shot=new Image();shot.onload=()=>{
    const r=Math.min(1400/shot.width,780/shot.height),w=shot.width*r,h=shot.height*r;g.drawImage(shot,(W-w)/2,170+(780-h)/2,w,h);
    g.fillStyle='#b8f24c';g.font='64px Bungee, sans-serif';g.fillText(c.name||S.name,60,100);
    g.fillStyle='#9db7a2';g.font='800 28px Nunito, sans-serif';g.fillText(S.name.toUpperCase()+(c.skills.length?'  ·  '+c.skills.map(k=>E.SKILLS[k].name).join(' · '):''),62,140);
    g.font='800 22px Nunito, sans-serif';g.fillText('Creature Lab · jaysteenkamp.com/games',62,H-30);
    cv.toBlob(b=>{const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=((c.name||S.name).replace(/[^a-z0-9 _-]/gi,'').trim()||'creature')+'.png';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1500);},'image/png');};
  st.render();shot.src=canvas.toDataURL('image/png');
});

buildColours();buildSkills();update(true);buildSpecies();
/* ---------- first visit: pick a starter ---------- */
const STARTER_NAMES={toonCobra:['Pip','the Cobra','Friendly, sneaky and quick to strike'],toonChameleon:['Cam','the Chameleon','Sticky tongue and a curly tail'],toonFrog:['Larry','the Frog','Big jumper with a big croak']};
function showStarter(){const ov=document.createElement('div');ov.id='starter';
  ov.innerHTML='<div class="stBox"><h2>Pick your first creature!</h2><p>Play the games to unlock more creatures, patterns, extras and skills.</p><div class="stRow">'+
    E.STARTERS.map(sp=>{const n=STARTER_NAMES[sp];return '<button type="button" class="stCard" data-st="'+sp+'"><div class="stPic" id="st-'+sp+'">…</div><b>'+n[0]+'</b><span>'+n[1]+'</span><small>'+n[2]+'</small></button>';}).join('')+'</div></div>';
  document.body.appendChild(ov);
  E.STARTERS.forEach(sp=>E.whenModel(sp).then(()=>{const el=$('#st-'+sp);if(!el)return;const d=E.defaultCharacter(sp);d.seed=777;el.innerHTML='<img alt="" src="'+E.snapshot(d,320,240,.85)+'">';}));
  ov.addEventListener('click',e=>{const b=e.target.closest('[data-st]');if(!b)return;const sp=b.dataset.st;E.setStarter(sp);
    c=E.defaultCharacter(sp);c.name='';c.skills=['venom','tailwhip','megabite'].filter(k=>E.itemUnlocked('skills',k));
    ov.remove();buildSpecies();buildSkills();update(true);toast(STARTER_NAMES[sp][0]+' is yours! Save it and go play.');});}
if(!E.hasStarter())showStarter();

/* ---------- phone app (install + offline) ---------- */
if('serviceWorker' in navigator){navigator.serviceWorker.register('/games-sw.js',{scope:'/games/'}).catch(()=>{});}
(function(){
  const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone;
  if(standalone)return;
  const box=$('#installbox'),txt=$('#installtext'),btn=$('#installbtn');box.hidden=false;
  const ua=navigator.userAgent,ios=/iPhone|iPad|iPod/.test(ua)||(/Macintosh/.test(ua)&&'ontouchend' in document);
  if(ios)txt.innerHTML='On iPhone or iPad: open this page in <b>Safari</b>, tap the <b>Share</b> button (the square with an arrow), then <b>Add to Home Screen</b>.';
  else if(/Android/.test(ua))txt.innerHTML='On Android: tap <b>Install the app</b> below. If you do not see it, open the <b>⋮</b> menu in Chrome and choose <b>Add to Home screen</b> or <b>Install app</b>.';
  else txt.innerHTML='Open <b>jaysteenkamp.com/games/creature-lab</b> on your phone. On Android tap <b>Install the app</b>; on iPhone use Safari, tap <b>Share</b>, then <b>Add to Home Screen</b>.';
  let deferred=null;
  addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferred=e;btn.hidden=false;});
  btn.addEventListener('click',async()=>{if(!deferred)return;deferred.prompt();const r=await deferred.userChoice;if(r.outcome==='accepted'){box.hidden=true;toast('Installed! Look for Creature Lab on your home screen');}deferred=null;});
  addEventListener('appinstalled',()=>{box.hidden=true;});
})();

/* ---------- phone layout: move picker, stats and saved into tabs ---------- */
(function(){
  const mq=matchMedia(EMBED?'(max-width:820px),(orientation:landscape) and (max-height:520px)':'(max-width:820px)');
  const parts=[['.species','#pane-creature'],['#statsBox','#pane-stats'],['#savedBox','#pane-saved']].filter(([s])=>!(EMBED&&s==='#savedBox')).map(([s,p])=>{const el=$(s);return{el,pane:$(p),parent:el.parentNode,next:el.nextSibling};});
  function select(name){$('#tabs').querySelectorAll('button').forEach(x=>x.setAttribute('aria-selected',x.dataset.pane===name));document.querySelectorAll('.pane').forEach(p=>p.hidden=p.id!=='pane-'+name);}
  function apply(){
    if(mq.matches){parts.forEach(x=>x.pane.appendChild(x.el));select('creature');}
    else{parts.forEach(x=>x.parent.insertBefore(x.el,x.next&&x.next.parentNode===x.parent?x.next:null));const cur=$('#tabs [aria-selected=true]');if(!cur||cur.classList.contains('m-only'))select('colours');}
    fit();
  }
  mq.addEventListener('change',apply);apply();
  // picking a creature on phone: keep it in view
  $('#species').addEventListener('click',()=>{if(mq.matches)window.scrollTo({top:0,behavior:'smooth'});});
  // saving on phone: show it in the Saved tab
  $('#save').addEventListener('click',()=>{if(mq.matches&&c.name&&!EMBED)setTimeout(()=>select('saved'),50);});
})();

/* ---------- inside the game: My Creatures / Collection / Edit ---------- */
if(EMBED){
  const wrap=$('.wrap'),lab=$('.lab');
  const bar=document.createElement('div');bar.className='embedBar';
  bar.innerHTML='<button type="button" id="labBack">← Back to game</button><nav class="mainTabs" role="tablist">'+
    '<button type="button" data-main="mine">🎒 <span>My </span>Creatures</button><button type="button" data-main="artifacts">🎁 Artifacts<b class="badge" id="chestBadge" hidden></b></button><button type="button" data-main="collection">🏆 Collection</button><button type="button" data-main="edit">🎨 Edit</button></nav>';
  wrap.insertBefore(bar,wrap.firstChild);
  const mine=document.createElement('section');mine.id='mainMine';mine.className='box mainPane';
  mine.innerHTML='<div id="eggBox"></div><div class="mineTop"><h2>My creatures</h2><button type="button" class="big go" id="newC">＋ Design a new creature</button></div><p class="note">Tap a creature to play as it (⭐). Tap 🎨 Edit at the top to change it.</p>';
  const sb=$('#savedBox');sb.querySelector('h2').remove();sb.querySelector('.note').remove();sb.classList.remove('box');mine.appendChild(sb);
  const col=document.createElement('section');col.id='mainCollection';col.className='box mainPane';
  const artP=document.createElement('section');artP.id='mainArt';artP.className='box mainPane';
  wrap.insertBefore(mine,lab);wrap.insertBefore(artP,lab);wrap.insertBefore(col,lab);lab.classList.add('mainPane');lab.id='mainEdit';
  document.querySelector('#tabs [data-pane=saved]').remove();
  let shown=true,tab='edit';
  function setMain(t){tab=t;bar.querySelectorAll('[data-main]').forEach(b=>b.setAttribute('aria-selected',b.dataset.main===t));
    mine.hidden=t!=='mine';col.hidden=t!=='collection';artP.hidden=t!=='artifacts';if(t==='artifacts')buildArt();lab.hidden=t!=='edit';labPaused=!shown||t!=='edit';
    if(t==='collection')buildCollection();if(t==='mine')buildEgg();badge();if(t==='edit')requestAnimationFrame(fit);window.scrollTo(0,0);}
  bar.addEventListener('click',e=>{const b=e.target.closest('[data-main]');if(b)setMain(b.dataset.main);});
  // whatever is on the Edit screen is the creature you play with: save it (or update it) on the way back to the game
  function commitDraft(){if(tab!=='edit'||!c||!E.isUnlocked(c.species))return;const list=savedList();const look=x=>JSON.stringify([x.species,x.skin||'',x.colors,x.pattern,x.addons,x.tail,x.skills,x.name||'']);
    let i=c.id?list.findIndex(x=>x.id===c.id):-1;if(i<0){i=list.findIndex(x=>look(x)===look(c));if(i>=0)c.id=list[i].id;}
    if(!c.id)c.id='c'+Date.now().toString(36);c.stats=E.computeStats(c);const copy=JSON.parse(JSON.stringify(c));
    if(i>=0)list[i]=Object.assign(list[i],copy);else{copy.saved=new Date().toISOString();list.unshift(copy);if(list.length>24)list.length=24;}
    store(E.STORE_KEY,list);store(E.ACTIVE_KEY,copy);}
  const close=()=>{try{commitDraft();}catch(e){}shown=false;labPaused=true;parent.postMessage({type:'labClose'},location.origin);};
  $('#labBack').addEventListener('click',close);
  document.querySelectorAll('#play,.mplay').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();close();}));
  $('#newC').addEventListener('click',()=>{const sp=E.isUnlocked(c.species)?c.species:(E.getProgress().starter||'toonCobra');c=E.defaultCharacter(sp);firstView=true;update(true);setMain('edit');toast('Pick a creature, design it, then Save!');});
  // tapping a saved creature makes it the one you play with; stay on this page
  $('#saved').addEventListener('click',()=>setTimeout(renderSaved,0));
  const TAIL_IC={none:'〰️',club:'🔨',spear:'🔱',flame:'🔥',leaf:'🍃'};
  const ADD_IC={spikes:'🦔',horns:'🦏',crest:'👑',frill:'🌀',beard:'🧔',wings:'🪽',glow:'✨'};
  function buildEgg(){const st=E.featherState(),box=$('#eggBox');if(!box)return;if(st.hatched){box.innerHTML='';return;}
    const stage=st.since?Math.min(3,st.games):0;
    const slots=Object.keys(E.FEATHERS).map(k=>{const F=E.FEATHERS[k],ok=st.have.includes(k);return '<div class="fSlot'+(ok?' got':'')+'" title="'+F.goal+'"><img class="fIc" alt="" data-tro="'+k+'"><b>'+F.name+'</b><small>'+(ok?'Collected ✓':F.goal)+'</small></div>';}).join('');
    let msg,btn='';
    if(!st.since)msg='Collect all 5 celestial feathers to find the legendary golden egg.';
    else if(st.canHatch&&st.modelReady){msg='It\'s hatching!';btn='<button type="button" class="big go" id="hatchBtn">🐣 Hatch the egg!</button>';}
    else if(st.canHatch)msg='Something is moving inside… it will hatch very soon!';
    else msg='Play '+(E.EGG_GAMES-st.games)+' more game'+(E.EGG_GAMES-st.games>1?'s':'')+' and it will hatch. ('+st.games+' / '+E.EGG_GAMES+')';
    box.innerHTML='<div class="eggPanel'+(st.since?' found':'')+'"><div class="eggArt"><canvas class="eggCv"></canvas></div><div class="eggInfo"><h2>'+(st.since?'The Golden Egg':'A legendary secret')+'</h2><p>'+msg+'</p>'+btn+'<div class="fSlots">'+slots+'</div><p class="note">'+st.have.length+' of 5 feathers</p></div></div>';trophies(box);
    import('./trophy.js?v=2').then(T=>{const cv=box.querySelector('.eggCv');if(cv)T.viewTrophy(cv,'egg',{spin:st.since?.5:.25,fill:1.1});}).catch(()=>{});}
  function trophies(root){import('./trophy.js?v=2').then(T=>root.querySelectorAll('img[data-tro]').forEach(im=>T.trophyImage(im.dataset.tro).then(u=>{im.src=u;}))).catch(()=>{});}
  mine.addEventListener('click',e=>{if(!e.target.closest('#hatchBtn'))return;if(!E.hatchEgg())return;const ov=document.createElement('div');ov.className='hatchOv';
    ov.innerHTML='<div class="hatchEgg"><canvas class="hatchCv"></canvas></div><div class="hatchTxt"></div>';document.body.appendChild(ov);
    let ev=null;import('./trophy.js?v=2').then(T=>{ev=T.viewTrophy(ov.querySelector('.hatchCv'),'egg',{fill:1.6});}).catch(()=>{});
    setTimeout(()=>{ov.classList.add('crack');if(ev)ev.ready.then(()=>ev.play('hatch',true));},1500);setTimeout(()=>{ov.classList.add('burst');const d=E.defaultCharacter('gryff');d.seed=777;
      ov.querySelector('.hatchEgg').innerHTML='<img alt="" src="'+E.snapshot(d,420,300,.85)+'">';ov.querySelector('.hatchTxt').innerHTML='<b>Gryff hatched!</b><span>Legendary creature unlocked</span><small>Tap to meet him</small>';},3300);
    ov.addEventListener('click',()=>{if(!ov.classList.contains('burst'))return;ov.remove();buildSpecies();buildEgg();c=E.defaultCharacter('gryff');firstView=true;update(true);setMain('edit');});});
  /* ----- artifacts and chests ----- */
  function badge(){const n=E.artState().chests.length,b=$('#chestBadge');if(b){b.hidden=!n;b.textContent=n;}}
  function wearer(){const a=load(E.ACTIVE_KEY);return a&&E.SPECIES[a.species]?a:c;}
  function wear(k){const a=load(E.ACTIVE_KEY);const target=a&&E.SPECIES[a.species]?a:null;
    if(target){target.artifact=k;store(E.ACTIVE_KEY,target);const list=savedList();const i=list.findIndex(x=>x.id===target.id);if(i>=0){list[i].artifact=k;store(E.STORE_KEY,list);}if(c.id&&c.id===target.id)c.artifact=k;}
    else c.artifact=k;update(false,true);}
  function buildArt(){try{const na=E.checkArtifactGoals();if(na.length)setTimeout(()=>toast('🎁 New artifact: '+na.map(k=>E.ARTIFACTS[k].name).join(', ')+'!'),300);}catch(e){}const A=E.artState(),w=wearer(),wn=w.name||E.SPECIES[w.species].name,cur=w.artifact&&A.own[w.artifact]?w.artifact:null;
    const chests=A.chests.map((r,i)=>'<button type="button" class="chestCard r-'+r+'" data-open="'+i+'"><img alt="" data-chest="'+r+'"><b>'+E.RARITY[r].name+' chest</b><small>Tap to open</small></button>').join('');
    const cards=Object.keys(E.ARTIFACTS).map(k=>{const D=E.ARTIFACTS[k],R=E.RARITY[D.rarity],own=A.own[k]||0,on=cur===k;
      const lv=own?E.artLevel(k):0,mx=E.artMaxLevel(k),nx=own?E.artNext(k):null;
      let act='';if(own)act='<button type="button" class="artBtn'+(on?' on':'')+'" data-wear="'+k+'">'+(on?'✓ Wearing':'Wear it')+'</button>'+(nx?'<button type="button" class="artBtn dust sm" data-copy="'+k+'"'+(A.dust>=E.artCopyCost(k)?'':' disabled')+'>+1 copy · ✨ '+E.artCopyCost(k)+'</button>':'');
      else if(!D.goal)act='<button type="button" class="artBtn dust" data-buy="'+k+'"'+(A.dust>=R.cost?'':' disabled')+'>✨ '+R.cost+' dust</button>';
      const lvl=own&&mx>1?'<span class="alv">'+'★'.repeat(lv)+'<i>'+'★'.repeat(mx-lv)+'</i></span>'+(nx?'<span class="anext"><span><i style="width:'+Math.round(nx.have/nx.need*100)+'%"></i></span>'+nx.have+' / '+nx.need+' copies to Level '+nx.next+'</span>':lv>=mx?'<span class="anext max">MAX LEVEL</span>':''):'';
      return '<div class="artCard'+(own?'':' locked')+(on?' on':'')+'" style="--rc:'+R.color+'"><img alt="" src="'+E.artIcon(k)+'"><span class="rar">'+R.name+'</span><b>'+D.name+'</b>'+lvl+'<small>'+E.artDesc(k,lv)+'</small><em>'+(own?'Owned':'🔒 '+E.artHow(k))+'</em>'+act+'</div>';}).join('');
    artP.innerHTML='<div class="artHead"><h2>Artifacts</h2><div class="dustBox">✨ <b>'+A.dust+'</b> dust</div></div>'+
      '<p class="note">'+(cur?'<b>'+esc(wn)+'</b> is wearing <b>'+E.ARTIFACTS[cur].name+'</b>.':'Tap <b>Wear it</b> to give an artifact to <b>'+esc(wn)+'</b> (your ⭐ creature). One at a time!')+' Chests turn up in Open World and Endless Runner, and as rewards for good games. Collect doubles to level an artifact up to ★★★★★ (5 more for Level 2, 10 more for Level 3, then 15, then 20). Once maxed, doubles turn into dust. Beating a boss again levels up its artifact.</p>'+
      (cur?'<button type="button" class="artBtn" data-wear="">Take it off</button>':'')+
      (chests?'<h3 class="artSub">📦 Chests to open</h3><div class="chestRow">'+chests+'</div>':'')+
      '<h3 class="artSub">🎁 All artifacts <span>'+Object.keys(A.own).filter(k=>E.ARTIFACTS[k]).length+' / '+Object.keys(E.ARTIFACTS).length+'</span></h3><div class="artGrid">'+cards+'</div>';
    import('./trophy.js?v=2').then(T=>artP.querySelectorAll('img[data-chest]').forEach(im=>T.trophyImage('chest_'+im.dataset.chest,150,120).then(u=>{im.src=u;}))).catch(()=>{});badge();}
  artP.addEventListener('click',e=>{const wb=e.target.closest('[data-wear]');if(wb){wear(wb.dataset.wear||null);buildArt();toast(wb.dataset.wear?E.ARTIFACTS[wb.dataset.wear].name+' equipped!':'Artifact taken off');return;}
    const cb=e.target.closest('[data-copy]');if(cb&&!cb.disabled){const r=E.buyCopy(cb.dataset.copy);if(r){const n=E.ARTIFACTS[cb.dataset.copy].name;toast(r.levelUp?'⬆️ '+n+' reached Level '+r.level+'!':'+1 copy of '+n);buildArt();}return;}
    const bb=e.target.closest('[data-buy]');if(bb&&!bb.disabled){if(E.buyArtifact(bb.dataset.buy)){toast('✨ You made '+E.ARTIFACTS[bb.dataset.buy].name+'!');buildArt();}return;}
    const ob=e.target.closest('[data-open]');if(ob)openChestUI(+ob.dataset.open);});
  function openChestUI(i){const A=E.artState();const r=A.chests[i];if(!r)return;const ov=document.createElement('div');ov.className='chestOv';ov.style.setProperty('--rc',E.RARITY[r].color);
    ov.innerHTML='<canvas class="chestCv"></canvas><div class="chestTxt"><b>'+E.RARITY[r].name+' chest</b><span>Tap to open!</span></div>';document.body.appendChild(ov);
    let v=null,stage=0,res=null;import('./trophy.js?v=2').then(T=>{v=T.viewTrophy(ov.querySelector('.chestCv'),'chest_'+r,{fill:1.5,spin:.3});}).catch(()=>{});
    ov.addEventListener('click',()=>{if(stage===0){stage=1;res=E.openChest(i);if(!res){ov.remove();return;}ov.querySelector('.chestTxt span').textContent='…';
        if(v)v.ready.then(()=>{v.spin=0;v.play('shake',true);setTimeout(()=>v.play('open',true),800);});
        setTimeout(()=>{stage=2;const D=E.ARTIFACTS[res.key],R=E.RARITY[D.rarity];ov.style.setProperty('--rc',R.color);ov.classList.add('reveal');
          ov.querySelector('.chestTxt').innerHTML='<img class="prize" alt="" src="'+E.artIcon(res.key)+'"><span class="rar" style="color:'+R.color+'">'+R.name+'</span><b>'+D.name+'</b><span>'+D.desc+'</span>'+(res.dup?(res.levelUp?'<em class="new">⬆️ LEVEL UP! Level '+res.level+'</em>':res.dust?'<em>Already maxed: +'+res.dust+' ✨ dust</em>':'<em>+1 copy (Level '+res.level+')</em>'):'<em class="new">NEW!</em>')+'<small>Tap to continue</small>';},2100);return;}
      if(stage===2){ov.remove();buildArt();}});}
  function buildCollection(){
    const P=E.getProgress();let have=0,all=0;
    const item=(ok,ic,name,small,cls)=>{all++;if(ok)have++;return '<div class="colItem'+(ok?'':' locked')+(cls?' '+cls:'')+'"><span class="ci">'+(ok?ic:'🔒')+'</span><b>'+name+'</b><small>'+small+'</small></div>';};
    const sec=(title,html)=>{return '<section class="colSec"><h3>'+title+'</h3><div class="colGrid">'+html+'</div></section>';};
    let h0=have,a0=all;
    const sp=E.ORDER.map(k=>{const ok=E.itemUnlocked('species',k,P),secret=(k==='loki'||k==='gryff')&&!ok;all++;if(ok)have++;
      return '<div class="colCreature'+(ok?'':' locked')+(E.SPECIES[k].legendary?' legend':'')+'" data-sp="'+k+'"><div class="cimg" id="cc-'+k+'"></div><b>'+(ok?E.SPECIES[k].name:secret?'???':E.SPECIES[k].name)+'</b><small>'+(ok?'Unlocked ✓':'🔒 '+(secret?(k==='gryff'?'Legendary! Hatch the golden egg':'Secret! Beat the final boss'):E.goalText('species',k)))+'</small></div>';}).join('');
    const spCount=(have-h0)+' / '+(all-a0);
    const part=(title,type,keys,ic,nm,desc)=>{const h=have,a=all;const body=keys.map(k=>{const ok=E.itemUnlocked(type,k,P);return item(ok,ic(k),nm(k),ok?desc(k):E.goalText(type,k));}).join('');return sec(title+' <span>'+(have-h)+' / '+(all-a)+'</span>',body);};
    const pats=part('🎨 Patterns','patterns',Object.keys(E.PATTERNS),()=>'🎨',k=>E.PATTERNS[k]+(k==='knees'?' (tarantulas)':''),()=>'Unlocked ✓');
    const adds=part('✨ Extras','addons',Object.keys(E.ADDONS),k=>ADD_IC[k]||'✨',k=>E.ADDONS[k].name,k=>statText(E.ADDONS[k].stat));
    const tails=part('🦎 Tail tips','tails',Object.keys(E.TAILS),k=>TAIL_IC[k]||'〰️',k=>E.TAILS[k],()=>'Unlocked ✓');
    const skn=part('🎨 Skins','skins',Object.values(E.SKINS).flatMap(o=>Object.keys(o)),()=>'🎨',k=>E.SKINS[E.skinOwner(k)][k]+' <small style="display:inline">('+E.SPECIES[E.skinOwner(k)].name.split(' ')[0]+')</small>',()=>'Unlocked ✓');
    const sks=part('⚡ Skills','skills',Object.keys(E.SKILLS),k=>E.SKILLS[k].icon,k=>E.SKILLS[k].name,k=>E.SKILLS[k].desc);
    col.innerHTML='<div class="colHead"><h2>Collection</h2><div class="colTotal"><b>'+have+'</b> of '+all+' collected</div><div class="colBar"><i style="width:'+(have/all*100).toFixed(1)+'%"></i></div><p class="note">Play the games to unlock everything. Each locked item tells you how to earn it.</p></div>'+
      '<section class="colSec"><h3>🪶 Celestial Feathers <span>'+E.featherState().have.length+' / 5</span></h3><div class="colGrid">'+Object.keys(E.FEATHERS).map(k=>{const F=E.FEATHERS[k],ok=E.featherState().have.includes(k);return '<div class="colItem feath'+(ok?'':' locked')+'"><img class="ci" alt="" data-tro="'+k+'"><b>'+F.name+'</b><small>'+(ok?'Collected ✓':F.goal)+'</small></div>';}).join('')+'</div></section>'+
      '<section class="colSec"><h3>🐾 Creatures <span>'+spCount+'</span></h3><div class="colGrid creatures">'+sp+'</div></section>'+pats+skn+adds+tails+sks;
    trophies(col);let i=0;const next=()=>{if(i>=E.ORDER.length||col.hidden)return;const k=E.ORDER[i++];const d=E.defaultCharacter(k);d.seed=777;const el=$('#cc-'+k);if(el)el.innerHTML='<img alt="" src="'+(E.hasModel(k)?thumb(d,240,150):E.thumbUrl(k))+'">';setTimeout(next,16);};setTimeout(next,30);
  }
  col.addEventListener('click',e=>{const b=e.target.closest('.colCreature');if(!b)return;if(b.classList.contains('locked')){toast(b.querySelector('small').textContent);return;}
    const sp=b.dataset.sp;c=E.defaultCharacter(sp);c.name='';firstView=true;update(true);setMain('edit');toast('Design your '+E.SPECIES[sp].name+'!');});
  function open(t){shown=true;buildSpecies();buildSkills();update(true);renderSaved();
    setMain(t||(savedList().length?'mine':'edit'));if(!E.hasStarter()&&!$('#starter'))showStarter();}
  addEventListener('message',e=>{if(e.origin!==location.origin||!e.data)return;if(e.data.type==='labOpen')open(e.data.tab);});
  setMain(new URLSearchParams(location.search).get('tab')||(savedList().length?'mine':'edit'));
}
