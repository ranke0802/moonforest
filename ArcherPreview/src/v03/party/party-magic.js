// The light of an apprentice saint (0.4, chapter 2): bolts that fly to a foe, the burst where one lands, and rings on
// the ground (healing, the ward, the change of who is played). After her emblem breaks the same shapes turn violet.
//
// Drawn flat and banded like the rest of the game: hard steps between a core, a body and an edge, no photographic glow.
// Cost: one mesh of SLOTS quads and one premultiplied material, one draw call while something is lit, none otherwise.
// Fixed slots, no allocation per frame. Scene-scoped: prepared when the party forms (behind the arrival cover),
// reset() on map leave, dispose() with the scene.
import {BoundingInfo,Mesh,Vector3,VertexData} from '@babylonjs/core';
import {prepareModelShaders} from '../../boss-shader-warmup.js';
import {CAVE_FOG_GLSL} from '../../cave-fog-cover.js';
import {applyHitFlash} from '../../hit-feedback.js';
import {hitMarkMaterial} from '../hit-marks.js';

export const MAGIC=Object.freeze({slots:16,bolt:Object.freeze({speed:17,turn:5.5,life:1.5,radius:.42,size:.34}),lance:Object.freeze({speed:24,turn:3.2,life:1.4,radius:.62,size:.62})});
const CORNER=[[-1,-1],[1,-1],[1,1],[-1,1]],KIND=Object.freeze({bolt:0,burst:1,ring:2,charge:3});
const vertex=`
 precision highp float;
 attribute vec3 position;
 attribute vec4 cue;
 attribute vec4 look;
 uniform mat4 viewProjection;
 varying vec4 vCue;
 varying vec4 vLook;
 varying vec3 vPoint;
 void main(){vCue=cue;vLook=look;vPoint=position;gl_Position=viewProjection*vec4(position,1.);}`;
const fragment=`
 precision highp float;
 varying vec4 vCue;
 varying vec4 vLook;
 varying vec3 vPoint;
 ${CAVE_FOG_GLSL}
 float star(vec2 p,float k){return pow(abs(p.x),k)+pow(abs(p.y),k);}
 void main(){
  if(caveFogHidesInk(vPoint)||vLook.y<=.004)discard;
  // vCue.xy: quad (-1..1), vCue.z: kind, vCue.w: tone (0 light, 1 dark). vLook: age 0..1, strength, seed, extra.
  vec2 p=vCue.xy;float kind=vCue.z,t=vLook.x,core=0.,body=0.,edge=0.;
  if(kind<.5){
   // A comet: a four-pointed star at the head, a tail in two flat bands behind it.
   vec2 h=vec2(p.x-.62,p.y);float s=star(h*vec2(1.55,1.),.62);
   core=step(s,.62);body=step(s,.92);edge=step(s,1.12);
   float along=clamp((.62-p.x)/1.55,0.,1.),wave=.06*sin(along*11.+vLook.z*40.+t*30.)*along,w=.30*(1.-along)*step(p.x,.62);
   float d=abs(p.y+wave);
   body=max(body,step(d,w*.52)*step(.02,w));edge=max(edge,step(d,w)*step(.02,w));core=max(core,step(d,w*.2)*step(.05,w));
  }else if(kind<1.5){
   // The burst: a star that opens, then breaks into a ring of petals.
   float r=length(p),a=atan(p.y,p.x),open=1.-(1.-t)*(1.-t),petal=.5+.5*cos(a*8.+vLook.z*6.);
   float s=star(p/max(.05,.35+.75*open),.55);core=step(s,.5)*step(t,.42);body=step(s,.86)*step(t,.62);
   float ring=abs(r-mix(.18,.86,open))/mix(.16,.02,open);
   edge=max(body,step(ring,1.)*step(.28,petal+(1.-t)*.6));body=max(body,step(ring,.45)*step(.5,petal+(1.-t)*.5));
  }else if(kind<2.5){
   // A ring on the ground with eight leaves turning in it.
   float r=length(p),a=atan(p.y,p.x)+t*2.4*(vLook.w>.5?-1.:1.),grow=1.-pow(1.-min(1.,t*3.),3.),R=.90*grow;
   edge=step(abs(r-R),.034)+step(abs(r-R*.62),.016);
   float leaf=abs(cos(a*4.)),l=abs(r-R*.77)/(.105*leaf+.004);body=step(l,1.)*step(.62,leaf);core=step(l,.42)*step(.74,leaf);
   edge=max(edge,body);
  }else{
   // Light gathering in the hands: arcs closing on a star.
   float r=length(p),a=atan(p.y,p.x)-t*9.,s=star(p/mix(.32,.74,min(1.,t)),.58);
   core=step(s,.55);body=step(s,.95);float q=mix(.95,.5,fract(t*1.6+vLook.z));
   edge=max(body,step(abs(r-q),.035)*step(.2,cos(a*3.)));
  }
  vec3 cA=mix(vec3(1.,.985,.90),vec3(.95,.84,1.),vCue.w),cB=mix(vec3(1.,.83,.42),vec3(.62,.34,.96),vCue.w),cC=mix(vec3(.93,.56,.20),vec3(.29,.12,.55),vCue.w);
  vec3 tone=mix(mix(cC,cB,body),cA,core);float a=max(max(core,body*.92),edge*.78)*vLook.y;
  if(a<=.01)discard;
  gl_FragColor=vec4(tone*a,a);
 }`;

