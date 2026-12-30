// Nothing of the map stands between the lens and whoever is seen (user 2026-12-30, the open leaf of the village gate over half of the picture and over Rika's arm: "이런식으로 컷씬 중에 물체에
// 가리는건 최대한 지양해줘. 진짜 꼭 필요한 경우는 검토받고 진행해"). With the shipped models of the place, through the story's own cameras: tests/helpers/lens-audit.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import {MOST,gathered,gateways,say,talksNear} from './helpers/lens-audit.js';
import {THINGS,between,look,stands,thingsOf,treeThing} from '../src/v03/lens-things.js';
import {createTalkShots} from '../src/v03/talk-shots.js';
import {createStageDirector} from '../src/v03/party/stage-director.js';
import {passTime,useFrameClock} from './helpers/chapter2-fixture.js';

const spoilt=rows=>rows.filter(r=>r.cost>0).map(say);
for(const open of [1,.5,0])test(`at the village gate, the leaves ${open===1?'open':open?'half way':'shut'}: two who talk anywhere in the gateway`,async()=>{
 const rows=await gateways({open});assert.ok(rows.length>(open===1?2500:1500),'pictures '+rows.length);assert.deepEqual(spoilt(rows),[]);
 // To take the thing itself out of the picture is the last resort.
 const out=rows.filter(r=>r.hidden.length).length;assert.ok(out<rows.length*.03,`left out in ${out} of ${rows.length}`);
});
test('at the village gate: every talk of both chapters with those who stand there, from all round them, wide and very wide',async()=>{
 for(const [open,aspect] of [[1,16/9],[1,20/9],[0,16/9]]){const rows=await talksNear({open,aspect});assert.ok(rows.length>900,'pictures '+rows.length);assert.deepEqual(spoilt(rows),[]);}
});
test('gathered scenes of both chapters, from every place she may stand in',async()=>{
 for(const aspect of [16/9,20/9]){const rows=await gathered({aspect});assert.ok(rows.length>200,'pictures '+rows.length);assert.deepEqual(spoilt(rows),[]);}
});

