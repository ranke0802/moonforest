import test from 'node:test';
import assert from 'node:assert/strict';
import {ArcRotateCamera,NullEngine,Scene,TransformNode,Vector3} from '@babylonjs/core';
import {createHeroNet,HERO_NET,wholeHero} from '../src/v03/hero-net.js';
import {attachCharacterOutlines,isRuntimeOutline} from '../src/character-outlines.js';
import {attachScenes} from '../src/v03/rika-new/stage.js';
import {loadWarriorContainer} from './helpers/warrior-rig.js';
import {newRikaPlayer,newRikaStage} from './helpers/new-rika-stage.js';

test('Speed 6: createHeroNet builds 1mm/2mm/3mm LODs for non-skinned Golden_Oathblade and Bunnyguard_Shield (body + outline) and restores LOD0 on closed/wholeHero', async t => {
 const engine=new NullEngine({renderWidth:852,renderHeight:393}),scene=new Scene(engine);
 const camera=new ArcRotateCamera('c',0,1.2,7,new Vector3(0,1,0),scene);scene.activeCamera=camera;
 t.after(()=>{scene.dispose();engine.dispose();});
 const container=await loadWarriorContainer(scene);
 attachCharacterOutlines(container,'warrior');
 const gear=container.meshes.filter(m=>!m.skeleton&&m.getTotalVertices?.()>0&&/Golden_Oathblade|Bunnyguard_Shield/.test(m.name));
 assert.ok(gear.length>=2,'sword and shield with outline shells present');
 const sword=gear.find(m=>m.name==='Golden_Oathblade'&&!isRuntimeOutline(m));
 const swordInk=gear.find(m=>isRuntimeOutline(m)&&m.parent===sword);
 const shield=gear.find(m=>m.name==='Bunnyguard_Shield'&&!isRuntimeOutline(m));
 assert.ok(sword&&swordInk&&shield);
 const root=new TransformNode('hero-root',scene);
 let near=false;
 const net=createHeroNet({scene,root,meshes:gear,height:1.65,key:'test-gear-lod',closed:()=>near,care:{shade:.15,line:.15,ink:1},errors:[.001,.002,.003],after:0});
 await net.settled;
 assert.ok(net.inspect().shapes.length>=2,'sword and shield simplified without skeleton');
 const fullSword=sword.getTotalIndices()/3,fullInk=swordInk.getTotalIndices()/3,fullShield=shield.getTotalIndices()/3;
 camera.radius=7;camera.getViewMatrix(true);net.look();
 assert.ok(net.level>=1,`at 7m gear uses LOD>=1, got ${net.level}`);
 const lodSword=sword.subMeshes[0].indexCount/3,lodInk=swordInk.subMeshes[0].indexCount/3,lodShield=shield.subMeshes[0].indexCount/3;
 assert.ok(lodSword<fullSword*0.4,`sword body drops >60% at 7m: ${fullSword} -> ${lodSword}`);
 assert.ok(lodInk<fullInk*0.3,`sword outline drops >70% at 7m: ${fullInk} -> ${lodInk}`);
 assert.ok(lodShield<fullShield*0.6,`shield body drops >40% at 7m: ${fullShield} -> ${lodShield}`);
 // Closed (first-person/dialogue) restores LOD0 immediately.
 near=true;net.look();
 assert.equal(sword.subMeshes[0].indexCount/3,fullSword);
 assert.equal(swordInk.subMeshes[0].indexCount/3,fullInk);
 near=false;net.look();
 assert.ok(sword.subMeshes[0].indexCount/3<fullSword*0.4);
 // wholeHero (character window) restores LOD0 inside callback and restores LOD after.
 wholeHero(scene,()=>{assert.equal(sword.subMeshes[0].indexCount/3,fullSword);});
 assert.ok(sword.subMeshes[0].indexCount/3<fullSword*0.4);
 net.dispose();
 assert.equal(sword.subMeshes[0].indexCount/3,fullSword);
});

test('Speed 6: new Rika 1mm tier uses 1.0mm ink error (matching body 0.14px at 6m) while keeping levels 1-3 untouched', async t => {
 const st=newRikaStage();t.after(()=>st.release());
 const p=await newRikaPlayer(st,{newRika:true});
 const world={scene:st.scene,heroNear:()=>false,v03:{playing:true}};
 attachScenes({world,actor:p.actor,container:p.container,played:p.played});
 const net=p.played.small(0);
 await net.settled;
 const info=net.inspect();
 assert.equal(info.shapes.length,3);
 const inkSum=lvl=>info.shapes.reduce((s,sh)=>s+(sh.ink?sh.ink[lvl]:sh.triangles[lvl]),0);
 const inkFull=inkSum(0),ink1mm=inkSum(4);
 assert.ok(ink1mm<inkFull*0.45,`Rika 1mm outline tier should drop >55% from full: ${inkFull} -> ${ink1mm}`);
 net.dispose();
 p.dispose();
});
