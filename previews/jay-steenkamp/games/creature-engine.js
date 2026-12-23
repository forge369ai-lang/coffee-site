/* Creature engine: draws a reptile from a character object as SVG.
   Shared by the Creature Lab and the game (phase 2). */
(function(){
'use strict';

/* ---------- species ---------- */
// profile knots: [t, top, bottom] widths relative to W
// bend knots: [t, curvature] (radians per full length), negative bends down
const SPECIES = {
  gecko:{name:'Gecko',plan:'lizard',blurb:'Sticky toes. Climbs anything.',L:560,W:44,
    profile:[[0,0,0],[.02,.42,.30],[.06,.78,.55],[.11,.80,.58],[.15,.52,.46],[.22,.80,.74],[.38,.86,.78],[.46,.62,.56],[.54,.56,.50],[.75,.30,.26],[1,.02,.02]],
    bend:[[0,0],[.45,0],[.6,-1.2],[.8,-2.2],[1,-1.0]],
    legs:{front:.20,back:.44,len:1.25,thick:.30,toes:5,pads:true},eye:.36,pupil:'slit',head:.15,
    colors:{body:'#c9a26a',belly:'#efe0bf',pattern:'#7a4f2a',eye:'#e8c547',accent:'#e86a2c'},pattern:'spots',
    stats:{speed:6,jump:4,strength:3,stealth:7,defense:3},tongue:'short'},
  chameleon:{name:'Chameleon',plan:'lizard',blurb:'Changes colour. Super long tongue.',L:600,W:52,
    profile:[[0,0,0],[.02,.50,.32],[.07,.95,.62],[.12,1.05,.60],[.15,.80,.55],[.22,1.15,.80],[.36,1.20,.85],[.45,.80,.60],[.52,.40,.36],[.75,.22,.20],[1,.05,.05]],
    bend:[[0,0],[.10,.4],[.45,0],[.6,-1.5],[.75,-5],[.88,-14],[1,-26]],
    legs:{front:.21,back:.43,len:1.25,thick:.26,toes:2,mitten:true},eye:.42,pupil:'turret',head:.15,casque:true,
    colors:{body:'#4fae4a',belly:'#bfe28a',pattern:'#2e7a3a',eye:'#7fcf5a',accent:'#f2c230'},pattern:'bands',
    stats:{speed:2,jump:3,strength:3,stealth:9,defense:4},tongue:'long'},
  bearded:{name:'Bearded Dragon',plan:'lizard',blurb:'Spiky beard. Desert tough.',L:600,W:52,
    profile:[[0,0,0],[.02,.45,.36],[.07,.85,.72],[.12,.95,.85],[.16,.75,.70],[.24,1.0,.85],[.40,1.05,.85],[.48,.62,.55],[.56,.40,.36],[.78,.20,.18],[1,.03,.03]],
    bend:[[0,0],[.48,0],[.62,-.9],[.85,-1.6],[1,-.6]],
    legs:{front:.20,back:.45,len:1.15,thick:.32,toes:5},eye:.30,pupil:'round',head:.15,beard:true,sideSpikes:true,
    colors:{body:'#d8a35a',belly:'#f1d9a6',pattern:'#a8652c',eye:'#2b2b2b',accent:'#b47a3c'},pattern:'bands',
    stats:{speed:4,jump:3,strength:5,stealth:4,defense:7},tongue:'short'},
  komodo:{name:'Komodo Dragon',plan:'lizard',blurb:'Biggest lizard on Earth.',L:660,W:52,
    profile:[[0,0,0],[.03,.42,.32],[.08,.70,.58],[.13,.78,.70],[.17,.75,.72],[.25,.98,.92],[.40,1.0,.95],[.48,.70,.66],[.56,.55,.50],[.80,.26,.22],[1,.03,.03]],
    bend:[[0,0],[.5,0],[.65,-.8],[.85,-1.4],[1,-.8]],
    legs:{front:.21,back:.46,len:1.35,thick:.42,toes:5,claws:true},eye:.26,pupil:'round',head:.17,
    colors:{body:'#6e6a5a',belly:'#a49c84',pattern:'#4a463a',eye:'#c9a548',accent:'#c43d2c'},pattern:'speckles',
    stats:{speed:5,jump:2,strength:9,stealth:4,defense:6},tongue:'fork'},
  frilled:{name:'Frilled Lizard',plan:'lizard',blurb:'Pops a giant frill to scare enemies.',L:600,W:42,
    profile:[[0,0,0],[.02,.42,.32],[.07,.78,.60],[.12,.82,.64],[.15,.60,.50],[.22,.85,.72],[.38,.88,.75],[.46,.60,.52],[.55,.42,.38],[.78,.18,.16],[1,.02,.02]],
    bend:[[0,0],[.47,0],[.62,-1.4],[.82,-2.4],[1,-1.2]],
    legs:{front:.20,back:.44,len:1.45,thick:.27,toes:5,claws:true},eye:.32,pupil:'round',head:.15,frill:true,
    colors:{body:'#9a7a52',belly:'#d6c19a',pattern:'#5f4428',eye:'#e0a23a',accent:'#e25b2a'},pattern:'bands',
    stats:{speed:8,jump:4,strength:3,stealth:5,defense:5},tongue:'short'},
  croc:{name:'Crocodile',plan:'lizard',blurb:'Armoured jaws of the river.',L:700,W:46,
    profile:[[0,0,0],[.01,.26,.26],[.10,.34,.36],[.15,.55,.55],[.19,.68,.66],[.24,.95,.85],[.40,1.0,.9],[.48,.78,.70],[.56,.66,.58],[.80,.36,.30],[1,.04,.04]],
    bend:[[0,0],[.5,0],[.65,-.6],[.88,-1.3],[1,-.5]],
    legs:{front:.23,back:.47,len:1.0,thick:.40,toes:4,claws:true},eye:.62,pupil:'slit',head:.19,ridges:true,teeth:true,
    colors:{body:'#55693c',belly:'#c9c69a',pattern:'#33452a',eye:'#d6b23e',accent:'#8a9a3a'},pattern:'bands',
    stats:{speed:4,jump:1,strength:10,stealth:6,defense:9},tongue:'none'},
  python:{name:'Python',plan:'snake',blurb:'Strong squeeze. Silent hunter.',L:820,W:58,spine:[[0,0],[-40,8],[-85,38],[-115,90],[-170,128],[-270,126],[-370,104],[-470,122],[-560,138],[-650,124],[-730,110]],
    profile:[[0,0,0],[.01,.40,.34],[.035,.72,.62],[.06,.60,.52],[.08,.52,.46],[.25,.95,.85],[.55,1.0,.9],[.80,.60,.54],[1,.03,.03]],
    bend:[[0,0],[.06,-2],[.2,-3],[.4,6],[.6,-6],[.8,5],[1,-2]],
    eye:.40,pupil:'slit',head:.07,
    colors:{body:'#c3a46a',belly:'#efe3c4',pattern:'#5b3d22',eye:'#d9a441',accent:'#7a3b1e'},pattern:'diamonds',
    stats:{speed:3,jump:1,strength:9,stealth:7,defense:5},tongue:'fork'},
  cobra:{name:'Cobra',plan:'snake',blurb:'Spreads a hood. Spits venom.',L:820,W:40,spine:[[0,0],[-40,4],[-72,30],[-82,90],[-84,170],[-104,228],[-165,262],[-265,262],[-365,244],[-465,262],[-565,272],[-650,260]],
    profile:[[0,0,0],[.01,.42,.36],[.035,.72,.62],[.06,.62,.55],[.09,1.7,1.5],[.15,1.9,1.7],[.21,.85,.76],[.35,.95,.85],[.70,.80,.72],[1,.03,.03]],
    bend:[[0,0],[.07,0],[.14,9],[.26,5],[.42,-5],[.6,5],[.8,-4],[1,2]],
    eye:.40,pupil:'round',head:.065,hood:true,
    colors:{body:'#2f2a24',belly:'#d8c79a',pattern:'#c9a64a',eye:'#d8c79a',accent:'#c9a64a'},pattern:'bands',
    stats:{speed:6,jump:1,strength:6,stealth:6,defense:4},tongue:'fork'},
  treefrog:{name:'Tree Frog',plan:'frog',blurb:'Big red eyes. Sticky toe pads.',S:1.0,eye:1.2,
    pupil:'slit',pads:true,
    colors:{body:'#46b84a',belly:'#f3efd2',pattern:'#2b5fa8',eye:'#e63b2e',accent:'#f08a24'},pattern:'none',
    stats:{speed:5,jump:9,strength:2,stealth:6,defense:2},tongue:'long'},
  dartfrog:{name:'Poison Dart Frog',plan:'frog',blurb:'Tiny, bright and poisonous.',S:.92,eye:.95,
    pupil:'round',pads:false,
    colors:{body:'#1f62c9',belly:'#173f86',pattern:'#0b0f1a',eye:'#0b0f1a',accent:'#ffd23f'},pattern:'spots',
    stats:{speed:6,jump:7,strength:2,stealth:3,defense:8},tongue:'long'}
};
const ORDER=['gecko','chameleon','bearded','komodo','frilled','croc','python','cobra','treefrog','dartfrog'];

const PATTERNS={none:'Plain',spots:'Spots',bands:'Bands',stripe:'Back stripe',diamonds:'Diamonds',speckles:'Speckles',tiger:'Tiger stripes'};
const ADDONS={
  spikes:{name:'Back spikes',stat:{defense:1}},
  horns:{name:'Horns',stat:{strength:1}},
  frill:{name:'Neck frill',stat:{defense:1}},
  wings:{name:'Dragon wings',stat:{jump:2}},
  crest:{name:'Head crest',stat:{stealth:0}},
  beard:{name:'Spiky beard',stat:{defense:1}},
  glow:{name:'Glow',stat:{stealth:-1}}
};
const TAILS={none:'Normal',club:'Spiked club',spear:'Spear tip',flame:'Flame',leaf:'Leaf'};
const TAIL_STAT={club:{strength:1},spear:{strength:1},flame:{strength:1},leaf:{stealth:1}};
const SKILLS={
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
  regrow:{name:'Regrow Tail',icon:'✚',stat:{defense:2},desc:'Get an extra life'}
};
const STATS=['speed','jump','strength','stealth','defense'];

/* ---------- helpers ---------- */
function rng(seed){let s=seed>>>0||1;return()=>{s^=s<<13;s^=s>>>17;s^=s<<5;return((s>>>0)%100000)/100000;};}
function lerpKnots(kn,t,idx){
  if(t<=kn[0][0])return kn[0][idx];
  for(let i=1;i<kn.length;i++){if(t<=kn[i][0]){const a=kn[i-1],b=kn[i],u=(t-a[0])/(b[0]-a[0]),s=u*u*(3-2*u);return a[idx]+(b[idx]-a[idx])*s;}}
  return kn[kn.length-1][idx];
}
const f1=v=>Math.round(v*10)/10;
function pts(a){return a.map(p=>f1(p[0])+','+f1(p[1])).join(' ');}
function smoothPath(p,closed){ // Catmull-Rom -> cubic bezier
  const n=p.length;if(n<3)return'M'+pts(p);
  let d='M'+f1(p[0][0])+','+f1(p[0][1]);
  const g=i=>closed?p[(i+n)%n]:p[Math.max(0,Math.min(n-1,i))];
  const last=closed?n:n-1;
  for(let i=0;i<last;i++){const p0=g(i-1),p1=g(i),p2=g(i+1),p3=g(i+2);
    d+='C'+f1(p1[0]+(p2[0]-p0[0])/6)+','+f1(p1[1]+(p2[1]-p0[1])/6)+' '+f1(p2[0]-(p3[0]-p1[0])/6)+','+f1(p2[1]-(p3[1]-p1[1])/6)+' '+f1(p2[0])+','+f1(p2[1]);}
  return d+(closed?'Z':'');
}
function shade(hex,amt){ // amt -1..1
  const n=parseInt(hex.slice(1),16);let r=n>>16,g=n>>8&255,b=n&255;
  const t=amt<0?0:255,p=Math.abs(amt);
  r=Math.round((t-r)*p+r);g=Math.round((t-g)*p+g);b=Math.round((t-b)*p+b);
  return'#'+((1<<24)+(r<<16)+(g<<8)+b).toString(16).slice(1);
}
function el(tag,attrs,inner){let s='<'+tag;for(const k in attrs)if(attrs[k]!==undefined&&attrs[k]!==null)s+=' '+k+'="'+attrs[k]+'"';return s+(inner===undefined?'/>':'>'+inner+'</'+tag+'>');}

/* ---------- character ---------- */
function defaultCharacter(sp){
  const S=SPECIES[sp];
  return{v:1,species:sp,name:'',colors:Object.assign({},S.colors),pattern:S.pattern,patternSize:1,seed:Math.floor(Math.random()*1e9)+1,
    addons:{spikes:false,horns:false,frill:!!S.frill,wings:false,crest:false,beard:!!S.beard,glow:false},tail:'none',skills:[]};
}
function computeStats(c){
  const S=SPECIES[c.species],st=Object.assign({},S.stats);
  const add=o=>{for(const k in o)st[k]=(st[k]||0)+o[k];};
  for(const a in c.addons)if(c.addons[a]&&ADDONS[a])add(ADDONS[a].stat);
  if(c.tail&&TAIL_STAT[c.tail])add(TAIL_STAT[c.tail]);
  (c.skills||[]).forEach(k=>SKILLS[k]&&add(SKILLS[k].stat));
  STATS.forEach(k=>st[k]=Math.max(1,Math.min(10,st[k])));
  return st;
}

function wingSvg(b,span,acc){
  const ang=[-1.25,-1.85,-2.45,-2.9],len=[1.0,1.05,.9,.62],tips=ang.map((a,i)=>[b[0]+Math.cos(a)*span*len[i],b[1]+Math.sin(a)*span*len[i]]);
  const elbow=[b[0]+Math.cos(-1.4)*span*.32,b[1]+Math.sin(-1.4)*span*.32];
  let d='M'+f1(b[0])+','+f1(b[1])+'L'+f1(elbow[0])+','+f1(elbow[1])+'L'+f1(tips[0][0])+','+f1(tips[0][1]);
  for(let i=1;i<tips.length;i++){const a=tips[i-1],c=tips[i],m=[(a[0]+c[0])/2,(a[1]+c[1])/2],ctl=[m[0]+(elbow[0]-m[0])*.35,m[1]+(elbow[1]-m[1])*.35];
    d+='Q'+f1(ctl[0])+','+f1(ctl[1])+' '+f1(c[0])+','+f1(c[1]);}
  const end=[b[0]-span*.55,b[1]+span*.05],l=tips[tips.length-1],m=[(l[0]+end[0])/2,(l[1]+end[1])/2];
  d+='Q'+f1(m[0]+(elbow[0]-m[0])*.3)+','+f1(m[1]+(elbow[1]-m[1])*.3)+' '+f1(end[0])+','+f1(end[1])+'Z';
  let bones=el('path',{d:'M'+f1(b[0])+','+f1(b[1])+'L'+f1(elbow[0])+','+f1(elbow[1]),stroke:shade(acc,-.55),'stroke-width':6,'stroke-linecap':'round'});
  tips.forEach(tp=>{bones+=el('path',{d:'M'+f1(elbow[0])+','+f1(elbow[1])+'L'+f1(tp[0])+','+f1(tp[1]),stroke:shade(acc,-.5),'stroke-width':3.2,'stroke-linecap':'round'});});
  bones+=el('path',{d:'M'+f1(elbow[0])+','+f1(elbow[1])+'l-4,-12 l9,6z',fill:'#efe6d2'});
  return el('g',{class:'cl-wing',style:'transform-origin:'+f1(b[0])+'px '+f1(b[1])+'px'},el('path',{d,fill:acc,opacity:.94,stroke:shade(acc,-.5),'stroke-width':2,'stroke-linejoin':'round'})+el('path',{d,fill:'url(#wingsheen)',opacity:.35})+bones);
}

/* ---------- spine based bodies (lizards, croc, snakes) ---------- */
function spineGeom(S){
  if(S.spine)return spineFromPoints(S);
  const N=260,L=S.L,W=S.W,P=[];let x=0,y=0,th=S.th0||Math.PI;
  for(let i=0;i<=N;i++){const t=i/N;
    const top=lerpKnots(S.profile,t,1)*W,bot=lerpKnots(S.profile,t,2)*W;
    const nx=-Math.sin(th),ny=Math.cos(th); // "up" side normal
    P.push({t,x,y,th,nx,ny,top,bot});
    const k=lerpKnots(S.bend,t,1);th+=k/N;x+=Math.cos(th)*L/N;y+=Math.sin(th)*L/N;}
  return P;
}
function spineFromPoints(S){
  // sample catmull-rom through control points, then resample by arc length
  const C=S.spine,dense=[];
  for(let i=0;i<C.length-1;i++){const p0=C[Math.max(0,i-1)],p1=C[i],p2=C[i+1],p3=C[Math.min(C.length-1,i+2)];
    for(let j=0;j<20;j++){const u=j/20,u2=u*u,u3=u2*u;
      dense.push([.5*((2*p1[0])+(-p0[0]+p2[0])*u+(2*p0[0]-5*p1[0]+4*p2[0]-p3[0])*u2+(-p0[0]+3*p1[0]-3*p2[0]+p3[0])*u3),
                  .5*((2*p1[1])+(-p0[1]+p2[1])*u+(2*p0[1]-5*p1[1]+4*p2[1]-p3[1])*u2+(-p0[1]+3*p1[1]-3*p2[1]+p3[1])*u3)]);}}
  dense.push(C[C.length-1]);
  const cum=[0];for(let i=1;i<dense.length;i++)cum.push(cum[i-1]+Math.hypot(dense[i][0]-dense[i-1][0],dense[i][1]-dense[i-1][1]));
  const tot=cum[cum.length-1],N=260,P=[];let j=0;
  for(let i=0;i<=N;i++){const d=tot*i/N;while(j<cum.length-2&&cum[j+1]<d)j++;
    const u=(d-cum[j])/((cum[j+1]-cum[j])||1),x=dense[j][0]+(dense[j+1][0]-dense[j][0])*u,y=dense[j][1]+(dense[j+1][1]-dense[j][1])*u;
    const th=Math.atan2(dense[j+1][1]-dense[j][1],dense[j+1][0]-dense[j][0]);
    const t=i/N;P.push({t,x,y,th,nx:-Math.sin(th),ny:Math.cos(th),top:lerpKnots(S.profile,t,1)*S.W,bot:lerpKnots(S.profile,t,2)*S.W});}
  return P;
}
function at(P,t){const i=Math.max(0,Math.min(P.length-1,Math.round(t*(P.length-1))));return P[i];}
function edge(p,f){return f>=0?[p.x-p.nx*p.top*f,p.y-p.ny*p.top*f]:[p.x+p.nx*p.bot*(-f),p.y+p.ny*p.bot*(-f)];}
// NOTE: "up" in screen = -normal direction used below
function upPt(p,f){return[p.x+p.nx*p.top*f*-1*-1,p.y+p.ny*p.top*f*-1*-1];}

function drawSpine(c,S,ids){
  const P=spineGeom(S),col=c.colors,R=rng(c.seed);
  // the "up" normal: for heading pi, ny = cos(pi) = -1 -> up. good: point = p + n*top is the top edge.
  const T=(p,f)=>[p.x+p.nx*p.top*f,p.y+p.ny*p.top*f];
  const B=(p,f)=>[p.x-p.nx*p.bot*f,p.y-p.ny*p.bot*f];
  const topE=P.map(p=>T(p,1)),botE=P.map(p=>B(p,1));
  const outline=smoothPath(topE.concat(botE.slice().reverse()),true);
  const back=[],front=[],over=[],under=[];
  const isSnake=S.plan==='snake';
  const dark=shade(col.body,-.45),acc=col.accent;
  let hidden=[];

  // ground y
  let maxY=-1e9;P.forEach(p=>{if(isSnake||p.t<.5)maxY=Math.max(maxY,p.y+p.bot);});
  let groundY=maxY+(isSnake?2:S.W*S.legs.len*.42);

  /* legs */
  function leg(t,far,isFront){
    const L=S.legs,p=at(P,t),base=B(p,.1),len=S.W*L.len,th=S.W*L.thick*1.25;
    const off=far?(isFront?-18:-16):0;
    const sx=base[0]+off, sy=base[1]-(far?8:0);
    const kx=isFront?sx-len*.28:sx+len*.30, ky=sy+len*.30;
    const fx=isFront?sx+len*.14:sx-len*.12, fy=groundY-(far?6:0)-th*.25;
    const c1=far?shade(col.body,-.35):col.body;
    let s='';
    const limb=(a,b,w1,w2)=>{const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1,nx=-dy/l,ny=dx/l;
      return smoothPath([[a[0]+nx*w1,a[1]+ny*w1],[(a[0]+b[0])/2+nx*(w1+w2)/2*1.05,(a[1]+b[1])/2+ny*(w1+w2)/2*1.05],[b[0]+nx*w2,b[1]+ny*w2],[b[0]+dx/l*w2*.6,b[1]+dy/l*w2*.6],[b[0]-nx*w2,b[1]-ny*w2],[(a[0]+b[0])/2-nx*(w1+w2)/2*1.05,(a[1]+b[1])/2-ny*(w1+w2)/2*1.05],[a[0]-nx*w1,a[1]-ny*w1]],true);};
    s+=el('path',{d:limb([sx,sy],[kx,ky],th*1.15,th*.8),fill:c1,stroke:dark,'stroke-width':1.5});
    s+=el('path',{d:limb([kx,ky],[fx,fy],th*.8,th*.55),fill:c1,stroke:dark,'stroke-width':1.5});
    // toes
    const n=L.toes,toeLen=th*(L.mitten?1.1:1.6);
    for(let i=0;i<n;i++){
      const a=(L.mitten?(i?-.35:.35):(-.9+1.8*i/(n-1||1)))+(isFront?0:Math.PI*0)+0;
      const ang=(isFront?0:Math.PI)+a*(isFront?1:-1)*.9;
      const tx=fx+Math.cos(ang)*toeLen*(isFront?1:1), ty=fy+th*.15+Math.abs(Math.sin(a))*th*.15;
      s+=el('path',{d:'M'+f1(fx)+','+f1(fy)+'L'+f1(tx)+','+f1(ty),stroke:c1,'stroke-width':f1(th*(L.mitten?.7:.34)),'stroke-linecap':'round'});
      if(L.pads)s+=el('ellipse',{cx:f1(tx),cy:f1(ty),rx:f1(th*.28),ry:f1(th*.18),fill:shade(c1,.15),stroke:dark,'stroke-width':1});
      if(L.claws)s+=el('path',{d:'M'+f1(tx)+','+f1(ty)+'l'+f1(Math.cos(ang)*th*.35)+','+f1(th*.1),stroke:'#f2ead8','stroke-width':2,'stroke-linecap':'round'});
    }
    s+=el('ellipse',{cx:f1(fx),cy:f1(fy+th*.1),rx:f1(th*.55),ry:f1(th*.35),fill:c1});
    return s;
  }
  if(!isSnake){
    back.push(leg(S.legs.front,true,true),leg(S.legs.back,true,false));
    front.push(leg(S.legs.front,false,true),leg(S.legs.back,false,false));
  }

  /* frill (behind) */
  if(c.addons.frill){
    const p=at(P,S.head*1.05),r=S.W*2.4;const cx=p.x+r*.18,cy=p.y;
    let ribs='',fr=[];for(let i=0;i<=24;i++){const a=-Math.PI*.72+Math.PI*1.44*i/24,rr=r*(i%2?0.9:1.0);fr.push([cx-Math.cos(a)*rr*.6,cy+Math.sin(a)*rr]);}
    const fp=[[cx,cy-r*.15]].concat(fr).concat([[cx,cy+r*.15]]);
    for(let i=0;i<=8;i++){const a=-Math.PI*.55+Math.PI*1.1*i/8;ribs+=el('path',{d:'M'+f1(cx)+','+f1(cy)+'L'+f1(cx-Math.cos(a)*r*.52)+','+f1(cy+Math.sin(a)*r*.95),stroke:shade(acc,-.35),'stroke-width':2.5,opacity:.8});}
    back.unshift(el('g',{},el('path',{d:smoothPath(fp,true),fill:acc,stroke:shade(acc,-.45),'stroke-width':2})+el('path',{d:smoothPath(fp.map(q=>[cx+(q[0]-cx)*.62,cy+(q[1]-cy)*.62]),true),fill:shade(acc,.25),opacity:.7})+ribs));
  }
  /* wings (behind) */
  if(c.addons.wings){const p=at(P,isSnake?.16:S.legs.front+.04),b=T(p,.7);back.unshift(wingSvg(b,S.W*4.2,acc));}
  /* back spikes */
  if(c.addons.spikes||S.ridges){
    let s='';const t0=S.head*.9,t1=Math.min(.92,isSnake?.9:.8),n=Math.round((t1-t0)*(c.addons.spikes?(isSnake?34:22):(isSnake?60:38))),big=c.addons.spikes;
    for(let i=0;i<n;i++){const t=t0+(t1-t0)*i/n,dt=(t1-t0)/n*.42,p=at(P,t),pa=at(P,t-dt),pb=at(P,t+dt);
      const h=(big?Math.max(12,p.top*1.0):Math.max(4,p.top*.25))*(1-.5*((t-t0)/(t1-t0)));
      const a=T(pa,.92),b2=T(pb,.92),tip=[p.x+p.nx*(p.top+h)-Math.cos(p.th)*h*.25,p.y+p.ny*(p.top+h)-Math.sin(p.th)*h*.25];
      s+=el('path',{d:'M'+pts([a,tip,b2]).split(' ').join('L')+'Z',fill:big?acc:dark,stroke:shade(big?acc:dark,-.4),'stroke-width':1.2,'stroke-linejoin':'round'});}
    back.push(s);
  }
  /* side spikes (bearded) */
  if(S.sideSpikes){let s='';for(let i=0;i<10;i++){const t=.2+.26*i/9,p=at(P,t),a=T(p,.15),tip=[a[0]+(p.nx)*4-Math.cos(p.th)*6,a[1]+p.ny*4-7];s+=el('path',{d:'M'+f1(a[0]-4)+','+f1(a[1])+'L'+f1(tip[0])+','+f1(tip[1])+'L'+f1(a[0]+4)+','+f1(a[1])+'Z',fill:shade(col.body,.25),stroke:dark,'stroke-width':1});}over.push(s);}

  /* pattern */
  let pat='';const ps=c.patternSize||1,pc=col.pattern,headT=S.head;
  if(c.pattern==='spots'){for(let i=0;i<70*(1/ps);i++){const t=headT*.3+R()*(.95-headT*.3),p=at(P,t),f=R()*1.6-.5;const q=f>=0?T(p,f):B(p,-f*.5),r=Math.max(2,(p.top+p.bot)*.12*ps*(.6+R()*.8));pat+=el('circle',{cx:f1(q[0]),cy:f1(q[1]),r:f1(r),fill:pc});}}
  else if(c.pattern==='speckles'){for(let i=0;i<320;i++){const t=R()*.98,p=at(P,t),f=R()*1.8-.6;const q=f>=0?T(p,f):B(p,-f*.6);pat+=el('circle',{cx:f1(q[0]),cy:f1(q[1]),r:f1(1+R()*2.2*ps),fill:R()>.5?pc:shade(col.body,.35),opacity:.85});}}
  else if(c.pattern==='bands'||c.pattern==='tiger'){const n=Math.round((isSnake?22:12)/ps);for(let i=0;i<n;i++){const t0=headT+(.97-headT)*i/n,t1=t0+(.97-headT)/n*(c.pattern==='tiger'?.35:.5);const seg=P.filter(p=>p.t>=t0&&p.t<=t1);if(seg.length<2)continue;
      const wig=c.pattern==='tiger'?(R()-.5)*14:0;const top=seg.map(p=>T(p,1.2)),bot=seg.map(p=>B(p,.15)).reverse();
      if(c.pattern==='tiger'){const mid=Math.floor(top.length/2);top[mid]=[top[mid][0]+wig,top[mid][1]];}
      pat+=el('path',{d:smoothPath(top.concat(bot),true),fill:pc,opacity:.95});}}
  else if(c.pattern==='stripe'){const seg=P.filter(p=>p.t>=headT*.5&&p.t<=.98);pat+=el('path',{d:smoothPath(seg.map(p=>T(p,1.2)).concat(seg.map(p=>T(p,.45)).reverse()),true),fill:pc});
      pat+=el('path',{d:smoothPath(seg.map(p=>T(p,.05)).concat(seg.map(p=>B(p,.1)).reverse()),true),fill:shade(pc,.35),opacity:.6});}
  else if(c.pattern==='diamonds'){const n=Math.round((isSnake?26:14)/ps);for(let i=0;i<n;i++){const t=headT+(.96-headT)*(i+.5)/n,p=at(P,t),w=(.96-headT)/n*.45,pa=at(P,t-w),pb=at(P,t+w);
      const q=[T(p,1.15),T(pb,.35),T(p,-.35).map((v,k)=>v),T(pa,.35)];
      pat+=el('path',{d:'M'+pts([T(p,.8),T(pb,.25),B(p,.25),T(pa,.25)]).split(' ').join('L')+'Z',fill:pc,stroke:shade(pc,.5),'stroke-width':2});
      pat+=el('circle',{cx:f1(T(p,.28)[0]),cy:f1(T(p,.28)[1]),r:f1(p.top*.16),fill:shade(col.body,.3)});}}

  /* belly */
  const bseg=P.filter(p=>p.t>=.02&&p.t<=.97);
  const belly=el('path',{d:smoothPath(bseg.map(p=>B(p,1.05)).concat(bseg.map(p=>B(p,isSnake?.35:.45)).reverse()),true),fill:col.belly});
  const bellyLines=isSnake?bseg.filter((p,i)=>i%3===0).map(p=>{const a=B(p,.4),b=B(p,1.02);return el('path',{d:'M'+f1(a[0])+','+f1(a[1])+'L'+f1(b[0])+','+f1(b[1]),stroke:shade(col.belly,-.25),'stroke-width':1.2});}).join(''):'';
  /* shading */
  const shadow=el('path',{d:smoothPath(bseg.map(p=>B(p,1.1)).concat(bseg.map(p=>B(p,.1)).reverse()),true),fill:'#000',opacity:.22,filter:'url(#'+ids.blur+')'});
  const hl=el('path',{d:smoothPath(bseg.map(p=>T(p,.9)).concat(bseg.map(p=>T(p,.45)).reverse()),true),fill:'#fff',opacity:.22,filter:'url(#'+ids.blur+')'});

  /* head details */
  const hp=at(P,S.head*S.eye/0.36*0.36);
  const eyeT=Math.min(S.head*.95,S.head*(S.pupil==='turret'?.48:.42)*(S.eye>.5?.4/ .42:1));
  const ep=at(P,croc(S)?S.head*.62:S.head*.55);
  const ec=T(ep,croc(S)?.85:.38);
  const er=Math.max(6,(ep.top)*(S.pupil==='turret'?.55:(isSnake?.36:.38))*(c.species==='gecko'?1.25:1));
  let head='';
  // mouth
  const mseg=P.filter(p=>p.t<=S.head*(isSnake?.75:.8));
  head+=el('path',{d:smoothPath(mseg.map(p=>B(p,isSnake?.15:.12))),fill:'none',stroke:shade(col.body,-.6),'stroke-width':2.4,'stroke-linecap':'round'});
  if(S.teeth){let tt='';for(let i=1;i<9;i++){const p=at(P,S.head*.75*i/9),a=B(p,.12);tt+=el('path',{d:'M'+f1(a[0]-3)+','+f1(a[1])+'l3,'+(i%2?6:-6)+'l3,'+(i%2?-6:6),fill:'#f4efe0',stroke:'#9a937c','stroke-width':.6});}head+=tt;}
  // nostril
  const np=at(P,isSnake?.006:.012),nn=T(np,.55);head+=el('ellipse',{cx:f1(nn[0]),cy:f1(nn[1]),rx:2.4,ry:1.6,fill:'#1b1410'});
  // casque
  if(S.casque){const a=at(P,S.head*.45),b=at(P,S.head*1.2),m=at(P,S.head*.95);head=el('path',{d:'M'+pts([T(a,.85),[T(m,1)[0],T(m,1)[1]-m.top*.9],T(b,.9)]).split(' ').join('L')+'Z',fill:col.body,stroke:dark,'stroke-width':1.5})+head;}
  // crest
  if(c.addons.crest){let s='';for(let i=0;i<7;i++){const t=S.head*(.35+i*.17),p=at(P,t),a=T(p,.92),h=p.top*(.9-i*.08);s+=el('path',{d:'M'+f1(a[0]+4)+','+f1(a[1])+'Q'+f1(a[0]+2)+','+f1(a[1]-h*.7)+' '+f1(a[0]-3)+','+f1(a[1]-h)+'L'+f1(a[0]-5)+','+f1(a[1])+'Z',fill:acc,stroke:shade(acc,-.45),'stroke-width':1.2});}back.push(s);}
  // horns
  if(c.addons.horns){const p=at(P,S.head*.72),a=T(p,.85),h=Math.max(30,p.top*1.5);const horn=(dx,sc,shd)=>el('path',{d:'M'+f1(a[0]+dx-6)+','+f1(a[1]+4)+'Q'+f1(a[0]+dx-h*.3*sc)+','+f1(a[1]-h*.8*sc)+' '+f1(a[0]+dx-h*.95*sc)+','+f1(a[1]-h*1.05*sc)+'Q'+f1(a[0]+dx-h*.25*sc)+','+f1(a[1]-h*.35*sc)+' '+f1(a[0]+dx+8)+','+f1(a[1]+2)+'Z',fill:shd,stroke:'#3a2f22','stroke-width':1.4});
    back.push(horn(-8,.85,shade('#e9dcc0',-.2)));head+=horn(4,1,'#e9dcc0');}
  // beard
  if(c.addons.beard){let s='';for(let i=0;i<9;i++){const t=S.head*(.45+i*.08),p=at(P,t),a=B(p,.85),h=p.bot*(.55+.25*Math.sin(i));s+=el('path',{d:'M'+f1(a[0]-5)+','+f1(a[1])+'L'+f1(a[0]-2+(i-4)*1.5)+','+f1(a[1]+h)+'L'+f1(a[0]+5)+','+f1(a[1])+'Z',fill:shade(acc,-.1),stroke:shade(acc,-.5),'stroke-width':1});}over.push(s);}
  // eye
  const eyeG=eyeSvg(ec[0],ec[1],er,col.eye,S.pupil,dark,ids,c.species==='chameleon');
  // tongue
  const tip=P[0],tg=tongueSvg(S.tongue,tip.x,tip.y+(isSnake?2:4),col,ids);
  // tail tip
  let tailS='';if(!isSnake||true){const p=P[P.length-6],tx=P[P.length-1].x,ty=P[P.length-1].y,ang=P[P.length-1].th,r=Math.max(10,S.W*.42);
    if(c.tail==='club'){tailS=el('circle',{cx:f1(tx),cy:f1(ty),r:f1(r),fill:col.body,stroke:dark,'stroke-width':1.5});for(let i=0;i<7;i++){const a=i/7*Math.PI*2;tailS+=el('path',{d:'M'+f1(tx+Math.cos(a)*r*.8-Math.sin(a)*4)+','+f1(ty+Math.sin(a)*r*.8+Math.cos(a)*4)+'L'+f1(tx+Math.cos(a)*r*1.7)+','+f1(ty+Math.sin(a)*r*1.7)+'L'+f1(tx+Math.cos(a)*r*.8+Math.sin(a)*4)+','+f1(ty+Math.sin(a)*r*.8-Math.cos(a)*4)+'Z',fill:acc,stroke:shade(acc,-.5),'stroke-width':1});}}
    if(c.tail==='spear'){const dx=Math.cos(ang),dy=Math.sin(ang),nx=-dy,ny=dx;tailS=el('path',{d:'M'+pts([[tx-dx*4+nx*r*.9,ty-dy*4+ny*r*.9],[tx+dx*r*2.4,ty+dy*r*2.4],[tx-dx*4-nx*r*.9,ty-dy*4-ny*r*.9],[tx+dx*r*.4,ty+dy*r*.4]]).split(' ').join('L')+'Z',fill:acc,stroke:shade(acc,-.5),'stroke-width':1.5});}
    if(c.tail==='leaf'){const dx=Math.cos(ang),dy=Math.sin(ang),nx=-dy,ny=dx;tailS=el('path',{d:'M'+f1(tx)+','+f1(ty)+'Q'+f1(tx+dx*r*1.3+nx*r*1.4)+','+f1(ty+dy*r*1.3+ny*r*1.4)+' '+f1(tx+dx*r*3)+','+f1(ty+dy*r*3)+'Q'+f1(tx+dx*r*1.3-nx*r*1.4)+','+f1(ty+dy*r*1.3-ny*r*1.4)+' '+f1(tx)+','+f1(ty)+'Z',fill:acc,stroke:shade(acc,-.5),'stroke-width':1.5})+el('path',{d:'M'+f1(tx)+','+f1(ty)+'L'+f1(tx+dx*r*2.8)+','+f1(ty+dy*r*2.8),stroke:shade(acc,-.5),'stroke-width':1.2});}
    if(c.tail==='flame'){tailS=flameSvg(tx,ty,r*1.4,ids);}
  }

  const body=el('g',{'clip-path':'url(#'+ids.clip+')'},el('path',{d:outline,fill:col.body})+pat+belly+bellyLines+shadow+hl+el('path',{d:outline,fill:'url(#'+ids.scale+')',opacity:.55}));
  const clipDef=el('clipPath',{id:ids.clip},el('path',{d:outline}));
  const svg=back.join('')+el('path',{d:outline,fill:col.body})+body+el('path',{d:outline,fill:'none',stroke:dark,'stroke-width':2.2,'stroke-linejoin':'round'})+over.join('')+head+eyeG+tailS+front.join('');
  // bbox
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;const grow=(x,y)=>{x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);};
  topE.forEach(q=>grow(q[0],q[1]));botE.forEach(q=>grow(q[0],q[1]));grow(x1,groundY+8);
  if(c.addons.wings){const p=at(P,isSnake?.16:S.legs.front+.04),b=T(p,.7);grow(b[0],b[1]-S.W*4.4);grow(b[0]+S.W*.8,b[1]);grow(b[0]-S.W*3.7,b[1]);}
  if(c.addons.frill){const p=at(P,S.head*1.05),r=S.W*2.3;grow(p.x,p.y-r);grow(p.x,p.y+r);grow(p.x-r*.6,p.y);}
  if(c.addons.horns||c.addons.spikes||c.addons.crest){grow(x0,y0-S.W*.9);}
  if(c.tail!=='none'){const e=P[P.length-1];grow(e.x-S.W*1.3,e.y-S.W*1.3);grow(e.x+S.W*1.3,e.y+S.W*1.3);}
  grow(P[0].x+40,P[0].y);
  return{svg,defs:clipDef,box:[x0,y0,x1,y1],groundY,mouth:[P[0].x,P[0].y]};
}
function croc(S){return !!S.ridges;}

function eyeSvg(x,y,r,col,pupil,dark,ids,turret){
  let s='';
  if(turret){s+=el('circle',{cx:f1(x),cy:f1(y),r:f1(r*1.55),fill:'url(#'+ids.turret+')',stroke:dark,'stroke-width':1.5});
    for(let i=0;i<4;i++)s+=el('circle',{cx:f1(x),cy:f1(y),r:f1(r*(1.45-i*.18)),fill:'none',stroke:dark,'stroke-width':.8,opacity:.5});}
  s+=el('circle',{cx:f1(x),cy:f1(y),r:f1(r),fill:'#14100c'});
  s+=el('circle',{cx:f1(x),cy:f1(y),r:f1(r*.86),fill:col});
  s+=el('circle',{cx:f1(x),cy:f1(y),r:f1(r*.86),fill:'url(#'+ids.iris+')'});
  if(pupil==='slit')s+=el('ellipse',{cx:f1(x),cy:f1(y),rx:f1(r*.16),ry:f1(r*.72),fill:'#0b0806'});
  else if(pupil==='hslit')s+=el('ellipse',{cx:f1(x),cy:f1(y),rx:f1(r*.6),ry:f1(r*.22),fill:'#0b0806'});
  else s+=el('circle',{cx:f1(x),cy:f1(y),r:f1(r*.42),fill:'#0b0806'});
  s+=el('circle',{cx:f1(x-r*.32),cy:f1(y-r*.34),r:f1(r*.2),fill:'#fff',opacity:.9});
  s+=el('circle',{cx:f1(x+r*.25),cy:f1(y+r*.3),r:f1(r*.08),fill:'#fff',opacity:.6});
  // eyelid for blinking
  s+=el('ellipse',{class:'cl-lid',cx:f1(x),cy:f1(y),rx:f1(r*1.02),ry:f1(r*1.02),fill:shade(dark,.25),style:'transform:scaleY(0);transform-origin:'+f1(x)+'px '+f1(y-r)+'px'});
  return el('g',{class:'cl-eye'},s);
}
function tongueSvg(kind,x,y,col,ids){
  if(kind==='none')return'';
  const red='#d8455a';let d;
  if(kind==='fork')d=el('path',{d:'M'+f1(x)+','+f1(y)+'l46,0 l14,-8 M'+f1(x+46)+','+f1(y)+'l14,8',stroke:red,'stroke-width':3.2,fill:'none','stroke-linecap':'round','stroke-linejoin':'round'});
  else if(kind==='long')d=el('path',{d:'M'+f1(x)+','+f1(y)+'q60,-6 130,0',stroke:'#e7728a','stroke-width':6,fill:'none','stroke-linecap':'round'})+el('circle',{cx:f1(x+132),cy:f1(y),r:9,fill:'#e7728a'});
  else d=el('path',{d:'M'+f1(x)+','+f1(y)+'q14,2 26,0',stroke:'#e7728a','stroke-width':6,fill:'none','stroke-linecap':'round'});
  return el('g',{class:'cl-tongue',style:'transform-origin:'+f1(x)+'px '+f1(y)+'px'},d);
}
function flameSvg(x,y,r,ids){
  return el('g',{class:'cl-flame'},el('path',{d:'M'+f1(x)+','+f1(y+r*.6)+'C'+f1(x-r*1.2)+','+f1(y+r*.2)+' '+f1(x-r*.6)+','+f1(y-r*.9)+' '+f1(x-r*.1)+','+f1(y-r*1.6)+'C'+f1(x+.1*r)+','+f1(y-r*.8)+' '+f1(x+r*.9)+','+f1(y-r*.9)+' '+f1(x+r*.5)+','+f1(y-r*1.3)+'C'+f1(x+r*1.3)+','+f1(y-r*.6)+' '+f1(x+r*1.1)+','+f1(y+r*.4)+' '+f1(x)+','+f1(y+r*.6)+'Z',fill:'#ff8a1c'})+
    el('path',{d:'M'+f1(x)+','+f1(y+r*.45)+'C'+f1(x-r*.6)+','+f1(y+r*.1)+' '+f1(x-r*.3)+','+f1(y-r*.5)+' '+f1(x)+','+f1(y-r*.9)+'C'+f1(x+r*.5)+','+f1(y-r*.4)+' '+f1(x+r*.6)+','+f1(y+r*.2)+' '+f1(x)+','+f1(y+r*.45)+'Z',fill:'#ffe066'}));
}

/* ---------- frogs ---------- */
function drawFrog(c,S,ids){
  const k=S.S,col=c.colors,R=rng(c.seed),dark=shade(col.body,-.45),acc=col.accent;
  const sc=p=>[p[0]*k,p[1]*k];
  const bodyP=[[150,-2],[132,-40],[92,-66],[40,-76],[-20,-74],[-80,-56],[-128,-18],[-138,26],[-100,58],[-20,72],[60,64],[118,40],[148,16]].map(sc);
  const outline=smoothPath(bodyP,true);
  const thigh=[[-136,12],[-116,-16],[-64,-20],[-14,8],[-10,30],[-50,46],[-112,48]].map(sc);
  const shin=[[-130,54],[-70,42],[0,46],[22,64],[6,80],[-60,82],[-126,78]].map(sc);
  const foot=sc([26,84]),groundY=96*k;
  const back=[],front=[],over=[];
  // far legs
  back.push(el('path',{d:smoothPath([[-110,40],[-40,44],[10,70],[-30,82],[-100,70]].map(sc),true),fill:shade(col.body,-.3),stroke:dark,'stroke-width':1.5}));
  back.push(el('path',{d:smoothPath([[96,30],[112,60],[106,88],[90,88],[86,58]].map(sc),true),fill:shade(col.body,-.3),stroke:dark,'stroke-width':1.5}));
  // toes helper
  const toes=(x,y,dirs,len,fill)=>{let s='';dirs.forEach(a=>{const tx=x+Math.cos(a)*len*k,ty=y+Math.sin(a)*len*.35*k+3;s+=el('path',{d:'M'+f1(x)+','+f1(y)+'L'+f1(tx)+','+f1(ty),stroke:fill,'stroke-width':f1(6*k),'stroke-linecap':'round'});
    s+=S.pads?el('circle',{cx:f1(tx),cy:f1(ty),r:f1(6*k),fill:shade(fill,.18),stroke:dark,'stroke-width':1}):el('circle',{cx:f1(tx),cy:f1(ty),r:f1(3.6*k),fill:fill});});return s;};
  back.push(toes(foot[0]-20*k,foot[1]+4*k,[-.25,0,.2,.45],44,shade(col.body,-.3)));
  // wings behind
  if(c.addons.wings){back.unshift(wingSvg(sc([-10,-60]),150*k,acc));}
  if(c.addons.frill){const cx=60*k,cy=-10*k,r=105*k;let fr=[];for(let i=0;i<=24;i++){const a=-Math.PI*.62+Math.PI*1.24*i/24,rr=r*(i%2?0.9:1);fr.push([cx-Math.cos(a)*rr*.55,cy+Math.sin(a)*rr]);}
    let ribs='';for(let i=0;i<=8;i++){const a=-Math.PI*.55+Math.PI*1.1*i/8;ribs+=el('path',{d:'M'+f1(cx)+','+f1(cy)+'L'+f1(cx-Math.cos(a)*r*.52)+','+f1(cy+Math.sin(a)*r*.9),stroke:shade(acc,-.35),'stroke-width':2.5,opacity:.8});}
    back.unshift(el('path',{d:smoothPath([[cx,cy-r*.1]].concat(fr).concat([[cx,cy+r*.1]]),true),fill:acc,stroke:shade(acc,-.45),'stroke-width':2})+ribs);}
  // spikes along back
  if(c.addons.spikes){let s='';const top=[[100,-58],[60,-72],[20,-76],[-20,-74],[-60,-64],[-95,-46],[-122,-20]];top.forEach((q,i)=>{if(!i)return;const a=sc(top[i-1]),b=sc(q),m=[(a[0]+b[0])/2,(a[1]+b[1])/2],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy),nx=dy/l,ny=-dx/l,h=26*k;
    s+=el('path',{d:'M'+f1(a[0]+(b[0]-a[0])*.15)+','+f1(a[1]+(b[1]-a[1])*.15+3)+'L'+f1(m[0]+nx*h-dx*.15)+','+f1(m[1]+ny*h-dy*.15)+'L'+f1(b[0]-(b[0]-a[0])*.15)+','+f1(b[1]-(b[1]-a[1])*.15+3)+'Z',fill:acc,stroke:shade(acc,-.45),'stroke-width':1.2});});back.push(s);}
  if(c.addons.crest){let s='';for(let i=0;i<6;i++){const a=sc([70-i*22,-70+i*1.5]),h=(34-i*3)*k;s+=el('path',{d:'M'+f1(a[0]+5)+','+f1(a[1]+4)+'Q'+f1(a[0]+2)+','+f1(a[1]-h*.7)+' '+f1(a[0]-4)+','+f1(a[1]-h)+'L'+f1(a[0]-6)+','+f1(a[1]+4)+'Z',fill:acc,stroke:shade(acc,-.45),'stroke-width':1.2});}back.push(s);}
  // pattern
  let pat='';const ps=c.patternSize||1,pc=col.pattern;
  const inBody=()=>{const x=(-130+R()*270)*k,y=(-75+R()*130)*k;return[x,y];};
  if(c.pattern==='spots'){for(let i=0;i<Math.round(26/ps);i++){const q=inBody(),r=(6+R()*10)*k*ps;pat+=el('ellipse',{cx:f1(q[0]),cy:f1(q[1]),rx:f1(r*(1+R()*.6)),ry:f1(r),fill:pc,transform:'rotate('+Math.round(R()*180)+' '+f1(q[0])+' '+f1(q[1])+')'});}}
  else if(c.pattern==='speckles'){for(let i=0;i<220;i++){const q=inBody();pat+=el('circle',{cx:f1(q[0]),cy:f1(q[1]),r:f1((1+R()*2.4)*ps),fill:R()>.4?pc:shade(col.body,.35)});}}
  else if(c.pattern==='bands'||c.pattern==='tiger'){const n=Math.round(7/ps);for(let i=0;i<n;i++){const x=(-140+i*290/n)*k,w=(c.pattern==='tiger'?12:20)*k*ps,wig=c.pattern==='tiger'?(R()-.5)*30*k:0;pat+=el('path',{d:smoothPath([[x,-90*k],[x+w,-90*k],[x+w+wig+10*k,0],[x+w,100*k],[x,100*k],[x+wig+10*k,0]],true),fill:pc});}}
  else if(c.pattern==='stripe'){pat+=el('path',{d:smoothPath([[140,-10],[100,-50],[40,-62],[-40,-58],[-110,-30],[-120,-14],[-40,-40],[40,-44],[100,-34]].map(sc),true),fill:pc});}
  else if(c.pattern==='diamonds'){for(let i=0;i<6;i++){const cx=(-110+i*45)*k,cy=-40*k,w=18*k*ps;pat+=el('path',{d:'M'+f1(cx)+','+f1(cy-w)+'L'+f1(cx+w)+','+f1(cy)+'L'+f1(cx)+','+f1(cy+w)+'L'+f1(cx-w)+','+f1(cy)+'Z',fill:pc,stroke:shade(pc,.5),'stroke-width':2});}}
  const belly=el('path',{d:smoothPath([[150,6],[120,34],[60,58],[-20,66],[-90,52],[-120,30],[-60,28],[20,30],[90,22]].map(sc),true),fill:col.belly});
  const shadow=el('path',{d:smoothPath([[150,10],[60,66],[-110,62],[-140,20],[-60,40],[60,40]].map(sc),true),fill:'#000',opacity:.25,filter:'url(#'+ids.blur+')'});
  const hl=el('path',{d:smoothPath([[120,-40],[40,-70],[-60,-62],[-110,-34],[-40,-50],[60,-52]].map(sc),true),fill:'#fff',opacity:.28,filter:'url(#'+ids.blur+')'});
  const clipDef=el('clipPath',{id:ids.clip},el('path',{d:outline}))+el('clipPath',{id:ids.clip+'L'},el('path',{d:smoothPath(thigh,true)})+el('path',{d:smoothPath(shin,true)}));
  const limbs=el('path',{d:smoothPath(shin,true),fill:col.body,stroke:dark,'stroke-width':1.8})+el('path',{d:smoothPath(thigh,true),fill:col.body,stroke:dark,'stroke-width':1.8});
  const textured=el('g',{'clip-path':'url(#'+ids.clip+')'},el('path',{d:outline,fill:col.body})+pat+belly+shadow+hl+el('rect',{x:-200*k,y:-120*k,width:400*k,height:240*k,fill:'url(#'+ids.bumps+')',opacity:.5}));
  const legShade=el('path',{d:smoothPath([[-130,40],[-60,30],[10,60],[0,84],[-120,82]].map(sc),true),fill:'#000',opacity:.25,filter:'url(#'+ids.blur+')'})+el('path',{d:smoothPath([[-120,-24],[-60,-28],[-30,-6],[-90,0]].map(sc),true),fill:'#fff',opacity:.25,filter:'url(#'+ids.blur+')'});
  const legsTex=el('path',{d:smoothPath(shin,true),fill:col.body,stroke:dark,'stroke-width':1.8})+el('path',{d:smoothPath(thigh,true),fill:col.body,stroke:dark,'stroke-width':1.8})+
    el('g',{'clip-path':'url(#'+ids.clip+'L)'},pat+legShade+el('rect',{x:-200*k,y:-120*k,width:400*k,height:240*k,fill:'url(#'+ids.bumps+')',opacity:.5}))+
    el('path',{d:smoothPath(thigh,true),fill:'none',stroke:dark,'stroke-width':1.8});
  // front arm
  const arm=el('path',{d:smoothPath([[84,30],[106,34],[118,66],[112,88],[96,88],[92,60]].map(sc),true),fill:col.body,stroke:dark,'stroke-width':1.6});
  front.push(arm+toes(104*k,88*k,[-.5,-.1,.3,.7].map(a=>a+.1),24,col.body));
  front.push(toes(foot[0],foot[1]+4*k,[-.3,-.05,.18,.4],48,col.body));
  // head bits
  let head='';
  head+=el('path',{d:smoothPath([[150,6],[124,16],[80,18],[54,10]].map(sc)),fill:'none',stroke:shade(col.body,-.6),'stroke-width':2.4,'stroke-linecap':'round'});
  head+=el('circle',{cx:f1(44*k),cy:f1(-10*k),r:f1(14*k),fill:shade(col.body,-.18),stroke:dark,'stroke-width':1.2});
  head+=el('ellipse',{cx:f1(138*k),cy:f1(-20*k),rx:2.6,ry:1.8,fill:'#1b1410'});
  if(c.addons.horns){const h=(i,x)=>el('path',{d:'M'+f1(x-10*k)+','+f1(-70*k)+'Q'+f1(x-4*k)+','+f1(-110*k)+' '+f1(x-30*k)+','+f1(-128*k)+'Q'+f1(x+6*k)+','+f1(-108*k)+' '+f1(x+8*k)+','+f1(-72*k)+'Z',fill:i?'#e9dcc0':shade('#e9dcc0',-.2),stroke:'#3a2f22','stroke-width':1.4});back.push(h(0,96*k));head+=h(1,84*k);}
  if(c.addons.beard){let s='';for(let i=0;i<7;i++){const x=(130-i*14)*k,y=(20+i*3)*k,hh=(14+6*Math.sin(i))*k;s+=el('path',{d:'M'+f1(x-5)+','+f1(y)+'L'+f1(x-2)+','+f1(y+hh)+'L'+f1(x+5)+','+f1(y)+'Z',fill:shade(acc,-.1),stroke:shade(acc,-.5),'stroke-width':1});}over.push(s);}
  const er=26*k*S.eye,ex=88*k,ey=-64*k;
  const bulge=el('circle',{cx:f1(ex),cy:f1(ey+3),r:f1(er*1.18),fill:col.body,stroke:dark,'stroke-width':1.6});
  const eye=eyeSvg(ex,ey,er,col.eye,S.pupil,dark,ids,false);
  const tg=tongueSvg('long',150*k,8*k,col,ids);
  const svg=back.join('')+el('path',{d:outline,fill:col.body})+textured+el('path',{d:outline,fill:'none',stroke:dark,'stroke-width':2.2})+legsTex+over.join('')+head+bulge+eye+front.join('');
  let box=[-150*k,-100*k,160*k,groundY+6];
  if(c.addons.wings)box=[Math.min(box[0],-160*k),-220*k,box[2],box[3]];
  if(c.addons.horns||c.addons.spikes||c.addons.crest)box[1]=Math.min(box[1],-135*k);
  if(c.addons.frill)box=[Math.min(box[0],-10*k),Math.min(box[1],-120*k),box[2],box[3]];
  return{svg,defs:clipDef,box,groundY,mouth:[150*k,8*k]};
}

