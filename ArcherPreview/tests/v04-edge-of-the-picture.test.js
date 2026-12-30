// Which still things are in the picture is asked again only of those that an edge of the picture can have reached since they were asked (src/active-mesh-board.js go(), ask()). It is a bound, so there is no picture in which the answer
// is another one than that of the engine, whatever the lens does: it stands and breathes, runs along, is turned by a finger, jumps, sees nearer or farther, while things are moved, hidden, taken away and added.
import test from 'node:test';
import assert from 'node:assert/strict';
import {ArcRotateCamera,Matrix,MeshBuilder,NullEngine,Scene,StandardMaterial,Vector3} from '@babylonjs/core';
import {VillageActiveCandidates} from '../src/village-active-candidates.js';
import {setActiveMeshBoard} from '../src/active-mesh-board.js';
import {setFast} from '../src/fast-switch.js';

const random=seed=>()=>(seed=(seed*16807)%2147483647)/2147483647;
function plains({stands=1400,wide=280}={}){
 const engine=new NullEngine({renderWidth:800,renderHeight:370});engine.getCaps().instancedArrays=true;const scene=new Scene(engine),camera=new ArcRotateCamera('eye',.4,1.25,6,new Vector3(0,1.3,0),scene);scene.activeCamera=camera;camera.maxZ=120;camera.fov=.8;
 const rnd=random(7),paint=new StandardMaterial('paint',scene),candidates=new VillageActiveCandidates(scene,{holdLod:true,guard:'events',view:true}),list=[];
 const kinds=Array.from({length:12},(_,k)=>{const make=(name,size)=>{const mesh=MeshBuilder.CreateBox(name,{width:size,height:size*2.2,depth:size*.4},scene);mesh.material=paint;mesh.position.y=-500;mesh._instanceDataStorage.useMonoDataStorageRenderPass=false;return mesh;},near=make('near'+k,.6+k*.5),far=make('far'+k,.6+k*.5);near.addLODLevel(26,far);near.addLODLevel(95,null);return near;});
 const add=(name,x,z)=>{const one=kinds[Math.floor(rnd()*kinds.length)].createInstance(name);one.position.set(x,rnd()*2,z);one.rotation.y=rnd()*6;if(rnd()<.3)one.cullingStrategy=1;one.computeWorldMatrix(true);one.freezeWorldMatrix();candidates.add(one);list.push(one);return one;};
 for(let i=0;i<stands;i++)add('s'+i,(rnd()-.5)*wide,(rnd()-.5)*wide);
 return {engine,scene,camera,candidates,kinds,list,rnd,add,get board(){return scene._evaluateActiveMeshes.board;},dispose(){candidates.dispose();scene.dispose();engine.dispose();}};
}
function choose(s,on){
 const {scene,camera,engine}=s;setActiveMeshBoard(on);for(const mesh of scene.meshes)mesh._internalAbstractMeshDataInfo._isActive=false;scene._renderId++;engine.currentRenderPassId=camera.renderPassId;camera.getViewMatrix(true);camera.getProjectionMatrix(true);scene.updateTransformMatrix(true);scene._evaluateActiveMeshes();scene._renderId++;
 const seen=[],active=scene.getActiveMeshes();for(let i=0;i<active.length;i++)seen.push(active.data[i].name);
 const parts=[];for(const group of scene._renderingManager._renderingGroups)if(group)for(let i=0;i<group._opaqueSubMeshes.length;i++){const part=group._opaqueSubMeshes.data[i],mesh=part.getMesh(),list=mesh._getInstancesRenderList(part._id,false).visibleInstances[part._id]??[];parts.push(mesh.name+':'+list.map(m=>m.name).join());}
 return {seen,parts};
}
/** Every still thing asked anew, as the engine asks it: ball against six planes, then one corner on the inner side of each. */
function truth(board){
 const P=board.planes,S=board.sphere,C=board.corners,out=new Uint8Array(board.count);
 for(let i=0;i<board.count;i++){
  if(board.kind[i]!==1)continue;let state=2;for(let p=0;p<24&&state;p+=4)if(P[p]*S[i*4]+P[p+1]*S[i*4+1]+P[p+2]*S[i*4+2]+P[p+3]<=-S[i*4+3])state=0;
  if(state&&!(board.plus[i]&2))for(let p=0;p<24&&state===2;p+=4){let any=false;for(let q=i*24;q<i*24+24&&!any;q+=3)any=P[p]*C[q]+P[p+1]*C[q+1]+P[p+2]*C[q+2]+P[p+3]>=0;if(!any)state=1;}
  out[i]=state;
 }
 return out;
}

