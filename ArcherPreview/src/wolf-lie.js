import {Animation,Quaternion,Vector3} from '@babylonjs/core';
import {WOLF_CLIPS} from './wolf-spec.js';
import {packAnimationGroup} from './animation-packing.js';

// How wolves and the fox lie (2026-12-30). Their three lying clips (rest, alert, getting up) were fitted from another animal so that the lowest point of the
// whole body touches the ground. One hind paw did: chest, belly and hips hung 10 to 30 cm in the air over legs stretched as in a leap.
//
// Here the same clips get a lying pose of their own when a kind's clips are first read: chest and belly on the ground, elbows behind the shoulders, forearms and
// hind feet flat, thighs folded forward beside the belly, tail along the ground. Getting up, the four paws stay where they lie until each takes one short step to
// the place where it stands at the clip's end. Breath, head and neck, times and the last pose are the clip's own; the files and every other clip are untouched.
//
// Lengths: metres on a grey wolf (a body of another size: by its thigh, k below). Angles: degrees. Found on the points of each skin (tests/v04-wolf-lie.test.js measures them).
// Cost: some 130 poses reckoned once per kind while it is loaded, a few at a time (layingWolfDown); nothing per picture. Lifetime: the new keys go with the clips they were made from (WeakMap).
const LOW=[.8,.2,-.6],HALF=[.8,.45,-.1];
const BACK=.30,WRIST=[.16,.03],ELBOW=[-.9,.35],CURL=[8,20,30],THIGH=.347,STEP_UP=.05,TAIL_UP=8/* on the way up, or it would dip */;
// hind: toes before the hip, beside it, over the ground; how steep the foot; which way the knee; how much higher on the way up. fore: wrist over the ground, elbow up or down, higher on the way up.
const LIE=Object.freeze({
 'gray-wolf':{drop:.275,pelvis:0,spine:2,chest:-6.3,hind:{L:[.2,.07,.18,5.5,LOW,.03],R:[.2,.07,.109,3.4,LOW,0]},fore:{L:[.133,.222,0],R:[.132,.242,0]},tail:[-25.4,-8.6,0]},
 'stylized-wolf':{drop:.305,pelvis:0,spine:-5.9,chest:.3,hind:{L:[.2,.07,.109,4.6,LOW,0],R:[.2,.07,.098,3.5,LOW,0]},fore:{L:[.133,.353,0],R:[.094,.762,.013]},tail:[-16.9,-2.1,0]},
 'wolf-3':{drop:.237,pelvis:-13,spine:9.2,chest:3.6,hind:{L:[.2,.07,.11,4.6,LOW,.014],R:[.2,.07,.105,3.6,LOW,0]},fore:{L:[.131,-.063,0],R:[.133,.292,0]},tail:[-30,-16.2,-14.9]},
 fox:{drop:.16,pelvis:0,spine:9.1,chest:1.1,hind:{L:[.2,.07,.15,5.1,LOW,0],R:[.22,.09,.038,5.1,HALF,0]},fore:{L:[.07,.166,0],R:[.061,.641,0]},tail:[7.6,-15.6,-38.4]},
 'alpha-wolf':{drop:.024,pelvis:0,spine:4.7,chest:-14.1,hind:{L:[.2,.07,.122,3.2,LOW,0],R:[.2,.07,.104,4.5,LOW,0]},fore:{L:[.166,-1.2,0],R:[.166,-1.2,0]},tail:[-26.7,-7.5,-20]},
});
const kindOf=config=>config?.sourceVariant??(config?.sourceAssetId==='wolf-attack-r8'?'alpha-wolf':null);

