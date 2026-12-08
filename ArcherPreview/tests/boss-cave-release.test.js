// 2026-12-08, iPhone 14 Pro 15-minute run: back in the village after the witch's
// cave, textures went 130 -> 243 MiB and the village ran at 18 fps. Both Elena
// phases (two 4K textures, two 16384x5 morph stores) stayed for the session.
import test from 'node:test';
import assert from 'node:assert/strict';
import {BossBattle} from '../src/boss-battle.js';
import {BossModelLibrary} from '../src/boss-models.js';

function clone(log,name){
 const part=label=>({isDisposed:()=>false,dispose(){log.push(name+':'+label);}});
 return {assetPrepared:true,active:false,loading:false,hiddenPreparationPending:false,
  actor:{isEnabled:()=>false,dispose(){log.push(name+':actor');}},
  asset:{meshes:[part('mesh')],transformNodes:[],skeletons:[{dispose(){log.push(name+':skeleton');}}],animationGroups:[]},
  animator:{dispose(){}}};
}
function library(log,name){
 const models=new BossModelLibrary({isDisposed:false},name);
 models.container={meshes:[],dispose(){log.push(name+':source');}};models.pending=Promise.resolve();
 return models;
}
function battle({cave=true,v03=true,phaseOne=[],phaseTwo=[],log=[]}={}){
 const self=Object.create(BossBattle.prototype);
 Object.assign(self,{world:{gameplayV03:v03,cave},elenaPool:phaseOne,mourningPool:phaseTwo,
  elenaModels:library(log,'elena'),mourningModels:library(log,'mourning-elena')});
 return self;
}

test('leaving the cave frees every Elena clone, then both sources, and the libraries load again', async () => {
 const log=[];
 const b=battle({log,phaseOne:[clone(log,'e1'),clone(log,'e2')],phaseTwo:[clone(log,'m1')]});
 const result=b.releaseCaveBossModels();
 assert.deepEqual(result,{encounters:3,libraries:2,kept:[]});
 assert.equal(b.elenaPool.length,0);assert.equal(b.mourningPool.length,0);
 assert.equal(b.elenaModels.container,null);assert.equal(b.elenaModels.pending,null);assert.equal(b.elenaModels.disposed,undefined);
 // Clones go before the source they share materials and textures with.
 assert.ok(log.indexOf('e1:actor')<log.indexOf('elena:source'));assert.ok(log.indexOf('m1:actor')<log.indexOf('mourning-elena:source'));
 assert.equal(b.elenaModels.releases,1);
 await b.trimDormantModels();assert.equal(b.elenaModels.releases,1,'nothing left to free a second time');
});

test('a phase that is active, loading or preparing is kept whole; other maps and 0.2 are untouched', () => {
 const log=[];
 const busy=clone(log,'e1');busy.active=true;
 const b=battle({log,phaseOne:[clone(log,'e0'),busy],phaseTwo:[clone(log,'m1')]});
 assert.deepEqual(b.releaseCaveBossModels(),{encounters:1,libraries:1,kept:['elena']});
 assert.equal(b.elenaPool.length,2);assert.notEqual(b.elenaModels.container,null);assert.equal(b.mourningModels.container,null);
 const stuck=clone(log,'s');stuck.actor.isEnabled=()=>true;
 const c=battle({log,phaseOne:[stuck]});
 assert.deepEqual(c.releaseCaveBossModels(),{encounters:0,libraries:1,kept:['elena']},'a clone that cannot go keeps its source');
 assert.notEqual(c.elenaModels.container,null);
 for(const options of [{cave:false},{v03:false}]){
  const d=battle({...options,phaseOne:[clone(log,'x')]});
  assert.equal(d.releaseCaveBossModels(),null);assert.notEqual(d.elenaModels.container,null);assert.equal(d.elenaPool.length,1);
 }
 const e=battle({phaseOne:[clone(log,'y')]});e.mourningWarmJob={};
 assert.equal(e.releaseCaveBossModels(),null,'never during her phase-two warm-up');
});

test('a library releases only a loaded source and stays usable', () => {
 const log=[],models=library(log,'elena');
 assert.equal(models.release(),true);assert.equal(models.release(),false);
 models.dispose();models.container={dispose(){}};assert.equal(models.release(),false,'a disposed library is not revived');
});
