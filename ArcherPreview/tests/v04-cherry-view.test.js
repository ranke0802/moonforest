import {staticShadowCasters} from '../src/static-shadow-cache.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {ArcRotateCamera} from '@babylonjs/core/Cameras/arcRotateCamera.js';
import {CreateBox} from '@babylonjs/core/Meshes/Builders/boxBuilder.js';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {CHERRY_VIEW,behindEye,createCherryRoad} from '../src/v03/cherry-trees.js';

// A road that runs along z: a tree by the player, one close behind the eye, one far ahead, one far behind.
const PLACES=[{x:3,z:6,yaw:0,scale:1},{x:-3,z:-20,yaw:1,scale:1},{x:3,z:80,yaw:2,scale:1},{x:-3,z:-80,yaw:3,scale:1}].map((p,i)=>({...p,id:'t'+i}));
async function road({world={},places=PLACES,season='green',shadows,told}={}){
 const engine=new NullEngine({renderWidth:800,renderHeight:400}),scene=new Scene(engine);scene.useRightHandedSystem=true;
 // Behind the player, looking up the road (+z).
 const camera=new ArcRotateCamera('c',-Math.PI/2,1.3,8,new Vector3(0,1.4,0),scene);
 const load=async()=>{const meshes=['cherry-near','cherry-far','cherry-swatch'].map(name=>{const mesh=CreateBox(name,{size:1},scene);mesh.material=new StandardMaterial(name,scene);return mesh;});return {meshes,materials:[],transformNodes:[],own(){},dispose(){for(const mesh of meshes)mesh.dispose();}};};
 const cherries=createCherryRoad({world:{terrain:{heightAt:()=>0},...world},scene,places,season,random:()=>.5,load,shadows,told});await cherries.settled;
 return {engine,scene,camera,cherries};
}
test('a tree behind the eye is told from one ahead, whichever way the scene is handed',()=>{
 for(const right of [true,false]){
  const engine=new NullEngine({renderWidth:800,renderHeight:400}),scene=new Scene(engine);scene.useRightHandedSystem=right;
  new ArcRotateCamera('c',-Math.PI/2,1.3,8,new Vector3(0,1.4,0),scene);scene.render();const m=scene.getTransformMatrix().m;
  assert.equal(behindEye(m,{x:3,y:0,z:80,scale:1}),false);assert.equal(behindEye(m,{x:3,y:0,z:-80,scale:1}),true);
  assert.equal(behindEye(m,{x:60,y:0,z:20,scale:1}),false,'to the side is not behind');assert.equal(behindEye(null,{x:0,y:0,z:-80,scale:1}),false);engine.dispose();
 }
});
test('only a far tree behind the eye is left out, and a cut to the other side brings it back within two frames',async()=>{
 const {engine,scene,camera,cherries}=await road();
 for(let i=0;i<20;i++){cherries.update(.05);scene.render();}
 let seen=cherries.inspect();assert.equal(CHERRY_VIEW.shade,40);
 assert.equal(seen.near,2,'both close trees, one of them behind the eye: its shadow may fall into the picture');assert.equal(seen.far,1);
 camera.alpha=Math.PI/2;scene.render();cherries.update(.001);seen=cherries.inspect();
 assert.deepEqual(PLACES.map(p=>cherries.drawn(p.id)),[true,true,false,true]);assert.equal(seen.far,1);
 cherries.dispose();engine.dispose();
});
// User 2026-12-23: "2장 진입 컷씬에서 벚꽃나무가 사라졌다 나타났다 하더라. 확인해서 나오게 해줘": filmed, the first frame after a cut lacked two or
// three trees (the test after this one); and nothing else may take one out of a told picture either.
test('in a told picture every tree stands: none is seen through, none ends with the fog; in play both are as they were',async()=>{
 let picture=false;const {plainsRenderRange}=await import('../src/plains-view-distance.js'),world={mapId:'great-plains',gameplayV03:true,touchDevice:true,plainsViewDistance:1},{engine,scene,cherries}=await road({world,places:[{id:'lens',x:0,z:-4,yaw:0,scale:1},{id:'fog',x:0,z:140,yaw:0,scale:1}],told:()=>picture});
 scene.fogEnd=plainsRenderRange(world).fogEnd;const ghost=scene.getMeshByName('v04-cherry-ghost');scene.render();cherries.update(1);
 assert.equal(ghost.isEnabled(false),true);assert.equal(cherries.drawn('fog'),false);
 picture=true;cherries.update(1);assert.equal(ghost.isEnabled(false),false);assert.deepEqual(cherries.inspect().near+cherries.inspect().far,2);assert.equal(cherries.drawn('fog'),true);
 // The opening's last move goes to the play's view through a crown (filmed: it filled the picture).
 picture='leaving';cherries.update(1);assert.equal(ghost.isEnabled(false),true);assert.equal(cherries.drawn('fog'),true);
 picture=false;cherries.update(1);assert.equal(ghost.isEnabled(false),true);assert.equal(cherries.drawn('fog'),false);cherries.dispose();engine.dispose();
});
test('at a cut the trees of the new picture are there in its first frame',async()=>{
 const {engine,scene,camera,cherries}=await road({told:()=>true});for(let i=0;i<4;i++)scene.render();assert.deepEqual(PLACES.map(p=>cherries.drawn(p.id)),[true,true,true,false]);
 // The camera is set before the frame and the frame drawn once: nothing of the last picture's view may decide.
 const drawn=[];scene.onAfterRenderObservable.addOnce(()=>drawn.push(...PLACES.map(p=>cherries.drawn(p.id))));camera.alpha=Math.PI/2;scene.render();assert.deepEqual(drawn,[true,true,false,true]);
 cherries.dispose();engine.dispose();
});
test('the view distance the player chose reaches the trees: one that is nothing but fog is not drawn',async()=>{
 const {plainsRenderRange}=await import('../src/plains-view-distance.js'),at=z=>({id:'z'+z,x:0,z,yaw:0,scale:1}),plains=plainsViewDistance=>({mapId:'great-plains',gameplayV03:true,touchDevice:true,plainsViewDistance});
 for(const [chosen,seen] of [[2.4,[true,true,true]],[1,[true,true,false]]]){
  const world=plains(chosen),end=plainsRenderRange(world).fogEnd,{engine,scene,cherries}=await road({world,places:[at(10),at(110),at(140)]});
  scene.fogEnd=end;cherries.update(1);scene.render();cherries.update(1);
  assert.deepEqual(['z10','z110','z140'].map(id=>cherries.drawn(id)),seen,`view distance ${chosen}, fog ends at ${end.toFixed(0)} m`);
  // Weather that thickens the fog, or a scene that opens it, is never taken for the end of what can be seen.
  if(chosen===1){scene.fogEnd=60;cherries.update(1);assert.equal(cherries.drawn('z110'),true);scene.fogEnd=500;cherries.update(1);assert.equal(cherries.drawn('z140'),true);}
  cherries.dispose();engine.dispose();
 }
});
test('the fallen petals go with the last tree that is drawn, and come back with the first',async()=>{
 const {engine,scene,camera,cherries}=await road({season:'bloom',places:[{id:'a',x:0,z:70,yaw:0,scale:1},{id:'b',x:2,z:76,yaw:0,scale:1}]}),fallen=scene.getMeshByName('v04-cherry-fallen');
 scene.render();cherries.update(1);assert.equal(fallen.isEnabled(false),true);
 camera.alpha=Math.PI/2;scene.render();cherries.update(1);assert.equal(cherries.drawn('a'),false);assert.equal(fallen.isEnabled(false),false);
 camera.alpha=-Math.PI/2;scene.render();cherries.update(1);assert.equal(fallen.isEnabled(false),true);cherries.dispose();engine.dispose();
});
// User 2026-12-28, a picture of nothing but leaves: "캐릭터가 물체 뒤에 있지 않은 상태에서 화면을 가리는 경우 그냥 깨끗하게 보이도록 해줘".
test('a crown the eye is in is gone altogether, one between the eye and her is seen through as before',async()=>{
 const {engine,scene,camera,cherries}=await road({places:[{id:'lens',x:0,z:-7.7,yaw:0,scale:1}]}),ghost=scene.getMeshByName('v04-cherry-ghost');
 camera.beta=1.05;camera.radius=9;scene.render();for(let i=0;i<30;i++)cherries.update(.05);
 assert.equal(ghost.thinInstanceCount,1);assert.equal(ghost.material.alpha,0);assert.equal(ghost.isVisible,false,'and costs no draw');
 camera.radius=15;scene.render();for(let i=0;i<40;i++)cherries.update(.05);
 if(ghost.isEnabled(false)){assert.ok(Math.abs(ghost.material.alpha-CHERRY_VIEW.ghost)<1e-6);assert.equal(ghost.isVisible,true);}
 cherries.dispose();engine.dispose();
});
test('the far trees are drawn from their own places, not from those of the crown that is seen through',async()=>{
 const {engine,scene,cherries}=await road();scene.render();cherries.update(1);
 const far=scene.getMeshByName('cherry-far'),ghost=scene.getMeshByName('v04-cherry-ghost');
 assert.equal(cherries.inspect().far,1);assert.notEqual(far.geometry,ghost.geometry,'thin instances keep their matrices in the geometry');
 assert.equal(ghost.material.transparencyMode,2,'the file says opaque; the crown in front of her must be seen through');assert.equal(ghost.material.needAlphaBlending(),true);
 assert.equal(far.getVertexBuffer('world0').getWrapperBuffer?.()??far.getVertexBuffer('world0')._buffer,far._thinInstanceDataStorage.matrixBuffer);
 cherries.dispose();engine.dispose();
});

