/* Creature engine 3D: builds a creature from a character object with three.js.
   Shared by the Creature Lab and the game (phase 2). */
import * as THREE from './vendor/three.module.min.js';
import {GLTFLoader} from './vendor/GLTFLoader.js';
import {MeshoptDecoder} from './vendor/meshopt_decoder.module.js';
import * as SkeletonUtils from './vendor/SkeletonUtils.js';

/* ================= data ================= */
export const SPECIES = {
  gecko:{name:'Gecko',plan:'lizard',blurb:'Sticky toes. Climbs anything.',L:5.0,W:.42,H:.58,sway:.7,
    profile:[[0,0,0],[.02,.42,.30],[.06,.78,.55],[.11,.80,.58],[.15,.52,.46],[.22,.80,.74],[.38,.86,.78],[.46,.62,.56],[.54,.56,.50],[.75,.30,.26],[1,.02,.02]],
    side:1.05,legs:{front:.20,back:.44,len:1.25,thick:.28,toes:5,pads:true},eye:1.2,pupil:'slit',head:.15,
    colors:{body:'#c9a26a',belly:'#efe0bf',pattern:'#6f4524',eye:'#e8c547',accent:'#e86a2c'},pattern:'spots',
    stats:{speed:6,jump:4,strength:3,stealth:7,defense:3},tongue:'short'},
  tokay:{name:'Tokay Gecko',plan:'lizard',blurb:'Loud bark, big bite, super sticky feet.',L:5.4,W:.5,sway:.6,
    profile:[[0,0,0],[.02,.48,.36],[.06,.92,.66],[.12,.98,.72],[.16,.64,.55],[.23,.88,.8],[.38,.92,.82],[.46,.66,.6],[.54,.56,.5],[.76,.3,.26],[1,.03,.03]],
    side:1.15,legs:{front:.2,back:.44,len:1.25,thick:.3,toes:5,pads:true},eye:1.35,pupil:'slit',head:.16,
    colors:{body:'#6b82a3',belly:'#d9dee6',pattern:'#ec7a2e',eye:'#cdb43c',accent:'#ec7a2e'},pattern:'spots',
    stats:{speed:6,jump:4,strength:6,stealth:5,defense:4},tongue:'short'},
  chameleon:{name:'Chameleon',plan:'lizard',blurb:'Changes colour. Super long tongue.',L:4.6,W:.5,H:1.0,curl:true,
    profile:[[0,0,0],[.02,.50,.32],[.07,.95,.62],[.12,1.05,.60],[.15,.80,.55],[.22,1.20,.85],[.36,1.25,.90],[.46,.80,.60],[.54,.40,.36],[.75,.24,.22],[1,.08,.08]],
    side:.62,legs:{front:.21,back:.44,len:1.5,thick:.22,toes:2,mitten:true},eye:1.1,pupil:'turret',head:.16,casque:true,
    colors:{body:'#4fae4a',belly:'#bfe28a',pattern:'#2e7a3a',eye:'#7fcf5a',accent:'#f2c230'},pattern:'bands',
    stats:{speed:2,jump:3,strength:3,stealth:9,defense:4},tongue:'long'},
  bearded:{name:'Bearded Dragon',plan:'lizard',blurb:'Spiky beard. Desert tough.',L:5.2,W:.5,H:.62,sway:.6,
    profile:[[0,0,0],[.02,.45,.36],[.07,.85,.72],[.12,.95,.85],[.16,.75,.70],[.24,1.0,.85],[.40,1.05,.85],[.48,.62,.55],[.56,.40,.36],[.78,.20,.18],[1,.03,.03]],
    side:1.35,legs:{front:.20,back:.45,len:1.15,thick:.30,toes:5,claws:true},eye:.9,pupil:'round',head:.15,beard:true,sideSpikes:true,
    colors:{body:'#d8a35a',belly:'#f1d9a6',pattern:'#a8652c',eye:'#2b2b2b',accent:'#b47a3c'},pattern:'bands',
    stats:{speed:4,jump:3,strength:5,stealth:4,defense:7},tongue:'short'},
  komodo:{name:'Komodo Dragon',plan:'lizard',blurb:'Biggest lizard on Earth.',L:6.2,W:.52,H:.72,sway:.8,
    profile:[[0,0,0],[.03,.42,.32],[.08,.70,.58],[.13,.78,.70],[.17,.75,.72],[.25,.98,.92],[.40,1.0,.95],[.48,.70,.66],[.56,.55,.50],[.80,.26,.22],[1,.03,.03]],
    side:1.1,legs:{front:.21,back:.46,len:1.35,thick:.38,toes:5,claws:true},eye:.8,pupil:'round',head:.17,
    colors:{body:'#6e6a5a',belly:'#a49c84',pattern:'#4a463a',eye:'#c9a548',accent:'#c43d2c'},pattern:'speckles',
    stats:{speed:5,jump:2,strength:9,stealth:4,defense:6},tongue:'fork'},
  frilled:{name:'Frilled Lizard',plan:'lizard',blurb:'Pops a giant frill to scare enemies.',L:5.4,W:.42,H:.72,sway:.7,
    profile:[[0,0,0],[.02,.42,.32],[.07,.78,.60],[.12,.82,.64],[.15,.60,.50],[.22,.85,.72],[.38,.88,.75],[.46,.60,.52],[.55,.42,.38],[.78,.18,.16],[1,.02,.02]],
    side:1.0,legs:{front:.20,back:.44,len:1.45,thick:.25,toes:5,claws:true},eye:.95,pupil:'round',head:.15,frill:true,
    colors:{body:'#9a7a52',belly:'#d6c19a',pattern:'#5f4428',eye:'#e0a23a',accent:'#e25b2a'},pattern:'bands',
    stats:{speed:8,jump:4,strength:3,stealth:5,defense:5},tongue:'short'},
  croc:{name:'Crocodile',plan:'lizard',blurb:'Armoured jaws of the river.',L:6.8,W:.46,H:.5,sway:.9,
    profile:[[0,0,0],[.01,.22,.22],[.10,.30,.32],[.15,.50,.50],[.19,.62,.62],[.24,.92,.85],[.40,1.0,.9],[.48,.78,.70],[.56,.66,.58],[.80,.36,.30],[1,.04,.04]],
    side:1.45,legs:{front:.23,back:.47,len:1.0,thick:.36,toes:4,claws:true},eye:.75,pupil:'slit',head:.19,ridges:true,teeth:true,eyeTop:true,
    colors:{body:'#55693c',belly:'#c9c69a',pattern:'#33452a',eye:'#d6b23e',accent:'#8a9a3a'},pattern:'bands',
    stats:{speed:4,jump:1,strength:10,stealth:6,defense:9},tongue:'none'},
  python:{name:'Python',plan:'snake',blurb:'Strong squeeze. Silent hunter.',L:0,W:.37,widthK:[[0,.8],[.025,1.35],[.06,1.25],[.085,.9],[.12,1],[1,1]],
    ctrl:[[.4,.72,0],[0,.7,0],[-.35,.48,.05],[-.6,.14,.2],[-.95,0,.62],[-1.55,0,.88],[-2.15,0,.62],[-2.45,0,0],[-2.75,0,-.58],[-3.35,0,-.8],[-3.95,0,-.48],[-4.25,0,.08],[-4.45,0,.5]],
    profile:[[0,0,0],[.008,.40,.34],[.03,.66,.58],[.05,.56,.50],[.07,.52,.46],[.25,.95,.85],[.55,1.0,.9],[.85,.55,.5],[1,.04,.04]],
    side:1.05,eye:.75,pupil:'slit',head:.06,
    colors:{body:'#c3a46a',belly:'#efe3c4',pattern:'#5b3d22',eye:'#d9a441',accent:'#7a3b1e'},pattern:'diamonds',
    stats:{speed:3,jump:1,strength:9,stealth:7,defense:5},tongue:'fork'},
  cobra:{name:'Cobra',plan:'snake',blurb:'Spreads a hood. Spits venom.',L:0,W:.36,
    ctrl:[[.35,1.75,0],[.02,1.8,0],[-.22,1.65,0],[-.3,1.25,0],[-.3,.75,0],[-.38,.3,.1],[-.7,.03,.45],[-1.2,0,.6],[-1.7,0,.25],[-1.95,0,-.35],[-2.5,0,-.7],[-3.1,0,-.45],[-3.5,0,.1],[-3.8,0,.5]],
    profile:[[0,0,0],[.008,.42,.36],[.03,.70,.62],[.05,.62,.55],[.08,.75,.7],[.13,.8,.75],[.2,.85,.76],[.35,.95,.85],[.70,.80,.72],[1,.05,.05]],
    widthK:[[0,1],[.05,1],[.075,2.6],[.12,3.0],[.19,1.2],[.23,1],[1,1]],
    side:1.0,eye:.7,pupil:'round',head:.055,hood:true,
    colors:{body:'#2f2a24',belly:'#d8c79a',pattern:'#c9a64a',eye:'#d8c79a',accent:'#c9a64a'},pattern:'bands',
    stats:{speed:6,jump:1,strength:6,stealth:6,defense:4},tongue:'fork'},
  viper:{name:'Viper',plan:'snake',blurb:'Like a puff adder. Lightning-fast strike.',L:0,W:.42,
    ctrl:[[.45,.46,0],[.1,.48,0],[-.15,.32,.05],[-.32,.08,.2],[-.62,0,.56],[-1.12,0,.66],[-1.55,0,.3],[-1.78,0,-.25],[-2.12,0,-.6],[-2.62,0,-.62],[-2.95,0,-.22],[-3.05,0,.18]],
    profile:[[0,0,0],[.01,.38,.30],[.05,.62,.52],[.085,.5,.44],[.11,.48,.42],[.3,1.0,.9],[.6,1.05,.92],[.85,.55,.5],[1,.05,.05]],
    widthK:[[0,.8],[.03,1.7],[.07,1.8],[.1,.9],[.13,1],[1,1]],
    side:1.15,eye:.7,pupil:'slit',head:.1,
    colors:{body:'#a88a5c',belly:'#e8dcc0',pattern:'#2a2118',eye:'#c9a548',accent:'#d8b45a'},pattern:'chevrons',
    stats:{speed:7,jump:1,strength:7,stealth:8,defense:4},tongue:'fork'},
  treefrog:{name:'Tree Frog',plan:'frog',blurb:'Big red eyes. Sticky toe pads.',S:1.0,eye:1.25,pupil:'slit',pads:true,
    colors:{body:'#46b84a',belly:'#f3efd2',pattern:'#2b5fa8',eye:'#e63b2e',accent:'#f08a24'},pattern:'none',
    stats:{speed:5,jump:9,strength:2,stealth:6,defense:2},tongue:'long',gloss:.5},
  dartfrog:{name:'Poison Dart Frog',plan:'frog',blurb:'Tiny, bright and poisonous.',S:.9,eye:.95,pupil:'round',pads:false,
    colors:{body:'#1f62c9',belly:'#173f86',pattern:'#0b0f1a',eye:'#0b0f1a',accent:'#ffd23f'},pattern:'spots',
    stats:{speed:6,jump:7,strength:2,stealth:3,defense:8},tongue:'long',gloss:.9},
  redknee:{name:'Red-knee Tarantula',plan:'spider',blurb:'Hairy legs with orange knees.',S:1.0,
    colors:{body:'#1c1714',belly:'#2a211b',pattern:'#e86a1f',eye:'#0a0a0a',accent:'#e86a1f'},pattern:'knees',hair:'#b36a3a',
    stats:{speed:5,jump:3,strength:5,stealth:7,defense:6},tongue:'none'},
  goliath:{name:'Goliath Birdeater',plan:'spider',blurb:'The biggest spider in the world.',S:1.25,
    colors:{body:'#5a3f2c',belly:'#4a3324',pattern:'#8a6a52',eye:'#0a0a0a',accent:'#c99a70'},pattern:'none',hair:'#c9a585',
    stats:{speed:4,jump:2,strength:8,stealth:5,defense:7},tongue:'none'},
  blackspider:{name:'Black Tarantula',plan:'spider',blurb:'Velvet black. Hides in the dark.',S:1.05,
    colors:{body:'#141416',belly:'#1d1d21',pattern:'#3a3a44',eye:'#0a0a0a',accent:'#6b6b7a'},pattern:'none',hair:'#4a4a55',
    stats:{speed:6,jump:3,strength:5,stealth:9,defense:5},tongue:'none'}
};
// only the cartoon creatures are playable (the older realistic ones were retired)
export const ORDER=['toonCobra','toonChameleon','toonFrog','bunny','gecko','axolotl','spike','fox','jerry','snips','goat','panda','turtle','chomper','rhino','phoenix','tigress','gryff','loki','mantis'];
// Pip: a friendly cartoon cobra (its own 3D model; drawn version falls back to the cobra body)
SPECIES.toonCobra={...SPECIES.cobra,name:'Pip the Cobra',blurb:'A friendly cartoon cobra with big eyes. Four skins to collect!',ownCoat:true,
  colors:{body:'#b07a4a',belly:'#f0d9a8',pattern:'#5a3a22',eye:'#9a4f1c',accent:'#e2b65a'},pattern:'none'};
SPECIES.toonChameleon={...SPECIES.chameleon,name:'Cam the Chameleon',blurb:'A friendly cartoon chameleon with a curly tail.',toon:true,
  colors:{body:'#3fb03f',belly:'#97cd55',pattern:'#1b6a2e',eye:'#c4581c',accent:'#e3ee8e'},pattern:'none'};
SPECIES.toonFrog={...SPECIES.treefrog,name:'Larry the Frog',blurb:'A happy cartoon frog with a big croak.',toon:true,
  colors:{body:'#a6cf2e',belly:'#f5f2d0',pattern:'#1f6b2a',eye:'#c07a14',accent:'#d8e85a'},pattern:'none'};
// Loki the Boston Terrier: the Open World's main boss, unlocked as a character by beating him. He keeps his own tuxedo coat.
SPECIES.loki={...SPECIES.bearded,name:'Loki',blurb:'The Boston Terrier boss. You beat him, now he is on your team!',locked:true,ownCoat:true,beard:false,frill:false,
  colors:{body:'#25262e',belly:'#f4f2ee',pattern:'#25262e',eye:'#7a3a14',accent:'#f0a8b8'},pattern:'none'};
/* ================= progress: what the player has unlocked =================
   You start by picking one of three starters. Everything else is earned by playing:
   world = best level in Open World, runner / hunt = best score, wins = battle matches won, boss = beat Loki. */
export const PROGRESS_KEY='jsgames.progress';
export const STARTERS=['toonCobra','toonChameleon','toonFrog'];
export const GOALS={
  species:{toonCobra:['runner',300],toonChameleon:['world',6],toonFrog:['hunt',200],
    mantis:['mantisStage',3],tigress:['iceboss',1],bunny:['hunt',250],axolotl:['world',20],fox:['world',28],gecko:['hunt',150],spike:['runner',1500],jerry:['world',15],snips:['wins',4],phoenix:['world',45],goat:['runner',1000],panda:['wins',5],turtle:['world',35],rhino:['world',30],gryff:['hatched',1],chomper:['world',40],
    
    loki:['boss',1]},
  patterns:{stripe:['runner',300],knees:['world',15],diamonds:['world',12],chevrons:['hunt',400],speckles:['wins',2],tiger:['world',25]},
  addons:{spikes:['world',5],horns:['wins',1],crest:['runner',600],frill:['world',18],beard:['hunt',500],wings:['world',35],glow:['runner',2000]},
  tails:{spear:['world',10],leaf:['hunt',300],club:['wins',2],flame:['runner',1200]},
  skins:{mantisorchid:['mantisStage',3],obsidianking:['mantisStage',3],sunrise:['wins',10],tigmidnight:['hunt',600],frost:['hunt',500],eclipse:['wins',8],aureate:['world',55],arctic:['runner',900],foxmidnight:['wins',5],ocean:['hunt',450],volcanic:['wins',7],cinnamon:['world',18],midnight:['runner',1200],charcoal:['wins',4],alpine:['hunt',400],bubblegum:['runner',700],nebula:['world',25],glacier:['hunt',350],obsidian:['wins',6],maple:['world',12],moon:['wins',3],sand:['runner',600],emerald:['hunt',300],royal:['wins',5],ember:['world',20],jade:['world',8],lagoon:['hunt',250],mango:['runner',800],leopard:['wins',3],galaxy:['world',30]},
  skills:{pounce:['world',8],groundpound:['runner',800],burrow:['hunt',450],shellspin:['world',32],icebreath:['wins',6],sandtornado:['world',42],climb:['world',14],camo:['hunt',350],dash:['runner',500],armour:['wins',1],fire:['world',20],glide:['runner',1000],web:['hunt',700],nightvision:['wins',4]}};
const GOAL_TEXT={mantisStage:v=>'Beat the Angry Mantis King (Main Boss stage 3)',iceboss:v=>'Beat the Celestial Tigress in the Ice world',world:v=>`Reach level ${v} in Open World`,runner:v=>`Score ${v.toLocaleString()} in Endless Runner`,hunt:v=>`Score ${v} in Bug Hunt`,wins:v=>`Win ${v} battle${v>1?'s':''}`,boss:()=>'Beat Loki, the Open World boss',hatched:()=>'Hatch the golden egg'};
const LABELS={species:k=>SPECIES[k]&&SPECIES[k].name,patterns:k=>PATTERNS[k],addons:k=>ADDONS[k]&&ADDONS[k].name,tails:k=>TAILS[k],skins:k=>{const sp=skinOwner(k);return sp?SKINS[sp][k]+' skin for '+SPECIES[sp].name.split(' ')[0]:k;},skills:k=>SKILLS[k]&&SKILLS[k].name};
export function getProgress(){let p=null;try{p=JSON.parse(localStorage.getItem(PROGRESS_KEY));}catch(e){}
  if(!p||p.v!==2){ // first time on this version: start everyone fresh (v2: fresh start on 26 Dec 2026)
    try{['jsgames.creatures','jsgames.activeCreature','jsgames.draft','jsgames.unlocks','jsgames.best.runner','jsgames.best.grow','jsgames.best.hunt','jsgames.best.battle'].forEach(k=>localStorage.removeItem(k));}catch(e){}
    p={v:2,starter:null,stats:{world:0,runner:0,hunt:0,wins:0,boss:0}};try{localStorage.setItem(PROGRESS_KEY,JSON.stringify(p));}catch(e){}}
  p.stats=Object.assign({world:0,runner:0,hunt:0,wins:0,boss:0},p.stats||{});return p;}
function saveProgress(p){try{localStorage.setItem(PROGRESS_KEY,JSON.stringify(p));}catch(e){}}
/* ---------- worlds: each has its own boss; beating it opens the next world for everyone ---------- */
export const WORLDS=[
  {key:'forest',name:'Forest',icon:'🌲',boss:'loki',bossName:'Loki',bossTitle:'The Boston Terrier',sky:'day',hp:1,spd:1,shout:'WOOF!',desc:'Where it all began. Grow from a tiny hatchling to Forest King.'},
  {key:'safari',name:'Safari',icon:'🦒',boss:'rhino',bossName:'Rocco',bossTitle:'The Stone Guardian',sky:'safari',hp:1.3,spd:1.05,shout:'STOMP!',desc:'Golden grass, twisted trees and a rhino made of stone.'},
  {key:'amazon',name:'Amazon',icon:'🌴',boss:'turtle',bossName:'Old Shellby',bossTitle:'The Ancient Shell',sky:'amazon',hp:1.6,spd:1,shout:'SHELL SLAM!',desc:'A deep green jungle with glowing mushrooms.'},
  {key:'desert',name:'Desert',icon:'🏜️',boss:'phoenix',bossName:'Blaze',bossTitle:'Rising from the Sands',sky:'desert',hp:1.9,spd:1.1,shout:'FIRE BURST!',desc:'Hot sand, stone spires and a bird of fire.'},
  {key:'ice',name:'Ice',icon:'❄️',boss:'tigress',bossName:'Celestial Tigress',bossTitle:'Queen of the Stars',sky:'ice',hp:2.3,spd:1.15,shout:'ROAR!',desc:'A frozen land under the stars.'}];
function wdata(p){p.worlds=p.worlds||{};p.worlds.beaten=p.worlds.beaten||{};p.worlds.stars=p.worlds.stars||{};return p.worlds;}
export function worldBeaten(k,p){p=p||getProgress();if(k==='forest'&&(p.stats.boss||0)>=1)return true;return !!(p.worlds&&p.worlds.beaten&&p.worlds.beaten[k]);}
export function worldOpen(i,p){p=p||getProgress();if(typeof i==='string')i=WORLDS.findIndex(w=>w.key===i);if(i<=0)return true;return worldBeaten(WORLDS[i-1].key,p);}
export function worldStars(sp,k,p){p=p||getProgress();const st=p.worlds&&p.worlds.stars&&p.worlds.stars[sp]&&p.worlds.stars[sp][k];return st?st.slice():[false,false,false];}
const MB_BASE={key:'throne',name:'Mantis Throne',icon:'👑',boss:'mantis',sky:'dusk',flavor:'amazon',shout:'KNEEL!',main:true};
export const MAIN_STAGES=[
  {...MB_BASE,stage:1,bossName:'Mantis King',bossTitle:'Ruler of All Bugs',hp:3,spd:1.15,tempo:1,skin:null},
  {...MB_BASE,stage:2,bossName:'Orchid Mantis King',bossTitle:'The King Returns',hp:3.8,spd:1.22,tempo:1.25,skin:'mantisorchid',shout:'BOW DOWN!'},
  {...MB_BASE,stage:3,bossName:'Angry Mantis King',bossTitle:'Fury of the Throne',hp:4.8,spd:1.3,tempo:1.5,skin:'obsidianking',angry:true,shout:'KNEEL!!'}];
export const MAIN_BOSS=MAIN_STAGES[0];
export function mantisStage(p){p=p||getProgress();return Math.max(p.stats.mantisStage||0,(p.stats.mantis||0)>=1?1:0);}
export function nextMantisStage(p){return Math.min(3,mantisStage(p)+1);}
export function allWorldsBeaten(p){p=p||getProgress();return WORLDS.every(w=>worldBeaten(w.key,p));}
// a boss was beaten: returns what's new so the results screen can celebrate it
export const BOSS_ART={forest:'lokis_collar',amazon:'ancient_shell',desert:'phoenix_feather',ice:'celestial_claw'};
export function recordWorldWin(k,sp,o){const p=getProgress();const W=wdata(p);const wasBeaten=worldBeaten(k,p);const i=WORLDS.findIndex(w=>w.key===k);
  const bossWasOpen=itemUnlocked('species',WORLDS[i].boss,p);W.beaten[k]=true;
  const st=(W.stars[sp]=W.stars[sp]||{})[k]||[false,false,false];const got=[true,!!o.flawless,!!o.fast];let newStars=0;for(let j=0;j<3;j++){if(got[j]&&!st[j]){st[j]=true;newStars++;}}W.stars[sp][k]=st;
  saveProgress(p);const next=WORLDS[i+1];
  return{newStars,stars:st.slice(),firstWin:!wasBeaten,openedWorld:!wasBeaten&&next?next:null,bossJoined:!bossWasOpen?WORLDS[i].boss:null};}
export function totalStars(p){p=p||getProgress();let n=0;const S=(p.worlds&&p.worlds.stars)||{};for(const sp in S)for(const k in S[sp])n+=S[sp][k].filter(Boolean).length;return n;}
export function setStarter(sp){const p=getProgress();if(!p.starter){p.starter=sp;saveProgress(p);}}
export function hasStarter(){return !!getProgress().starter;}
export function itemUnlocked(type,key,p){p=p||getProgress();if(type==='species'&&key===p.starter)return true;if(type==='species'){const w=WORLDS.find(w=>w.boss===key);if(w&&w.key!=='forest'&&worldBeaten(w.key,p))return true;}const g=GOALS[type]&&GOALS[type][key];if(!g)return true;return (p.stats[g[0]]||0)>=g[1];}
export function goalText(type,key){const g=GOALS[type]&&GOALS[type][key];return g?GOAL_TEXT[g[0]](g[1]):'';}
export function isUnlocked(sp){return itemUnlocked('species',sp);}
export function openOrder(){return ORDER.filter(isUnlocked);}
// record a result; returns the names of anything that just got unlocked
export function recordStat(stat,value,add){const p=getProgress();const before=JSON.parse(JSON.stringify(p));
  p.stats[stat]=add?(p.stats[stat]||0)+value:Math.max(p.stats[stat]||0,value);saveProgress(p);
  const fresh=[];for(const type in GOALS)for(const k in GOALS[type]){if(!itemUnlocked(type,k,before)&&itemUnlocked(type,k,p))fresh.push({type,key:k,name:LABELS[type](k)});}
  return fresh;}
