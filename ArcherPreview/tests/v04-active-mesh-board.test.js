// What the camera sees, chosen from the table of numbers (src/active-mesh-board.js), against Babylon's own choice of the same instant: the same meshes in the
// same order, the same parts to draw, the same lists of instances, while things are moved, hidden, taken away, added and re-parented.
import test from 'node:test';
import assert from 'node:assert/strict';
import v8 from 'node:v8';
import vm from 'node:vm';
import {ArcRotateCamera,Bone,BoundingInfo,Matrix,Mesh,MeshBuilder,NullEngine,Quaternion,Scene,Skeleton,StandardMaterial,TransformNode,Vector3} from '@babylonjs/core';
import {VillageActiveCandidates} from '../src/village-active-candidates.js';
import {setActiveMeshBoard} from '../src/active-mesh-board.js';

const random=seed=>()=>(seed=(seed*16807)%2147483647)/2147483647;
function place({stands=240,sources=4}={}){
 const engine=new NullEngine({renderWidth:800,renderHeight:400});engine.getCaps().instancedArrays=true;
 const scene=new Scene(engine),camera=new ArcRotateCamera('eye',0,1.2,14,Vector3.Zero(),scene);scene.activeCamera=camera;camera.maxZ=70;
 const rnd=random(11),material=new StandardMaterial('paint',scene),glass=new StandardMaterial('glass',scene);glass.alpha=.5;
 const candidates=new VillageActiveCandidates(scene,{holdLod:true,guard:'events',view:true}),list=[];
 const kinds=Array.from({length:sources},(_,k)=>{
  const make=(name,size)=>{const mesh=MeshBuilder.CreateBox(name,{width:size,height:size*2,depth:size*.5},scene);mesh.material=k===2?glass:material;mesh.position.y=-500;mesh._instanceDataStorage.useMonoDataStorageRenderPass=k===3;return mesh;};
  const near=make('near'+k,1+k*.4),far=make('far'+k,1+k*.4);near.addLODLevel(18,far);near.addLODLevel(45,null);return near;
 });
 const root=new TransformNode('root',scene),houses=[];
 for(let i=0;i<stands;i++){
  const house=new Mesh('house'+i,scene);house.parent=root;house.position.set((rnd()-.5)*110,0,(rnd()-.5)*110);house.rotation.y=rnd()*6;if(i%17===0)house.scaling.x=-1;candidates.addEmptyRoot(house);houses.push(house);
  const one=kinds[i%sources].createInstance('stand'+i);one.parent=house;one.position.y=rnd()*2;one.computeWorldMatrix(true);one.freezeWorldMatrix();candidates.add(one);list.push(one);
 }
 // What walks about: a mesh of its own, and an instance of a source that also has still ones.
 const walker=MeshBuilder.CreateSphere('walker',{diameter:1},scene);walker.material=material;const guest=kinds[0].createInstance('guest');
 // A free source seen by the camera itself.
 kinds[1].position.y=0;
 return {engine,scene,camera,candidates,list,houses,kinds,walker,guest,rnd,dispose(){candidates.dispose();scene.dispose();engine.dispose();}};
}
// The choice of one instant as the drawing reads it.
function look(stage,on){
 const {scene,camera,engine}=stage;setActiveMeshBoard(on);
 for(const mesh of scene.meshes)mesh._internalAbstractMeshDataInfo._isActive=false;
 scene._renderId++;engine.currentRenderPassId=camera.renderPassId;scene.updateTransformMatrix(true);scene._evaluateActiveMeshes();scene._renderId++;
 const seen=[],said=[],active=scene.getActiveMeshes(),own=camera.getActiveMeshes();
 for(let i=0;i<active.length;i++){seen.push(active.data[i].name);assert.equal(own.data[i],active.data[i]);}
 for(const group of scene._renderingManager._renderingGroups)if(group)for(const kind of ['_opaqueSubMeshes','_alphaTestSubMeshes','_transparentSubMeshes'])for(let i=0;i<group[kind].length;i++){
  const part=group[kind].data[i],mesh=part.getMesh(),alone=mesh._internalAbstractMeshDataInfo._actAsRegularMesh,batch=(mesh.sourceMesh??mesh)._getInstancesRenderList(part._id,alone);
  said.push([kind,mesh.name,batch.renderSelf[part._id],batch.hardwareInstancedRendering[part._id],(batch.visibleInstances[part._id]??[]).map(one=>one.name).join()].join(' '));
 }
 return {seen,said};
}
function same(stage,what){
 stage.scene._frameId++;const first=stage.turn=!stage.turn,a=look(stage,first),b=look(stage,!first);assert.deepEqual(a.seen,b.seen,what);assert.deepEqual(a.said,b.said,what);return a;
}

