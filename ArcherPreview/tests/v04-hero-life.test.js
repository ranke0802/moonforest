// Rika at ease (src/v03/hero-life.js): what is put on her pose, that it goes, and that nothing of it stays.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ArcRotateCamera,Matrix,NullEngine,Scene,Vector3} from '@babylonjs/core';
import {createHeroLife,HERO_LIFE} from '../src/v03/hero-life.js';
import {GESTURES} from '../src/v03/idle-gestures.js';
import {HINGES,bonesOf} from '../src/v03/joint-settle.js';
import {createScabbardStance} from '../src/v03/scabbard-stance.js';
import {FLIP,createMeter,flips} from './helpers/joint-angles.js';
import {limbDepth} from './helpers/limb-depth.js';
import {createWarriorRig} from './helpers/warrior-rig.js';

const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;scene.activeCamera=new ArcRotateCamera('c',0,1,4,Vector3.Zero(),scene);
const rig=await createWarriorRig(scene),actor=rig.root,nodes=rig.container.transformNodes,rest=()=>rig.animator.update(0);let seed=7;const random=()=>(seed=(seed*16807)%2147483647)/2147483647;
const life=createHeroLife({scene,actor,nodes,random}),named=new Map(nodes.map(n=>[n.name.replace('mixamorig:',''),n])),at=n=>{named.get(n).computeWorldMatrix(true);return named.get(n).getAbsolutePosition().clone();};
const pose=()=>nodes.map(n=>n.rotationQuaternion?.clone()??null),same=(a,b)=>a.every((q,i)=>!q||Math.abs(Math.abs(q.x*b[i].x+q.y*b[i].y+q.z*b[i].z+q.w*b[i].w)-1)<1e-6);
const frame=(o,dt=1/60)=>{life.restore();life.update(dt,o);};
test.after(()=>{life.dispose();scene.dispose();engine.dispose();});