export function unlock(sp){if(sp==='loki')recordStat('boss',1);}
/* ---------- artifacts and chests ---------- */
export const RARITY={common:{name:'Common',color:'#5fd35f',dust:5,cost:30},rare:{name:'Rare',color:'#4aa8ff',dust:10,cost:60},epic:{name:'Epic',color:'#b06cff',dust:20,cost:120},legendary:{name:'Legendary',color:'#ffc83a',dust:40,cost:250},mythic:{name:'Mythic',color:'#ff4fa0',dust:80,cost:9999}};
export const ARTIFACTS={
  lucky_clover:{name:'Lucky Clover',rarity:'common',desc:'+20% growth from every meal in Open World'},
  swift_feather:{name:'Swift Feather',rarity:'common',desc:'+10% speed'},
  shell_charm:{name:'Shell Charm',rarity:'common',desc:'Take 20% less damage'},
  bug_magnet:{name:'Bug Magnet',rarity:'rare',desc:'Bugs and small prey drift towards you'},
  sand_hourglass:{name:'Sand Hourglass',rarity:'rare',desc:'Skills recharge 25% faster'},
  thunder_fang:{name:'Thunder Fang',rarity:'rare',desc:'Bites and attacks do 25% more damage'},
  frost_crystal:{name:'Frost Crystal',rarity:'epic',desc:'Your bites freeze enemies for a moment'},
  shadow_cloak:{name:'Shadow Cloak',rarity:'epic',desc:'Bigger creatures notice you much later'},
  phoenix_ember:{name:'Phoenix Ember',rarity:'legendary',desc:'Once per game, come back to life'},
  lokis_collar:{name:"Loki's Collar",rarity:'legendary',desc:'A big bark knocks nearby enemies away every few seconds',goal:{stat:'boss',v:1,text:'Beat Loki in Open World'}},
  thorn_crown:{name:'Thorns Aura',rarity:'legendary',desc:'Golden thorns hurt any creature that comes close',goal:{stat:'wins',v:8,text:'Win 8 battles'}},
  jungle_vine:{name:'Jungle Vine',rarity:'rare',emoji:'🌿',desc:'Slowly heal while you play'},
  rhino_horn:{name:'Rhino Horn',rarity:'epic',emoji:'🦏',desc:'Bites hit 15% harder and knock enemies back'},
  sun_stone:{name:'Sun Stone',rarity:'epic',emoji:'☀️',desc:'Every few seconds a burst of sunlight burns enemies around you'},
  frost_fang:{name:'Frost Fang',rarity:'epic',emoji:'🧊',desc:'Bites do 20% more damage and freeze enemies for longer'},
  ancient_shell:{name:'Ancient Shell',rarity:'legendary',emoji:'🐢',desc:'Take 40% less damage and never get knocked back',goal:{world:'amazon',text:'Beat Old Shellby in the Amazon'}},
  phoenix_feather:{name:'Phoenix Feather',rarity:'legendary',emoji:'🪶',desc:'Skills recharge 40% faster. When your health gets low, burst into flames',goal:{world:'desert',text:'Beat Blaze in the Desert'}},
  celestial_claw:{name:'Celestial Claw',rarity:'legendary',emoji:'✨',desc:'Every 5th bite is a star strike: triple damage and a stun',goal:{world:'ice',text:'Beat the Celestial Tigress'}},
  mantis_crown:{name:'Mantis Crown',rarity:'mythic',emoji:'👑',desc:'Faster, stronger and tougher: +15% speed, +25% damage, 25% less damage taken',goal:{stat:'mantis',v:1,text:'Beat the Mantis King'}}};
