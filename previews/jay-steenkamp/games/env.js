/* Creature Game: the world around the creatures (sky, rolling ground, grass, wind) */
import * as THREE from './vendor/three.module.min.js';
import {GLTFLoader} from './vendor/GLTFLoader.js';

/* ---------- noise ---------- */
function hash(x,z){let h=Math.imul(x|0,374761393)+Math.imul(z|0,668265263);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295;}
export function noise2(x,z){const xi=Math.floor(x),zi=Math.floor(z),xf=x-xi,zf=z-zi;const u=xf*xf*(3-2*xf),v=zf*zf*(3-2*zf);
  const a=hash(xi,zi),b=hash(xi+1,zi),c=hash(xi,zi+1),d=hash(xi+1,zi+1);return (a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v)*2-1;}
export function fbm2(x,z,o){let s=0,a=1,t=0;for(let i=0;i<(o||4);i++){s+=noise2(x,z)*a;t+=a;a*=.5;x=x*2.03+17.1;z=z*2.03-9.7;}return s/t;}
const smooth=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t);};
const lerp=(a,b,t)=>a+(b-a)*t;

/* ---------- shared time for wind ---------- */
export const ENV={time:{value:0},wind:{value:1}};
export function envTick(t,camera,scene){ENV.time.value=t;const s=scene&&scene.userData.sky;if(s&&camera){s.position.copy(camera.position);}}

/* ---------- sky ---------- */
const SKIES={
  day:{top:0x4f8fd6,mid:0x9cc7e8,hor:0xdfe8d6,ground:0x55704a,sun:0xfff0c8,cloud:.55,hemiSky:0xcfe6ff,hemiGround:0x4a5a32,key:0xfff0d4,keyI:2.6,hemiI:1.05,fog:0xc9dccb},
  forest:{top:0x5f9ad0,mid:0xa7cde0,hor:0xd9e4c4,ground:0x46603c,sun:0xfff0c8,cloud:.5,hemiSky:0xd3ead0,hemiGround:0x3d4a28,key:0xffecc8,keyI:2.5,hemiI:1.0,fog:0xbfd3b4},
  jungle:{top:0x6aa6c6,mid:0xa9d3cc,hor:0xd6e6bf,ground:0x3c5a30,sun:0xfff4cf,cloud:.45,hemiSky:0xd9f0cf,hemiGround:0x34462a,key:0xfff0cc,keyI:2.3,hemiI:1.05,fog:0xb7cfa4},
  safari:{top:0x61b6a4,mid:0xd9987a,hor:0xfdb043,ground:0x8a7a4a,sun:0xffd890,cloud:.35,hemiSky:0xffe0b0,hemiGround:0x7a5a2a,key:0xffd8a0,keyI:2.8,hemiI:1.1,fog:0xf2b26a},
  amazon:{top:0x4ecedd,mid:0x83e3ec,hor:0x8aeeed,ground:0x2e4a26,sun:0xfff0c8,cloud:.6,hemiSky:0xc8f0e0,hemiGround:0x2a3a20,key:0xfff4d0,keyI:2.3,hemiI:1.05,fog:0x9adcc8},
  desert:{top:0x005fd5,mid:0x189bf9,hor:0x82cae3,ground:0xc09a60,sun:0xfff4d0,cloud:.15,hemiSky:0xfff0d8,hemiGround:0xa08050,key:0xfff0d0,keyI:3.0,hemiI:1.15,fog:0xe8d6a8},
  ice:{top:0x353290,mid:0x464fae,hor:0x7044d8,ground:0xd0e0f0,sun:0xe8e8ff,cloud:.4,hemiSky:0xc8d0ff,hemiGround:0x8890b8,key:0xe0e8ff,keyI:2.2,hemiI:1.35,fog:0x8a7ad8},
  dusk:{top:0x3a4f86,mid:0xc08a7a,hor:0xf2c48e,ground:0x4a3a2a,sun:0xffc890,cloud:.6,hemiSky:0xf0c8a8,hemiGround:0x3a2e22,key:0xffc890,keyI:2.9,hemiI:1.15,fog:0xd9a98a}
};
export function skyPreset(n){return SKIES[n]||SKIES.day;}
export function addSky(scene,name){const P=skyPreset(name),sunDir=new THREE.Vector3(.45,.42,.3).normalize();
  const mat=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,depthTest:true,fog:false,
    uniforms:{skyT:{value:(FLAV.key&&NATEX[FLAV.key+'_sky'])||NATEX.sky||null},useT:{value:(FLAV.key&&NATEX[FLAV.key+'_sky'])?1:NATEX.sky&&(name==='day'||name==='forest'||!name)?1:0},top:{value:new THREE.Color(P.top)},mid:{value:new THREE.Color(P.mid)},hor:{value:new THREE.Color(P.hor)},gnd:{value:new THREE.Color(P.fog)},sunC:{value:new THREE.Color(P.sun)},sunD:{value:sunDir},cl:{value:P.cloud},t:ENV.time},
    vertexShader:`varying vec3 vD;void main(){vD=normalize(position);vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_Position.z=gl_Position.w*.9999;}`,
    fragmentShader:`uniform vec3 top,mid,hor,gnd,sunC,sunD;uniform float cl,t,useT;uniform sampler2D skyT;varying vec3 vD;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<3;i++){s+=n(p)*a;p=p*2.02+vec2(3.1,1.7);a*=.5;}return s+.12;}
      void main(){vec3 d=normalize(vD);float y=d.y;
        vec3 c=y>0.?mix(hor,mid,smoothstep(0.,.22,y)):gnd;c=y>0.?mix(c,top,smoothstep(.2,.85,y)):c;
        // soft clouds drifting slowly
        if(y>0.){vec2 uv=d.xz/(y+.12)*1.4+vec2(t*.006,t*.003);float k=fb(uv);float m=smoothstep(.52-cl*.18,.85,k)*smoothstep(0.,.25,y);
          vec3 cc=mix(vec3(1.),hor*1.05,.25)*(1.-.25*smoothstep(.6,1.,k));c=mix(c,cc,m*.85);}
        if(useT>.5&&y>-.02){vec2 su=vec2(atan(d.z,d.x)/6.2832+.5+t*.0006,.5+asin(clamp(y,0.,1.))/3.1416);vec3 tc=texture2D(skyT,su).rgb;c=mix(c,tc,smoothstep(-.02,.03,y));}
        float s=max(dot(d,sunD),0.);c+=sunC*(pow(s,600.)*3.+pow(s,30.)*.25+pow(s,6.)*.08);
        c=mix(c,gnd,smoothstep(.03,-.06,y));gl_FragColor=vec4(c,1.);}`});
  const m=new THREE.Mesh(new THREE.SphereGeometry(500,40,20),mat);m.frustumCulled=false;m.renderOrder=1000;m.userData.dynamic=true;m.matrixAutoUpdate=true;
  scene.add(m);scene.userData.sky=m;scene.userData.sunDir=sunDir;return P;}