test('she has things of her own, all done with the right hand or shoulder: the left one is at the sheath',()=>{
 assert.deepEqual(Object.keys(GESTURES.rika),['shoulder','gauntlet','hilt']);for(const g of Object.values(GESTURES.rika))assert.equal((g.hand??g.roll).side,'Right');
 assert.deepEqual(life.living.gestures.acts.map(a=>a.name),['shoulder','gauntlet','hilt']);
});
test('nothing of it while she is asked for something; she is awake only after a moment at ease',()=>{
 rest();const was=pose();for(let i=0;i<60;i++)frame({quiet:false});assert.ok(same(was,pose()));assert.equal(life.awake,false);
 for(let i=0;i<20;i++)frame({quiet:true});assert.equal(life.awake,false);for(let i=0;i<40;i++)frame({quiet:true});assert.equal(life.awake,true);
});
test('each hand of hers arrives without a leap, and restore() gives the pose back as it was',()=>{
 for(const act of life.living.gestures.acts.filter(a=>a.g.hand)){
  rest();const was=pose();for(let i=0;i<90;i++)frame({quiet:true});life.living.gestures.start(act.name);const {g}=act;let far=0,fast=0,last=null;const home=at('RightHand');
  for(let i=0;i<Math.ceil((g.in+g.hold+g.out)*60);i++){frame({quiet:true});const now=at('RightHand');far=Math.max(far,Vector3.Distance(home,now));if(last)fast=Math.max(fast,Vector3.Distance(last,now)*60);last=now;}
  assert.ok(far>.15,act.name+' goes nowhere '+far);assert.ok(fast<2.4,act.name+' leaps '+fast);
  life.restore();assert.ok(same(was,pose()),act.name);
 }
});
test('a step ends it at once, and soon nothing of it runs any more',()=>{
 rest();const was=pose();for(let i=0;i<90;i++)frame({quiet:true});life.living.gestures.start('hilt');for(let i=0;i<90;i++)frame({quiet:true});assert.ok(!same(was,pose()));
 for(let i=0;i<Math.ceil(HERO_LIFE.after*60)+3;i++)frame({quiet:false});assert.equal(life.awake,false);assert.ok(same(was,pose()));
});
test('the game lays it last and takes it off first, and not where Elena is played',()=>{
 const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
 assert.match(main,/heroLife\?\.restore\(\);world\.v03Longsword\?\.restore/);assert.ok(main.indexOf('heroLife?.update(')>main.indexOf('playerGaze.apply('));assert.match(main,/!world\.v03\.party\?\.on/);assert.doesNotMatch(main,/^import [^\n]*hero-life/m,'fetched when it is wanted, not with the first download');assert.match(main,/import\('\.\/v03\/hero-life\.js'\)/);
});
test('a body it cannot be done on is asked once and left alone',()=>{
 const none=createHeroLife({scene,actor,nodes:null,random});assert.equal(none.living,null);none.restore();none.update(1/60,{quiet:true});assert.equal(none.awake,false);none.dispose();
});
// User 2026-12-27, of the first version of these (66 degrees): "손목 각도가 이상한데"; "캐릭터 수정할 때 인체 관절 각도 고려해줘". Over her own calm stance with the sheath, every frame of the way.
test('what she does with a hand is what an arm can do: wrist, forearm and elbow, all the way there and back, and nothing of the arm in her plate',async t=>{
 const s2=new Scene(engine);s2.useRightHandedSystem=true;s2.activeCamera=new ArcRotateCamera('c',0,1,4,Vector3.Zero(),s2);t.after(()=>s2.dispose());
 const r=await createWarriorRig(s2),stance=createScabbardStance({scene:s2,actor:r.root,nodes:r.nodes});stance.setMode('noncombat');
 const pose=dt=>{stance.restore();r.animator.update(dt);r.root.computeWorldMatrix(true);stance.apply({dt,state:'idle',moving:false,sprinting:false});};for(let i=0;i<120;i++)pose(1/30);
 const own=createHeroLife({scene:s2,actor:r.root,nodes:r.container.transformNodes,random}),g=own.living.gestures,step=()=>{own.restore();pose(1/30);own.update(1/30,{quiet:true,looks:false});};for(let i=0;i<30;i++)step();
 const rows=bonesOf(r.container),above=row=>{for(let node=row.node.parent;node;node=node.parent){const i=rows.findIndex(one=>one.node===node);if(i>=0)return i;}return -1;};
 const meter=createMeter(rows.map(row=>({name:row.node.name,parent:above(row),bind:Array.from(Matrix.Compose(Vector3.One(),row.restQ,row.restP).m)})),{flexTo:{L:HINGES.warrior[0],R:HINGES.warrior[1]}}),depth=limbDepth(r.container);
 for(const {name,g:{hand}} of g.acts){
  for(let i=0;i<20;i++){own.living.rest();step();}g.start(name);const most={wristFlex:0,wristSide:0,foreTwist:0,elbow:0,elbowSide:0};let deep=0,before=null;
  for(let i=0;i<220&&(i<3||g.state.act);i++){
   step();for(const {node} of rows)node.computeWorldMatrix(true);const world=k=>rows[k].node.getWorldMatrix().m,a=meter.measure(world),turns=meter.turns(world);for(const key in most)most[key]=Math.max(most[key],Math.abs(a['R.'+key]));
   if(before){const by=flips(before,turns);for(const key in by)if(key.startsWith('R.'))assert.ok(by[key]<=FLIP,name+' '+key+' leaps '+by[key]);}before=turns;if(hand&&i%6===0){const d=depth();deep=Math.max(deep,d.armR,d.handR);}
  }
  t.diagnostic(name+' '+Object.entries(most).map(([k,v])=>k+' '+v.toFixed(0)).join(', ')+', depth '+deep.toFixed(1));
  assert.ok(most.wristFlex<=35,name+' wrist '+most.wristFlex);assert.ok(most.wristSide<=20,name+' wrist aside '+most.wristSide);assert.ok(most.foreTwist<=80,name+' forearm '+most.foreTwist);assert.ok(most.elbow<=145&&most.elbowSide<=5,name+' elbow '+most.elbow+' '+most.elbowSide);assert.ok(deep<=2,name+' stands in her by '+deep);
 }
 own.dispose();
});