const ART_RGB={common:['#5fd35f','#1e5a22'],rare:['#4aa8ff','#173a6a'],epic:['#b06cff','#3e1a6a'],legendary:['#ffc83a','#6a4410'],mythic:['#ff4fa0','#5a0e36']};
// artifacts without painted icons yet get a stand-in: their emoji on a gem of their rarity colour
export function artIcon(k){const A=ARTIFACTS[k];if(A&&A.emoji){const c=ART_RGB[A.rarity]||ART_RGB.common;
  return 'data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><defs><radialGradient id="g" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="${c[0]}"/><stop offset="1" stop-color="${c[1]}"/></radialGradient></defs><path d="M64 6 118 40 104 108 24 108 10 40Z" fill="url(#g)" stroke="#fff" stroke-opacity=".55" stroke-width="4"/><text x="64" y="86" font-size="58" text-anchor="middle">${A.emoji}</text></svg>`);}
  return new URL('icons/art_'+k+'.webp',import.meta.url).href;}
function artData(p){p.art=p.art||{};p.art.own=p.art.own||{};p.art.dust=p.art.dust||0;p.art.chests=p.art.chests||[];return p.art;}
export function artState(){const p=getProgress();return JSON.parse(JSON.stringify(artData(p)));}
/* artifact levels: doubles make an artifact stronger. Copies owned -> level 1..5 */
export const ART_LEVELS=[1,6,16,31,51];
export function artMaxLevel(k){if(k==='mantis_crown')return 3;const A=ARTIFACTS[k];return A&&A.rarity==='mythic'?1:5;}
export function artLevel(k,p){p=p||getProgress();const n=(artData(p).own[k])||0;if(!n)return 0;if(k==='mantis_crown')return Math.max(1,Math.min(3,mantisStage(p)));let lv=0;for(let i=0;i<ART_LEVELS.length;i++)if(n>=ART_LEVELS[i])lv=i+1;return Math.min(lv,artMaxLevel(k));}
export function artNext(k,p){if(k==='mantis_crown')return null;p=p||getProgress();const n=(artData(p).own[k])||0,lv=artLevel(k,p);if(!n||lv>=artMaxLevel(k))return null;return{have:n-ART_LEVELS[lv-1],need:ART_LEVELS[lv]-ART_LEVELS[lv-1],next:lv+1};}
// the description with the real numbers for its level
export function artDesc(k,lv){const A=ARTIFACTS[k];if(!A)return '';lv=Math.max(1,lv||1);const K=1+(lv-1)*.2,Kd=1+(lv-1)*.1,r=v=>Math.round(v);
  if(k==='mantis_crown'){const s=Math.min(3,lv),b=(s-1)*5;return `Faster, stronger and tougher: +${15+b}% speed, +${25+b}% damage, ${25+b}% less damage taken`+(s<3?` (beat the ${MAIN_STAGES[s].bossName} for ${'★'.repeat(s+1)})`:'');}
  const D={lucky_clover:`+${r(20*K)}% growth from every meal in Open World`,swift_feather:`+${r(10*K)}% speed`,shell_charm:`Take ${r(20*Kd)}% less damage`,
    sand_hourglass:`Skills recharge ${r(25*K)}% faster`,thunder_fang:`Bites and attacks do ${r(25*K)}% more damage`,rhino_horn:`Bites hit ${r(15*K)}% harder and knock enemies back`,
    ancient_shell:`Take ${r(40*Kd)}% less damage and never get knocked back`,phoenix_feather:`Skills recharge ${r(40*Kd)}% faster. When your health gets low, burst into flames`,
    celestial_claw:`Every 5th bite is a star strike: ${(3*Kd).toFixed(1).replace('.0','')}x damage and a stun`,jungle_vine:`Heal ${(1.2*K).toFixed(1)}% of your health every second`};
  return D[k]||(lv>1?A.desc+` (Level ${lv}: ${r((K-1)*100)}% stronger)`:A.desc);}
export function artCopyCost(k){return Math.round(RARITY[ARTIFACTS[k].rarity].cost*.5);}
// one more copy of an artifact you own: levels it up, or turns into dust once it's maxed
function addCopy(a,p,k){const before=artLevel(k,p);if(before>=artMaxLevel(k)){const d=RARITY[ARTIFACTS[k].rarity].dust;a.dust+=d;return{dust:d,level:before,levelUp:false};}
  a.own[k]=(a.own[k]||0)+1;const after=artLevel(k,p);return{dust:0,level:after,levelUp:after>before};}
export function buyCopy(k){if(k==='mantis_crown')return null;const p=getProgress();const a=artData(p);if(!a.own[k]||artLevel(k,p)>=artMaxLevel(k))return null;const cost=artCopyCost(k);if(a.dust<cost)return null;a.dust-=cost;const r=addCopy(a,p,k);saveProgress(p);return r;}
// beating a boss again gives another copy of that boss's artifact
export function bossCopy(k){const p=getProgress();const a=artData(p);if(!ARTIFACTS[k]||!a.own[k])return null;const r=addCopy(a,p,k);saveProgress(p);return Object.assign({key:k},r);}
export function ownsArtifact(k,p){p=p||getProgress();return !!(artData(p).own[k]);}
export function addChest(rarity){const p=getProgress();const a=artData(p);a.chests.push(rarity);if(a.chests.length>30)a.chests.shift();saveProgress(p);}
const DROPS={common:[['common',85],['rare',15]],rare:[['common',30],['rare',60],['epic',10]],epic:[['rare',40],['epic',60]],legendary:[['epic',60],['legendary',40]]};
function pick(tbl){let r=Math.random()*tbl.reduce((s,x)=>s+x[1],0);for(const [k,w] of tbl){if((r-=w)<=0)return k;}return tbl[0][0];}
const chestable=r=>Object.keys(ARTIFACTS).filter(k=>ARTIFACTS[k].rarity===r&&!ARTIFACTS[k].goal);
// open the chest at index i: returns {chest,key,dup,dust}
export function openChest(i){const p=getProgress();const a=artData(p);if(i<0||i>=a.chests.length)return null;const chest=a.chests.splice(i,1)[0];
  const r=pick(DROPS[chest]);const list=chestable(r);const fresh=list.filter(k=>!a.own[k]);const pool=(fresh.length&&Math.random()<.7)?fresh:list;const key=pool[Math.floor(Math.random()*pool.length)];
  const dup=!!a.own[key];let res;if(dup)res=addCopy(a,p,key);else{a.own[key]=1;res={dust:0,level:1,levelUp:false};}saveProgress(p);return{chest,key,dup,dust:res.dust,level:res.level,levelUp:res.levelUp};}
export function buyArtifact(k){const p=getProgress();const a=artData(p);const A=ARTIFACTS[k];if(!A||A.goal||a.own[k])return false;const c=RARITY[A.rarity].cost;if(a.dust<c)return false;a.dust-=c;a.own[k]=1;saveProgress(p);return true;}
// artifacts earned by goals: returns the keys that are new
export function checkArtifactGoals(){const p=getProgress();const a=artData(p);const fresh=[];for(const k in ARTIFACTS){const g=ARTIFACTS[k].goal;if(g&&!a.own[k]&&(g.world?worldBeaten(g.world,p):(p.stats[g.stat]||0)>=g.v)){a.own[k]=1;fresh.push(k);}}if(fresh.length)saveProgress(p);return fresh;}
export function artHow(k){const A=ARTIFACTS[k];return A.goal?A.goal.text+(A.goal.world&&WORLDS.find(w=>w.key===A.goal.world&&w.soon)?' (coming soon)':''):(A.rarity==='legendary'?'Found in legendary chests':'Found in chests');}

/* ---------- celestial feathers and the golden egg (the legendary Gryff) ---------- */
export const FEATHERS={
  forest:{name:'Forest Feather',icon:'🌍',goal:'Beat Loki in Open World',test:p=>(p.stats.boss||0)>=1},
  wind:{name:'Wind Feather',icon:'🏃',goal:'Score 3,000 in Endless Runner',test:p=>(p.stats.runner||0)>=3000},
  hunter:{name:'Hunter Feather',icon:'🐛',goal:'Score 400 in Bug Hunt',test:p=>(p.stats.hunt||0)>=400},
  champion:{name:'Champion Feather',icon:'⚔️',goal:'Win 2 battles in a row',test:p=>(p.stats.streak||0)>=2},
  collector:{name:'Collector Feather',icon:'🏆',goal:'Unlock 5 creatures',test:p=>ORDER.filter(k=>k!=='gryff'&&itemUnlocked('species',k,p)).length>=5}};
export const EGG_GAMES=3;
export function featherState(p){p=p||getProgress();const have=Object.keys(FEATHERS).filter(k=>FEATHERS[k].test(p));
  const e=p.egg||{};return{have,all:have.length===Object.keys(FEATHERS).length,games:e.games||0,since:!!e.since,hatched:!!(p.stats.hatched),canHatch:!!e.since&&(e.games||0)>=EGG_GAMES&&!p.stats.hatched,modelReady:!!MODEL_FILES.gryff};}
// battles: keep a win streak
export function battleResult(won){const p=getProgress();p.stats.streakNow=won?(p.stats.streakNow||0)+1:0;p.stats.streak=Math.max(p.stats.streak||0,p.stats.streakNow);saveProgress(p);}
// call once when a game ends: counts towards hatching, and returns feathers earned since last time
export function afterGame(){const p=getProgress();p.egg=p.egg||{};p.seenFeathers=p.seenFeathers||[];
  let cracked=false;if(p.egg.since&&!p.stats.hatched&&(p.egg.games||0)<EGG_GAMES){p.egg.games=(p.egg.games||0)+1;cracked=true;}
  const st=featherState(p),fresh=st.have.filter(k=>!p.seenFeathers.includes(k));p.seenFeathers=st.have.slice();
  let eggNew=false;if(st.all&&!p.egg.since){p.egg.since=Date.now();p.egg.games=0;eggNew=true;}
  saveProgress(p);return{fresh,count:st.have.length,eggNew,cracked,games:p.egg.games||0,ready:!!p.egg.since&&(p.egg.games||0)>=EGG_GAMES&&!p.stats.hatched};}
export function hatchEgg(){const p=getProgress();const st=featherState(p);if(!st.canHatch||!st.modelReady)return false;p.stats.hatched=1;saveProgress(p);return true;}
export function featherSvg(cls){return '<svg class="'+(cls||'feather')+'" viewBox="0 0 60 120" aria-hidden="true"><defs><linearGradient id="fg'+(cls||'')+'" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff6c2"/><stop offset=".45" stop-color="#ffd447"/><stop offset="1" stop-color="#e09a12"/></linearGradient></defs>'+
  '<path d="M30 4 C52 22 56 58 40 88 L33 100 L27 100 L20 88 C4 58 8 22 30 4Z" fill="url(#fg'+(cls||'')+')" stroke="#b97a08" stroke-width="2"/>'+
  '<path d="M30 10 L30 116" stroke="#9a6206" stroke-width="2.4" stroke-linecap="round"/>'+
  [24,36,48,60,72].map(y=>'<path d="M30 '+y+' L'+(14+y*.05)+' '+(y+10)+' M30 '+y+' L'+(46-y*.05)+' '+(y+10)+'" stroke="#c98a0c" stroke-width="1.4" opacity=".7"/>').join('')+
  '<circle cx="24" cy="30" r="3" fill="#fff" opacity=".8"/></svg>';}
export function eggSvg(stage,cls){stage=stage||0;const cr=['','M42 40 L50 52 L44 60','M42 40 L50 52 L44 60 L54 70 M70 48 L62 58 L68 66','M42 40 L50 52 L44 60 L54 70 L48 82 M70 48 L62 58 L68 66 L60 76 M30 66 L38 72'];
  return '<svg class="'+(cls||'egg')+'" viewBox="0 0 100 120" aria-hidden="true"><defs><radialGradient id="eg'+stage+'" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff8d0"/><stop offset=".4" stop-color="#ffd447"/><stop offset="1" stop-color="#c47f06"/></radialGradient></defs>'+
  '<ellipse cx="50" cy="66" rx="36" ry="48" fill="url(#eg'+stage+')" stroke="#a86a04" stroke-width="2.5"/>'+
  '<path d="M26 60 Q50 52 74 60 M24 78 Q50 70 76 78" stroke="#fff3a8" stroke-width="3" fill="none" opacity=".55"/>'+
  (cr[Math.min(3,stage)]?'<path d="'+cr[Math.min(3,stage)]+'" stroke="#5a3400" stroke-width="2.6" fill="none" stroke-linejoin="round"/>':'')+
  '<ellipse cx="38" cy="42" rx="7" ry="11" fill="#fff" opacity=".55"/></svg>';}
// make a creature use only things the player has unlocked (its species' own natural features are always allowed)
export function allowedCharacter(c){if(!c)return c;const S=SPECIES[c.species],p=getProgress();
  if(c.pattern&&c.pattern!==S.pattern&&!itemUnlocked('patterns',c.pattern,p))c.pattern=S.pattern||'none';
  for(const a in c.addons)if(c.addons[a]&&!((a==='frill'&&S.frill)||(a==='beard'&&S.beard))&&!itemUnlocked('addons',a,p))c.addons[a]=false;
  if(c.tail&&c.tail!=='none'&&!itemUnlocked('tails',c.tail,p))c.tail='none';
  if(c.skin&&!itemUnlocked('skins',c.skin,p))c.skin=defaultSkin(c.species);
  if(c.artifact&&!ownsArtifact(c.artifact,p))c.artifact=null;
  c.skills=(c.skills||[]).filter(k=>itemUnlocked('skills',k,p));return c;}
SPECIES.jerry={...SPECIES.redknee,name:'Jerry the Tarantula',blurb:'A fuzzy cartoon tarantula with big shiny eyes.',ownCoat:true,
  colors:{body:'#22253a',belly:'#141420',pattern:'#f08a24',eye:'#1a1a22',accent:'#f08a24'},pattern:'none'};
SPECIES.gecko={...SPECIES.tokay,name:'Gus the Gecko',blurb:'A happy cartoon gecko with sticky toes. Six skins to collect!',ownCoat:true,
  colors:{body:'#7cc7e6',belly:'#eef3ef',pattern:'#f08a5a',eye:'#c08a2a',accent:'#f08a5a'},pattern:'none'};
// species that swap whole painted skins instead of recolouring
export const SKINS={gecko:{tokay:'Tokay',jade:'Jade',lagoon:'Lagoon',mango:'Mango',leopard:'Leopard',galaxy:'Galaxy'},spike:{sandy:'Sandy',ember:'Ember'},phoenix:{solar:'Solar',frost:'Frost',eclipse:'Eclipse',aureate:'Aureate (golden wings)'},fox:{sahara:'Sahara',arctic:'Arctic',foxmidnight:'Midnight'},tigress:{moonlight:'Moonlight',sunrise:'Sunrise',tigmidnight:'Midnight'},mantis:{mantisjade:'Jade',mantisorchid:'Orchid',obsidianking:'Obsidian'},turtle:{shellforest:'Forest',ocean:'Ocean',volcanic:'Volcanic'},panda:{pandajade:'Jade',cinnamon:'Cinnamon',midnight:'Midnight'},goat:{chestnut:'Chestnut',charcoal:'Charcoal',alpine:'Alpine'},axolotl:{axlagoon:'Lagoon',bubblegum:'Bubblegum',nebula:'Nebula'},rhino:{emberstone:'Ember',glacier:'Glacier',obsidian:'Obsidian'},bunny:{cloud:'Cloud',maple:'Maple',moon:'Moon'},toonCobra:{hazelnut:'Hazelnut',sand:'Classic Sand',emerald:'Emerald',royal:'Royal'}};
export function skinOwner(k){for(const sp in SKINS)if(SKINS[sp][k])return sp;return null;}
export function defaultSkin(sp){return SKINS[sp]?Object.keys(SKINS[sp])[0]:null;}
export const SKIN_SWATCH={mantisjade:['#5ac85a','#e8a83a'],mantisorchid:['#d87ad8','#7a3aa8'],obsidianking:['#2a2a38','#e03a2a'],moonlight:['#eef2f8','#2a4a9a'],sunrise:['#ffd8a0','#e0703a'],tigmidnight:['#2a2f5a','#7ad8ff'],tokay:['#7cc7e6','#f08a5a'],jade:['#7fd14a','#1f6b3a'],lagoon:['#2a7fd0','#5ff0ff'],mango:['#f7962b','#c4471c'],leopard:['#f3c56b','#3a2230'],galaxy:['#5b3aa8','#ff7ae0'],sandy:['#f2a65a','#b8603a'],hazelnut:['#b07a4a','#f0d9a8'],cloud:['#a9c3df','#f2a3a8'],solar:['#f07a3a','#ffd84a'],frost:['#6ab0e0','#e0f4ff'],eclipse:['#3a2a5a','#c06aff'],aureate:['#f07a3a','#ffd447'],sahara:['#f0b884','#f4ece0'],arctic:['#d8dde4','#f0a8a8'],foxmidnight:['#4a4a6a','#a8d8e0'],shellforest:['#7fb05a','#e0c8a0'],ocean:['#4a90b8','#e0e8d0'],volcanic:['#4a3a3a','#ff7a3a'],pandajade:['#f2ece0','#3a3436'],cinnamon:['#f0e0cc','#9a5a3a'],midnight:['#c8cce0','#1e2236'],chestnut:['#c07a4a','#f0ece4'],charcoal:['#3a3a40','#f0ece4'],alpine:['#eeeae2','#8a6a5a'],axlagoon:['#8fc3ea','#e8506a'],bubblegum:['#f0b8c8','#e8506a'],nebula:['#7a6ad0','#5fd8e0'],emberstone:['#9a7466','#ff8a3a'],glacier:['#5f7f9f','#8fd8ff'],obsidian:['#3f3d4f','#ff6a6a'],maple:['#c97a3e','#f3e0c0'],moon:['#4a4f63','#d8dbe8'],sand:['#d9b46a','#7a5a2a'],emerald:['#3fae5a','#d8f0a0'],royal:['#2a2a3a','#e0b040'],ember:['#f0705a','#2aa6c0']};
SPECIES.snips={...SPECIES.redknee,name:'Snips the Scorpion',blurb:'Snappy pincers and a stinger tail. Cheeky but kind.',ownCoat:true,tail:true,
  colors:{body:'#3f6fc0',belly:'#2a4a86',pattern:'#1b2b4f',eye:'#5fd6e6',accent:'#1b2b4f'},pattern:'none'};
SPECIES.spike={...SPECIES.bearded,name:'Spike the Bearded Dragon',blurb:'Puffs up his spiky beard when he means business.',ownCoat:true,beard:false,frill:false,
  colors:{body:'#f2a65a',belly:'#f3e6c8',pattern:'#b8603a',eye:'#8a3a1a',accent:'#b8603a'},pattern:'none'};
SPECIES.gryff={...SPECIES.bearded,name:'Gryff the Griffin',blurb:'Legendary! Hatched from the golden egg. Half eagle, half lion.',locked:true,legendary:true,ownCoat:true,ownWings:true,beard:false,frill:false,
  colors:{body:'#b8603a',belly:'#efe6d6',pattern:'#2e3a4f',eye:'#6b3a14',accent:'#ffd447'},pattern:'none'};
SPECIES.bunny={...SPECIES.treefrog,name:'Bolt the Bunny',blurb:'Fast feet, big ears and a mighty foot thump.',ownCoat:true,frill:false,beard:false,
  colors:{body:'#a9c3df',belly:'#eef0f2',pattern:'#7f9fc4',eye:'#3a8fd0',accent:'#f2a3a8'},pattern:'none'};
SPECIES.rhino={...SPECIES.croc,name:'Rocco the Rhino',blurb:'A stone guardian with glowing crystals. Nothing stops his charge!',ownCoat:true,tail:false,
  colors:{body:'#9a7466',belly:'#c9b2a0',pattern:'#6a4a40',eye:'#e0a030',accent:'#ff8a3a'},pattern:'none'};
SPECIES.axolotl={...SPECIES.tokay,name:'Ollie the Axolotl',blurb:'Always smiling, with frilly gills and a swishy tail.',ownCoat:true,
  colors:{body:'#8fc3ea',belly:'#e8eef2',pattern:'#4a7fc4',eye:'#c0702a',accent:'#e8506a'},pattern:'none'};
SPECIES.goat={...SPECIES.bearded,name:'Gruff the Goat',blurb:'Curly horns, a fluffy fringe and a headbutt nobody forgets.',ownCoat:true,beard:false,frill:false,tail:false,
  colors:{body:'#c07a4a',belly:'#f0ece4',pattern:'#8a5030',eye:'#c08a2a',accent:'#d9a46a'},pattern:'none'};
SPECIES.panda={...SPECIES.bearded,name:'Bao the Panda',blurb:'Calm, cuddly and surprisingly strong. Loves a bamboo snack.',ownCoat:true,beard:false,frill:false,tail:false,
  colors:{body:'#f2ece0',belly:'#f2ece0',pattern:'#3a3436',eye:'#4a8ab0',accent:'#d98a7a'},pattern:'none'};
SPECIES.turtle={...SPECIES.croc,name:'Shellby the Turtle',blurb:'A spiky shell, a grumpy face and a spin attack nobody can stop.',ownCoat:true,tail:false,
  colors:{body:'#7fb05a',belly:'#d8c8a0',pattern:'#3f7a3a',eye:'#c08a2a',accent:'#e0c8a0'},pattern:'none'};
SPECIES.tigress={...SPECIES.tokay,name:'Celestial Tigress',blurb:'Legendary! Queen of the Ice world, with stripes full of stars.',locked:true,legendary:true,ownCoat:true,
  colors:{body:'#eef2f8',belly:'#ffffff',pattern:'#2a4a9a',eye:'#3ad0e0',accent:'#f0b8c8'},pattern:'none'};
SPECIES.mantis={...SPECIES.tokay,name:'Mantis King',blurb:'Legendary! The final boss himself, now on your team.',locked:true,legendary:true,ownCoat:true,
  colors:{body:'#5ac85a',belly:'#d8e8a0',pattern:'#1f4a3a',eye:'#e0602a',accent:'#e8a83a'},pattern:'none'};
SPECIES.fox={...SPECIES.tokay,name:'Finn the Fox',blurb:'Huge ears hear everything. Watch out for the sneaky pounce!',ownCoat:true,
  colors:{body:'#f0b884',belly:'#f4ece0',pattern:'#c88a5a',eye:'#c0702a',accent:'#e08a7a'},pattern:'none'};
SPECIES.phoenix={...SPECIES.bearded,name:'Blaze the Phoenix',blurb:'Born from fire, with blazing wings and a burst of flame.',ownCoat:true,ownWings:true,beard:false,frill:false,tail:false,
  colors:{body:'#f07a3a',belly:'#f0d070',pattern:'#c03a2a',eye:'#e0a030',accent:'#ffc83a'},pattern:'none'};
SPECIES.chomper={...SPECIES.croc,name:'Chomper the Crocodile',blurb:'A big friendly cartoon crocodile with a giant smile.',ownCoat:true,
  colors:{body:'#5ccf5a',belly:'#f2e6c0',pattern:'#2f8a3c',eye:'#c08a2a',accent:'#2f8a3c'},pattern:'none'};
export const PATTERNS={none:'Plain',spots:'Spots',bands:'Bands',stripe:'Back stripe',diamonds:'Diamonds',chevrons:'Zig-zags',speckles:'Speckles',tiger:'Tiger stripes',knees:'Knee bands'};
export const ADDONS={spikes:{name:'Back spikes',stat:{defense:1}},horns:{name:'Horns',stat:{strength:1}},frill:{name:'Neck frill',stat:{defense:1}},
  wings:{name:'Dragon wings',stat:{jump:2}},crest:{name:'Head crest',stat:{}},beard:{name:'Spiky beard',stat:{defense:1}},glow:{name:'Glow',stat:{stealth:-1}}};
export const TAILS={none:'Normal',club:'Spiked club',spear:'Spear tip',flame:'Flame',leaf:'Leaf'};
const TAIL_STAT={club:{strength:1},spear:{strength:1},flame:{strength:1},leaf:{stealth:1}};
export const SKILLS={
  superjump:{name:'Super Jump',icon:'⤴',stat:{jump:3},desc:'Leap over anything'},
  tongue:{name:'Sticky Tongue',icon:'〰',stat:{stealth:1,speed:1},desc:'Grab things from far away'},
  camo:{name:'Camouflage',icon:'◐',stat:{stealth:3},desc:'Turn invisible for a moment'},
  venom:{name:'Venom Spit',icon:'✺',stat:{strength:3},desc:'Shoot venom at enemies'},
  tailwhip:{name:'Tail Whip',icon:'↻',stat:{strength:2},desc:'Spin and smack with your tail'},
  climb:{name:'Wall Climb',icon:'▲',stat:{speed:1,stealth:1},desc:'Run up walls and trees'},
  fire:{name:'Fire Breath',icon:'♨',stat:{strength:3},desc:'Breathe a blast of fire'},
  dash:{name:'Speed Dash',icon:'»',stat:{speed:3},desc:'Zoom forward super fast'},
  armour:{name:'Armour Scales',icon:'⬢',stat:{defense:3},desc:'Take less damage'},
  glide:{name:'Glide',icon:'≈',stat:{jump:2},desc:'Float through the air'},
  nightvision:{name:'Night Vision',icon:'◉',stat:{stealth:2},desc:'See in the dark'},
  web:{name:'Web Shot',icon:'✳',stat:{stealth:1,strength:1},desc:'Trap enemies in a sticky web'},
  megabite:{name:'Mega Bite',icon:'🦷',stat:{strength:3},desc:'Chomp down with huge power'},
  burrow:{name:'Burrow',icon:'🕳',stat:{stealth:2,defense:1},desc:'Dig underground, then pop up and knock enemies flying'},
  groundpound:{name:'Ground Pound',icon:'💥',stat:{strength:2,jump:1},desc:'Smash the ground and stun everything around you'},
  icebreath:{name:'Ice Breath',icon:'❄',stat:{strength:2,stealth:1},desc:'Breathe icy wind that freezes enemies'},
  sandtornado:{name:'Sand Tornado',icon:'🌪',stat:{strength:2,speed:1},desc:'Send a spinning tornado that drags enemies along'},
  shellspin:{name:'Shell Spin',icon:'🌀',stat:{defense:2,strength:1},desc:'Spin like a top: hit everything and shrug off damage'},
  pounce:{name:'Pounce',icon:'🐾',stat:{speed:2,strength:1},desc:'Leap at the closest enemy and land a big hit'}
};
export const STATS=['speed','jump','strength','stealth','defense'];
export const STORE_KEY='jsgames.creatures', ACTIVE_KEY='jsgames.activeCreature';

export function hasTail(sp){return SPECIES[sp].plan==='lizard'||SPECIES[sp].plan==='snake'||!!SPECIES[sp].tail;}
export function defaultCharacter(sp){
  const S=SPECIES[sp];
  return{v:2,species:sp,name:'',colors:Object.assign({},S.colors),pattern:S.pattern,patternSize:1,seed:Math.floor(Math.random()*1e9)+1,
    addons:{spikes:false,horns:false,frill:!!S.frill,wings:false,crest:false,beard:!!S.beard,glow:false},tail:'none',skills:[]};
}
export function computeStats(c){
  const S=SPECIES[c.species],st=Object.assign({},S.stats);
  const add=o=>{for(const k in o)st[k]=(st[k]||0)+o[k];};
  for(const a in c.addons)if(c.addons[a]&&ADDONS[a])add(ADDONS[a].stat);
  if(c.tail&&TAIL_STAT[c.tail]&&hasTail(c.species))add(TAIL_STAT[c.tail]);
  (c.skills||[]).forEach(k=>SKILLS[k]&&add(SKILLS[k].stat));
  STATS.forEach(k=>st[k]=Math.max(1,Math.min(10,st[k])));
  return st;
}

/* ================= helpers ================= */
function rng(seed){let s=seed>>>0||1;return()=>{s^=s<<13;s^=s>>>17;s^=s<<5;return((s>>>0)%100000)/100000;};}
function knot(kn,t,i){if(t<=kn[0][0])return kn[0][i];for(let j=1;j<kn.length;j++){if(t<=kn[j][0]){const a=kn[j-1],b=kn[j],u=(t-a[0])/(b[0]-a[0]),s=u*u*(3-2*u);return a[i]+(b[i]-a[i])*s;}}return kn[kn.length-1][i];}
const sstep=(a,b,x)=>{const u=Math.min(1,Math.max(0,(x-a)/(b-a)));return u*u*(3-2*u);};
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
function shadeHex(hex,amt){const n=parseInt(hex.slice(1),16);let r=n>>16,g=n>>8&255,b=n&255;const t=amt<0?0:255,p=Math.abs(amt);r=Math.round((t-r)*p+r);g=Math.round((t-g)*p+g);b=Math.round((t-b)*p+b);return'#'+((1<<24)+(r<<16)+(g<<8)+b).toString(16).slice(1);}
function std(color,o){return new THREE.MeshStandardMaterial(Object.assign({color,roughness:.55,metalness:0},o||{}));}

// tapered tube along points; radius fn(u)
function tube(points,rfn,radial,segs,closeEnds){
  const curve=new THREE.CatmullRomCurve3(points,false,'centripetal');
  segs=segs||Math.max(8,points.length*8);radial=radial||12;
  const fr=curve.computeFrenetFrames(segs,false),pos=[],uv=[],idx=[];
  for(let i=0;i<=segs;i++){const u=i/segs,p=curve.getPointAt(u),N=fr.normals[i],B=fr.binormals[i],r=rfn(u);
    for(let j=0;j<=radial;j++){const a=j/radial*Math.PI*2,c=Math.cos(a),s=Math.sin(a);pos.push(p.x+r*(c*N.x+s*B.x),p.y+r*(c*N.y+s*B.y),p.z+r*(c*N.z+s*B.z));uv.push(u,j/radial);}}
  for(let i=0;i<segs;i++)for(let j=0;j<radial;j++){const a=i*(radial+1)+j,b=a+radial+1;idx.push(a,b,a+1,b,b+1,a+1);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
  return g;
}
function canvasTex(w,h,draw,srgb,noflip){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);if(noflip)t.flipY=false;if(srgb!==false)t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;}

/* ================= skin textures ================= */
// map: x = along body (u), y = around body (v). v=.25 top, .75 belly.
function paintSkin(c,S,opt){
  const R=rng(c.seed),col=c.colors,TW=2048,TH=512,ps=c.patternSize||1;
  const Lw=opt.length, perim=opt.perim; // world sizes for aspect correction
  const sx=r=>r/Lw*TW, sy=(r,u)=>r/Math.max(.05,perim(u))*TH;
  const map=canvasTex(TW,TH,(g)=>{
    g.fillStyle=col.body;g.fillRect(0,0,TW,TH);
    // mottling
    for(let i=0;i<1400;i++){const u=R(),v=R();g.fillStyle=R()<.5?shadeHex(col.body,-.12):shadeHex(col.body,.1);g.globalAlpha=.35;g.beginPath();g.ellipse(u*TW,v*TH,sx(.05),sy(.05,u),0,0,7);g.fill();}
    g.globalAlpha=1;
    // dorsal darkening
    let gr=g.createLinearGradient(0,0,0,TH);gr.addColorStop(0,'rgba(0,0,0,0)');gr.addColorStop(.25,'rgba(0,0,0,.18)');gr.addColorStop(.5,'rgba(0,0,0,0)');gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(0,0,TW,TH);
    const P=c.pattern,pc=col.pattern;
    const headU=opt.headU||0;
    const drawTop=(fn)=>{fn(0);}; // pattern on whole wrap, belly paints over
    if(P==='spots'){for(let i=0;i<Math.round(170/ps);i++){const u=headU*.5+R()*(1-headU*.5),v=R(),r=(.06+R()*.08)*ps*(opt.scale||1);g.fillStyle=pc;g.beginPath();g.ellipse(u*TW,v*TH,sx(r),sy(r,u),R()*3,0,7);g.fill();}}
    else if(P==='speckles'){for(let i=0;i<5000;i++){const u=R(),v=R(),r=(.008+R()*.02)*ps*(opt.scale||1);g.fillStyle=R()>.45?pc:shadeHex(col.body,.35);g.beginPath();g.ellipse(u*TW,v*TH,sx(r),sy(r,u),0,0,7);g.fill();}}
    else if(P==='bands'||P==='tiger'){const n=Math.round((opt.bands||12)/ps);for(let i=0;i<n;i++){const u0=headU+(1-headU)*i/n,w=(1-headU)/n*(P==='tiger'?.32:.48);g.fillStyle=pc;g.beginPath();
        for(let k=0;k<=40;k++){const v=k/40,wig=P==='tiger'?Math.sin(v*12+i)*w*.6*TW:0;g.lineTo((u0)*TW+wig,v*TH);}for(let k=40;k>=0;k--){const v=k/40,wig=P==='tiger'?Math.sin(v*12+i)*w*.6*TW:0;g.lineTo((u0+w)*TW+wig,v*TH);}g.fill();}}
    else if(P==='stripe'){g.fillStyle=pc;g.fillRect(headU*.5*TW,TH*.17,TW,TH*.16);g.fillStyle=shadeHex(col.body,.3);g.fillRect(headU*.5*TW,TH*.1,TW,TH*.03);g.fillRect(headU*.5*TW,TH*.37,TW,TH*.03);}
    else if(P==='diamonds'){const n=Math.round((opt.bands||14)*1.4/ps);for(let i=0;i<n;i++){const u=headU+(1-headU)*(i+.5)/n,w=(1-headU)/n*.48*TW;
        for(const vc of [.25,.75-0.5]){g.fillStyle=pc;g.beginPath();g.moveTo(u*TW,(vc-.2)*TH);g.lineTo(u*TW+w,vc*TH);g.lineTo(u*TW,(vc+.2)*TH);g.lineTo(u*TW-w,vc*TH);g.closePath();g.fill();
          g.strokeStyle=shadeHex(pc,.55);g.lineWidth=4;g.stroke();g.fillStyle=shadeHex(col.body,.25);g.beginPath();g.ellipse(u*TW,vc*TH,w*.25,TH*.04,0,0,7);g.fill();}
        g.fillStyle=pc;g.beginPath();g.ellipse(u*TW,.5*TH,w*.5,TH*.06,0,0,7);g.fill();g.beginPath();g.ellipse(u*TW,0,w*.5,TH*.06,0,0,7);g.fill();}}
    else if(P==='chevrons'){const n=Math.round((opt.bands||14)*1.2/ps);for(let i=0;i<n;i++){const u=headU+(1-headU)*(i+.3)/n,w=(1-headU)/n*TW;g.fillStyle=pc;
        g.beginPath();g.moveTo(u*TW,.25*TH);g.lineTo(u*TW-w*.55,.02*TH);g.lineTo(u*TW-w*.25,.02*TH);g.lineTo(u*TW+w*.3,.25*TH);g.lineTo(u*TW-w*.25,.48*TH);g.lineTo(u*TW-w*.55,.48*TH);g.closePath();g.fill();
        g.fillStyle=shadeHex(col.body,.35);g.beginPath();g.moveTo(u*TW+w*.32,.25*TH);g.lineTo(u*TW-w*.05,.08*TH);g.lineTo(u*TW+w*.05,.08*TH);g.lineTo(u*TW+w*.42,.25*TH);g.lineTo(u*TW+w*.05,.42*TH);g.lineTo(u*TW-w*.05,.42*TH);g.closePath();g.fill();}}
    // belly
    const bw=opt.bellyW||.17;gr=g.createLinearGradient(0,(.75-bw-.06)*TH,0,(.75+bw+.06)*TH);
    gr.addColorStop(0,'rgba(0,0,0,0)');gr.addColorStop(.18,col.belly);gr.addColorStop(.82,col.belly);gr.addColorStop(1,'rgba(0,0,0,0)');
    g.fillStyle=gr;g.fillRect(0,(.75-bw-.06)*TH,TW,(bw*2+.12)*TH);
    // tail/snout fade of pattern under belly scales lines
    if(opt.snake){g.strokeStyle=shadeHex(col.belly,-.25);g.lineWidth=2;for(let u=0;u<1;u+=.006){g.beginPath();g.moveTo(u*TW,(.75-bw)*TH);g.lineTo(u*TW,(.75+bw)*TH);g.stroke();}}
  },true,true);
  // bump: scales
  const bump=canvasTex(TW,TH,(g)=>{g.fillStyle='#808080';g.fillRect(0,0,TW,TH);
    const s=opt.scaleSize||.05,stepU=Math.max(5,sx(s)),stepV=Math.max(4,s/(opt.perimAvg||1)*TH);
    for(let y=0,row=0;y<TH+stepV;y+=stepV,row++)for(let x=(row%2)*stepU/2;x<TW+stepU;x+=stepU){
      const gg=g.createRadialGradient(x-stepU*.15,y-stepV*.15,1,x,y,Math.max(stepU,stepV)*.6);gg.addColorStop(0,'#d8d8d8');gg.addColorStop(.7,'#909090');gg.addColorStop(1,'#404040');
      g.fillStyle=gg;g.beginPath();g.ellipse(x,y,stepU*.52,stepV*.56,0,0,7);g.fill();}
    // belly plates (wide flat scales across the belly)
    const pw=Math.max(6,sx(opt.snake?.09:.06));for(let x=0;x<TW;x+=pw){const gg=g.createLinearGradient(x,0,x+pw,0);gg.addColorStop(0,'#5a5a5a');gg.addColorStop(.15,'#b0b0b0');gg.addColorStop(.85,'#9a9a9a');gg.addColorStop(1,'#4a4a4a');
      g.fillStyle=gg;g.fillRect(x,TH*(.75-(opt.bellyW||.17)*.8),pw,TH*(opt.bellyW||.17)*1.6);}
    // bigger bumps (tubercles) on the back
    if(!opt.snake){for(let i=0;i<900;i++){const x=R()*TW,y=TH*(.02+R()*.46),r=Math.max(3,sx(.025+R()*.03));const gg=g.createRadialGradient(x-r*.3,y-r*.3,0,x,y,r);gg.addColorStop(0,'#f0f0f0');gg.addColorStop(1,'rgba(128,128,128,0)');g.fillStyle=gg;g.beginPath();g.arc(x,y,r,0,7);g.fill();}}
  },false,true);
  return{map,bump};
}

/* ================= body along a spine ================= */
function makeSpine(S){
  let pts=[];
  if(S.plan==='snake'){pts=S.ctrl.map(p=>V(p[0],p[1],p[2]));}
  else if(S.curl){const L=S.L,H=S.H,x0=-.55*L;
    for(let i=0;i<=12;i++){const t=i/12*.55;pts.push(V(-t*L,H+(t<.18?.12*(1-t/.18):0),0));}
    const R0=Math.min(.55,(H-.12)/2.05),cx=x0-.15,cy=H-R0;pts.push(V(x0-.15,H,0));
    for(let i=1;i<=28;i++){const s=i/28,a=Math.PI/2+s*Math.PI*2.3,r=R0*(1-.72*s);pts.push(V(cx+r*Math.cos(a),cy+r*Math.sin(a),0));}}
  else{const L=S.L,hip=S.legs.back,mid=(S.legs.front+S.legs.back)/2,H=S.W*S.legs.len*.36+knot(S.profile,mid,2)*S.W*.42;
    for(let i=0;i<=40;i++){const t=i/40;const tailY=.06+knot(S.profile,t,2)*S.W*.95;
      const y=t<hip?H+.14*(1-sstep(0,.2,t))*S.W*2:H+(tailY-H)*sstep(hip,hip+.28,t);
      pts.push(V(-t*L,y,(S.sway||0)*Math.pow(sstep(hip,1,t),1.6)*L*.22*(1-.5*Math.sin(t*6))));}}
  // resample by arc length
  const curve=new THREE.CatmullRomCurve3(pts,false,'centripetal');
  const N=240,P=[];const frames=[];
  let up=V(0,1,0),prevN=null;
  for(let i=0;i<=N;i++){const t=i/N,p=curve.getPointAt(t),T=curve.getTangentAt(t).negate(); // T points toward head
    let Nn;if(!prevN){Nn=up.clone().sub(T.clone().multiplyScalar(up.dot(T))).normalize();}
    else{Nn=prevN.clone().sub(T.clone().multiplyScalar(prevN.dot(T))).normalize();}
    // pull back toward world up for gentle bodies
    const wu=up.clone().sub(T.clone().multiplyScalar(up.dot(T)));if(wu.length()>.3){Nn.lerp(wu.normalize(),.15).normalize();}
    prevN=Nn;const B=new THREE.Vector3().crossVectors(T,Nn).normalize();
    P.push({t,p,T,N:Nn,B});}
  const len=curve.getLength();
  return{P,len};
}
function at(P,t){return P[Math.max(0,Math.min(P.length-1,Math.round(t*(P.length-1))))];}

function buildSpineBody(c,S,G){
  const {P,len}=makeSpine(S),W=S.W,M=48;
  const top=t=>knot(S.profile,t,1)*W,bot=t=>knot(S.profile,t,2)*W,wid=t=>(top(t)+bot(t))*.5*(S.side||1)*(S.widthK?knot(S.widthK,t,1):1);
  // lift ground-lying snake segments by their radius
  if(S.plan==='snake')P.forEach(q=>{if(q.p.y<bot(q.t)+.01)q.p.y=bot(q.t)+.01;else q.p.y+=0;});
  const pos=[],uv=[],idx=[];
  for(const q of P){const tp=top(q.t),bt=bot(q.t),w=wid(q.t);
    for(let j=0;j<=M;j++){const a=j/M*Math.PI*2,ca=Math.cos(a),sa=Math.sin(a);
      const hy=sa>0?tp*sa:bt*-Math.pow(-sa,.75)*-1*-1; // flatter belly
      const yy=sa>0?tp*sa:-bt*Math.pow(-sa,.7);
      const xx=w*Math.sign(ca)*Math.pow(Math.abs(ca),.9);
      pos.push(q.p.x+q.B.x*xx+q.N.x*yy,q.p.y+q.B.y*xx+q.N.y*yy,q.p.z+q.B.z*xx+q.N.z*yy);
      uv.push(q.t,1-((a/(Math.PI*2)+.0)%1));}}
  for(let i=0;i<P.length-1;i++)for(let j=0;j<M;j++){const a=i*(M+1)+j,b=a+M+1;idx.push(a,a+1,b,b,a+1,b+1);}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();
  const perim=u=>Math.PI*(top(u)+bot(u)+2*wid(u))*.5;
  // uv: v=1-a/2pi ; a=pi/2 (top) -> v=.75 ; to keep painter convention (top=.25) flip in painter by using v'=1-v -> top .25
  geo.attributes.uv.array.forEach((v,i,arr)=>{if(i%2===1)arr[i]=1-v;});
  const tex=paintSkin(c,S,{length:len,perim,perimAvg:perim(.35),headU:S.head*.8,bands:S.plan==='snake'?24:12,scaleSize:S.plan==='snake'?.07:.05,snake:S.plan==='snake',bellyW:S.plan==='snake'?.15:.17});
  const mat=std(0xffffff,{map:tex.map,bumpMap:tex.bump,bumpScale:2.2,roughness:S.ridges?.7:.5});
  const body=new THREE.Mesh(geo,mat);body.castShadow=true;body.receiveShadow=true;body.name='body';G.add(body);
  const col=c.colors,dark=new THREE.Color(col.body).multiplyScalar(.35);
  const A={P,top,bot,wid,len,dorsal:[],shoulder:null};
  const surf=(t,side,f,g)=>{const q=at(P,t);return q.p.clone().add(q.B.clone().multiplyScalar(wid(t)*side*f)).add(q.N.clone().multiplyScalar(g>=0?top(t)*g:bot(t)*g));};
  A.surf=surf;
  // ---- head details
  const hd=S.head;
  // eyes
  const eyeT=S.eyeTop?hd*.62:hd*.5,eq=at(P,eyeT),er=Math.max(.05,top(eyeT)*(S.plan==='snake'?.42:.28)*(S.eye||1));
  for(const sd of[-1,1]){
    const pos=S.eyeTop?surf(eyeT,sd,.55,.85):surf(eyeT,sd,.78,.32);
    const out=eq.B.clone().multiplyScalar(sd).add(eq.N.clone().multiplyScalar(S.eyeTop?.8:.25)).normalize();
    G.add(makeEye(pos,out,er,col,S.pupil,eq.T,S.pupil==='turret'));
  }
  // mouth
  for(const sd of[-1,1]){const pts=[],lip=[];for(let i=0;i<=10;i++){const t=hd*.82*i/10;pts.push(surf(t,sd,.97,-.08-.1*i/10));lip.push(surf(t,sd,.985,.02-.1*i/10));}
    const m=new THREE.Mesh(tube(pts,u=>.014*(1-.4*u),6,30),std(dark,{roughness:.8}));G.add(m);
    G.add(new THREE.Mesh(tube(lip,u=>.012*(1-.5*u),6,30),std(shadeHex(col.belly,-.05),{roughness:.5})));}
  // nostrils
  for(const sd of[-1,1]){const n=new THREE.Mesh(new THREE.SphereGeometry(.022,10,8),std(0x120c08));n.position.copy(surf(.012,sd,.55,.5));G.add(n);}
  // teeth
  if(S.teeth){const tm=std(0xf3eedf,{roughness:.4});for(const sd of[-1,1])for(let i=1;i<12;i++){const t=hd*.75*i/12;const cn=new THREE.Mesh(new THREE.ConeGeometry(.02,.07,6),tm);cn.position.copy(surf(t,sd,.98,-.12));cn.rotation.x=i%2?Math.PI:0;G.add(cn);}}
  // casque
  if(S.casque){const a=surf(hd*.4,0,0,.9),b=surf(hd*1.15,0,0,.85),m=surf(hd*.9,0,0,1).add(V(0,top(hd*.9)*.9,0));
    const sh=new THREE.Shape();sh.moveTo(0,0);sh.quadraticCurveTo(-.15,.25,-.42,.42);sh.lineTo(-.5,0);sh.closePath();
    const cg=new THREE.ExtrudeGeometry(sh,{depth:.05,bevelEnabled:true,bevelSize:.02,bevelThickness:.02,bevelSegments:2});cg.translate(0,0,-.025);
    const cm=new THREE.Mesh(cg,std(col.body,{roughness:.6}));cm.position.copy(a);cm.scale.setScalar(Math.max(.8,len/5));cm.lookAt(cm.position.clone().add(V(0,0,1)));G.add(cm);}
  // side spikes (bearded)
  if(S.sideSpikes){const m=std(shadeHex(col.body,.2),{roughness:.6});for(const sd of[-1,1])for(let i=0;i<9;i++){const t=.2+.26*i/8,p=surf(t,sd,.98,.0),q=at(P,t);
    const cn=new THREE.Mesh(new THREE.ConeGeometry(.035,.13,6),m);cn.position.copy(p);cn.quaternion.setFromUnitVectors(V(0,1,0),q.B.clone().multiplyScalar(sd));G.add(cn);}}
  // ridges (croc)
  if(S.ridges){const m=std(shadeHex(col.body,-.25),{roughness:.8});for(let i=0;i<46;i++){const t=hd+.75*i/46,q=at(P,t);for(const sd of[-.35,.35]){
    const cn=new THREE.Mesh(new THREE.ConeGeometry(.045*(1-i/60),.1*(1-i/60),4),m);cn.position.copy(surf(t,sd,1,.92));cn.quaternion.setFromUnitVectors(V(0,1,0),q.N);G.add(cn);}}}
  // legs
  if(S.legs){const L=S.legs,legLen=W*L.len,th=W*L.thick,upright=!!S.curl;
    const lm=std(shadeHex(col.body,-.08),{bumpMap:tex.bump,bumpScale:1.2,roughness:.55}),fm=std(col.body,{roughness:.6});
    for(const front of[true,false])for(const sd of[-1,1]){
      const t=front?L.front:L.back,q=at(P,t),sh=surf(t,sd,.62,-.3);
      const fwd=q.T.clone().setY(0).normalize(),out=q.B.clone().multiplyScalar(sd).setY(0).normalize(),up=V(0,1,0);
      let knee,foot;
      if(upright){knee=sh.clone().addScaledVector(out,legLen*.16).addScaledVector(fwd,front?-legLen*.3:legLen*.3).addScaledVector(up,-legLen*.38);
        foot=knee.clone().addScaledVector(out,legLen*.06).addScaledVector(fwd,front?legLen*.24:-legLen*.2);}
      else{knee=sh.clone().addScaledVector(out,legLen*.6).addScaledVector(up,legLen*.12).addScaledVector(fwd,front?-legLen*.14:legLen*.18);
        foot=knee.clone().addScaledVector(out,legLen*.16).addScaledVector(fwd,front?legLen*.2:-legLen*.12);}
      foot.y=th*.32;
      (A.feet=A.feet||[]).push({p:foot.clone(),phase:((front?1:0)^(sd>0?1:0))?Math.PI:0,r:legLen*.6,lift:legLen*(upright?.18:.26),stride:legLen*(upright?.12:.16),h:sh.y*.9});
      const upperMid=sh.clone().lerp(knee,.5).addScaledVector(up,legLen*.04);
      const lowMid=knee.clone().lerp(foot,.5).addScaledVector(out,legLen*.03);
      const inner=sh.clone().addScaledVector(out,-th*1.2).addScaledVector(up,th*.4);
      const leg=new THREE.Mesh(tube([inner,sh,upperMid,knee,lowMid,foot],u=>u<.45?th*(1.45-.55*u/.45):th*(.9-.38*(u-.45)/.55),16,60),lm);
      leg.castShadow=true;G.add(leg);
      const ft=new THREE.Mesh(new THREE.SphereGeometry(th*.62,14,10),fm);ft.scale.set(1.25,.5,1.25);ft.position.copy(foot);ft.position.y=th*.28;G.add(ft);
      const n=L.toes;for(let k=0;k<n;k++){const a=L.mitten?(k?-.55:.55):(-1+2*k/(n-1));
        const base=front?fwd.clone().multiplyScalar(.85).addScaledVector(out,.5):fwd.clone().multiplyScalar(-.15).addScaledVector(out,.9);
        const dir=base.normalize().applyAxisAngle(V(0,1,0),a*.85*sd*(front?1:1));
        const tl=th*(L.mitten?1.3:(k===n-1&&!front?2.6:2.0)),tip=foot.clone().addScaledVector(dir,tl);tip.y=.035;
        const toe=new THREE.Mesh(tube([V(foot.x,th*.3,foot.z),foot.clone().lerp(tip,.55).setY(th*.22),tip],u=>th*(L.mitten?.42:.22)*(1-.5*u),8,10),fm);toe.castShadow=true;G.add(toe);
        if(L.pads){const pd=new THREE.Mesh(new THREE.SphereGeometry(th*.24,10,8),std(shadeHex(col.body,.15)));pd.scale.set(1.2,.45,1.2);pd.position.copy(tip);G.add(pd);}
        if(!L.mitten){const cl=new THREE.Mesh(new THREE.ConeGeometry(th*(L.claws?.08:.06),th*(L.claws?.45:.3),8),std(L.claws?0x2a241c:0x8a7d68,{roughness:.25}));cl.position.copy(tip.clone().addScaledVector(dir,th*.14));cl.quaternion.setFromUnitVectors(V(0,1,0),dir);G.add(cl);}}
    }
    A.shoulder=surf(L.front+.04,0,0,.85);}
  else A.shoulder=surf(S.hood?.14:.16,0,0,.85);
  // anchors
  const t0=hd*.95,t1=S.plan==='snake'?.92:.8;for(let i=0;i<=40;i++){const t=t0+(t1-t0)*i/40,q=at(P,t);A.dorsal.push({p:surf(t,0,0,.95),n:q.N.clone(),T:q.T.clone(),s:top(t),t:(t-t0)/(t1-t0)});}
  const hq=at(P,hd*.6);A.head={p:surf(hd*.65,0,0,.9),up:hq.N.clone(),fwd:hq.T.clone(),side:hq.B.clone(),s:top(hd*.6)};
  const nq=at(P,hd*1.1);A.neck={p:nq.p.clone(),fwd:nq.T.clone(),up:nq.N.clone(),s:Math.max(top(hd*1.1),wid(hd*1.1))};
  A.jaw={pts:[],up:hq.N.clone(),side:hq.B.clone()};for(let i=0;i<8;i++){const t=hd*(.45+i*.08);A.jaw.pts.push({p:surf(t,0,0,-.9),q:at(P,t)});}
  const e=P[P.length-1];A.tail={p:e.p.clone(),dir:e.T.clone().negate(),s:W*.45};
  A.mouth=surf(0,0,0,-.1);A.mouthDir=P[0].T.clone();
  A.bodyMesh=body;
  return A;
}

/* ================= eyes ================= */
const eyeTexCache=new Map();
function eyeTex(color,pupil){const key=color+pupil;if(eyeTexCache.has(key))return eyeTexCache.get(key);
  const t=canvasTex(256,256,g=>{const C=128;g.fillStyle=shadeHex(color,-.55);g.fillRect(0,0,256,256);
    let gr=g.createRadialGradient(C,C,10,C,C,118);gr.addColorStop(0,shadeHex(color,.35));gr.addColorStop(.55,color);gr.addColorStop(.88,shadeHex(color,-.25));gr.addColorStop(1,shadeHex(color,-.7));
    g.fillStyle=gr;g.beginPath();g.arc(C,C,118,0,7);g.fill();
    // iris fibres
    for(let i=0;i<140;i++){const a=i/140*Math.PI*2,r0=30+Math.random()*12,r1=80+Math.random()*34;g.strokeStyle=i%2?shadeHex(color,.3):shadeHex(color,-.3);g.globalAlpha=.45;g.lineWidth=1.5;g.beginPath();g.moveTo(C+Math.cos(a)*r0,C+Math.sin(a)*r0);g.lineTo(C+Math.cos(a)*r1,C+Math.sin(a)*r1);g.stroke();}
    g.globalAlpha=1;
    g.fillStyle='#050403';g.beginPath();
    if(pupil==='slit')g.ellipse(C,C,13,74,0,0,7);else if(pupil==='hslit')g.ellipse(C,C,62,20,0,0,7);else g.arc(C,C,40,0,7);g.fill();
    g.strokeStyle='rgba(0,0,0,.6)';g.lineWidth=8;g.beginPath();g.arc(C,C,120,0,7);g.stroke();
  });eyeTexCache.set(key,t);return t;}
function makeEye(pos,out,r,col,pupil,fwd,turret){
  const g=new THREE.Group();g.position.copy(pos);
  const z=out.clone().normalize();let y=V(0,1,0).sub(z.clone().multiplyScalar(z.y));if(y.length()<.2)y=fwd.clone().sub(z.clone().multiplyScalar(fwd.dot(z)));y.normalize();
  const x=new THREE.Vector3().crossVectors(y,z);g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z));
  if(turret){const tm=new THREE.Mesh(new THREE.SphereGeometry(r*1.7,24,16),std(col.body,{roughness:.6}));tm.scale.set(1,1,.75);g.add(tm);
    for(let i=0;i<3;i++){const ring=new THREE.Mesh(new THREE.TorusGeometry(r*(1.55-i*.18),r*.06,8,32),std(shadeHex(col.body,-.2)));ring.position.z=r*(.6+i*.25);g.add(ring);}}
  const geo=new THREE.SphereGeometry(r,40,28),p=geo.attributes.position,uv=geo.attributes.uv;
  for(let i=0;i<p.count;i++){const X=p.getX(i),Y=p.getY(i),Z=p.getZ(i);if(Z>0)uv.setXY(i,X/r*.5+.5,Y/r*.5+.5);else uv.setXY(i,.5+X/Math.hypot(X,Y||1e-6)*.5,.5+Y/Math.hypot(X||1e-6,Y)*.5);}
  const ball=new THREE.Mesh(geo,new THREE.MeshPhysicalMaterial({map:eyeTex(col.eye,pupil),roughness:.25,clearcoat:1,clearcoatRoughness:.03}));
  ball.position.z=turret?r*.75:0;g.add(ball);
  const lid=new THREE.Mesh(new THREE.TorusGeometry(r*.97,r*.12,10,32),std(shadeHex(col.body,-.18),{roughness:.7}));lid.position.z=ball.position.z+r*.22;g.add(lid);
  g.userData.eye=true;g.name='eye';
  return g;
}

