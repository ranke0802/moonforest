// Which way a blow comes from (0.4, 2026-12-22, user: "몬스터들 공격 방향, 플레이어가 인지하는 범위를 고려해서").
//
// While a foe winds up, the limb it will strike with is already drawn back to one side. That side, seen from the
// warrior, is the line of the blow: upper left/right, lower left/right, or straight on. The ring lights the guard
// that meets it, a red stroke stands in the air along the way it will go (foresight-fx.js), and a sword held that way
// turns the blow (sword-parry.js). The line is read from the attack's own clip (foresight-path.js), else from the pose.
//
// The pose needs a moment to form: the line is settled at SETTLE of the wind-up. What was read is kept per attack
// (LineBook), so from the second time on the same attack is marked as soon as it begins. An attack whose keys are
// written by hand (chapter-boss-attacks.js hits, chapter-enemy-brain.js profiles) says its line itself.
// No allocation per frame: one reading object per foe (foe.attackLine), refilled per attack.
import {tellState,unseen} from './attack-tells.js';
import {attackPath,pathLine} from './foresight-path.js';

export const LINES=Object.freeze(['center','high_left','high_right','low_left','low_right']);
// Direction of each line on the ring (x right, y up); the straight blow is met in the middle.
export const LINE_VECTOR=Object.freeze({center:Object.freeze([0,0]),high_left:Object.freeze([-.707,.707]),high_right:Object.freeze([.707,.707]),low_left:Object.freeze([-.707,-.707]),low_right:Object.freeze([.707,-.707])});
// The guard that is lit for a line (meisterhau-data.js sector ids).
export const LINE_GUARD=Object.freeze({center:'zwerch_hub',high_left:'ochs_left',high_right:'ochs_right',low_left:'pflug_left',low_right:'pflug_right'});
const GUARD_VECTOR=Object.freeze({zwerch_hub:[0,0],vom_tag:[0,1],ochs_right:[.707,.707],zwerch_right:[1,0],pflug_right:[.707,-.707],alber:[0,-1],pflug_left:[-.707,-.707],zwerch_left:[-1,0],ochs_left:[-.707,.707]});
// SETTLE: share of the wind-up after which the pose is read. SIDE / LOW: limb offset over body height.
export const READ=Object.freeze({settle:.42,side:.13,low:.47,range:9});

// A guard meets a line when it is the lit one or the one next to it: thumbs are not that exact.
export function guardMeetsLine(guardId,line){
 const a=GUARD_VECTOR[guardId],b=LINE_VECTOR[line];if(!a||!b)return false;
 if(line==='center')return guardId==='zwerch_hub';
 return a[0]*b[0]+a[1]*b[1]>=.7;
}
// side: metres to the warrior's right of the foe's middle; height: metres over its feet; body: its height in metres.
export function lineFor(side,height,body){
 const scale=Math.max(.4,body);
 if(Math.abs(side)<READ.side*scale)return 'center';
 return (height<READ.low*scale?'low_':'high_')+(side>0?'right':'left');
}
const kindOf=foe=>foe.regularWolfId??foe.kind??'foe';
// One name per attack: its authored move and pass, its action, or the clip.
export function attackKey(foe){
 const b=foe.brain;if(!b)return '';
 return kindOf(foe)+':'+(b.move?b.move.id+'#'+b.nextHit:b.action?.id??b.state??'');
}
const HANDS=['mixamorig:RightHand','mixamorig:LeftHand','Hand.R','Hand.L'],HEADS=['mixamorig:Head','Head','head'];
function bodyHeight(foe){
 const own=foe.attackBodyHeight;if(own>0)return own;
 let height=0;const base=foe.actor.position.y;
 for(const name of HEADS){const node=foe.nodes?.[name];if(node){height=node.getAbsolutePosition().y-base+.12;break;}}
 // A crouched first frame would shorten the body for good: only a plausible height is kept.
 if(!(height>.5))height=Math.max(1,(foe.radius??.55)*2.4);
 foe.attackBodyHeight=height;return height;
}
// The line written with the attack, when there is one.
export function writtenLine(foe,pass=foe.brain?.nextHit??0){
 const b=foe.brain,line=b?.move?b.move.hits?.[pass]?.line:b?.profile?.line;return LINES.includes(line)?line:null;
}
// The limb that will strike: the weapon's tip, the hand that is farthest from the middle, or the jaw.
const spot={x:0,y:0,z:0};
function strikingLimb(foe){
 if(foe.v02ContactParts&&foe.nodes){
  const names=foe.brain?.action?.contactParts;
  for(const part of foe.v02ContactParts){if(names&&!names.includes(part.name))continue;const node=foe.nodes[part.name];if(node){const p=node.getAbsolutePosition();spot.x=p.x;spot.y=p.y;spot.z=p.z;return true;}}
 }
 const tip=foe.weaponTipNode;
 if(tip&&!tip.isDisposed?.()){const p=tip.getAbsolutePosition();spot.x=p.x;spot.y=p.y;spot.z=p.z;return true;}
 let best=-1;const c=foe.actor.position;
 for(const name of HANDS){
  const node=foe.nodes?.[name];if(!node)continue;
  const p=node.getAbsolutePosition(),d=Math.hypot(p.x-c.x,p.z-c.z)+Math.max(0,p.y-c.y)*.35;
  if(d>best){best=d;spot.x=p.x;spot.y=p.y;spot.z=p.z;}
 }
 return best>=0;
}
export function readLine(foe,player){
 if(!foe?.actor?.position||!player||!strikingLimb(foe))return null;
 const c=foe.actor.position,fx=c.x-player.x,fz=c.z-player.z,d=Math.hypot(fx,fz);if(d<1e-3)return 'center';
 // Right of the warrior facing the foe (right-handed scene: forward (x,z) has its right at (-z,x)).
 const side=(spot.x-c.x)*(-fz/d)+(spot.z-c.z)*(fx/d);
 return lineFor(side,spot.y-c.y,bodyHeight(foe));
}

