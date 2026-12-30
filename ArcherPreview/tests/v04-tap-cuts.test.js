// The normal attack with the longsword. User 2026-12-30: "일반공격시 우 옥스에서 좌 플루크, 이어서 공격시 좌 플루크에서 우플루크, 다시 좌 플루크 , 우 옥스로 변경해줘", "한쪽팔이 어정쩡하게 안움직이고 그대로 있음",
// "검격이 머리쪽에서 둥글게둥글게 하는거 같음", "검술모드 사용하는 모든 캐릭터 동일하게". Four cuts from guard to guard, both hands on the hilt: three fall slanting through what stands ahead (right, left, right),
// the fourth rises; the blade never goes over or round her head. What a tap costs and does stays what it was (longsword-review/tap-cuts.js).
//   SHOW=1 node --test tests/v04-tap-cuts.test.js   prints what is measured
import test from 'node:test';
import assert from 'node:assert/strict';
import {ArcRotateCamera,NullEngine,Scene,Vector3} from '@babylonjs/core';
import {createLeverController} from '../src/longsword-review/lever-controller.js';
import {createLongswordBiomechanics} from '../src/longsword-review/longsword-biomechanics.js';
import {GUARDS} from '../src/longsword-review/meisterhau-data.js';
import {LOW_TAP_CUTS,TAP_BEATS,TAP_CUTS,createTapStance,nextTapCut,tapPhase} from '../src/longsword-review/tap-cuts.js';
import {PLAYER_STRIKES,PlayerStrikeSampler,TAP_STRIKES,strikeAimYaw,strikesOf} from '../src/player-strikes.js';
import {playerDimensions} from '../src/player-dimensions.js';
import {STRIKE_LUNGE,strikeLungeStep} from '../src/v03/strike-approach.js';
import {createScabbardStance} from '../src/v03/scabbard-stance.js';
import {wavesOf} from '../src/v03/sword-wave-data.js';
import {V2_COMBO,WarriorV2Controller} from '../src/warrior-v2.js';
import {flips} from './helpers/joint-angles.js';
import {meterOf} from './helpers/warrior-meter.js';
import {createWarriorRig,warriorConfig} from './helpers/warrior-rig.js';

const D=180/Math.PI,DT=1/60,SHOW=!!process.env.SHOW,V=Vector3,LONG={slash:1.5/1.8,attack:3/2.88};
const OTHERS=['zwerch_hub','vom_tag','zwerch_right','alber','zwerch_left','ochs_left'];

test('the tap is four cuts, each begins in the guard the last one ended in; a new chain begins with the cut out of the guard she stands in, else in the right Ochs',()=>{
 for(const cuts of [TAP_CUTS,LOW_TAP_CUTS]){
  assert.deepEqual(cuts.map(c=>[c.from,c.to]),[['ochs_right','pflug_left'],['pflug_left','pflug_right'],['pflug_right','pflug_left'],['pflug_left','ochs_right']]);
  // 1 and 3 from the right above, 2 from the left above, 4 from the left below; the two hits of old take turns in them
  assert.deepEqual(cuts.map(c=>c.zone),['high_right','high_left','high_right','low_left']);assert.deepEqual(cuts.map(c=>c.tap),['slash','attack','slash','attack']);
  for(const c of cuts){assert.equal(c.move.attackZone,c.zone);assert.ok(GUARDS[c.from]&&GUARDS[c.to]);}
 }
 assert.deepEqual([0,1,2,3].map(i=>nextTapCut(i).index),[1,2,3,0]);
 assert.equal(nextTapCut(-1).index,0);assert.equal(nextTapCut(-1,'pflug_right').index,2);assert.equal(nextTapCut(-1,'pflug_left').index,1);assert.equal(nextTapCut(-1,'ochs_right').index,0);for(const id of OTHERS)assert.equal(nextTapCut(-1,id).index,0);
 assert.equal(nextTapCut(-1,null,true),LOW_TAP_CUTS[0]);
});

