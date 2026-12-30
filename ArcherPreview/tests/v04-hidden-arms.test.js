// Chapter 2: while Elena is played on her feet the warrior's own model is hidden and nobody takes a pose from it: how its arms hang is not worked out (warrior-scabbard.js, scabbard-stance.js unseen, party.js get unseen).
// Everything else of the scabbard goes on in the same pictures: whether the sword is in the sheath, when it is drawn and put back, when an attack that waited for it is let go; and the picture in which somebody takes her
// pose again (a dodge, a fall, the saddle, Joachim) has every joint to the last bit.
import test from 'node:test';
import assert from 'node:assert/strict';
import {ArcRotateCamera,Matrix,NullEngine,Scene,Vector3} from '@babylonjs/core';
import {parseHTML} from 'linkedom';
import {createWarriorScabbard} from '../src/v03/warrior-scabbard.js';
import {createParty} from '../src/v03/party/party.js';
import {createWarriorRig} from './helpers/warrior-rig.js';

// What only the pose turns: arms, hands, trunk, neck and head.
const POSED=/Shoulder|Arm|Hand|Spine|Neck|Head|neck|head/;
test('the hidden warrior keeps every clock, every mode and the place of her sword, and stands right in the picture in which her pose is wanted again',async t=>{
 const engine=new NullEngine(),scene=new Scene(engine);t.after(()=>{scene.dispose();engine.dispose();});scene.useRightHandedSystem=true;scene.activeCamera=new ArcRotateCamera('c',0,1,5,Vector3.Zero(),scene);
 const make=async(name,hides)=>{const rig=await createWarriorRig(scene,name),find=re=>rig.nodes.find(n=>re.test(n.name))??null,sword=find(/^Golden_Oathblade$/),shield=find(/^Bunnyguard_Shield$/);return {rig,hides,sword,scab:createWarriorScabbard({scene,actor:rig.root,nodes:rig.nodes,sword,shield,initialMode:'noncombat'}),built:0};};
 const seen=await make('seen',false),hidden=await make('hidden',true),both=[seen,hidden];assert.ok(seen.sword);
 const pairs=seen.rig.container.transformNodes.map((n,i)=>[n,hidden.rig.container.transformNodes[i]]).filter(([n])=>n.rotationQuaternion);assert.ok(pairs.length>50);assert.ok(pairs.filter(([n])=>POSED.test(n.name)).length>20);
 const compose=Matrix.ComposeToRef;let built=0;Matrix.ComposeToRef=(...a)=>{built++;return compose.apply(Matrix,a);};t.after(()=>{Matrix.ComposeToRef=compose;});
 // unseen: as party.js says it. A press of the attack is Elena's own (she casts), but the warrior's clock for it is tried as well.
 const PHASES=[[70,{},true],[60,{moving:true},true],[40,{moving:true,sprinting:true},true],[30,{dialogueOpen:true},true],[90,{inCombat:true},true],[50,{inCombat:true,moving:true},true],[40,{inCombat:true,state:'dodge',moving:true},false],[30,{inCombat:true},true],
  [240,{},true],[25,{state:'dodge',moving:true},false],[30,{},true],[30,{airborne:true,state:'jump'},false],[40,{},true],[30,{staggered:true,state:'hit'},false],[40,{},true],[50,{ridingPhase:'mounted'},false],[60,{},true],[80,{},true,'press'],[200,{},true],[60,{state:'guard',guarding:true},true],[200,{},true],[60,{},false]];
 let frame=0,wanted=0,apart=0,calm={seen:0,hidden:0,n:0},modes=new Set();
 for(const [length,say,unseen,act] of PHASES){
  if(act)for(const one of both)assert.equal(one.scab.beginAttackDraw({held:false}),true);
  for(const one of both)one.rig.animator.transition(say.moving?'run':'idle',{clipTime:0,loop:true});
  for(let i=0;i<length;i++,frame++){
   for(const one of both){
    one.scab.restore();one.rig.root.position.set(Math.sin(frame*.01)*3,0,Math.cos(frame*.013)*2);one.rig.root.rotation.y=frame*.007;one.rig.animator.update(1/60);one.rig.root.computeWorldMatrix(true);
    const before=built;one.scab.update({dt:1/60,state:say.moving?'run':'idle',...say,unseen:one.hides&&unseen});one.built=built-before;
   }
   const label=`picture ${frame} ${JSON.stringify(say)}`,a=seen.scab.inspect(),b=hidden.scab.inspect();
   for(const key of Object.keys(a))assert.equal(b[key],a[key],`${label}: ${key}`);assert.equal(hidden.scab.calmTimer,seen.scab.calmTimer,label);assert.equal(hidden.scab.shieldOnBack,seen.scab.shieldOnBack,label);assert.equal(hidden.scab.consumeReadyAttackDraw(),seen.scab.consumeReadyAttackDraw(),label+': the attack that waited');
   modes.add(a.mode+(a.transitioning?' '+a.transitionKind:''));
   // The sword hangs from the same joint, in the same place and size.
   assert.equal(hidden.sword.parent.name,seen.sword.parent.name,label);assert.ok(hidden.sword.scaling.equals(seen.sword.scaling),label);
   if(a.swordInScabbard&&!a.transitioning){const p=seen.sword.computeWorldMatrix(true).m,q=hidden.sword.computeWorldMatrix(true).m;for(let k=0;k<16;k++)assert.equal(q[k],p[k],label+': the sheathed sword');}
   for(const [m,n] of pairs){
    const p=m.rotationQuaternion,q=n.rotationQuaternion,alike=p.x===q.x&&p.y===q.y&&p.z===q.z&&p.w===q.w&&m.position.equals(n.position);
    if(alike)continue;assert.ok(unseen&&(POSED.test(m.name)||m===seen.sword),`${label}: ${m.name} is not the same`);apart++;
   }
   if(!unseen)wanted++;else if(!a.transitioning){calm.seen+=seen.built;calm.hidden+=hidden.built;calm.n++;}
  }
 }
 assert.ok(wanted>200&&apart>1000,wanted+' '+apart);for(const mode of ['noncombat','combat','combat draw','noncombat sheathe'])assert.ok(modes.has(mode),mode+' of '+[...modes]);
 t.diagnostic(`matrices a picture, her pose not wanted: ${(calm.seen/calm.n).toFixed(1)} -> ${(calm.hidden/calm.n).toFixed(1)}`);assert.ok(calm.hidden<calm.seen*.2,'a fifth at most');
});

