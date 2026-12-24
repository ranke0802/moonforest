import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NullEngine,Quaternion,Scene,TransformNode,Vector3} from '@babylonjs/core';
import {ALLY,createAlly} from '../src/v03/party/party-ally.js';
import {readStrokes} from '../src/v03/party/party-strokes.js';
import {CAST,PARTY} from '../src/v03/party/party.js';

const foe=(x,z,hp=100)=>({active:true,radius:.45,brain:{hp},actor:{position:{x,z}}});
const leader={x:0,z:0,yaw:0,hurt:0};
test('an ally keeps near the one who is played and stops beside them',()=>{
 const ally=createAlly({style:'blade',random:()=>.5});ally.set(0,-9,0);let gait='';
 for(let i=0;i<400;i++){const out=ally.update(1/60,{leader});if(i===30)gait=out.gait;}
 assert.equal(gait,'run');const gap=Math.hypot(ally.self.x,ally.self.z);assert.ok(gap<=ALLY.follow.start+.1&&gap>.8,'gap '+gap);
});
test('left far behind he is beside the leader again instead of walking through walls',()=>{
 const ally=createAlly({random:()=>.5});ally.set(60,60,0);const out=ally.update(1/60,{leader,navigation:{findFree:p=>p}});
 assert.equal(out.placed,true);assert.ok(Math.hypot(ally.self.x,ally.self.z)<3);
});
test('the blade closes in and strikes; the light keeps its distance, casts and heals the hurt leader once',()=>{
 const blade=createAlly({style:'blade',random:()=>.5});blade.set(0,-1,0);const target=foe(0,4);let strikes=0;
 for(let i=0;i<600;i++){const out=blade.update(1/60,{leader,foes:[target]});if(out.act==='strike'){strikes++;blade.hold(.8);assert.ok(Math.hypot(blade.self.x-0,blade.self.z-4)<2.4);}}
 assert.ok(strikes>=3,'strikes '+strikes);
 const light=createAlly({style:'light',random:()=>.5});light.set(0,-2,0);let casts=0,heals=0;
 for(let i=0;i<900;i++){const out=light.update(1/60,{leader:{...leader,hurt:.7},foes:[foe(0,6)]});if(out.act==='cast'){casts++;light.hold(.5);}if(out.act==='heal'){heals++;light.hold(.6);}}
 assert.ok(casts>=3,'casts '+casts);assert.equal(heals,1);assert.ok(Math.hypot(light.self.x,light.self.z-6)>ALLY.light.near-.6);
});
test('dead or hidden foes are nobody’s target',()=>{
 const ally=createAlly({random:()=>.5});ally.set(0,-1,0);const hidden={...foe(0,2),renderVisible:false};
 for(let i=0;i<120;i++)assert.equal(ally.update(1/60,{leader,foes:[foe(0,2,0),hidden]}).act,null);
});
test('the recorded cuts: six cuts and a guard at 30 frames a second, unit turns, a blow inside each cut, small on the wire',()=>{
 const url=new URL('../src/v03/data/party-strokes.json',import.meta.url),raw=readFileSync(url,'utf8'),data=JSON.parse(raw),strokes=readStrokes(data);
 assert.ok(raw.length<90_000,raw.length+' bytes');assert.equal(strokes.cuts.length,6);
 for(const cut of strokes.cuts){assert.ok(cut.hit>.2&&cut.hit<cut.seconds-.2,`${cut.id} hits at ${cut.hit} of ${cut.seconds}`);assert.ok(cut.power>=.8&&cut.power<=1.3);}
 const engine=new NullEngine(),scene=new Scene(engine);
 try{
  const nodes=new Map(),joint=name=>{if(!nodes.has(name)){const node=new TransformNode(name,scene);node.rotationQuaternion=new Quaternion();nodes.set(name,{node,name});}return nodes.get(name);};
  const rig={joint};for(const cut of strokes.cuts)for(const t of [0,.3,cut.hit,cut.seconds,9]){cut.write(rig,t);for(const {node} of nodes.values())assert.ok(Math.abs(node.rotationQuaternion.length()-1)<.01,cut.id);}
  strokes.guard(rig,0);const start=joint('RightArm').node.rotationQuaternion.clone(),hips=joint('Hips').node.position.clone();strokes.guard(rig,strokes.clips.guard.seconds*2-1e-4);
  assert.ok(Math.abs(Quaternion.Dot(start,joint('RightArm').node.rotationQuaternion))>.999,'the guard’s end runs into its beginning');assert.ok(Vector3.Distance(hips,joint('Hips').node.position)<.01);
 }finally{scene.dispose();engine.dispose();}
});
test('two styles, and every cast’s moment lies inside its clip section',()=>{
 assert.deepEqual([PARTY.elena.style,PARTY.joachim.style],['light','blade']);
 for(const kind of ['quick','lance','heal']){const spec=CAST[kind];assert.ok(spec.from<spec.at&&spec.at<spec.end,kind);}
});
test('the light blesses both as a fight begins, once, and heals before it is late',()=>{
 const light=createAlly({style:'light',random:()=>.5});light.set(0,-2,0);let blessings=0,first=0,unblessed=true;
 for(let i=0;i<900;i++){const out=light.update(1/60,{leader,foes:[foe(0,6)],unblessed});if(out.act==='bless'){blessings++;first||=i/60;unblessed=false;light.hold(.6);}else if(out.act==='cast')light.hold(.5);}
 assert.equal(blessings,1);assert.ok(first>1&&first<2.5,'after a breath: '+first);
 const calm=createAlly({style:'light',random:()=>.5});calm.set(0,-2,0);for(let i=0;i<300;i++)assert.notEqual(calm.update(1/60,{leader,foes:[],alert:false,unblessed:true}).act,'bless','not outside a fight');
 assert.ok(ALLY.light.heal<=.4);
});

test('behind the title she casts from beside him: one picture holds both',()=>{
 const foe={active:true,radius:1.1,brain:{hp:5,maxHp:5,mode:'stand'},actor:{position:{x:0,y:0,z:8},rotation:{y:0}}},leader={x:0,z:6,yaw:0,hurt:0};
 for(const close of [true,false]){const ally=createAlly({style:'light',random:()=>.5,close:()=>close});ally.set(0,-1,0);for(let i=0;i<30*12;i++)ally.update(1/30,{leader,foes:[foe],alert:true,navigation:null});const gap=Math.hypot(ally.self.x-0,ally.self.z-6);if(close)assert.ok(gap<3,'near him: '+gap);else assert.ok(gap>3,'in play she keeps away: '+gap);}
});
