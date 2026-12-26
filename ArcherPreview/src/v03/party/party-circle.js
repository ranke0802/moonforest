// The magic circles of Elena as the one who is played (0.4, chapter 2; user 2026-12-23: "공격 스킬 시전 시 마법진 바닥에 그려지게").
//
// Drawn by the same hand as the witch's and the fallen saint's (vfx-runes.js: rings, runes, two figures turning against
// each other), but written while one looks: pens run round from behind her and meet where she aims. A tap draws a small
// one that is gone soon; the next tap of a chain goes on with it. While an attack is held a wide one grows in four parts:
//   the outer rings (closed: the lance is ready) → the first figure → the band of runes → the second figure and the heart.
// A second one stands upright at her hand and the magic comes out of it. Before her fall gold and dawn, triangles, an
// aureole of small flames; after it (dark) the witch's own: violet and crimson on black, squares, thorns.
//
// Cost: one mesh, one material, one draw call while any circle, mark or pool of light is there; none otherwise. The grid
// is written once; a frame sends uniforms, and heights only for a circle that was set down or moved. No allocation per
// frame. Lifetime: the party's magic (party-magic.js) makes, resets and disposes it.
import {BoundingInfo,Mesh,Vector3,VertexBuffer,VertexData} from '@babylonjs/core';
import {CAVE_FOG_GLSL} from '../../cave-fog-cover.js';
import {hitMarkMaterial} from '../hit-marks.js';
import {VFX_GLSL_HUE_RAMP} from '../vfx-palette.js';
import {CIRCLE_GLSL} from '../vfx-runes.js';

const GRID=9,VERTS=GRID*GRID;
// Two casters (the one played, the companion) with a circle on the ground and one at the hand each; marks where light
// struck; one pool of light under what flies; up to five that open before her, one for each foe (party-volley.js).
const PLACE=Object.freeze({ground:0,hand:2,mark:4,marks:3,pool:7,front:8,fronts:5}),SLOTS=13;
const KIND=Object.freeze({ground:0,hand:1,mark:2,pool:3});
export const SIGN=Object.freeze({
 lift:.04,pull:.05,step:.55, // metres above the ground, towards the eye, and the most one circle climbs over a ledge
 tap:Object.freeze({radius:1.28,small:.92,hand:.42,draw:.17,stay:.52,leave:.30}),
 // stages: seconds the button is down when each part is complete (the first is party.js CAST.hold: the lance is ready).
 hold:Object.freeze({radius:2.05,hand:.66,from:.23,stages:Object.freeze([.42,.66,.90,1.12]),leave:.46,lost:.4}),
 chain:.95,spin:.42,
 yield:.36, // of its light a circle on the ground keeps while a foe's warning is up: the red of the warning is read first
});

// Colours of both tones, and the ramp every part of her light takes (party-light.js too).
export const LIGHT_INK=`
 ${VFX_GLSL_HUE_RAMP}
 vec3 inkDeep(float k){return mix(vec3(.50,.23,.05),vec3(.07,.03,.14),k);}
 vec3 inkMid(float k){return mix(vec3(1.,.74,.30),vec3(.56,.20,.72),k);}
 vec3 inkAccent(float k){return mix(vec3(1.,.90,.64),vec3(.84,.18,.42),k);}
 vec3 inkCore(float k){return mix(vec3(1.,.98,.89),vec3(.96,.95,1.),k);}`;