/* ================= frog ================= */
function buildFrog(c,S,G){
  const k=S.S,col=c.colors,R=rng(c.seed);
  // body: deformed sphere
  const geo=new THREE.SphereGeometry(1,64,48),p=geo.attributes.position;
  for(let i=0;i<p.count;i++){let x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    // x forward. elongate, flatten bottom, pointed snout, hump
    let X=x*1.3,Y=y*.76,Z=z*.86;
    if(x>0){Y*=1-.18*x;Z*=1-.25*x*x;}
    if(y<0)Y*=.75;
    if(x<0&&y>0)Y*=1+.12*(-x);
    p.setXYZ(i,X,Y,Z);}
  geo.computeVertexNormals();
  const skin=paintFrog(c,S);
  const mat=new THREE.MeshPhysicalMaterial({map:skin.map,bumpMap:skin.bump,bumpScale:1.5,roughness:.35,clearcoat:S.gloss||.5,clearcoatRoughness:.25});
  const body=new THREE.Mesh(geo,mat);body.scale.setScalar(k);body.position.set(0,.68*k,0);body.rotation.z=.36;body.castShadow=true;body.name='body';G.add(body);
  const lm=new THREE.MeshPhysicalMaterial({color:col.body,map:skin.legmap,roughness:.35,clearcoat:S.gloss||.5,clearcoatRoughness:.25});
  // hind legs: folded Z (thigh forward, shin back, foot forward)
  for(const sd of[-1,1]){
    const hip=V(-.75*k,.55*k,sd*.62*k),knee=V(.05*k,.36*k,sd*1.0*k),ank=V(-.7*k,.14*k,sd*1.02*k);
    const inner=hip.clone().add(V(.1*k,.05*k,-sd*.25*k));
    const legT=new THREE.Mesh(tube([inner,hip,hip.clone().lerp(knee,.5).add(V(0,.1*k,sd*.1*k)),knee,knee.clone().lerp(ank,.5).add(V(0,-.02*k,sd*.07*k)),ank],u=>u<.5?k*(.32-.14*u/.5):k*(.18-.08*(u-.5)/.5),18,60),lm);legT.castShadow=true;G.add(legT);
    for(let i=0;i<5;i++){const a=-.5+i*.28,dir=V(Math.cos(a),0,sd*(Math.sin(a)*.8+.35)).normalize(),tip=ank.clone().add(dir.multiplyScalar((.55+.12*Math.sin(i*1.3))*k));tip.y=.035;
      const toe=new THREE.Mesh(tube([ank,ank.clone().lerp(tip,.5).setY(.07*k),tip],u=>.055*k*(1-.45*u),8,12),lm);toe.castShadow=true;G.add(toe);
      const pd=new THREE.Mesh(new THREE.SphereGeometry(S.pads?.075*k:.045*k,12,8),std(shadeHex(col.body,.15)));pd.scale.set(1,.5,1);pd.position.copy(tip);G.add(pd);}
  }
  // front legs: elbow out to the side
  for(const sd of[-1,1]){const sh=V(.55*k,.5*k,sd*.5*k),el=V(.68*k,.26*k,sd*.92*k),hand=V(.95*k,.05*k,sd*.86*k);
    G.add(new THREE.Mesh(tube([sh.clone().add(V(-.05*k,.05*k,-sd*.15*k)),sh,el,hand],u=>.16*k*(1-.45*u),14,30),lm));
    for(let i=0;i<4;i++){const a=-.6+i*.42,dir=V(Math.cos(a),0,sd*(Math.sin(a)*.8+.2)).normalize(),tip=hand.clone().add(dir.multiplyScalar(.3*k));tip.y=.03;
      G.add(new THREE.Mesh(tube([hand,tip],u=>.045*k,6,4),lm));const pd=new THREE.Mesh(new THREE.SphereGeometry(S.pads?.065*k:.04*k,10,8),std(shadeHex(col.body,.15)));pd.scale.set(1,.5,1);pd.position.copy(tip);G.add(pd);}}
  // eyes
  const er=.24*k*S.eye;
  for(const sd of[-1,1]){const pos=V(.62*k,1.36*k,sd*.42*k);
    const bump=new THREE.Mesh(new THREE.SphereGeometry(er*1.12,24,16),new THREE.MeshPhysicalMaterial({color:col.body,roughness:.35,clearcoat:.6}));bump.position.copy(pos).add(V(-.03,-.06,0));G.add(bump);
    G.add(makeEye(pos.clone().add(V(.02,.02,sd*.03)),V(.35,.25,sd).normalize(),er,col,S.pupil,V(1,0,0),false));}
  // mouth line + tympanum + nostrils
  for(const sd of[-1,1]){const pts=[];for(let i=0;i<=10;i++){const u=i/10;pts.push(V((1.36-u*.82)*k,(.8-u*.05+.06*Math.sin(u*3))*k,sd*(.4+u*.48)*k));}
    G.add(new THREE.Mesh(tube(pts,()=>.012*k,6,20),std(new THREE.Color(col.body).multiplyScalar(.3))));
    const ty=new THREE.Mesh(new THREE.CircleGeometry(.13*k,24),std(shadeHex(col.body,-.15),{roughness:.4}));ty.position.set(.2*k,1.0*k,sd*.86*k);ty.lookAt(ty.position.clone().add(V(0,.1,sd)));G.add(ty);
    const ns=new THREE.Mesh(new THREE.SphereGeometry(.025*k,8,6),std(0x0a0806));ns.position.set(1.26*k,.98*k,sd*.12*k);G.add(ns);}
  const A={dorsal:[],shoulder:V(-.1*k,1.65*k,0)};
  for(let i=0;i<=30;i++){const u=i/30,x=(.7-u*1.6)*k;const y=(1.7-.35*u*u)*k;A.dorsal.push({p:V(x,y,0),n:V(.15*(u-.3),1,0).normalize(),T:V(1,0,0),s:.32*k,t:u});}
  A.head={p:V(.55*k,1.72*k,0),up:V(0,1,0),fwd:V(1,0,0),side:V(0,0,1),s:.3*k};
  A.neck={p:V(.35*k,1.15*k,0),fwd:V(1,-.1,0).normalize(),up:V(0,1,0),s:.7*k};
  A.jaw={pts:[],up:V(0,1,0),side:V(0,0,1)};for(let i=0;i<7;i++){A.jaw.pts.push({p:V((1.2-i*.12)*k,.68*k,0),q:{N:V(0,1,0),B:V(0,0,1),T:V(1,0,0)}});}
  A.mouth=V(1.38*k,.8*k,0);A.mouthDir=V(1,0,0);A.bodyMesh=body;
  return A;
}
function paintFrog(c,S){
  const R=rng(c.seed),col=c.colors,ps=c.patternSize||1,TW=1024,TH=512;
  // sphere uv: u around (x), v top->bottom
  const map=canvasTex(TW,TH,g=>{g.fillStyle=col.body;g.fillRect(0,0,TW,TH);
    for(let i=0;i<600;i++){g.globalAlpha=.3;g.fillStyle=R()<.5?shadeHex(col.body,-.12):shadeHex(col.body,.12);g.beginPath();g.arc(R()*TW,R()*TH,4+R()*10,0,7);g.fill();}g.globalAlpha=1;
    const P=c.pattern,pc=col.pattern;
    if(P==='spots'){for(let i=0;i<Math.round(60/ps);i++){g.fillStyle=pc;g.beginPath();g.ellipse(R()*TW,TH*(.05+R()*.55),(14+R()*26)*ps,(10+R()*20)*ps,R()*3,0,7);g.fill();}}
    else if(P==='speckles'){for(let i=0;i<2400;i++){g.fillStyle=R()>.4?pc:shadeHex(col.body,.35);g.beginPath();g.arc(R()*TW,R()*TH*.7,(1+R()*3)*ps,0,7);g.fill();}}
    else if(P==='bands'||P==='tiger'||P==='knees'){const n=Math.round(10/ps);g.fillStyle=pc;for(let i=0;i<n;i++){const x=i/n*TW,w=TW/n*(P==='tiger'?.3:.45);g.beginPath();for(let y=0;y<=TH*.7;y+=8)g.lineTo(x+(P==='tiger'?Math.sin(y*.05+i)*w*.6:0),y);for(let y=TH*.7;y>=0;y-=8)g.lineTo(x+w+(P==='tiger'?Math.sin(y*.05+i)*w*.6:0),y);g.fill();}}
    else if(P==='stripe'){g.fillStyle=pc;g.fillRect(0,TH*.14,TW,TH*.06);g.fillRect(0,TH*.36,TW,TH*.05);}
    else if(P==='diamonds'||P==='chevrons'){g.fillStyle=pc;for(let i=0;i<10;i++){const x=(i+.5)/10*TW,y=TH*.22,w=TW/26*ps;g.beginPath();g.moveTo(x,y-w*1.4);g.lineTo(x+w,y);g.lineTo(x,y+w*1.4);g.lineTo(x-w,y);g.fill();}}
    const gr=g.createLinearGradient(0,TH*.55,0,TH);gr.addColorStop(0,'rgba(0,0,0,0)');gr.addColorStop(.25,col.belly);gr.addColorStop(1,col.belly);g.fillStyle=gr;g.fillRect(0,TH*.55,TW,TH*.45);
  });
  const legmap=canvasTex(512,128,g=>{g.fillStyle=col.body;g.fillRect(0,0,512,128);const P=c.pattern;if(P==='bands'||P==='tiger'||P==='knees'){g.fillStyle=col.pattern;for(let i=0;i<6;i++)g.fillRect(i*85+20,0,34*ps,128);}
    else if(P==='spots'||P==='speckles'){for(let i=0;i<40;i++){g.fillStyle=col.pattern;g.beginPath();g.arc(R()*512,R()*128,(5+R()*8)*ps,0,7);g.fill();}}});
  const bump=canvasTex(TW,TH,g=>{g.fillStyle='#808080';g.fillRect(0,0,TW,TH);for(let i=0;i<5000;i++){const x=R()*TW,y=R()*TH,r=1.5+R()*4;const gg=g.createRadialGradient(x,y,0,x,y,r);gg.addColorStop(0,'#c8c8c8');gg.addColorStop(1,'#808080');g.fillStyle=gg;g.beginPath();g.arc(x,y,r,0,7);g.fill();}},false);
  return{map,bump,legmap};
}

