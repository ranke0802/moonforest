// The palettes of the small module (src/pose-core.js, called by still-pose-skip.js) against Babylon's own Skeleton.prepare: twin skeletons are put through the same
// life, and every palette, and every bone somebody asks, must be the same number to the last bit.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {Skeleton} from '@babylonjs/core/Bones/skeleton.js';
const ENGINE=Skeleton.prototype.prepare;
const {Bone}=await import('@babylonjs/core/Bones/bone.js');
const {poseSkips}=await import('../src/still-pose-skip.js');
const {poseCore,setPoseCore}=await import('../src/pose-core.js');
const {POSE_CORE}=await import('../src/pose-core-wasm.js');
const {TransformNode}=await import('@babylonjs/core/Meshes/transformNode.js');
const {NullEngine}=await import('@babylonjs/core/Engines/nullEngine.js');
const {Scene}=await import('@babylonjs/core/scene.js');
const {Matrix,Quaternion,Vector3}=await import('@babylonjs/core/Maths/math.vector.js');
const OURS=Skeleton.prototype.prepare;

const dice=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const engine=new NullEngine(),scene=new Scene(engine);
const place=r=>Matrix.Compose(new Vector3(1,1,1),new Quaternion(r()-.5,r()-.5,r()-.5,r()+.1).normalize(),new Vector3(r()-.5,r(),r()-.5));
function body(count,seed){
 const r=dice(seed),skeleton=new Skeleton('s'+seed,'s'+seed,scene),nodes=[];
 for(let i=0;i<count;i++){const above=i?Math.max(0,i-1-Math.floor(r()*4)):-1,node=new TransformNode('j'+i,scene);node.parent=above<0?null:nodes[above];node.rotationQuaternion=new Quaternion();nodes.push(node);
  const bone=new Bone('b'+i,skeleton,above<0?null:skeleton.bones[above],place(r));bone.linkTransformNode(node);if(seed%3===0)bone._index=count-1-i;if(seed%5===0&&i===3)bone._index=-1;}
 return {skeleton,nodes,spare:new TransformNode('spare',scene)};
}
function happen(twin,kind,i,v,ask){
 const {skeleton,nodes,spare}=twin,node=nodes[i],bone=skeleton.bones[i],numbers=x=>x?.m?[...x.m]:x?[x.x,x.y,x.z,x.w??0]:[];
 switch(kind){
  case 0:case 1:case 2:case 3:for(let k=0;k<nodes.length;k++){const n=nodes[k],q=n.rotationQuaternion;n.position.set(v(k,0)-.5,v(k,1),v(k,2)-.5);if(q)q.copyFromFloats(v(k,3)-.5,v(k,4)-.5,v(k,5)-.5,v(k,6)+.1).normalize();else n.rotation.set(v(k,3),v(k,4),v(k,5));}break;
  case 4:node.position._y+=.01;break;
  case 5:node.scaling.setAll(1+v(i,0)*.1);break;
  case 6:return numbers(bone.getFinalMatrix());
  case 7:return numbers(bone.position).concat(numbers(bone.rotationQuaternion),numbers(bone.scaling));
  case 8:return numbers(bone.getAbsoluteMatrix());
  case 9:return numbers(bone.getLocalMatrix());
  case 10:if(v(0,0)<.1){spare.rotationQuaternion=new Quaternion(0,.6,0,.8);spare.position.set(.1,.2,.3);bone.linkTransformNode(v(0,1)<.5?spare:node);}break;
  case 11:if(v(0,0)<.1)bone.updateMatrix(place(dice(Math.floor(v(0,1)*1e6))));break;
  case 12:if(v(0,0)<(node.rotationQuaternion?.03:.6)){if(node.rotationQuaternion)node.rotation=node.rotationQuaternion.toEulerAngles();else node.rotationQuaternion=node.rotation.toQuaternion();}break;
  case 13:if(v(0,0)<.1)bone.position=new Vector3(v(0,1),v(0,2),v(0,3));break;                       // overwritten by the joint with the next palette
  case 14:skeleton._markAsDirty();break;
  case 15:scene.incrementRenderId();break;
 }
}
const with_=(prepare,f)=>{Skeleton.prototype.prepare=prepare;try{return f();}finally{Skeleton.prototype.prepare=OURS;}};
function live(seed,steps,count){
 const a=body(count,seed),b=body(count,seed),r=dice(seed*31+7);let compared=0;
 for(let k=0;k<steps;k++){
  const kind=Math.floor(r()*16),i=Math.floor(r()*count),table=Array.from({length:count*8},r),v=(m,n)=>table[(m%count)*8+n];
  const x=with_(ENGINE,()=>happen(a,kind,i,v))??[],y=happen(b,kind,i,v)??[];for(let n=0;n<x.length;n++)if(x[n]!==y[n])assert.fail(`seed ${seed} step ${k} kind ${kind}: ${x[n]} is ${y[n]}`);compared+=x.length;
  const force=r()<.3;with_(ENGINE,()=>a.skeleton.prepare(force));b.skeleton.prepare(force);if(!force){scene.incrementRenderId();with_(ENGINE,()=>a.skeleton.prepare());b.skeleton.prepare();}
  const p=with_(ENGINE,()=>a.skeleton.getTransformMatrices(null)),q=b.skeleton.getTransformMatrices(null);assert.equal(p.length,q.length);
  for(let n=0;n<p.length;n++)if(p[n]!==q[n])assert.fail(`seed ${seed} step ${k} after kind ${kind}, palette number ${n}: ${p[n]} is ${q[n]}`);compared+=p.length;
 }
 return {a,b,compared};
}
test('every palette and every bone that is asked is the engine\'s to the last bit',t=>{
 let compared=0;const alive=[];
 for(let seed=1;seed<=36;seed++){
  const run=live(seed,400,[12,31,66,9][seed%4]);compared+=run.compared;alive.push(run);
  // Every other one goes; the next ones move into its place in the module's memory while the rest live on.
  if(seed%2){run.a.skeleton.dispose();run.b.skeleton.dispose();}
  if(seed%6===0)for(const one of alive)if(one.b.skeleton.getScene().skeletons.includes(one.b.skeleton)){for(const twin of [one.a,one.b])twin.nodes[1].position.set(seed,1,2);scene.incrementRenderId();with_(ENGINE,()=>one.a.skeleton.prepare());one.b.skeleton.prepare();assert.deepEqual([...one.b.skeleton._transformMatrices],[...one.a.skeleton._transformMatrices]);}
 }
 t.diagnostic(`${compared} numbers alike; palettes here ${poseCore.palettes}, by the engine after all ${poseCore.engine}, bones settled ${poseCore.settled} times, unchanged ${poseSkips.skipped}`);
 assert.ok(poseCore.palettes>poseCore.engine*3&&poseCore.palettes>2500,'the module made most of them');assert.ok(poseCore.settled>100);
});
test('a block comes back with dispose(), and nothing is left over',()=>{
 for(const skeleton of [...scene.skeletons])skeleton.dispose();assert.equal(poseCore.bodies,0);assert.equal(poseCore.bones,0);
 for(let round=0;round<400;round++){const one=body(66,1000+round);one.skeleton.prepare();one.nodes[2].position.x=5;scene.incrementRenderId();one.skeleton.prepare();assert.equal(poseCore.bodies,1);one.skeleton.dispose();}
 assert.equal(poseCore.bodies,0);assert.equal(poseCore.full,0,'400 bodies one after another fit, because each gives its place back');
});
test('a copy of a skeleton, a mesh hung on a bone, a listener: all as the engine has them',()=>{
 const one=body(20,77),pose=x=>{one.nodes.forEach((n,k)=>n.position.set(Math.sin(k+x),k*.01,x));scene.incrementRenderId();one.skeleton.prepare();};pose(1);pose(2);
 const copy=one.skeleton.clone('copy','copy');assert.equal(copy.bones.length,20);
 const node=new TransformNode('sword',scene),carrier=new TransformNode('carrier',scene);node.attachToBone(one.skeleton.bones[5],carrier);const before=poseCore.palettes;pose(3);node.computeWorldMatrix(true);const at=[...node.getWorldMatrix().m];assert.equal(poseCore.palettes,before,'the engine has it again');
 assert.deepEqual(at,[...one.skeleton.bones[5].getFinalMatrix().m]);
 const other=body(20,78);let told=0;other.skeleton.onBeforeComputeObservable.add(()=>told++);for(let k=0;k<3;k++){other.nodes[1].position.x=k+1;scene.incrementRenderId();other.skeleton.prepare();}assert.equal(told,3);
});
test('switched off, the engine makes them; the module is the one built from the source',()=>{
 setPoseCore(false);const one=body(30,5),before=poseCore.palettes;for(let k=0;k<4;k++){one.nodes[1].position.x=k;scene.incrementRenderId();one.skeleton.prepare();}assert.equal(poseCore.palettes,before);setPoseCore(true);
 const source=readFileSync(new URL('../scripts/pose-core/pose.c',import.meta.url)),made=readFileSync(new URL('../src/pose-core-wasm.js',import.meta.url),'utf8');
 assert.ok(made.includes('sha256 '+createHash('sha256').update(source).digest('hex').slice(0,16)),'run scripts/pose-core/build.sh after a change of pose.c');assert.ok(POSE_CORE.length<5400,'small enough to start at once');
});