/* ---------- render ---------- */
let uid=0;
function render(c,opts){
  opts=opts||{};const S=SPECIES[c.species];const n=++uid;
  const ids={clip:'clc'+n,blur:'clb'+n,scale:'cls'+n,bumps:'clm'+n,iris:'cli'+n,turret:'clt'+n,glow:'clg'+n};
  const g=S.plan==='frog'?drawFrog(c,S,ids):drawSpine(c,S,ids);
  const col=c.colors;
  const defs=el('defs',{},g.defs+
    el('filter',{id:ids.blur,x:'-20%',y:'-20%',width:'140%',height:'140%'},el('feGaussianBlur',{stdDeviation:6}))+
    el('filter',{id:ids.glow,x:'-30%',y:'-30%',width:'160%',height:'160%'},el('feGaussianBlur',{stdDeviation:10,result:'b'})+el('feFlood',{'flood-color':col.accent,'flood-opacity':.9})+el('feComposite',{in2:'b',operator:'in',result:'g'})+el('feMerge',{},el('feMergeNode',{in:'g'})+el('feMergeNode',{in:'g'})+el('feMergeNode',{in:'SourceGraphic'})))+
    el('pattern',{id:ids.scale,width:12,height:10,patternUnits:'userSpaceOnUse'},el('path',{d:'M0,10 Q6,2 12,10 M-6,5 Q0,-3 6,5 M6,5 Q12,-3 18,5',fill:'none',stroke:shade(col.body,-.5),'stroke-width':.9,opacity:.7}))+
    el('pattern',{id:ids.bumps,width:16,height:14,patternUnits:'userSpaceOnUse'},el('circle',{cx:4,cy:4,r:2.2,fill:shade(col.body,.3),opacity:.6})+el('circle',{cx:12,cy:11,r:1.6,fill:shade(col.body,-.4),opacity:.5}))+
    el('radialGradient',{id:ids.iris},el('stop',{offset:'0%','stop-color':shade(col.eye,.45)})+el('stop',{offset:'70%','stop-color':col.eye,'stop-opacity':0})+el('stop',{offset:'100%','stop-color':shade(col.eye,-.5),'stop-opacity':.8}))+
    el('linearGradient',{id:'wingsheen',x1:0,y1:0,x2:1,y2:1},el('stop',{offset:'0','stop-color':'#fff'})+el('stop',{offset:'1','stop-color':'#000'}))+el('radialGradient',{id:ids.turret,cx:'40%',cy:'35%'},el('stop',{offset:'0%','stop-color':shade(col.body,.35)})+el('stop',{offset:'100%','stop-color':shade(col.body,-.25)}))
  );
  const [x0,y0,x1,y1]=g.box,pad=opts.pad==null?30:opts.pad,w=x1-x0+pad*2,h=y1-y0+pad*2;
  const shadowEl=el('ellipse',{cx:f1((x0+x1)/2),cy:f1(g.groundY+4),rx:f1((x1-x0)*.42),ry:f1(Math.max(8,(x1-x0)*.035)),fill:'#000',opacity:.28});
  const inner=el('g',{class:'cl-creature'+(c.addons.glow?' cl-glow':''),filter:c.addons.glow?'url(#'+ids.glow+')':null},el('g',{class:'cl-breathe',style:'transform-origin:'+f1((x0+x1)/2)+'px '+f1(g.groundY)+'px'},g.svg));
  const vb=f1(x0-pad)+' '+f1(y0-pad)+' '+f1(w)+' '+f1(h);
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+vb+'" '+(opts.attrs||'')+'>'+defs+(opts.noShadow?'':shadowEl)+inner+'</svg>';
}

window.CreatureEngine={SPECIES,ORDER,PATTERNS,ADDONS,TAILS,SKILLS,STATS,render,defaultCharacter,computeStats,shade,
  STORE_KEY:'jsgames.creatures',ACTIVE_KEY:'jsgames.activeCreature'};
})();
