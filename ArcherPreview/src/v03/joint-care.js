// The clips a body came with, put right once when it is loaded (user 2026-12-25: "동작의 관절, 뼈, 근육 움직임 자연스럽게 해줘"). Measured on every clip in use
// (30 pictures a second, 17 bodies): the hand's whole turn was wrung out of the wrist alone, up to 105 degrees in the villagers' talk and 118 in Elena's
// herb picking, and Rika's shield arm folded its elbow 57 degrees aside. This is only the way there and back: each key frame is laid on a few bare joints,
// joint-settle.js does to it what it does to a pose made by code, and the frame is written back into the same keys. Nothing runs while the clip plays.
// ?jointcare=0 (or globalThis.moonforestJointCare=false before a body is loaded): the clips as they came.
//
// Lifetime: the bare joints live as long as the call. What has been put right is known by its animation (WeakSet), so bodies that share clips pay once.
import {Animation} from '@babylonjs/core/Animations/animation.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {bonesOf,createJointSettle,HINGES,WRIST} from './joint-settle.js';
import {CARE_FOR} from './data/joint-care.js';
import {packAnimationGroup} from '../animation-packing.js';
import {atOnce,inTurn} from './in-turn.js';

const ARM=['Shoulder','Arm','ForeArm','Hand'],D=180/Math.PI,done=new WeakSet(),came=new WeakMap(),A=new Quaternion(),B=new Quaternion();
export const jointCareOn=()=>globalThis.moonforestJointCare??!/[?&]jointcare=0\b/.test(globalThis.location?.search??'');
/** The first key of a clip's channel as it came, when it has been put right since (warrior-jump-clips.js builds on it); else undefined. */
export const asItCame=animation=>came.get(animation)?.first;
/** All of its keys as they came, where they were to be kept (keep, below: the arm a blow on the shield is judged by, shield-judge.js); else undefined. */
export const keptOf=animation=>came.get(animation)?.keys;
const angle=(p,q)=>2*Math.acos(Math.min(1,Math.abs(Quaternion.Dot(p,q))))*D;

/** Bare joints of one body to lay a frame on. rows: {name, restQ, restP, at: its place on the joint before it}. */
export function createCareRig(scene,rows,{hinge=null}={}){
 const by=new Map(rows.map(row=>[row.name,row])),made=[],bones=[];
 const add=(name,parent)=>{const row=by.get(name);if(!row)return null;const node=new TransformNode('joint-care',scene);made.push(node);node.rotationQuaternion=new Quaternion();
  if(parent){node.parent=parent;node.position.copyFrom(row.at);}else{node.position.copyFrom(row.restP);node.rotationQuaternion.copyFrom(row.restQ);}
  bones.push({node,name,restQ:row.restQ,restP:row.restP});return node;};
 const chest=add('Spine2',null),joints=new Map(),sides=[];
 for(const side of ['Left','Right']){
  const lay=(root,names)=>{if(!root||names.some(name=>!by.get(side+name)))return null;let node=root;const out=[];for(const name of names){node=add(side+name,node);joints.set(side+name,node);out.push(side+name);}return out;};
  const arm=lay(chest,ARM);if(arm)sides.push({side,names:arm});
  // what settle reads of a hand is where it was made
  for(const row of rows)if(new RegExp('^'+side+'Hand(Middle|Index|Thumb|Pinky)1$').test(row.name)||row.name==='hand_f2'+side[0]||row.name==='hand_th'+side[0])bones.push({node:joints.get(side+'Hand')??chest,name:row.name,restQ:row.restQ,restP:row.restP});
 }
 const settle=createJointSettle(bones,{hinge,kept:true});chest?.computeWorldMatrix(true);
 return {joints,sides,settle,chest,dispose(){for(const node of made.reverse())node.dispose();}};
}

// One track at one time. track: {times, value(i): Quaternion}, times rising; from: where the last look was.
function read(track,time,out){const T=track.times,last=T.length-1;let i=track.at??0;if(T[i]>time)i=0;while(i<last&&T[i+1]<=time+1e-6)i++;track.at=i;if(i>=last||T[i]>=time)return out.copyFrom(track.value(i));return Quaternion.SlerpToRef(track.value(i),track.value(i+1),(time-T[i])/(T[i+1]-T[i]),out);}

