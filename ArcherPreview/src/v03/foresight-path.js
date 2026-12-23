// The way a blow will go, read from the foe's own attack clip before it happens (0.4, 2026-12-23, user: "사전 공격 방향을 붉은색으로 …
// 미래시 같이 잔상을 … 공격하는 라인을 미리"). foresight-fx.js paints it, attack-lines.js takes the side to guard from it.
//
// attackPath(foe): where the striking limb (the weapon's tip, the jaw, the hand or foot that moves most) is from just before
// the contact to just after it, in the foe's own space: stand it at the foe's place and heading and the real blow passes there
// a moment later. The clip's keys are evaluated along the one line of joints from the limb up to the body; nothing is posed,
// no node is touched. Once per kind and attack (about a millisecond, unreadAttack() spreads it over quiet frames), kept for the
// page as bare numbers: foes of a kind fight alike.
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';

// points: of a path; raw: moments read; before, after: seconds round the contact; idle: share of its top speed under which the
// limb is not striking yet; longer: how far both ends go on; least: metres; beyond: of the way after the contact; wider: round the body;
// most: metres before the contact; body: round the warrior.
export const PATH=Object.freeze({points:24,raw:48,before:.36,after:.15,idle:.3,longer:.15,least:.95,beyond:.34,wider:1.1,most:4.2,body:.32});
const LIMBS=['mixamorig:RightHand','mixamorig:LeftHand','mixamorig:RightFoot','mixamorig:LeftFoot'];
const known=new Map(),tables=new WeakMap(),done=new WeakSet();

// ---- one node's place in a clip ----
function keysAt(animation,time,out){
 const keys=animation.getKeys(),frame=time*animation.framePerSecond;let low=0,high=keys.length-1;
 if(frame<=keys[0].frame)return out.copyFrom(keys[0].value);if(frame>=keys[high].frame)return out.copyFrom(keys[high].value);
 while(high-low>1){const mid=(low+high)>>1;if(keys[mid].frame<=frame)low=mid;else high=mid;}
 const a=keys[low],b=keys[high],t=(frame-a.frame)/(b.frame-a.frame||1);
 if(out.w!==undefined)Quaternion.SlerpToRef(a.value,b.value,t,out);else Vector3.LerpToRef(a.value,b.value,t,out);return out;
}
// The channels of a clip by the node they move.
function channelsOf(group){
 let table=tables.get(group);if(table)return table;table=new Map();
 for(const {target,animation} of group.targetedAnimations){let row=table.get(target);if(!row)table.set(target,row={});row[animation.targetProperty]=animation;}
 tables.set(group,table);return table;
}
const P=new Vector3(),S=new Vector3(),Q=new Quaternion(),LOCAL=new Matrix(),TURN=new Quaternion(),POINT=new Vector3(),HIP=new Vector3();
function localAt(node,row,time){
 if(row?.position)keysAt(row.position,time,P);else P.copyFrom(node.position);
 if(row?.scaling)keysAt(row.scaling,time,S);else S.copyFrom(node.scaling);
 if(row?.rotationQuaternion)keysAt(row.rotationQuaternion,time,Q);
 else if(node.rotationQuaternion)Q.copyFrom(node.rotationQuaternion);else Quaternion.RotationYawPitchRollToRef(node.rotation.y,node.rotation.x,node.rotation.z,Q);
 return Matrix.ComposeToRef(S,Q,P,LOCAL);
}
// From a node up to the body. root: the joint whose own planar travel and turn the game holds back in the carrier.
function climb(foe,table,node,time,out,root,free){
 for(let n=node;n&&n!==foe.actor;n=n.parent){
  if(free&&n===foe.carrier)continue;
  localAt(n,table.get(n),time);Vector3.TransformCoordinatesToRef(out,LOCAL,out);
  if(n===root){
   out.x-=P.x;out.z-=P.z;const yaw=Math.atan2(2*(Q.w*Q.y+Q.x*Q.z),1-2*(Q.y*Q.y+Q.z*Q.z));
   Quaternion.RotationYawPitchRollToRef(-yaw,0,0,TURN);out.rotateByQuaternionToRef(TURN,POINT);out.copyFrom(POINT);
  }
 }
 return out;
}
// offset: a point in the node's own space. The result is in the actor's space, metres, with the clip's own travel taken out
// the way the game does it: a wolf's root is held in the carrier (wolf-encounter.js alignPose), a bear's hips (boss-encounter.js).
export function limbAt(foe,group,node,offset,time,out){
 const table=channelsOf(group),root=foe.animator?.root??null,hips=!root&&foe.kind==='bear'?foe.nodes?.['mixamorig:Hips']:null;
 if(offset)out.copyFrom(offset);else out.setAll(0);climb(foe,table,node,time,out,root,!!(root||hips));
 if(hips){climb(foe,table,hips,time,HIP.setAll(0),null,true);out.x-=HIP.x;out.z-=HIP.z;out.y+=foe.groundHeight??0;}
 // The actor's own size.
 const size=foe.actor.scaling;if(size){out.x*=size.x;out.y*=size.y;out.z*=size.z;}
 return out;
}