test('the same choice as the engine makes, while the camera goes about and the place changes under it',t=>{
 const stage=place();t.after(()=>{setActiveMeshBoard(true);stage.dispose();});const {camera,rnd,list,houses,walker,guest,scene,kinds,candidates}=stage;let most=0,mirrored=0;
 for(let i=0;i<700;i++){
  camera.alpha+=rnd()*.2-.05;if(i%9===0){camera.alpha=rnd()*6.28;camera.beta=.5+rnd();camera.radius=4+rnd()*30;}camera.target.set((rnd()-.5)*6,0,(rnd()-.5)*6);camera.getViewMatrix(true);
  walker.position.set(Math.cos(i*.1)*8,0,Math.sin(i*.1)*8);guest.position.set(Math.sin(i*.07)*9,0,Math.cos(i*.07)*9);
  const one=list[Math.floor(rnd()*list.length)],house=houses[Math.floor(rnd()*houses.length)];
  if(!one.isDisposed())switch(i%14){
   case 1:house.setEnabled(!house.isEnabled(false));break;
   case 2:one.setEnabled(!one.isEnabled(false));break;
   case 3:one.isVisible=!one.isVisible;break;
   case 4:one.unfreezeWorldMatrix();one.position.x+=3;one.computeWorldMatrix(true);one.freezeWorldMatrix();break;
   case 5:one.freezeWorldMatrix(Matrix.Translation(rnd()*20-10,0,rnd()*20-10));break;
   case 6:one.layerMask=one.layerMask===0x0fffffff?0x10000000:0x0fffffff;break;
   case 7:one.setBoundingInfo(new BoundingInfo(new Vector3(-2,-2,-2),new Vector3(2,2,2),one.getWorldMatrix()));break;
   case 8:if(i%5===0){one.dispose();}break;
   case 9:{const extra=kinds[i%3].createInstance('extra'+i);extra.position.set(rnd()*30-15,0,rnd()*30-15);extra.computeWorldMatrix(true);extra.freezeWorldMatrix();candidates.add(extra);list.push(extra);break;}
   case 10:one.unfreezeWorldMatrix();break; // for the next frames it is a thing that moves
   case 11:one.freezeWorldMatrix();break;
   case 12:kinds[i%4].visibility=kinds[i%4].visibility>0?0:1;break;
   case 13:kinds[i%4].visibility=1;break;
  }
  const got=same(stage,`frame ${i} step ${i%14}`);most=Math.max(most,got.seen.length);mirrored+=got.said.filter(line=>/ stand/.test(line)).length;
 }
 assert.ok(most>60,`${most} at most in view`);assert.ok(mirrored>50,'mirrored ones were in view');
 assert.equal(scene._evaluateActiveMeshes.board.stats.mismatches,0,'everything was told, nothing had to be found by the round');
});

test('a list keeps its object, its array and its number while nothing on it changes',t=>{
 const stage=place();t.after(()=>stage.dispose());const {scene,camera,engine,kinds,list}=stage,far=kinds[1].getLODLevels().find(level=>level.mesh).mesh;setActiveMeshBoard(true);camera.radius=30;camera.beta=.9;camera.getViewMatrix(true);
 const frame=()=>{for(const mesh of scene.meshes)mesh._internalAbstractMeshDataInfo._isActive=false;scene._frameId++;scene._renderId++;engine.currentRenderPassId=camera.renderPassId;scene.updateTransformMatrix(true);scene._evaluateActiveMeshes();return far._getInstanceDataStorage().visibleInstances;};
 // The level is chosen again every eight to fifteen frames; from the second on it is the same one.
 for(let i=0;i<20;i++)frame();const shown=frame(),{version,seen}=shown;assert.ok(seen.length>3);
 for(let i=0;i<30;i++){const now=frame();assert.equal(now,shown);assert.equal(now.seen,seen);assert.equal(now.version,version,`frame ${i}`);}
 const moved=seen[1];moved.unfreezeWorldMatrix();moved.position.y+=.1;moved.computeWorldMatrix(true);moved.freezeWorldMatrix();assert.ok(frame().version>version,'one of them stands elsewhere');
 const after=shown.version;frame();assert.equal(shown.version,after);
 const gone=seen[2],count=seen.length;gone.setEnabled(false);assert.ok(frame().version>after);assert.equal(seen.length,count-1);assert.ok(!seen.includes(gone));
 camera.alpha+=Math.PI;camera.radius=1;camera.target.set(400,0,400);camera.getViewMatrix(true);frame();assert.equal(far._getInstanceDataStorage().visibleInstances,null,'nobody in view');assert.equal(seen.length,0);
 assert.ok(list.length);
});