/* ---------- ground textures ---------- */
function canvasTex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;t.wrapS=t.wrapT=THREE.RepeatWrapping;return t;}
let groundTex=null;
export function groundTexture(){if(NATEX.grass)return NATEX.grass;if(groundTex)return groundTex;
  groundTex=canvasTex(1024,1024,(g,W,H)=>{g.fillStyle='#6b7a45';g.fillRect(0,0,W,H);
    // patches of soil and moss, tiled so the edges match
    const blob=(x,y,r,col,a)=>{for(const ox of[-W,0,W])for(const oy of[-H,0,H]){const gr=g.createRadialGradient(x+ox,y+oy,0,x+ox,y+oy,r);gr.addColorStop(0,col.replace('A',a));gr.addColorStop(1,col.replace('A',0));g.fillStyle=gr;g.beginPath();g.arc(x+ox,y+oy,r,0,7);g.fill();}};
    for(let i=0;i<40;i++)blob(Math.random()*W,Math.random()*H,60+Math.random()*140,'rgba(96,74,46,A)',.55);
    for(let i=0;i<40;i++)blob(Math.random()*W,Math.random()*H,50+Math.random()*120,'rgba(70,110,40,A)',.6);
    for(let i=0;i<30;i++)blob(Math.random()*W,Math.random()*H,40+Math.random()*90,'rgba(140,150,70,A)',.35);
    // tiny blades, twigs, pebbles and leaves
    const wrap=(x,y,f)=>{for(const ox of[-W,0,W])for(const oy of[-H,0,H])f(x+ox,y+oy);};
    for(let i=0;i<14000;i++){const x=Math.random()*W,y=Math.random()*H,l=4+Math.random()*9,a=-Math.PI/2+(Math.random()-.5)*1.2;
      const c=['#4f6a2c','#6d8a3a','#8aa04a','#3f5a26','#a3a860'][i%5];g.strokeStyle=c;g.globalAlpha=.55;g.lineWidth=1.2;
      wrap(x,y,(px,py)=>{if(px<-20||py<-20||px>W+20||py>H+20)return;g.beginPath();g.moveTo(px,py);g.lineTo(px+Math.cos(a)*l,py+Math.sin(a)*l);g.stroke();});}
    g.globalAlpha=.8;for(let i=0;i<260;i++){const x=Math.random()*W,y=Math.random()*H;g.fillStyle=['#8a7b62','#6d6250','#a39478'][i%3];wrap(x,y,(px,py)=>{g.beginPath();g.ellipse(px,py,1.5+Math.random()*3.5,1+Math.random()*2.5,Math.random()*3,0,7);g.fill();});}
    for(let i=0;i<220;i++){const x=Math.random()*W,y=Math.random()*H,r=3+Math.random()*5,a=Math.random()*6;g.fillStyle=['#8a6a2a','#a0782e','#6a4a22','#7a8a34'][i%4];g.globalAlpha=.75;
      wrap(x,y,(px,py)=>{g.beginPath();g.ellipse(px,py,r,r*.45,a,0,7);g.fill();});}
    g.globalAlpha=1;});
  return groundTex;}

// a ground material that hides the tiling: the texture is sampled at two sizes and blended by large patches
export function groundMaterial(opts){opts=opts||{};const m=new THREE.MeshStandardMaterial({map:groundTexture(),roughness:.96,vertexColors:!!opts.vertexColors});
  m.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vWxz;').replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvWxz=(modelMatrix*vec4(transformed,1.)).xz;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vWxz;\nfloat gh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float gn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(gh(i),gh(i+vec2(1,0)),f.x),mix(gh(i+vec2(0,1)),gh(i+vec2(1,1)),f.x),f.y);}')
      .replace('#include <map_fragment>',`vec4 tA=texture2D(map,vWxz/${(opts.tile||7).toFixed(1)});vec4 tB=texture2D(map,vWxz/${((opts.tile||7)*3.7).toFixed(1)}+.37);float bm=gn(vWxz/23.);vec4 sampledDiffuseColor=mix(tA,tB,smoothstep(.3,.7,bm)*.6);
        float pt=gn(vWxz/9.+7.)*.5+gn(vWxz/41.)*.5;sampledDiffuseColor.rgb*=mix(.82,1.12,pt);diffuseColor*=sampledDiffuseColor;`);};
  return m;}