test('a tap costs, lasts and does what it did: the same two hits, their breath, damage and length; only when the blade is there is new',()=>{
 const run=cut=>{const c=new WarriorV2Controller({durations:{idle:4,run:.8,attack:3,slash:1.5,dodge:2,judgment:3,shieldPush:2,guard:1}}),out=[];let made=0;if(cut)c.cutOf=(kind,action)=>nextTapCut(++made-2);
  c.attack();let t=0,last=null;for(let i=0;i<60*6;i++){t+=DT;const r=c.update(DT,{x:0,y:0,alive:true});if(r.actionId!==last){last=r.actionId;out.push([r.state,+t.toFixed(3),Math.round(c.stamina),r.cut?.index??null]);if(r.actionId!=null)c.attack();}}return out;};
 const old=run(false),now=run(true);assert.ok(old.length>5);assert.deepEqual(now.map(r=>r.slice(0,3)),old.map(r=>r.slice(0,3)));assert.deepEqual(now.filter(r=>/slash|attack/.test(r[0])).map(r=>r[3]).slice(0,5),[0,1,2,3,0]);assert.ok(old.every(r=>r[3]===null));
 assert.deepEqual(V2_COMBO,['slash','attack']);
 for(const [tap,clip] of [['slash',1.5],['attack',3]]){
  const was=PLAYER_STRIKES[tap],is=TAP_STRIKES[tap],b=TAP_BEATS[tap];assert.equal(is.length,was.length);assert.deepEqual(is.map(s=>[s.damage,s.interruptsBoss]),was.map(s=>[s.damage,s.interruptsBoss]));
  assert.ok(Math.abs(b.seconds-LONG[tap])<1e-9);assert.ok(b.end<1&&b.turn<b.hit[0]&&b.hit[1]<b.end);for(const s of is)assert.ok(s.from<s.to&&s.from/clip>=b.hit[0]-1e-9&&s.to/clip<=b.hit[1]+1e-9);
  assert.equal(strikesOf({state:tap}),was);assert.equal(strikesOf({state:tap,cut:TAP_CUTS[0]}),is);assert.equal(strikeAimYaw(tap,TAP_CUTS[0]),0);
  // as many waves, with the same share each
  for(const c of TAP_CUTS)if(c.tap===tap)assert.deepEqual(wavesOf({state:tap,cut:c}).map(w=>w.thrust),wavesOf({state:tap}).map(w=>w.thrust));
 }
 // the blade goes along its way once, and only ahead
 for(const comes of ['','up','over'])for(const tap of ['slash','attack']){let last=0;for(let s=0;s<=1;s+=.002){const p=tapPhase(tap,s,comes);assert.ok(p>=last-1e-9&&p<=1);last=p;}assert.equal(last,1);}
});

test('the lever that moves a rival of his own taps in the same four cuts; behind a shield it keeps the old clips',()=>{
 const seen=set=>{const lever=createLeverController({});lever.setGuardSet?.(set);const out=[];for(let k=0;k<5;k++){lever.triggerTapAttack();let hit=0;for(let i=0;i<200;i++){lever.step(DT,{});const s=lever.state;if(s.tapAttack&&!out[k])out[k]=[s.tapState,s.tapCut?.index??null];if(s.tapActiveHit)hit++;if(!s.tapAttack&&out[k])break;}if(out[k])out[k].push(hit>3);}return out;};
 assert.deepEqual(seen('full'),[['slash',0,true],['attack',1,true],['slash',2,true],['attack',3,true],['slash',0,true]]);
 for(const [state,index,hit] of seen('heavy')){assert.equal(index,null);assert.ok(hit&&/slash|attack/.test(state));}
});