/* ================= tarantula ================= */
function buildSpider(c,S,G,anim){
  const k=S.S,col=c.colors,R=rng(c.seed),hairCol=new THREE.Color(S.hair||col.pattern);
  const fur=furTex(c,S);
  const bodyMat=new THREE.MeshPhysicalMaterial({map:fur.map,bumpMap:fur.bump,bumpScale:3,roughness:.9,sheen:1,sheenRoughness:.5,sheenColor:new THREE.Color(S.hair||col.pattern)});
  // cephalothorax
  const ceph=new THREE.Mesh(new THREE.SphereGeometry(1,40,28),bodyMat);ceph.scale.set(.55*k,.25*k,.48*k);ceph.position.set(.25*k,.62*k,0);ceph.castShadow=true;G.add(ceph);
  // abdomen
  const abd=new THREE.Mesh(new THREE.SphereGeometry(1,48,32),bodyMat);abd.scale.set(.78*k,.6*k,.62*k);abd.position.set(-.95*k,.78*k,0);abd.rotation.z=.15;abd.castShadow=true;abd.name='body';G.add(abd);
  // pedicel
  const ped=new THREE.Mesh(new THREE.CylinderGeometry(.08*k,.1*k,.3*k,12),bodyMat);ped.rotation.z=Math.PI/2;ped.position.set(-.25*k,.66*k,0);G.add(ped);
  // abdomen pattern (redknee: none; goliath: none) via texture already
  // eye cluster
  const em=new THREE.MeshPhysicalMaterial({color:col.eye,roughness:.05,clearcoat:1});
  const eyes=[[.42,.88,0,.05],[.47,.86,.07,.035],[.47,.86,-.07,.035],[.38,.87,.08,.03],[.38,.87,-.08,.03],[.5,.84,.0,.03]];
  eyes.forEach(e=>{const m=new THREE.Mesh(new THREE.SphereGeometry(e[3]*k,14,10),em);m.position.set(e[0]*k,e[1]*k,e[2]*k);G.add(m);});
  const mound=new THREE.Mesh(new THREE.SphereGeometry(.1*k,16,10),bodyMat);mound.scale.set(1.2,.6,1);mound.position.set(.43*k,.82*k,0);G.add(mound);
  // chelicerae + fangs
  for(const sd of[-1,1]){const ch=new THREE.Mesh(new THREE.SphereGeometry(.13*k,20,14),bodyMat);ch.scale.set(1.2,1,.8);ch.position.set(.78*k,.55*k,sd*.1*k);G.add(ch);
    const fg=new THREE.Mesh(new THREE.ConeGeometry(.03*k,.16*k,8),std(0x111111,{roughness:.2,metalness:.2}));fg.position.set(.9*k,.42*k,sd*.1*k);fg.rotation.z=Math.PI*.85;G.add(fg);}
  // legs: 4 pairs + pedipalps
  const knee=col.pattern,legMat=(i)=>std(0xffffff,{map:legTex(c,S,i),bumpMap:fur.bump,bumpScale:2,roughness:.95});
  const legs=[];
  const pairs=[[.5,.95,1.0],[.3,.35,1.05],[.1,-.25,1.0],[-.08,-.85,1.1]];
  pairs.forEach((pr,i)=>{for(const sd of[-1,1]){
    const base=V((.25+pr[0]*.6)*k,.58*k,sd*.38*k),dirA=pr[1];
    const out=V(Math.cos(dirA)*.0+Math.sin(dirA)*0,0,0);
    const ang=dirA*.9,hx=Math.cos(ang*1.0)*sd,hz=1;
    const dx=Math.sin(ang),dz=Math.cos(ang);
    const len=1.25*pr[2]*k;
    const p1=base.clone().add(V(dx*len*.35,len*.35,sd*dz*len*.35));
    const p2=base.clone().add(V(dx*len*.7,len*.42,sd*dz*len*.7));
    const p3=base.clone().add(V(dx*len*1.05,len*.12,sd*dz*len*1.05));
    const p4=base.clone().add(V(dx*len*1.25,.04,sd*dz*len*1.25));
    const m=new THREE.Mesh(tube([base,p1,p2,p3,p4],u=>.085*k*(1-.45*u),12,48),legMat(i));m.castShadow=true;G.add(m);legs.push(m);
    addHairs(G,[base,p1,p2,p3,p4],.085*k,hairCol,R,220,.06*k);
  }});
  for(const sd of[-1,1]){const b=V(.72*k,.5*k,sd*.22*k),p1=b.clone().add(V(.25*k,.2*k,sd*.15*k)),p2=b.clone().add(V(.5*k,.05*k,sd*.2*k)),p3=b.clone().add(V(.62*k,-.42*k,sd*.24*k));
    G.add(new THREE.Mesh(tube([b,p1,p2,p3],u=>.07*k*(1-.3*u),10,24),legMat(4)));addHairs(G,[b,p1,p2,p3],.07*k,hairCol,R,90,.05*k);}
  // body hairs
  addShellHairs(G,abd,hairCol,R,900,.09*k);addShellHairs(G,ceph,hairCol,R,300,.05*k);
  const A={dorsal:[],shoulder:V(-.5*k,1.3*k,0)};
  for(let i=0;i<=30;i++){const u=i/30,a=Math.PI*(.15+.7*u),x=-.95*k+Math.cos(a)*.78*k,y=.78*k+Math.sin(a)*.6*k;A.dorsal.push({p:V(x,y,0),n:V(Math.cos(a),Math.sin(a),0),T:V(1,0,0),s:.25*k,t:u});}
  A.head={p:V(.35*k,.86*k,0),up:V(0,1,0),fwd:V(1,0,0),side:V(0,0,1),s:.22*k};
  A.neck={p:V(-.2*k,.68*k,0),fwd:V(1,0,0),up:V(0,1,0),s:.45*k};
  A.jaw={pts:[],up:V(0,1,0),side:V(0,0,1)};for(let i=0;i<6;i++){A.jaw.pts.push({p:V((.75-i*.08)*k,.42*k,0),q:{N:V(0,1,0),B:V(0,0,1),T:V(1,0,0)}});}
  A.mouth=V(.95*k,.45*k,0);A.mouthDir=V(1,0,0);A.bodyMesh=abd;A.spider=true;
  return A;
}
function furTex(c,S){const R=rng(c.seed+7),col=c.colors;
  const map=canvasTex(512,256,g=>{g.fillStyle=col.body;g.fillRect(0,0,512,256);g.globalAlpha=.55;
    for(let i=0;i<9000;i++){const x=R()*512,y=R()*256,l=4+R()*7,a=R()*.6-.3+Math.PI/2;g.strokeStyle=R()<.5?(S.hair||col.pattern):shadeHex(col.body,-.3);g.lineWidth=1;g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l);g.stroke();}
    g.globalAlpha=1;const P=c.pattern;
    if(P==='spots'){for(let i=0;i<30;i++){g.fillStyle=col.pattern;g.beginPath();g.ellipse(R()*512,40+R()*120,8+R()*14,6+R()*10,0,0,7);g.fill();}}
    if(P==='stripe'){g.fillStyle=col.pattern;g.fillRect(0,30,512,22);}
    if(P==='bands'||P==='tiger'){g.fillStyle=col.pattern;for(let i=0;i<8;i++)g.fillRect(i*64,0,22,140);}
    if(P==='chevrons'||P==='diamonds'){g.fillStyle=col.pattern;for(let i=0;i<8;i++){const x=i*64+30;g.beginPath();g.moveTo(x,40);g.lineTo(x+18,70);g.lineTo(x,100);g.lineTo(x-18,70);g.fill();}}
    if(P==='speckles'){for(let i=0;i<900;i++){g.fillStyle=col.pattern;g.fillRect(R()*512,R()*256,2,2);}}
  });
  const bump=canvasTex(256,256,g=>{g.fillStyle='#808080';g.fillRect(0,0,256,256);for(let i=0;i<5000;i++){g.strokeStyle=R()<.5?'#d0d0d0':'#404040';g.beginPath();const x=R()*256,y=R()*256;g.moveTo(x,y);g.lineTo(x+R()*4-2,y+5);g.stroke();}},false);
  bump.wrapS=bump.wrapT=THREE.RepeatWrapping;bump.repeat.set(3,3);
  return{map,bump};
}
function legTex(c,S,i){const col=c.colors,R=rng(c.seed+i);
  return canvasTex(512,64,g=>{g.fillStyle=col.body;g.fillRect(0,0,512,64);g.globalAlpha=.5;
    for(let k=0;k<1500;k++){g.strokeStyle=R()<.5?(S.hair||col.pattern):shadeHex(col.body,-.3);g.beginPath();const x=R()*512,y=R()*64;g.moveTo(x,y);g.lineTo(x+4,y+R()*3);g.stroke();}
    g.globalAlpha=1;const P=c.pattern;
    if(P==='knees'||P==='bands'||P==='tiger'){g.fillStyle=col.pattern;[.28,.58,.86].forEach(u=>{g.fillRect(u*512-14,0,P==='knees'?34:22,64);});g.fillStyle=shadeHex(col.pattern,.3);[.28,.58].forEach(u=>g.fillRect(u*512-14,0,6,64));}
    if(P==='spots'||P==='speckles'){for(let k=0;k<25;k++){g.fillStyle=col.pattern;g.beginPath();g.arc(R()*512,R()*64,3+R()*5,0,7);g.fill();}}
  });}
function addHairs(G,pts,r,color,R,n,len){
  const curve=new THREE.CatmullRomCurve3(pts),arr=[];
  for(let i=0;i<n;i++){const u=R(),p=curve.getPointAt(u),T=curve.getTangentAt(u);let d=V(R()-.5,R()-.5,R()-.5);d.sub(T.clone().multiplyScalar(d.dot(T))).normalize();
    const base=p.clone().add(d.clone().multiplyScalar(r*(1-.45*u)*.9)),tip=base.clone().add(d.multiplyScalar(len*(.5+R())).add(T.clone().multiplyScalar(len*.4)));arr.push(base.x,base.y,base.z,tip.x,tip.y,tip.z);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(arr,3));
  G.add(new THREE.LineSegments(g,new THREE.LineBasicMaterial({color,transparent:true,opacity:.75})));
}
function addShellHairs(G,mesh,color,R,n,len){
  mesh.updateMatrix();const arr=[],m=mesh.matrix;
  for(let i=0;i<n;i++){const d=V(R()*2-1,R()*2-1,R()*2-1).normalize();if(d.y<-.5)continue;
    const b=d.clone().applyMatrix4(m),tip=d.clone().multiplyScalar(1+len/.5).applyMatrix4(m);
    const tipd=b.clone().add(tip.sub(b).normalize().multiplyScalar(len*(.4+R()*.9)));arr.push(b.x,b.y,b.z,tipd.x,tipd.y,tipd.z);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(arr,3));
  G.add(new THREE.LineSegments(g,new THREE.LineBasicMaterial({color,transparent:true,opacity:.7})));
}

/* ================= add-ons ================= */
function addOns(c,S,G,A,anim){
  const col=c.colors,acc=std(col.accent,{roughness:.45}),dark=std(shadeHex(col.accent,-.4),{roughness:.6});
  if(c.addons.glow){const glow=new THREE.PointLight(col.accent,3,6,1.5);glow.position.copy(A.head.p).add(V(0,.8,0));G.add(glow);
    G.traverse(o=>{if(o.isMesh&&o.material&&o.material.emissive){o.material=o.material.clone();o.material.emissive=new THREE.Color(col.accent);o.material.emissiveIntensity=.22;}});
    anim.push(t=>{glow.intensity=2.5+Math.sin(t*3)*1.2;});}
  if(c.addons.spikes||S.ridges&&false){const n=A.spider?9:16;for(let i=0;i<n;i++){const d=A.dorsal[Math.round(i/(n-1)*(A.dorsal.length-1)*.98)],h=Math.max(.12,d.s*1.1)*(1-.55*d.t);
    const cn=new THREE.Mesh(new THREE.ConeGeometry(h*.32,h,6),acc);cn.castShadow=true;
    const dir=d.n.clone().add(d.T.clone().multiplyScalar(-.35)).normalize();cn.position.copy(d.p).add(dir.clone().multiplyScalar(h*.38));cn.quaternion.setFromUnitVectors(V(0,1,0),dir);G.add(cn);}}
  if(c.addons.horns){for(const sd of[-1,1]){const h=A.head,s=A.model?h.s*1.1:Math.max(.18,h.s);const b=h.p.clone().add(h.side.clone().multiplyScalar(sd*s*.55)).add(h.fwd.clone().multiplyScalar(-s*.3));
    const p1=b.clone().add(h.up.clone().multiplyScalar(s*.9)).add(h.fwd.clone().multiplyScalar(-s*.4)).add(h.side.clone().multiplyScalar(sd*s*.2));
    const p2=p1.clone().add(h.up.clone().multiplyScalar(s*.5)).add(h.fwd.clone().multiplyScalar(-s*1.1)).add(h.side.clone().multiplyScalar(sd*s*.15));
    const hm=new THREE.Mesh(tube([b,p1,p2],u=>s*.2*(1-.92*u),10,20),std(0xe9dcc0,{roughness:.35}));hm.castShadow=true;G.add(hm);}}
  if(c.addons.crest){const h=A.head;for(let i=0;i<6;i++){const s=Math.max(.15,h.s),p=h.p.clone().add(h.fwd.clone().multiplyScalar(s*(.6-i*.5))).add(h.up.clone().multiplyScalar(-s*.1));
    const sh=new THREE.Shape();const hh=s*(1.3-i*.12);sh.moveTo(-s*.18,0);sh.quadraticCurveTo(-s*.15,hh*.6,-s*.35,hh);sh.lineTo(s*.18,0);sh.closePath();
    const fin=new THREE.Mesh(new THREE.ExtrudeGeometry(sh,{depth:s*.05,bevelEnabled:false}),acc);fin.position.copy(p);
    const m=new THREE.Matrix4().makeBasis(h.fwd,h.up,h.side);fin.quaternion.setFromRotationMatrix(m);fin.translateZ(-s*.025);G.add(fin);}}
  if(c.addons.beard){A.jaw.pts.forEach((j,i)=>{for(let k2=-1;k2<=1;k2++){const s=A.head.s,len=s*(.55+.25*Math.sin(i+k2));
    const dir=j.q.N.clone().multiplyScalar(-1).add(j.q.B.clone().multiplyScalar(k2*.6)).add(j.q.T.clone().multiplyScalar(-.3)).normalize();
    const cn=new THREE.Mesh(new THREE.ConeGeometry(s*.1,len,6),acc);cn.position.copy(j.p).add(j.q.B.clone().multiplyScalar(k2*s*.35)).add(dir.clone().multiplyScalar(len*.4));cn.quaternion.setFromUnitVectors(V(0,1,0),dir);G.add(cn);}});}
  if(c.addons.frill){const n=A.neck,r=Math.max(.7,n.s*3.2);
    const fr=canvasTex(512,512,g=>{g.fillStyle=col.accent;g.fillRect(0,0,512,512);const cx=256,cy=256;for(let i=0;i<20;i++){const a=i/20*Math.PI*2;g.strokeStyle=shadeHex(col.accent,-.35);g.lineWidth=6;g.beginPath();g.moveTo(cx,cy);g.lineTo(cx+Math.cos(a)*256,cy+Math.sin(a)*256);g.stroke();}
      const gr=g.createRadialGradient(cx,cy,60,cx,cy,256);gr.addColorStop(0,shadeHex(col.accent,.35));gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(0,0,512,512);});
    const geo=new THREE.CircleGeometry(r,48,Math.PI*-.85,Math.PI*1.7);
    // scallop edge
    const pp=geo.attributes.position;for(let i=0;i<pp.count;i++){const x=pp.getX(i),y=pp.getY(i),d=Math.hypot(x,y);if(d>r*.9){const a=Math.atan2(y,x);const f=1-.08*(1+Math.cos(a*14));pp.setXY(i,x*f,y*f);}}
    const m=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({map:fr,side:THREE.DoubleSide,roughness:.6}));
    m.position.copy(n.p);m.quaternion.setFromUnitVectors(V(0,0,1),n.fwd);
    // keep the open side at the bottom
    m.rotateZ(Math.PI*.5);m.translateZ(-.02);m.castShadow=true;G.add(m);
    anim.push(t=>{const s=1+Math.sin(t*1.5)*.03;m.scale.set(s,s,1);});}
  if(c.addons.wings){const W=anim.wing||(anim.wing={move:0,burst:-9});
    const len=A.len||new THREE.Box3().setFromObject(G).getSize(new THREE.Vector3()).x;
    if(A.spider)addInsectWings(G,A,col,len,W,anim);else addDragonWings(G,A,col,S,len,W,anim);}
  // tail tips
  if(A.tail&&c.tail&&c.tail!=='none'){const tp=A.tail.p,dir=A.tail.dir,s=A.model?A.tail.s:Math.max(.14,A.tail.s);
    if(c.tail==='club'){const ball=new THREE.Mesh(new THREE.IcosahedronGeometry(s*1.1,2),std(col.body,{roughness:.6}));ball.position.copy(tp);G.add(ball);
      for(let i=0;i<14;i++){const d=V(Math.random()*2-1,Math.random()*2-1,Math.random()*2-1).normalize();const cn=new THREE.Mesh(new THREE.ConeGeometry(s*.25,s*.9,6),acc);cn.position.copy(tp).add(d.clone().multiplyScalar(s*1.2));cn.quaternion.setFromUnitVectors(V(0,1,0),d);G.add(cn);}}
    if(c.tail==='spear'){const cn=new THREE.Mesh(new THREE.ConeGeometry(s*.9,s*3,4),acc);cn.scale.set(1,1,.35);cn.position.copy(tp).add(dir.clone().multiplyScalar(s*1.3));cn.quaternion.setFromUnitVectors(V(0,1,0),dir);G.add(cn);}
    if(c.tail==='leaf'){const shp=new THREE.Shape();shp.moveTo(0,0);shp.quadraticCurveTo(s*1.4,s*1.2,s*3,0);shp.quadraticCurveTo(s*1.4,-s*1.2,0,0);
      const lf=new THREE.Mesh(new THREE.ShapeGeometry(shp),new THREE.MeshStandardMaterial({color:col.accent,side:THREE.DoubleSide,roughness:.5}));lf.position.copy(tp);
      lf.quaternion.setFromUnitVectors(V(1,0,0),dir);lf.rotateX(Math.PI/2);G.add(lf);}
    if(c.tail==='flame'){const fl=new THREE.Group();fl.position.copy(tp);fl.scale.setScalar(1.5);
      const o=new THREE.Mesh(new THREE.ConeGeometry(s*1.1,s*3.2,16,1,true),new THREE.MeshBasicMaterial({color:0xff6a00,transparent:true,opacity:.9,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,toneMapped:false,depthWrite:false}));o.position.y=s*1.4;
      const i2=new THREE.Mesh(new THREE.ConeGeometry(s*.6,s*2,16,1,true),new THREE.MeshBasicMaterial({color:0xffd040,transparent:true,opacity:.95,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,toneMapped:false,depthWrite:false}));i2.position.y=s*1.0;
      fl.add(o,i2);const pl=new THREE.PointLight(0xff8a2a,2.5,4,1.6);pl.position.y=s*1.2;fl.add(pl);G.add(fl);
      anim.push(t=>{const f=1+Math.sin(t*20)*.08+Math.sin(t*13)*.06;fl.scale.set(1.5/f,1.5*f,1.5/f);pl.intensity=2+Math.sin(t*17)*.6;});}}
}
/* ================= wings =================
   Dragon wings: a real arm (shoulder, elbow, wrist) with four long fingers and a skin that
   stretches between them, rebuilt every frame so the wing can fold flat on the back and
   open out to fly. Insect wings (spiders): two pairs of thin veined wings that shimmer. */
const _cyl=new THREE.CylinderGeometry(.62,1,1,10,1);_cyl.translate(0,.5,0);_cyl.userData.shared=true;
const _knob=new THREE.SphereGeometry(1,12,8);_knob.userData.shared=true;
const _wingTex={};
function wingSkinTex(body,accent){const key=body+accent;if(_wingTex[key])return _wingTex[key];
  const t=canvasTex(512,256,(g,w,h)=>{const NP=4;
    for(let p=0;p<NP;p++){const x0=p*w/NP,x1=(p+1)*w/NP;
      const gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,shadeHex(accent,-.35));gr.addColorStop(.55,accent);gr.addColorStop(.92,shadeHex(accent,.18));gr.addColorStop(1,shadeHex(accent,-.45));
      g.fillStyle=gr;g.fillRect(x0,0,x1-x0+1,h);
      // darker skin along the fingers, lighter in the middle of each panel
      const sg=g.createLinearGradient(x0,0,x1,0);sg.addColorStop(0,'rgba(0,0,0,.35)');sg.addColorStop(.18,'rgba(0,0,0,0)');sg.addColorStop(.5,'rgba(255,255,255,.10)');sg.addColorStop(.82,'rgba(0,0,0,0)');sg.addColorStop(1,'rgba(0,0,0,.35)');g.fillStyle=sg;g.fillRect(x0,0,x1-x0,h);
      // veins branching out from the fingers
      g.strokeStyle=shadeHex(accent,-.5);g.globalAlpha=.55;
      for(let k=0;k<5;k++){const side=k%2?x1:x0,dir=k%2?-1:1;let x=side,y=h*(.08+k*.17);g.lineWidth=2.2;g.beginPath();g.moveTo(x,y);
        for(let q=0;q<6;q++){x+=dir*(w/NP)*.09;y+=h*.035+Math.sin(k*7+q*3)*h*.02;g.lineTo(x,y);if(q==2){g.stroke();g.lineWidth=1.2;g.beginPath();g.moveTo(x,y);}}g.stroke();}
      // little speckles so it reads as skin, not plastic
      g.globalAlpha=.18;for(let k=0;k<160;k++){g.fillStyle=Math.random()<.5?shadeHex(accent,-.5):shadeHex(accent,.4);g.beginPath();g.arc(x0+Math.random()*(x1-x0),Math.random()*h,Math.random()*2.2+.4,0,7);g.fill();}
      g.globalAlpha=1;}});
  t.userData.shared=true;t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;_wingTex[key]=t;return t;}
function wingState(W,t){ // how open the wings are (0 folded .. 1 spread) and how hard they flap
  const dt=W.lt==null?0:Math.min(.1,Math.max(0,t-W.lt));W.lt=t;const b=t-W.burst,burst=b>=0&&b<1.6;
  const target=burst?1:Math.min(1,W.move*1.2);W.e=(W.e||0)+(target-(W.e||0))*Math.min(1,dt*(target>(W.e||0)?5:2.5));
  W.ph=(W.ph||0)+dt*(burst?11:6.5);return {e:W.e,ph:W.ph,amp:burst?.75:.45};}
function addDragonWings(G,A,col,S,len,W,anim){
  const span=THREE.MathUtils.clamp(len*.42,.7,3.2)*(S.plan==='frog'?.8:1);
  const bodyC=col.body,boneM=std(shadeHex(bodyC,-.12),{roughness:.7}),clawM=std(0xefe6d2,{roughness:.35});
  const skin=new THREE.MeshStandardMaterial({map:wingSkinTex(bodyC,col.accent),side:THREE.DoubleSide,roughness:.62,emissive:new THREE.Color(col.accent),emissiveIntensity:.12});
  const fingL=[.78,.92,.84,.66].map(v=>v*span),a1=.3*span,a2=.36*span;
  // bone directions as (sweep back from straight out, lift up): open and folded
  const OPEN={arm:[.35,.42],fore:[-.55,.12],fing:[[-.05,-.02],[.38,-.08],[.78,-.14],[1.15,-.2]]};
  const FOLD={arm:[1.05,.2],fore:[-1.5,.04],fing:[[1.32,-.12],[1.42,-.24],[1.52,-.36],[1.62,-.48]]};
  const NR=9,NC=7,NP=4;
  for(const sd of[-1,1]){
    const wg=new THREE.Group();wg.userData.wing=true;wg.position.copy(A.shoulder).add(V(-span*.02,-span*.02,sd*span*.06));G.add(wg);
    const nV=NP*(NR+1)*(NC+1),pos=new Float32Array(nV*3),uv=new Float32Array(nV*2),idx=[];
    for(let p=0;p<NP;p++)for(let r=0;r<=NR;r++)for(let c=0;c<=NC;c++){const k=(p*(NR+1)+r)*(NC+1)+c;uv[k*2]=(p+c/NC)/NP;uv[k*2+1]=1-r/NR;
      if(r<NR&&c<NC){const a=k,b=k+1,d=k+NC+1,e=d+1;idx.push(a,d,b,b,d,e);}}
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3));geo.setAttribute('uv',new THREE.BufferAttribute(uv,2));geo.setIndex(idx);
    const mem=new THREE.Mesh(geo,skin);mem.castShadow=true;mem.frustumCulled=false;wg.add(mem);
    const seg=()=>{const m=new THREE.Mesh(_cyl,boneM);m.castShadow=true;wg.add(m);return m;};
    const knob=r=>{const m=new THREE.Mesh(_knob,boneM);m.scale.setScalar(r);wg.add(m);return m;};
    const armM=seg(),foreM=seg(),fingM=fingL.map(seg),elbowK=knob(span*.026),wristK=knob(span*.022);
    const thumb=new THREE.Mesh(new THREE.ConeGeometry(span*.016,span*.07,6),clawM);wg.add(thumb);
    const tipC=fingL.map(()=>{const m=new THREE.Mesh(new THREE.ConeGeometry(span*.008,span*.03,5),clawM);wg.add(m);return m;});
    const qf=new THREE.Quaternion(),X=V(1,0,0),Y=V(0,1,0);
    const dir=(yp,o)=>{const v=V(-Math.sin(yp[0])*Math.cos(yp[1]),Math.sin(yp[1]),sd*Math.cos(yp[0])*Math.cos(yp[1]));return v.applyQuaternion(qf);};
    const mix=(a,b,e)=>[a[0]+(b[0]-a[0])*e,a[1]+(b[1]-a[1])*e];
    const place=(m,a,b,r)=>{const d=b.clone().sub(a),l=d.length();m.position.copy(a);m.scale.set(r,Math.max(1e-4,l),r);m.quaternion.setFromUnitVectors(Y,d.divideScalar(l||1));};
    const H=V(-len*.36,-span*.06,sd*span*.03),P=V();
    function pose(t){const st=wingState(W,t),e=st.e,f=1-e;
      const flap=e*(Math.sin(st.ph)*st.amp+.12)+f*.02*Math.sin(t*1.3);qf.setFromAxisAngle(X,-flap*sd);
      const S0=V(0,0,0),E=dir(mix(FOLD.arm,OPEN.arm,e)).multiplyScalar(a1),Wr=E.clone().add(dir(mix(FOLD.fore,OPEN.fore,e)).multiplyScalar(a2));
      const tips=fingL.map((L,i)=>Wr.clone().add(dir(mix(FOLD.fing[i],OPEN.fing[i],e)).multiplyScalar(L*(.72+.28*e))));
      // the outer finger bends down a little on the downstroke
      place(armM,S0,E,span*.024);place(foreM,E,Wr,span*.019);elbowK.position.copy(E);wristK.position.copy(Wr);
      fingM.forEach((m,i)=>place(m,Wr,tips[i],span*(.011-.0012*i)));
      tipC.forEach((m,i)=>{const d=tips[i].clone().sub(Wr).normalize();m.position.copy(tips[i]).addScaledVector(d,span*.012);m.quaternion.setFromUnitVectors(Y,d);});
      const td=dir([-1.3+.6*f,.5]);thumb.position.copy(Wr).addScaledVector(td,span*.04);thumb.quaternion.setFromUnitVectors(Y,td);
      // skin panels: finger to finger, and the last finger back to the body
      const chain=[S0,E,Wr,tips[3]],cl=[0];for(let i=1;i<4;i++)cl.push(cl[i-1]+chain[i].distanceTo(chain[i-1]));
      const along=(r,out)=>{const L=r*cl[3];let i=1;while(i<3&&cl[i]<L)i++;const u=(L-cl[i-1])/Math.max(1e-6,cl[i]-cl[i-1]);return out.copy(chain[i-1]).lerp(chain[i],u);};
      const a=V(),b=V();let k=0;
      for(let p=0;p<NP;p++){const sc=p<3?.2:.3;
        for(let r=0;r<=NR;r++)for(let c=0;c<=NC;c++){const cc=c/NC,rr=r/NR*(1-sc*Math.sin(Math.PI*cc)*Math.pow(r/NR,3));
          if(p<3){a.copy(Wr).lerp(tips[p],rr);b.copy(Wr).lerp(tips[p+1],rr);}else{along(rr,a);b.copy(H).multiplyScalar(rr);}
          P.copy(a).lerp(b,cc);const w=a.distanceTo(b);P.y-=Math.sin(Math.PI*cc)*Math.sin(Math.PI*Math.min(1,rr*1.1))*w*.16*(.4+.6*e);
          pos[k++]=P.x;pos[k++]=P.y;pos[k++]=P.z;}}
      geo.attributes.position.needsUpdate=true;geo.computeVertexNormals();geo.computeBoundingSphere();}
    pose(0);anim.push(pose);}
}
const _bugTex={};
function insectWingTex(tint){if(_bugTex[tint])return _bugTex[tint];
  const t=canvasTex(512,160,(g,w,h)=>{g.clearRect(0,0,w,h);
    const out=(x)=>{const u=x/w;return [h*.5-h*.46*Math.pow(Math.sin(Math.PI*Math.min(1,u*1.05)),.6)*(u<.08?u/.08:1),h*.5+h*.4*Math.pow(Math.sin(Math.PI*Math.min(1,u*1.02)),.75)*(u<.12?u/.12:1)];};
    g.beginPath();for(let x=0;x<=w;x+=4)g.lineTo(x,out(x)[0]);for(let x=w;x>=0;x-=4)g.lineTo(x,out(x)[1]);g.closePath();
    g.fillStyle='rgba(235,240,255,.22)';g.fill();g.save();g.clip();
    const tg=g.createLinearGradient(0,0,w,0);tg.addColorStop(0,tint+'66');tg.addColorStop(.35,tint+'00');g.fillStyle=tg;g.fillRect(0,0,w,h);
    g.strokeStyle='rgba(40,34,30,.8)';
    // long veins along the wing, then cross veins making little cells
    const ys=[.1,.2,.32,.46,.6,.74,.86];ys.forEach((f,i)=>{g.lineWidth=i<2?3:1.4;g.beginPath();for(let x=0;x<=w;x+=8){const [a,b]=out(x);g.lineTo(x,a+(b-a)*f+Math.sin(x*.02+i)*2);}g.stroke();});
    g.lineWidth=.8;for(let x=20;x<w-10;x+=11+Math.random()*7){const [a,b]=out(x);for(let i=0;i<ys.length-1;i++){if(Math.random()<.25)continue;const y0=a+(b-a)*ys[i],y1=a+(b-a)*ys[i+1];g.beginPath();g.moveTo(x+Math.random()*4,y0);g.lineTo(x+Math.random()*4-2,y1);g.stroke();}}
    g.fillStyle='rgba(30,24,20,.85)';const px=w*.83,[pa]=out(px);g.fillRect(px,pa+2,w*.06,h*.06);
    g.restore();g.lineWidth=2.5;g.strokeStyle='rgba(40,34,30,.85)';g.beginPath();for(let x=0;x<=w;x+=4)g.lineTo(x,out(x)[0]);for(let x=w;x>=0;x-=4)g.lineTo(x,out(x)[1]);g.stroke();},true,false);
  t.userData.shared=true;_bugTex[tint]=t;return t;}