const vertex=`
 precision highp float;
 attribute vec3 position;
 attribute float height;
 uniform mat4 viewProjection;
 uniform vec3 uEye;
 uniform vec4 uPlace[${SLOTS}];
 uniform vec4 uForm[${SLOTS}];
 uniform vec4 uDraw[${SLOTS}];
 uniform vec4 uLife[${SLOTS}];
 uniform vec4 uTone[${SLOTS}];
 varying vec2 vLocal;
 varying vec3 vPoint;
 varying vec4 vForm;
 varying vec4 vDraw;
 varying vec4 vLife;
 varying vec4 vTone;
 void main(){
  int i=int(position.z+.5);vec4 place=uPlace[i];vForm=uForm[i];vDraw=uDraw[i];vLife=uLife[i];vTone=uTone[i];
  float c=cos(vForm.x),s=sin(vForm.x);vec2 q=position.xy;vec3 p;
  if(vForm.z>.5&&vForm.z<1.5){
   // Upright, square to where the light goes.
   float cp=cos(vTone.w),sp=sin(vTone.w);p=place.xyz+(vec3(c,0.,-s)*q.x+vec3(-s*sp,cp,-c*sp)*q.y)*place.w;vLocal=q;
  }else{p=vec3(place.x+q.x*place.w,height,place.z+q.y*place.w);vLocal=vec2(q.x*c-q.y*s,q.x*s+q.y*c);}
  vPoint=p;gl_Position=viewProjection*vec4(p,1.);
  // The same picture, a hand's breadth nearer in depth: a line on the ground does not flicker with the ground.
  if(vForm.z<.5||vForm.z>1.5){vec4 near=viewProjection*vec4(p+normalize(uEye-p)*${SIGN.pull.toFixed(3)},1.);gl_Position.z=near.z/near.w*gl_Position.w;}
 }`;