// ---- when the limb is where: one row per family of brains ----
// clip: its name; contact, from, to: on the brain's own clock; time(s): seconds of the clip; body(s): metres the foe steps forward by itself;
// loose: the contact is counted by the clock, not read from the pose.
export function attackTimeline(foe,b=foe.brain){
 if(!b)return null;
 if(b.profile&&'elapsed' in b){
  const move=b.move??null,pass=b.nextHit??0,hit=move?move.hits[pass]:null;if(move&&!hit)return null;
  const contact=hit?hit.at:b.profile.windup,previous=move&&pass>0?move.hits[pass-1].at+.06:0,clip=foe.config?.animations?.attack,length=b.durations?.attack;if(!clip||!(length>0))return null;
  const time=move?s=>{const poses=move.poses;let k=1;while(k<poses.length-1&&s>poses[k][0])k++;const a=poses[k-1],c=poses[k];return length*(a[1]+(c[1]-a[1])*Math.max(0,Math.min(1,(s-a[0])/(c[0]-a[0]))));}
   :s=>{const strike=b.profile.strike??.5;return length*Math.min(1,s<contact?strike*s/contact:strike+(1-strike)*(s-contact)/b.profile.recover);};
  const step=move?.step;return {clip,contact,from:Math.max(previous,contact-PATH.before),to:contact+PATH.after,time,body:step?s=>step.metres*Math.max(0,Math.min(1,(s-step.from)/(step.to-step.from))):null};
 }
 if(b.action){
  // 0.4 plants a wolf for a bite (wolf-v02-encounter.js v03MeleeLock); the leap that pins is told by its body (leapOf).
  const a=b.action;if(a.momentumRam)return null;const contact=a.impact;
  return {clip:a.sourceClip,contact,from:Math.max(a.clipStart??0,contact-.24),to:Math.min(a.clipEnd??contact+.12,Math.max(a.contactEnd??contact,contact+.06)+.05),time:s=>s,body:null};
 }
 const spec=foe.motionSpec?.(b.state);if(!spec||!(spec.impact>0)||!b.durations?.[b.state])return null;
 const contact=b.durations[b.state]*spec.impact;return {clip:b.state,contact,from:Math.max(0,contact-PATH.before),to:contact+PATH.after,time:s=>s,body:null,loose:true};
}
// The limbs an attack may strike with: [node, offset] pairs.
export function strikingLimbs(foe,b=foe.brain){
 const out=[];
 if(foe.v02ContactParts&&foe.nodes){
  const names=b?.action?.contactParts;
  for(const part of foe.v02ContactParts){if(names&&!names.includes(part.name))continue;const node=foe.nodes[part.name];if(node)out.push([node,foe.contactShape?.(part.name)?.offset??null]);}
 }
 if(!out.length&&foe.weaponTipNode&&!foe.weaponTipNode.isDisposed?.())out.push([foe.weaponTipNode,null]);
 if(!out.length&&foe.nodes?.['Hand.R'])out.push([foe.nodes['Hand.R'],null]);
 if(!out.length&&foe.nodes)for(const name of LIMBS){const node=foe.nodes[name];if(node)out.push([node,null]);}
 return out;
}
const kindOf=foe=>foe.regularWolfId??foe.kind??'foe';
const keyOf=(foe,b)=>kindOf(foe)+':'+(b.move?b.move.id+'#'+(b.nextHit??0):b.action?.id??b.state??'')+(foe.weaponTipNode?'+':'');