/* ---------- rolling terrain ---------- */
// fn(x,z) gives the height. Rings get wider further out so there is detail near the middle and the far land is cheap.
export function terrain(radius,fn,opts){opts=opts||{};const NR=opts.rings||110,NS=opts.segs||200,pos=[],col=[],uv=[],idx=[];
  const c1=new THREE.Color(opts.low||0x4b6a33),c2=new THREE.Color(opts.mid||0x7a9a48),c3=new THREE.Color(opts.high||0xa7a865),dirt=new THREE.Color(opts.dirt||0x8a6e48),tmp=new THREE.Color();
  pos.push(0,fn(0,0),0);col.push(1,1,1);uv.push(0,0);
  for(let r=1;r<=NR;r++){const rr=Math.pow(r/NR,1.7)*radius;for(let s=0;s<NS;s++){const a=s/NS*Math.PI*2,x=Math.cos(a)*rr,z=Math.sin(a)*rr,y=fn(x,z);pos.push(x,y,z);uv.push(x,z);
    const sl=Math.min(1,Math.hypot(fn(x+1,z)-y,fn(x,z+1)-y)*1.6),n=fbm2(x*.03,z*.03,3),hy=opts.hscale?y/opts.hscale:0;
    tmp.copy(c2).lerp(c1,smooth(.5-n*1.4-hy*.6)).lerp(c3,smooth(n*1.2+hy*.4-.2)*.7).lerp(dirt,smooth(sl*1.4-.35)*.8+smooth(fbm2(x*.05+40,z*.05,2)*2-.55)*.5);
    col.push(Math.min(1.6,tmp.r/c2.r),Math.min(1.6,tmp.g/c2.g),Math.min(1.6,tmp.b/c2.b));}}
  for(let s=0;s<NS;s++)idx.push(0,1+(s+1)%NS,1+s);
  for(let r=1;r<NR;r++){const a0=1+(r-1)*NS,b0=1+r*NS;for(let s=0;s<NS;s++){const s1=(s+1)%NS;idx.push(a0+s,b0+s1,b0+s,a0+s,a0+s1,b0+s1);}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(idx);g.computeVertexNormals();
  const m=new THREE.Mesh(g,groundMaterial({vertexColors:true,tile:opts.tile||7}));m.receiveShadow=true;m.userData.dynamic=true;m.userData.terrain=true;return m;}

// rolling hills for the open world: gentle in the middle, bigger hills further out, and a rim of high hills around the edge
export function worldHeight(R){return (x,z)=>{const d=Math.hypot(x,z);
  const amp=d<8?0:d<85?lerp(0,1.3,smooth((d-8)/40)):d<205?lerp(1.3,5,smooth((d-85)/80)):lerp(5,11,smooth((d-205)/90));
  const f=1/(16+d*.2);let h=fbm2(x*f,z*f,4)*amp+fbm2(x*.11+50,z*.11,2)*Math.min(.35,amp*.25);
  if(d>R-10)h+=Math.pow((d-(R-10))/40,1.6)*22;return h;};}

/* ---------- swaying grass ---------- */
function grassClump(){const pos=[],col=[],idx=[];const base=new THREE.Color(0x2f4a1c),tip=new THREE.Color(0xb9c76a),c=new THREE.Color();
  const NB=5,SEG=3;for(let b=0;b<NB;b++){const a=Math.random()*Math.PI*2,r=Math.random()*.12,ox=Math.cos(a)*r,oz=Math.sin(a)*r,h=.16+Math.random()*.22,w=.022+Math.random()*.014,lean=(Math.random()*.6+.2)*h,ld=Math.random()*Math.PI*2;
    const s0=pos.length/3;for(let i=0;i<=SEG;i++){const t=i/SEG,y=t*h,ww=w*(1-t*.92),lx=Math.cos(ld)*lean*t*t,lz=Math.sin(ld)*lean*t*t,px=-Math.sin(ld),pz=Math.cos(ld);
      pos.push(ox+lx-px*ww,y,oz+lz-pz*ww, ox+lx+px*ww,y,oz+lz+pz*ww);c.copy(base).lerp(tip,Math.pow(t,.8));col.push(c.r,c.g,c.b,c.r,c.g,c.b);
      if(i<SEG){const k=s0+i*2;idx.push(k,k+1,k+2,k+1,k+3,k+2);}}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setIndex(idx);g.computeVertexNormals();
  // grass looks best lit from above: point every normal mostly up
  const n=g.attributes.normal;for(let i=0;i<n.count;i++){n.setXYZ(i,n.getX(i)*.3,1,n.getZ(i)*.3);}n.needsUpdate=true;return g;}
export function windMaterial(base,strength){base.onBeforeCompile=sh=>{sh.uniforms.uTime=ENV.time;
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform float uTime;').replace('#include <begin_vertex>',`#include <begin_vertex>
      vec3 wp0=vec3(0.);
      #ifdef USE_INSTANCING
        wp0=vec3(instanceMatrix[3]);
      #endif
      wp0+=(modelMatrix*vec4(transformed,1.)).xyz*.15;
      float hh=max(0.,position.y);float sw=sin(uTime*1.6+wp0.x*.45+wp0.z*.31)*.6+sin(uTime*2.7+wp0.x*1.3-wp0.z*.7)*.25+sin(uTime*.6+wp0.z*.09)*.4;
      transformed.x+=sw*hh*hh*${(strength||.5).toFixed(3)};transformed.z+=sw*hh*hh*${((strength||.5)*.55).toFixed(3)};`);};
  base.customProgramCacheKey=()=>'wind'+(strength||.5);return base;}
// A patch of grass that always surrounds the target. Each clump keeps its place in the world and wraps round when it falls behind.
export function makeGrass(scene,opts){opts=opts||{};const N=opts.count||4000,geo=grassClump();
  const GC={value:new THREE.Vector3(0,0,16)};
  const mat=windMaterial(new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}),.5);
  // fade the clumps out towards the edge of the patch on the GPU, so the CPU only touches clumps that wrap round
  const prev=mat.onBeforeCompile;mat.onBeforeCompile=sh=>{prev(sh);sh.uniforms.uGC=GC;sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform vec3 uGC;').replace('#include <begin_vertex>',`#include <begin_vertex>
      #ifdef USE_INSTANCING
        float gd=length(instanceMatrix[3].xz-uGC.xy)/uGC.z;transformed*=1.-smoothstep(.72,1.,gd);
      #endif`);};
  mat.customProgramCacheKey=()=>'grass2';
  const mesh=new THREE.InstancedMesh(geo,mat,N);mesh.receiveShadow=true;mesh.castShadow=false;mesh.frustumCulled=false;mesh.userData.dynamic=true;
  const off=new Float32Array(N*2),sc=new Float32Array(N),ry=new Float32Array(N),cx=new Float32Array(N).fill(1e9),cz=new Float32Array(N),tint=new THREE.Color();
  for(let i=0;i<N;i++){off[i*2]=Math.random();off[i*2+1]=Math.random();sc[i]=.6+Math.random()*.8;ry[i]=Math.random()*6.28;
    const hs=opts.hsl||[.2,.35,.42];tint.setHSL(hs[0]+Math.random()*.06,hs[1]+Math.random()*.2,hs[2]+Math.random()*.16);mesh.setColorAt(i,tint);}
  scene.add(mesh);const m4=new THREE.Matrix4(),q=new THREE.Quaternion(),sv=new THREE.Vector3(),pv=new THREE.Vector3(),Y=new THREE.Vector3(0,1,0);
  let lx=1e9,lz=1e9,lr=0,ls=0;const keep=opts.keep||(()=>true),fn=opts.height||(()=>0);
  const api={mesh,radius:opts.radius||16,scale:opts.scale||1,
    update(px,pz){const R=api.radius,T=R*2;GC.value.set(px,pz,R);
      const full=lr!==R||ls!==api.scale;if(!full&&Math.abs(px-lx)<R*.01&&Math.abs(pz-lz)<R*.01)return;lx=px;lz=pz;lr=R;ls=api.scale;let changed=0;
      for(let i=0;i<N;i++){const wx=off[i*2]*T,wz=off[i*2+1]*T;const x=px+(((wx-px)%T)+T)%T-R,z=pz+(((wz-pz)%T)+T)%T-R;
        if(!full&&Math.abs(x-cx[i])<1e-3&&Math.abs(z-cz[i])<1e-3)continue;cx[i]=x;cz[i]=z;changed++;
        let s=sc[i]*api.scale;if(!keep(x,z))s=0;
        q.setFromAxisAngle(Y,ry[i]);sv.set(s,s*(.8+.4*sc[i]),s);pv.set(x,fn(x,z)-.02,z);m4.compose(pv,q,sv);mesh.setMatrixAt(i,m4);}
      if(changed)mesh.instanceMatrix.needsUpdate=true;}};
  return api;}

/* ================= plants, rocks and logs ================= */
function texC(w,h,draw,opts){opts=opts||{};const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');draw(g,w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;if(opts.repeat){t.wrapS=t.wrapT=THREE.RepeatWrapping;}t.userData.shared=true;return t;}
const R_=Math.random;
let _mats=null;
function mats(){if(_mats)return _mats;
  const bark=texC(256,512,(g,w,h)=>{g.fillStyle='#5b4632';g.fillRect(0,0,w,h);
    for(let i=0;i<70;i++){const x=R_()*w,wd=3+R_()*9;g.fillStyle=R_()<.5?'rgba(40,28,18,.55)':'rgba(120,98,72,.35)';g.beginPath();g.moveTo(x,0);
      for(let y=0;y<=h;y+=16)g.lineTo(x+Math.sin(y*.03+i)*4,y);for(let y=h;y>=0;y-=16)g.lineTo(x+wd+Math.sin(y*.03+i)*4,y);g.fill();}
    for(let i=0;i<500;i++){g.fillStyle=`rgba(${R_()<.5?'30,22,14':'150,130,100'},${.2+R_()*.3})`;g.fillRect(R_()*w,R_()*h,1+R_()*3,2+R_()*7);}
    for(let i=0;i<14;i++){const x=R_()*w,y=R_()*h,r=8+R_()*20;const gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,'rgba(90,120,50,.6)');gr.addColorStop(1,'rgba(90,120,50,0)');g.fillStyle=gr;g.fillRect(x-r,y-r,r*2,r*2);}},{repeat:true});
  const leafTex=(hue,count)=>texC(256,256,(g,w,h)=>{g.clearRect(0,0,w,h);
    for(let i=0;i<count;i++){const a=R_()*6.28,r=Math.sqrt(R_())*w*.4,x=w/2+Math.cos(a)*r,y=h/2+Math.sin(a)*r*.9,L=14+R_()*16,an=a+(R_()-.5)*1.4;
      const l=28+R_()*26,s=40+R_()*25;g.fillStyle=`hsl(${hue+R_()*18-9},${s}%,${l}%)`;g.save();g.translate(x,y);g.rotate(an);g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(L*.5,-L*.32,L,0);g.quadraticCurveTo(L*.5,L*.32,0,0);g.fill();
      g.strokeStyle=`hsla(${hue},40%,${l+18}%,.5)`;g.lineWidth=1;g.beginPath();g.moveTo(1,0);g.lineTo(L*.9,0);g.stroke();g.restore();}});
  const fernT=texC(128,512,(g,w,h)=>{g.clearRect(0,0,w,h);g.strokeStyle='#4a6a28';g.lineWidth=3;g.beginPath();g.moveTo(w/2,h);g.lineTo(w/2,6);g.stroke();
    for(let y=h-10;y>10;y-=9){const k=1-Math.abs((y/h)-.45)*1.3,L=Math.max(6,w*.46*k);for(const sd of[-1,1]){g.fillStyle=`hsl(${95+R_()*16},${45+R_()*15}%,${26+R_()*16}%)`;g.save();g.translate(w/2,y);g.rotate(sd*(1.25-.3*(1-y/h)));
      g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(L*.5,-5,L,0);g.quadraticCurveTo(L*.5,5,0,0);g.fill();g.restore();}}});
  const rockT=texC(512,512,(g,w,h)=>{g.fillStyle='#8a857a';g.fillRect(0,0,w,h);
    for(let i=0;i<9000;i++){const v=110+R_()*80|0;g.fillStyle=`rgba(${v},${v-4},${v-12},.35)`;g.fillRect(R_()*w,R_()*h,1+R_()*3,1+R_()*3);}
    for(let i=0;i<60;i++){const x=R_()*w,y=R_()*h;g.strokeStyle='rgba(50,45,40,.35)';g.lineWidth=1+R_()*1.5;g.beginPath();g.moveTo(x,y);for(let k=0;k<5;k++)g.lineTo(x+(R_()-.5)*60,y+(R_()-.5)*60);g.stroke();}
    for(let i=0;i<120;i++){g.fillStyle=R_()<.5?'rgba(200,200,150,.35)':'rgba(120,140,80,.35)';g.beginPath();g.arc(R_()*w,R_()*h,2+R_()*6,0,7);g.fill();}},{repeat:true});
  const flower=texC(64,64,(g,w,h)=>{g.clearRect(0,0,w,h);for(let i=0;i<6;i++){g.save();g.translate(32,32);g.rotate(i/6*6.28);g.fillStyle='#fff';g.beginPath();g.ellipse(0,-14,7,13,0,0,7);g.fill();g.restore();}g.fillStyle='#f2c230';g.beginPath();g.arc(32,32,7,0,7);g.fill();});
  const cardWind=(m,amp)=>{m.onBeforeCompile=sh=>{sh.uniforms.uTime=ENV.time;sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform float uTime;').replace('#include <begin_vertex>',`#include <begin_vertex>
      vec3 wq=(modelMatrix*vec4(transformed,1.)).xyz;float sw=sin(uTime*1.3+wq.x*.3+wq.z*.2)*.6+sin(uTime*2.3+wq.x*.9+wq.y*.4)*.3;transformed+=vec3(sw,sw*.3,sw*.6)*${amp.toFixed(3)}*uv.y;`);};m.customProgramCacheKey=()=>'cw'+amp;return m;};
  _mats={
    bark:new THREE.MeshStandardMaterial({map:bark,roughness:.95,color:0xd8d0c4}),
    leaf:[0,1,2].map(i=>cardWind(new THREE.MeshStandardMaterial({map:leafTex([102,90,78][i],260),alphaTest:.45,side:THREE.DoubleSide,roughness:.75,color:0xffffff}),.09)),
    autumn:cardWind(new THREE.MeshStandardMaterial({map:leafTex(34,260),alphaTest:.45,side:THREE.DoubleSide,roughness:.75}),.09),
    bush:cardWind(new THREE.MeshStandardMaterial({map:leafTex(96,300),alphaTest:.45,side:THREE.DoubleSide,roughness:.8}),.05),
    fern:cardWind(new THREE.MeshStandardMaterial({map:fernT,alphaTest:.4,side:THREE.DoubleSide,roughness:.75}),.12),
    rock:new THREE.MeshStandardMaterial({map:rockT,roughness:.92,vertexColors:true}),
    flower:cardWind(new THREE.MeshStandardMaterial({map:flower,alphaTest:.5,side:THREE.DoubleSide,roughness:.6,vertexColors:true}),.06),
    stem:new THREE.MeshStandardMaterial({color:0x4a7a2a,roughness:.8}),
    wood:new THREE.MeshStandardMaterial({color:0xb89a6a,roughness:.9})};
  for(const k in _mats){const v=_mats[k];(Array.isArray(v)?v:[v]).forEach(m=>{m.userData.shared=true;});}
  return _mats;}

// a bent, tapering tube along points
function trunkGeo(pts,r0,r1,radial,flare){const g=new THREE.BufferGeometry(),pos=[],uv=[],idx=[],N=pts.length,up=new THREE.Vector3(0,1,0),t=new THREE.Vector3(),a=new THREE.Vector3(),b=new THREE.Vector3();
  let len=0;const L=[0];for(let i=1;i<N;i++){len+=pts[i].distanceTo(pts[i-1]);L.push(len);}
  for(let i=0;i<N;i++){const k=i/(N-1);t.copy(pts[Math.min(N-1,i+1)]).sub(pts[Math.max(0,i-1)]).normalize();a.copy(Math.abs(t.y)>.9?new THREE.Vector3(1,0,0):up).cross(t).normalize();b.copy(t).cross(a).normalize();
    let r=r0+(r1-r0)*Math.pow(k,.8);for(let j=0;j<=radial;j++){const an=j/radial*Math.PI*2;let rr=r;if(flare&&k<.18)rr*=1+(1-k/.18)*(.6+.4*Math.sin(an*5))*flare;rr*=1+.06*Math.sin(an*3+i);
      pos.push(pts[i].x+(a.x*Math.cos(an)+b.x*Math.sin(an))*rr,pts[i].y+(a.y*Math.cos(an)+b.y*Math.sin(an))*rr,pts[i].z+(a.z*Math.cos(an)+b.z*Math.sin(an))*rr);uv.push(j/radial*Math.max(1,Math.round(r0*8)),L[i]/Math.max(.5,r0*6));}}
  for(let i=0;i<N-1;i++)for(let j=0;j<radial;j++){const p=i*(radial+1)+j,q=p+radial+1;idx.push(p,q,p+1,p+1,q,q+1);}
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g;}
// leaf cards around a centre, normals pointing out from the centre so the whole clump is lit like one soft ball
function cardsGeo(centres,cardSize,perClump,spread){const pos=[],nor=[],uv=[],idx=[],v=new THREE.Vector3(),n=new THREE.Vector3(),ax=new THREE.Vector3(),ay=new THREE.Vector3();
  for(const c of centres){const cs=c.s||1;for(let i=0;i<perClump;i++){n.set(R_()*2-1,R_()*1.6-.5,R_()*2-1).normalize();const p=new THREE.Vector3().copy(c.p).addScaledVector(n,spread*cs*(.45+R_()*.55));
      ax.set(R_()-.5,R_()-.5,R_()-.5).normalize();ay.copy(n).cross(ax).normalize();ax.copy(ay).cross(n).normalize();const sz=cardSize*cs*(.75+R_()*.5);const base=pos.length/3;
      for(const [u,w] of [[0,0],[1,0],[1,1],[0,1]]){v.copy(p).addScaledVector(ax,(u-.5)*sz).addScaledVector(ay,(w-.5)*sz);pos.push(v.x,v.y,v.z);const nn=v.clone().sub(c.p).normalize().lerp(new THREE.Vector3(0,1,0),.25).normalize();nor.push(nn.x,nn.y,nn.z);uv.push(u,w);}
      idx.push(base,base+1,base+2,base,base+2,base+3);}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);return g;}

function buildTree(h,opts){opts=opts||{};const M=mats(),w=new THREE.Group(),lean=new THREE.Vector3((R_()-.5)*.12,1,(R_()-.5)*.12);
  const pts=[];const N=8;for(let i=0;i<=N;i++){const k=i/N;pts.push(new THREE.Vector3(lean.x*k*h+Math.sin(k*3+h)*h*.015,k*h*.72,lean.z*k*h+Math.cos(k*2.5+h)*h*.015));}
  const r0=h*.055;const trunk=new THREE.Mesh(trunkGeo(pts,r0,r0*.35,10,1.2),M.bark);w.add(trunk);
  // roots
  for(let i=0;i<5;i++){const a=i/5*6.28+R_()*.5,L=h*(.08+R_()*.05);const rp=[new THREE.Vector3(0,h*.05,0),new THREE.Vector3(Math.cos(a)*L*.5,h*.02,Math.sin(a)*L*.5),new THREE.Vector3(Math.cos(a)*L,-h*.01,Math.sin(a)*L)];w.add(new THREE.Mesh(trunkGeo(rp,r0*.45,r0*.12,6),M.bark));}
  const top=pts[N],clumps=[{p:top.clone().add(new THREE.Vector3(0,h*.1,0)),s:1.15}];
  const nb=4+Math.floor(R_()*3);for(let i=0;i<nb;i++){const k=.45+R_()*.45,base=pts[Math.round(k*N)],a=i/nb*6.28+R_()*.6,L=h*(.18+R_()*.12)*(1.1-k*.4);
    const end=base.clone().add(new THREE.Vector3(Math.cos(a)*L,L*(.35+R_()*.4),Math.sin(a)*L));const mid=base.clone().lerp(end,.5).add(new THREE.Vector3(0,L*.08,0));
    w.add(new THREE.Mesh(trunkGeo([base,mid,end],r0*.32*(1.1-k*.5),r0*.1,6),M.bark));clumps.push({p:end.clone().add(new THREE.Vector3(0,h*.04,0)),s:.75+R_()*.3});}
  // a few extra clumps filling the crown
  for(let i=0;i<3;i++){const a=R_()*6.28;clumps.push({p:top.clone().add(new THREE.Vector3(Math.cos(a)*h*.14,h*(-.02+R_()*.1),Math.sin(a)*h*.14)),s:.85});}
  const lm=opts.autumn?M.autumn:M.leaf[Math.floor(R_()*3)];
  const leaves=new THREE.Mesh(cardsGeo(clumps,h*.2,opts.lowPoly?9:14,h*.16),lm);w.add(leaves);
  w.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});return w;}

function rockGeo(seed){const g=new THREE.IcosahedronGeometry(1,3),p=g.attributes.position,col=[],n=new THREE.Vector3(),ox=seed*13.1,oz=seed*7.7;
  for(let i=0;i<p.count;i++){n.set(p.getX(i),p.getY(i),p.getZ(i)).normalize();let f=1+fbm2(n.x*1.6+ox,n.z*1.6+n.y*1.3+oz,4)*.38;
    // flat-ish faces and a flat bottom
    f*=1-.12*Math.abs(Math.sin(n.y*5+seed));let y=n.y*f*.68;if(y<-.25)y=-.25+(y+.25)*.25;p.setXYZ(i,n.x*f,y,n.z*f);}
  g.computeVertexNormals();const nr=g.attributes.normal;
  for(let i=0;i<p.count;i++){const up=nr.getY(i),m=Math.max(0,Math.min(1,(up-.45)*2.2+fbm2(p.getX(i)*2+ox,p.getZ(i)*2,2)*.6));const d=.85+fbm2(p.getX(i)*3+oz,p.getY(i)*3,2)*.25;
    col.push(d*(1-m)+.55*m,d*(1-m)+.75*m,d*(1-m)+.38*m);}
  g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  const uv=g.attributes.uv;for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i)*.7+p.getZ(i)*.3,p.getY(i)*.8);return g;}
const _rockGeos=[];
export function niceRock(s){if(NAT)return natRock(s);const M=mats();if(_rockGeos.length<6)_rockGeos.push(rockGeo(_rockGeos.length+1));const g=_rockGeos[Math.floor(R_()*_rockGeos.length)];
  const m=new THREE.Mesh(g,M.rock);m.scale.set(s*(.9+R_()*.3),s,s*(.9+R_()*.3));m.rotation.y=R_()*6.28;m.castShadow=m.receiveShadow=true;return m;}

function buildFern(s){const M=mats(),w=new THREE.Group(),nf=10+Math.floor(R_()*5);
  for(let i=0;i<nf;i++){const L=.9+R_()*.5,W=.3,g=new THREE.PlaneGeometry(W,L,1,6);g.translate(0,L/2,0);const p=g.attributes.position;
    for(let k=0;k<p.count;k++){const y=p.getY(k),t=y/L;p.setXYZ(k,p.getX(k)*(1-t*.2),y*(1-t*.35),-t*t*L*.55);}g.computeVertexNormals();
    const n=g.attributes.normal;for(let k=0;k<n.count;k++)n.setXYZ(k,n.getX(k)*.4,1,n.getZ(k)*.4);
    const m=new THREE.Mesh(g,M.fern);m.rotation.y=i/nf*6.28+R_()*.3;m.rotation.x=-.25-R_()*.35;m.castShadow=true;w.add(m);}
  w.scale.setScalar(s||1);return w;}

function buildBush(s){const M=mats(),w=new THREE.Group();const cl=[];const n=3+Math.floor(R_()*3);for(let i=0;i<n;i++){const a=R_()*6.28,r=R_()*.5;cl.push({p:new THREE.Vector3(Math.cos(a)*r,.45+R_()*.3,Math.sin(a)*r),s:.8+R_()*.4});}
  const m=new THREE.Mesh(cardsGeo(cl,.75,12,.55),M.bush);m.castShadow=true;m.receiveShadow=true;w.add(m);w.scale.setScalar(s||1);return w;}

const FLOWER_COLS=[0xffffff,0xffd84a,0xff7aa8,0xb08cff,0xff8a4a];
function buildFlowers(s,ci){const M=mats(),w=new THREE.Group(),col=new THREE.Color(FLOWER_COLS[ci]);const n=5+Math.floor(R_()*6);
  const pos=[],uv=[],cc=[],idx=[],sp=[],v=new THREE.Vector3();
  for(let i=0;i<n;i++){const a=R_()*6.28,r=R_()*.5,x=Math.cos(a)*r,z=Math.sin(a)*r,h=.25+R_()*.25,sz=.13+R_()*.06;
    sp.push(new THREE.Vector3(x,0,z),new THREE.Vector3(x,h,z));
    for(const rot of[0,1.57]){const base=pos.length/3;for(const [u,ww] of [[0,0],[1,0],[1,1],[0,1]]){const dx=(u-.5)*sz,dz=(ww-.5)*sz;pos.push(x+dx*Math.cos(rot)*.9,h+.01+(rot?dz*.15:0),z+dz*(rot?1:.9)+dx*Math.sin(rot)*.2);uv.push(u,ww);cc.push(col.r,col.g,col.b);}idx.push(base,base+1,base+2,base,base+2,base+3);}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(cc,3));g.setIndex(idx);g.computeVertexNormals();
  const nn=g.attributes.normal;for(let k=0;k<nn.count;k++)nn.setXYZ(k,0,1,0);
  w.add(new THREE.Mesh(g,M.flower));
  const sg=new THREE.BufferGeometry().setFromPoints(sp);w.add(new THREE.LineSegments(sg,new THREE.LineBasicMaterial({color:0x4a7a2a})));
  w.scale.setScalar(s||1);return w;}

export function niceLog(len){if(NAT)return natLog(len);const M=mats(),w=new THREE.Group();const r=.34;const pts=[];for(let i=0;i<=6;i++){const k=i/6;pts.push(new THREE.Vector3(-len/2+k*len,0,Math.sin(k*3)*.08));}
  const body=new THREE.Mesh(trunkGeo(pts,r,r*.9,12),M.bark);body.castShadow=body.receiveShadow=true;w.add(body);
  for(const sd of[-1,1]){const cap=new THREE.Mesh(new THREE.CircleGeometry(sd<0?r:r*.9,14),M.wood);cap.position.set(sd*len/2,0,sd>0?Math.sin(3)*.08:0);cap.rotation.y=sd*Math.PI/2;w.add(cap);}
  const moss=bush(.45);moss.scale.set(len*.35,.28,.55);moss.position.y=r*.55;w.add(moss);
  return w;}

/* ================= life: butterflies, birds, floating seeds, fireflies, dust ================= */
function dotTex(){if(dotTex.t)return dotTex.t;const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');const gr=g.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.35,'rgba(255,255,255,.6)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,64,64);dotTex.t=new THREE.CanvasTexture(c);dotTex.t.userData.shared=true;return dotTex.t;}
function flapper(N,wingGeo,mat,speed){mat.onBeforeCompile=sh=>{sh.uniforms.uTime=ENV.time;sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform float uTime;').replace('#include <begin_vertex>',`#include <begin_vertex>
    float ph=0.;
    #ifdef USE_INSTANCING
      ph=instanceMatrix[3].x*1.7+instanceMatrix[3].z*2.3;
    #endif
    float fa=sin(uTime*${speed.toFixed(1)}+ph)*1.1;float sd=sign(position.z);float ax=abs(position.z);transformed.y+=sin(fa)*ax;transformed.z=sd*cos(fa)*ax;`);};
  mat.customProgramCacheKey=()=>'flap'+speed;const m=new THREE.InstancedMesh(wingGeo,mat,N);m.frustumCulled=false;m.userData.dynamic=true;return m;}
export function makeLife(scene,opts){opts=opts||{};const fn=opts.height||(()=>0),list=[];const m4=new THREE.Matrix4(),q=new THREE.Quaternion(),sv=new THREE.Vector3(),pv=new THREE.Vector3(),Y=new THREE.Vector3(0,1,0);
  const api={update(){} ,center:new THREE.Vector3(),scale:1};
  // butterflies
  const NB=opts.butterflies||0;let bm=null;const bs=[];
  if(NB){const wing=new THREE.BufferGeometry();const P=[0,0,0, .08,0,.02, .05,0,.16, -.06,0,.13, 0,0,0, .08,0,-.02, .05,0,-.16, -.06,0,-.13];wing.setAttribute('position',new THREE.Float32BufferAttribute(P,3));wing.setIndex([0,1,2,0,2,3,4,6,5,4,7,6]);wing.computeVertexNormals();
    const cols=[0xffd23a,0xff7a3a,0x9ad0ff,0xffffff,0xff8ad0];bm=flapper(NB,wing,new THREE.MeshLambertMaterial({side:THREE.DoubleSide,emissive:0x222222}),18);
    for(let i=0;i<NB;i++){bm.setColorAt(i,new THREE.Color(cols[i%cols.length]));bs.push({p:new THREE.Vector3(),v:new THREE.Vector3(),t:R_()*10,set:false});}scene.add(bm);}
  // birds high in the sky
  const NBi=opts.birds||0;let birdM=null;const birds=[];
  if(NBi){const g=new THREE.BufferGeometry();const P=[.5,0,0, -.3,0,.12, -.3,0,-.12, 0,0,0, -.15,0,1.1, -.35,0,.2, 0,0,0, -.35,0,-.2, -.15,0,-1.1];g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex([0,1,2,3,4,5,6,7,8]);g.computeVertexNormals();
    birdM=flapper(NBi,g,new THREE.MeshBasicMaterial({color:0x2a2a30,side:THREE.DoubleSide}),7);for(let i=0;i<NBi;i++)birds.push({a:R_()*6.28,r:30+R_()*40,h:30+R_()*20,s:.12+R_()*.08,off:new THREE.Vector3((R_()-.5)*8,(R_()-.5)*3,(R_()-.5)*8)});scene.add(birdM);}
  // floating seeds / pollen in the sun, or fireflies at dusk
  const NM=opts.motes||0;let motes=null;
  if(NM){const g=new THREE.BufferGeometry(),P=new Float32Array(NM*3),S=new Float32Array(NM);for(let i=0;i<NM;i++){P[i*3]=R_();P[i*3+1]=R_();P[i*3+2]=R_();S[i]=R_()*6.28;}g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('seed',new THREE.BufferAttribute(S,1));
    const ff=!!opts.fireflies;const mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{uTime:ENV.time,uC:{value:new THREE.Vector3()},uR:{value:12},uMap:{value:dotTex()},uCol:{value:new THREE.Color(ff?0xd8ff6a:0xfff4d0)},uSz:{value:ff?9:5},uFF:{value:ff?1:0}},
      vertexShader:`uniform float uTime,uR,uSz,uFF;uniform vec3 uC;attribute float seed;varying float vA;
        void main(){vec3 b=position*uR*2.;vec3 p=uC+mod(b-uC+uR,uR*2.)-uR;p.y=uC.y-uR*.15+position.y*uR*.5;
          p+=vec3(sin(uTime*.4+seed*3.)*1.2,sin(uTime*.7+seed)*.6,cos(uTime*.35+seed*2.)*1.2);
          vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=uSz*(30./-mv.z)*(.6+.4*sin(seed*7.));
          float d=length(p.xz-uC.xz)/uR;vA=(1.-smoothstep(.6,1.,d))*(uFF>.5?.35+.65*max(0.,sin(uTime*2.+seed*9.)):.55);}`,
      fragmentShader:`uniform sampler2D uMap;uniform vec3 uCol;varying float vA;void main(){vec4 t=texture2D(uMap,gl_PointCoord);gl_FragColor=vec4(uCol,t.a*vA);}`});
    motes=new THREE.Points(g,mat);motes.frustumCulled=false;motes.userData.dynamic=true;scene.add(motes);}
  let lastT=null;
  api.update=(t,center,scale)=>{const dt=lastT==null?0:Math.min(.1,t-lastT);lastT=t;scale=scale||1;
    if(bm){const R=14*Math.sqrt(scale);for(let i=0;i<NB;i++){const b=bs[i];
        if(!b.set||b.p.distanceTo(center)>R*1.4){const a=R_()*6.28,d=R*(.3+R_()*.7);b.p.set(center.x+Math.cos(a)*d,0,center.z+Math.sin(a)*d);b.set=true;b.base=.4+R_()*1.2;}
        b.t+=dt;b.v.set(Math.cos(b.t*.6+i)*1.2,0,Math.sin(b.t*.45+i*2)*1.2);b.p.addScaledVector(b.v,dt);const gy=fn(b.p.x,b.p.z);b.p.y=gy+(b.base+Math.sin(b.t*2.2+i)*.25)*Math.max(1,scale*.5);
        q.setFromAxisAngle(Y,Math.atan2(-b.v.z,b.v.x));const s=Math.max(1,scale*.4);sv.set(s,s,s);m4.compose(b.p,q,sv);bm.setMatrixAt(i,m4);}
      bm.instanceMatrix.needsUpdate=true;}
    if(birdM){for(let i=0;i<NBi;i++){const b=birds[i];b.a+=dt*b.s;const cx=center.x,cz=center.z;pv.set(cx+Math.cos(b.a)*b.r,fn(cx,cz)+b.h*Math.max(1,scale*.3),cz+Math.sin(b.a)*b.r).add(b.off);
        q.setFromAxisAngle(Y,-b.a-Math.PI/2+Math.PI);const s=1.2*Math.max(1,scale*.3);sv.set(s,s,s);m4.compose(pv,q,sv);birdM.setMatrixAt(i,m4);}birdM.instanceMatrix.needsUpdate=true;}
    if(motes){motes.material.uniforms.uC.value.set(center.x,fn(center.x,center.z)+3*Math.max(1,scale*.5),center.z);motes.material.uniforms.uR.value=14*Math.max(1,Math.sqrt(scale)*1.3);}};
  return api;}
// little puffs of dust kicked up by running feet
export function dustPuff(scene,pos,size,color){const n=6,g=new THREE.BufferGeometry(),P=new Float32Array(n*3),V=[];for(let i=0;i<n;i++){P[i*3]=pos.x;P[i*3+1]=pos.y+.05;P[i*3+2]=pos.z;V.push(new THREE.Vector3((R_()-.5),R_()*.6+.2,(R_()-.5)).multiplyScalar(size*1.2));}
  g.setAttribute('position',new THREE.BufferAttribute(P,3));const m=new THREE.PointsMaterial({map:dotTex(),color:color||0xc9b48a,size:size*.9,transparent:true,opacity:.5,depthWrite:false});const pts=new THREE.Points(g,m);pts.userData.dynamic=true;scene.add(pts);
  let age=0;pts.userData.tick=dt=>{age+=dt;const a=g.attributes.position;for(let i=0;i<n;i++){V[i].multiplyScalar(Math.pow(.15,dt));a.setXYZ(i,a.getX(i)+V[i].x*dt,a.getY(i)+V[i].y*dt,a.getZ(i)+V[i].z*dt);}a.needsUpdate=true;m.opacity=.5*(1-age/.7);m.size=size*(.9+age*1.5);if(age>.7){scene.remove(pts);g.dispose();m.dispose();return true;}return false;};
  return pts;}

/* Templates: each plant is built a handful of times and then copied and scaled.
   Copies share their geometry, which makes building the world many times faster. */
const _tpl={};
function fromTpl(key,n,make,scale){const list=_tpl[key]||(_tpl[key]=[]);let t;if(list.length<n){t=make();list.push(t);}else t=list[Math.floor(R_()*list.length)];
  const c=t.clone(true);c.scale.multiplyScalar(scale);return c;}
const TREE_SIZES=[2.5,7,16,40,85];
export function niceTree(h,opts){opts=opts||{};if(NAT)return natTree(h);let b=TREE_SIZES[0];for(const v of TREE_SIZES)if(Math.abs(Math.log(v/h))<Math.abs(Math.log(b/h)))b=v;
  return fromTpl('tree'+b+(opts.autumn?'a':''),4,()=>buildTree(b,opts),h/b);}
export function niceFern(s){if(NAT)return natFern(s);return fromTpl('fern',5,()=>buildFern(1),s||1);}
export function bush(s){if(NAT)return natBush(s);return fromTpl('bush',5,()=>buildBush(1),s||1);}
export function flowers(s){if(NAT)return natFlowers(s);const ci=Math.floor(R_()*FLOWER_COLS.length);return fromTpl('fl'+ci,2,()=>buildFlowers(1,ci),s||1);}

/* ================= cartoon nature pack (models made for the game) ================= */
const NAT_FILES=['round_oak','tall_pine','twisted_old_tree','blossom_tree','red_spotted','tall_brown','glowing_blue_cluster','boulder','flat_slab','pointy_rock','mossy_rock','pebbles_1','pebbles_2','hollow_log','mossy_log','tree_stump','fern','round_bush','berry_bush','flowers_red','flowers_yellow','flowers_purple','tall_reeds','grass_tuft'];
const NAT_WIND={Leaves:.05,Grass:.03,Petals:.03};
let NAT=null,NATM=null;export const NATEX={};
/* world looks: which plants grow and what colour things are (until each world gets its own pack) */
const FLAVORS={
  forest:{},
  safari:{key:'safari',trees:[['safari/acacia',45],['safari/windswept_acacia',30],['safari/baobab',25]],mush:[['safari/termite_mound',40],['safari/red_outcrop',20],['safari/dry_bush',25],['safari/watering_hole_reeds',15]],
    fern:[['safari/short_grass',35],['safari/tall_grass',35],['safari/wild_aloe',20],['safari/dead_log',10]],flowers:['safari/sun_daisies','safari/coral_flowers'],bush:['safari/dry_bush','safari/tall_grass','safari/wild_aloe'],
    rocks:[['safari/red_boulder',50],['safari/red_outcrop',30],['safari/red_slab',20]],log:'safari/dead_log',hsl:[.1,.55,.5],grassN:1.1},
  amazon:{key:'amazon',trees:[['amazon/giant_jungle_tree',45],['amazon/jungle_palm',35],['amazon/banana_plant',20]],mush:[['amazon/huge_leaves',35],['amazon/banana_plant',25],['amazon/scarlet_bromeliad',20],['amazon/purple_orchid',20]],
    fern:[['amazon/rainforest_fern',40],['amazon/jungle_rosette',25],['amazon/river_grass',25],['amazon/flowering_lily_pad',5],['amazon/giant_lily_pad',5]],flowers:['amazon/scarlet_bromeliad','amazon/purple_orchid'],bush:['amazon/huge_leaves','amazon/banana_plant','amazon/rainforest_fern'],
    rocks:[['amazon/mossy_rock',65],['amazon/mossy_slab',35]],log:'amazon/fallen_mossy_log',hsl:[.27,.6,.3],grassN:1.3},
  desert:{key:'desert',trees:[['desert/saguaro',38],['desert/sandstone_spire',18],['desert/sandstone_stack',14],['desert/oasis_palm',14],['desert/sandstone_arch',8],['desert/wind_arch',8]],
    mush:[['desert/round_cactus',30],['desert/prickly_pear',30],['desert/agave',25],['desert/skull_rock',15]],fern:[['desert/dry_shrub',40],['desert/tumbleweed',25],['desert/agave',20],['desert/round_cactus',15]],flowers:['desert/round_cactus','desert/agave'],
    bush:['desert/dry_shrub','desert/tumbleweed','desert/prickly_pear'],rocks:[['desert/desert_boulders',45],['desert/low_dune',20],['desert/crescent_dune',15],['desert/skull_rock',20]],hsl:[.1,.4,.55],grassN:.1},
  ice:{key:'ice',trees:[['ice/snowy_pine',55],['ice/frozen_tree',35],['ice/glowing_ice_crystal',10]],mush:[['ice/glowing_crystal_cluster',35],['ice/glowing_frost_shards',30],['ice/icicle_cluster',20],['ice/snowman',15]],
    fern:[['ice/glowing_frost_shards',30],['ice/ice_chunk',25],['ice/snow_slab',25],['ice/ice_floes',20]],flowers:['ice/glowing_frost_shards'],bush:['ice/snow_mound','ice/snow_slab','ice/glowing_frost_shards'],
    rocks:[['ice/snow_boulder',40],['ice/snow_rock_pile',25],['ice/ice_chunk',20],['ice/snow_drift',8],['ice/snow_mound',7]],hsl:[.6,.2,.85],grassN:.12}};
let FLAV=FLAVORS.forest;
function packOk(F){return !F.key||(NAT&&NAT[F.trees[0][0]]);}
export function setFlavor(k){FLAV=FLAVORS[k]||FLAVORS.forest;if(!packOk(FLAV))FLAV=FLAVORS.forest;if(NATM)for(const n in NATM){const m=NATM[n],b=m.userData.base;if(!b)continue;const t=FLAV.tint&&FLAV.tint[m.name];m.color.copy(b);if(t)m.color.multiply(new THREE.Color(t));}return FLAV;}
export function flavor(){return FLAV;}
let SNOW=null;export function snowTexture(){if(SNOW)return SNOW;const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');g.fillStyle='#f4f8fc';g.fillRect(0,0,256,256);
  for(let i=0;i<2600;i++){const x=Math.random()*256,y=Math.random()*256,r=1+Math.random()*7,v=225+Math.random()*30|0;g.fillStyle=`rgba(${v-12},${v-4},${v+20>255?255:v+20},${.15+Math.random()*.3})`;g.beginPath();g.arc(x,y,r,0,7);g.fill();}
  SNOW=new THREE.CanvasTexture(c);SNOW.wrapS=SNOW.wrapT=THREE.RepeatWrapping;SNOW.colorSpace=THREE.SRGBColorSpace;return SNOW;}
function natWind(m,amp){m.onBeforeCompile=sh=>{sh.uniforms.uTime=ENV.time;sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform float uTime;').replace('#include <begin_vertex>',`#include <begin_vertex>
    vec3 wq=(modelMatrix*vec4(transformed,1.)).xyz;float sw=sin(uTime*1.3+wq.x*.25+wq.z*.18)*.65+sin(uTime*2.4+wq.x*.8+wq.z*.5)*.35;transformed+=vec3(sw,0.,sw*.6)*${amp.toFixed(3)};`);};m.customProgramCacheKey=()=>'nw'+amp;return m;}
function texLoad(u,srgb){return new Promise(res=>new THREE.TextureLoader().load(new URL(u,import.meta.url).href,t=>{if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;res(t);},undefined,()=>res(null)));}
export const natureReady=(async()=>{try{
  const L=new GLTFLoader(),out={},mats={};let pal=null;
  const [gr,dt,sk]=await Promise.all([texLoad('textures/forest_grass.webp',true),texLoad('textures/dirt_path.webp',true),texLoad('textures/sky.webp',true),
    ...NAT_FILES.map(n=>L.loadAsync(new URL('models/nature/'+n+'.glb',import.meta.url).href).then(gl=>{out[n]=gl.scene;}))]);
  if(gr){gr.wrapS=gr.wrapT=THREE.RepeatWrapping;NATEX.grass=gr;}if(dt){dt.wrapS=dt.wrapT=THREE.RepeatWrapping;NATEX.dirt=dt;}
  if(sk){sk.wrapS=THREE.RepeatWrapping;sk.wrapT=THREE.ClampToEdgeWrapping;NATEX.sky=sk;
    for(const k of ['day','forest']){SKIES[k].fog=0xd2dbd2;SKIES[k].hor=0xd5d9d5;}}
  for(const n of NAT_FILES){const root=out[n];root.traverse(o=>{if(!o.isMesh)return;const src=o.material;if(!pal&&src.map)pal=src.map;
      const glow=src.emissive&&src.emissive.getHex()>0;const key=src.name+(glow?'_glow':'');
      if(!mats[key]){const m=new THREE.MeshStandardMaterial({name:src.name,map:pal||src.map,roughness:.85,metalness:0,side:src.side});if(glow){m.emissive=src.emissive.clone();m.emissiveIntensity=2.2;}
        if(NAT_WIND[src.name])natWind(m,NAT_WIND[src.name]);mats[key]=m;}
      if(src!==mats[key]&&src.map&&src.map!==pal)src.map.dispose();o.material=mats[key];o.castShadow=true;o.receiveShadow=true;});
    root.userData.size=new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());}
  for(const k in mats)mats[k].userData.base=mats[k].color.clone();NATM=mats;NAT=out;return true;}catch(e){console.warn('nature pack',e);return false;}})();
export function natureOn(){return !!NAT;}
const WORLD_FILES={
  safari:['acacia','baobab','windswept_acacia','short_grass','tall_grass','termite_mound','dry_bush','red_boulder','red_outcrop','red_slab','dead_log','watering_hole_reeds','sun_daisies','coral_flowers','wild_aloe'],
  amazon:['giant_jungle_tree','jungle_palm','banana_plant','huge_leaves','jungle_rosette','hanging_vines','rainforest_fern','mossy_rock','mossy_slab','giant_lily_pad','flowering_lily_pad','scarlet_bromeliad','purple_orchid','fallen_mossy_log','river_grass'],
  desert:['saguaro','round_cactus','prickly_pear','sandstone_spire','sandstone_stack','desert_boulders','sandstone_arch','wind_arch','low_dune','crescent_dune','dry_shrub','skull_rock','oasis_palm','tumbleweed','agave'],
  ice:['snowy_pine','frozen_tree','glowing_ice_crystal','glowing_crystal_cluster','glowing_frost_shards','snow_boulder','snow_slab','snow_rock_pile','ice_chunk','ice_floes','snow_mound','snow_drift','frozen_pond_tile','icicle_cluster','snowman']};
const _wp={};
export function worldPack(k){if(!WORLD_FILES[k])return natureReady;return _wp[k]||(_wp[k]=(async()=>{if(!(await natureReady))return false;try{const L=new GLTFLoader(),pal=NATM.Leaves?NATM.Leaves.map:Object.values(NATM)[0].map;
  const [gr,sk]=await Promise.all([texLoad('textures/'+k+'_ground.webp',true),texLoad('textures/'+k+'_sky.webp',true),
    ...WORLD_FILES[k].map(n=>L.loadAsync(new URL('models/world/'+k+'/'+n+'.glb',import.meta.url).href).then(gl=>{
      const root=gl.scene;root.traverse(o=>{if(!o.isMesh)return;const src=o.material;const glow=src.emissive&&src.emissive.getHex()>0;const key=src.name+(glow?'_glow'+src.emissive.getHexString():'');
        if(!NATM[key]){const m=new THREE.MeshStandardMaterial({name:src.name,map:pal,roughness:.85,metalness:0,side:src.side});if(glow){m.emissive=src.emissive.clone();m.emissiveIntensity=2.2;}if(NAT_WIND[src.name])natWind(m,NAT_WIND[src.name]);m.userData.base=m.color.clone();NATM[key]=m;}
        if(src.map&&src.map!==pal)src.map.dispose();o.material=NATM[key];o.castShadow=true;o.receiveShadow=true;});
      root.userData.size=new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());NAT[k+'/'+n]=root;}))]);
  if(gr){gr.wrapS=gr.wrapT=THREE.RepeatWrapping;NATEX[k+'_ground']=gr;}if(sk){sk.wrapS=THREE.RepeatWrapping;sk.wrapT=THREE.ClampToEdgeWrapping;NATEX[k+'_sky']=sk;}
  return true;}catch(e){console.warn('world pack',k,e);return false;}})());}
function wpick(list){let r=R_()*list.reduce((a,x)=>a+x[1],0);for(const [k,w] of list){if((r-=w)<=0)return k;}return list[0][0];}
function nat(name,sx,sy,sz){const t=NAT[name],c=t.clone(true);c.scale.set(sx,sy==null?sx:sy,sz==null?sx:sz);c.rotation.y=R_()*6.283;return c;}
export function natSize(name){return NAT&&NAT[name]?NAT[name].userData.size:null;}
const TREES=[['round_oak',35],['tall_pine',25],['twisted_old_tree',20],['blossom_tree',20]];
function natTree(h){const n=wpick(FLAV.trees||TREES);if(n==='rock')return natRock(h*.18);return nat(n,h/NAT[n].userData.size.y*(.9+R_()*.2));}
function natRock(s){const n=wpick(FLAV.rocks||[['boulder',42],['mossy_rock',33],['pointy_rock',10],['flat_slab',15]]);const S=NAT[n].userData.size;const wide=/dune|drift|pile/.test(n);const k=s*2/Math.max(S.x,S.z)*(n==='pointy_rock'?.7:n==='flat_slab'?.95:wide?1.5:1.05);const m=nat(n,k*(.9+R_()*.2),k,k*(.9+R_()*.2));
  // callers lift rocks by s*.2 (old round rocks); these sit on their base, so sink them into the ground instead
  m.position.y=-(s*.2+S.y*k*.14);const g=new THREE.Group();g.add(m);g.userData.foot=Math.max(S.x,S.z)*k*.5;return g;}
function natLog(len){if(FLAV.key&&!FLAV.log)return natRock(len*.35);const n=FLAV.log||(R_()<.5?'hollow_log':'mossy_log'),S=NAT[n].userData.size;const c=nat(n,len/S.x,.72/S.y,.72/S.z);c.rotation.y=R_()<.5?0:Math.PI;c.position.y=-.38;const g=new THREE.Group();g.add(c);g.userData.foot=.36;return g;}
export function niceMushroom(s){const n=wpick(FLAV.mush||[['red_spotted',45],['tall_brown',30],['glowing_blue_cluster',25]]);if(n==='rock')return natRock((s||1)*.55);return nat(n,(s||1)*1.45/NAT[n].userData.size.y*(.9+R_()*.2));}
function natFern(s){if(FLAV.key){const n=wpick(FLAV.fern),S=NAT[n].userData.size;return nat(n,(s||1)*1.4/Math.max(S.x,S.y,S.z)*(.85+R_()*.3));}const n=wpick(FLAV.fern||[['fern',45],['grass_tuft',22],['tall_reeds',13],['pebbles_1',8],['pebbles_2',6],['tree_stump',6]]);const k=n==='fern'?1.5:n==='tall_reeds'?.8:n==='tree_stump'?.8:1.3;return nat(n,(s||1)*k);}
function natBush(s){if(FLAV.key){const l=FLAV.bush,n=l[Math.floor(R_()*l.length)],S=NAT[n].userData.size;return nat(n,(s||1)*1.5/Math.max(S.x,S.y,S.z)*(.85+R_()*.3));}return nat(R_()<.55?'round_bush':'berry_bush',(s||1)*1.05*(.9+R_()*.2));}
function natFlowers(s){const l=FLAV.flowers||['flowers_red','flowers_yellow','flowers_purple'];const n=l[Math.floor(R_()*l.length)];if(FLAV.key){const S=NAT[n].userData.size;return nat(n,(s||1)*.9/Math.max(S.x,S.y,S.z));}return nat(n,(s||1)*1.15);}