function addInsectWings(G,A,col,len,W,anim){
  const L0=THREE.MathUtils.clamp(len*.95,.8,3.4);
  const mat=new THREE.MeshPhysicalMaterial({map:insectWingTex(shadeHex(col.accent,0)),transparent:true,depthWrite:false,side:THREE.DoubleSide,roughness:.15,metalness:0,iridescence:1,iridescenceIOR:1.35,iridescenceThicknessRange:[200,700],alphaTest:.02});
  const pairs=[{L:L0,C:L0*.3,open:[.25,.62],fold:[2.78,.1],x:.05},{L:L0*.86,C:L0*.33,open:[.75,.45],fold:[2.92,.06],x:-.05}];
  const X=V(1,0,0),Y=V(0,1,0),qf=new THREE.Quaternion();
  for(const pr of pairs)for(const sd of[-1,1]){
    const geo=new THREE.PlaneGeometry(1,1,16,4);geo.translate(.5,0,0);
    const pa=geo.attributes.position;for(let i=0;i<pa.count;i++){const x=pa.getX(i),y=pa.getY(i);pa.setXYZ(i,x*pr.L,y*pr.C,Math.sin(Math.PI*x)*Math.abs(y)*pr.C*.15);}
    geo.computeVertexNormals();
    const m=new THREE.Mesh(geo,mat);m.renderOrder=2;m.castShadow=true;m.frustumCulled=false;
    const wg=new THREE.Group();wg.userData.wing=true;wg.position.copy(A.shoulder).add(V(pr.x*L0,L0*.05,sd*L0*.03));wg.add(m);G.add(wg);
    const ph0=pr===pairs[0]?0:1.4;
    function pose(t){const st=wingState(W,t),e=st.e;
      const yaw=pr.fold[0]+(pr.open[0]-pr.fold[0])*e,pit=pr.fold[1]+(pr.open[1]-pr.fold[1])*e;
      const flap=e*Math.sin(st.ph*4.2+ph0)*(st.amp+.15);qf.setFromAxisAngle(X,-flap*sd);
      const Lx=V(-Math.sin(yaw)*Math.cos(pit),Math.sin(pit),sd*Math.cos(yaw)*Math.cos(pit)).applyQuaternion(qf);
      const up=V(0,1,0).applyQuaternion(qf);let Ly=new THREE.Vector3().crossVectors(up,Lx).normalize().multiplyScalar(sd);
      if(Ly.lengthSq()<1e-6)Ly=V(sd,0,0);const Lz=new THREE.Vector3().crossVectors(Lx,Ly).normalize();
      m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(Lx,Ly,Lz));}
    pose(0);anim.push(pose);}
}

/* ================= tongue ================= */
function addTongue(S,G,A){
  if(S.tongue==='none'||!A.mouth)return null;
  const g=new THREE.Group();g.position.copy(A.mouth);g.quaternion.setFromUnitVectors(V(1,0,0),A.mouthDir.clone().normalize());
  const m=new THREE.MeshPhysicalMaterial({color:S.tongue==='fork'?0xc83a52:0xe7728a,roughness:.3,clearcoat:.8});
  if(S.tongue==='fork'){g.add(new THREE.Mesh(tube([V(0,0,0),V(.35,0,0),V(.5,0,.06)],()=>.018,6,12),m));g.add(new THREE.Mesh(tube([V(.35,0,0),V(.5,0,-.06)],()=>.016,6,6),m));}
  else if(S.tongue==='long'){g.add(new THREE.Mesh(tube([V(0,0,0),V(.7,.02,0),V(1.5,0,0)],()=>.05,10,24),m));const b=new THREE.Mesh(new THREE.SphereGeometry(.1,14,10),m);b.position.set(1.5,0,0);g.add(b);}
  else g.add(new THREE.Mesh(tube([V(0,0,0),V(.25,-.02,0)],()=>.05,8,6),m));
  g.scale.set(.001,1,1);g.visible=false;G.add(g);return g;
}

/* ================= motion (GPU) ================= */
const MOTION_GLSL=`
uniform float uT,uMove,uAmp,uK,uW,uReact,uHeadR,uLiftAll,uPh;
uniform mat4 uRoot,uRootInv;
uniform int uPlan;
uniform vec3 uHead;
uniform vec4 uFeet[4];
uniform vec4 uFeetB[4];
vec3 creatureDisp(vec3 p){
  vec3 d=vec3(0.);
  float hw=smoothstep(0.,uHeadR,distance(p,uHead));
  float tm=uPh;
  if(uPlan==0){ // lizard
    d.z+=uMove*uAmp*hw*sin(tm-uK*(uHead.x-p.x));
    for(int i=0;i<4;i++){vec4 f=uFeet[i];vec4 b=uFeetB[i];
      float w=(1.-smoothstep(0.,f.w,distance(p.xz,f.xy)))*(1.-smoothstep(0.,b.z,p.y));
      float ph=tm+f.z;d.y+=uMove*w*max(0.,sin(ph))*b.x;d.x+=uMove*w*cos(ph)*b.y;}
    d.y+=uMove*.012*sin(tm*2.);
  } else if(uPlan==1){ // snake
    float g=1.-smoothstep(.25,.9,p.y);
    d.z+=uMove*uAmp*hw*g*sin(tm-uK*p.x);
    d.x+=uMove*uAmp*.4*hw*g*cos(tm-uK*p.z);
    float raised=smoothstep(.2,.6,p.y);
    d.y+=raised*.035*sin(uT*1.6);
    d.x+=raised*uReact*.45;
  } else if(uPlan==3){ // spider
    float r=length(p.xz);float leg=smoothstep(.55,1.4,r);
    d.y+=uMove*leg*.035*sin(uT*7.+atan(p.z,p.x)*5.);
    d.y+=uReact*smoothstep(.3,1.3,p.x)*smoothstep(.0,.6,abs(p.z)+.2)*.55*leg;
  }
  return d;
}
`;
function addMotion(root,U){
  const inject=m=>{if(m.userData.motion)return;m.userData.motion=true;
    m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U);
      sh.vertexShader=MOTION_GLSL+sh.vertexShader.replace('#include <project_vertex>',
        'vec4 wPos=modelMatrix*vec4(transformed,1.0);vec4 lP=uRootInv*wPos;wPos.xyz+=mat3(uRoot)*creatureDisp(lP.xyz);vec4 mvPosition=viewMatrix*wPos;gl_Position=projectionMatrix*mvPosition;');};
    m.customProgramCacheKey=()=> 'creatureMotion';m.needsUpdate=true;};
  root.traverse(o=>{if(!o.material)return;(Array.isArray(o.material)?o.material:[o.material]).forEach(inject);
    if(o.isMesh&&o.castShadow){const dm=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});inject(dm);o.customDepthMaterial=dm;}});
}

/* ================= public: build ================= */
/* ================= sculpted 3D models (GLB) =================
   Species listed here use a sculpted, rigged model file instead of the procedural body.
   Colours are repainted per creature from a mask texture (R belly, G pattern, B scale shading, A per-scale tint). */
const LZ={idle:'idle',move:'move',flick:'bite',react:'react',die:'death'};
// evens out how big each creature looks next to the others (their models came from different starting sizes)
export const GAME_SCALE={mantis:1.2,tigress:1.1,phoenix:1.25,fox:.9,turtle:1.1,panda:.85,goat:.9,axolotl:1.45,rhino:1.15,bunny:.72,toonCobra:1.8,toonChameleon:1.4,toonFrog:.8,gecko:1.5,spike:1.5,jerry:1,snips:.95,chomper:1.45,gryff:1.2,loki:1};
export const MODEL_FILES={
  toonChameleon:{glb:'models/chameleon_toon.glb?v=1',fit:'length',toon:{ref:.275,kmin:.03,kmax:2.8,region:.68,contrast:1.7,lineAmt:.45,cw:.365,belly:.455,bmin:.3,bmax:1.25,iris:.208},clips:{idle:'idle',move:'walk',flick:'strike',react:'display',die:'death',hurt:'hurt',eat:'eat',tongue:'tongue',happy:'happy',jump:'jump'}},
  toonFrog:{glb:'models/frog_toon.glb?v=1',fit:'length',toon:{ref:.458,kmin:.3,kmax:1.8,region:.44,cw:.5,belly:.876,bmin:.5,bmax:1.15,iris:.256,mask:'spots',lineAmt:1},clips:{idle:'idle',move:'walk',flick:'strike',react:'croak',die:'death',hurt:'hurt',eat:'eat',tongue:'tongue',happy:'happy',jump:'jump'}},
  gecko:{glb:'models/gecko_toon.glb?v=1',fit:'length',skins:true,clips:{idle:'idle',move:'move',flick:'attack',react:'tail_swipe',die:'death',hurt:'hurt',eat:'eat',happy:'happy',dash:'dash',swipe:'tail_swipe'}},
  snips:{glb:'models/snips.glb?v=1',fit:'length',limbX:/^(Tail|Stinger)/,clips:{idle:'idle',move:'move',flick:'attack',react:'pinch',die:'death',hurt:'hurt',eat:'eat',happy:'happy'}},
  spike:{glb:'models/spike.glb?v=1',fit:'length',skins:true,clips:{idle:'idle',move:'move',flick:'attack',react:'beard_puff',die:'death',hurt:'hurt',eat:'eat',happy:'happy',dash:'dash',swipe:'tail_swipe',idle2:'head_bob'}},
  gryff:{glb:'models/gryff.glb?v=1',fit:'forward',clips:{idle:'idle',move:'move',flick:'attack',react:'divine_strike',die:'death',hurt:'hurt',eat:'eat',happy:'victory',idle2:'wing_spread',glide:'flight'}},
  bunny:{glb:'models/bunny.glb?v=1',fit:'length',skins:true,limbX:/^Ear/,clips:{idle:'idle',move:'hop',flick:'attack',react:'thump',die:'death',hurt:'hurt',eat:'eat',happy:'happy',jump:'jump'}},
  rhino:{glb:'models/rhino.glb?v=1',fit:'length',skins:true,limbX:/^Ear/,clips:{idle:'idle',move:'move',flick:'attack',react:'stomp',die:'death',hurt:'hurt',eat:'eat',happy:'happy',jump:'jump',dash:'charge'}},
  axolotl:{glb:'models/axolotl.glb?v=1',fit:'length',skins:true,limbX:/^Gill/,clips:{idle:'idle',move:'move',flick:'attack',react:'swim',die:'death',hurt:'hurt',eat:'eat',happy:'happy',jump:'jump',idle2:'gill_wiggle',glide:'swim'}},
  goat:{glb:'models/goat.glb?v=1',fit:'length',skins:true,limbX:/^Ear/,clips:{idle:'idle',move:'move',flick:'attack',react:'headbutt',die:'death',hurt:'hurt',eat:'eat',happy:'happy',jump:'climb_hop',dash:'headbutt'}},
  panda:{glb:'models/panda.glb?v=1',fit:'length',skins:true,limbX:/^Ear/,clips:{idle:'idle',move:'move',flick:'attack',react:'roll',die:'death',hurt:'hurt',eat:'eat',happy:'happy',jump:'jump',idle2:'bamboo_munch',dash:'roll'}},
  turtle:{glb:'models/turtle.glb?v=1',fit:'length',skins:true,tint:{Shell:1.45},clips:{idle:'idle',move:'move',flick:'attack',react:'shell_hide',die:'death',hurt:'hurt',eat:'eat',happy:'happy',jump:'jump',dash:'shell_spin',swipe:'shell_spin'}},
  tigress:{glb:'models/tigress.glb?v=1',fit:'length',skins:true,limbX:/^Ear/,clips:{idle:'idle',move:'move',flick:'attack',react:'roar',die:'death',hurt:'hurt',eat:'eat',happy:'happy',jump:'jump',dash:'pounce',swipe:'star_strike'}},
  mantis:{glb:'models/mantis.glb?v=1',fit:'length',skins:true,limbX:/^(Antenna|Wing|Shoulder|Sickle|Hook)/,clips:{idle:'idle',move:'move',flick:'attack',react:'roar',die:'death',hurt:'hurt',eat:'eat',happy:'happy',jump:'jump',slash:'slash_combo',leap:'leap_strike',summon:'summon',stagger:'stagger'}},
  fox:{glb:'models/fox.glb?v=1',fit:'length',skins:true,limbX:/^Ear/,clips:{idle:'idle',move:'move',flick:'attack',react:'pounce',die:'death',hurt:'hurt',eat:'eat',happy:'happy',jump:'jump',dash:'pounce'}},
  phoenix:{glb:'models/phoenix.glb?v=1',fit:'forward',skins:true,alt:{aureate:'phoenixAureate'},limbX:/^(Wing|Wrist|Crest|FireBurst)/,clips:{idle:'idle',move:'move',flick:'attack',react:'fire_burst',die:'death',hurt:'hurt',eat:'eat',happy:'happy',jump:'jump',glide:'fly'}},
  phoenixAureate:{glb:'models/phoenix_aureate.glb?v=1',fit:'forward',skins:true,limbX:/^(Wing|Wrist|Crest|FireBurst)/,clips:{idle:'idle',move:'move',flick:'attack',react:'fire_burst',die:'death',hurt:'hurt',eat:'eat',happy:'happy',jump:'jump',glide:'fly'}},
  chomper:{glb:'models/chomper.glb?v=1',fit:'length',clips:{idle:'idle',move:'move',flick:'attack',react:'tail_swipe',die:'death',hurt:'hurt',eat:'eat',happy:'happy'}},
  jerry:{glb:'models/jerry.glb?v=1',fit:'length',clips:{idle:'idle',move:'move',flick:'attack',react:'rear_up',die:'death',hurt:'hurt',eat:'eat',happy:'happy'}},
  loki:{glb:'models/loki.glb?v=1',fit:'length',clips:{idle:'idle',move:'move',flick:'attack',react:'bark',die:'death',hurt:'hurt',eat:'eat',happy:'happy'}},
  toonCobra:{glb:'models/pip3.glb?v=1',fit:'height',skins:true,clips:{idle:'idle',move:'move',flick:'attack',react:'hood_up',die:'death',hurt:'hurt',eat:'eat',tongue:'tongue',happy:'happy',jump:'jump'}}};
const MODELS={};
const loader=new GLTFLoader();loader.setMeshoptDecoder(MeshoptDecoder);
const PENDING={};
function loadOne(sp){if(!PENDING[sp])PENDING[sp]=loadOne_(sp);return PENDING[sp];}
async function loadOne_(sp){
  const f=MODEL_FILES[sp];if(!f||MODELS[sp])return;
  try{
    const [gl,img]=await Promise.all([loader.loadAsync(new URL(f.glb,import.meta.url).href),f.mask?new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=new URL(f.mask,import.meta.url).href;}):null]);
    gl.scene.traverse(o=>{if(o.isMesh){o.geometry.userData.shared=true;for(const k of ['map','normalMap','roughnessMap','metalnessMap'])if(o.material[k])o.material[k].userData.shared=true;}});
    if(f.toon){if(f.clips.react==='hood_up')boostHood(gl);try{const mi=(gl.parser.json.materials||[]).findIndex(m=>m.name==='Scale_Outlines'||m.name==='Spot_Mask');if(mi>=0){const om=await gl.parser.getDependency('material',mi);if(om&&om.map){om.map.userData.shared=true;gl.userData.outline=om.map;}}}catch(e){console.warn('outline',e);}}
    const M={gltf:gl,f,tex:new Map()};
    if(img){const cv=document.createElement('canvas');cv.width=img.width;cv.height=img.height;const g=cv.getContext('2d');g.drawImage(img,0,0);M.mask=g.getImageData(0,0,img.width,img.height);M.w=img.width;M.h=img.height;}
    M.key=sp;MODELS[sp]=M;
    try{window.dispatchEvent(new CustomEvent('creaturemodel',{detail:sp}));}catch(e){}
  }catch(e){console.warn('model failed, using the drawn body instead',sp,e);}
}
// load the creatures the player uses first, then the rest quietly in the background
function wantedSpecies(){const out=[];try{for(const k of ['jsgames.activeCreature','jsgames.draft']){const v=JSON.parse(localStorage.getItem(k)||'null');if(v&&v.species)out.push(v.species);}
  const list=JSON.parse(localStorage.getItem('jsgames.creatures')||'[]');list.forEach(x=>x&&x.species&&out.push(x.species));}catch(e){}return [...new Set(out)];}
const first=wantedSpecies().filter(sp=>MODEL_FILES[sp]).slice(0,4);
try{await Promise.race([Promise.all(first.map(loadOne)),new Promise(r=>setTimeout(r,10000))]);}catch(e){}
// only the creatures you use are downloaded up front; the rest load when they're needed
export const modelsReady=Promise.all(first.map(loadOne)).catch(()=>{});
export function thumbUrl(sp){return new URL('thumbs/'+sp+'.webp',import.meta.url).href;}
export function whenModel(sp){return MODELS[sp]?Promise.resolve():loadOne(sp);}
// everything a saved creature needs before it can be shown (its model, plus a skin's own model if it has one)
export function whenChar(c){if(!c)return Promise.resolve();const f=MODEL_FILES[c.species],ks=[c.species];if(f&&f.alt&&f.alt[c.skin])ks.push(f.alt[c.skin]);return Promise.all(ks.filter(k=>MODEL_FILES[k]).map(whenModel)).catch(()=>{});}
// Pip's hood barely opened: spread the hood ribs further in the 'hood up' move
function boostHood(gl){const clip=gl.animations.find(a=>a.name==='hood_up');if(!clip)return;const rest={};gl.scene.traverse(o=>{rest[o.name]=o.quaternion.clone();});
  const q=new THREE.Quaternion(),r=new THREE.Quaternion(),ri=new THREE.Quaternion(),d=new THREE.Quaternion(),ax=new THREE.Vector3();
  for(const t of clip.tracks){const m=t.name.match(/^(Rib_[^.]+)\.quaternion$/);if(!m||!rest[m[1]])continue;r.copy(rest[m[1]]);ri.copy(r).invert();const v=t.values;
    for(let i=0;i<v.length;i+=4){q.fromArray(v,i);d.copy(ri).multiply(q);if(d.w<0){d.x=-d.x;d.y=-d.y;d.z=-d.z;d.w=-d.w;}const ang=2*Math.acos(Math.min(1,d.w)),sn=Math.sqrt(Math.max(1e-9,1-d.w*d.w));ax.set(d.x/sn,d.y/sn,d.z/sn);
      if(ang>1e-4){d.setFromAxisAngle(ax,Math.min(1.4,ang*1.5));q.copy(r).multiply(d);q.toArray(v,i);}}}}
