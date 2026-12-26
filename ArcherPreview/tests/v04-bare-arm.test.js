// Joachim's arm before Elena ties her ribbon round it (user 2026-12-23). The numbers in data/joachim-bare-arm.json belong to the
// very file in models/: whoever packs joachim.glb anew runs scripts/cast-rig/bare-arm-dump.mjs and bare_arm.py again.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NullEngine,Scene} from '@babylonjs/core';
import {MeshoptCompression} from '@babylonjs/core/Meshes/Compression/meshoptCompression.js';
import {MeshoptDecoder} from 'meshoptimizer';
import '@babylonjs/loaders/glTF/index.js';
import {readBinaryMapContainer} from '../src/map-container.js';
import {bareArm,createBareArm} from '../src/v03/party/bare-arm.js';
import {lightenCast} from '../src/v03/cast-lighter.js';
import {elenaJournal} from '../src/v03/data/chapter2.js';

const row=JSON.parse(readFileSync(new URL('../src/v03/data/joachim-bare-arm.json',import.meta.url),'utf8')),tick=()=>new Promise(resolve=>setTimeout(resolve,5));
async function joachim(t){
 await MeshoptDecoder.ready;MeshoptCompression._Default={decodeGltfBufferAsync:async(data,count,stride,mode,filter)=>{const out=new Uint8Array(count*stride);MeshoptDecoder.decodeGltfBuffer(out,count,stride,data,mode,filter);return out;},dispose(){}};
 const engine=new NullEngine(),scene=new Scene(engine);t.after(()=>{scene.dispose();engine.dispose();});scene.useRightHandedSystem=true;
 return readBinaryMapContainer(scene,readFileSync(new URL('../src/v03/models/joachim.glb',import.meta.url)),'',{skipMaterials:true,fileName:'joachim.glb'});
}
test('the ribbon’s triangles are those of the model that is shipped; bare they are sleeve, tied again they are as they were',async t=>{
 const asset=await joachim(t),body=asset.meshes.find(mesh=>mesh.getTotalIndices?.()===row.triangles*3);assert.ok(body,'joachim.glb was packed anew: run bare_arm.py');assert.equal(body.getTotalVertices(),row.vertices);
 const before={indices:Array.from(body.getIndices()),position:Float32Array.from(body.getVerticesData('position')),uv:Float32Array.from(body.getVerticesData('uv'))};
 // Every named triangle is on the left upper arm.
 for(let i=0;i<row.from.length;i++){const x=before.position[row.from[i]*3],y=before.position[row.from[i]*3+1];assert.ok(x>.0012&&x<.003&&y>.0104&&y<.0128,`${i}: ${x},${y}`);}
 const arm=createBareArm(asset,{read:async()=>row});arm.set(true);for(let i=0;i<40&&!arm.bare;i++)await tick();assert.equal(arm.bare,true);
 assert.equal(body.getTotalVertices(),row.vertices+row.from.length);assert.equal(body.getTotalIndices(),row.triangles*3,'not one triangle more');
 const uv=body.getVerticesData('uv'),now=body.getIndices();let u0=1,u1=0;for(const triangle of row.ribbon)for(let k=0;k<3;k++){const v=now[triangle*3+k];assert.ok(v>=row.vertices);u0=Math.min(u0,uv[v*2]);u1=Math.max(u1,uv[v*2]);}assert.ok(u1-u0<.02,'one quiet place of the sleeve');
 arm.set(false);for(let i=0;i<40&&arm.bare;i++)await tick();
 assert.deepEqual(Array.from(body.getIndices()),before.indices);assert.deepEqual(Float32Array.from(body.getVerticesData('position')),before.position);assert.deepEqual(Float32Array.from(body.getVerticesData('uv')),before.uv);arm.dispose();
});
// Seen in the game (2026-12-23): "cast copies Error: memory access out of bounds". The copies for phones were worked out from the old places with
// the new corners, and those that were finished pointed into buffers that were gone.
test('the lighter copies are made anew with every change of the arm, and never read past their buffers',async t=>{
 const asset=await joachim(t),body=asset.meshes.find(mesh=>mesh.getTotalIndices?.()===row.triangles*3),world={gameplayV03:true,touchDevice:true},warn=console.warn,said=[];console.warn=(...a)=>said.push(a.join(' '));t.after(()=>{console.warn=warn;});
 const record={encounter:{asset,actor:asset.transformNodes[0]??asset.meshes[0]}},all=[];let lighter=null;const lighten=bare=>{lighter=lightenCast(world,record,1.8,{key:'test-joachim'+(bare?'-bare':''),cull:false});all.push(lighter);};
 lighten(false);const arm=createBareArm(asset,{read:async()=>row,before(){lighter?.dispose();lighter=null;},after:lighten});arm.set(true);
 for(let i=0;i<400&&!arm.bare;i++)await tick();await Promise.all(all.map(one=>one.settled));
 assert.equal(all.length,2);assert.equal(all[0].made,0);assert.ok(lighter.made>0);const count=body.getTotalVertices();
 for(const level of body.getLODLevels()){const list=level.mesh.getIndices();assert.equal(level.mesh.getTotalVertices(),count);assert.ok(Math.max(...Array.from(list).filter((_,i)=>i%7===0))<count);}
 arm.set(false);for(let i=0;i<400&&arm.bare;i++)await tick();await Promise.all(all.map(one=>one.settled));assert.equal(all.length,3);assert.equal(all[1].made,0);assert.ok(lighter.made>0);
 assert.deepEqual(said,[]);lighter.dispose();arm.dispose();
});
test('what is laid flat goes with the arm alone, the rims keep their own weights',()=>{
 const n=row.vertices,given={indices:new Array(row.triangles*3).fill(0),position:new Float32Array(n*3),normal:new Float32Array(n*3),uv:new Float32Array(n*2),joints:new Float32Array(n*4).fill(5),weights:new Float32Array(n*4).fill(.25)},out=bareArm(given,row,9);
 row.arm.forEach((flat,i)=>{const at=(n+i)*4;assert.deepEqual([...out.weights.slice(at,at+4)],flat?[1,0,0,0]:[.25,.25,.25,.25]);assert.equal(out.joints[at],flat?9:5);});
});
test('she ties it in their first scene, and from the next step on it is there',()=>{
 const ko=elenaJournal('ko'),[quest,step]=ko.RIBBON.split('/'),steps=ko.QUESTS.find(one=>one.id===quest).steps.map(one=>one.id);assert.equal(steps[steps.indexOf(step)-1],'meet');
 const line=ko.DIALOGUES['c2-meet'].find(one=>one.cue?.ribbon);assert.match(line.text,/보랏빛 끈을 풀어 그의 팔에 묶어 주었다/);
});