// ---- on her own skeleton, as the game draws her: her stand with the drawn sword (scabbard-stance.js) under it, the step at the foe with it
function stage(t){const engine=new NullEngine(),scene=new Scene(engine);t.after(()=>{scene.dispose();engine.dispose();});scene.useRightHandedSystem=true;scene.activeCamera=new ArcRotateCamera('c',0,1,5,V.Zero(),scene);return scene;}
async function fencer(t){
 const scene=stage(t),rig=await createWarriorRig(scene,'warrior'),bio=createLongswordBiomechanics({scene,actor:rig.root,nodes:rig.nodes,applyInitialScale:false,arms:'human'}),stance=createScabbardStance({scene,actor:rig.root,nodes:rig.nodes}),meter=meterOf(rig),tap=createTapStance();
 bio.setSwordScale(1.15);stance.setCombatScale(1.15);const node=n=>rig.nodes.find(x=>x.name.endsWith('mixamorig:'+n)),at=n=>{const x=node(n);x.computeWorldMatrix(true);return x.getAbsolutePosition().clone();},sword=rig.nodes.find(x=>/Golden_Oathblade$/.test(x.name)),target=new V(0,1.2,2.4);
 const body={x:0,z:0,yaw:0,size:1,ahead:0,moves:false,ankles:out=>bio.anklesNow(out)};let z=0,raised=0,id=0,last=null;
 const one={rig,bio,sword,tap,scene,
  // One picture: what the lever or the tap says, over her stand. Tells how it is.
  frame(show,clip='idle'){
   bio.restore();stance.restore();rig.animator.transition(clip,{loop:true,blendDuration:.12});rig.animator.update(DT);rig.root.position.z=z;rig.root.computeWorldMatrix(true);
   if(clip==='run'&&!raised)stance.apply({dt:DT,state:'run',moving:true});else if(raised<.999)stance.apply({dt:DT,state:'idle',yields:raised});
   Object.assign(body,{z,size:bio.bodyScale||1});const s=typeof show==='function'?show():show;raised=s?.weight??0;target.z=z+2.4;bio.apply({leverState:s,floorY:0,targetWorldPos:target,walk:null,bindPull:null});meter.settle();
   const m=bio.metrics,a=meter.measure(),turns=meter.turns(),f=last?flips(last.turns,turns):{};let leap=0;for(const k in f)if(/shoulder|elbow|wrist/.test(k))leap=Math.max(leap,f[k]);
   const row={s,a,turns,leap,z,guard:m.guardWorld.clone(),tip:m.tipWorld.clone(),head:at('Head'),feet:[at('LeftFoot'),at('RightFoot')],grip:Math.max(m.leftGripErrMm,m.rightGripErrMm),room:m.minBodyClearanceMm,edge:V.TransformNormal(V.Right(),sword.getWorldMatrix()).normalize()};last=row;return row;},
  stand(n=30,clip='idle'){tap.drop();for(let i=0;i<n;i++)one.frame(null,clip);},
  hold(guard,n=20){const s={active:true,weight:1,mode:'lever_hold',fromGuard:guard,toGuard:guard,currentGuard:guard,phase:1,stepProgress:1,holdClock:.3,leverNx:0,leverNy:0,pivotSeq:1000+(++id),activeCut:false,transition:null};for(let i=0;i<n;i++)one.frame(s);},
  // One tap to its end. travel: how far the step at the foe goes. each(row, seconds).
  cut(cut,each,{travel=true}={}){
   const b=TAP_BEATS[cut.tap],far=travel?STRIKE_LUNGE[cut.tap].distance:0;let share=0,done=0;id++;
   while(share<1){share=Math.min(1,share+DT/b.seconds);const u=Math.max(0,Math.min(1,(share-b.step[0])/(b.step[1]-b.step[0]))),want=far*u*u*(3-2*u);z+=want-done;done=want;body.ahead=far-done;each(one.frame(()=>tap.show(DT,{id,cut,tap:cut.tap,share},false,body)),share*b.seconds);}
   body.ahead=0;
  },
  // the guard is held for the next one, then she lets the sword down
  rest(each,held=12,down=22){for(let i=0;i<held+down;i++)each(one.frame(()=>tap.show(DT,null,i<held,body)),i<held);},
 };
 return one;
}
const BLADE=[0,.25,.5,.75,1];
// The way of the point: where it is highest and lowest, at which height it goes by in the middle, how steep that is seen from behind.
function stroke(rows,rises){
 const P=rows.map(r=>({t:r.t,up:r.tip.y,right:-r.tip.x,ahead:r.tip.z-r.z})),from=P.filter(q=>q.t<.36).reduce((b,q)=>(rises?q.up<b.up:q.up>b.up)?q:b),rest=P.filter(q=>q.t>=from.t&&q.t<.52),to=rest.reduce((b,q)=>(rises?q.up>b.up:q.up<b.up)?q:b),mid=rest.filter(q=>q.t<=to.t).reduce((b,q)=>Math.abs(q.right)<Math.abs(b.right)?q:b);
 return {from:from.up,to:to.up,mid:mid.up,ahead:mid.ahead,when:mid.t,steep:Math.atan2(Math.abs(to.up-from.up),Math.abs(to.right-from.right))*D,goes:to.right-from.right};
}