// Pip's painted skin, recoloured with the Lab colours: scale outlines kept, belly and scales take the chosen colours, eyes keep their sparkle
const TOON_PAT={none:0,spots:1,bands:2,stripe:3,diamonds:4,chevrons:5,speckles:6,tiger:7,knees:2};
function toonSkin(m,c,S,outline,cfg){cfg=(cfg&&typeof cfg==='object')?cfg:{ref:.115,ref2:.2,kmin:.55,kmax:1.35,region:.705,cw:.395,belly:.48,bmin:.62,bmax:1.18,iris:.12,headSpots:true};const col=c.colors||S.colors,part=m.name,F=v=>(+v).toFixed(4);
  if(part==='Eyes'||part==='Mouth'||part==='Scale_Outlines'||part==='Spot_Mask')return;
  const U={tBody:{value:new THREE.Color(col.body)},tBelly:{value:new THREE.Color(col.belly)},tPat:{value:new THREE.Color(col.pattern)},tEye:{value:new THREE.Color(col.eye)},tPid:{value:TOON_PAT[c.pattern]||0},tPs:{value:c.patternSize||1},tSeed:{value:(c.seed||1)%97},tOut:{value:outline||null}};
  const body=part==='Body'||part==='Hazelnut',useOut=body&&!!outline;
  m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U);
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
uniform vec3 tBody,tBelly,tPat,tEye;uniform float tPid,tPs,tSeed;uniform sampler2D tOut;
float th(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7))+tSeed)*43758.5453);}
float tcell(vec2 p){vec2 i=floor(p),f=fract(p);float d=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y);vec2 o=vec2(th(i+g),th(i+g+3.7));d=min(d,length(g+o-f));}return d;}`)
    .replace('#include <map_fragment>',`vec4 tx=texture2D(map,vMapUv);vec3 tc=tx.rgb;vec2 tu=vMapUv;float L=dot(tc,vec3(.299,.587,.114));
  ${part==='Belly'?`tc=tBelly*clamp(L/${F(cfg.belly)},${F(cfg.bmin)},${F(cfg.bmax)});`:part==='Iris'?`tc=tEye*clamp(L/${F(cfg.iris)},.4,2.2);`:`
  float ref=tu.y<${F(cfg.region)}?${F(cfg.ref)}:${F(cfg.ref2||cfg.ref)};float k=clamp(pow(L/ref,${F(cfg.contrast||1)}),${F(cfg.kmin)},${F(cfg.kmax)});
  float line=${useOut?(cfg.mask==='spots'?`1.-texture2D(tOut,tu).r`:`(tu.y<${F(cfg.region)}?1.-texture2D(tOut,tu).r:0.)`):`1.-smoothstep(ref*.3,ref*.68,L)`};vec3 b=tBody*k;
  if(tu.y<${F(cfg.region)}&&abs(tu.x-.5)<${F(cfg.cw)}&&tPid>.5){float v=tu.y/${F(cfg.region)}*14./tPs,u=(tu.x-.5)/${F(cfg.cw*2)};float pm=0.;
    if(tPid<1.5)pm=1.-smoothstep(.22,.3,tcell(vec2(u*4.,v)*1.3));
    else if(tPid<2.5)pm=step(fract(v*.5),.38);
    else if(tPid<3.5)pm=1.-smoothstep(.07,.1,abs(u));
    else if(tPid<4.5)pm=1.-smoothstep(.3,.36,abs(fract(v*.5)-.5)+abs(u)*.9);
    else if(tPid<5.5)pm=step(fract(v*.5+abs(u)*1.2),.3);
    else if(tPid<6.5)pm=step(.82,th(floor(vec2(u*40.,v*6.))));
    else pm=step(fract(v*.5+sin(u*9.+v)*.12),.24)*step(abs(u),.42);
    b=mix(b,tPat*k,pm);}
  else if(${cfg.headSpots?'true':'false'}&&tu.y>=${F(cfg.region)}&&tPid>.5&&tPid<1.5){float pm=1.-smoothstep(.2,.28,tcell(tu*vec2(18.,30.)/tPs));b=mix(b,tPat*k,pm*.85);}
  tc=mix(b,${cfg.mask==='spots'?'tPat*clamp(k,.6,1.2)':'tBody*.2'},clamp(line,0.,1.)*${F(cfg.lineAmt||.85)});`}
  diffuseColor*=vec4(tc,tx.a);`);};
  m.customProgramCacheKey=()=>'toon3'+part+JSON.stringify(cfg);m.userData.toon=true;}
function hexRGB(h){const n=parseInt(h.slice(1),16);return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];}
function modelSkin(M,colors){
  const key=[colors.body,colors.belly,colors.pattern].join();if(M.tex.has(key))return M.tex.get(key);
  const B=hexRGB(colors.body),Y=hexRGB(colors.belly),P=hexRGB(colors.pattern),m=M.mask.data,n=M.w*M.h;
  const cv=document.createElement('canvas');cv.width=M.w;cv.height=M.h;const g=cv.getContext('2d');const out=g.createImageData(M.w,M.h),o=out.data;
  const lin=x=>Math.pow(x,2.2),srgb=x=>Math.pow(Math.max(0,Math.min(1,x)),1/2.2);
  const Bl=B.map(lin),Yl=Y.map(lin),Pl=P.map(lin);
  for(let i=0;i<n;i++){const j=i*4,bel=m[j]/255,pat=m[j+1]/255,H=m[j+2]/255,cell=m[j+3]/255;
    const sh=Math.pow(.55+.45*H,.7);
    for(let k=0;k<3;k++){let c=Bl[k]*(.86+.28*cell);c=c*(1-pat)+Pl[k]*(.85+.3*cell)*pat;c=c*(1-bel)+Yl[k]*(.92+.12*cell)*bel;o[j+k]=srgb(c*sh)*255;}
    o[j+3]=255;}
  g.putImageData(out,0,0);const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.flipY=false;t.anisotropy=4;t.userData.shared=true;
  M.tex.set(key,t);if(M.tex.size>24){const k0=M.tex.keys().next().value;M.tex.get(k0).dispose();M.tex.delete(k0);}return t;}
/* procedural skin: scales, bumps and pattern drawn from the bind-pose position, so nothing stretches when it moves */
const PATID={none:0,spots:1,bands:2,stripe:3,diamonds:4,chevrons:5,speckles:6,tiger:7,knees:8};
const SKIN_GLSL=`
uniform vec3 uBody,uBelly,uPat,uAcc,uHair,uPS,uPO;uniform float uFur;varying float vAcc;uniform float uPatType,uPatSize,uSeed,uGran,uTub,uTubAmt,uBumpK,uScute,uGloss;
varying vec3 vBP;varying vec3 vBN;
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
vec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return .5*vn(p)+.3*vn(p*2.03)+.2*vn(p*4.01);}
vec3 voro(vec3 p){vec3 i=floor(p),f=fract(p);float d1=8.,d2=8.,id=0.;
  for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec3 o=vec3(x,y,z);vec3 r=o+h33(i+o)*.9+.05-f;float d=dot(r,r);
    if(d<d1){d2=d1;d1=d;id=h31(i+o+7.3);}else if(d<d2)d2=d;}
  return vec3(sqrt(d1),sqrt(d2),id);}
vec3 perturbArb(vec3 sp,vec3 sn,vec2 dH,float fd){vec3 sx=dFdx(sp),sy=dFdy(sp);vec3 r1=cross(sy,sn),r2=cross(sn,sx);float det=dot(sx,r1)*fd;
  vec3 g=sign(det)*(dH.x*r1+dH.y*r2);return normalize(abs(det)*sn-g);}