const eased=(x,lo,hi,knee)=>x>hi-knee?hi-knee*Math.exp(-(x-hi+knee)/knee):x<lo+knee?lo+knee*Math.exp((x-lo-knee)/knee):x;
const BACK=100/D,S=new Vector3(),E=new Vector3(),W=new Vector3(),line=new Vector3(),was=new Vector3(),now=new Vector3(),T=new Quaternion(),hand=new Quaternion();
function put(node,q){node.parent.absoluteRotationQuaternion.conjugateToRef(B);B.multiplyToRef(q,node.rotationQuaternion);node.rotationQuaternion.normalize();node.markAsDirty();node.computeWorldMatrix();}
// The elbow to the other side of the line from the shoulder to the wrist; the wrist stays, and the hand too, unless what it carries is strapped to the
// forearm (a shield): then it goes with the forearm, or the arm would come through the board.
function across({arm:{node:arm},fore:{node:fore},hand:{node:wrist}},strapped){
 for(const node of [arm,fore,wrist])node.computeWorldMatrix();S.copyFrom(arm.absolutePosition);E.copyFrom(fore.absolutePosition).subtractInPlace(S);W.copyFrom(wrist.absolutePosition).subtractInPlace(S);line.copyFrom(W).normalize();hand.copyFrom(wrist.absoluteRotationQuaternion);
 const other=line.scale(2*Vector3.Dot(E,line)).subtractInPlace(E),q=fore.absoluteRotationQuaternion.clone();
 was.copyFrom(E).normalize();now.copyFrom(other).normalize();Quaternion.FromUnitVectorsToRef(was,now,T);T.multiplyToRef(arm.absoluteRotationQuaternion,A);const upper=A.clone();
 was.copyFrom(W).subtractInPlace(E).normalize();now.copyFrom(W).subtractInPlace(other).normalize();Quaternion.FromUnitVectorsToRef(was,now,T);T.multiplyToRef(q,A);const lower=A.clone();
 put(arm,upper);put(fore,lower);if(strapped){wrist.markAsDirty();wrist.computeWorldMatrix();}else put(wrist,hand);
}
function giveWay(joints,side,way,time){
 let i=0;while(i+2<way.length&&way[i+1][0]<=time)i++;const a=way[i],b=way[Math.min(i+1,way.length-1)],f=b===a?0:Math.max(0,Math.min(1,(time-a[0])/(b[0]-a[0]))),k=f*f*(3-2*f);
 now.copyFromFloats(a[1]+(b[1]-a[1])*k,a[2]+(b[2]-a[2])*k,a[3]+(b[3]-a[3])*k);const far=now.length();if(!(far>.01))return;
 // the chest's turn, seen from the collar bone, before the arm's own
 const collar=joints.get(side+'Shoulder').rotationQuaternion,arm=joints.get(side+'Arm');Quaternion.RotationAxisToRef(now.scaleInPlace(1/far),far/D,T);collar.conjugateToRef(A);A.multiplyToRef(T,B);B.multiplyToRef(collar,A);A.multiplyToRef(arm.rotationQuaternion,B);arm.rotationQuaternion.copyFrom(B).normalize();arm.markAsDirty();
}
const STILL=[0,0],PLAY=6/D;
// x: angles, w: how sure each is; the even curve through them (what is less than a joint's play is left alone, the more it is the more of it is taken).
function evenly(x,w,times,second){
 const n=x.length,y=new Array(n),c=new Array(n),d=new Array(n);let held=null;
 for(let i=0;i<n;i++){let v=x[i];if(w[i]>.05){if(held!==null)v-=2*Math.PI*Math.round((v-held)/(2*Math.PI));held=v;}const much=Math.abs(v);y[i]=w[i]>.05?v*much/(much+PLAY):0;}
 // weights w² and a little pull to nothing, neighbours tied over a tenth of a second (one sweep down, one up)
 const tie=i=>{const step=Math.max(1e-4,(times[i+1]-times[i])/second);return .0028/(step*step);};
 for(let i=0;i<n;i++){const own=w[i]*w[i]+.06,before=i?tie(i-1):0,after=i<n-1?tie(i):0,m=own+before+after+before*(i?c[i-1]:0);c[i]=-after/m;d[i]=(w[i]*w[i]*y[i]+before*(i?d[i-1]:0))/m;}
 for(let i=n-2;i>=0;i--)d[i]-=c[i]*d[i+1];return d;
}