const fragment=`
 precision highp float;
 uniform sampler2D uAtlas;
 uniform sampler2D uRunes;
 varying vec2 vLocal;
 varying vec3 vPoint;
 varying vec4 vForm;
 varying vec4 vDraw;
 varying vec4 vLife;
 varying vec4 vTone;
 ${CAVE_FOG_GLSL}
 ${CIRCLE_GLSL}
 ${LIGHT_INK}
 // How much of a line stands: a, where along it (0..1), k, how far the pen has come. tip(): the light at the pen.
 float drawn(float a,float k){return 1.-smoothstep(k*1.05-.05,k*1.05,a);}
 float tip(float a,float k){float d=k*1.05-a;return smoothstep(.13,0.,d)*step(0.,d)*step(.002,k)*(1.-step(.998,k));}
 float edgeWay(vec2 p,float sides,float rot){float ca=cos(rot),sa=sin(rot);return fract(atan(p.x*sa+p.y*ca,p.x*ca-p.y*sa)*sides/6.2831853);}
 void main(){
  if(caveFogHidesInk(vPoint)||vLife.w<=.004)discard;
  float r=length(vLocal);if(r>1.)discard;
  gPx=length(vec2(length(dFdx(vLocal)),length(dFdy(vLocal))))*.72;
  float dark=vTone.x,kind=vForm.z,gone=vLife.x,flare=vLife.y,fat=vLife.z,ang=atan(vLocal.x,vLocal.y),turn=ang/6.2831853;
  vec3 deep=inkDeep(dark),mid=inkMid(dark),core=inkCore(dark),accent=inkAccent(dark);
  if(kind>2.5){
   // Light thrown on the ground, in three flat steps.
   float fall=(1.-r)*(1.-r),band=(step(.10,fall)+step(.30,fall)+step(.58,fall))/3.,soft=mix(fall,band,.45)*vLife.w;
   gl_FragColor=vec4(mix(mid,core,fall*.5)*soft*.42,soft*.05);return;
  }
  vec4 grain=texture2D(uAtlas,vec2(turn*4.+vTone.z,r*.9+vTone.z));
  if(kind>1.5){
   // Where light struck: rays burnt into the ground, a ring torn open by them; a lance also cracks it.
   float t=vDraw.x,heavy=vDraw.y,snap=1.-pow(1.-min(1.,t*4.5),3.),n=mix(7.,11.,heavy),cell=(turn+.5)*n+vTone.z*n,id=floor(cell),h=hash12s(vec2(mod(id,n),vTone.z*37.)),across=abs(fract(cell)-.5)*6.2831853/n*r;
   float reach=(.42+.56*h)*snap,ray=(1.-smoothstep(.2,1.,across/max(.004,.052*(1.-r/max(.01,reach)))))*step(r,reach)*smoothstep(.03,.16,r);
   ray*=smoothstep(.10+t*.75,.55+t*.55,grain.r*.55+grain.g*.6);
   float ring=(1.-smoothstep(.2,1.,abs(r-snap*.80)/.035))*(.35+.75*grain.r)*(1.-smoothstep(.22,.62,t));
   float crack=heavy>.5?(1.-smoothstep(.012,.085,voronoiEdge(vLocal*3.4+vTone.z*9.)))*(1.-smoothstep(.25,.92*snap,r))*(1.-smoothstep(.45,1.,t)):0.;
   float scorch=(1.-smoothstep(.05,.70*snap,r))*.38*(.6+.5*grain.g),light=max(ray,max(ring,crack))*(1.-smoothstep(.5,1.,t)),a=clamp(light+scorch*(1.-smoothstep(.55,1.,t)),0.,1.)*vLife.w;
   if(a<.012)discard;
   vec3 col=mix(deep*.45,vfxHueRamp(light*(1.-t*.55),deep,mix(mid,accent,h*.6),core)*1.12,smoothstep(.04,.4,light));
   gl_FragColor=vec4(col*a,a);return;
  }
  // ---- the circle itself; leaving, it widens a little and crumbles along the brush ----
  float wide=1.+.09*gone*gone,sr=r/wide;vec2 p=vLocal/wide;if(sr>1.)discard;
  float sides=vTone.y,spin=vForm.w,way=1.-abs(turn)*2.,brush=.72+.36*grain.r;
  float L0=vDraw.x,L1=vDraw.y,L2=vDraw.z,L3=vDraw.w,on0=drawn(way,L0),on2=drawn(way,L2),on3=drawn(way,L3);
  float pens=tip(way,L0)*(1.-smoothstep(.02,.06,abs(sr-.93)));
  float rings=crispRing(sr,.940,.017*fat)*brush*on0;
  rings=max(rings,crispRing(sr,.908,.008*fat)*.78*drawn(1.-way,L0));
  rings=max(rings,max(crispRing(sr,.735,.011*fat)*brush,crispRing(sr,.680,.009*fat)*.7)*on2);
  rings=max(rings,crispRing(sr,.460,.010*fat)*brush*on3);
  rings=max(rings,crispRing(sr,.195,.010*fat)*.85*smoothstep(0.,.5,L1));
  // The aureole: small flames outwards; after the fall thorns, bent the way it turns.
  float cell=turn*mix(36.,28.,dark)+spin*.6,rise=(sr-.955)/(.045*mix(1.,.55,step(.5,fract(floor(cell)*.5+.25)))),leaf=abs(fract(cell+mix(0.,.45,dark)*rise)-.5)*2.,crown=step(0.,rise)*step(rise,1.)*(1.-smoothstep(.0,.16,leaf-(1.-rise)*.34))*(1.-.55*rise)*drawn(way,max(L2,L3));
  float rotA=spin,rotB=-spin*1.28+3.14159265/sides,rotC=spin*2.;
  float wA=edgeWay(p,sides,rotA),wB=edgeWay(p,sides,rotB),inA=step(sr,.74);
  float figA=inkLine(sdRegularPolyOutline(p,.725,sides,rotA),.004*fat,.015*fat)*inA,figB=inkLine(sdRegularPolyOutline(p,.725,sides,rotB),.004*fat,.015*fat)*inA;
  pens=max(pens,max(figA*tip(wA,L1),figB*tip(wB,L3)));
  figA*=drawn(wA,L1);figB*=drawn(wB,L3);
  float figC=inkLine(sdRegularPolyOutline(p,.455,sides,rotC),.003,.012)*step(sr,.465)*L3;
  float knots=max(polyVertices(p,.725,sides,rotA,.042)*smoothstep(0.,.12,L1),polyVertices(p,.725,sides,rotB,.034)*.88*smoothstep(0.,.12,L3));
  // Written sign by sign behind the pen; too small to read, they melt into a soft written band.
  float fine=1.-smoothstep(.009,.028,gPx),runes=0.,inner=0.;
  if(sr>=.745&&sr<=.900){float u=fract(turn+1.)+spin*.155,at=1.-abs(fract((floor(u*16.)+.5)/16.-spin*.155+.5)-.5)*2.;vec4 g=texture2D(uRunes,vec2(u,(sr-.745)/.155*.48+.01));runes=(g.r*mix(.42,1.15,fine)+g.g*mix(.62,.38,fine))*step(at,L2*1.04-.02);pens=max(pens,g.r*step(at,L2*1.04-.02)*smoothstep(L2-.14,L2,at)*(1.-step(.998,L2)));}
  if(sr>=.485&&sr<=.645){vec4 g=texture2D(uRunes,vec2(fract(turn+1.)-spin*.25,.51+(sr-.485)/.160*.48));inner=(g.r*mix(.40,1.10,fine)+g.g*mix(.58,.35,fine))*on3;}
  // The heart: a cross of light (the sign of her order); after the fall a waning moon.
  float heart=max((1.-smoothstep(.003,.013,abs(p.x)))*(1.-smoothstep(.02,.17,abs(p.y))),(1.-smoothstep(.003,.013,abs(p.y-.035)))*(1.-smoothstep(.02,.12,abs(p.x))));
  heart=mix(heart,(1.-smoothstep(.09,.125,sr))*smoothstep(.07,.115,length(p-vec2(.05,.02))),dark)*smoothstep(.3,1.,L1);
  // Let go: a wave of light from the heart to the rim.
  float wave=(1.-smoothstep(0.,.10,abs(sr-(1.-flare)*1.02)))*flare*(.35+.65*grain.r)*L0;
  float line=max(max(rings,max(figA,figB)),max(figC*.85,max(heart,crown*.85))),bright=clamp(max(max(line,max(runes,inner)),max(knots,wave)),0.,1.);
  float tinted=clamp(inner*.85+figB*.8+knots*.8+crown*.5+heart*.6*dark,0.,1.),wash=(1.-smoothstep(.30,.97,sr))*(.17+.12*grain.g)*(.35+.65*L1)*on0;
  float crumble=smoothstep(gone*1.25-.30,gone*1.25,grain.g*.62+grain.r*.30+.10),a=clamp(bright*.95+wash+pens,0.,1.)*mix(1.,crumble,step(.001,gone))*(1.-gone*gone)*vLife.w;
  // Lines of its own colour, not white: only the pens, the signs and what flares burn brighter. Round them the ground is lit.
  float hot=max(flare,pens),heat=clamp(bright*mix(.62,.90,hot)+.16*max(runes,inner)*(.6+.6*grain.r)+pens,0.,1.);vec3 body=mix(mid,accent,tinted*.72),col=vfxHueRamp(heat,deep,body,mix(body,core,.72+.28*hot));
  col=mix(deep*.50,col*1.16,smoothstep(.05,.35,max(bright,pens)));
  float lit=(exp(-abs(sr-.92)*17.)*on0+exp(-abs(sr-.80)*9.)*.45*on2+exp(-abs(sr-.56)*8.)*.35*on3+.8*flare*exp(-abs(sr-(1.-flare))*7.)*L0)*(1.-smoothstep(.96,1.,sr))*(1.-gone)*vLife.w*mix(.22,.40,hot);
  gl_FragColor=vec4(col*a+mix(mid,accent,.3)*lit*(1.-a),a+lit*.10*dark);
 }`;