test('three cuts fall slanting through what stands ahead and the fourth rises; no blade over or behind her head, the true edge first, both hands on the hilt, no joint past what it bears, no leap',async t=>{
 const she=await fencer(t);she.stand();const most={flex:0,side:0,fore:0,elbow:0,leap:0,grip:0,room:1e9,off:0,slide:0};let last=null,rows=[];
 // twice round without a stop: the second round is what a chain looks like
 for(let k=0;k<8;k++){const cut=TAP_CUTS[k%4],rises=k%4===3;rows=[];
  she.cut(cut,(r,sec)=>{r.t=sec;rows.push(r);const s=r.s;
   assert.ok(r.grip<1,`${cut.id} ${sec.toFixed(2)}: a hand ${r.grip.toFixed(1)} mm off the hilt`);most.grip=Math.max(most.grip,r.grip);
   for(const u of BLADE){const p=V.Lerp(r.guard,r.tip,u);assert.ok(!(p.y>r.head.y&&Math.hypot(p.x-r.head.x,p.z-r.head.z)<.22),`${cut.id} ${sec.toFixed(2)}: the blade is over her head`);assert.ok(p.z-r.head.z>-.12,`${cut.id} ${sec.toFixed(2)}: the blade is behind her head by ${(r.head.z-p.z).toFixed(2)} m`);}
   if(k<4&&k===0)return;// (the way out of her stand has a test of its own)
   for(const S of ['R','L'])for(const [key,j] of [['flex','wristFlex'],['side','wristSide'],['fore','foreTwist'],['elbow','elbow']])most[key]=Math.max(most[key],Math.abs(r.a[S+'.'+j]));
   most.leap=Math.max(most.leap,r.leap);most.room=Math.min(most.room,r.room);
   if(last){
    // a foot that stands stays: one of the two moves by less than a centimetre
    const went=[0,1].map(i=>Math.hypot(r.feet[i].x-last.feet[i].x,r.feet[i].z-last.feet[i].z));most.slide=Math.max(most.slide,Math.min(...went));
    if(s.activeCut){const line=r.tip.subtract(r.guard).normalize(),at=x=>V.Lerp(x.guard,x.tip,.72),way=at(r).subtract(at(last));way.subtractInPlace(line.scale(V.Dot(way,line)));most.off=Math.max(most.off,Math.acos(Math.min(1,V.Dot(way.normalize(),r.edge)))*D);}
   }
   last=r;});
  const w=stroke(rows,rises);if(SHOW)console.log(k+1,cut.id.padEnd(14),Object.entries(w).map(([n,v])=>n+' '+v.toFixed(2)).join('  '));
  if(rises){assert.ok(w.from<.6&&w.to>1.75,`it rises from ${w.from.toFixed(2)} to ${w.to.toFixed(2)} m`);assert.ok(w.goes>.7);}else{assert.ok(w.from>1.95&&w.to<.75&&w.to>.5,`${cut.id} falls from ${w.from.toFixed(2)} to ${w.to.toFixed(2)} m`);assert.ok(cut.index===1?w.goes>.7:w.goes<-.7,'to its own side');}
  assert.ok(w.steep>44&&w.steep<62,`${cut.id}: ${w.steep.toFixed(0)} degrees`);assert.ok(w.mid>1.1&&w.mid<1.6&&w.ahead>1.2,`${cut.id} goes by at ${w.mid.toFixed(2)} m, ${w.ahead.toFixed(2)} m ahead`);
  // it is there while it may strike
  const b=TAP_BEATS[cut.tap];assert.ok(w.when>b.hit[0]*b.seconds&&w.when<b.hit[1]*b.seconds,`the middle at ${w.when.toFixed(3)} s`);
  assert.equal(rows.at(-1).s.currentGuard,cut.to);assert.equal(rows.at(-1).s.mode,'lever_hold');
 }
 if(SHOW)console.log(Object.entries(most).map(([n,v])=>n+' '+v.toFixed(1)).join('  '));
 assert.ok(most.flex<=46&&most.side<=30,`wrists ${most.flex.toFixed(0)}, aside ${most.side.toFixed(0)}`);assert.ok(most.fore<=100,`forearm ${most.fore.toFixed(0)}`);assert.ok(most.elbow<=138);assert.ok(most.leap<=28,`a joint turns ${most.leap.toFixed(0)} degrees in one picture`);
 assert.ok(most.room>20,`${most.room.toFixed(0)} mm to the body`);assert.ok(most.off<=30,`the edge ${most.off.toFixed(0)} degrees off its way`);assert.ok(most.slide<.012,`a standing foot goes ${(most.slide*100).toFixed(1)} cm`);
});