float skinH;
`;
const SKIN_COLOR=`
{ vec3 p=vBP; float fw=length(fwidth(p));
  vec3 g=voro(p/uGran); float gran=smoothstep(.0,.3,g.y-g.x);
  vec3 tb=voro(p/uTub+11.); float tub=(1.-smoothstep(.22,.42,tb.x))*step(.42,tb.z)*smoothstep(-.35,.15,vBN.y)*uTubAmt;
  float fadeG=1.-smoothstep(uGran*.35,uGran*1.05,fw), fadeT=1.-smoothstep(uTub*.32,uTub,fw);
  if(uScute>.5){ // armour plates (crocodile): rows of rectangles on the back and tail
    vec2 q=vec2(abs(p.x)/(uTub*1.2),p.z/(uTub*1.5)); vec2 f=abs(fract(q)-.5); float plate=smoothstep(.5,.36,max(f.x,f.y));
    float back=smoothstep(.0,.45,vBN.y); tub=max(tub*(1.-back),plate*back*(.6+.4*h31(floor(vec3(q,1.)))));}
  skinH=gran*.35*fadeG+tub*1.0*fadeT;
  float belly=smoothstep(-.15,-.55,vBN.y);
  float s=uPatSize, pat=0., n=fbm(p*90.+uSeed);
  int T=int(uPatType+.5);
  if(T==1){vec3 v=voro(p/(.0085*s)+uSeed);pat=1.-smoothstep(.30,.36,v.x+(n-.5)*.12);pat*=step(.18,v.z);}
  else if(T==2){pat=smoothstep(.06,.0,abs(fract(p.z/(.026*s)+(n-.5)*.35)-.5)-.17);}
  else if(T==3){pat=smoothstep(.0012,.0,abs(p.x)-.0045*s*(1.+(n-.5)*.6))*smoothstep(-.1,.4,vBN.y);}
  else if(T==4){float d=abs(fract(p.z/(.022*s))-.5)*1.3+abs(p.x)/(.016*s);pat=smoothstep(.08,.0,abs(d-.34)-.05)*smoothstep(-.1,.5,vBN.y);}
  else if(T==5){pat=smoothstep(.07,.0,abs(fract((p.z+abs(p.x)*1.3)/(.02*s)+(n-.5)*.2)-.5)-.13)*smoothstep(-.2,.4,vBN.y);}
  else if(T==6){vec3 v=voro(p/(.0026*s)+uSeed);pat=(1.-smoothstep(.25,.33,v.x))*step(.55,v.z);}
  else if(T==7){pat=smoothstep(.06,.0,abs(fract((p.z+.35*abs(p.x)+(n-.5)*.012)/(.024*s))-.5)-.15)*smoothstep(-.3,.3,vBN.y);}
  else if(T==8){pat=step(.026,abs(p.x))*smoothstep(.06,.0,abs(fract(length(p.xz-vec2(sign(p.x)*.017,p.z))/(.008*s))-.5)-.14);}
  pat*=1.-belly*.85;
  vec3 col=mix(uBody*(.88+.24*h31(floor(p/uGran))),uPat,pat);
  col=mix(col,uBelly,belly);
  col*=.72+.28*mix(1.,gran,fadeG);
  col=mix(col,col*1.12+.03,tub*fadeT*.6);
  col=mix(col,uAcc*(.8+.3*gran),vAcc);
  if(uFur>0.){float rim=pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),2.);float strand=vn(p/vec3(.0003,.0003,.0012)*1.);
    col=mix(col,mix(uHair,uAcc,vAcc*.7),clamp(rim*uFur*.75+strand*.12*uFur,0.,1.));}
  diffuseColor.rgb=col;
}
`;
function proceduralSkin(m,c,S,geo){
  const cols=c.colors||S.colors,lin=h=>new THREE.Color(h);
  m.map=null;m.color.set(0xffffff);m.roughness=(m.userData&&m.userData.rough)||.5;m.metalness=0;
  const X=m.userData||{};m.vertexColors=false;
  const PS=new THREE.Vector3(1,1,1),PO=new THREE.Vector3();
  if(X.bmin&&geo){if(!geo.boundingBox)geo.computeBoundingBox();const b=geo.boundingBox;   // compressed files store positions squeezed into -1..1
    for(const [i,k] of [[0,'x'],[1,'y'],[2,'z']]){const q0=b.min[k],q1=b.max[k];const sc=(X.bmax[i]-X.bmin[i])/Math.max(1e-9,q1-q0);PS.setComponent(i,sc);PO.setComponent(i,X.bmin[i]-q0*sc);}}
  const U={uPS:{value:PS},uPO:{value:PO},uFur:{value:X.fur||0},uHair:{value:lin(S.hair||cols.pattern)},uAcc:{value:lin(cols.accent||cols.pattern)},uGran:{value:X.gran||.00085},uTub:{value:X.tub||.0034},uTubAmt:{value:X.tubAmt??1},uBumpK:{value:X.bump??1},uScute:{value:X.scute||0},uGloss:{value:X.gloss||.5},uBody:{value:lin(cols.body)},uBelly:{value:lin(cols.belly)},uPat:{value:lin(cols.pattern)},uPatType:{value:(X.vpat&&(c.pattern??S.pattern)===X.vpat)?0:(PATID[c.pattern??S.pattern]??1)},uPatSize:{value:(c.patternSize||1)*(X.patScale||1)},uSeed:{value:((c.seed||1)%97)*.37}};
  m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U);
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform vec3 uPS,uPO;varying vec3 vBP;varying vec3 vBN;varying float vAcc;\n#ifndef USE_COLOR\nattribute vec4 color;\n#endif').replace('#include <begin_vertex>','#include <begin_vertex>\nvBP=position*uPS+uPO;vBN=normal;vAcc=color.r;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\n'+SKIN_GLSL).replace('#include <color_fragment>','#include <color_fragment>\n'+SKIN_COLOR)
      .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n{float sc=length(dFdx(vViewPosition))/max(length(dFdx(vBP)),1e-9);normal=perturbArb(-vViewPosition,normal,vec2(dFdx(skinH),dFdy(skinH))*.00045*uBumpK*sc,faceDirection);}');};
  m.customProgramCacheKey=()=>'skinv5';m.userData.skinU=U;m.needsUpdate=true;}

/* add-ons on sculpted models: measure the body in its rest pose, build the same extras as the drawn
   creatures, then pin each piece to the nearest bone so it moves with the animation */
function bindInfo(M,mesh,root){
  // everything measured in the root's own space (model metres, facing +Z), straight from the real matrices
  // measured on the real skinned surface in its current (rest) pose, in the root's own space (model metres, facing +Z)
  root.updateWorldMatrix(true,true);const Ri=new THREE.Matrix4().copy(root.matrixWorld).invert();
  const g=mesh.geometry,pa=g.attributes.position,n=pa.count,P=new Float32Array(n*3),v=new THREE.Vector3();
  const bm=mesh.skeleton.bones.map((b,i)=>new THREE.Matrix4().multiplyMatrices(b.matrixWorld,mesh.skeleton.boneInverses[i]).premultiply(Ri)),ji0=g.attributes.skinIndex,wi0=g.attributes.skinWeight,u=new THREE.Vector3(),q0=new THREE.Vector3();
  for(let i=0;i<n;i++){q0.fromBufferAttribute(pa,i);v.set(0,0,0);for(let c=0;c<4;c++){const w=wi0.getComponent(i,c);if(w>0)v.addScaledVector(u.copy(q0).applyMatrix4(bm[ji0.getComponent(i,c)]),w);}P[i*3]=v.x;P[i*3+1]=v.y;P[i*3+2]=v.z;}
  const bones={};mesh.skeleton.bones.forEach(bn=>{bones[bn.name]=bn.getWorldPosition(new THREE.Vector3()).applyMatrix4(Ri);});
  const ji=g.attributes.skinIndex,wi=g.attributes.skinWeight,limb=/Arm|Hand|Thigh|Shin|Foot|Femur|Tibia|Tarsus|Palp|Front_|Hind_|Fore_|Leg\d|Knee\d|Back[LR]|Front[LR]|Shin|Tip\d|Pincer|Thumb|Rear|Paw|Front|Wing|Flight|Foreleg|Haunch|HindFoot|Shoulder_|Elbow_|Hip_|Knee_|Foot_|Thigh_|Hock_/,lx=M.f.limbX;const core=new Uint8Array(n);
  for(let i=0;i<n;i++){let bj=0,bw=-1;for(let q=0;q<4;q++){const w=wi.getComponent(i,q);if(w>bw){bw=w;bj=ji.getComponent(i,q);}}const bnm=mesh.skeleton.bones[bj].name;core[i]=limb.test(bnm)||(lx&&lx.test(bnm))?0:1;}
  return {P,n,bones,core};}
function slice(B,fn){const out=[];for(let i=0;i<B.n;i++){if(!B.core[i])continue;const x=B.P[i*3],y=B.P[i*3+1],z=B.P[i*3+2];if(fn(x,y,z))out.push([x,y,z]);}return out;}
const spineList=names=>names.filter(n=>/^(Spine|Vertebra)_?\d+$/.test(n)).sort((a,b)=>(+a.replace(/\D/g,''))-(+b.replace(/\D/g,'')));
function modelAddOns(c,S,root,mesh,M,k,anim){
  const want=Object.keys(c.addons||{}).some(a=>c.addons[a])||(c.tail&&c.tail!=='none'&&hasTail(c.species));if(!want)return;
  const B=bindInfo(M,mesh,root),bn=B.bones,names=Object.keys(bn),plan=S.plan,spider=plan==='spider';
  let zmin=1e9,zmax=-1e9;for(let i=0;i<B.n;i++){const z=B.P[i*3+2];zmin=Math.min(zmin,z);zmax=Math.max(zmax,z);}
  // drawn frame: forward +X, up +Y (the model faces +Z, so rotate a quarter turn and scale to drawn size)
  const R=new THREE.Quaternion().setFromAxisAngle(V(0,1,0),Math.PI/2),Rinv=R.clone().invert();
  root.updateMatrix();const D=v=>v.clone().applyMatrix4(root.matrix);            // model metres -> parent (drawn) units
  const fwd=V(1,0,0),up=V(0,1,0),side=V(0,0,1);
  const headB=bn.Head?'Head':bn.Skull?'Skull':(bn.Body?'Body':names[names.length-1]);const hz=bn[headB].z;
  const hb0=bn[headB],spN=spineList(names),rr=plan==='snake'&&spN.length?Math.max(hb0.distanceTo(bn[spN[spN.length-1]])*1.4,(zmax-zmin)*.17):0;
  const headPts=plan==='snake'?slice(B,(x,y,z)=>z>hz-rr*.2&&(x-hb0.x)**2+(y-hb0.y)**2+(z-hz)**2<rr*rr):slice(B,(x,y,z)=>z>(spider?hz+.006:hz));let hw=0,htop=-1e9,hbot=1e9;const hx0=plan==='snake'?hb0.x:0;for(const p of headPts){hw=Math.max(hw,Math.abs(p[0]-hx0));htop=Math.max(htop,p[1]);hbot=Math.min(hbot,p[1]);}
  hw*=.85;let hlen=zmax-hz;if(plan==='snake'){let mz=hz;for(const p of headPts)mz=Math.max(mz,p[2]);hlen=Math.max(.005,mz-hz);}if(!headPts.length){hw=.02;htop=bn[headB].y+.01;hbot=bn[headB].y-.01;}
  const A={spider,len:(zmax-zmin)*k,model:true};
  A.head={p:D(V(plan==='snake'?hb0.x:0,(htop+hbot)/2,hz+hlen*.4)),s:hw*k,fwd,up,side};
  const axis=names.filter(n=>/^(Pelvis|Spine|Vertebra|Chest|Neck|Tail|Hips|Body|Abdomen)/.test(n)).sort((a,b)=>bn[a].z-bn[b].z);
  const z0=plan==='snake'?zmin+(zmax-zmin)*.12:(bn.Tail_02?bn.Tail_02.z:zmin+(zmax-zmin)*.1),z1=bn.Neck?bn.Neck.z:hz-(zmax-zmin)*.04;
  A.dorsal=[];const NS=24;
  for(let i=0;i<NS;i++){const z=z1-(z1-z0)*i/(NS-1),dz=(zmax-zmin)/60;const pts=slice(B,(x,y,zz)=>Math.abs(zz-z)<dz);if(!pts.length)continue;
    let w=0;for(const p of pts)w=Math.max(w,Math.abs(p[0]));let top=-1e9,bot=1e9;for(const p of pts){if(Math.abs(p[0])<w*.3)top=Math.max(top,p[1]);bot=Math.min(bot,p[1]);}
    if(top<-1e8)continue;A.dorsal.push({p:D(V(0,top,z)),n:up.clone(),T:fwd.clone(),s:Math.max(.05,Math.min((top-bot)/2,(zmax-zmin)*.07)*k),t:i/(NS-1)});}
  if(plan==='snake'&&spN.length>6){A.dorsal=[];const lo=Math.floor(spN.length*.12),hi=spN.length-(spN.length>30?3:6);
    for(let i=hi;i>=lo;i--){const bp=bn[spN[i]],nx=bn[spN[Math.min(spN.length-1,i+1)]];const seg=Math.max(.004,bp.distanceTo(nx));let r=0,cnt=0;
      for(let j=0;j<B.n;j+=2){const dx=B.P[j*3]-bp.x,dy=B.P[j*3+1]-bp.y,dz=B.P[j*3+2]-bp.z,d=Math.sqrt(dx*dx+dy*dy+dz*dz);if(d<seg*3){r=Math.max(r,d);cnt++;}}
      r=spN.length>30?Math.min(r,seg*2.2):Math.min(r,hw*.6);if(!cnt)continue;A.dorsal.push({p:D(V(bp.x,bp.y+r*.85,bp.z)),n:up.clone(),T:fwd.clone(),s:Math.max(.03,r*k),t:(hi-i)/(hi-lo),bone:spN[i]});}}
  A.jaw={pts:[]};const jz0=hz+hlen*.15,jz1=zmax-hlen*.1;
  for(let i=0;i<6;i++){const z=jz0+(jz1-jz0)*i/5,dz=hlen/14;const pts=slice(B,(x,y,zz)=>Math.abs(zz-z)<dz&&Math.abs(x)<hw*.35);let bot=1e9;for(const p of pts)bot=Math.min(bot,p[1]);
    if(bot<1e8)A.jaw.pts.push({p:D(V(0,bot,z)),q:{N:up.clone(),B:side.clone(),T:fwd.clone()}});}
  const nz=bn.Neck?bn.Neck.z:hz-hlen*.1;let nw=0,ntop=-1e9,nbot=1e9;for(const p of slice(B,(x,y,z)=>Math.abs(z-nz)<hlen/10&&Math.abs(x)<hw*1.15)){nw=Math.max(nw,Math.abs(p[0]));ntop=Math.max(ntop,p[1]);nbot=Math.min(nbot,p[1]);}nw=Math.min(nw,hw);if(ntop<-1e8){ntop=bn[headB].y+hw*.6;nbot=bn[headB].y-hw*.6;nw=hw*.8;}
  A.neck={p:D(V(0,(ntop+nbot)/2,nz)),s:nw*k*.9,fwd};
  if(plan==='frog')A.neck.s*=.65;
  if(plan==='snake'){const sp=spineList(names);const nb=bn[sp[sp.length-1]],hb=bn[headB];const np=nb.clone().lerp(hb,.35);A.neck={p:D(np),s:hw*k*.9,fwd};}
  const sz=bn.Chest?bn.Chest.z:(bn.Body?bn.Body.z:zmin+(zmax-zmin)*.6);let stop=-1e9;for(const p of slice(B,(x,y,z)=>Math.abs(z-sz)<(zmax-zmin)/40&&Math.abs(x)<hw))stop=Math.max(stop,p[1]);
  if(stop<-1e8){for(let i=0;i<B.n;i++){if(Math.abs(B.P[i*3+2]-sz)<(zmax-zmin)/25)stop=Math.max(stop,B.P[i*3+1]);}}
  if(stop<-1e8)stop=(bn.Chest||bn.Body||bn[headB]).y+.01;
  A.shoulder=D(V(0,stop,sz));
  const tails=names.filter(n=>/^Tail_?\d/.test(n)).sort((a,b)=>(+a.replace(/\D/g,''))-(+b.replace(/\D/g,'')));if(bn.Stinger)tails.push('Stinger');let tipName=null;
  if(tails.length){tipName=tails[tails.length-1];}else if(plan==='snake'){tipName=spineList(names)[0];}
  if(tipName&&hasTail(c.species)){const tp=bn[tipName];const prevN=tails.length>1?tails[tails.length-2]:(plan==='snake'?spineList(names)[1]:null);const pv=prevN&&bn[prevN]?bn[prevN]:tp.clone().add(V(0,0,.01));
    // push past the last bone to the real end of the tail, and measure how thick it is there
    const dm=tp.clone().sub(pv).normalize(),seg=tp.distanceTo(pv);let far=0,r=0;const near=[];
    for(let i=0;i<B.n;i++){const q=V(B.P[i*3],B.P[i*3+1],B.P[i*3+2]);const d=q.distanceTo(tp);if(d<seg*1.5){near.push(q);const a=q.clone().sub(tp).dot(dm);if(a>far)far=a;}}
    const end=tp.clone().add(dm.clone().multiplyScalar(far*.8));for(const q of near){const w=q.clone().sub(tp);const perp=w.sub(dm.clone().multiplyScalar(w.dot(dm))).length();if(perp>r)r=perp;}
    const dir=D(end).sub(D(tp)).normalize();A.tail={p:D(end),dir,s:Math.max(.06,Math.min(Math.min(r,seg*(plan==='snake'?.6:1))*k*(plan==='snake'?1.1:2),plan==='snake'?A.len*.09:A.len*.06))};A.tailPin=tipName;}
  const Gd=new THREE.Group(),dummy=[];
  const tmpG=new THREE.Group();
  const cc={...c,addons:{...c.addons,glow:false,wings:S.ownWings?false:c.addons.wings}};addOns(cc,S,Gd,A,dummy);if(dummy.wing)anim.wing=dummy.wing;
  // pin to bones
  const boneObj={};root.traverse(o=>{if(o.isBone)boneObj[o.name]=o;});
  const centre=(obj)=>{const bb=new THREE.Box3().setFromObject(obj);return bb.isEmpty()?obj.position.clone():bb.getCenter(new THREE.Vector3());};
  const rootInv=root.matrix.clone().invert();const wingPin=bn.Chest?'Chest':(bn.Body?'Body':null);const pick=(obj)=>{if(wingPin&&obj.userData.wing)return wingPin;const cw=centre(obj);if(plan==='snake'){let bd2=1e9,bb=null;for(const d of A.dorsal){if(!d.bone)continue;const dd=d.p.distanceTo(cw);if(dd<bd2){bd2=dd;bb=d.bone;}}if(bb&&bd2<A.len*.05)return bb;}const p=cw.clone().applyMatrix4(rootInv);
    let best=null,bd=1e9;for(const n of axis.concat([headB])){const d=bn[n].distanceTo(p);if(d<bd){bd=d;best=n;}}
    if(p.z>hz-.002&&!spider)best=headB;return best;};
  const par=root.parent;par.updateMatrixWorld(true);
  for(const ch of [...Gd.children]){
    let target=pick(ch);
    if(A.tailPin&&A.tail&&centre(ch).distanceTo(A.tail.p)<A.tail.s*4)target=A.tailPin;
    const bone=boneObj[target]||boneObj[headB];if(!bone)continue;
    // a holder keeps the piece's own animation in drawn units while it rides on the bone
    const hold=new THREE.Group();par.add(hold);hold.add(ch);hold.updateMatrixWorld(true);bone.attach(hold);
    ch.traverse(o=>{if(o.isMesh){o.castShadow=true;o.frustumCulled=false;}});}
  for(const f of dummy)anim.push(f);
  if(c.addons.glow){const hb=boneObj[headB];const gl=new THREE.PointLight(c.colors.accent,3,6,1.5);gl.position.set(0,hw*2.2,hlen*.3);if(hb)hb.add(gl);
    root.traverse(o=>{if(o.isMesh&&o.material&&o.material.emissive&&o.material.name!=='Eye'){o.material.emissive=new THREE.Color(c.colors.accent);o.material.emissiveIntensity=.22;}});
    anim.push(t=>{gl.intensity=2.5+Math.sin(t*3)*1.2;});}
}
const refSize={};
const skinTex={};
function skinOn(m,sp,k){const orig=m.map;const put=t=>{t.flipY=orig.flipY;t.colorSpace=orig.colorSpace;t.wrapS=orig.wrapS;t.wrapT=orig.wrapT;t.channel=orig.channel;t.anisotropy=orig.anisotropy;if(m.emissiveMap&&m.emissiveMap===orig)m.emissiveMap=t;else if(m.emissiveMap&&orig&&m.emissiveMap.image===orig.image){const e2=t.clone();e2.channel=m.emissiveMap.channel;e2.flipY=orig.flipY;e2.colorSpace=orig.colorSpace;e2.needsUpdate=true;m.emissiveMap=e2;}m.map=t;m.needsUpdate=true;};
  let e=skinTex[sp+k];if(!e){e=skinTex[sp+k]={tex:null,wait:[]};new THREE.TextureLoader().load(new URL('models/'+sp+'_'+k+'.webp',import.meta.url).href,t=>{e.tex=t;e.wait.forEach(f=>f(t));e.wait=null;});}
  if(e.tex)put(e.tex);else e.wait.push(put);}
/* these models' walk clips were made with the feet sliding the wrong way, so they play in reverse */
const REV_WALK=new Set(['toonChameleon','toonFrog','gecko','spike','chomper','axolotl','fox','panda','goat','turtle','rhino','phoenix','phoenixAureate','tigress','gryff','bunny','mantis']);
function buildModel(c){
  const altK=MODEL_FILES[c.species]&&MODEL_FILES[c.species].alt&&MODEL_FILES[c.species].alt[c.skin];
  const S=SPECIES[c.species],M=(altK&&MODELS[altK])||MODELS[c.species];
  if(!refSize[c.species]){const p=buildProc({...c,addons:{}});refSize[c.species]=p.userData.size.clone();dispose(p);}
  const root=SkeletonUtils.clone(M.gltf.scene);const G=new THREE.Group();G.add(root);root.rotation.y=Math.PI/2;   // model faces +Z, the engine faces +X
  const skin=M.mask?modelSkin(M,c.colors||S.colors):null;
  root.traverse(o=>{if(o.isMesh){o.frustumCulled=false;o.castShadow=true;o.receiveShadow=true;const m=o.material.clone();
    if(skin&&m.name==='Cobra skin')m.map=skin;
    if(m.userData&&m.userData.skin==='procedural')proceduralSkin(m,c,S,o.geometry);
    if(M.f.toon&&m.map&&m.name!=='Light Grey')toonSkin(m,c,S,M.gltf.userData.outline,M.f.toon);
    if(M.f.tint&&M.f.tint[m.name])m.color.multiplyScalar(M.f.tint[m.name]);
    if(M.f.skins&&c.skin&&!altK&&SKINS[c.species]&&SKINS[c.species][c.skin]&&c.skin!==defaultSkin(c.species)&&m.map&&m.map.name!=='Relief')skinOn(m,c.species,c.skin);
    o.material=m;}});
  const CL=M.f.clips,mixer=new THREE.AnimationMixer(root),clip=n=>M.gltf.animations.find(a=>a.name===n),act={};
  for(const [role,n] of Object.entries(CL)){act[role]=mixer.clipAction(clip(n));}
  act.idle.play();act.move.play();act.move.setEffectiveWeight(0);
  mixer.update(.8);
  // scale to the same size the drawn cobra had, so the Lab camera and the game keep working
  root.updateMatrixWorld(true);let box=new THREE.Box3().setFromObject(root,true);let sz=box.getSize(new THREE.Vector3());
  const R=refSize[c.species];let k=M.f.fit==='height'?R.y/sz.y:M.f.fit==='forward'?R.x/sz.x:Math.max(R.x,R.z)/Math.max(sz.x,sz.z);root.scale.setScalar(k);   // same size as the drawn creature
  root.updateMatrixWorld(true);box=new THREE.Box3().setFromObject(root,true);const ctr=box.getCenter(new THREE.Vector3());
  G.position.x-=ctr.x;G.position.z-=ctr.z;G.position.y-=box.min.y;sz=box.getSize(new THREE.Vector3());
  const anim=[];let skinMesh=null;root.traverse(o=>{if(o.isSkinnedMesh&&o.material.name!=='Eye'&&!skinMesh&&o.geometry.attributes.position.count>2000)skinMesh=o;});
  try{if(skinMesh)modelAddOns(c,S,root,skinMesh,M,k,anim);}catch(e){console.warn('add-ons',e);}

  const wrap=new THREE.Group();wrap.add(G);
  {const ct=canvasTex(128,128,g=>{const gr=g.createRadialGradient(64,64,0,64,64,64);gr.addColorStop(0,'rgba(0,0,0,.5)');gr.addColorStop(.6,'rgba(0,0,0,.22)');gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(0,0,128,128);});
   const cs=new THREE.Mesh(new THREE.PlaneGeometry(sz.x*1.05,sz.z*1.1),new THREE.MeshBasicMaterial({map:ct,transparent:true,depthWrite:false}));cs.rotation.x=-Math.PI/2;cs.position.y=.008;cs.renderOrder=-1;wrap.add(cs);}
  let moving=true,gait=null,lastT=null,slw=0,oneShot=null,oneEnd=0;
  // faces (morph targets) for models that have them: blink, happy, angry, hurt
  const faceMeshes=[];root.traverse(o=>{if(o.morphTargetDictionary&&o.morphTargetInfluences)faceMeshes.push(o);});
  const face={blink:0,happy:0,angry:0,hurt:0},faceT={happy:0,angry:0,hurt:0};let heldMood=null;let nextBlink=1+Math.random()*3,blinkT=-1,nextTongue=6+Math.random()*5,dead=false;
  const setFaces=()=>{for(const o of faceMeshes){const d=o.morphTargetDictionary,inf=o.morphTargetInfluences;for(const k in face)if(d[k]!=null)inf[d[k]]=face[k];}};
  const mood=(k,dur,t)=>{if(faceMeshes.length&&k in faceT)faceT[k]=t+dur;};
  function play(n,t){if(oneShot)oneShot.stop();const a=act[n];a.reset();a.setLoop(THREE.LoopOnce,1);a.clampWhenFinished=true;a.setEffectiveWeight(1);a.play();oneShot=a;oneEnd=t+a.getClip().duration;}
  wrap.userData={
    update(t){const dt=lastT==null?0:Math.min(.1,Math.max(0,t-lastT));lastT=t;
      const want=gait!=null?Math.min(1,gait*1.4):(moving?((t%7)<4?1:0):0);slw+=(want-slw)*Math.min(1,dt*4);
      let ow=0;if(oneShot){const left=oneEnd-t;ow=left>.2?1:Math.max(0,left/.2);if(left<=0){oneShot.stop();oneShot=null;ow=0;}else oneShot.setEffectiveWeight(ow);}
      act.idle.setEffectiveWeight((1-slw)*(1-ow));act.move.setEffectiveWeight(slw*(1-ow));
      act.move.timeScale=(gait!=null?.7+gait*.8:1)*(REV_WALK.has(M.key||'')?-1:1);mixer.update(dt);
      if(faceMeshes.length){if(t>nextBlink&&blinkT<0){blinkT=t;nextBlink=t+2.5+Math.random()*3.5;}
        let bl=0;if(blinkT>=0){const e=(t-blinkT)/.18;bl=e<1?Math.sin(e*Math.PI):0;if(e>=1)blinkT=-1;}
        if(heldMood&&heldMood in faceT&&!dead)faceT[heldMood]=Math.max(faceT[heldMood],t+.5);for(const k in faceT){const want=t<faceT[k]?1:0;face[k]+=(want-face[k])*Math.min(1,dt*10);}
        face.blink=dead?1:Math.max(bl,face.hurt*.6);setFaces();
        const ex=act.tongue?'tongue':act.idle2?'idle2':null;if(ex&&!oneShot&&slw<.1&&t>nextTongue&&!dead){nextTongue=t+7+Math.random()*6;play(ex,t);}}if(anim.wing)anim.wing.move=slw;for(const f of anim)f(t);},
    flick(t){play('flick',t);mood('angry',.9,t);if(anim.wing)anim.wing.burst=t;},
    hurt(t){if(dead)return;if(act.hurt)play('hurt',t);mood('hurt',.6,t);},
    eat(t){if(act.eat)play('eat',t);mood('happy',1.2,t);},
    tongue(t){if(act.tongue){play('tongue',t);return true;}return false;},
    happy(t){if(act.happy)play('happy',t);mood('happy',1.6,t);},
    jump(t){if(act.jump&&!oneShot)play('jump',t);},
    dash(t){if(act.dash)play('dash',t);},
    glide(t){if(act.glide)play('glide',t);},
    swipe(t){if(act.swipe){play('swipe',t);return true;}return false;},
    holdMood(k){heldMood=k;},
    clip(r,t){if(act[r]){play(r,t);if(r!=='stagger')mood('angry',1,t);return true;}return false;},
    setMoving(v){moving=v;},
    setGait(v){gait=v;},
    react(t){play('react',t);mood('angry',1.2,t);if(anim.wing)anim.wing.burst=t;},
    die(t){play('die',t);oneEnd=t+1e9;dead=true;},
    plan:S.plan,
    size:M.f.fit==='height'?new THREE.Vector3(R.x,sz.y,R.z):sz,   // snakes report the old footprint so the game sizes them like before
    model:true
  };
  return wrap;
}
export function hasModel(sp){return !!MODELS[sp];}
export function build(c){return MODELS[c.species]&&!c.drawn?buildModel(c):buildProc(c);}
function buildProc(c){
  const S=SPECIES[c.species],G=new THREE.Group(),anim=[];
  let A;
  if(S.plan==='frog')A=buildFrog(c,S,G);
  else if(S.plan==='spider')A=buildSpider(c,S,G,anim);
  else A=buildSpineBody(c,S,G);
  addOns(c,S,G,A,anim);
  const tongue=addTongue(S,G,A);
  G.traverse(o=>{if(o.isMesh){o.castShadow=true;}});
  // center on ground
  const box=new THREE.Box3().setFromObject(G),ctr=box.getCenter(new THREE.Vector3());
  G.position.x-=ctr.x;G.position.z-=ctr.z;G.position.y-=box.min.y;
  const wrap=new THREE.Group();wrap.add(G);
  {const sz=box.getSize(new THREE.Vector3());const ct=canvasTex(128,128,g=>{const gr=g.createRadialGradient(64,64,0,64,64,64);gr.addColorStop(0,'rgba(0,0,0,.55)');gr.addColorStop(.6,'rgba(0,0,0,.25)');gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(0,0,128,128);});
   const cs=new THREE.Mesh(new THREE.PlaneGeometry(sz.x*1.05,sz.z*1.1),new THREE.MeshBasicMaterial({map:ct,transparent:true,depthWrite:false}));cs.rotation.x=-Math.PI/2;cs.position.y=.008;cs.renderOrder=-1;wrap.add(cs);}
  const eyes=[];G.traverse(o=>{if(o.name==='eye')eyes.push(o);});
  let flickT=-10,reactT=-10;const body=A.bodyMesh,bs=body?body.scale.clone():null;
  const off=G.position.clone(),plan=S.plan,size=box.getSize(new THREE.Vector3());
  const U={uPh:{value:0},uRoot:{value:new THREE.Matrix4()},uRootInv:{value:new THREE.Matrix4()},uT:{value:0},uMove:{value:1},uAmp:{value:0},uK:{value:1},uW:{value:4},uReact:{value:0},uHeadR:{value:1},uLiftAll:{value:0},
    uPlan:{value:plan==='lizard'?0:plan==='snake'?1:plan==='frog'?2:3},uHead:{value:(A.mouth||V(0,0,0)).clone().add(off)},
    uFeet:{value:[0,1,2,3].map(()=>new THREE.Vector4(999,999,0,.001))},uFeetB:{value:[0,1,2,3].map(()=>new THREE.Vector4(0,0,.001,0))}};
  if(plan==='lizard'){U.uAmp.value=S.W*.32;U.uK.value=2.2/S.L*3;U.uW.value=S.curl?1.6:4.2;U.uHeadR.value=S.L*.35;
    (A.feet||[]).slice(0,4).forEach((f,i)=>{U.uFeet.value[i].set(f.p.x+off.x,f.p.z+off.z,f.phase,f.r);U.uFeetB.value[i].set(f.lift,f.stride,f.h,0);});}
  if(plan==='snake'){U.uAmp.value=S.W*.32;U.uK.value=2.4;U.uW.value=2.6;U.uHeadR.value=.9;}
  if(plan==='spider'){U.uW.value=1;}
  addMotion(wrap,U);
  let moving=true,walkPhase=0,gait=null,lastT=null;const baseW=U.uW.value;
  wrap.userData={
    update(t){if(anim.wing)anim.wing.move=U.uMove.value;anim.forEach(f=>f(t));U.uT.value=t;const dt=lastT==null?0:Math.min(.1,Math.max(0,t-lastT));lastT=t;U.uPh.value+=dt*U.uW.value;
      wrap.updateMatrixWorld(true);U.uRoot.value.copy(wrap.matrixWorld);U.uRootInv.value.copy(wrap.matrixWorld).invert();
      // walk in bursts: 4.5s walking, 2.5s resting (lab); in game the gait is driven directly
      if(gait!=null){U.uMove.value+=(gait-U.uMove.value)*.25;U.uW.value=baseW*(1+gait*.6);}
      else{const cyc=t%7,target=moving?(plan==='lizard'?(cyc<4.5?1:0):1):0;U.uMove.value+=(target-U.uMove.value)*.06;}
      const ph=(t%5.2);const s=ph<.12?Math.max(.08,Math.abs(ph-.06)/.06):1;eyes.forEach(e=>e.scale.y=s);
      if(S.pupil==='turret')eyes.forEach((e,i)=>{e.rotation.z=Math.sin(t*.7+i*2)*.4;});
      if(body&&bs)body.scale.set(bs.x,bs.y*(1+Math.sin(t*2)*.012),bs.z*(1+Math.sin(t*2)*.008));
      if(tongue){const d=t-flickT;if(d>=0&&d<.8){tongue.visible=true;const e=d<.3?d/.3:d<.5?1:Math.max(0,1-(d-.5)/.3);tongue.scale.x=Math.max(.001,e);}else tongue.visible=false;}
      // reactions
      const r=t-reactT,act=r>=0&&r<1.4;
      if(plan==='frog'){const h=act&&r<.7?Math.sin(r/.7*Math.PI):0;wrap.position.y=h*size.y*.55;
        const sq=act?(r<.1?1-r*2:r<.7?1+h*.08:r<.85?1-.12*Math.sin((r-.7)/.15*Math.PI):1):1;G.scale.set(1/Math.sqrt(sq),sq,1/Math.sqrt(sq));}
      else if(plan==='spider'){const e=act?Math.sin(Math.min(1,r/1.4)*Math.PI):0;U.uReact.value=e;wrap.rotation.z=e*.32;wrap.position.y=e*.15;}
      else if(plan==='snake'){const e=act?Math.max(0,Math.sin(Math.min(1,r/.6)*Math.PI)):0;U.uReact.value=e;}
      else{const e=act?Math.sin(Math.min(1,r/1.2)*Math.PI):0;wrap.rotation.z=e*.12;}
    },
    flick(t){flickT=t;reactT=t;if(anim.wing)anim.wing.burst=t;},
    setMoving(v){moving=v;},
    setGait(v){gait=v;},
    react(t){reactT=t;if(anim.wing)anim.wing.burst=t;},
    plan,
    size
  };
  return wrap;
}
export function dispose(obj){obj.traverse(o=>{if(o.geometry&&!o.geometry.userData.shared)o.geometry.dispose();if(o.material){const ms=Array.isArray(o.material)?o.material:[o.material];ms.forEach(m=>{['map','bumpMap'].forEach(k=>m[k]&&!m[k].userData.shared&&m[k].dispose());m.dispose();});}});}

/* ================= stage helper ================= */
export function makeStage(canvas,opts){
  opts=opts||{};
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true,preserveDrawingBuffer:!!opts.preserve});
  renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1));
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.9;
  const scene=new THREE.Scene();
  const cam=new THREE.PerspectiveCamera(32,1,.05,200);
  const hemi=new THREE.HemisphereLight(0xe8f4d8,0x3a3122,1.0);scene.add(hemi);
  const key=new THREE.DirectionalLight(0xfff1d6,2.6);key.position.set(4,8,5);key.castShadow=true;key.shadow.mapSize.set(2048,2048);
  const sc=key.shadow.camera;sc.left=-6;sc.right=6;sc.top=6;sc.bottom=-6;sc.near=1;sc.far=30;key.shadow.radius=6;key.shadow.bias=-.0005;scene.add(key);
  const rim=new THREE.DirectionalLight(0xbfe8ff,1.6);rim.position.set(-5,4,-6);scene.add(rim);
  const fill=new THREE.DirectionalLight(0xffffff,.5);fill.position.set(-3,2,6);scene.add(fill);
  const ground=new THREE.Mesh(new THREE.CircleGeometry(30,64),new THREE.ShadowMaterial({opacity:.38}));ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
  let props=null;
  if(opts.terrarium){ground.visible=false;scene.background=new THREE.Color(0x1b3324);scene.fog=new THREE.Fog(0x1b3324,9,26);props=terrarium(scene);}
  if(opts.env){import('./vendor/RoomEnvironment.js').then(m=>{const pm=new THREE.PMREMGenerator(renderer);scene.environment=pm.fromScene(new m.RoomEnvironment(),.04).texture;scene.environmentIntensity=.4;});}
  let creature=null;
  function frame(obj,angle){
    const b=new THREE.Box3().setFromObject(obj),size=b.getSize(new THREE.Vector3()),ctr=b.getCenter(new THREE.Vector3());
    const r=Math.max(size.x,size.z*0.9,size.y*1.4)*.52+.15;const d=r/Math.tan(cam.fov*Math.PI/360)*(opts.zoom||1)*Math.max(1,Math.min(1.8,1/cam.aspect));
    const a=angle==null?.6:angle;cam.position.set(ctr.x+Math.sin(a)*d*.95,ctr.y+d*.34,ctr.z+Math.cos(a)*d*.95);cam.lookAt(ctr);
    return{ctr,d};
  }
  return{renderer,scene,cam,
    set(obj){if(creature){scene.remove(creature);dispose(creature);}creature=obj;scene.add(obj);if(props)props.fit(obj);return frame(obj,opts.angle);},
    frame,get creature(){return creature;},
    resize(w,h){renderer.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();},
    render(){renderer.render(scene,cam);}};
}

/* ================= terrarium scenery ================= */
function terrarium(scene){
  const R=rng(9);
  const soil=canvasTex(1024,1024,g=>{g.fillStyle='#4a3b28';g.fillRect(0,0,1024,1024);
    for(let i=0;i<9000;i++){const x=R()*1024,y=R()*1024;g.fillStyle=['#3a2e1f','#5a4830','#6b5838','#2f2618'][Math.floor(R()*4)];g.globalAlpha=.6;g.fillRect(x,y,2+R()*3,2+R()*3);}
    for(let i=0;i<70;i++){const x=R()*1024,y=R()*1024,r=20+R()*70;const gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,'rgba(84,120,52,.75)');gr.addColorStop(1,'rgba(84,120,52,0)');g.globalAlpha=1;g.fillStyle=gr;g.beginPath();g.arc(x,y,r,0,7);g.fill();}
    for(let i=0;i<160;i++){const x=R()*1024,y=R()*1024,r=2+R()*6;g.fillStyle=['#6a604f','#5a5244','#7a705e'][Math.floor(R()*3)];g.beginPath();g.ellipse(x,y,r,r*.7,R()*3,0,7);g.fill();}});
  soil.wrapS=soil.wrapT=THREE.RepeatWrapping;soil.repeat.set(5,5);
  const floor=new THREE.Mesh(new THREE.CircleGeometry(40,64),new THREE.MeshStandardMaterial({map:soil,roughness:.95}));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
  const group=new THREE.Group();scene.add(group);
  const rockMat=new THREE.MeshStandardMaterial({color:0x55514a,roughness:.92});
  const mossMat=new THREE.MeshStandardMaterial({color:0x4f7a35,roughness:1});
  const barkMat=new THREE.MeshStandardMaterial({color:0x5a4330,roughness:.95});
  const leafMat=new THREE.MeshStandardMaterial({color:0x3f7a3a,roughness:.7,side:THREE.DoubleSide});
  const items=[];
  function rock(s){const g=new THREE.IcosahedronGeometry(1,3),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),f=.85+.15*Math.sin(x*3.1+z*2.3)+.08*Math.sin(y*7+x*5);p.setXYZ(i,x*f,y*f*.6,z*f);}g.computeVertexNormals();const m=new THREE.Mesh(g,rockMat);m.scale.setScalar(s);m.castShadow=m.receiveShadow=true;return m;}
  function log(){const g=new THREE.CylinderGeometry(.35,.42,4.5,14,1);const m=new THREE.Mesh(g,barkMat);m.rotation.z=Math.PI/2;m.castShadow=m.receiveShadow=true;const w=new THREE.Group();w.add(m);
    const moss=new THREE.Mesh(new THREE.SphereGeometry(.5,12,8),mossMat);moss.scale.set(2.6,.35,.8);moss.position.y=.32;w.add(moss);return w;}
  function fern(){const w=new THREE.Group();for(let i=0;i<11;i++){const sh=new THREE.Shape();sh.moveTo(0,0);sh.quadraticCurveTo(.22,.5,0,1.2);sh.quadraticCurveTo(-.22,.5,0,0);
    const piv=new THREE.Group();piv.rotation.y=i/11*Math.PI*2+R()*.3;const m=new THREE.Mesh(new THREE.ShapeGeometry(sh,6),leafMat);m.rotation.x=-.55-R()*.4;m.scale.setScalar(.7+R()*.5);m.castShadow=true;piv.add(m);w.add(piv);}return w;}
  for(let i=0;i<7;i++)items.push({o:rock(.25+R()*.4),a:R()*Math.PI*2,k:1+R()*.6});
  items.push({o:log(),a:Math.PI*.95,k:1.35,face:true});
  for(let i=0;i<5;i++)items.push({o:fern(),a:R()*Math.PI*2,k:1.2+R()*.6});
  items.forEach(it=>group.add(it.o));
  return{fit(obj){const b=new THREE.Box3().setFromObject(obj),sz=b.getSize(new THREE.Vector3()),r=Math.max(sz.x,sz.z)*.5+.9;
    items.forEach(it=>{it.o.position.set(Math.cos(it.a)*r*it.k,0,Math.sin(it.a)*r*it.k);if(it.face)it.o.rotation.y=-it.a+Math.PI/2;});}};
}

/* ================= snapshots (thumbnails) ================= */
let snapStage=null;
export function snapshot(c,w,h,angle){
  if(!snapStage){const cv=document.createElement('canvas');snapStage=makeStage(cv,{preserve:true,angle:angle==null?.9:angle,zoom:.9});}
  snapStage.resize(w,h);const obj=build(c);obj.userData.update(1);const f=snapStage.set(obj);
  if(angle!=null)snapStage.frame(obj,angle);
  snapStage.render();return snapStage.renderer.domElement.toDataURL('image/png');
}