/** Puts one clip right. tracks: Map joint → {times, value(i)}; holds: {Left, Right}: that hand has something in it and stays as it is ('strapped': what it has is
 *  tied to the forearm too).
 *  turn: how far a free hand may be turned from the elbow's hinge (degrees); every: seconds between keys at least.
 *  second: how many of the times' units make one. aside: {Left: [[seconds, x, y, z]]}: how far that whole arm gives way (degrees about the chest's own axes),
 *  where what it carries would stand in the body.
 *  Returns Map joint → {times, values: [Quaternion]} for the joints that change; null: nothing to do. */
export const careForTracks=(rig,tracks,options)=>atOnce(careKeyByKey(rig,tracks,options));
// The same, left for a while after every few keys: a clip of ten seconds took a phone 80 to 160 ms in one go (S23 record 2026-12-26). The rig is this call's own.
const FEW=6;
function* careKeyByKey(rig,tracks,{holds={},turn=76,second=60,every=0,aside=null}={}){
 const mine=rig.sides.filter(o=>o.names.every(name=>tracks.has(name)));if(!mine.length)return null;
 const line=mine.flatMap(o=>o.names).map(name=>({name,track:tracks.get(name),node:rig.joints.get(name),as:new Quaternion(),first:null,out:[],most:0}));
 const all=[...new Set(line.flatMap(row=>Array.from(row.track.times)))].sort((a,b)=>a-b),gap=Math.max(1e-5,every*second*.999),times=[];
 for(const t of all)if(!times.length||t-times[times.length-1]>=gap)times.push(t);if(times[times.length-1]<all[all.length-1])times.push(all[all.length-1]);
 const {settle}=rig,mirrored=[],folds=[],held=['Left','Right'].map(side=>!!holds[side]),strapped=['Left','Right'].map(side=>holds[side]==='strapped'),hands=[[0,0,0],[0,0,0]];
 // The bare joints as the clip has them at one key; again: the same key once more.
 const lay=(i,again=false)=>{for(const row of line){if(!again)read(row.track,times[i],row.as);row.node.rotationQuaternion.copyFrom(row.as);row.node.markAsDirty();}if(aside)for(const o of mine)if(aside[o.side])giveWay(rig.joints,o.side,aside[o.side],times[i]/second);for(let k=0;k<mirrored.length;k++)if(mirrored[k]?.[i])across(settle.arms[k],strapped[k]);};
 // First how far each elbow is out of its own plane at every key, then the turn that puts it right through the whole clip, without a jump where the arm goes straight.
 const n=times.length,askew=settle.arms.map(()=>new Array(n)),sure=settle.arms.map(()=>new Array(n));settle.reset();
 const hand=settle.arms.map(()=>new Float64Array(n*3));for(const row of line)row.first=new Float64Array(n*4);
 for(let i=0;i<n;i++){if(i%FEW===FEW-1)yield;lay(i);settle.apply(1,{legs:false,rolls:STILL,holds:held});settle.arms.forEach((o,k)=>{askew[k][i]=o.askew;sure[k][i]=o.sure;hand[k].set([o.turned,o.flex,o.aside],i*3);});for(const {node:{rotationQuaternion:q},first} of line){first[i*4]=q.x;first[i*4+1]=q.y;first[i*4+2]=q.z;first[i*4+3]=q.w;}}
 // An elbow folded backwards: it goes to the other side of the line from the shoulder to the wrist, where it folds as an elbow does. It gets there and
 // back through a straight arm, where both sides are one place; where it does not, it is left.
 settle.arms.forEach((o,k)=>{const wrong=m=>Math.abs(askew[k][m])>BACK&&sure[k][m]>0;for(let i=0;i<n;i++){if(!wrong(i))continue;let j=i;while(j+1<n&&wrong(j+1))j++;
  if((!i||sure[k][i]<.6||sure[k][i-1]<.6)&&(j===n-1||sure[k][j]<.6||sure[k][j+1]<.6))(folds[k]??=[]).push([i,j]);i=j;}
  if(folds[k]){mirrored[k]=new Uint8Array(n);for(const [i,j] of folds[k])for(let m=i;m<=j;m++){mirrored[k][m]=1;lay(m);settle.apply(1,{legs:false,rolls:STILL,holds:held});askew[k][m]=o.askew;sure[k][m]=o.sure;}}});
 const rolls=settle.arms.map((_,k)=>evenly(askew[k],sure[k],times,second)),two=[0,0];settle.reset();
 for(let i=0;i<n;i++){
  if(i%FEW===FEW-1)yield;
  // Where no upper arm turns, the first look has done it already.
  let same=true;for(let k=0;k<rolls.length;k++){two[k]=rolls[k][i];if(Math.abs(two[k])>.004||mirrored[k]?.[i])same=false;}
  if(same)for(const {as,track,node:{rotationQuaternion:q},first} of line){read(track,times[i],as);q.copyFromFloats(first[i*4],first[i*4+1],first[i*4+2],first[i*4+3]);}
  else{lay(i);settle.apply(1,{legs:false,rolls:two,holds:held});}
  // a hand with nothing in it is pressed back into what a wrist does, more softly the farther it was out
  let far=false;for(let k=0;k<settle.arms.length;k++){const o=settle.arms[k],h=hands[k];if(held[k]||!o)continue;const at=hand[k],turned=same?at[i*3]:o.turned,flex=same?at[i*3+1]:o.flex,aside=same?at[i*3+2]:o.aside,t=eased(turned,-turn/D,turn/D,turn*.4/D);h[0]=(t+o.rest)*(o.i?-1:1);h[1]=eased(flex,-WRIST.back,WRIST.palm,.26);h[2]=eased(aside,-WRIST.little,WRIST.thumb,.15);if(Math.abs(t-turned)+Math.abs(h[1]-flex)+Math.abs(h[2]-aside)>1e-3)far=true;}
  if(far){lay(i,true);settle.apply(1,{legs:false,rolls:two,holds:held,hands});}
  for(const row of line){const q=row.node.rotationQuaternion.clone(),p=row.out[i-1];if(p&&Quaternion.Dot(p,q)<0)q.scaleInPlace(-1);row.out.push(q);row.most=Math.max(row.most,angle(q,row.as));}
 }
 // Half a degree is nothing: those keys stay the clip's own.
 const result=new Map();for(const o of mine){const own=line.filter(row=>o.names.includes(row.name));if(own.some(row=>row.most>.5))for(const row of own)if(row.most>.05)result.set(row.name,{times,values:row.out});}
 return result.size?result:null;
}