test('into the first cut from her stand, from the run and out of every other guard, and down again: evenly, no leap, no arm hanging',async t=>{
 const she=await fencer(t),say=[];
 const look=(label,go,limit)=>{const w={flex:0,side:0,fore:0,elbow:0,leap:0,room:1e9,fast:0};let last=null;go(r=>{for(const S of ['R','L'])for(const [key,j] of [['flex','wristFlex'],['side','wristSide'],['fore','foreTwist'],['elbow','elbow']])w[key]=Math.max(w[key],Math.abs(r.a[S+'.'+j]));w.leap=Math.max(w.leap,r.leap);w.room=Math.min(w.room,r.room);if(last)w.fast=Math.max(w.fast,V.Distance(r.tip,last.tip)/DT);last=r;});
  if(SHOW)console.log(label.padEnd(24),Object.entries(w).map(([n,v])=>n+' '+v.toFixed(0)).join('  '));const [bend,side,fore,leap]=limit;
  if(w.flex>bend)say.push(`${label}: wrist ${w.flex.toFixed(0)}`);if(w.side>side)say.push(`${label}: wrist aside ${w.side.toFixed(0)}`);if(w.fore>fore)say.push(`${label}: forearm ${w.fore.toFixed(0)}`);if(w.leap>leap)say.push(`${label}: a joint turns ${w.leap.toFixed(0)} in one picture`);if(w.fast>34)say.push(`${label}: the point ${w.fast.toFixed(0)} m/s`);if(w.room<8)say.push(`${label}: ${w.room.toFixed(0)} mm to the body`);};
 for(const low of [false,true]){const cuts=low?LOW_TAP_CUTS:TAP_CUTS,at=low?', at a wolf':'';
  she.stand();look('from her stand'+at,each=>she.cut(cuts[0],each),[50,50,108,34]);look('down from the left Pflug'+at,each=>she.rest(each),[50,50,108,34]);
  she.stand(30,'run');look('on the run'+at,each=>she.cut(cuts[0],each),[52,50,108,40]);she.stand(4);
  for(const id of OTHERS){she.stand(8);she.hold(id);she.tap.from(id,1);look('from '+id+at,each=>she.cut(nextTapCut(-1,id,low),each),id==='ochs_left'||id==='zwerch_hub'?[56,52,160,60]:[50,40,108,34]);}
 }
 // after the fourth: down out of the right Ochs
 she.stand();for(const c of TAP_CUTS)she.cut(c,()=>{});look('down from the right Ochs',each=>she.rest(each),[52,54,108,36]);
 // begun, broken off by a hit, begun again: from where the sword is
 she.stand();let n=0;look('broken off and on again',each=>{she.cut(TAP_CUTS[0],r=>{if(n++<16)each(r);});},[50,50,108,34]);
 assert.deepEqual(say,[]);
});