test('a change that nobody tells of is found by the round, and a map that is left gives the engine its own way back',t=>{
 const stage=place({stands:120});t.after(()=>stage.dispose());const {scene,camera,candidates,list}=stage;setActiveMeshBoard(true);
 const board=scene._evaluateActiveMeshes.board;for(let i=0;i<3;i++)same(stage,'start');setActiveMeshBoard(true);
 const one=list[7];one._boundingInfo.boundingSphere.centerWorld.x+=50;const before=board.stats.mismatches;
 for(let i=0;i<70;i++){scene._frameId++;scene._renderId++;scene._evaluateActiveMeshes();}
 assert.equal(board.stats.mismatches,before+1);
 candidates.dispose();assert.equal(Object.hasOwn(scene,'_evaluateActiveMeshes'),false);assert.equal(board.rows.length,0);assert.equal(board.before.length,0);
 for(const mesh of scene.meshes)assert.equal(mesh._instanceDataStorage?.renderPasses?.[camera.renderPassId]?.visibleInstances?.seen,undefined);
 scene._frameId++;scene._renderId++;scene._evaluateActiveMeshes();
});

// Two places alike, one with the board and one with the engine's own way, and people in them: whatever is done to the one is done to the other.
function people(stage){
 const {scene,camera}=stage,box=(name,parent,size=1)=>{const mesh=MeshBuilder.CreateBox(name,{size},scene);mesh.parent=parent;return mesh;},all=[],group={at:-1,seen:true};
 for(let k=0;k<6;k++){
  const actor=new TransformNode('actor'+k,scene),root=new Mesh('__root__'+k,scene);root.parent=actor;actor.position.set(k*4-10,0,k%3*5-5);
  let joint=root;const joints=[];for(let j=0;j<4;j++){const next=new TransformNode('joint'+k+j,scene);next.parent=joint;next.position.y=.4;joint=next;joints.push(next);}
  const body=box('body'+k,root),coat=box('coat'+k,root),far=box('body-far'+k,null),sword=box('sword'+k,joint,.4),face=box('face'+k,root,.3),mark=box('mark'+k,actor,.3),child=box('child'+k,face,.2),pearl=box('pearl'+k,sword,.1);
  face.isVisible=false;child.inheritVisibility=k%2===0;body.addLODLevel(16,far);mark.position.y=3;
  // The figure decides for its meshes together, as mourning-camera-culling.js has it.
  const seen=function(planes){actor.computeWorldMatrix();const at=actor.getAbsolutePosition();for(let i=0;i<6;i++){const p=planes[i],n=p.normal;if(n.x*at.x+n.y*at.y+n.z*at.z+p.d<-2)return false;}return true;};
  if(k%2){seen.round={at:-1,seen:true};for(const mesh of [body,coat,sword])mesh.isInFrustum=seen;}
  const skeleton=new Skeleton('bones'+k,'bones'+k,scene),low=new Bone('low',skeleton,null,Matrix.Identity()),high=new Bone('high',skeleton,low,Matrix.Translation(0,1,0));body.skeleton=skeleton;
  const helmet=box('helmet'+k,null,.3);helmet.attachToBone(high,body);
  all.push({actor,root,joints,body,coat,far,sword,face,mark,child,pearl,helmet,low,high,free:[]});
 }
 const sky=box('sky',null,60);sky.infiniteDistance=true;stage.sky=sky;
 return all;
}
function state(stage){
 const {scene,camera}=stage,out=[];
 for(const node of [...scene.meshes,...scene.transformNodes])out.push([node.name,node._childUpdateId,node._parentUpdateId,node._isDirty,node._isWorldMatrixFrozen||node._currentRenderId,node._boundingInfoIsDirty??0,node._boundingInfo?.boundingSphere.radiusWorld??0,...node._worldMatrix.m].join(' '));
 const seen=[];for(let i=0;i<scene.getActiveMeshes().length;i++)seen.push(scene.getActiveMeshes().data[i].name);
 const parts=[];for(const one of scene._renderingManager._renderingGroups)if(one)for(const kind of ['_opaqueSubMeshes','_alphaTestSubMeshes','_transparentSubMeshes'])for(let i=0;i<one[kind].length;i++)parts.push(kind+one[kind].data[i].getRenderingMesh().name);
 return {out,seen,parts,bones:scene._activeSkeletons.length};
}
test('people, what they carry and what hangs over them: the same places, marks and numbers as with the engine, whatever moves them',t=>{
 const one=place({stands:60}),two=place({stands:60}),pair=[one,two];t.after(()=>{setActiveMeshBoard(true);for(const stage of pair)stage.dispose();});
 for(const stage of pair)stage.people=people(stage);const rnd=random(29);let seen=0,looks=0,usual=0,plain=0;
 for(let i=0;i<900;i++){
  const k=Math.floor(rnd()*6),a=rnd(),b=rnd(),c=rnd(),early=i%5===0,what=i%31;
  for(const stage of pair){
   const {camera,scene}=stage,who=stage.people[k];camera.alpha=a*6.28;camera.beta=.6+b*.8;camera.radius=5+c*22;camera.target.set(a*6-3,0,b*6-3);camera.getViewMatrix(true);
   // Everybody walks a little, one joint turns.
   for(const {actor,joints} of stage.people.slice(0,3)){actor.position.x+=(c-.5)*.3;joints[1].rotation.z=a;}
   switch(what){
    case 0:who.actor.setEnabled(!who.actor.isEnabled(false));break;
    case 1:who.sword.setEnabled(!who.sword.isEnabled(false));break;
    case 2:who.sword.parent=who.sword.parent===who.root?who.joints[3]:who.root;break;
    case 3:who.actor.position=new Vector3(a*9,0,b*9);break;
    case 4:who.actor.rotationQuaternion=Quaternion.RotationAxis(Vector3.Up(),c*6);break;
    case 5:who.coat.scaling=new Vector3(1+a,1,1);break;
    case 6:who.coat.scaling.setAll(who.coat.scaling.x?0:1);break;
    case 7:who.mark.billboardMode=who.mark.billboardMode?0:7;break;
    case 8:who.coat.freezeWorldMatrix();break;
    case 9:who.coat.unfreezeWorldMatrix();break;
    case 10:who.body.position._x=a;break; // past the marks: nobody is told
    case 11:who.root.computeWorldMatrix(true);break;
    case 12:who.actor.markAsDirty();break;
    case 13:who.face.isVisible=!who.face.isVisible;break;
    case 14:who.body.visibility=who.body.visibility>.5?0:1;break;
    case 15:who.coat.layerMask=who.coat.layerMask===0x0fffffff?0x10000000:0x0fffffff;break;
    case 16:who.coat.alwaysSelectAsActiveMesh=!who.coat.alwaysSelectAsActiveMesh;break;
    case 17:if(who.body.getLODLevels().length)who.body.removeLODLevel(who.far);else who.body.addLODLevel(16,who.far);break;
    case 18:who.sword.setPivotMatrix(Matrix.Translation(a,0,0),false);break;
    case 19:who.root.rotation=new Vector3(0,b,0);break;
    case 20:{const more=MeshBuilder.CreateBox('more'+i,{size:.5},scene);more.parent=who.root;who.free.push(more);break;}
    case 21:who.free.pop()?.dispose();break;
    case 22:who.root.setEnabled(!who.root.isEnabled(false));break;
    case 23:who.joints[0].setEnabled(!who.joints[0].isEnabled(false));break;
    case 24:who.coat.setParent(who.coat.parent?null:who.root);break;
    case 25:stage.walker.parent=stage.walker.parent?null:who.actor;break;
    case 26:who.low.setPosition?.(new Vector3(0,a,0));break;
    case 27:who.pearl.computeWorldMatrix(true);break;
    case 28:who.actor.scaling.x=c<.5?-1:1;break;
    case 29:who.root.unfreezeWorldMatrix();break;
    case 30:who.root.freezeWorldMatrix(Matrix.Translation(a,b,c));break;
   }
   // Somebody has already asked before the choice is made.
   if(early)who.sword.getAbsolutePosition();
  }
  const got=pair.map((stage,at)=>{setActiveMeshBoard(at===0);const {scene,camera,engine}=stage;for(const mesh of scene.meshes)mesh._internalAbstractMeshDataInfo._isActive=false;scene._frameId++;scene._renderId++;engine.currentRenderPassId=camera.renderPassId;scene.updateTransformMatrix(true);scene._evaluateActiveMeshes();const now=state(stage);scene._renderId++;return now;});
  const {kinds}=one.scene._evaluateActiveMeshes.board;usual=Math.max(usual,kinds.usual);plain=Math.max(plain,kinds.plain);
  assert.deepEqual(got[0].seen,got[1].seen,`seen, frame ${i} step ${what}`);assert.deepEqual(got[0].parts,got[1].parts,`parts, frame ${i} step ${what}`);assert.equal(got[0].bones,got[1].bones);
  for(let n=0;n<got[1].out.length;n++)assert.equal(got[0].out[n],got[1].out[n],`places, frame ${i} step ${what}`);assert.equal(got[0].out.length,got[1].out.length);seen+=got[0].seen.length;looks+=got[0].out.length;
 }
 const {stats}=one.scene._evaluateActiveMeshes.board;assert.equal(stats.mismatches,0);assert.ok(stats.builds===0,'only what is new was read');assert.ok(seen>9000,`${seen} seen, ${looks} places compared`);assert.ok(usual>50&&plain<6,`${usual} the short way, ${plain} the engine's`);
});
test('a map that is left is let go of, also by somebody who once sat on its bench, and the next map chooses as the engine does',async t=>{
 v8.setFlagsFromString('--expose-gc');const gc=vm.runInNewContext('gc'),stage=place({stands:80});t.after(()=>{setActiveMeshBoard(true);stage.dispose();});const {scene,camera,engine,walker}=stage;setActiveMeshBoard(true);
 const frame=()=>{for(const mesh of scene.meshes)mesh._internalAbstractMeshDataInfo._isActive=false;scene._frameId++;scene._renderId++;engine.currentRenderPassId=camera.renderPassId;scene.updateTransformMatrix(true);scene._evaluateActiveMeshes();};
 // He sits on the bench, is looked at, gets up, is put away: nobody looks at him again on this map.
 const left=(()=>{const bench=new TransformNode('bench',scene);walker.parent=bench;frame();frame();walker.parent=null;walker.setEnabled(false);const refs=[new WeakRef(bench),new WeakRef(scene._evaluateActiveMeshes.board)];bench.dispose();stage.candidates.dispose();return refs;})();
 stage.candidates=new VillageActiveCandidates(scene,{holdLod:true,guard:'events',view:true});for(const one of stage.list)stage.candidates.add(one);walker.setEnabled(true);
 for(let i=0;i<20;i++){camera.alpha+=.3;camera.getViewMatrix(true);same(stage,'the next map, frame '+i);}
 for(let i=0;i<6&&left.some(ref=>ref.deref());i++){await new Promise(resolve=>setImmediate(resolve));gc();}
 assert.deepEqual(left.map(ref=>ref.deref()===undefined),[true,true],'bench and board are gone');
});
test('reparenting an enabled mesh between enabled parents skips redundant board rereads while state transitions still reread',t=>{
 const stage=place({stands:40});t.after(()=>{setActiveMeshBoard(true);stage.dispose();});
 const {scene,camera,engine,walker}=stage;setActiveMeshBoard(true);
 const pA=new TransformNode('pA',scene),pB=new TransformNode('pB',scene);
 const frame=()=>{for(const m of scene.meshes)m._internalAbstractMeshDataInfo._isActive=false;scene._frameId++;scene._renderId++;engine.currentRenderPassId=camera.renderPassId;scene.updateTransformMatrix(true);scene._evaluateActiveMeshes();};
 walker.parent=pA;frame();frame();
 const board=scene._evaluateActiveMeshes.board;
 const before=board.stats.reread;
 for(let i=0;i<10;i++){walker.parent=i%2?pA:pB;frame();}
 assert.equal(board.stats.reread,before,'enabled-to-enabled reparenting must not trigger redundant board.reread');
 pB.setEnabled(false);walker.parent=pB;frame();
 assert.ok(board.stats.reread>before,'disabling via parent must still reread the row');
 same(stage,'after reparenting and disable');
});