// ----- vectors [x,y,z] and turns [x,y,z,w]
const add=(a,b,s=1)=>[a[0]+b[0]*s,a[1]+b[1]*s,a[2]+b[2]*s],sub=(a,b)=>add(a,b,-1),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],size=a=>Math.sqrt(dot(a,a));
const scaled=(a,s)=>[a[0]*s,a[1]*s,a[2]*s],unit=a=>scaled(a,1/(size(a)||1)),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const mul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
const back=q=>[-q[0],-q[1],-q[2],q[3]],turned=(q,v)=>{const t=scaled(cross(q,v),2);return add(add(v,t,q[3]),cross(q,t));},about=(axis,rad)=>[...scaled(axis,Math.sin(rad/2)),Math.cos(rad/2)];
const arc=(a,b)=>{const u=unit(a),v=unit(b),c=cross(u,v),s=size(c);return s<1e-9?[0,0,0,1]:about(scaled(c,1/s),Math.atan2(s,dot(u,v)));};
const slerp=(a,b,t)=>{let n=a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3],s=1;if(n<0){n=-n;s=-1;}let p=1-t,q=t*s;if(n<.999999){const w=Math.acos(n),d=Math.sin(w);p=Math.sin(p*w)/d;q=Math.sin(t*w)/d*s;}const r=[0,1,2,3].map(i=>a[i]*p+b[i]*q),l=Math.hypot(...r);return r.map(v=>v/l);};
const between=(a,b,t)=>turned(slerp([0,0,0,1],arc(a,b),t),a),rad=deg=>deg*Math.PI/180;
const ease=(t,a,b)=>{const k=Math.min(1,Math.max(0,(t-a)/(b-a)));return k*k*k*(k*(6*k-15)+10);};
// The joint between two bones whose ends are known, bent towards `way`.
const middle=(a,c,la,lb,way)=>{const u=sub(c,a),far=size(u),e=scaled(u,1/far),d=Math.min(Math.max(far,Math.abs(la-lb)*1.001+1e-6),(la+lb)*.99999),cos=(la*la+d*d-lb*lb)/(2*la*d),n=unit(add(way,e,-dot(way,e)));return add(add(a,e,la*cos),n,la*Math.sqrt(Math.max(0,1-cos*cos)));};

// When the body leaves the ground and when each paw steps, as parts of the getting up.
const BODY=[.06,.36],STEPS={'fore.R':[.30,.42],'hind.R':[.34,.50],'fore.L':[.40,.52],'hind.L':[.42,.56]};
// How far it has got up, for the lean on a slope: slower than the belly leaves the ground, so that the paws stay on it.
export const risen=part=>ease(part,.15,.95);

const PARENT={pelvis:'root',spine:'pelvis',chest:'spine',neck:'chest',tail_1:'pelvis',tail_2:'tail_1',tail_3:'tail_2'};
for(const s of 'LR'){Object.assign(PARENT,{['hind.'+s+'.upper']:'pelvis',['fore.'+s+'.scapula']:'chest'});for(const [n,list] of [['hind.'+s,['upper','lower','metatarsal','paw']],['fore.'+s,['scapula','upper','lower','paw']]])for(let i=1;i<list.length;i++)PARENT[n+'.'+list[i]]=n+'.'+list[i-1];}
const JOINTS=Object.keys(PARENT),MADE=JOINTS.filter(n=>!n.endsWith('scapula'));