test('at a wolf she goes down with the blade: it is at the height of its back over it',async t=>{
 const she=await fencer(t);she.stand();for(let k=0;k<4;k++){const rows=[];she.cut(LOW_TAP_CUTS[k],(r,sec)=>{r.t=sec;rows.push(r);});const w=stroke(rows,k===3);if(SHOW)console.log('low',LOW_TAP_CUTS[k].id.padEnd(14),Object.entries(w).map(([n,v])=>n+' '+v.toFixed(2)).join('  '));assert.ok(w.mid<.95,`${LOW_TAP_CUTS[k].id} goes by at ${w.mid.toFixed(2)} m`);assert.ok(k===3?w.from<.45:w.to<.5);}
});

test('the step at the foe is as long as ever and is there with the blade; each tap strikes as often as it did',async t=>{
 const player=(z=0)=>({position:new V(0,0,z),rotation:{y:0}}),dim=playerDimensions(player());
 for(const tap of ['slash','attack']){const go=cut=>{const p=player(),s={id:null,done:0,span:0,foe:null,reach:0};let t=0,at=0;const clip=tap==='slash'?1.5:3;for(;t<clip;t+=clip/50){const d=strikeLungeStep(s,p,{state:tap,actionId:1,clipTime:t,cut},STRIKE_LUNGE[tap],null,null,false,dim.ratio,clip,DT,true);p.position.z+=d;if(d>1e-6)at=t/clip*LONG[tap];}return [p.position.z,at,s.left];};
  const was=go(null),is=go(TAP_CUTS[0]);assert.ok(Math.abs(was[0]-is[0])<.01,`${was[0].toFixed(3)} and ${is[0].toFixed(3)} m`);assert.ok(is[1]>.25&&is[1]<.42,`the step ends at ${is[1].toFixed(2)} s`);assert.ok(is[2]<1e-6);}
 // the sampler: one blow (two in the second tap) of each kind, each with its own window
 const she=await fencer(t);she.stand();const sampler=new PlayerStrikeSampler(),got={};let k=0;
 for(const cut of TAP_CUTS){k++;const clip=cut.tap==='slash'?1.5:3;she.cut(cut,(r,sec)=>{const hit=sampler.sample({actionId:k,state:cut.tap,cut,clipTime:sec/LONG[cut.tap]*clip,actionElapsed:sec},she.sword,null,true,0,0,playerDimensions(she.rig.root));for(const c of hit?.contacts??[])(got[cut.id]??=new Map()).set(c.window.id,c.window.damage);});}
 assert.deepEqual(Object.fromEntries(Object.entries(got).map(([id,m])=>[id,[...m]])),{oberhau:[['cut',20]],left_oberhau:[['cut',18],['cut-through',20]],right_oberhau:[['cut',20]],unterhau:[['cut',18],['cut-through',20]]});
});