/** The state careForClips leaves, for a body whose clips came back as they were written down (kept-clips.js). changed: animation → its keys as they came. */
export function noteCared(asset,changed=new Map(),{keep=null}={}){
 const nameOf=new Map(bonesOf(asset).map(row=>[row.node,row.name]));
 for(const group of asset.animationGroups)for(const {target,animation} of group.targetedAnimations){done.add(animation);const keys=changed.get(animation);if(keys?.length)came.set(animation,{first:keys[0].value,keys:keep?.test(nameOf.get(target)??'')?keys:undefined});}
}
/** Every clip of a loaded model ({animationGroups, skeletons}), once. id: whose (data/joint-care.js, joint-settle.js HINGES).
 *  keep: the joints (a pattern of names) whose keys from before are kept as well. Returns what it did, or null. */
export function careForClips(asset,options){return atOnce(clipByClip(asset,options));}
/** The same with a pause wherever some time has gone by (a function that resolves when there is time again), for a body that comes while the game goes on. */
export function careForClipsInTurn(asset,options,pause){return inTurn(clipByClip(asset,options),pause);}
function* clipByClip(asset,{id=null,scene=null,on=jointCareOn(),aside=true,keep=null}={}){
 if(!on||!asset?.animationGroups?.length)return null;
 const groups=asset.animationGroups.filter(group=>group.targetedAnimations.some(({animation})=>!done.has(animation)));if(!groups.length)return null;
 const rows=bonesOf(asset);if(!rows.length)return null;
 let start=performance.now();const care=CARE_FOR[id]??{},nameOf=new Map(rows.map(row=>[row.node,row.name]));for(const row of rows)row.at=row.node.position;
 const rig=createCareRig(scene??asset.scene??groups[0].getScene?.()??rows[0].node.getScene(),rows,{hinge:HINGES[id]??care.hinge??null}),did={clips:0,keys:0,ms:0};
 try{
  for(const group of groups){
   const tracks=new Map();for(const {target,animation} of group.targetedAnimations){const name=nameOf.get(target);if(name&&animation.targetProperty==='rotationQuaternion'&&rig.joints.has(name)&&!done.has(animation)){const keys=animation.getKeys();tracks.set(name,{animation,times:keys.map(key=>key.frame),value:i=>keys[i].value,curved:keys.some(key=>key.interpolation===1||key.outTangent!==undefined)});}}
   for(const {animation} of group.targetedAnimations)done.add(animation);
   if(care.clips&&!care.clips.includes(group.name))continue;
   if([...tracks.values()].some(track=>track.curved))continue;
   const right=yield* careKeyByKey(rig,tracks,{aside:aside?care.aside?.[group.name]??null:null,turn:care.turn??76,every:care.holds?0:1/30,second:[...tracks.values()][0]?.animation.framePerSecond||60,holds:Object.fromEntries(['Left','Right'].map(side=>{const hold=care.holds?.[side];return [side,hold===true||hold==='strapped'?hold:!!hold?.includes?.(group.name)];}))});if(!right){packAnimationGroup(group);yield;continue;}
   did.clips++;
   for(const [name,{times,values}] of right){const {animation}=tracks.get(name);{const keys=animation.getKeys();came.set(animation,{first:keys[0].value,keys:keep?.test(name)?keys:undefined});}animation.setKeys(times.map((frame,i)=>({frame,value:values[i]})),true);did.keys+=times.length;}
   packAnimationGroup(group);did.ms+=performance.now()-start;yield;start=performance.now();
  }
 }finally{rig.dispose();}
 did.ms+=performance.now()-start;return did;
}

