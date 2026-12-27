// User, 2026-12-28, over stills of the film: "타락한 성녀 … 테두리가 엘레나랑 너무 차이남", "비탄의 마녀가 소환하는 요아힘의 검 테두리가 너무 두꺼움."
import test from 'node:test';
import assert from 'node:assert/strict';
import {NullEngine,Scene,MeshBuilder,PBRMaterial} from '@babylonjs/core';
import {enableEnemyFade} from '../src/enemy-death.js';
import {attachCharacterOutlines,isRuntimeOutline,wearEnemyFadeInk} from '../src/character-outlines.js';
import {setInkScreenFade} from '../src/character-ink-shaders.js';
import {applyNpcLook} from '../src/npc-look.js';
import {FALLEN_LOOK,PAINTED_LOOK} from '../src/v03/cast-direct.js';
import {swordShape,shardShape} from '../src/v03/elena-rites.js';

const worn=(scene,name,look,boss)=>{const body=MeshBuilder.CreateBox(name,{},scene);body.material=new PBRMaterial(name,scene);body.metadata={fullInk:true};const asset={meshes:[body]};attachCharacterOutlines(asset,'scarecrow');applyNpcLook(asset,look,{root:body});if(boss)enableEnemyFade(asset);return asset.meshes.find(isRuntimeOutline);};
test('the saint of chapter 1 wears the line Elena wears; only her fading takes it from her',t=>{
 setInkScreenFade(true);t.after(()=>setInkScreenFade(false)); const engine=new NullEngine(),scene=new Scene(engine);
 try{
  const elena=worn(scene,'elena',PAINTED_LOOK,false),saint=worn(scene,'saint',FALLEN_LOOK,true),goblin=MeshBuilder.CreateBox('goblin',{},scene);
  assert.match(elena.material.name,/painted-hero/);assert.equal(saint.material,elena.material,'one ink for both');assert.equal(saint.metadata.heroLineMost,undefined);assert.deepEqual(saint.metadata.outlineTint.asArray(),elena.metadata.outlineTint.asArray(),'one brown');assert.equal(saint.metadata.outlinePixels,elena.metadata.outlinePixels);
  assert.equal(wearEnemyFadeInk(saint,true),true);assert.match(saint.material.name,/enemy/);wearEnemyFadeInk(saint,false);assert.equal(saint.material,elena.material,'fought again, she has it back');
  goblin.material=new PBRMaterial('goblin',scene);const asset={meshes:[goblin]};attachCharacterOutlines(asset,'goblin');enableEnemyFade(asset);const ink=asset.meshes.find(isRuntimeOutline),was=ink.material;
  assert.match(was.name,/enemy/,'a monster is as it was');assert.equal(wearEnemyFadeInk(ink,false),false);assert.equal(ink.material,was);
 }finally{scene.dispose();engine.dispose();}
});
test('the ink of the summoned swords and shards lies on them and goes out by the picture, not by centimetres',()=>{
 for(const shape of [swordShape(),shardShape()]){
  const p=shape.positions,n=shape.normals,c=shape.colors,body=new Set();let ink=0;
  for(let i=0;i<p.length/3;i++)if(c[i*4+3]>.5)body.add([p[i*3],p[i*3+1],p[i*3+2]].map(v=>v.toFixed(5)).join());
  for(let i=0;i<p.length/3;i++)if(c[i*4+3]<.5){ink++;assert.ok(body.has([p[i*3],p[i*3+1],p[i*3+2]].map(v=>v.toFixed(5)).join()),'on the body');
   for(let k=0;k<3;k+=2)assert.ok(p[i*3+k]*n[i*3+k]>=0,'and outward');assert.ok(Math.hypot(n[i*3],n[i*3+1],n[i*3+2])>0);}
  assert.equal(ink*2,p.length/3,'one hull for one body');
 }
});
