// The light of an apprentice saint (0.4, chapter 2): bolts that fly to a foe, the lance, what gathers in her hand and what
// bursts where one lands; rings on the ground (healing, the change of who is played). After her fall the same light is
// the witch's: violet and crimson on black.
//
// This file knows where everything is and what it strikes; how it is painted is in party-light.js (all that flies) and
// party-circle.js (the circles on the ground and at the hand, marks). Each is one mesh and one draw call while in use.
// The figure a tap has (a spear; a spear and two feathers that close on the foe; two that cross) is looks only: the bolt
// that strikes is the same one on the same way.
// Fixed pools, no allocation per frame. Scene-scoped: prepared when the party forms (behind the arrival cover),
// reset() on map leave, dispose() with the party.
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {prepareModelShaders} from '../../boss-shader-warmup.js';
import {applyHitFlash} from '../../hit-feedback.js';
import {reducedMotion} from '../accessibility.js';
import {acquireVfxAtlas,releaseVfxAtlas} from '../vfx-atlas.js';
import {acquireRuneStrip,releaseRuneStrip} from '../vfx-runes.js';
import {SIGN,createPartyCircles} from './party-circle.js';
import {LIGHT,createPartyLight} from './party-light.js';
import {createVolley} from './party-volley.js';

export const MAGIC=Object.freeze({rays:12,ray:Object.freeze({speed:54,life:.42,radius:.30,long:12.5,wide:.20,fade:.17}),bolts:8,slots:20,motes:72,bolt:Object.freeze({speed:17,turn:5.5,life:1.5,radius:.42,size:.34}),lance:Object.freeze({speed:24,turn:3.2,life:1.4,radius:.62,size:.62})});
// Looks: half length and half width of a bolt's head, metres of trail, its half width, metres between two points of its
// way, seconds the trail stays after the bolt; ring: metres between the rings a lance pushes out.
const LOOK=Object.freeze({
 bolt:Object.freeze({long:.66,wide:.34,trail:2.3,band:.15,gap:.1,fade:.20}),
 lance:Object.freeze({long:1.05,wide:.50,trail:9.5,band:.34,gap:.5,fade:.38,ring:2.7}),
});
// The light that goes over at a change of hands: seconds in all and on the way, threads, pieces of each, half width in metres.
const PASS=Object.freeze({seconds:.58,over:.42,threads:5,pieces:16,band:.060});
// Heights over the two points at which its threads leave and arrive (from, and more for each thread), and how wide they bow: from one body to
// the other; from her hands to a wound (send()), whose own height the points have.
const BODIES=Object.freeze({seconds:PASS.seconds,over:PASS.over,a:.86,ai:.16,b:1.16,bi:.03,wide:1}),WOUND=Object.freeze({seconds:1.05,over:.80,a:-.04,ai:.03,b:-.06,bi:.035,wide:.62}),CROSSES=3;
const KIND=Object.freeze({bolt:LIGHT.shard,burst:LIGHT.burst,ring:LIGHT.ring,charge:LIGHT.glow,strike:LIGHT.strike,shock:LIGHT.shock}),SPARK=0,FEATHER=1,SPLINTER=2,POINTS=26,NODES=64,TAU=Math.PI*2;

const hitSpec={id:'party',damage:0,heavy:false,stun:.11,interruptsBoss:false},push=new Vector3();
// One blow of a companion on a foe, through the foe's own brain and callbacks (numbers, sounds, defeat, rewards),
// like the sword's crescent (sword-wave.js). onBefore/onAfter bracket it so hit feel can tell it from the player's.
// hands (party-blow.js): in chapter 2 how far the foe gives and whether it is broken off is one rule; share: of its push.
// quiet: no number and nothing of the player's own feel of a blow (a villager's, militia/militia.js).
export function strikeFoe(foe,{damage,heavy=false,stun=.11,x=0,z=0,force=3.2,share=1,keep=false,quiet=false,rain=false}={}){
 const brain=foe?.brain;
 if(!foe?.active||!(brain?.hp>0)||!(damage>0))return 'missed';
 if(brain.defense)return brain.defense==='block'?'blocked':'passed';
 hitSpec.damage=Math.max(1,Math.round(damage));hitSpec.heavy=heavy;hitSpec.stun=stun;
 const hands=foe.combat?.hands??null;
 if(!brain.hit(hands?hands.take(foe,hitSpec,{heavy,keep}):hitSpec))return 'passed';
 const alive=brain.hp>0;
 if(hands){if(alive)hands.shove(foe,x,z,heavy,share);}
 else if(alive&&foe.world?.heavyImpacts?.wave)foe.world.heavyImpacts.wave(foe,push.set(x,0,z),heavy);
 else if(alive&&brain.mode!=='down'&&!brain.unflinching)foe.knockVelocity?.set(x*force,0,z*force);
 if(alive)foe.animator?.reactToHit?.();
 // A ray among many: the body only glimmers, or it would stand there white for a whole second (party-volley.js).
 if(rain&&!heavy)brain.flash=Math.min(brain.flash,brain.flashDuration*.3);
 foe.hitCount=(foe.hitCount??0)+1;applyHitFlash(foe.asset?.meshes,brain.flash,brain.flashDuration);
 foe.lastHit='동료의 공격';
 if(!quiet)foe.onDamage?.(foe.damageNumberPosition?.()??foe.actor.position,hitSpec.damage,false,'enemy',0,false,foe);foe.onChange?.(foe);
 return 'hit';
}
export const foeChest=(foe,out)=>{const p=foe.actor.position;out.x=p.x;out.y=p.y+(foe.attackBodyHeight??1.5)*.58;out.z=p.z;return out;};
export const foeRadius=foe=>Math.max(.3,foe.bodyRadius??foe.config?.radius??foe.radius??.45);