// What each attack turned out to be. Shared for the page: foes of a kind fight alike.
export function createLineBook(seed=null){
 const book=new Map(Object.entries(seed??{}).filter(([,line])=>LINES.includes(line)));
 return {get:key=>book.get(key)??null,set(key,line){if(LINES.includes(line))book.set(key,line);},dump:()=>Object.fromEntries(book),get size(){return book.size;}};
}

export function createAttackLines({encounters,player,book=createLineBook()}){
 // The blow to answer next: the one that lands first among those near the warrior.
 const threat={foe:null,line:null,remaining:-1,full:0,progress:0,settled:false,serial:-1};
 function reading(foe){return foe.attackLine??={brain:null,serial:-1,line:null,settled:false,full:0,key:''};}
 function clear(){threat.foe=null;threat.line=null;threat.remaining=-1;threat.progress=0;threat.settled=false;threat.serial=-1;}
 return {
  threat,book,
  update(){
   clear();const me=player();if(!me)return threat;
   let soonest=Infinity;
   for(const foe of encounters()??[]){
    if(!foe?.active||foe.corpseGone||!(foe.brain?.hp>0)||!foe.actor?.position||foe.kind==='elena'||unseen(foe))continue;
    const s=foe.tellState;if(!s?.windup||!(s.remaining>=0))continue;
    // A charge is not met with the blade: the marked ground says to leave it.
    if(s.charge){if(foe.attackLine)foe.attackLine.line=null;continue;}
    const c=foe.actor.position,dx=c.x-me.x,dz=c.z-me.z;if(dx*dx+dz*dz>READ.range*READ.range)continue;
    // s.pass: the blow the wind-up was measured for. The brain's own count is one ahead on the frame of a contact, and the
    // follow-up was then read there and then, from the pose of the blow before it.
    const r=reading(foe),serial=s.serial*16+(s.pass??foe.brain.nextHit??0);
    if(r.serial!==serial||r.brain!==foe.brain){r.brain=foe.brain;r.serial=serial;r.full=Math.max(.05,s.remaining);r.key=attackKey(foe);
     // An arrow or a bolt comes straight; so does the bite the first lesson teaches (its pose is held by the story).
     const straight=!!(foe.brain.profile?.missile||foe.storyHold),path=straight?null:attackPath(foe),written=straight?null:path?pathLine(path,bodyHeight(foe)):writtenLine(foe,s.pass);
     // The red stroke that is shown and the guard that is lit are one thing: both come from the way itself (foresight-path.js).
     r.line=straight?'center':written??book.get(r.key);r.settled=straight||!!written;}
    const progress=1-s.remaining/Math.max(r.full,s.remaining);
    if(!r.settled&&(s.held||progress>=READ.settle)){
     const line=readLine(foe,me)??'center';r.line=line;r.settled=true;book.set(r.key,line);
    }
    if(r.line&&s.remaining<soonest){soonest=s.remaining;threat.foe=foe;threat.line=r.line;threat.remaining=s.remaining;threat.full=Math.max(r.full,s.remaining);threat.progress=progress;threat.settled=r.settled;threat.serial=serial;}
   }
   return threat;
  },
  // The line of the blow that is landing now. A follow-up without a wind-up of its own keeps the last reading.
  lineOf(foe){return foe?.attackLine?.line??(foe?.brain?.profile?.missile?'center':null);},
  reset:clear,
 };
}
export {tellState};