// (row.i: where the last question was answered; they are asked in order of time)
function sample(row,frame,wide){
 const keys=row.keys;let i=row.i;if(keys[i].frame>frame)i=0;while(i<keys.length-2&&keys[i+1].frame<frame)i++;row.i=i;
 const a=keys[i],b=keys[Math.min(i+1,keys.length-1)],t=Math.min(1,Math.max(0,(frame-a.frame)/Math.max(1e-9,b.frame-a.frame))),p=a.value,q=b.value;
 return wide?slerp([p._x,p._y,p._z,p._w],[q._x,q._y,q._z,q._w],t):[p._x+(q._x-p._x)*t,p._y+(q._y-p._y)*t,p._z+(q._z-p._z)*t];
}
/** One clip: its pose at a frame, as the game shows it (the carrier takes out where the root goes and turns to: wolf-encounter.js alignPose). */
function reader(group){
 const at=new Map();for(const {target,animation} of group.targetedAnimations)at.set(target.name+':'+animation.targetProperty,{target,animation,keys:animation.getKeys(),i:0});
 const place=n=>at.get(n+':position'),turn=n=>at.get(n+':rotationQuaternion');
 if(!place('root')||!turn('root')||!JOINTS.every(n=>place(n)&&turn(n)&&turn(n).target.parent?.name===PARENT[n]))return null;
 const rows=JOINTS.map(n=>[n,PARENT[n],place(n),turn(n)]),rootTurn=turn('root'),rootPlace=place('root');
 return {place,turn,pose(frame){
  const T={},q={},Q={},P={},r=sample(rootTurn,frame,true),yaw=Math.atan2(2*(r[3]*r[1]+r[0]*r[2]),1-2*(r[1]*r[1]+r[2]*r[2]));
  Q.root=mul(about([0,1,0],-yaw),r);P.root=[0,sample(rootPlace,frame)[1],0];
  for(const [n,up,where,way] of rows){T[n]=sample(where,frame);q[n]=sample(way,frame,true);Q[n]=mul(Q[up],q[n]);P[n]=add(P[up],turned(Q[up],T[n]));}
  return {T,q,Q,P};
 }};
}
/** The lying pose of a kind: pose(clip's pose, part of the getting up or null) -> the turns of the joints and the place of the pelvis. */
function lying(spec,rest,end){
 const up=[0,1,0],ahead=sub(rest.P.chest,rest.P.pelvis),f=unit([ahead[0],0,ahead[2]]),x=cross(up,f)/* to its left */,E=end,k=size(sub(E.P['hind.L.lower'],E.P['hind.L.upper']))/THIGH;
 const lay=(a,b,c)=>add(add(scaled(f,a),x,b),up,c),length=(C,a,b)=>size(sub(C.P[a],C.P[b])),hinge={};
 // The axis knee and elbow bend about, as the standing leg has it; across the body where that leg is straight.
 for(const [n,s] of [['hind',1],['fore',-1]])for(const d of 'LR'){
  const a=n+'.'+d+'.upper',b=n+'.'+d+'.lower',c=n+'.'+d+(n==='fore'?'.paw':'.metatarsal'),w=cross(unit(sub(E.P[b],E.P[a])),unit(sub(E.P[c],E.P[b]))),m=size(w),v=unit(add(scaled(w,Math.min(1,m/.3)/Math.max(m,1e-9)),x,s*Math.max(0,1-m/.3)));
  hinge[a]=turned(back(E.Q[a]),v);hinge[b]=turned(back(E.Q[b]),v);if(n==='hind')hinge[c]=turned(back(E.Q[c]),x);
 }
 function body(C,a){
  const Q={root:C.Q.root},P={root:C.P.root},put=(n,q)=>{Q[n]=q;for(const j of JOINTS)if(PARENT[j]===n)P[j]=add(P[n],turned(q,C.T[j]));};
  P.pelvis=add(add(C.P.pelvis,f,-BACK*k*a),up,-spec.drop*k*a);put('pelvis',mul(about(x,rad(spec.pelvis)*a),C.Q.pelvis));
  put('spine',mul(about(x,rad(spec.spine)*a),C.Q.spine));put('chest',mul(about(x,rad(spec.chest)*a),C.Q.chest));put('neck',C.Q.neck);
  for(const d of 'LR')put('fore.'+d+'.scapula',mul(Q.chest,C.q['fore.'+d+'.scapula']));
  return {Q,P,put};
 }
 const plants={};{const {P}=body(rest,1);for(const d of 'LR'){
  const s=d==='L'?1:-1,[tf,tx,tz,heel]=spec.hind[d],e=rad(heel),hip=P['hind.'+d+'.upper'],shoulder=P['fore.'+d+'.upper'],toe=add([hip[0],0,hip[2]],lay(tf,s*tx,tz),k);
  plants['toe'+d]=toe;plants['foot'+d]=lay(-Math.cos(e),0,Math.sin(e));plants['wrist'+d]=add([shoulder[0],0,shoulder[2]],lay(WRIST[0],s*WRIST[1],spec.fore[d][0]),k);
 }}
 return (C,part)=>{
  const a=part===null?1:1-ease(part,...BODY),high=1-a,{Q,P,put}=body(C,a),swell=Math.sin(Math.PI*high);
  // Bone n so that what hangs from it lies towards `to`; w: how much of the hinge's own turn about the bone.
  const aim=(n,to,axis,w,kid)=>{let q=mul(arc(turned(C.Q[n],C.T[kid]),to),C.Q[n]);if(w>0){const u=unit(to),h=turned(q,hinge[n]),p=unit(add(h,u,-dot(h,u))),g=unit(add(axis,u,-dot(axis,u)));q=mul(about(u,Math.atan2(dot(cross(p,g),u),dot(p,g))*w),q);}put(n,q);};
  // A paw: where it lies, one step, where it stands.
  const paw=(from,to,step,more)=>{const level=Math.max(high,step),p=[from[0]+(to[0]-from[0])*step,from[1]+(to[1]-from[1])*level,from[2]+(to[2]-from[2])*step];p[1]+=k*(STEP_UP*Math.sin(Math.PI*step)+more*swell);return p;};
  for(const d of 'LR'){
   const s=d==='L'?1:-1;
   {const n='hind.'+d,U=n+'.upper',L=n+'.lower',M=n+'.metatarsal',T=n+'.paw',row=spec.hind[d],step=part===null?0:ease(part,...STEPS[n]),w=1-step,toe=paw(plants['toe'+d],E.P[T],step,row[5]);
    const hock=add(toe,between(plants['foot'+d],unit(sub(E.P[M],E.P[T])),Math.max(high,step)),length(C,M,T)),hip=P[U],way=add(scaled(unit(lay(row[4][0],s*row[4][1],row[4][2])),w),unit(sub(C.P[L],scaled(add(C.P[U],C.P[M]),.5))),step),knee=middle(hip,hock,length(C,L,U),length(C,M,L),way),axis=cross(sub(knee,hip),sub(hock,knee));
    aim(U,sub(knee,hip),axis,w,L);aim(L,sub(hock,knee),axis,w,M);aim(M,sub(toe,hock),x,w,T);put(T,E.Q[T]);}
   {const n='fore.'+d,U=n+'.upper',L=n+'.lower',T=n+'.paw',row=spec.fore[d],step=part===null?0:ease(part,...STEPS[n]),w=1-step,wrist=paw(plants['wrist'+d],E.P[T],step,row[2]);
    const shoulder=P[U],way=add(scaled(unit(lay(ELBOW[0],s*ELBOW[1],row[1])),w),unit(sub(C.P[L],scaled(add(C.P[U],C.P[T]),.5))),step),elbow=middle(shoulder,wrist,length(C,L,U),length(C,T,L),way),axis=cross(sub(elbow,shoulder),sub(wrist,elbow));
    aim(U,sub(elbow,shoulder),axis,w,L);aim(L,sub(wrist,elbow),axis,w,T);put(T,E.Q[T]);}
  }
  for(let i=0;i<3;i++){
   const n='tail_'+(i+1),p=rad(spec.tail[i]),y=rad(CURL[i]),flat=scaled(f,-Math.cos(p)),to=[flat[0]*Math.cos(y)+flat[2]*Math.sin(y),Math.sin(p),flat[2]*Math.cos(y)-flat[0]*Math.sin(y)];
   put(n,mul(about(x,rad(TAIL_UP)*swell),slerp(mul(arc(turned(C.Q[n],C.T[i===0?'tail_2':'tail_3']),to),C.Q[n]),C.Q[n],high)));
  }
  return {turn:n=>mul(back(Q[PARENT[n]]),Q[n]),pelvis:turned(back(Q.root),sub(P.pelvis,P.root))};
 };
}