export function createPartyMagic({scene,camera=()=>scene.activeCamera,encounters=()=>null,navigation=()=>null,ground=()=>NaN,onHit=()=>{},onSound=()=>{},prepare=prepareModelShaders,calm=reducedMotion,warned=()=>false}){
 const N=MAGIC.slots,M=MAGIC.motes,atlas=acquireVfxAtlas(scene),light=createPartyLight({scene,atlas}),circles=createPartyCircles({scene,ground,atlas,runes:acquireRuneStrip(scene),calm,warned});
 let ready=false,disposed=false,live=0,serial=0,noise=.37;
 const preparation=Promise.resolve(prepare({meshes:[light.mesh,circles.mesh]},{includeInstanceVariants:false,keepPrograms:true})).then(()=>{ready=!disposed;}).catch(error=>{if(!disposed&&!scene.isDisposed)console.warn('[MoonForest 0.4] party magic preparation',error);});
 const slot=()=>({on:false,held:false,kind:0,dark:0,age:0,seconds:1,seed:0,size:1,strength:1,x:0,y:0,z:0,vx:0,vy:0,vz:0,follow:null,turn:0});
 const slots=Array.from({length:N},slot),threat={id:0,heavy:false,seconds:0};
 // way: where it has been (x, y, z, metres flown), a ring of the last points; what is left of it fades after the bolt.
 const bolts=Array.from({length:MAGIC.bolts},()=>({...slot(),target:null,damage:0,heavy:false,pierce:0,last:null,rule:null,look:null,figure:0,small:false,way:new Float32Array(POINTS*4),points:0,head:0,flown:0,span:9,rung:0,fade:0}));
 // The rays of a volley (party-volley.js): straight, quick, each ends in whoever it meets.
 const rays=Array.from({length:MAGIC.rays},()=>({on:false,x:0,y:0,z:0,ox:0,oy:0,oz:0,vx:0,vy:0,vz:0,age:0,fade:0,damage:0,dark:0,seed:0,first:false,last:false,id:0,passed:null,rule:MAGIC.ray,heavy:false,small:true}));
 const volley=createVolley({foes:encounters,chest:(foe,out)=>foeChest(foe,out),sees:foe=>{const nav=navigation(),c=circles.casters[0];from.x=c.x;from.z=c.z;return !nav?.segmentClear||nav.segmentClear(from,foe.actor.position,0,true)!==false;},circles,shoot:r=>shootRay(r)});
 const orbs=[0,1].map(()=>({on:false,x:0,y:0,z:0,t:0,dark:0,quiet:0,due:0,age:0}));
 const motes=Array.from({length:M},()=>({on:false,age:0,seconds:1,x:0,y:0,z:0,vx:0,vy:0,vz:0,ox:0,oy:0,oz:0,size:.1,fall:0,drag:1,shape:0,dark:0,seed:0,orb:-1}));let mote=0;
 const from={x:0,y:0,z:0},to={x:0,y:0,z:0},aim={x:0,y:0,z:0},eye=new Vector3(),right=new Vector3(),up=new Vector3(),dir=new Vector3(),screen=new Vector3(),nodes=new Float32Array(NODES*4);
 // Light on its way from the one to the other (pass()).
 const crosses=Array.from({length:CROSSES},()=>({on:false,t:0,dark:0,seed:0,shed:false,way:BODIES,ax:0,ay:0,az:0,bx:0,by:0,bz:0}));
 function over(way,a,b,dark){let c=crosses[0];for(const row of crosses)if(!row.on){c=row;break;}else if(row.t>c.t)c=row;c.on=true;c.t=0;c.dark=dark;c.shed=false;c.way=way;c.seed=roll();c.ax=a.x;c.ay=a.y;c.az=a.z;c.bx=b.x;c.by=b.y;c.bz=b.z;}
 const flash={t:0,x:0,y:0,z:0,r:1,dark:0},stats={cast:0,hits:0,kills:0};
 // Looks only, so never the game's own dice.
 const roll=()=>(noise=(noise*97.13+.4177)%1);
 const oldest=(list,free)=>{let pick=null;for(let i=0;i<list.length;i++){const row=list[i];if(free(row))return row;if(!row.held&&(!pick||row.age/row.seconds>pick.age/pick.seconds))pick=row;}return pick??list[0];};
 const idle=row=>!row.on,spent=row=>!row.on&&row.fade<=0;
 function start(s,kind){s.on=true;s.held=false;s.kind=kind;s.age=0;s.seed=(++serial*.618034)%1;s.follow=null;s.strength=1;s.turn=0;return s;}
 const take=kind=>start(oldest(slots,idle),kind);
 function burst(x,y,z,{size=.8,dark=0,seconds=.34}={}){const s=take(KIND.burst);s.x=x;s.y=y;s.z=z;s.size=size;s.dark=dark;s.seconds=seconds;return s;}
 function spray(shape,x,y,z,vx,vy,vz,size,seconds,fall,drag,dark){
  const m=motes[mote];mote=(mote+1)%M;m.on=true;m.age=0;m.orb=-1;m.x=x;m.y=y;m.z=z;m.vx=vx;m.vy=vy;m.vz=vz;m.shape=shape;m.size=size;m.seconds=seconds;m.fall=fall;m.drag=drag;m.dark=dark;m.seed=roll();return m;
 }
 // Where light struck: the cross of light, sparks thrown on, feathers (splinters of the dark) that take their time, a mark
 // on the ground under it.
 function strike(x,y,z,s,floor,strength=1){
  const heavy=s.heavy,dark=s.dark,few=(s.small?.6:1)*(calm()?.5:1),flat=Math.hypot(s.vx,s.vz)||1,bx=s.vx/flat,bz=s.vz/flat,f=take(KIND.strike);
  f.x=x;f.y=y;f.z=z;f.size=(heavy?1.75:1.15)*(s.small?.8:1)*strength;f.seconds=heavy?.44:.32;f.dark=dark;f.turn=heavy?1:0;
  for(let i=0,n=Math.round((heavy?15:8)*few);i<n;i++){const a=(roll()-.5)*2.7,c=Math.cos(a),q=Math.sin(a),v=(heavy?4.6:3.4)*(.55+roll()*.9);spray(SPARK,x,y,z,(bx*c+bz*q)*v,(roll()-.22)*(heavy?5.2:3.9),(bz*c-bx*q)*v,heavy?.085:.066,.26+roll()*.24,-9,2.6,dark);}
  for(let i=0,n=Math.round((heavy?8:4)*few);i<n;i++){const a=roll()*TAU,c=Math.cos(a),q=Math.sin(a),v=.7+roll()*(heavy?1.8:1.1);spray(dark?SPLINTER:FEATHER,x+q*.12,y+roll()*.2,z+c*.12,q*v,.7+roll()*1.5,c*v,(heavy?.17:.135)*(.8+roll()*.4),.65+roll()*.45,dark?-3.6:-1.7,1.7,dark);}
  if(Number.isFinite(floor)&&y-floor<2.4){circles.strike(x,floor,z,{radius:(heavy?1.6:.95)*(s.small?.8:1),seconds:heavy?1.05:.6,heavy,dark});flash.t=heavy?.22:.14;flash.x=x;flash.y=floor;flash.z=z;flash.r=heavy?2.8:1.7;flash.dark=dark;}
 }
 // The live foe a step crossed, nearest first.
 const met=(s,bx,by,bz)=>{rayWay.x=s.x;rayWay.y=s.y;rayWay.z=s.z;rayWay.last=s.passed;return crossed(rayWay,bx,by,bz);},rayWay={x:0,y:0,z:0,last:null,rule:MAGIC.ray};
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
  s.x+=s.vx*speed*dt;s.y+=s.vy*speed*dt;s.z+=s.vz*speed*dt;s.flown+=speed*dt;
  const foe=crossed(s,bx,by,bz);
  if(foe){
   foeChest(foe,aim);const flat=Math.hypot(s.vx,s.vz)||1,result=onHit(foe,{damage:s.damage,heavy:s.heavy,stun:s.heavy?.3:.12,x:s.vx/flat,z:s.vz/flat});
   // She was not there any more (a roll, party-rival.js): it flies on.
   if(result==='evaded'){s.last=foe;s.target=null;return;}
   const skin=foeRadius(foe)*.8;strike(aim.x-s.vx*skin,aim.y,aim.z-s.vz*skin,s,ground(aim.x,aim.z));stats.hits++;if(!(foe.brain?.hp>0))stats.kills++;
   onSound(s.heavy?'burst-heavy':'burst',s.small);s.last=foe;s.damage*=.7;
   if(result==='blocked'||s.pierce--<=0){land(s);return;}
   s.target=null;
  }
  const floor=ground(s.x,s.z);from.x=bx;from.z=bz;to.x=s.x;to.z=s.z;
  const nav=navigation();
  if(Number.isFinite(floor)&&s.y<floor+.08||nav?.segmentClear&&!nav.segmentClear(from,to,.04,true)){strike(bx,by,bz,s,ground(bx,bz),.7);land(s);}
 }
 // ---- the rays of a volley ----
 function shootRay(r){
  let s=rays[0];for(const one of rays)if(!one.on&&one.fade<=0){s=one;break;}else if(one.age>s.age)s=one;
  s.on=true;s.age=0;s.fade=0;s.x=s.ox=r.x;s.y=s.oy=r.y;s.z=s.oz=r.z;s.damage=r.damage;s.dark=r.dark;s.first=r.first;s.last=r.last;s.id=r.id;s.passed=null;s.seed=roll();
  if(r.foe){foeChest(r.foe,aim);const dx=aim.x+(roll()-.5)*.34-r.x,dy=aim.y+(roll()-.5)*.42-r.y,dz=aim.z+(roll()-.5)*.34-r.z,d=Math.hypot(dx,dy,dz)||1;s.vx=dx/d;s.vy=dy/d;s.vz=dz/d;}
  else{const a=r.yaw+(roll()-.5)*.05,b=r.pitch-.02+(roll()-.5)*.05,c=Math.cos(b);s.vx=Math.sin(a)*c;s.vy=Math.sin(b);s.vz=Math.cos(a)*c;}
  circles.pour(0);const o=orbs[0];o.on=true;o.quiet=0;
  if(!calm())for(let i=0;i<2;i++){const v=5+roll()*4;spray(SPARK,s.x,s.y,s.z,s.vx*v+(roll()-.5)*2.6,(roll()-.4)*2.4,s.vz*v+(roll()-.5)*2.6,.04,.12+roll()*.1,-2,4,s.dark);}
  onSound('ray',r.n);
 }
 // Where one ends: a small star and what it throws up; the last one of a foe is seen as a blow.
 function prick(x,y,z,s,floor){
  if(s.last){s.heavy=true;s.small=true;strike(x,y,z,s,floor,.92);s.heavy=false;return;}
  const f=take(KIND.strike);f.x=x;f.y=y;f.z=z;f.size=.66+roll()*.18;f.seconds=.18;f.dark=s.dark;f.turn=0;
  if(!calm())for(let i=0;i<2;i++){const v=2.4+roll()*2.6,a=(roll()-.5)*2.4,c=Math.cos(a),q=Math.sin(a);spray(SPARK,x,y,z,-(s.vx*c+s.vz*q)*v,roll()*3,-(s.vz*c-s.vx*q)*v,.05,.18+roll()*.14,-8,2.6,s.dark);}
 }
 const rayBlow={damage:0,heavy:false,stun:.12,x:0,z:0,share:1,volley:0,rain:true,last:false};
 function stepRay(s,dt){
  s.age+=dt;if(!s.on){s.fade-=dt;return s.fade>0;}
  const bx=s.x,by=s.y,bz=s.z,go=MAGIC.ray.speed*dt;s.x+=s.vx*go;s.y+=s.vy*go;s.z+=s.vz*go;
  const foe=met(s,bx,by,bz);
  if(foe){
   foeChest(foe,aim);const flat=Math.hypot(s.vx,s.vz)||1,b=rayBlow;b.damage=s.damage;b.heavy=s.first||s.last;b.stun=b.heavy?.3:.12;b.x=s.vx/flat;b.z=s.vz/flat;b.share=s.last?1:.3;b.volley=s.id;b.last=s.last;
   const result=s.damage>0?onHit(foe,b):'hit';if(result==='evaded'){s.passed=foe;return true;}
   // On its skin, where the ray came in.
   const skin=foeRadius(foe)*.8,k=Math.max(0,(aim.x-bx)*s.vx+(aim.y-by)*s.vy+(aim.z-bz)*s.vz-skin);s.x=bx+s.vx*k;s.y=by+s.vy*k;s.z=bz+s.vz*k;
   prick(s.x,s.y,s.z,s,ground(s.x,s.z));stats.hits++;if(!(foe.brain?.hp>0))stats.kills++;onSound('prick',s.last);end(s);return true;
  }
  const floor=ground(s.x,s.z),nav=navigation();from.x=bx;from.z=bz;to.x=s.x;to.z=s.z;
  if(Number.isFinite(floor)&&s.y<floor+.05||nav?.segmentClear&&!nav.segmentClear(from,to,.04,true)){s.x=bx;s.y=by;s.z=bz;prick(bx,by,bz,s,ground(bx,bz));end(s);return true;}
  if(s.age>=MAGIC.ray.life)end(s);return true;
 }
 const end=s=>{s.on=false;s.fade=MAGIC.ray.fade;s.passed=null;};
 function drawRay(s){
  const R=MAGIC.ray,run=Math.hypot(s.x-s.ox,s.y-s.oy,s.z-s.oz),long=Math.min(R.long,run);if(long<.05)return;
  const t=s.on?0:1-s.fade/R.fade,tx=s.x-s.vx*long,ty=s.y-s.vy*long,tz=s.z-s.vz*long;dir.set(s.vx,s.vy,s.vz);
  eye.set(light.eye.x-(s.x+tx)/2,light.eye.y-(s.y+ty)/2,light.eye.z-(s.z+tz)/2);Vector3.CrossToRef(eye,dir,right);const l=right.length();if(l>1e-5)right.scaleInPlace(R.wide*(1-.5*t)/l);else right.set(0,R.wide,0);
  // One piece from where it left the circle to its head: faint there, bright here (party-light.js).
  const a=right.x,b=right.y,c=right.z;light.piece(s.x,s.y,s.z,a,b,c,long,1,tx,ty,tz,a*.7,b*.7,c*.7,0,0,LIGHT.beam,s.dark,t,1,s.seed);
 }
 // It is over: what it left in the air goes after it.
 function land(s){s.on=false;s.target=null;s.fade=s.look.fade;}
 function trace(s){
  if(s.points&&s.flown-s.way[s.head*4+3]<s.look.gap)return;
  s.head=(s.head+1)%POINTS;const o=s.head*4;s.way[o]=s.x;s.way[o+1]=s.y;s.way[o+2]=s.z;s.way[o+3]=s.flown;s.points=Math.min(POINTS,s.points+1);
 }
 // How far beside its way a strand of the figure is after m metres, across (axis 0) and up (1). Strand -1: on the way itself.
 function aside(s,strand,m,axis){
  if(strand<0)return 0;
  if(s.heavy){const a=.30*Math.min(1,m/1.4),w=m*2.1-light.clock*9+strand*Math.PI;return axis?Math.sin(w)*a:Math.cos(w)*a;}
  if(s.figure===1){const a=strand?Math.sin(Math.PI*Math.min(1,m/s.span)):0;return axis?a*.10:a*(strand===1?-.62:.62);}
  if(s.figure===2){const a=.27*Math.min(1,m/.8)*Math.max(0,Math.min(1,(s.span-m)/1.1)),w=m*2.3+strand*Math.PI;return axis?Math.sin(w)*a*.7:Math.cos(w)*a;}
  return 0;
 }
 // One strand from its head back along the way: a strip that keeps its width to the eye.
 function strand(s,which,length,band,kind,strength,t){
  const flat=Math.hypot(s.vx,s.vz)||1,sx=s.vz/flat,sz=-s.vx/flat,winds=which>=0&&(s.heavy||s.figure===2);let n=0,px=0,py=0,pz=0,pm=0;
  for(let i=-1;i<s.points;i++){
   let x=s.x,y=s.y,z=s.z,m=s.flown;if(i>=0){const o=((s.head-i+POINTS)%POINTS)*4;x=s.way[o];y=s.way[o+1];z=s.way[o+2];m=s.way[o+3];if(i===0&&s.flown-m<.02)continue;}
   // Between two points of the way the strand winds on: a bend every quarter of a metre, so that it stays a bend.
   const steps=n&&winds?Math.min(8,Math.ceil((pm-m)/.24)):1;let over=false;
   for(let j=1;j<=steps&&n<NODES;j++){
    let k=j/steps,at=pm+(m-pm)*k;if(n&&s.flown-at>length){k=Math.max(0,Math.min(1,(pm-s.flown+length)/Math.max(1e-4,pm-m)));at=s.flown-length;over=true;}
    if(!n){k=1;at=m;}const a=aside(s,which,at,0),b=aside(s,which,at,1),o=n*4;nodes[o]=px+(x-px)*k+sx*a;nodes[o+1]=py+(y-py)*k+b;nodes[o+2]=pz+(z-pz)*k+sz*a;nodes[o+3]=at;n++;if(over)break;
   }
   px=x;py=y;pz=z;pm=m;if(over||n>=NODES)break;
  }
  if(n<2)return;const reach=Math.max(.01,s.flown-nodes[(n-1)*4+3]);let wx=0,wy=0,wz=0;
  for(let i=0;i<n;i++){
   const o=i*4,h=Math.max(0,i-1)*4,q=Math.min(n-1,i+1)*4;dir.set(nodes[h]-nodes[q],nodes[h+1]-nodes[q+1],nodes[h+2]-nodes[q+2]);
   eye.set(light.eye.x-nodes[o],light.eye.y-nodes[o+1],light.eye.z-nodes[o+2]);Vector3.CrossToRef(eye,dir,right);const l=right.length();if(l>1e-5)right.scaleInPlace(band/l);else right.set(0,band,0);
   if(i)light.piece(nodes[o],nodes[o+1],nodes[o+2],right.x,right.y,right.z,nodes[o+3],1-(s.flown-nodes[o+3])/reach,nodes[h],nodes[h+1],nodes[h+2],wx,wy,wz,nodes[h+3],1-(s.flown-nodes[h+3])/reach,kind,s.dark,t,strength,s.seed+which*.31);
   wx=right.x;wy=right.y;wz=right.z;
  }
 }
 // The head of a bolt, turned to the eye. Flying straight away from the camera it keeps half its length, so that it
 // stays a spear and does not shrink to a dot.
 function headed(s,which,long,wide,strength){
  const flat=Math.hypot(s.vx,s.vz)||1,sx=s.vz/flat,sz=-s.vx/flat,m=s.flown,a=aside(s,which,m,0),b=aside(s,which,m,1),da=(aside(s,which,m+.1,0)-a)*10,db=(aside(s,which,m+.1,1)-b)*10,x=s.x+sx*a,y=s.y+b,z=s.z+sz*a;
  eye.set(light.eye.x-x,light.eye.y-y,light.eye.z-z);eye.normalize();dir.set(s.vx+sx*da,s.vy+db,s.vz+sz*da);dir.normalize();
  const along=Vector3.Dot(dir,eye);screen.set(dir.x-eye.x*along,dir.y-eye.y*along,dir.z-eye.z*along);const seen=screen.length();if(seen<.02)screen.set(0,1,0);else screen.scaleInPlace(1/seen);
  Vector3.CrossToRef(eye,screen,up);const l=long*Math.max(.56,seen);light.quad(x-screen.x*l*.35,y-screen.y*l*.35,z-screen.z*l*.35,screen.x*l,screen.y*l,screen.z*l,up.x*wide,up.y*wide,up.z*wide,LIGHT.shard,s.dark,s.age%1,strength,s.seed);
 }
 function drawBolt(s){
  const look=s.look,k=s.small?.78:1,t=s.on?0:1-s.fade/look.fade,strength=Math.min(1,s.age/.04);
  if(s.heavy){
   strand(s,-1,look.trail,look.band*k,LIGHT.ray,strength,t);for(let i=0;i<2;i++)strand(s,i,Math.min(look.trail,6.5),.085,LIGHT.trail,strength*.95,t);
   if(s.on){headed(s,-1,look.long*k,look.wide*k,strength);if(s.flown>=s.rung&&!calm()){s.rung=s.flown+look.ring;ringOut(s,0,.92,.34);}}
   return;
  }
  const count=s.figure===1?3:s.figure===2?2:1;
  for(let i=0;i<count;i++){const lesser=s.figure===2?.86:i?.66:1;strand(s,i,look.trail*(i&&s.figure===1?.8:1),look.band*lesser*k,LIGHT.trail,strength,t);if(s.on)headed(s,i,look.long*lesser*k,look.wide*lesser*k,strength);}
 }
 // A ring pushed out round the way of a lance, `ahead` metres before its point.
 function ringOut(s,ahead,size,seconds){const f=take(KIND.shock);f.x=s.x+s.vx*ahead;f.y=s.y+s.vy*ahead;f.z=s.z+s.vz*ahead;f.vx=s.vx;f.vy=s.vy;f.vz=s.vz;f.size=size;f.seconds=seconds;f.dark=s.dark;}
 function facing(x,y,z){eye.set(light.eye.x-x,light.eye.y-y,light.eye.z-z);eye.normalize();right.set(eye.z,0,-eye.x);const l=right.length()||1;right.scaleInPlace(1/l);Vector3.CrossToRef(right,eye,up);if(up.y<0)up.scaleInPlace(-1);}
 function drawSlot(s){
  const u=Math.min(1,s.age/s.seconds);let strength=s.strength;
  if(s.kind===KIND.ring){strength*=u<.7?1:1-(u-.7)/.3;light.quad(s.x,s.y,s.z,s.size,0,0,0,0,s.size,s.kind,s.dark,u,strength,s.seed,s.turn);return;}
  if(s.kind===KIND.shock){const flat=Math.hypot(s.vx,s.vz)||1;right.set(s.vz/flat,0,-s.vx/flat);dir.set(s.vx,s.vy,s.vz);Vector3.CrossToRef(dir,right,up);}
  else if(s.kind===KIND.strike){facing(s.x,s.y,s.z);
   // On the body, not in it.
   light.quad(s.x+eye.x*.4,s.y+eye.y*.4,s.z+eye.z*.4,right.x*s.size,right.y*s.size,right.z*s.size,up.x*s.size,up.y*s.size,up.z*s.size,s.kind,s.dark,u,strength,s.seed,s.turn);return;}
  else{facing(s.x,s.y,s.z);if(s.kind===KIND.burst||s.kind===KIND.charge&&!s.held)strength*=1-u*u;}
  light.quad(s.x,s.y,s.z,right.x*s.size,right.y*s.size,right.z*s.size,up.x*s.size,up.y*s.size,up.z*s.size,s.kind,s.dark,u,strength,s.seed,s.turn);
 }
 function stepOrb(o,who,dt){
  if(!o.on)return 0;o.age+=dt;if((o.quiet+=dt)>SIGN.hold.lost){o.on=false;return 0;}
  // Light comes to the hand from round about, and from the circle on the ground.
  if(!calm())for(o.due+=dt*(16+20*o.t);o.due>=1;o.due-=1){
   const m=spray(SPARK,o.x,o.y,o.z,0,0,0,.045+roll()*.03,.38+roll()*.22,0,0,o.dark),a=roll()*TAU,low=roll()<.55,r=low?1.0+roll()*.75:.55+roll()*.55;m.orb=who;m.ox=Math.sin(a)*r;m.oz=Math.cos(a)*r;m.oy=low?-1.05+roll()*.25:(roll()-.35)*1.1;
  }
  const size=.20+.20*o.t,beat=Math.max(0,Math.sin(o.age*7))*.5;facing(o.x,o.y,o.z);light.quad(o.x,o.y,o.z,right.x*size,right.y*size,right.z*size,up.x*size,up.y*size,up.z*size,LIGHT.orb,o.dark,o.t,Math.min(1,o.age/.08),who*.4,beat);
  // Once its first figure stands, thin veils of light rise from the circle's rim.
  if(o.t>.3){const c=circles.casters[who],r=c.radius*.93;for(let i=0;i<6;i++){const a=i/6*TAU+(calm()?0:o.age*.5),x=c.x+Math.sin(a)*r,z=c.z+Math.cos(a)*r,h=(.45+.95*Math.abs(Math.sin(i*2.4+o.age*1.7)))*o.t;light.piece(x,c.y+h,z,right.x*.13,right.y*.13,right.z*.13,h,0,x,c.y+.02,z,right.x*.13,right.y*.13,right.z*.13,0,1,LIGHT.trail,o.dark,0,.55*(o.t-.3)/.7,i*.17);}}
  return 1;
 }
 // One thread of the light that goes over, at s (0 the one, 1 the other): out.x/y/z. It leaves at a height of its own, bows up
 // and aside, winds a little round the others and ends in a small turn about the breast.
 function threadAt(c,i,s,out){
  const h=c.way,own=((i*.618+c.seed)%1)*2-1,dx=c.bx-c.ax,dz=c.bz-c.az,far=Math.hypot(dx,dz)||1,ux=dx/far,uz=dz/far,bow=Math.sin(Math.PI*s),turn=s*5.2+i*2.4+c.seed*6,wind=.07*bow+.02;
  // The turn about the other's breast: the last fifth of the way.
  const k=Math.max(0,(s-.80)/.20),a=k*4.4+i*1.26,round=(.19-.13*k)*Math.min(1,k*4);
  const from=h.a+h.ai*i,aside=(own*(.16*(1-s)+.30*bow)+Math.sin(turn)*wind)*h.wide,up=from+(h.b+h.bi*i-from)*s+bow*(.16+.17*Math.abs(own))*Math.min(1.6,.5+far*.3)*h.wide+Math.cos(turn)*wind;
  out.x=c.ax+dx*s-uz*aside+Math.sin(a)*round;out.y=c.ay+(c.by-c.ay)*s+up+Math.sin(a*.7)*round*.45;out.z=c.az+dz*s+ux*aside+Math.cos(a)*round;return out;
 }
 function stepPass(c,dt){
  const land=c.way.over;c.t+=dt;if(c.t>=c.way.seconds){c.on=false;return 0;}
  const count=calm()?2:PASS.threads;
  for(let i=0;i<count;i++){
   // Each lets go a moment after the one before it; the head slows as it arrives and the tail comes after.
   const t=(c.t-i*.026)/land;if(t<=0)continue;
   const head=1-Math.pow(1-Math.min(1,t),1.9),tail=Math.max(0,1-Math.pow(1-Math.max(0,Math.min(1,(t-.56)/.86)),1.7));if(head-tail<.015)continue;
   const band=PASS.band*(i===0?1.25:1-.10*i),strength=Math.min(1,t*6)*(i===0?1:.86);let px=0,py=0,pz=0,wx=0,wy=0,wz=0,pm=0;
   for(let j=0;j<=PASS.pieces;j++){
    const e=j/PASS.pieces,s=tail+(head-tail)*e;threadAt(c,i,s,aim);const x=aim.x,y=aim.y,z=aim.z;threadAt(c,i,Math.min(1,s+.02),to);dir.set(to.x-x,to.y-y,to.z-z);
    eye.set(light.eye.x-x,light.eye.y-y,light.eye.z-z);Vector3.CrossToRef(eye,dir,right);const l=right.length();if(l>1e-6)right.scaleInPlace(band/l);else right.set(0,band,0);
    const m=pm+(j?Math.hypot(x-px,y-py,z-pz):0);
    if(j)light.piece(x,y,z,right.x,right.y,right.z,m,e,px,py,pz,wx,wy,wz,pm,(j-1)/PASS.pieces,LIGHT.thread,c.dark,0,strength,i*.23+c.seed);
    px=x;py=y;pz=z;wx=right.x;wy=right.y;wz=right.z;pm=m;
   }
   // What shakes off it on the way.
   if(!calm()&&t<.95&&roll()<dt*22)spray(SPARK,px,py,pz,(roll()-.5)*.7,(roll()-.2)*.6,(roll()-.5)*.7,.022+roll()*.014,.22+roll()*.16,-2.2,2.2,c.dark);
  }
  if(!c.shed&&c.t>=land*.72){
   c.shed=true;for(let i=0,n=calm()?1:3;i<n;i++){const t=(i/n+c.seed)*TAU,x=Math.sin(t),z=Math.cos(t);spray(c.dark?SPLINTER:FEATHER,c.bx+x*.20,c.by+c.way.b+.09+roll()*.25,c.bz+z*.20,x*.55,.35+roll()*.35,z*.55,.075+roll()*.03,.55+roll()*.25,c.dark?-3.0:-1.3,2.0,c.dark);}
  }
  return 1;
 }
 function stepMote(m,dt){
  m.age+=dt;const u=m.age/m.seconds;if(u>=1){m.on=false;return 0;}
  let vx=m.vx,vy=m.vy,vz=m.vz;
  if(m.orb>=0){
   // Drawn in on a bend that tightens; quicker the nearer it is.
   const o=orbs[m.orb];if(!o.on){m.on=false;return 0;}
   const k=1-u*u*(3-2*u),w=(1-k)*1.9,c=Math.cos(w),q=Math.sin(w),x=o.x+(m.ox*c-m.oz*q)*k,z=o.z+(m.ox*q+m.oz*c)*k,y=o.y+m.oy*k;
   vx=m.age<=dt?-m.ox:x-m.x;vy=m.age<=dt?-m.oy:y-m.y;vz=m.age<=dt?-m.oz:z-m.z;m.x=x;m.y=y;m.z=z;const l=4/(Math.hypot(vx,vy,vz)||1);vx*=l;vy*=l;vz*=l;
  }else{const damp=Math.exp(-m.drag*dt);m.vx*=damp;m.vz*=damp;m.vy+=m.fall*dt;if(m.shape===FEATHER&&m.vy<-.9)m.vy=-.9;vx=m.vx;vy=m.vy;vz=m.vz;m.x+=vx*dt;m.y+=vy*dt;m.z+=vz*dt;}
  facing(m.x,m.y,m.z);let long=m.size,wide=m.size*.5;
  if(m.shape===SPARK){const speed=Math.hypot(vx,vy,vz);if(speed>.2){dir.set(vx/speed,vy/speed,vz/speed);const along=Vector3.Dot(dir,eye);right.set(dir.x-eye.x*along,dir.y-eye.y*along,dir.z-eye.z*along);const l=right.length();if(l>.05)right.scaleInPlace(1/l);else right.set(0,1,0);Vector3.CrossToRef(eye,right,up);long=m.size*(1.3+Math.min(3.2,speed*.6)*Math.max(.4,l));}}
  else{const a=m.seed*TAU+u*(m.shape===FEATHER?2.2:7)*(m.seed>.5?1:-1),c=Math.cos(a),q=Math.sin(a);dir.set(right.x*c+up.x*q,right.y*c+up.y*q,right.z*c+up.z*q);up.set(up.x*c-right.x*q,up.y*c-right.y*q,up.z*c-right.z*q);right.copyFrom(dir);}
  light.quad(m.x,m.y,m.z,right.x*long,right.y*long,right.z*long,up.x*wide,up.y*wide,up.z*wide,LIGHT.mote,m.dark,u,m.orb>=0?.9:1,m.seed,m.shape);return 1;
 }
 return {
  scene,stats,preparation,circles,light,get ready(){return ready;},get live(){return live;},
  // The circle of a quick attack: under the caster and at the hand. who: 0 the one played, 1 the companion.
  tap(who,at,yaw,hand,dark=0){return circles.tap(who,at,yaw,hand,dark);},
  // While an attack is held, every frame. down: seconds the button has been down.
  // The one played: with it the circles before her, one for each foe (party-volley.js). bare: without them.
  charge(who,at,yaw,hand,down,dark=0,bare=false){circles.charge(who,at,yaw,hand,down,dark);if(who===0&&!bare){circles.casters[0].hand=.40;volley.hold(hand,yaw,down,dark);}const o=orbs[who];if(!o.on){o.on=true;o.age=0;o.due=0;}o.x=hand.x;o.y=hand.y;o.z=hand.z;o.t=Math.max(0,Math.min(1,(down-SIGN.hold.from)/(SIGN.hold.stages[3]-SIGN.hold.from)));o.dark=dark;o.quiet=0;},
  // It comes to nothing.
  drop(who){circles.drop(who);orbs[who].on=false;if(who===0)volley.drop();},
  // The gathered light is let go: rays out of every circle in turn. worth(power 0..1, circles): damage of all of them together. Returns seconds.
  pour(worth){const seconds=volley.pour(worth);if(seconds)stats.cast++;return seconds;},
  get pouring(){return volley.pouring;},volley,
  // from: {x,y,z}; yaw: used when there is no foe to fly to.
  cast({from:at,yaw=0,target=null,damage=20,heavy=false,dark=0,spread=0,pierce=0,who=0}){
   const s=start(oldest(bolts,spent),KIND.bolt),rule=heavy?MAGIC.lance:MAGIC.bolt;s.x=at.x;s.y=at.y;s.z=at.z;s.rule=rule;s.look=heavy?LOOK.lance:LOOK.bolt;s.size=rule.size;s.seconds=rule.life;s.damage=damage;s.heavy=heavy;s.dark=dark;s.target=target;s.pierce=pierce;s.last=null;s.fade=0;
   s.points=0;s.head=0;s.flown=0;s.rung=1.1;s.small=who===1;s.figure=heavy||who===1?0:circles.casters[who].chain%3;s.span=9;
   if(target){foeChest(target,aim);const dx=aim.x-at.x,dy=aim.y-at.y,dz=aim.z-at.z,d=Math.hypot(dx,dy,dz)||1;s.vx=dx/d;s.vy=dy/d;s.vz=dz/d;s.span=Math.max(1.2,d);}else{s.vx=Math.sin(yaw);s.vy=-.03;s.vz=Math.cos(yaw);}
   if(spread){const a=spread,cos=Math.cos(a),sin=Math.sin(a),x=s.vx*cos+s.vz*sin;s.vz=s.vz*cos-s.vx*sin;s.vx=x;}
   trace(s);orbs[who].on=false;circles.loose(who,at,s.vx,s.vy,s.vz,heavy);
   if(!calm()){for(let i=0,n=heavy?10:who?3:5;i<n;i++){const a=(roll()-.5)*1.5,c=Math.cos(a),q=Math.sin(a),v=(heavy?5.5:3.6)*(.6+roll()*.8);spray(SPARK,at.x+s.vx*.25,at.y,at.z+s.vz*.25,(s.vx*c+s.vz*q)*v,(roll()-.4)*2.4,(s.vz*c-s.vx*q)*v,.06,.2+roll()*.16,-3,3.4,dark);}if(heavy)ringOut(s,.3,1.15,.36);}
   stats.cast++;return s;
  },
  burst,
  // The change of hands (user 2026-12-23: no circle on the ground for it, "너무 덩어리고 구림"): fine threads of light draw out of the
  // one, cross over in a bow, close round the breast of the other and are gone; two or three feathers fall there. a, b: {x,y,z}
  // on the ground. Drawn in stepPass(); nothing is made for it.
  pass(a,b,dark=0){
   over(BODIES,a,b,dark);
  },
  // Her healing on its way to somebody else (user 2026-12-25): the same threads, from her hands to the wound itself. a, b: the two points.
  // Resolves nothing: it is there after `reach` seconds.
  send(a,b,dark=0){over(WOUND,a,b,dark);},reach:WOUND.over,
  // A ring on the ground; follow(): the point it stays under.
  ring({x=0,y=0,z=0,radius=1.6,seconds=1,dark=0,follow=null,turn=0,strength=1}){const s=take(KIND.ring);s.x=x;s.y=y+.05;s.z=z;s.size=radius;s.seconds=seconds;s.dark=dark;s.follow=follow;s.turn=turn;s.strength=strength;return s;},
  // Light gathering at a point of a told scene; the caller moves and ends it.
  gather({dark=0}={}){const s=take(KIND.charge);s.seconds=1.1;s.size=.34;s.dark=dark;s.held=true;return s;},
  release(slot){if(slot){slot.on=false;slot.held=false;}},
  update(dt){
   if(disposed)return;live=0;const view=camera()?.globalPosition;light.begin(dt,view);let under=null;
   for(let i=0;i<bolts.length;i++){
    const s=bolts[i];if(!s.on){if(s.fade>0&&(s.fade-=dt)>0){if(view)drawBolt(s);live++;}continue;}
    s.age+=dt;if(s.age>=s.seconds)land(s);else{fly(s,dt);trace(s);if(s.on&&(!under||s.heavy&&!under.heavy||s.heavy===under.heavy&&s.age<under.age))under=s;}
    if(view)drawBolt(s);live++;
   }
   // The rays that are out first: a new one is seen at its circle before it goes.
   for(let i=0;i<rays.length;i++){const s=rays[i];if(!s.on&&s.fade<=0)continue;if(stepRay(s,dt)&&view)drawRay(s);live++;}
   {const was=volley.pouring;live+=volley.update(dt,!!calm());if(was&&!volley.pouring){const c=circles.casters[0];circles.loose(0,{x:c.hx,y:c.hy,z:c.hz},Math.sin(c.aim),0,Math.cos(c.aim),true);orbs[0].on=false;}}
   for(let i=0;i<N;i++){
    const s=slots[i];if(!s.on)continue;s.age+=dt;
    if(s.held)s.age=Math.min(s.age,s.seconds);else if(s.age>=s.seconds){s.on=false;s.follow=null;continue;}
    if(s.follow){const p=s.follow();if(p){s.x=p.x;s.y=p.y+.05;s.z=p.z;}}
    if(view)drawSlot(s);live++;
   }
   if(view)for(let i=0;i<CROSSES;i++)if(crosses[i].on)live+=stepPass(crosses[i],dt);
   for(let i=0;i<2;i++)live+=stepOrb(orbs[i],i,dt);
   for(let i=0;i<M;i++)if(motes[i].on)live+=stepMote(motes[i],dt);
   // Its light on the ground: for a moment where it struck, else under what flies.
   if(flash.t>0){flash.t-=dt;circles.pool(flash.x,flash.y,flash.z,flash.r,Math.max(0,Math.min(1,flash.t/.12)),flash.dark);}
   else if(under){const floor=ground(under.x,under.z);if(Number.isFinite(floor))circles.pool(under.x,floor,under.z,under.heavy?2.3:1.45,(under.heavy?.95:.6)*Math.max(0,1-(under.y-floor)/4)*(under.small?.7:1),under.dark);}
   const drawn=circles.update(dt,view);live+=drawn;
   if(circles.mesh.isEnabled(false)!==(drawn>0&&ready))circles.mesh.setEnabled(drawn>0&&ready);
   light.end(ready&&!!view);
  },
  reset(){for(const s of slots){s.on=false;s.held=false;s.follow=null;}for(const s of bolts){s.on=false;s.target=null;s.last=null;s.fade=0;s.points=0;}for(const s of rays){s.on=false;s.fade=0;s.passed=null;}volley.reset();for(const m of motes)m.on=false;for(const o of orbs)o.on=false;for(const c of crosses)c.on=false;flash.t=0;live=0;light.hide();circles.reset();},
  dispose(){if(disposed)return;this.reset();disposed=true;light.dispose();circles.dispose();releaseRuneStrip(scene);releaseVfxAtlas(scene);},
  // The first of the lights on their way to this foe: {id, heavy, seconds}, or null. The same object every time.
  coming(foe){
   let best=null;const p=foe?.actor?.position;if(!p)return null;
   for(const s of bolts){if(!s.on||s.last===foe||s.target&&s.target!==foe)continue;const dx=p.x-s.x,dz=p.z-s.z,d=Math.hypot(dx,dz);if(!s.target&&(dx*s.vx+dz*s.vz)/(d||1)<.9)continue;const seconds=d/s.rule.speed;if(!best||seconds<best.seconds){threat.id=s.seed;threat.heavy=s.heavy;threat.seconds=seconds;best=threat;}}
   return best;
  },
  inspect:()=>({live,ready,...stats,volley:{mode:volley.mode,circles:volley.count,left:volley.left,power:volley.power,rays:rays.filter(s=>s.on).length},quads:light.quads,signs:circles.casters.map(c=>({mode:c.mode,chain:c.chain,stage:c.stage,gone:c.gone,radius:c.radius,lines:[...c.lines],dark:c.dark})),slots:[...bolts,...slots].filter(row=>row.on).map(row=>({kind:row.kind,age:row.age,figure:row.figure??null}))}),
 };
}
