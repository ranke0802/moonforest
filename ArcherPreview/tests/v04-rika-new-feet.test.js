// The new Rika's feet in the ring of guards (page/src/motions/lead.js). Author's pictures of 2026-12-30, 20:07: her legs stood crossed in seven of nine guards. A body stands with its feet apart: the hilt at the right, the
// left foot ahead; the hilt at the left, the right one; each foot stays where it stands until it steps; an ankle that has bent as far as it goes lifts its heel.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Matrix} from '@babylonjs/core';
import {newRikaPlayer,newRikaStage,newRikaStep} from './helpers/new-rika-stage.js';
import {createMeter} from './helpers/joint-angles.js';

const AHEAD={vom_tag:'Left',ochs_right:'Left',pflug_right:'Left',zwerch_right:'Left',ochs_left:'Right',pflug_left:'Right',zwerch_left:'Right',zwerch_hub:null,alber:null};
test('in every guard her feet stand apart, flat or on the ball, no ankle bent too far; between guards no foot slides, she does not squat in the air, the sheath stays at her hip; in a dash both feet come along',async t=>{
 const st=newRikaStage();t.after(()=>st.release());const p=await newRikaPlayer(st,{newRika:true}),{rig,root,rika}=p.played.rika,rows=rig.joints.filter(j=>j.restQ&&!/cloth|puff|half_|bust|fold|scapula|trap|delt|sleeve|^pit|axfront|axrear|^elbow[LR]$/i.test(j.name)),index=new Map(rows.map((j,i)=>[j,i]));
 const nodes=rows.map(j=>{let up=j;do up=up.parent<0?null:rig.joints[up.parent];while(up&&!index.has(up));return {name:j.name,parent:up?index.get(up):-1,bind:[...Matrix.Compose(j.node.scaling,j.restQ,j.restP).m]};}),[l,r]=rika.hinge??[],meter=createMeter(nodes,l?{flexTo:{L:l,R:r}}:{});
 const line=n=>{const up=[];for(let k=n;k?.computeWorldMatrix;k=k.parent)up.push(k);while(up.length)up.pop().computeWorldMatrix(true);return n.getAbsolutePosition();},at=name=>line(rig.joint(name).node).clone();
 // seen from her own hips: to her left, ahead (metres)
 const own=v=>{const o=v.subtract(root.position),y=-p.actor.rotation.y,c=Math.cos(y),s=Math.sin(y);return [o.x*c+o.z*s,-o.x*s+o.z*c];};
 const sole={},step=(n,each)=>{for(let i=0;i<n;i++)newRikaStep(st,[p],1/60,()=>each?.(i));},knees=()=>{const a=meter.measure(k=>{line(rows[k].node);return rows[k].node.getWorldMatrix().m;});return [a['L.knee'],a['R.knee'],a['L.ankle'],a['R.ankle']];};
 step(60);for(const s of ['Left','Right'])sole[s]=at(s+'ToeBase').y;p.attack();step(120);let slid=[0,''],turned=[0,''],bent=[0,''],folds=[0,''],sinks=[0,''],deep=[0,''],stood=0,from='';
 const watch=(g,on=0)=>{const last={},angle=[];return i=>{for(const s of ['Left','Right']){const q=at(s+'ToeBase'),had=last[s];
    // (a foot is on the ground while its ball is; the first pictures of a guard that is called out of another movement are not hers)
    if(had&&i>on&&q.y-sole[s]<.006&&had.y-sole[s]<.006){had.way+=Math.hypot(q.x-had.x,q.z-had.z);if(had.way>slid[0])slid=[had.way,`${s} foot, ${from} to ${g} ${(i/60).toFixed(2)} s`];}else if(had)had.way=0;last[s]={x:q.x,y:q.y,z:q.z,way:had?.way??0};}
   const a=knees();if(angle[0])for(let k=0;k<2;k++){const d=Math.abs(a[k]-angle[0][k]);if(d>turned[0])turned=[d,`${'LR'[k]} knee, ${from} to ${g} ${(i/60).toFixed(2)} s`];}angle[0]=a;const when=`${from} to ${g} ${(i/60).toFixed(2)} s`,low=stood-(at('Hips').y-p.actor.position.y),both=Math.min(a[0],a[1]),lies=rika.lies.deepest;
   // (while a guard changes the game carries her half a metre aside in a fifth of a second and its hips sink by 14 to 20 cm for a low step: with both feet off the ground she sat in the air)
   if(both>folds[0])folds=[both,when];if(low>sinks[0])sinks=[low,when];if(lies>deep[0])deep=[lies,when];if(i>on)for(let k=2;k<4;k++)if(a[k]>bent[0])bent=[a[k],`${'LR'[k-2]} ankle, ${from} to ${g} ${(i/60).toFixed(2)} s`];};};
 const names=Object.keys(AHEAD),said=[];p.guard('alber');step(110);from='alber';stood=at('Hips').y-p.actor.position.y;
 for(const g of [...names,'ochs_left','alber','ochs_right','pflug_left','zwerch_hub','vom_tag','pflug_right']){p.guard(g);const see=watch(g,8);let still=null,moved=0;step(100,i=>{see(i);if(i===70)still=['Left','Right'].map(s=>at(s+'ToeBase'));if(i>70)['Left','Right'].forEach((s,k)=>{moved=Math.max(moved,Math.hypot(at(s+'ToeBase').x-still[k].x,at(s+'ToeBase').z-still[k].z));});
   if(i===99){const [a,b]=['Left','Right'].map(s=>own(at(s+'Foot'))),across=a[0]-b[0],ahead=a[1]-b[1],k=knees();said.push(`${g} ${(across*100).toFixed(0)}/${(ahead*100).toFixed(0)}`);assert.ok(across>.20,`${g}: her ankles stand ${(across*100).toFixed(0)} cm apart`);if(AHEAD[g])assert.ok(AHEAD[g]==='Left'?ahead>.3:ahead<-.3,`${g}: the other foot is ahead (${(ahead*100).toFixed(0)} cm)`);
    assert.ok(Math.max(k[2],k[3])<35,`${g}: an ankle bent by ${Math.max(k[2],k[3]).toFixed(0)}`);assert.ok(moved<.004,`${g}: a foot moves by ${(moved*1000).toFixed(1)} mm while she only stands`);}});from=g;stood=Math.min(stood,at('Hips').y-p.actor.position.y);}
 // the feint of the first guard: four metres in a moment. Her feet come with her
 p.guard('vom_tag');step(110);from='vom_tag';const x0=p.actor.position.clone();let far=0;p.guard('alber');const see=watch('alber',8);step(80,i=>{see(i);const h=at('Hips');for(const s of ['Left','Right']){const q=at(s+'Foot');far=Math.max(far,Math.hypot(q.x-h.x,q.z-h.z));}});const went=p.actor.position.subtract(x0).length();
 t.diagnostic(`ankles across/ahead, cm: ${said.slice(0,9).join(', ')}; most a standing foot slides ${(slid[0]*100).toFixed(1)} cm (${slid[1]}); a knee turns at most ${turned[0].toFixed(0)} degrees a picture (${turned[1]}); an ankle at most ${bent[0].toFixed(0)} (${bent[1]}); both knees at once ${folds[0].toFixed(0)} (${folds[1]}); her hips at most ${(sinks[0]*100).toFixed(1)} cm under where they stand (${sinks[1]}); the sheath ${(deep[0]*1000).toFixed(1)} mm in her; the feint went ${went.toFixed(1)} m, her feet at most ${far.toFixed(2)} m from under her`);
 assert.ok(slid[0]<.03,`a foot slides ${(slid[0]*100).toFixed(1)} cm: ${slid[1]}`);assert.ok(turned[0]<45,`${turned[1]}: ${turned[0].toFixed(0)} degrees`);assert.ok(bent[0]<48,`${bent[1]}: ${bent[0].toFixed(0)}`);assert.ok(folds[0]<98,`both knees fold to ${folds[0].toFixed(0)} degrees: ${folds[1]}`);assert.ok(sinks[0]<.07,`her hips sink by ${(sinks[0]*100).toFixed(1)} cm: ${sinks[1]}`);assert.ok(deep[0]<.012,`the sheath is ${(deep[0]*1000).toFixed(1)} mm in her: ${deep[1]}`);assert.ok(far<.85,`a foot stays ${far.toFixed(2)} m behind`);p.dispose();
});