test('her pose is not wanted only while Elena is played on her feet, in motions of her own',async()=>{
 const {document:doc}=parseHTML('<html><head></head><body><div id="app"></div></body></html>'),line={observers:[],add(fn){this.observers.push(fn);return fn;},remove(fn){this.observers.splice(this.observers.indexOf(fn),1);}};
 const actor={position:{x:0,y:0,z:0},rotation:{y:0},metadata:{},isEnabled:()=>true,getChildMeshes:()=>[],computeWorldMatrix(){},absoluteScaling:{x:1}},c={state:'idle'},world={scene:{isDisposed:false,onBeforeRenderObservable:line},terrain:{heightAt:()=>0},riding:{active:false}};
 const api={world,battle:{encounters:[],combat:{hp:5},playerHp:5,playerMaxHp:5},getPlayer:()=>actor,getController:()=>c,playerModel:()=>null},followed=[];
 const body=({id})=>new Proxy({id,ready:false,shown:false,place:{x:0,y:0,z:0},height:1.6,load(){this.ready=true;return Promise.resolve();},show(on){this.shown=on;},follow(){followed.push(c.state);},dispose(){}},{get:(o,k)=>k in o?o[k]:k==='then'||k==='root'||k==='length'?undefined:()=>undefined,set:(o,k,v)=>{o[k]=v;return true;}});
 const party=createParty({api,doc,root:doc.getElementById('app'),strokes:async()=>null,sword:()=>null,fencer:async()=>null,magic:()=>({update(){},ring(){},pass(){},reset(){},dispose(){},inspect:()=>null}),bodies:body});
 const picture=()=>{for(const fn of [...line.observers])fn();};
 assert.equal(party.unseen,false,'nobody else is there');party.set({members:['elena']});await party.prepare();assert.equal(party.unseen,false,'her model is not hidden yet');picture();assert.equal(party.unseen,true,'Elena stands there');
 for(const state of ['idle','walk','run','guard']){c.state=state;assert.equal(party.unseen,true,state);picture();}assert.deepEqual(followed,[],'and takes no pose from her');
 // Whenever the picture takes her pose, it is wanted, and the other way round.
 for(const state of ['dodge','jump','land','fall','hit','stagger','knockdown','getUp','death','captured']){c.state=state;followed.length=0;const said=party.unseen;picture();if(followed.length)assert.equal(said,false,state+': Elena takes her pose');}
 c.state='idle';for(const word of ['airborne','captured','dead','groggy']){c[word]=true;assert.equal(party.unseen,false,word);c[word]=false;}c.staggerRemaining=.2;assert.equal(party.unseen,false);c.staggerRemaining=0;
 world.riding.active=true;assert.equal(party.unseen,false,'in the saddle');world.riding.active=false;assert.equal(party.unseen,true);
 party.set({members:['joachim']});await party.prepare();picture();assert.equal(party.unseen,false,'Joachim stands in her pose');party.leave();assert.equal(party.unseen,false);party.dispose();
});
