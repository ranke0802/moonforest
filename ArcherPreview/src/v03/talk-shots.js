// A talk is told as chapter 2's scenes are (0.4, user 2026-12-24: "1장에서도 2장과 마찬가지로 컷씬 재생 시 대사 출력 방식 교체"): the
// camera stands in the world on whoever speaks, and the words are a caption at the foot (v03.css), with no box and no painting of
// the speaker. This file is the camera of a talk with somebody who stands there: story.js interact().
//
// A shot belongs to a speaker, not to a line: over the listener's shoulder, from the head to about the waist, never a tight face.
// The eye is nearly on the line between the two, just beside the listener's head, level with the face: the speaker looks a little past
// the lens. Every eye of one talk is on the same side of the line between the two (180°). A cut where the speaker changes; inside a shot a
// slow push. A longer talk begins with both of them from the side.
//
// Only a clean picture is taken: a place for the eye that can be walked up to, no wall or trunk between it and the speaker, nobody
// else in the way. Where there is none (a narrow place, in the saddle) nothing is moved and the play's own camera stays: the words
// are a caption all the same. Whatever ends the talk, end() gives the camera back as it was, number for number.
//
// Nothing is made per frame: update() writes the camera and one held point (main.js follows it exactly, `cameraFocus`).
import {reducedMotion} from './accessibility.js';
import {askew} from './party/stage-lens.js';

// gap: how far apart the two stand, metres. single/two: the eye behind the listener (back) or off the middle (off), beside the
// line (side), each in the order they are tried. drop: the point looked at, below the top of the head. eye: the eye's own height
// below that of the speaker's head. near: nobody nearer to the eye; clear: nor to the way it looks. push: share of the way in.
export const TALK=Object.freeze({
 gap:Object.freeze([1.4,1.8]),
 single:Object.freeze([[.34,.52],[.55,.56],[.18,.50],[.85,.62],[.34,.38],[1.05,.46]].map(row=>Object.freeze(row))),
 two:Object.freeze([2.75,3.1,2.45]),
 // turn: radians off his own front from which somebody who sits is still talked to. fov: the play's lens (world.js).
 turn:.5,fov:.65,
 // Who is with them and speaks too: [along the line, across it on the far side] from the hero; and how near his face is seen, from between the two.
 third:Object.freeze([[.25,1.2],[-.05,1.3],[.5,1.15],[.25,1.5],[-.35,1.15]].map(row=>Object.freeze(row))),
 thirdEye:Object.freeze([[1.35,0],[1.35,.2],[1.35,-.2],[1.2,0],[1.55,0],[1.2,.25],[1.2,-.25]].map(row=>Object.freeze(row))),
 drop:.46,eye:.10,twoDrop:.52,twoEye:.16,near:.42,clear:.34,shoulder:.20,aside:.16,push:.05,seconds:8,room:.10,opening:4,
});
// A near face is seen from before it, by the one rule of chapter 2's scenes (party/stage-lens.js). They face each other.
const slanted=(who,other,x,z)=>askew({role:null,head:{x:who.x,y:0,z:who.z},face:Math.atan2(other.x-who.x,other.z-who.z)},{x,y:0,z},TALK.fov);
// How near (x,z) comes to the way from a to b.
const beside=(x,z,ax,az,bx,bz)=>{const vx=bx-ax,vz=bz-az,k=Math.max(0,Math.min(1,((x-ax)*vx+(z-az)*vz)/(vx*vx+vz*vz||1)));return Math.hypot(ax+vx*k-x,az+vz*k-z);};