const ease=v=>{const k=v<0?0:v>1?1:v;return k*k*(3-2*k);},unit=v=>v<0?0:v>1?1:v;

export function createPartyCircles({scene,ground=()=>NaN,atlas=null,runes=null,calm=()=>false,warned=()=>false}){
 const mesh=new Mesh('v03-party-circles',scene),data=new VertexData(),cells=(GRID-1)*(GRID-1),corners=new Float32Array(SLOTS*VERTS*3),heights=new Float32Array(SLOTS*VERTS),index=new Uint16Array(SLOTS*cells*6);
 for(let s=0,v=0,n=0;s<SLOTS;s++){
  for(let z=0;z<GRID;z++)for(let x=0;x<GRID;x++){corners[v++]=x/(GRID-1)*2-1;corners[v++]=z/(GRID-1)*2-1;corners[v++]=s;}
  for(let z=0;z<GRID-1;z++)for(let x=0;x<GRID-1;x++){const a=s*VERTS+z*GRID+x;index[n++]=a;index[n++]=a+1;index[n++]=a+GRID;index[n++]=a+GRID;index[n++]=a+1;index[n++]=a+GRID+1;}
 }
 data.positions=corners;data.indices=index;data.applyToMesh(mesh,false);
 mesh.setVerticesBuffer(new VertexBuffer(scene.getEngine(),heights,'height',{updatable:true,stride:1,size:1}));
 const levels=Array.from({length:SLOTS},(_,s)=>heights.subarray(s*VERTS,(s+1)*VERTS)),bytes=heights.BYTES_PER_ELEMENT;
 const material=mesh.material=hitMarkMaterial(scene,'v03-party-circles',vertex,fragment,['position','height'],['uEye','uPlace','uForm','uDraw','uLife','uTone'],['uAtlas','uRunes']);
 if(atlas)material.setTexture('uAtlas',atlas);if(runes)material.setTexture('uRunes',runes);
 const places=new Float32Array(SLOTS*4),forms=new Float32Array(SLOTS*4),draws=new Float32Array(SLOTS*4),lives=new Float32Array(SLOTS*4),tones=new Float32Array(SLOTS*4),eye=new Vector3(0,6,-8);
 material.setArray4('uPlace',places);material.setArray4('uForm',forms);material.setArray4('uDraw',draws);material.setArray4('uLife',lives);material.setArray4('uTone',tones);material.setVector3('uEye',eye);
 mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;mesh.receiveShadows=false;mesh.doNotSyncBoundingInfo=true;
 mesh.setBoundingInfo(new BoundingInfo(new Vector3(-1e4,-1e4,-1e4),new Vector3(1e4,1e4,1e4)));
 // Under every other clear thing: a foe's warning on the ground is drawn over her circle, never the other way round.
 mesh.alphaIndex=-50;mesh.setEnabled(false);

 // ---- setting a circle down on the ground ----
 const laid=Array.from({length:SLOTS},()=>({x:NaN,z:NaN,r:0}));
 // every: 1 asks the ground at every corner, 4 at nine places and slopes evenly between them (what moves each frame).
 function lay(slot,x,y,z,r,every=1){
  const at=laid[slot];if(Math.abs(at.x-x)<.015&&Math.abs(at.z-z)<.015&&Math.abs(at.r-r)<.015)return;at.x=x;at.z=z;at.r=r;
  const own=levels[slot],mid=ground(x,z),base=Number.isFinite(mid)?mid:y;
  for(let j=0;j<GRID;j+=every)for(let i=0;i<GRID;i+=every){const h=ground(x+(i/(GRID-1)*2-1)*r,z+(j/(GRID-1)*2-1)*r),d=Number.isFinite(h)?h-base:0;own[j*GRID+i]=base+(d>SIGN.step?SIGN.step:d<-SIGN.step?-SIGN.step:d)+SIGN.lift;}
  if(every>1){
   for(let j=0;j<GRID;j+=every)for(let i=0;i<GRID;i++){const a=i-i%every,b=Math.min(GRID-1,a+every),k=(i-a)/every;if(i!==a)own[j*GRID+i]=own[j*GRID+a]*(1-k)+own[j*GRID+b]*k;}
   for(let j=0;j<GRID;j++){const a=j-j%every,b=Math.min(GRID-1,a+every),k=(j-a)/every;if(j!==a)for(let i=0;i<GRID;i++)own[j*GRID+i]=own[a*GRID+i]*(1-k)+own[b*GRID+i]*k;}
  }
  scene.getEngine().updateDynamicVertexBuffer(mesh.getVertexBuffer('height').getBuffer(),own,slot*VERTS*bytes);
 }
 function put(slot,kind,x,y,z,r,yaw,pitch,tone,sides,seed){const o=slot*4;places[o]=x;places[o+1]=y;places[o+2]=z;places[o+3]=r;forms[o]=yaw;forms[o+2]=kind;tones[o]=tone;tones[o+1]=sides;tones[o+2]=seed;tones[o+3]=pitch;}
 // Seen from before her a circle stands over her face: there it is only a breath of itself (user 2026-12-26: her face is not to be hidden).
 const behind=(slot,yaw,pitch)=>{const o=slot*4,cp=Math.cos(pitch),dx=eye.x-places[o],dy=eye.y-places[o+1],dz=eye.z-places[o+2],d=Math.sqrt(dx*dx+dy*dy+dz*dz)||1,facing=(dx*Math.sin(yaw)*cp+dy*Math.sin(pitch)+dz*Math.cos(yaw)*cp)/d;return 1-.68*unit(facing*1.6);};
 const hide=slot=>{places[slot*4+3]=0;lives[slot*4+3]=0;};

 // ---- who draws: the one played (0), the companion (1) ----
 const casters=[0,1].map(who=>({who,mode:'off',t:0,since:9,chain:0,down:0,quiet:0,stage:0,x:0,y:0,z:0,yaw:0,hx:0,hy:0,hz:0,aim:0,pitch:0,radius:1,want:1,hand:.4,dark:0,gone:0,flare:0,spark:0,spin:0,lines:new Float32Array(4),shown:0}));
 const marks=Array.from({length:PLACE.marks},()=>({on:false,t:0,seconds:1}));let clock=0,mark=0,live=0,pooled=false,give=1;
 const seat=(c,at,yaw,hand,dark)=>{c.x=at.x;c.y=at.y;c.z=at.z;c.yaw=yaw;c.dark=dark;if(hand){c.hx=hand.x;c.hy=hand.y;c.hz=hand.z;c.aim=yaw;c.pitch=0;}};
 const wipe=c=>{c.lines.fill(0);c.gone=0;c.flare=0;c.spark=0;c.stage=0;c.shown=0;};
 function tap(who,at,yaw,hand,dark=0){
  const c=casters[who],going=c.mode!=='off'&&c.gone<.85&&Math.hypot(c.x-at.x,c.z-at.z)<c.radius*.6&&c.dark===dark;
  c.chain=c.since<SIGN.chain?c.chain+1:0;c.since=0;
  if(!going){wipe(c);c.radius=SIGN.tap[who?'small':'radius'];}
  // A button let go before the lance was ready: the wide circle it had begun stays the one circle.
  c.want=going&&c.mode==='hold'?c.radius:SIGN.tap[who?'small':'radius'];c.hand=SIGN.tap.hand*(who?.85:1);c.mode='tap';c.t=0;c.shown=0;seat(c,at,yaw,hand,dark);return c.chain;
 }
 // Every frame while the attack is held. down: seconds the button has been down.
 function charge(who,at,yaw,hand,down,dark=0){
  const c=casters[who];if(c.mode!=='hold'){if(c.mode==='off'||c.gone>.5||Math.hypot(c.x-at.x,c.z-at.z)>.8){wipe(c);c.radius=SIGN.hold.radius*.92;}c.mode='hold';c.gone=0;c.want=SIGN.hold.radius;c.stage=0;c.shown=0;}
  c.down=down;c.quiet=0;c.hand=SIGN.hold.hand;seat(c,at,yaw,hand,dark);
 }
 // The light leaves the hand: both circles flare, then crumble.
 function loose(who,hand,dx,dy,dz,heavy){
  const c=casters[who];if(c.mode==='off')return;c.flare=1;c.spark=1;c.hx=hand.x;c.hy=hand.y;c.hz=hand.z;c.aim=Math.atan2(dx,dz);c.pitch=Math.asin(Math.max(-.9,Math.min(.9,dy)));
  if(heavy||c.mode==='hold'){c.mode='leave';c.t=0;for(let i=0;i<4;i++)c.lines[i]=Math.max(c.lines[i],i<2?1:0);}
 }
 function drop(who){const c=casters[who];if(c.mode==='off'||c.mode==='leave')return;c.mode='leave';c.t=0;}
 function strike(x,y,z,{radius=.7,seconds=.55,heavy=false,dark=0}={}){
  const slot=PLACE.mark+mark,m=marks[mark];mark=(mark+1)%PLACE.marks;m.on=true;m.t=0;m.seconds=seconds;laid[slot].x=NaN;
  lay(slot,x,y,z,radius);put(slot,KIND.mark,x,y,z,radius,0,0,dark,0,(clock*7.31+mark*.37)%1);draws[slot*4]=0;draws[slot*4+1]=heavy?1:0;lives[slot*4+3]=1;
 }
 // Light under something that flies; asked for anew each frame.
 function pool(x,y,z,radius,strength,dark=0){lay(PLACE.pool,x,y,z,radius,4);put(PLACE.pool,KIND.pool,x,y,z,radius,0,0,dark,0,0);lives[PLACE.pool*4+3]=strength;pooled=true;}

 // One of those that open before her while light is gathered, turned to its foe; asked for anew each frame (party-volley.js).
 // written: 0..1 how much of it stands; rich: the second figure and the heart; gone: 0..1 as it leaves.
 const fronts=new Uint8Array(PLACE.fronts);
 function front(i,x,y,z,r,yaw,pitch,{written=1,rich=0,flare=0,gone=0,dark=0,spin=0}={}){
  const slot=PLACE.front+i,o=slot*4,dx=eye.x-x,dy=eye.y-y,dz=eye.z-z,near=unit((Math.sqrt(dx*dx+dy*dy+dz*dz)-.8)/1.2);
  put(slot,KIND.hand,x,y,z,r*(1+.10*flare)*(.6+.4*ease(written)),yaw,pitch,dark,dark?4:3,i*.17);forms[o+3]=spin*(i%2?-1:1);
  draws[o]=unit(written*1.7);draws[o+1]=unit(written*1.7-.35);draws[o+2]=unit(written*1.7-.6);draws[o+3]=unit(rich);
  lives[o]=gone;lives[o+1]=flare;lives[o+2]=1.25;lives[o+3]=near*unit(written*3)*behind(slot,yaw,pitch);fronts[i]=1;
 }
 function step(c,dt,still){
  const g=PLACE.ground+c.who,h=PLACE.hand+c.who,L=c.lines;c.since+=dt;if(c.mode==='off')return 0;
  c.t+=dt;c.flare=Math.max(0,c.flare-dt*(still?6:2.7));c.spark=Math.max(0,c.spark-dt*3.6);
  if(c.mode==='tap'){
   const k=c.t/SIGN.tap.draw;L[0]=Math.max(L[0],unit(k));L[1]=Math.max(L[1],unit(k*1.1-.25));
   L[2]=Math.max(L[2],unit(k*1.1-.4));
   // A chain writes on: the other figure and the heart.
   if(c.chain%3>=1)L[3]=Math.max(L[3],unit(k-.2));
   c.gone=Math.max(0,c.gone-dt*9);if(c.t>SIGN.tap.stay){c.mode='leave';c.t=0;}
  }else if(c.mode==='hold'){
   const S=SIGN.hold.stages;let from=SIGN.hold.from,done=0;for(let i=0;i<4;i++){L[i]=Math.max(L[i],unit((c.down-from)/(S[i]-from)));if(c.down>=S[i])done=i+1;from=S[i];}
   if(done>c.stage){c.stage=done;c.flare=Math.max(c.flare,done===4?.8:done===1?.55:.25);}
   // Nobody says that it is still held (a scene, a map trip): it goes by itself.
   if((c.quiet+=dt)>SIGN.hold.lost){c.mode='leave';c.t=0;}
  }else{
   c.gone=Math.min(1,c.t/(c.radius>1.5?SIGN.hold.leave:SIGN.tap.leave));if(c.gone>=1){c.mode='off';hide(g);hide(h);return 0;}
  }
  const wider=c.want-c.radius;c.radius=Math.abs(wider)<.02?c.want:c.radius+wider*Math.min(1,dt*14);c.shown=Math.min(1,c.shown+dt*11);
  if(!still)c.spin+=dt*SIGN.spin*(c.mode==='hold'?1+.5*c.stage:1.5)*(1+c.flare*2.2);
  const sides=c.dark?4:3,o=g*4,q=h*4;
  lay(g,c.x,c.y,c.z,c.radius);put(g,KIND.ground,c.x,c.y,c.z,c.radius,c.yaw,0,c.dark,sides,0);
  forms[o+3]=c.spin;draws[o]=L[0];draws[o+1]=L[1];draws[o+2]=L[2];draws[o+3]=L[3];lives[o]=c.gone;lives[o+1]=c.flare;lives[o+2]=1+.9*unit((2-c.radius)/.9);lives[o+3]=(c.who?.72:1)*give;
  // The one at the hand: whole at once, wider with the charge; let go it springs open and is gone.
  const grown=c.mode==='hold'?.62+.38*unit(c.down/SIGN.hold.stages[3]):1,burst=1+.22*(1-c.spark)*(c.mode==='leave'?1:0),fwd=c.radius>1.5?.24:.10;
  // Too near the eye (first person) it would be all one sees.
  const dx=eye.x-c.hx,dy=eye.y-c.hy,dz=eye.z-c.hz,near=unit((Math.sqrt(dx*dx+dy*dy+dz*dz)-.8)/1.2),cp=Math.cos(c.pitch);
  put(h,KIND.hand,c.hx+Math.sin(c.aim)*cp*fwd,c.hy+Math.sin(c.pitch)*fwd,c.hz+Math.cos(c.aim)*cp*fwd,c.hand*grown*burst*(.55+.45*ease(c.shown)),c.aim,c.pitch,c.dark,sides,0);
  forms[q+3]=-c.spin*1.7;const all=c.mode==='hold'?1:ease(c.shown);draws[q]=all;draws[q+1]=all;draws[q+2]=L[2];draws[q+3]=Math.max(c.chain%3?1:0,L[3])*all;lives[q]=c.gone;lives[q+1]=c.flare*.8;lives[q+2]=1.15;lives[q+3]=(c.who?.8:1)*near*ease(c.shown)*(c.mode==='hold'?behind(h,c.aim,c.pitch):1);
  return 1;
 }
 return {
  mesh,casters,tap,charge,loose,drop,strike,pool,front,fronts:PLACE.fronts,
  // The light of the wide circle goes on pouring out (a volley): it stays, and beats with every ray.
  pour(who){const c=casters[who];if(c.mode!=='hold')return;c.quiet=0;c.flare=Math.max(c.flare,.5);},
  get live(){return live;},
  update(dt,view){
   clock+=dt;const still=!!calm();if(view)eye.copyFrom(view);live=0;const to=warned()?SIGN.yield:1;give+=(to-give)*Math.min(1,dt*(to<give?16:5));
   for(let i=0;i<2;i++)live+=step(casters[i],dt,still);
   for(let i=0;i<PLACE.marks;i++){const m=marks[i],o=(PLACE.mark+i)*4;if(!m.on)continue;m.t+=dt;if(m.t>=m.seconds){m.on=false;hide(PLACE.mark+i);continue;}draws[o]=m.t/m.seconds;live++;}
   for(let i=0;i<PLACE.fronts;i++){if(fronts[i])live++;else hide(PLACE.front+i);fronts[i]=0;}
   if(pooled)live++;else hide(PLACE.pool);pooled=false;
   return live;
  },
  reset(){for(const c of casters){c.mode='off';c.since=9;c.chain=0;wipe(c);}for(const m of marks)m.on=false;for(let s=0;s<SLOTS;s++){hide(s);laid[s].x=NaN;}live=0;pooled=false;if(!mesh.isDisposed())mesh.setEnabled(false);},
  dispose(){mesh.material?.dispose();mesh.dispose();},
 };
}
