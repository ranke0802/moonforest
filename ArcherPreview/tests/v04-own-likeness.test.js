// User 2026-12-26 of the herbalist's own model beside what the game made of her: "원래 정면, 원래 45도가 훨씬 나은데 왜 기괴하게 바꾸는거야?" She, the grandmother and the innkeeper are seen as their models
// were made: the paint alone, nothing laid over a face at rest, and through every clip they use the chin as far from the collar as it was made.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NullEngine,Scene,TransformNode,Quaternion} from '@babylonjs/core';
import '@babylonjs/loaders/glTF/index.js';
import {readMapContainer} from '../src/map-container.js';
import {CAST_ENTRIES,VIVIAN_CAST} from '../src/v03/cast-catalog.js';
import {DIRECT_CAST} from '../src/v03/cast-direct.js';
import {withResidentFaceRig} from '../src/v03/resident-face-models.js';
import {standWell} from '../src/v03/posture.js';
import {CAST_MODELS} from '../src/v03/cast-models.js';
import {createCinematicPoseSampler} from '../src/cinematic-pose-sampler.js';
import {evenLook,npcLookProfile} from '../src/npc-look.js';
import {PLAIN_HEADS,shapeFace} from '../src/v03/face-care.js';

const OURS=['guard','trainee-boy','trainee-girl'],WOMEN=['herbalist','elder','innkeeper'],MADE=JSON.parse(readFileSync(new URL('../public/assets/npc-v03-resident-face-rig-r3.json',import.meta.url))).assets;
async function resident(scene,key){
 const g=JSON.parse(readFileSync(new URL('../public/'+withResidentFaceRig(CAST_ENTRIES.find(row=>row.assetId===CAST_MODELS[key])).runtime.model,import.meta.url)));for(const b of g.buffers)b.uri='data:application/octet-stream;base64,'+readFileSync(new URL('../public/assets/content/'+b.uri,import.meta.url)).toString('base64');for(const m of g.meshes)for(const p of m.primitives)delete p.material;
 for(const name of ['extensionsRequired','extensionsUsed','images','materials','textures'])delete g[name];return readMapContainer(scene,g,'file:///',{skipMaterials:true});
}
test('their paint is shown as it was painted, with an outer line only, and nothing lies on a face at rest',async()=>{
 assert.deepEqual([...PLAIN_HEADS].sort(),[...WOMEN,...OURS].sort());
 for(const key of WOMEN){
  const look=npcLookProfile(MADE[CAST_MODELS[key]].npc.look);assert.equal(look.plain,true,key);assert.equal(look.brightness,.88,key+': what the picture of the game adds (exposure, contrast) is taken off again, as it is for Elena');assert.equal(look.interior,false,key);assert.equal(shapeFace(key,[],[]),0);
  const {default:data}=await import(`../src/v03/data/cast-faces/${key}.js`);assert.ok(!data.cells.base&&!data.rest,key);
 }
 const other=npcLookProfile({brightness:1.2}),face=evenLook(other);assert.ok(!other.plain&&other.interior);assert.ok(face.plain&&!face.interior&&face.brightness<1.2&&face.brightness>1.1);assert.equal(evenLook(npcLookProfile({painted:true})).plain,undefined);
});
test('the guards, the two pupils and Vivian too (user 2026-12-26): their own faces at rest, one tone, as bright as their paint; only Vivian has a sheet at rest, her own face from the model she was made with',async()=>{
 for(const key of [...OURS,'vivian']){
  const look=npcLookProfile(DIRECT_CAST[key].look),face=look.plain?look:evenLook(look);assert.ok(look.plain||look.even,key);assert.ok(face.plain&&!face.interior,key);assert.ok(Math.abs(face.brightness-.88)<.005,key+' '+face.brightness);
  const {default:data}=await import(`../src/v03/data/cast-faces/${key}.js`);assert.equal(!!data.cells.base,key==='vivian',key);assert.ok(!data.rest,key);for(const lid of ['lid-low','lid-half','lid-closed'])assert.ok(data.cells.lid[lid],key);for(const word of ['A','E','O','smile'])assert.ok(data.cells.mouth[word],key+' '+word);
 }
 for(const key of OURS)assert.equal(shapeFace(key,[],[]),0);assert.deepEqual(npcLookProfile(VIVIAN_CAST.look),npcLookProfile(DIRECT_CAST.vivian.look),'the same woman at the end of chapter 1 and in chapter 2');
});
test('the chin is no more than 5 mm nearer to the collar or farther from it than it was made: standing, listening, speaking, walking',async t=>{
 for(const key of WOMEN){
  const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;
  try{
   const asset=await resident(scene,key),root=new TransformNode(key,scene);root.rotationQuaternion=new Quaternion();for(const g of asset.animationGroups)g.stop();for(const n of [...asset.meshes,...asset.transformNodes])if(!n.parent)n.parent=root;for(const n of [root,...asset.transformNodes])n.computeWorldMatrix(true);
   const meshes=asset.meshes.filter(m=>m.skeleton&&m.getTotalVertices()),names=meshes[0].skeleton.bones.map(b=>b.name.replace(/^.*mixamorig:/,'')),all=[],head=meshes[0].skeleton.bones.find(b=>/Head$/.test(b.name)).getAbsoluteInverseBindMatrix().clone().invert().getTranslation();
   for(const m of meshes){const P=m.getVerticesData('position'),J=m.getVerticesData('matricesIndices'),W=m.getVerticesData('matricesWeights');for(let i=0;i<P.length/3;i++){let b=0;for(let q=1;q<4;q++)if(W[i*4+q]>W[i*4+b])b=q;all.push({m,i,n:names[J[i*4+b]],x:P[i*3],y:P[i*3+1],z:P[i*3+2]});}}
   const chin=all.filter(v=>v.n==='Head'&&Math.abs(v.x-head.x)<.02&&v.z>head.z+.10).reduce((a,v)=>v.y<a.y?v:a),collar=all.filter(v=>/Spine/.test(v.n)&&Math.abs(v.x-chin.x)<.05&&v.z>-.02&&v.y<chin.y+.03&&v.y>chin.y-.2).reduce((a,v)=>v.y>a.y?v:a),made=Math.hypot(chin.x-collar.x,chin.y-collar.y,chin.z-collar.z);
   const far=()=>{const at=[chin,collar].map(({m,i})=>{m.skeleton.prepare(true);m.computeWorldMatrix(true);const p=m.getPositionData(true,false),w=m.getWorldMatrix().m,x=p[i*3],y=p[i*3+1],z=p[i*3+2];return [0,1,2].map(k=>x*w[k]+y*w[4+k]+z*w[8+k]+w[12+k]);});return Math.hypot(at[0][0]-at[1][0],at[0][1]-at[1][1],at[0][2]-at[1][2])-made;};
   standWell(asset,{id:CAST_MODELS[key],root,tall:1.85});const sampler=createCinematicPoseSampler({actor:root,asset,config:{animations:{idle:'Idle_Stand'}}}),told=[];
   for(const clip of ['Idle_Stand','Listening_Gesture','Talk_with_Hands_Open','Stand_and_Chat','Casual_Walk']){const g=asset.animationGroups.find(one=>one.name===clip);if(!g)continue;const long=(g.to-g.from)/(g.targetedAnimations[0].animation.framePerSecond||60);let low=1,high=-1;for(let i=0;i<16;i++){sampler.sample([{clipId:clip,time:long*i/16,weight:1}],0);for(const n of asset.transformNodes)n.computeWorldMatrix(true);const d=far();low=Math.min(low,d);high=Math.max(high,d);}told.push(`${clip} ${(low*1000).toFixed(0)}..${(high*1000).toFixed(0)}`);assert.ok(low>-.005&&high<.005,`${key} ${clip}: ${(low*1000).toFixed(1)} to ${(high*1000).toFixed(1)} mm`);}
   t.diagnostic(`${key}: ${told.join(', ')} mm`);
  }finally{scene.dispose();engine.dispose();}
 }
});