test('no picture in which the answer is another one, whatever the lens does, and only the few at the edges are asked',t=>{
 const s=plains(),{camera,rnd,list,board}=s;t.after(()=>{setActiveMeshBoard(true);setFast('edge',true);s.dispose();});let frame=0;const asked={},still=board.kinds.still||list.length;
 const WAYS={
  'she stands, the lens breathes':[160,()=>{camera.radius=6+.004*Math.sin(frame*.05);camera.target.y=1.3+.003*Math.sin(frame*.03);}],
  'she runs, the lens goes with her':[400,()=>{camera.target.x+=.1*Math.cos(frame*.006);camera.target.z+=.1*Math.sin(frame*.006);camera.alpha+=.0015*Math.sin(frame*.04);}],
  'a finger turns the lens':[160,()=>{camera.alpha+=.03;camera.beta=1.2+.2*Math.sin(frame*.07);}],
  'it comes nearer, opens and closes':[160,()=>{camera.radius=3+5*Math.abs(Math.sin(frame*.03));camera.fov=.8+.25*Math.sin(frame*.05);}],
  'the sight grows shorter and longer':[120,()=>{camera.maxZ=95+40*Math.sin(frame*.04);}],
  'the story cuts from place to place':[80,()=>{if(frame%9===0){camera.target.set((rnd()-.5)*200,1.3,(rnd()-.5)*200);camera.alpha=rnd()*6.28;camera.beta=.7+rnd()*.7;}}],
 };
 for(const [name,[length,go]] of Object.entries(WAYS)){
  let sum=0;for(let k=0;k<length;k++,frame++){
   go();s.scene._frameId++;const before=board.stats.edge,a=choose(s,true);sum+=board.stats.edge-before;
   const want=truth(board);for(let i=0;i<board.count;i++)if(board.kind[i]===1)assert.equal(board.state[i],want[i],`${name}, picture ${k}: ${board.rows[i].mesh.name}`);
   if(k%4===0){const b=choose(s,false);assert.deepEqual(a.seen,b.seen,`${name}, picture ${k}: what is seen`);assert.deepEqual(a.parts,b.parts,`${name}, picture ${k}: the lists`);setActiveMeshBoard(true);}
  }
  asked[name]=sum/length;
 }
 assert.ok(still>1000);const [stands,runs,turns]=Object.values(asked);assert.ok(stands<still*.02,'standing '+stands);assert.ok(runs<still*.12,'running '+runs);assert.ok(turns<still*.8,'turning '+turns);
 t.diagnostic(`asked a picture, of ${still} still things: `+Object.entries(asked).map(([k,v])=>`${k} ${v.toFixed(1)}`).join(', '));
});

test('what is moved, hidden, added or taken away while the lens stands is seen at once; so is a switch that is turned',t=>{
 const s=plains({stands:500,wide:120}),{camera,rnd,list,board,add}=s;t.after(()=>{setActiveMeshBoard(true);setFast('edge',true);s.dispose();});let changed=0,last='';
 for(let i=0;i<600;i++){
  if(i%40===0){camera.alpha+=.5;camera.target.x=(rnd()-.5)*30;}const one=list[Math.floor(rnd()*list.length)];
  if(!one.isDisposed())switch(i%8){
   case 0:one.unfreezeWorldMatrix();one.position.set((rnd()-.5)*60,1,(rnd()-.5)*60);one.computeWorldMatrix(true);one.freezeWorldMatrix();break;
   case 1:one.setEnabled(!one.isEnabled(false));break;case 2:one.isVisible=!one.isVisible;break;
   case 3:one.freezeWorldMatrix(Matrix.Translation(rnd()*20-10,0,rnd()*20-10));break;
   case 4:if(i%24===4)one.dispose();break;case 5:add('more'+i,(rnd()-.5)*40,(rnd()-.5)*40);break;
   case 6:if(i%48===6)add('far'+i,900,900);break;   // much farther out than anything before
   case 7:setFast('edge',i%16===7);break;
  }
  s.scene._frameId++;const a=choose(s,true),b=choose(s,false);assert.deepEqual(a.seen,b.seen,`picture ${i}, ${i%8}`);assert.deepEqual(a.parts,b.parts,`picture ${i}, ${i%8}: lists`);const now=a.seen.join();if(now!==last)changed++;last=now;
 }
 assert.ok(changed>120,changed+' changes were in the picture');assert.equal(board.stats.mismatches,0,'everything was told');
 // a lens out of its senses for one picture: everybody is asked, and afterwards all is as ever
 setFast('edge',true);choose(s,true);board.last[0]=NaN;const before=board.stats.edge;choose(s,true);assert.ok(board.stats.edge-before>=board.kinds.still,'everybody');for(let i=0;i<3;i++){s.scene._frameId++;const a=choose(s,true),b=choose(s,false);assert.deepEqual(a.seen,b.seen);}
});
