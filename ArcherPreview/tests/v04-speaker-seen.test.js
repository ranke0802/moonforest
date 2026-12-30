// Whoever speaks is seen, and nobody stands before him (user 2026-12-29: Jena's head hid Jeffrey as he called out the goblins; the driver spoke from behind his horse).
// Every line of both chapters whose speaker stands there, through the story's own cameras, with everybody else where the data has them: tests/helpers/speaker-audit.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import {ASPECTS,gatheredRows,roomView,talkRows,toldRows,verdict,wordFor} from './helpers/speaker-audit.js';
import {CLEAR,bodyOf,covers,hides,inFrame,judge} from '../src/v03/clear-view.js';
import {createGather} from '../src/v03/story-gather.js';
import {createTalkShots,crosses} from '../src/v03/talk-shots.js';

const list=rows=>rows.filter(row=>row.wrong.length).map(row=>`${row.scene} ${row.line+1} ${row.who} (${row.camera}${row.at?` ${row.at.x.toFixed(1)},${row.at.z.toFixed(1)}`:''}): ${row.wrong.map(([kind,who])=>wordFor(kind)+' '+who).join(', ')}`);
for(const name of Object.keys(ASPECTS)){
 test(name+': gathered scenes, from every place she may stand in',()=>{const rows=gatheredRows(name);assert.ok(rows.length>200,'pictures '+rows.length);assert.deepEqual(list(rows),[]);assert.ok(rows.every(row=>row.camera!=='play'),'each line has a picture of its own');});
 test(name+': talks, with everybody of the village where he stands',()=>{const rows=talkRows(name);assert.ok(rows.length>2000,'pictures '+rows.length);assert.deepEqual(list(rows),[]);const own=rows.filter(row=>row.camera==='play');assert.deepEqual([...new Set(own.map(row=>row.scene))],[],'the talk has its own camera');});
 test(name+': told sets of chapter 2, from the first line to the last',async()=>{
  const rows=await toldRows(name);assert.ok(rows.length>140,'pictures '+rows.length);assert.deepEqual(list(rows),[]);
  // Under the roofs of the clinic and the ward it is their real walls that are asked (roomView): one line of each, told from behind the back wall, is red.
  for(const [id,set,x,z] of [['c2-bell-first','firstBell',-5,0],['c2-rounds-done','cots',0,-5]]){
   const {pic}=rows.find(row=>row.scene===id&&row.pic?.set===set),{who}=pic,wall=await roomView(set);
   assert.deepEqual(verdict({...pic,aspect:ASPECTS[name],others:[],wall}),[],id);assert.deepEqual(verdict({...pic,eye:{x:who.head.x+x,y:who.head.y,z:who.head.z+z},aim:who.head,aspect:ASPECTS[name],others:[],wall}),[['wall','']],id+' from behind the wall');
  }
 });
}

test('the measure: a head in the way, a shoulder at the edge, somebody behind, somebody the lens stands in',()=>{
 const who=bodyOf({x:0,z:0},1.75),eye={x:0,y:1.6,z:2.6},aim={x:0,y:1.3,z:0},at=(x,z,h=1.62)=>bodyOf({x,z},h);
 {const s=hides(at(0,1.2),who,eye,{});assert.ok(s.face>=.8&&s.breast===1);}assert.ok(judge(who,[at(0,1.2)],eye,aim)>5);
 assert.deepEqual({...hides(at(.7,1),who,eye,{})},{face:0,breast:0});assert.equal(judge(who,[at(.2,-1.5)],eye,aim),0,'behind him');assert.equal(judge(who,[at(1.4,.8)],eye,aim),0,'far to the side');
 // Jena's place in the picture the user sent: beside the lens, her head over half of it.
 const near=at(-.3,1.95);assert.ok(covers(near,eye,aim)>.15);assert.ok(judge(who,[near],eye,aim)>0);assert.ok(judge(who,[at(.1,2.4)],eye,aim)>1,'in the lens');
 assert.equal(judge(who,[{...near,listens:true}],eye,aim)<judge(who,[near],eye,aim),true);assert.ok(inFrame(who,eye,aim)&&!inFrame(at(2.5,0),eye,aim));assert.ok(CLEAR.large<=.12);
});

