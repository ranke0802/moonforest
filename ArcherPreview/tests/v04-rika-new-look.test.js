// The new Rika's look of the comparison page's version 23 in the game (2026-12-30; src/v03/rika-new/): her slim sheath in place of the game's thick one, and what a fight does to her face (author: "공격할 때 아무 표정이 없으니
// 밋밋하네 어울리는 표정 반영하자").
import test from 'node:test';
import assert from 'node:assert/strict';
import {fightOf} from '../src/v03/rika-new/page/src/rika-face.js';
import {createBattleMood} from '../src/v03/rika-new/page/src/battle-face.js';
import {SLIM_SEAT} from '../src/v03/rika-new/sheath.js';
import {newRikaPlayer,newRikaStage,newRikaStep} from './helpers/new-rika-stage.js';

const steps=(st,p,n,seen=null)=>{for(let i=0;i<n;i++)newRikaStep(st,[p],1/60,()=>seen?.(i));};
const under=(anchor,name)=>anchor.getChildren().filter(n=>n.name.endsWith(name)).flatMap(n=>n.getChildMeshes(false));

test('the slim sheath hangs where the thick one hung, lies on her and not in her, and the thick one is there again when she goes',async t=>{
 const st=newRikaStage();t.after(()=>st.release());const p=await newRikaPlayer(st),anchor=()=>p.scabbard.scabbardAnchor,thick=()=>under(anchor(),'v03-scabbard-fit'),count=()=>[st.scene.meshes.length,st.scene.geometries.length,st.scene.materials.length,st.scene.transformNodes.length].join();
 assert.ok(thick().length&&thick().every(m=>m.isVisible),'the old Rika has the thick one');await p.wear();steps(st,p,30);
 const {sheath,rika}=p.played.rika;assert.ok(sheath?.mesh,'it is there');assert.ok(thick().every(m=>!m.isVisible),'and only it');assert.equal(sheath.mesh.parent,anchor());assert.ok(p.played.rika.meshes.includes(sheath.mesh),'it is one of what is drawn of her');
 // In all she does: as long as it is made, its point off the ground, no deeper in skirt, belt or thigh than cloth gives way, and it does not leap.
 const most={deep:0,tip:9,turn:0,at:''};let last=null;const look=what=>()=>{const m=anchor().getWorldMatrix().m,l=Math.hypot(m[4],m[5],m[6]),k=l*sheath.mesh.scaling.y,y=p.actor.rotation.y,c=Math.cos(y),s=Math.sin(y),X=m[4]/l,Z=m[6]/l,way=[X*c-Z*s,m[5]/l,X*s+Z*c];/* (seen from her: she may turn round on the spot) */assert.ok(Math.abs(k-1)<.02,what+': it is '+(k*73.8).toFixed(1)+' cm long');
  most.tip=Math.min(most.tip,m[13]-way[1]*.738);if(rika.lies.deepest>most.deep){most.deep=rika.lies.deepest;most.at=what;}if(last){const turn=Math.acos(Math.min(1,way[0]*last[0]+way[1]*last[1]+way[2]*last[2]))*57.3;if(turn>most.turn){most.turn=turn;most.turnAt=what;}}last=way;};
 for(const [what,n,begin] of [['stands',40],['walks',60,()=>{p.move.y=.3;}],['runs',70,()=>{p.move.y=1;}],['rolls',80,()=>p.dodge()],['stops',40,()=>{p.move.y=0;}],['leaps',80,()=>p.jump()],['draws',90,()=>p.attack()],['cuts',50,()=>p.attack()],['a guard',50,()=>p.guard('pflug_left')],['another',50,()=>p.guard('ochs_right')],['lets go',40,()=>p.loose()],['puts it away',230],['is hit',50,()=>p.controller.hit(.4)]]){begin?.();steps(st,p,n,look(what));}
 t.diagnostic(`${(most.deep*1000).toFixed(1)} mm deep at most (${most.at}); its point ${(most.tip*100).toFixed(1)} cm over the ground; turns ${most.turn.toFixed(1)} degrees a picture at most (${most.turnAt})`);
 assert.ok(most.tip>.015,'its point is '+(most.tip*100).toFixed(1)+' cm over the ground');assert.ok(most.deep<.012,`${(most.deep*1000).toFixed(1)} mm in her: ${most.at}`);
 p.takeOff();steps(st,p,2);assert.ok(thick().every(m=>m.isVisible),'the thick one again');assert.equal(st.scene.meshes.filter(m=>/rika-sheath/.test(m.name)).length,0,'nothing of hers stays');
 // four times on and off: nothing is left behind
 let first=null;for(let i=0;i<3;i++){await p.wear();steps(st,p,3);p.takeOff();steps(st,p,2);await new Promise(done=>setTimeout(done,20));first??=count();assert.equal(count(),first,'round '+(i+1));}
 p.dispose();
});

test('its place on her hip is the one it was made for',()=>{for(const key of ['posX','posY','posZ','rotX','rotY','rotZ'])assert.ok(Number.isFinite(SLIM_SEAT[key]),key);assert.ok(Object.isFrozen(SLIM_SEAT));});

test('hits, parries and foes of the game are in the words her face knows; where the story has her face, nothing is',async t=>{
 const at={jump:null,landed:9},mood=createBattleMood(),show=(n,N)=>{let s;for(let i=0;i<n;i++)s=mood.step(1/60,fightOf({...at,...N,...i?{struck:null,caught:null}:{}}));return s;};
 assert.equal(show(20,{}).mood,'neutral');assert.equal(show(1,{struck:true}).mood,'teeth');assert.equal(show(12,{}).mood,'teeth','for a moment');assert.equal(show(60,{}).mood==='teeth',false);mood.reset();
 assert.equal(show(1,{caught:true}).mood,'teeth');mood.reset();assert.equal(show(30,{fight:true}).mood,'focus','a foe is near');assert.equal(show(300,{}).mood,'neutral','and calm again');
 assert.equal(show(3,{struck:true,fight:true,scene:true}).mood,'neutral','a told scene');
 // through the game itself: the word of the battle, a stagger nobody told of, and the picture after it
 const st=newRikaStage();t.after(()=>st.release());const p=await newRikaPlayer(st,{newRika:true}),{told}=p.played,seen=[];steps(st,p,5);p.played.meets('block');steps(st,p,3,()=>seen.push(told.caught));assert.deepEqual(seen,[true,null,null],'once');
 seen.length=0;p.controller.hit(.4);steps(st,p,4,()=>seen.push(told.struck));assert.equal(seen.filter(Boolean).length,1,'once a hit');
 // the four cuts, and a cut from guard to guard
 p.taps=true;p.attack();const cuts=new Set();steps(st,p,120,()=>{if(told.cut)cuts.add(told.cut);});for(let i=0;i<5;i++){p.attack();steps(st,p,40,()=>{if(told.cut)cuts.add(told.cut);});}t.diagnostic('cuts seen: '+[...cuts].join());assert.deepEqual([...cuts].sort(),[1,2,3,4],'which cut it is');
 p.dispose();
});