const hitSpec={id:'party',damage:0,heavy:false,stun:.11,interruptsBoss:false},push=new Vector3();
// One blow of a companion on a foe, through the foe's own brain and callbacks (numbers, sounds, defeat, rewards),
// like the sword's crescent (sword-wave.js). onBefore/onAfter bracket it so hit feel can tell it from the player's.
export function strikeFoe(foe,{damage,heavy=false,stun=.11,x=0,z=0,force=3.2}={}){
 const brain=foe?.brain;
 if(!foe?.active||!(brain?.hp>0)||!(damage>0))return 'missed';
 if(brain.defense)return brain.defense==='block'?'blocked':'passed';
 hitSpec.damage=Math.max(1,Math.round(damage));hitSpec.heavy=heavy;hitSpec.stun=stun;
 if(!brain.hit(hitSpec))return 'passed';
 const alive=brain.hp>0;
 if(alive&&foe.world?.heavyImpacts?.wave)foe.world.heavyImpacts.wave(foe,push.set(x,0,z),heavy);
 else if(alive&&brain.mode!=='down'&&!brain.unflinching)foe.knockVelocity?.set(x*force,0,z*force);
 if(alive)foe.animator?.reactToHit?.();
 foe.hitCount=(foe.hitCount??0)+1;applyHitFlash(foe.asset?.meshes,brain.flash,brain.flashDuration);
 foe.lastHit='동료의 공격';
 foe.onDamage?.(foe.damageNumberPosition?.()??foe.actor.position,hitSpec.damage,false,'enemy',0,false,foe);foe.onChange?.(foe);
 return 'hit';
}
export const foeChest=(foe,out)=>{const p=foe.actor.position;out.x=p.x;out.y=p.y+(foe.attackBodyHeight??1.5)*.58;out.z=p.z;return out;};
export const foeRadius=foe=>Math.max(.3,foe.bodyRadius??foe.config?.radius??foe.radius??.45);