test('at uneven 25-35 fps, walking in guard does not flicker between planted and walking legs, and releasing a guard does not snap feet in one frame',async t=>{
 const st=newRikaStage();t.after(()=>st.release());const p=await newRikaPlayer(st,{newRika:true}),{rig,root,rika}=p.played.rika;
 const lMod=rika.motions.list.find(m=>m.name==='lead');
 const line=n=>{const up=[];for(let k=n;k?.computeWorldMatrix;k=k.parent)up.push(k);while(up.length)up.pop().computeWorldMatrix(true);return n.getAbsolutePosition().clone();};
 const rel=name=>line(rig.joint(name).node).subtract(root.position);
 for(let i=0;i<40;i++)newRikaStep(st,[p],1/60);
 p.attack();for(let i=0;i<80;i++)newRikaStep(st,[p],1/60);
 let seed=4242,fi=0;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
 const jdt=()=>++fi%17===0?.082:.025+rnd()*.030;

 // 1) Walk + steer + switch guards under 25-35fps jitter: no rapid lead<->guard toggle flickering (was 15 toggles, now <=6)
 p.guard('pflug_right');for(let i=0;i<30;i++)newRikaStep(st,[p],1/60);
 let leadToggles=0,prevLead=null;
 for(let i=0;i<100;i++){
  p.move.x=Math.sin(i*.08)*.6;p.move.y=i<70?.85:0;
  if(i===35)p.guard('ochs_left');if(i===75)p.guard('alber');
  newRikaStep(st,[p],jdt(),()=>{const lo=!!lMod.info.on;if(prevLead!==null&&lo!==prevLead)leadToggles++;prevLead=lo;});
 }
 p.move.x=0;p.move.y=0;
 assert.ok(leadToggles<=6,`walk+guard toggled lead ${leadToggles} times under 25-35fps jitter`);

 // 2) Releasing ochs_left -> idle under 25-35fps jitter must ease feet smoothly without a 150-164mm single-frame snap
 p.guard('ochs_left');for(let i=0;i<40;i++)newRikaStep(st,[p],1/60);
 let prevL=null,prevR=null,maxL=0,maxR=0;
 newRikaStep(st,[p],1/60,()=>{prevL=rel('LeftFoot');prevR=rel('RightFoot');});
 p.loose();
 for(let i=0;i<24;i++){
  let curL=null,curR=null;
  newRikaStep(st,[p],jdt(),()=>{curL=rel('LeftFoot');curR=rel('RightFoot');});
  maxL=Math.max(maxL,curL.subtract(prevL).length());maxR=Math.max(maxR,curR.subtract(prevR).length());
  prevL=curL;prevR=curR;
 }
 assert.ok(maxL<.11,`left foot snapped ${(maxL*1000).toFixed(0)} mm on guard release`);
 assert.ok(maxR<.12,`right foot snapped ${(maxR*1000).toFixed(0)} mm on guard release`);
 p.dispose();
});
