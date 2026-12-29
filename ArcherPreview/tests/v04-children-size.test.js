// Baltan's two pupils beside the others (user 2026-12-29, over the boy in the sickroom: "아이모델 크기가 비정상적으로 큼 특히 머리가 너무 큼. 다른 캐릭터들과 어느정도 규격을 맞춰야 함").
import test from 'node:test';
import assert from 'node:assert/strict';
import {NullEngine,Scene,Vector3} from '@babylonjs/core';
import {DIRECT_CAST} from '../src/v03/cast-direct.js';
import {HEADS,growHead} from '../src/v03/cast-models.js';
import {bareCast,decoders} from './helpers/cast-rig.js';

const named=(asset,name)=>asset.transformNodes.find(node=>new RegExp('(^|[: .])'+name+'$').test(node.name));
// The top of the body and the joint of the head as they are skinned, in metres.
function measure(asset,height){
 for(const node of asset.transformNodes)node.computeWorldMatrix(true);let low=Infinity,top=-Infinity;const v=new Vector3();
 for(const mesh of asset.meshes){if(!mesh.getTotalVertices?.())continue;mesh.skeleton?.prepare(true);mesh.computeWorldMatrix(true);const p=mesh.getPositionData(true,true),w=mesh.getWorldMatrix();for(let i=0;i<p.length;i+=3){Vector3.TransformCoordinatesFromFloatsToRef(p[i],p[i+1],p[i+2],w,v);low=Math.min(low,v.y);top=Math.max(top,v.y);}}
 return {tall:top-low,head:top-named(asset,'Head').getAbsolutePosition().y,scale:height};
}
test('their heads are no larger than Elena\'s, they stand shoulder-high to the grown ones, and no clip gives them the old head back',async()=>{
 await decoders();const engine=new NullEngine(),scene=new Scene(engine);
 try{
  for(const key of ['trainee-boy','trainee-girl']){
   const spec=DIRECT_CAST[key],asset=await bareCast.load(scene,spec.url),before=measure(asset),metre=spec.height/before.tall;
   assert.equal(growHead(asset.transformNodes,HEADS[key]),true);const now=measure(asset),head=now.head*metre,tall=now.tall*metre;
   assert.ok(before.head*metre>.29,'as it was made: '+before.head*metre);assert.ok(head>.2&&head<.25,key+' head '+head.toFixed(3));assert.ok(head/tall>.16&&head/tall<.2,key+' share '+(head/tall).toFixed(3));assert.ok(tall>1.15&&tall<1.28,key+' '+tall.toFixed(2));
   for(const group of asset.animationGroups)for(const row of group.targetedAnimations)assert.ok(!(row.animation.targetProperty==='scaling'&&/(Head|Neck)$/.test(row.target.name)),group.name+' scales '+row.target.name);
  }
 }finally{scene.dispose();engine.dispose();}
});