const made=new WeakMap();
/** For a body whose kind is known here: the animations of its lying clips -> those that take their place (Map); else null. */
export function layWolfDown(asset,config){const work=layingWolfDown(asset,config);let step;do step=work.next();while(!step.done);return step.value;}
/** The same, one pose at a time (wolf-encounter.js prepareAnimatorAsync): whoever asks afterwards finds it done. */
export function* layingWolfDown(asset,config){
 const spec=LIE[kindOf(config)];if(!spec)return null;
 const groups=new Map(asset.animationGroups.map(group=>[group.name,group])),clips=[WOLF_CLIPS.rest,WOLF_CLIPS.alert,WOLF_CLIPS.rise].map(name=>groups.get(name));if(clips.some(group=>!group))return null;
 const [rest,alert,rise]=clips.map(reader);if(!rest||!alert||!rise)return null;
 const key=rest.turn('pelvis').animation;let result=made.get(key);if(result)return result;
 const last=r=>r.turn('fore.L.upper').animation.getKeys().at(-1).frame,end=last(rise),pose=lying(spec,rest.pose(0),rise.pose(end)),news=[];result=new Map();
 // every: how many of the clip's own keys go by for one of the new (breath is slow, the head's rise quicker, a step quickest)
 for(const [r,every,gets_up] of [[rest,6,false],[alert,2,false],[rise,1,true]]){
  const long=['neck','fore.L.upper','chest'].map(n=>r.turn(n).animation.getKeys()).reduce((a,b)=>b.length>a.length?b:a),frames=long.filter((key,i)=>i%every===0||i===long.length-1).map(key=>key.frame),keys={},place=[];for(const n of MADE)keys[n]=[];
  for(const frame of frames){
   yield;if(made.has(key))return made.get(key);// (another body of the kind was quicker)
   const p=pose(r.pose(frame),gets_up?frame/end:null);place.push({frame,value:new Vector3(...p.pelvis)});
   for(const n of MADE){const q=p.turn(n),before=keys[n].at(-1)?.value;keys[n].push({frame,value:before&&before.x*q[0]+before.y*q[1]+before.z*q[2]+before.w*q[3]<0?new Quaternion(-q[0],-q[1],-q[2],-q[3]):new Quaternion(...q)});}
  }
  const take=(own,list)=>{const a=new Animation(own.name+'-lying',own.targetProperty,own.framePerSecond,own.dataType,own.loopMode);a.setKeys(list,true);result.set(own,a);news.push({animation:a});};
  take(r.place('pelvis').animation,place);for(const n of MADE)take(r.turn(n).animation,keys[n]);
 }
 packAnimationGroup({targetedAnimations:news});made.set(key,result);return result;
}