// Where the eye may be for `who` heard by `other`, on side s of the line hero → partner. others: [{x,z}] who else is about.
// Returns the first clean place {x,z}, or null.
export function singleEye(who,other,sign,{clear,others=[]}){
 const d=Math.hypot(who.x-other.x,who.z-other.z)||1,ux=(who.x-other.x)/d,uz=(who.z-other.z)/d;
 for(const [back,side] of TALK.single){
  // The same half of the ground for both: the way across is that of the line hero → partner, whoever is seen.
  const x=other.x-ux*back+sign.x*side,z=other.z-uz*back+sign.z*side;if(slanted(who,other,x,z)||!clear(who,{x,z}))continue;
  if(beside(other.x,other.z,x,z,who.x,who.z)<TALK.shoulder)continue;
  let free=true;for(const one of others)if(Math.hypot(one.x-x,one.z-z)<TALK.near||beside(one.x,one.z,x,z,who.x,who.z)<TALK.clear){free=false;break;}
  if(free)return {x,z};
 }
 return null;
}
export function twoEye(a,b,sign,{clear,others=[]}){
 const mx=(a.x+b.x)/2,mz=(a.z+b.z)/2;
 for(const off of TALK.two){
  const x=mx+sign.x*off,z=mz+sign.z*off;if(slanted(a,b,x,z)||slanted(b,a,x,z)||!clear(a,{x,z})||!clear(b,{x,z}))continue;
  let free=true;for(const one of others)if(Math.hypot(one.x-x,one.z-z)<TALK.near||beside(one.x,one.z,x,z,mx,mz)<TALK.clear+.25){free=false;break;}
  if(free)return {x,z};
 }
 return null;
}