const VIEW={radius:9,alpha:.7,beta:1.02,lowerRadiusLimit:4,upperRadiusLimit:18,upperBetaLimit:1.5,minZ:.2,fov:.65};
const body=(id,x,z,height,seen)=>{const position={x,z};return {npc:{id,name:id,x,z},x,z,visual:{height,position,roam(){},talk(){},place(nx,y,nz){position.x=nx;position.z=nz;},walkTo(nx,nz){position.x=nx;position.z=nz;},veil(on){seen.push([id,on]);}}};};
test('one of the village who is in the way from every place is left out at the cut, stays out, and is there again when the scene is over',()=>{
 const seen=[],camera={...VIEW},hero={position:{x:0,y:0,z:0},rotation:{y:0}},step={gather:[{id:'youth',x:0,z:3,near:1.6}],shots:[{on:'youth'},{on:'hero',from:'youth'},{on:'youth'}]};
 // A crowd round the two of them: no place for the eye without a head before it.
 const cast=[body('youth',0,3,1.75,seen),...Array.from({length:14},(_,i)=>body('villager-'+i,Math.sin(i/14*6.2832)*1.5,.8+Math.cos(i/14*6.2832)*1.5,1.62,seen)).filter(one=>Math.hypot(one.x,one.z-1.6)>.6&&Math.hypot(one.x,one.z)>.6)];
 const gather=createGather({api:{world:{camera,terrain:{heightAt:()=>0},navigation:{segmentClear:(a,b,r,combat)=>combat===true}},getPlayer:()=>hero},cast,log:{step:()=>step}});
 gather.begin(step,'youth');const out=seen.filter(([,on])=>on).map(([id])=>id);assert.ok(out.length>0&&!out.includes('youth'));gather.line(1);gather.line(2);assert.ok(!seen.some(([,on])=>!on),'nobody comes back between two shots');
 gather.end();const back=new Map(seen);for(const id of new Set(seen.map(([id])=>id)))assert.equal(back.get(id),false,id+' is back');assert.equal(camera.radius,VIEW.radius);
});
test('the same in a talk; and a companion or the one she talks with is never left out',()=>{
 const seen=[],camera={...VIEW},player={position:{x:0,y:0,z:0},rotation:{y:0}},rows=[[.42,.6],[-.42,.6],[.4,1.05],[-.4,1.05],[.7,-.2],[-.7,-.2],[.7,1.9],[-.7,1.9]].map(([x,z],i)=>({x,z,height:1.7,member:{npc:{name:'v'+i},visual:{}}}));
 const api={world:{camera,riding:{active:false},terrain:{heightAt:()=>0,place(){}},navigation:{segmentClear:()=>true,free:()=>true}},getPlayer:()=>player,forwardYaw:()=>0};
 const shots=createTalkShots({api,people:()=>rows.map(one=>({...one})),veil:(one,on)=>seen.push([one.member.npc.name,on]),reduced:()=>true}),chief={npc:{id:'chief',name:'촌장'},visual:{position:{x:0,z:1.6},height:1.68}};
 assert.equal(shots.begin(chief,['촌장','나']),true);shots.line('촌장',0,2);shots.line('나',1,2);assert.equal(shots.shot,'hero');assert.ok(seen.length>0);const out=seen.map(([name])=>name);assert.equal(new Set(out).size,out.length,'each once');
 shots.end();assert.equal(seen.filter(([,on])=>!on).length,out.length);assert.equal(camera.alpha,VIEW.alpha);
});

// 12:37 of the same day: Gunta's face lay behind the horse's head. The wagon of the road, its horse 3.55 m ahead of it, he beside it.
test('the driver is seen past his horse, never through it',()=>{
 const horse={x:-81.50,z:-31.13,yaw:-2.078,wide:.42,back:1.15,ahead:1.75},driver={x:-83.4,z:-29.6};
 assert.equal(crosses(horse,{x:-83,z:-32.6},{x:-80.4,z:-30.2}),true);assert.equal(crosses(horse,driver,{x:-85,z:-28}),false);assert.equal(crosses(horse,{x:-80,z:-28},{x:-84,z:-28}),false);
 const boxes=[horse,{x:-78.4,z:-29.4,yaw:-2.078,wide:.95,back:2.1,ahead:2.1}];let told=0;
 for(let i=0;i<16;i++)for(const alpha of [0,2,4]){
  const a=i/16*6.2832,at={x:driver.x+Math.sin(a)*1.7,z:driver.z+Math.cos(a)*1.7};if(boxes.some(box=>crosses(box,at,at,.4)||crosses(box,at,driver)))continue;
  const camera={...VIEW,alpha},player={position:{...at,y:0},rotation:{y:0}},api={world:{camera,riding:{active:false},terrain:{heightAt:()=>0,place(){}},navigation:{segmentClear:()=>true,free:()=>true}},getPlayer:()=>player,forwardYaw:()=>0};
  const shots=createTalkShots({api,solid:()=>boxes,heroName:()=>'엘레나',reduced:()=>true}),member={npc:{id:'driver',name:'마부'},visual:{position:{...driver},height:1.7}};assert.equal(shots.begin(member,['마부','엘레나']),true);
  for(const [who,p] of [['마부',driver],['엘레나',player.position]]){shots.line(who,1,2);const f=shots.cameraFocus,o=camera.radius*Math.sin(camera.beta),eye={x:f.x+Math.cos(camera.alpha)*o,z:f.z+Math.sin(camera.alpha)*o};for(const box of boxes)assert.equal(crosses(box,eye,p),false,`${who} from ${at.x.toFixed(1)},${at.z.toFixed(1)}`);told++;}
  shots.end();
 }
 assert.ok(told>30,'pictures '+told);
});