// ----- the ground under one that lies
const lean=new Quaternion(),STEEPEST=.45;
/** Where it is as its pose is laid or put off (wolf-v02-encounter.js): the slope is that place's. A pose that was put off (calm-foes.js) is asked for later, when somebody may have pushed the body aside, and must come out as if it had been laid at once. */
export function noteLyingPlace(encounter){const a=encounter.actor;if(!a)return;const at=encounter.lieAt??={x:0,z:0,yaw:0};at.x=a.position.x;at.z=a.position.z;at.yaw=a.rotation.y;}
/** Turns the carrier as the ground slopes, by the share of lying in the picture, and says how much higher it is to stand where the ground is hollow. The slope is asked once for a place (whoever lies does not move). */
export function leanWithGround(encounter){
 const share=encounter.animator.lieShare?.()??0,ground=share>0?encounter.world?.terrain:null;if(!ground?.heightAt)return 0;
 const at=encounter.lieAt,x=at?at.x:encounter.actor.position.x,z=at?at.z:encounter.actor.position.z,yaw=at?at.yaw:encounter.actor.rotation.y,map=encounter.world.mapId??null,has=encounter.lieGround??={x:NaN,z:NaN,yaw:NaN,map:null,ahead:0,side:0,dip:0};// (no hold on the map's ground: a wolf may outlive it)
 if(has.map!==map||has.x!==x||has.z!==z||has.yaw!==yaw){
  const r=.5*(encounter.config?.height??1.5),s=Math.sin(yaw)*r,c=Math.cos(yaw)*r,a=ground.heightAt(x+s,z+c),b=ground.heightAt(x-s,z-c),l=ground.heightAt(x+c,z-s),m=ground.heightAt(x-c,z+s);
  has.map=map;has.x=x;has.z=z;has.yaw=yaw;has.ahead=(a-b)/(2*r);has.side=(l-m)/(2*r);has.dip=Math.max(0,Math.min(.12,(a+b+l+m)/4-ground.heightAt(x,z)));
  if(!Number.isFinite(has.ahead+has.side+has.dip))has.ahead=has.side=has.dip=0;
 }
 const steep=Math.hypot(has.ahead,has.side),carrier=encounter.carrier;
 if(steep>=1e-4){const angle=Math.min(STEEPEST,Math.atan(steep))*share/2,s=Math.sin(angle)/steep;lean.set(-has.ahead*s,0,has.side*s,Math.cos(angle));lean.multiplyToRef(carrier.rotationQuaternion,carrier.rotationQuaternion);}
 return has.dip*share/(encounter.config?.scale??1);
}