/** A loop of baked frames (cast-run.js: {frames, seconds, joints}, q: 16-bit turns) as this body's own arms make it. The same array when there is nothing to do. */
export function careForFrames(asset,{frames,seconds,joints},q,{id=null,on=jointCareOn()}={}){
 const rows=on?bonesOf(asset):[];if(!rows.length)return q;for(const row of rows)row.at=row.node.position;
 const n=joints.length,rig=createCareRig(rows[0].node.getScene(),rows,{hinge:HINGES[id]??null}),tracks=new Map(),times=Array.from({length:frames},(_,i)=>i/frames*seconds);
 try{
  joints.forEach((name,k)=>{if(rig.joints.has(name))tracks.set(name,{times,value:i=>{const at=(i*n+k)*4;return new Quaternion(q[at]/32767,q[at+1]/32767,q[at+2]/32767,q[at+3]/32767);}});});
  const right=careForTracks(rig,tracks,{second:1,turn:CARE_FOR[id]?.turn??76});if(!right)return q;
  const own=q.slice();for(const [name,{values}] of right){const k=joints.indexOf(name);values.forEach((v,i)=>{const at=(i*n+k)*4;own[at]=Math.round(v.x*32767);own[at+1]=Math.round(v.y*32767);own[at+2]=Math.round(v.z*32767);own[at+3]=Math.round(v.w*32767);});}
  return own;
 }finally{rig.dispose();}
}