const between=(raw,a,b)=>Math.hypot(raw[a*3]-raw[b*3],raw[a*3+1]-raw[b*3+1],raw[a*3+2]-raw[b*3+2]);
// PATH.points evenly along raw[first..last]; both ends go on the way they went, a little.
function evenly(raw,first,last){
 const points=PATH.points,out=new Float32Array(points*3);let total=0;for(let i=first+1;i<=last;i++)total+=between(raw,i,i-1);
 const lead=Math.max(total*PATH.longer,(PATH.least-total)*.5),span=total+lead*2;let k=first,walked=0,step=last>first?between(raw,first+1,first):0;
 const beyond=(at,to,over,o)=>{const l=between(raw,at,to)||1;for(let c=0;c<3;c++)out[o+c]=raw[at*3+c]+(raw[at*3+c]-raw[to*3+c])/l*over;};
 for(let i=0;i<points;i++){
  const at=span*i/(points-1)-lead,o=i*3;
  if(at<=0){beyond(first,Math.min(last,first+3),-at,o);continue;}if(at>=total){beyond(last,Math.max(first,last-3),at-total,o);continue;}
  while(k<last-1&&walked+step<at){walked+=step;k++;step=between(raw,k+1,k);}const t=step>1e-6?(at-walked)/step:0;
  for(let c=0;c<3;c++)out[o+c]=raw[k*3+c]+(raw[k*3+3+c]-raw[k*3+c])*t;
 }
 return {points:out,length:total,span,lead};
}
export function readAttackPath(foe,b=foe.brain){
 const line=attackTimeline(foe,b),group=line&&foe.asset?.animationGroups?.find(one=>one.name===line.clip);if(!group)return null;
 const M=PATH.raw,at=new Vector3(),moment=i=>line.from+(line.to-line.from)*i/(M-1),moved=line.body?new Float32Array(M):null;let best=null,most=-1,contact=0;
 for(let i=0;i<M;i++){if(moment(i)<=line.contact)contact=i;if(moved)moved[i]=line.body(moment(i));}
 if(moved)for(let i=M-1;i>=0;i--)moved[i]-=moved[0];
 for(const [node,offset] of strikingLimbs(foe,b)){
  const raw=new Float32Array(M*3),speed=new Float32Array(M);let way=0;
  for(let i=0;i<M;i++){
   limbAt(foe,group,node,offset,line.time(moment(i)),at);raw[i*3]=at.x;raw[i*3+1]=at.y;raw[i*3+2]=at.z+(moved?moved[i]:0);if(i)way+=speed[i]=between(raw,i,i-1);
  }
  if(way>most){most=way;best={raw,speed};}
 }
 if(!best||!(most>.02))return null;
 // Only the blow itself: back to where the limb turned or gathered speed (drawing back is not the blow), and past the contact only
 // a little: the point of the picture is where it strikes, not where the arm comes to rest.
 const {raw,speed}=best;let peak=0;for(let i=Math.max(1,contact-14);i<M;i++)peak=Math.max(peak,speed[i]);
 const turn=i=>{if(i<2||!(speed[i]>1e-6)||!(speed[i-1]>1e-6))return 1;let dot=0;for(let c=0;c<3;c++)dot+=(raw[i*3+c]-raw[i*3-3+c])*(raw[i*3-3+c]-raw[i*3-6+c]);return dot/(speed[i]*speed[i-1]);};
 // A bear's contact is counted when its paw is already drawn back: the blow is the stretch before, out to its farthest.
 if(line.loose){const out=i=>Math.hypot(raw[i*3],raw[i*3+2]);let far=contact;for(let i=contact;i>=Math.max(0,contact-22);i--)if(out(i)>out(far)+.02)far=i;if(out(far)>out(contact)+.12)contact=far;}
 let first=contact,last=contact;while(first>0&&speed[first]>peak*PATH.idle&&turn(first)>.2)first--;while(last<M-1&&speed[last+1]>peak*PATH.idle)last++;
 if(contact-first<3)first=Math.max(0,contact-6);
 let come=0,past=0;for(let i=contact;i>first;i--){come+=speed[i];/* a spin: its last turn */if(come>PATH.most){first=i;break;}}for(let i=contact+1;i<=last;i++){past+=speed[i];if(past>come*PATH.beyond){last=i;break;}}
 if(last-first<3)last=Math.min(M-1,contact+3);
 // Hardly a limb that moves (a short jab, a roar that shakes the ground): the painter draws it across the marked ground instead.
 if(line.loose&&come+past<PATH.least*.45)return null;
 const even=evenly(raw,first,last),p=even.points,n=PATH.points;
 // The clip's keys are straight lines between poses: rounded off. Then a little wider round the body than the real one.
 for(let pass=0;pass<3;pass++)for(let c=0;c<3;c++){let before=p[c];for(let i=1;i<n-1;i++){const own=p[i*3+c];p[i*3+c]=(before+own*2+p[i*3+3+c])/4;before=own;}}
 for(let i=0;i<n;i++){p[i*3]*=PATH.wider;p[i*3+2]*=PATH.wider;p[i*3+1]=Math.max(.12,p[i*3+1]);}
 // How far along it is at each moment, on the brain's clock: a blow gathers speed.
 const when=new Float32Array((last-first+1)*2);let hit=0;
 for(let i=first,gone=0;i<=last;i++){if(i>first)gone+=speed[i];when[(i-first)*2]=moment(i);when[(i-first)*2+1]=(even.lead+gone)/even.span;if(i===contact)hit=(even.lead+gone)/even.span;}
 return {points:p,length:even.length,when,hit,contact:line.contact,from:line.from,to:line.to,moved};
}
export function attackPath(foe,b=foe?.brain){
 if(!b||!foe.actor)return null;const key=keyOf(foe,b);let path=known.get(key);
 if(path===undefined){try{path=readAttackPath(foe,b);}catch{path=null;}known.set(key,path);}
 return path;
}
// The leap that pins (a wolf's capture) carries the body itself: metres it goes forward, by the time of its clip. null: it does not leap.
export function leapOf(foe,b=foe?.brain){
 const a=b?.action;if(!a?.capture||!foe.config)return null;const key=kindOf(foe)+':leap:'+a.id;let leap=known.get(key);if(leap!==undefined)return leap;
 const row=foe.config.catalog?.find(one=>one.name===a.sourceClip);leap=row?.rootTrack?.length>1?{fps:row.fps,gone:Float32Array.from(row.rootTrack,at=>at[2]*(foe.config.scale??1)),far:0}:null;if(leap)leap.far=leapNow(leap,a.impact);
 known.set(key,leap);return leap;
}
export function leapNow(leap,time){const f=Math.max(0,Math.min(leap.gone.length-1,time*leap.fps)),i=Math.min(leap.gone.length-2,Math.floor(f));return leap.gone[i]+(leap.gone[i+1]-leap.gone[i])*(f-i)-leap.gone[0];}
export function forgetPaths(){known.clear();}
// The attacks of a foe that nobody has read yet: one is read per call. false: none left.
export function readAhead(foe){
 const b=foe?.brain;if(!b||!foe.asset||done.has(b)||foe.kind==='elena')return false;
 const unread=like=>{if(known.has(keyOf(foe,like)))return false;attackPath(foe,like);return true;};
 if(b.profile&&'elapsed' in b){
  // Its weapon comes a moment after its body.
  if(foe.weapon&&!foe.weaponTipNode)return false;
  if(b.moves){for(const move of b.moves)for(let nextHit=0;nextHit<move.hits.length;nextHit++)if(unread({profile:b.profile,durations:b.durations,elapsed:0,move,nextHit,state:'attack'}))return true;}
  else if(!b.profile.missile&&unread({profile:b.profile,durations:b.durations,elapsed:0,state:'attack'}))return true;
 }else if(b.actions){for(const action of Object.values(b.actions))if(!action.momentumRam&&unread({action,time:0}))return true;}
 done.add(b);return false;
}
// How far along the path the real limb is by now (0 before it sets out).
// slot.gone: metres the body has stepped forward since the path's first moment, which the path already counts.
export function pathNow(foe,path,slot){
 const b=foe.brain,now=b.profile&&'elapsed' in b?b.elapsed:b.time;slot.gone=0;
 if(path.moved){const f=Math.max(0,Math.min(1,(now-path.from)/(path.to-path.from)))*(PATH.raw-1),i=Math.min(PATH.raw-2,Math.floor(f));slot.gone=path.moved[i]+(path.moved[i+1]-path.moved[i])*(f-i);}
 const w=path.when;if(now<=w[0])return 0;let i=2;while(i<w.length-2&&w[i]<now)i+=2;
 return Math.min(1,w[i-1]+(w[i+1]-w[i-1])*Math.max(0,Math.min(1,(now-w[i-2])/Math.max(1e-4,w[i]-w[i-2]))));
}
// The side the blow comes from, as the warrior it is meant for sees it: across which way it goes round its contact, and how
// high it is there. The foe's own +x is to her right when they face each other. body: the foe's height in metres.
export function pathLine(path,body){
 const p=path.points,n=PATH.points-1,at=(k,c)=>{const f=Math.max(0,Math.min(n,k*n)),i=Math.min(n-1,Math.floor(f));return p[i*3+c]+(p[i*3+3+c]-p[i*3+c])*(f-i);};
 const end=at(path.hit+.22,0),scale=Math.max(.4,body);let over=0;for(let k=path.hit-.45;k<path.hit;k+=.09){const d=end-at(k,0);if(Math.abs(d)>Math.abs(over))over=d;}
 if(Math.abs(over)<.16*scale)return 'center';
 return (at(path.hit-.17,1)<.47*scale?'low_':'high_')+(over<0?'right':'left');
}