export function createPartyMagic({scene,camera=()=>scene.activeCamera,encounters=()=>null,navigation=()=>null,ground=()=>NaN,onHit=()=>{},onSound=()=>{},prepare=prepareModelShaders}){
 const N=MAGIC.slots,mesh=new Mesh('v03-party-magic',scene),data=new VertexData();
 data.positions=new Float32Array(N*12);data.indices=new Uint16Array(N*6);
 for(let s=0;s<N;s++)data.indices.set([s*4,s*4+1,s*4+2,s*4,s*4+2,s*4+3],s*6);
 data.applyToMesh(mesh,true);
 const positions=new Float32Array(N*12),cues=new Float32Array(N*16),looks=new Float32Array(N*16);
 for(let s=0;s<N;s++)for(let k=0;k<4;k++){cues[(s*4+k)*4]=CORNER[k][0];cues[(s*4+k)*4+1]=CORNER[k][1];}
 mesh.setVerticesData('position',positions,true,3);mesh.setVerticesData('cue',cues,true,4);mesh.setVerticesData('look',looks,true,4);
 mesh.material=hitMarkMaterial(scene,'v03-party-magic',vertex,fragment,['position','cue','look'],[],[]);
 mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;mesh.receiveShadows=false;mesh.doNotSyncBoundingInfo=true;
 mesh.setBoundingInfo(new BoundingInfo(new Vector3(-1e4,-1e4,-1e4),new Vector3(1e4,1e4,1e4)));mesh.setEnabled(false);
 let ready=false,disposed=false,live=0,serial=0;
 const preparation=Promise.resolve(prepare({meshes:[mesh]},{includeInstanceVariants:false,keepPrograms:false})).then(()=>{ready=!disposed;}).catch(error=>{if(!disposed&&!scene.isDisposed)console.warn('[MoonForest 0.4] party magic preparation',error);});
 const slots=Array.from({length:N},()=>({on:false,kind:0,dark:0,age:0,seconds:1,seed:0,size:1,strength:1,x:0,y:0,z:0,vx:0,vy:0,vz:0,target:null,damage:0,heavy:false,pierce:0,last:null,rule:null,follow:null,turn:0}));
 const from={x:0,y:0,z:0},to={x:0,y:0,z:0},aim={x:0,y:0,z:0},eye=new Vector3(),right=new Vector3(),up=new Vector3(),dir=new Vector3(),c=new Vector3();
 const stats={cast:0,hits:0,kills:0};
 function take(kind){
  let pick=slots.find(row=>!row.on)??slots.reduce((a,b)=>b.age/b.seconds>a.age/a.seconds?b:a);
  pick.on=true;pick.kind=kind;pick.age=0;pick.seed=(++serial*.618034)%1;pick.target=null;pick.follow=null;pick.last=null;pick.strength=1;pick.turn=0;return pick;
 }
 function burst(x,y,z,{size=.8,dark=0,seconds=.34}={}){const s=take(KIND.burst);s.x=x;s.y=y;s.z=z;s.size=size;s.dark=dark;s.seconds=seconds;return s;}
 // The live foe a step crossed, nearest first.
 function crossed(s,bx,by,bz){
  const list=encounters();if(!list)return null;
  const dx=s.x-bx,dy=s.y-by,dz=s.z-bz,span=dx*dx+dy*dy+dz*dz||1e-9;let best=null,bestAt=2;
  for(const foe of list){
   if(!foe?.active||!(foe.brain?.hp>0)||foe===s.last||foe.renderVisible===false)continue;
   foeChest(foe,aim);const k=Math.max(0,Math.min(1,((aim.x-bx)*dx+(aim.y-by)*dy+(aim.z-bz)*dz)/span)),px=bx+dx*k-aim.x,py=by+dy*k-aim.y,pz=bz+dz*k-aim.z,half=(foe.attackBodyHeight??1.5)*.52;
   const reach=s.rule.radius+foeRadius(foe);if(px*px+pz*pz<=reach*reach&&Math.abs(py)<=half+s.rule.radius&&k<bestAt){best=foe;bestAt=k;}
  }
  return best;
 }
 function fly(s,dt){
  const bx=s.x,by=s.y,bz=s.z,speed=s.rule.speed;
  if(s.target?.active&&s.target.brain?.hp>0&&s.target!==s.last){
   foeChest(s.target,aim);const ax=aim.x-s.x,ay=aim.y-s.y,az=aim.z-s.z,d=Math.hypot(ax,ay,az)||1,k=Math.min(1,s.rule.turn*dt*(d<3?3:1));
   s.vx+=(ax/d-s.vx)*k;s.vy+=(ay/d-s.vy)*k;s.vz+=(az/d-s.vz)*k;const l=Math.hypot(s.vx,s.vy,s.vz)||1;s.vx/=l;s.vy/=l;s.vz/=l;
  }
  s.x+=s.vx*speed*dt;s.y+=s.vy*speed*dt;s.z+=s.vz*speed*dt;
  const foe=crossed(s,bx,by,bz);
  if(foe){
   foeChest(foe,aim);const flat=Math.hypot(s.vx,s.vz)||1,result=onHit(foe,{damage:s.damage,heavy:s.heavy,stun:s.heavy?.3:.12,x:s.vx/flat,z:s.vz/flat});
   burst(aim.x-s.vx*.25,aim.y,aim.z-s.vz*.25,{size:s.heavy?1.5:.95,dark:s.dark});stats.hits++;if(!(foe.brain?.hp>0))stats.kills++;
   onSound(s.heavy?'burst-heavy':'burst');s.last=foe;s.damage*=.7;
   if(result==='blocked'||s.pierce--<=0){s.on=false;return;}
   s.target=null;
  }
  const floor=ground(s.x,s.z);from.x=bx;from.z=bz;to.x=s.x;to.z=s.z;
  const nav=navigation();
  if(Number.isFinite(floor)&&s.y<floor+.08||nav?.segmentClear&&!nav.segmentClear(from,to,.04,true)){burst(bx,by,bz,{size:.7,dark:s.dark});s.on=false;}
 }
 function hide(i){for(let k=0;k<4;k++)looks[(i*4+k)*4+1]=0;}
 function draw(i,s,view){
  const u=Math.min(1,s.age/s.seconds);
  c.set(s.x,s.y,s.z);let w=s.size,h=s.size,strength=s.strength;
  if(s.kind===KIND.ring){right.set(1,0,0);up.set(0,0,1);strength*=u<.7?1:1-(u-.7)/.3;}
  else{
   view.subtractToRef(c,eye);const len=eye.length()||1;eye.scaleInPlace(1/len);
   if(s.kind===KIND.bolt){dir.set(s.vx,s.vy,s.vz);right.copyFrom(dir);Vector3.CrossToRef(eye,right,up);const l=up.length();if(l<.12)up.set(0,1,0);else up.scaleInPlace(1/l);w=s.size*1.9;h=s.size;strength*=Math.min(1,s.age/.05);}
   else{right.set(eye.z,0,-eye.x);const l=right.length()||1;right.scaleInPlace(1/l);Vector3.CrossToRef(right,eye,up);if(up.y<0)up.scaleInPlace(-1);if(s.kind===KIND.burst||s.kind===KIND.charge&&!s.held)strength*=1-u*u;}
  }
  for(let k=0;k<4;k++){
   const q=i*4+k,x=CORNER[k][0]*w,y=CORNER[k][1]*h;
   positions[q*3]=c.x+right.x*x+up.x*y;positions[q*3+1]=c.y+right.y*x+up.y*y;positions[q*3+2]=c.z+right.z*x+up.z*y;
   cues[q*4+2]=s.kind;cues[q*4+3]=s.dark;looks[q*4]=s.kind===KIND.bolt?s.age%1:u;looks[q*4+1]=strength;looks[q*4+2]=s.seed;looks[q*4+3]=s.turn;
  }
 }
 return {
  scene,stats,preparation,get ready(){return ready;},get live(){return live;},
  // from: {x,y,z}; yaw: used when there is no foe to fly to.
  cast({from:at,yaw=0,target=null,damage=20,heavy=false,dark=0,spread=0,pierce=0}){
   const s=take(KIND.bolt),rule=heavy?MAGIC.lance:MAGIC.bolt;s.x=at.x;s.y=at.y;s.z=at.z;s.rule=rule;s.size=rule.size;s.seconds=rule.life;s.damage=damage;s.heavy=heavy;s.dark=dark;s.target=target;s.pierce=pierce;
   if(target){foeChest(target,aim);const dx=aim.x-at.x,dy=aim.y-at.y,dz=aim.z-at.z,d=Math.hypot(dx,dy,dz)||1;s.vx=dx/d;s.vy=dy/d;s.vz=dz/d;}else{s.vx=Math.sin(yaw);s.vy=-.03;s.vz=Math.cos(yaw);}
   if(spread){const a=spread,cos=Math.cos(a),sin=Math.sin(a),x=s.vx*cos+s.vz*sin;s.vz=s.vz*cos-s.vx*sin;s.vx=x;}
   stats.cast++;return s;
  },
  burst,
  // A ring on the ground; follow(): the point it stays under.
  ring({x=0,y=0,z=0,radius=1.6,seconds=1,dark=0,follow=null,turn=0,strength=1}){const s=take(KIND.ring);s.x=x;s.y=y+.05;s.z=z;s.size=radius;s.seconds=seconds;s.dark=dark;s.follow=follow;s.turn=turn;s.strength=strength;return s;},
  // Light gathering at a point while an attack is held; the caller moves and ends it.
  gather({dark=0}={}){const s=take(KIND.charge);s.seconds=1.1;s.size=.34;s.dark=dark;s.held=true;return s;},
  release(slot){if(slot){slot.on=false;slot.held=false;}},
  update(dt){
   if(disposed)return;live=0;const view=camera()?.globalPosition;
   for(let i=0;i<N;i++){
    const s=slots[i];if(!s.on){hide(i);continue;}
    s.age+=dt;
    if(s.held)s.age=Math.min(s.age,s.seconds);else if(s.age>=s.seconds){s.on=false;s.target=null;hide(i);continue;}
    if(s.kind===KIND.bolt)fly(s,dt);else if(s.follow){const p=s.follow();if(p){s.x=p.x;s.y=p.y+.05;s.z=p.z;}}
    if(!s.on||!view){hide(i);continue;}
    draw(i,s,view);live++;
   }
   if(!live){if(mesh.isEnabled(false))mesh.setEnabled(false);return;}
   mesh.updateVerticesData('position',positions,false,false);mesh.updateVerticesData('cue',cues,false,false);mesh.updateVerticesData('look',looks,false,false);
   if(ready&&!mesh.isEnabled(false))mesh.setEnabled(true);
  },
  reset(){for(let i=0;i<N;i++){const s=slots[i];s.on=false;s.held=false;s.target=null;s.last=null;s.follow=null;hide(i);}live=0;if(!mesh.isDisposed())mesh.setEnabled(false);},
  dispose(){if(disposed)return;this.reset();disposed=true;mesh.material?.dispose();mesh.dispose();},
  inspect:()=>({live,ready,...stats,slots:slots.filter(row=>row.on).map(row=>({kind:row.kind,age:row.age}))}),
 };
}