// User 2026-12-23: shadows the way the other trees have them. One outline mesh casts for the trees near her, fainter towards the edge.
test('the trees near her cast shadows, one light outline mesh for all of them, and no camera sees it',async()=>{
 const {shadesMap,shadeShare}=await import('../src/v03/cherry-trees.js'),casters=[],calls={stale:0},lighting={key:{direction:new Vector3(.65,-1,-.45),shadowFrustumSize:56},focus:new Vector3(0,0,0),shadowsActive:true,invalidateStaticShadows(){calls.stale++;}};
 const map={addShadowCaster:mesh=>casters.push(mesh),removeShadowCaster:mesh=>casters.splice(casters.indexOf(mesh),1)};
 const at=(x,z)=>({id:x+':'+z,x,z,yaw:0,scale:1}),plain=await road({world:{shadows:map,lighting},shadows:false});assert.equal(casters.length,0);plain.scene.render();plain.cherries.update(1);assert.equal(plain.cherries.inspect().shades,0);plain.cherries.dispose();plain.engine.dispose();
 const {engine,scene,camera,cherries}=await road({world:{shadows:map,lighting},places:[at(3,70),at(3,6),at(-3,20),at(4,96)]});
 assert.deepEqual(casters.map(mesh=>mesh.name),['v04-cherry-shade']);const [shade]=casters,far=scene.getMeshByName('cherry-far');
 assert.equal(shade.layerMask&camera.layerMask,0);assert.ok(shade.getTotalIndices()<=600*3&&shade.getTotalIndices()*2.9<1830*3,'a third of the drawn one');assert.ok(staticShadowCasters.has(shade),'phones keep it between frames');assert.ok(shade.getBoundingInfo().boundingSphere.radiusWorld>1e3,'the culling lets it through');
 assert.ok(shade.isVerticesDataPresent('villageShadowFade'),'the share the pass reads');
 const places=()=>Array.from({length:shade.thinInstanceCount},(_,i)=>shade._thinInstanceDataStorage.matrixData[i*16+14]).sort((a,b)=>a-b);
 scene.render();cherries.update(1);assert.deepEqual(places(),[6,20]);assert.equal(cherries.inspect().shades,2);const stale=calls.stale;assert.ok(stale>0);cherries.update(1);assert.equal(calls.stale,stale,'nothing moved: the kept map stands');
 lighting.shadowsActive=false;cherries.update(1);assert.equal(shade.isEnabled(false),false,'shadows turned off');lighting.shadowsActive=true;cherries.update(1);assert.equal(shade.thinInstanceCount,2);
 assert.equal(shadeShare(0,1),1);assert.equal(shadeShare(40,1),0);assert.ok(shadeShare(29,1)<1&&shadeShare(29,1)>0);assert.ok(shadeShare(26,1,true)<shadeShare(26,1),'nearer on a phone');let last=1;for(let d=0;d<40;d+=.25){const v=shadeShare(d,1);assert.ok(v<=last&&last-v<=.125);last=v;}
 camera.target.z=70;lighting.focus.z=70;scene.render();cherries.update(1);assert.deepEqual(places(),[70,96],'far from the middle of the map too');
 camera.target.z=200;lighting.focus.z=200;scene.render();cherries.update(1);assert.equal(shade.isEnabled(false),false,'nobody near: no draw');
 assert.equal(shadesMap(null,{x:0,y:0,z:0,scale:1}),true);cherries.dispose();assert.equal(casters.length,0);assert.equal(scene.getMeshByName('v04-cherry-shade'),null);engine.dispose();
});