// people(): who else stands about, [{x,z,name}] (the story's cast, the one beside the hero); heroName(): what the played one is
// called in the lines ('나', '엘레나', '요아힘').
// third(): who is with the hero and may speak in the talk, {id,name,height} or null; stand(spot): he goes there ({x,z,yaw,at: whom he
// looks at}), null: he is free again. Until 2026-12-24 his words were heard over the innkeeper's face ("…둘이 타도 됩니다").
export function createTalkShots({api,people=()=>[],heroName=()=>'나',heroHeight=()=>1.7,third=()=>null,stand=()=>false,reduced=reducedMotion}){
 const focus={x:0,y:0,z:0,snap:true};
 let talk=null,saved=null,shot='',time=0,alpha=0,beta=0,radius=0;
 const ground=(x,z)=>api.world?.terrain?.heightAt?.(x,z)??0;
 function clear(from,to){
  const nav=api.world?.navigation;try{if(nav?.segmentClear?.({x:from.x,y:0,z:from.z},{x:to.x,y:0,z:to.z},TALK.room,true)===false)return false;}catch{/* open ground */}
  return true;
 }
 function write(camera){
  const k=reduced()?0:TALK.push*Math.min(1,time/TALK.seconds);
  camera.alpha=alpha;camera.beta=beta;camera.radius=radius*(1-k);camera.inertialAlphaOffset=camera.inertialBetaOffset=camera.inertialRadiusOffset=0;
 }
 // From an eye {x,z} at height ey to the point looked at.
 function look(name,eye,ey,tx,ty,tz){
  const camera=api.world?.camera;if(!camera)return;
  const dx=eye.x-tx,dy=ey-ty,dz=eye.z-tz,r=Math.hypot(dx,dy,dz)||1;focus.x=tx;focus.y=ty;focus.z=tz;
  alpha=Math.atan2(dz,dx);beta=Math.acos(Math.max(-1,Math.min(1,dy/r)));radius=r;time=0;shot=name;
  camera.lowerRadiusLimit=Math.min(saved.lower??.3,.3);camera.upperRadiusLimit=Math.max(saved.upper??0,8);camera.upperBetaLimit=Math.max(saved.betaUpper??0,1.7);camera.minZ=Math.min(saved.minZ??.1,.1);write(camera);
 }
 // Where he who is with them stands, and from where his face is seen, or null.
 function besides(me,partner,sign,others){
  const d=Math.hypot(partner.x-me.x,partner.z-me.z)||1,ux=(partner.x-me.x)/d,uz=(partner.z-me.z)/d,at={x:(me.x+partner.x)/2,z:(me.z+partner.z)/2},all=[me,partner,...others];
  for(const [along,across] of TALK.third){
   const x=me.x+ux*along-sign.x*across,z=me.z+uz*along-sign.z*across;if(api.world?.navigation?.free?.({x,z},.32)===false||!clear(me,{x,z})||all.some(one=>Math.hypot(one.x-x,one.z-z)<.7))continue;
   const yaw=Math.atan2(at.x-x,at.z-z);
   for(const [far,turn] of TALK.thirdEye){
    const eye={x:x+Math.sin(yaw+turn)*far,z:z+Math.cos(yaw+turn)*far};if(!clear({x,z},eye)||all.some(one=>Math.hypot(one.x-eye.x,one.z-eye.z)<TALK.near||beside(one.x,one.z,eye.x,eye.z,x,z)<TALK.clear))continue;
    return {x,z,yaw,at,eye};
   }
  }
  return null;
 }
 // facing: the way somebody sits who does not turn round for a talk, or null. guest: the id of who is with them and has words too.
 function plan(partner,facing=null,guest=null){
  const hero=api.getPlayer?.()?.position;if(!hero||!partner)return null;
  let dx=partner.x-hero.x,dz=partner.z-hero.z;const d=Math.hypot(dx,dz);if(!(d>.2))return null;
  // She comes round to where his face is.
  let round=false;if(facing!==null){const off=Math.atan2(-dx,-dz)-facing,by=Math.atan2(Math.sin(off),Math.cos(off));if(Math.abs(by)>TALK.turn){const to=facing+Math.sign(by)*TALK.turn;dx=-Math.sin(to)*d;dz=-Math.cos(to)*d;round=true;}}
  const ux=dx/d,uz=dz/d,gap=Math.max(TALK.gap[0],Math.min(TALK.gap[1],d)),others=people().filter(one=>one&&(guest===null||one.id!==guest)&&Math.hypot(one.x-partner.x,one.z-partner.z)>.3&&Math.hypot(one.x-hero.x,one.z-hero.z)>.3);
  // Nearer or a step back, if there is ground for it and nobody on it.
  let me={x:hero.x,z:hero.z};if(round||Math.abs(gap-d)>.04){const to={x:partner.x-ux*gap,z:partner.z-uz*gap};if(clear(hero,to)&&api.world?.navigation?.free?.(to,.35)!==false&&!others.some(one=>Math.hypot(one.x-to.x,one.z-to.z)<.6))me=to;else if(round||d<1||d>2.8)return null;}
  const base=api.world?.camera,side=base?Math.sign(Math.sin(base.alpha)*ux-Math.cos(base.alpha)*uz)||1:1;let best=null;
  // The side the player already looks from, unless the other one has more room.
  for(const s of [side,-side]){
   const sign={x:-uz*s,z:ux*s},opts={clear,others},them=singleEye(partner,me,sign,opts),her=singleEye(me,partner,sign,opts),both=twoEye(me,partner,sign,opts),score=(them?4:0)+(her?2:0)+(both?1:0);
   if(them&&(!best||score>best.score))best={score,them,her,both,sign};if(score===7)break;
  }
  return best&&{...best,me,yaw:Math.atan2(ux,uz),guest:guest!==null?besides(me,partner,best.sign,others):null};
 }
 return {
  // member: {npc, visual:{position,height}}. Returns whether the camera went there; false: the play's own view stays.
  // names: who speaks in this talk.
  begin(member,names=null){
   if(talk?.member===member)return true;if(talk)this.end();
   const camera=api.world?.camera,at=member?.visual?.position,actor=api.getPlayer?.();
   if(!camera||!Number.isFinite(camera.radius)||!Number.isFinite(camera.alpha)||!at||!actor?.position||api.world?.riding?.active||api.world?.firstPerson?.active)return false;
   const partner={x:at.x,z:at.z},mate=names?third():null,guest=mate&&names.includes(mate.name)?mate:null,made=plan(partner,member.visual.seated===true?member.npc?.yaw??0:null,guest?.id??null);if(!made)return false;
   if(made.guest&&stand(made.guest)===false)made.guest=null;
   talk={member,partner,...made,guestName:made.guest?guest.name:null,guestTall:guest?.height??1.8,height:member.visual.height??1.7,tall:heroHeight()??1.7,lines:0};
   saved={camera,radius:camera.radius,beta:camera.beta,alpha:camera.alpha,upper:camera.upperRadiusLimit,lower:camera.lowerRadiusLimit,betaUpper:camera.upperBetaLimit,minZ:camera.minZ};
   if(made.me.x!==actor.position.x||made.me.z!==actor.position.z){actor.position.x=made.me.x;actor.position.z=made.me.z;api.world?.terrain?.place?.(actor.position);}
   if(actor.rotation)actor.rotation.y=made.yaw+(api.forwardYaw?.()??0);
   shot='';this.on('them');return true;
  },
  // name: 'them' the one talked to, 'hero', 'two' both, 'guest' who is with them.
  on(name){
   if(!talk||name===shot)return;const {me,partner,sign}=talk;
   if(name==='two'&&talk.both){const y=(ground(me.x,me.z)+ground(partner.x,partner.z))/2+Math.max(talk.height,talk.tall);look('two',talk.both,y-TALK.twoEye,(me.x+partner.x)/2,y-TALK.twoDrop,(me.z+partner.z)/2);return;}
   if(name==='guest'){const one=talk.guest,y=ground(one.x,one.z)+talk.guestTall;look('guest',one.eye,y-TALK.eye,one.x,y-TALK.drop,one.z);return;}
   const hero=name==='hero'&&!!talk.her,who=hero?me:partner,eye=hero?talk.her:talk.them,y=ground(who.x,who.z)+(hero?talk.tall:talk.height);
   if(hero===(shot==='hero')&&shot&&shot!=='two'&&shot!=='guest')return;
   // A little off the middle, to the side the speaker looks from: the room is before the face.
   look(hero?'hero':'them',eye,y-TALK.eye,who.x+sign.x*TALK.aside,y-TALK.drop,who.z+sign.z*TALK.aside);
  },
  // A line stands there: who says it, its number and how many there are.
  line(who,index=0,total=1){
   if(!talk)return;const name=who==='나'||who===heroName()?'hero':who===talk.member.npc?.name||!who?'them':talk.guest&&who===talk.guestName?'guest':null;
   if(index===0&&total>=TALK.opening&&talk.both&&name!==null){this.on('two');return;}
   // Somebody else (a voice from beside): the picture stays.
   if(name)this.on(name);
  },
  update(dt){
   if(!talk)return;const camera=api.world?.camera;if(camera!==saved.camera){if(talk.guest)stand(null);talk=saved=null;shot='';return;}
   if(dt>0)time+=dt;write(camera);
  },
  end(){
   if(!talk){saved=null;return;}const was=saved,camera=api.world?.camera;if(talk.guest)stand(null);talk=null;saved=null;shot='';
   if(!was||camera!==was.camera)return; // another map has its own
   camera.lowerRadiusLimit=was.lower;camera.upperRadiusLimit=was.upper;camera.upperBetaLimit=was.betaUpper;camera.minZ=was.minZ;camera.radius=was.radius;camera.beta=was.beta;camera.alpha=was.alpha;
  },
  get active(){return !!talk;},get cameraFocus(){return talk?focus:null;},get shot(){return shot||null;},
  inspect:()=>talk?{shot,alpha:+alpha.toFixed(2),beta:+beta.toFixed(2),radius:+radius.toFixed(2),me:talk.me,both:!!talk.both,her:!!talk.her,guest:talk.guest?{x:talk.guest.x,z:talk.guest.z}:null}:null,
 };
}