// ---- the measure itself ----
const wall=(minX,maxX,minY,maxY,minZ,maxZ,id='wall')=>({id,minX,maxX,minY,maxY,minZ,maxZ,meets:()=>true}),who={x:0,z:0,foot:0,crown:1.7},eye={x:0,y:1.6,z:2.2},aim={x:0,y:1.24,z:0};
test('the measure: before the face, before the arm, at the edge, behind, on the ground, at the lens',()=>{
 assert.equal(look([],eye,aim,who).cost,0);assert.equal(look([wall(-3,3,0,4,-2,-1)],eye,aim,who).cost,0,'behind');assert.equal(look([wall(-3,3,-.2,.3,-1,2)],eye,aim,who).cost,0,'a floor');
 const face=look([wall(-.2,.2,1.4,1.8,1,1.1)],eye,aim,who);assert.ok(face.face===1&&face.cost>5);const arm=look([wall(.1,2,0,4,1,1.1)],eye,aim,who);assert.ok(arm.face===0&&arm.breast>0&&arm.share>.25&&arm.cost>1,`before the arm ${arm.breast} ${arm.share} ${arm.cost}`);
 const edge=look([wall(1.02,3,0,4,.6,.7)],eye,aim,who);assert.ok(edge.face===0&&edge.breast===0&&edge.share<THINGS.share&&edge.cost===0,'at the edge '+edge.share);
 assert.equal(look([wall(.1,.5,1,2,2.1,2.5)],eye,aim,who).lens,true);assert.equal(stands([wall(-.1,.1,0,3,-.1,.1)],.25,0,0),false);assert.equal(stands([wall(-.1,.1,0,3,-.1,.1)],1,0,0),true);
 assert.equal(between([wall(-1,1,0,3,.9,1)],{x:0,z:0},{x:0,z:2},1.3),true);assert.equal(between([wall(-1,1,0,1,.9,1)],{x:0,z:0},{x:0,z:2},1.3),false);
});
test('a tree of the new look: its stem and its crown, not the air between them',()=>{
 const tree=treeThing('t',Float32Array.of(0,0,0,.4,3,3.2,9,0));assert.equal(tree.meets(-2,1.5,0,2,1.5,0),true);assert.equal(tree.meets(-2,1.5,1,2,1.5,1),false);assert.equal(tree.meets(-6,6,0,6,6,0),true);assert.equal(tree.meets(-6,2.4,2,6,2.4,2),false);
 const bush=treeThing('b',Float32Array.of(0,0,0,.02,.9,.1,1.3,3));assert.equal(bush.meets(-2,.7,.3,2,.7,.3),true);assert.equal(bush.meets(-2,1.6,0,2,1.6,0),false);
});
test('where no place is free the thing is not in that picture, and it is back at the next cut and at the end',()=>{
 const seen=[],post={...wall(-9,9,0,9,-9,9,'all round'),hide:on=>seen.push(on)},camera={radius:9,alpha:.7,beta:1.02,lowerRadiusLimit:4,upperRadiusLimit:18,upperBetaLimit:1.5,minZ:.2,fov:.65},player={position:{x:0,y:0,z:0},rotation:{y:0}};
 const api={world:{camera,riding:{active:false},terrain:{heightAt:()=>0,place(){}},navigation:{segmentClear:()=>true,free:()=>true}},getPlayer:()=>player,forwardYaw:()=>0},shots=createTalkShots({api,things:()=>[post],reduced:()=>true}),member={npc:{id:'chief',name:'촌장'},visual:{position:{x:0,z:1.6},height:1.68}};
 assert.equal(shots.begin(member,['촌장','나']),true);assert.deepEqual(seen,[true]);shots.line('촌장',1,2);assert.deepEqual(seen,[true],'the same picture');shots.line('나',1,2);assert.equal(shots.shot,'hero');assert.deepEqual(seen,[true,false,true]);shots.end();assert.deepEqual(seen,[true,false,true,false]);assert.equal(camera.alpha,.7);
});
test('the things of a running map: the leaves as they stand now, nothing of what is broken, the trees of the new look by their list',()=>{
 const matrix=(x,z)=>{const m=[1,0,0,0,0,1,0,0,0,0,1,0,x,0,z,1];return {m,clone:()=>matrix(x,z),invert(){return matrix(-x,-z);}};},surface={intersects:(a,b)=>Math.min(a.x,b.x)<=.1&&Math.max(a.x,b.x)>=-.1&&Math.abs(a.z)<1};
 let at=5;const mesh={getWorldMatrix:()=>matrix(at,0),getBoundingInfo:()=>({boundingBox:{vectors:[{x:-.1,y:0,z:-1},{x:.1,y:4,z:1}]}}),instancedBuffers:{treeCoverage:1}},leaf={name:'village-v04-gate-leaf-west'},cart={name:'village-cart'},gone={name:'village-gone'},tree=(minX,maxX)=>({meshes:[mesh],minX,maxX,minY:0,maxY:3,minZ:-1,maxZ:1,parts:[{inverse:matrix(-1,0),levels:[{surface}]}],coverage:1,target:1,linger:0});
 const world={treeOcclusion:{byRoot:new Map([[leaf,tree(4,6)],[cart,tree(.9,1.1)],[gone,tree(0,1)]])},villageRenderRecords:[{root:gone,destructionHidden:true}],look:{look:{ctx:{veil:{spots:Float32Array.of(2,0,2,.3,2,3,8,0, 90,0,90,.3,2,3,8,0)}}}}};
 let list=thingsOf(world,0,0);assert.deepEqual(list.map(o=>o.id),['v04-gate-leaf-west','cart','tree-0']);assert.equal(list[0].meets(4,1,0,6,1,0),true);at=2;list=thingsOf(world,0,0);assert.equal(list[0].meets(4,1,0,6,1,0),false);assert.equal(list[0].meets(1,1,0,3,1,0),true);
 list[1].hide(true);assert.equal(mesh.instancedBuffers.treeCoverage,0);let t=world.treeOcclusion.byRoot.get(cart);assert.ok(t.out===true&&t.target===0);
 // A nearer model of it has come meanwhile: the row is a new one, and it is back all the same.
 t={...t};world.treeOcclusion.byRoot.set(cart,t);list[1].hide(false);assert.equal(t.out,false);assert.equal(t.target,1);assert.equal(mesh.instancedBuffers.treeCoverage,1);
 assert.deepEqual(thingsOf(null,0,0),[]);
});
// A told picture of chapter 2: the wide lens stands five metres off, and whoever of the village stands about there was between it and the two (only who is near the middle of the set was sent out).
test('told sets: whoever of the village stands between the lens and the people steps out with the cut, nobody else does, and he is back when the picture is over',async t=>{
 const {parseHTML}=await import('linkedom'),{document}=parseHTML('<html><head></head><body></body></html>'),restore=useFrameClock();
 const one=(id,x,z,extra={})=>{const position={x,y:0,z};return {npc:{id,yaw:0,...extra},x,z,visual:{height:1.75,position,settled:Promise.resolve(),place(nx,y,nz){position.x=nx;position.y=y;position.z=nz;},roam(){},talk(){},gesture(){},veil(){}}};};
 const halian=one('halian',9,9),chief=one('chief',9,9),before=one('before',.35,2.9),beside=one('beside',3.6,2.9),behind=one('behind',.2,-3.5),stays=one('stays',-.3,2.8),all=[halian,chief,before,beside,behind,stays],back=[];
 const camera={fov:.65,radius:9,alpha:1,beta:1,minZ:.2,upperRadiusLimit:18,lowerRadiusLimit:4,getEngine:()=>({getRenderWidth:()=>1600,getRenderHeight:()=>800})},SET={at:{x:0,z:0},yaw:0,side:-1,clear:1.5,stay:['stays'],people:{h:[-.5,0,40],c:[.5,0,-40]},look:{h:'c',c:'h'},cams:{wide:{eye:[0,5.2,1.7],aim:[0,0,1.2]},near:{eye:[0,1.9,1.6],aim:[0,0,1.4]}}};
 const director=createStageDirector({doc:document,sets:{here:SET},plays:{},member:id=>all.find(row=>row.npc.id===id)??null,others:()=>all,rehome:row=>{back.push(row.npc.id);row.visual.place(row.x,0,row.z);},party:{on:true,active:'elena',body:()=>null,stage(){}},api:{world:{camera,mapId:'village',scene:{metadata:{},getTransformNodeByName:()=>null},terrain:{heightAt:()=>0}},input:{setSuspended(){}},getPlayer:()=>null,forwardYaw:()=>0}});
 t.after(()=>{director.dispose();restore();});
 const run=async n=>{for(let i=0;i<n;i++){passTime(33);director.update(.033);await new Promise(resolve=>setImmediate(resolve));}};void director.open({set:'here',cam:'near'});await run(30);assert.equal(director.active,true);
 assert.equal(before.visual.position.y,0,'behind the near lens: he is in nobody’s way');director.cue({cam:'wide'});await run(2);
 assert.equal(before.visual.position.y,-60,'he stood before them');for(const row of [beside,behind,stays])assert.equal(row.visual.position.y,0,row.npc.id);assert.deepEqual(back,[]);
 director.end();assert.ok(back.includes('before'));assert.equal(before.visual.position.y,0);assert.ok(!back.includes('beside')&&!back.includes('behind'));
});
