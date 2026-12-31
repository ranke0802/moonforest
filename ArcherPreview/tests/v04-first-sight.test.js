// The first sight of the village (src/v03/first-sight.js): the one who comes in from the plains for the first time has gate and roofs under the big name, and herself beside the gate's opening; whoever comes later comes as ever.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ArcRotateCamera,Matrix,NullEngine,Scene,Vector3} from '@babylonjs/core';
import {CameraPitch} from '../src/camera-pitch.js';
import {villageHeight} from '../src/village-terrain.js';
import {FIRST_SIGHT,firstSight,seesFirst} from '../src/v03/first-sight.js';
import {createQuestLog} from '../src/v03/quests.js';
import {QUESTS} from '../src/v03/data/chapter1.js';
import {VILLAGE_GATE} from '../src/v03/village-works.js';

test('only as the road of M00 ends, and only into the village',()=>{
 const log=(quest,step)=>({quest:()=>({id:quest}),step:()=>({id:step})});
 assert.equal(seesFirst(log('M00','road'),'village'),true);for(const [quest,step,map] of [['M00','road','great-plains'],['M00','driver','village'],['M01','jeffrey','village'],['M03','report','village']])assert.equal(seesFirst(log(quest,step),map),false,quest+'/'+step);assert.equal(seesFirst(null,'village'),false);
 const row=QUESTS.find(q=>q.id===FIRST_SIGHT.quest)?.steps.find(s=>s.id===FIRST_SIGHT.step);assert.equal(row?.type,'reach');assert.equal(row.map,FIRST_SIGHT.map,'the step it waits for is in the story');void createQuestLog;
});
test('gate, palisade and roofs are in the picture whole, she stands beside the opening, whatever lens the player came with',t=>{
 const engine=new NullEngine({renderWidth:1280,renderHeight:720}),scene=new Scene(engine);scene.useRightHandedSystem=true;const camera=new ArcRotateCamera('c',0,1,8,Vector3.Zero(),scene);camera.fov=.65;camera.lowerRadiusLimit=2;camera.upperRadiusLimit=24;const pitch=new CameraPitch(camera,{warrior:true});t.after(()=>{scene.dispose();engine.dispose();});
 // Along the road where one comes in (village-plains-boundary.js, portal at z 76), and a lens from above and near, from above and far, already low.
 for(const [w,h,wide] of [[1280,720,true],[1920,1080,true],[2340,1080,true],[1080,2340,false]])for(const [x,z] of [[.35,70],[.35,74],[-1.6,73],[2.2,72]])for(const [alpha,beta,radius] of [[1,.5,6],[-2,.62,17],[3,1.5,23]]){
  engine.setSize(w,h);const actor={position:new Vector3(x,villageHeight(x,z),z),rotation:{y:.4}},pan={x:1,y:0,z:2};Object.assign(camera,{alpha,beta,radius,inertialAlphaOffset:.3});
  const yaw=firstSight(actor,camera,pan,{forwardYaw:.1});assert.ok(Math.abs(yaw+.1-actor.rotation.y)<1e-9);assert.deepEqual(pan,{x:0,y:0,z:0});assert.equal(camera.inertialAlphaOffset,0);
  const focus=actor.position.add(new Vector3(0,1.3,0));pitch.follow(focus,0,{snap:true});camera.getViewMatrix(true);camera.getProjectionMatrix(true);const eye=camera.globalPosition,all=camera.getViewMatrix().multiply(camera.getProjectionMatrix()),see=(X,Y,Z)=>{const p=Vector3.TransformCoordinates(new Vector3(X,Y+villageHeight(X,Z),Z),all);return {x:p.x/2+.5,y:.5-p.y/2,z:p.z};};
  const name=`${w}x${h} at ${x},${z}: `;assert.ok(eye.z>z+10,name+'the lens is behind her');const up=eye.y-villageHeight(eye.x,eye.z);assert.ok(up>1.2&&up<4,name+'lens '+up.toFixed(2)+' m over the ground');
  const G=VILLAGE_GATE,top=see(G.x,9.1,G.z),foot=see(G.x,0,G.z+1.9),head=see(x,1.5,z),feet=see(x,0,z),hole=[see(G.x-G.half,1,G.z),see(G.x+G.half,1,G.z)].map(p=>p.x).sort((a,b)=>a-b);
  assert.ok(top.y>.02&&top.y<.2,name+'its top at '+top.y.toFixed(3));assert.ok(foot.y>.38&&foot.y<.56,name+'its foot at '+foot.y.toFixed(3));assert.ok(foot.y-top.y>.28,name+'it is large');
  // The name stands at 34 % of the height (v03.css .v03-place): on the gate, not on the grass.
  assert.ok(top.y<.30&&foot.y>.38,name+'the name lies on it');
  if(wide)for(const X of [G.x-5.5,G.x+5.5]){const p=see(X,4,G.z);assert.ok(p.x>.02&&p.x<.98,name+'a tower of it at '+p.x.toFixed(2));}
  // Roofs over the palisade, left or right of the gatehouse: the houses nearest to it (village-placements.js, ridge about 6 m).
  const roofs=[[-17,30],[-12,26],[14,30],[18,24]].map(([X,Z])=>see(X,6,Z)).filter(p=>p.x>0&&p.x<1&&p.y>0&&p.y<.45);if(wide)assert.ok(roofs.length>=2,name+'roofs '+roofs.length);
  assert.ok(head.y>.4&&feet.y<.8&&Math.abs(head.x-.5)<.02,name+'she is in the middle');assert.ok(head.x<hole[0]-.004||head.x>hole[1]+.004,name+`she stands before the opening (${head.x.toFixed(3)} in ${hole.map(v=>v.toFixed(3))})`);
  assert.ok(camera.radius>=15&&camera.radius<=17);
 }
 assert.equal(firstSight({position:new Vector3(0,0,56),rotation:{y:0}},camera,null),null,'in the gate already: as it was');
});
test('main.js asks once a trip, after the pose of the road and before the lens is put where it goes and the picture is waited for',()=>{
 const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8'),at=text=>{const i=main.indexOf(text);assert.ok(i>0,text);return i;};
 const mine=at('world.v03?.firstSight?.(world.mapId)===true');assert.equal(main.split('.firstSight?.(').length,2);assert.ok(mine>at('else carryPortalPose(actor,world.camera'));const rest=main.slice(mine);assert.ok(rest.indexOf('cameraPitch.follow(')<rest.indexOf('waitForSceneReady('));
});
